import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [ADR-0053 S9] 프런트 스테이지 ↔ 서버 화이트리스트 **정합**.
 *
 * 어긋나면 `track-funnel`이 **조용히 400**을 준다(2026-08-01 실사고). 그때 잃는 것은
 * 이벤트 하나가 아니라 **그 지표가 답하려던 질문 전체**다 — 이 브랜치의 경우
 * 「벽을 하나로 합친 것이 이득이었나」이고, 그게 §0의 성공기준이다.
 *
 * 두 파일이 다른 언어(TS 타입 vs 문자열 배열)로 같은 목록을 들고 있어 컴파일러가 못 잡는다.
 * 그래서 소스를 대조한다.
 */

const FRONT = readFileSync("src/lib/funnelClient.ts", "utf8");
const SERVER = readFileSync("supabase/functions/_shared/clientFunnelStages.ts", "utf8");

test("🔴 [ADR-0053] 새 스테이지 2종이 양쪽에 있다 — producer만 있으면 조용한 400", () => {
  for (const stage of ["chat_paywall_login_started", "chat_paywall_login_done"]) {
    assert.ok(FRONT.includes(`'${stage}'`), `프런트 타입에 ${stage} 없음`);
    assert.ok(SERVER.includes(`"${stage}"`), `서버 화이트리스트에 ${stage} 없음`);
  }
});

test("🔴 [전수] 프런트가 선언한 chat_paywall_* 는 전부 서버에도 있다", () => {
  // 이 접두사 아래에서만 전수로 본다 — 목록 전체를 대조하면 은퇴 스테이지
  // (`pdf_downloaded` 등, 서버에만 남겨 두는 것들)까지 걸려 그물이 시끄러워진다.
  const declared = [...FRONT.matchAll(/'(chat_paywall_[a-z_]+)'/g)].map((m) => m[1]);
  assert.ok(declared.length >= 5, `chat_paywall_* 선언이 ${declared.length}건 — 파싱이 깨졌다`);
  const missing = [...new Set(declared)].filter((s) => !SERVER.includes(`"${s}"`));
  assert.deepEqual(missing, [], `서버 화이트리스트에 없는 스테이지: ${missing.join(", ")}`);
});

test("🔴 로그인 단계는 부모 게이트와 다른 축이다 — 합치지 않았다", () => {
  // D2 순서에서 로그인이 부모 게이트 **앞**이라, 둘을 한 스테이지로 합치면
  // 어느 벽이 전환을 깎았는지 영원히 구분할 수 없다.
  assert.ok(FRONT.includes("'chat_paywall_gate_passed'"));
  assert.ok(FRONT.includes("'chat_paywall_login_started'"));
});
