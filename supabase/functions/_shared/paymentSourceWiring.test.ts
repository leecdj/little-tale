/**
 * paymentSourceWiring.test.ts — **결제 귀속 사슬이 끊기지 않았는지**를 잠근다.
 *
 * ## 왜 이 테스트가 있나 (2026-10-06)
 * 관리자 「유입경로」 표의 결제·결제율 열이 **구조적으로 전부 `direct`** 였다. 원인은 버그가
 * 아니라 **빠진 배선**이었다: `bumpFunnel("payment_confirmed")`가 차원 없이 불려
 * `funnelCounter.ts`가 `p_source`를 `'direct'`로 접었다. 에러도 안 나고 화면도 멀쩡해서
 * 「인스타가 결제 몇 건을 데려왔나」가 **영영 안 보였다** — 집계 행만 남는 구조라 소급 복원도 불가다.
 *
 * 즉 이 사슬은 **조용히 끊어지는 종류**다. 그래서 줄 단위로 잠근다.
 *
 * ## 사슬 (하나라도 빠지면 그 경로의 결제가 `direct`로 샌다)
 *   클라 `funnelSource()` → `createPaymentOrder` 바디 → `create-payment-order`가
 *   `normalizeFunnelSource`로 접어 `payment_orders.funnel_source`에 박음 →
 *   `confirm-payment` **또는** `toss-webhook`이 그 열을 읽어 `bumpFunnel`에 축으로 실음 →
 *   `admin_source_stats`가 `GROUP BY fe.source`로 센다.
 *
 * 🔴 **확정 경로가 둘**이라는 것이 이 테스트의 핵심이다. `toss-webhook`은 결제창 복귀가
 *    끊긴 결제를 건져 오는 자리라, 거기만 빠뜨리면 **그 경로로 확정된 결제만** 조용히
 *    `direct`가 된다 — 평소엔 안 보이고 장애 때만 틀린다. 가장 찾기 어려운 모양이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(repoRoot, ...p), "utf8");

test("🔴 [귀속] 마이그레이션이 열을 **추가만** 한다 — 원장은 5년 보존 대상이다", () => {
  const mig = read("supabase", "migrations", "20261006090000_payment_order_funnel_source.sql");
  assert.match(mig, /add column if not exists funnel_source text/i, "funnel_source 열 추가가 없다");
  // 전자상거래법 5년 보존(20260730150000_create_payment_orders.sql:9-14) — 파괴적 변경 금지.
  for (const destructive of [/drop column/i, /alter column\s+\w+\s+type/i, /drop table/i, /truncate/i]) {
    assert.ok(!destructive.test(mig), `원장에 파괴적 변경이 있다: ${destructive}`);
  }
  // not null을 걸면 귀속 실패가 결제를 막는다 — 귀속은 부가 정보다.
  assert.ok(!/funnel_source text not null/i.test(mig), "funnel_source에 not null — 귀속 실패가 결제를 막는다");
});

test("🔴 [귀속] 주문 발급이 클라 값을 **신뢰하지 않고** 접어서 원장에 박는다", () => {
  const src = read("supabase", "functions", "create-payment-order", "index.ts");
  assert.match(src, /normalizeFunnelSource\(body\.source\)/,
    "클라 source를 정규화하지 않는다 — 임의 문자열이 카운터 키가 되고 카디널리티가 폭발한다");
  assert.match(src, /funnel_source:\s*funnelSource/,
    "원장 insert에 funnel_source가 없다 — 박지 않으면 확정 시점에 읽을 것이 없다");
  // 금액과 같은 원칙: 클라가 보낸 값을 그대로 쓰는 경로가 없어야 한다.
  assert.ok(!/funnel_source:\s*body\.source/.test(src),
    "클라 값을 정규화 없이 저장한다 — 서버가 진실을 소유한다는 이 함수의 계약 위반");
});

test("🔴 [귀속] 주문 발급의 바디 타입에 source가 선언돼 있다 — Deno는 CI 사각지대다", () => {
  /**
   * Deno 함수는 `npm run typecheck`(tsconfig.app.json = 프런트) 범위 **밖**이다.
   * 타입에 `source`가 없는데 `body.source`를 읽으면 `deno check`만 TS2339를 내고 CI는 초록이며,
   * 런타임은 JS라 `undefined`로 조용히 돌아가 **출처가 영원히 direct로 쌓인다.**
   * 검수가 실제로 이 상태를 잡았다(2026-10-06) — 그래서 타입 선언 자체를 잠근다.
   */
  const src = read("supabase", "functions", "create-payment-order", "index.ts");
  assert.match(src, /let body:\s*\{[^}]*source\?:\s*string[^}]*\}/,
    "바디 타입에 source?: string이 없다 — deno check만 잡고 CI는 통과하는 사각지대");
});

test("🔴 [귀속] 확정 경로 **둘 다** 출처를 싣는다 — 한쪽만 하면 그 경로가 조용히 direct가 된다", () => {
  for (const fn of ["confirm-payment", "toss-webhook"]) {
    const src = read("supabase", "functions", fn, "index.ts");
    assert.match(src, /funnel_source/,
      `${fn}: 원장 select에 funnel_source가 없다 — 읽지 않으면 실을 값이 없다`);
    assert.match(src, /bumpFunnel\("payment_confirmed",\s*\{\s*source:/,
      `${fn}: payment_confirmed에 출처 축이 없다 — 이 경로의 결제가 전부 direct로 쌓인다`);
    assert.match(src, /normalizeFunnelSource/,
      `${fn}: 정규화를 안 거친다 — 허용 목록 밖 값이 카운터 키가 된다(PII 0 계약의 근거)`);
  }
});

test("🔴 [귀속] 승인 판정에는 출처가 끼지 않는다 — 귀속 실패가 결제를 막으면 안 된다", () => {
  const ledger = read("supabase", "functions", "_shared", "paymentLedger.ts");
  // 3중 대조(status·totalAmount·orderId)는 불변이어야 한다.
  assert.match(ledger, /verified\.status !== "DONE"/, "상태 대조가 사라졌다");
  assert.match(ledger, /verified\.totalAmount !== ledger\.amount/, "금액 대조가 사라졌다");
  assert.match(ledger, /verified\.orderId !== ledger\.id/, "주문번호 대조가 사라졌다");
  // 판정 함수 본문에서 funnel_source를 읽으면 귀속이 승인의 조건이 된다.
  const assess = ledger.slice(ledger.indexOf("export function assessTossApiResult"));
  assert.ok(!assess.includes("funnel_source"),
    "승인 판정이 funnel_source를 본다 — 귀속 실패가 결제를 막는 경로가 생긴다");
});

test("🔴 [귀속] 클라가 출처를 실어 보낸다 — 단일 소스를 복제하지 않는다", () => {
  const persistence = read("src", "lib", "storyPersistence.ts");
  assert.match(persistence, /source:\s*funnelSource\(\)/,
    "createPaymentOrder 바디에 source가 없다 — 서버가 출처를 알 길이 없다");
  const client = read("src", "lib", "funnelClient.ts");
  assert.match(client, /export function funnelSource/,
    "funnelSource가 export되지 않았다 — 복제하면 두 곳이 다른 답을 내 귀속이 갈린다");
});

test("🔴 [귀속] 소비부가 실재한다 — producer만 있으면 orphan이다", () => {
  /**
   * CLAUDE.md 객관성 규율: "producer만 있고 consumer 0건 = orphan = 실패".
   * 출처를 실어도 그걸 **세는 질의**가 없으면 화면에 아무것도 안 나타난다.
   */
  const rpc = read("supabase", "migrations", "20260804030000_admin_dimension_rpcs.sql");
  const fn = rpc.slice(rpc.indexOf("admin_source_stats"));
  assert.match(fn, /stage = 'payment_confirmed'/,
    "admin_source_stats가 payment_confirmed를 세지 않는다 — 실어도 화면에 안 나온다");
  assert.match(fn, /GROUP BY fe\.source/,
    "출처로 묶지 않는다 — 채널별 결제가 한 칸에 뭉친다");
});
