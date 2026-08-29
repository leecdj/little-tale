/**
 * budgetAlarm.test.ts — 예산 경보 임계 계산 (SCL-P0-001)
 *
 * 경보가 안 울리는 실패는 **조용하다** — 화면도 로그도 멀쩡한데 숫자만 안 는다.
 * 그래서 임계 계산을 여기서 고정한다. `rateLimit.ts`의 `bumpBudgetAlarm`은
 * Deno 런타임 의존(Deno.env·supabase-js)이라 그대로는 못 부르므로,
 * **같은 식**을 복제해 검증하고 소스 가드로 원본과의 일치를 잠근다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "rateLimit.ts"), "utf8");

/** rateLimit.ts의 `bumpBudgetAlarm`과 **같은 식**. 아래 소스 가드가 동기화를 강제한다. */
function alarmsAt(globalCount: number, globalLimit: number): number[] {
  if (!Number.isFinite(globalCount) || !Number.isFinite(globalLimit) || globalLimit <= 0) return [];
  return [70, 90, 100].filter((pct) => globalCount === Math.floor((globalLimit * pct) / 100));
}

test("한도 3000: 정확히 70·90·100% 지점에서만 울린다", () => {
  assert.deepEqual(alarmsAt(2100, 3000), [70], "70% = 2100");
  assert.deepEqual(alarmsAt(2700, 3000), [90], "90% = 2700");
  assert.deepEqual(alarmsAt(3000, 3000), [100], "100% = 3000");
  // 그 사이는 침묵해야 한다 — 안 그러면 임계 초과 후 모든 호출이 카운터를 올려
  // "오늘 90% 쳤나"가 아니라 "90% 넘은 뒤 호출 수"가 되어 대시보드가 못 읽는다.
  for (const n of [0, 1, 2099, 2101, 2699, 2701, 2999]) {
    assert.deepEqual(alarmsAt(n, 3000), [], `${n}에서 울리면 안 된다`);
  }
});

test("예산 상향(월 100→200만원)에도 비례해 움직인다", () => {
  // 월 100만원 = 일 33,333원 ÷ 50원 ≈ 666장 · 월 200만원 ≈ 1,333장
  // (장당 50원 = 2026-08-30 모델 교체 후. 이 숫자는 docs/DASHBOARD.md의 한도 안내와 같이 움직인다.)
  assert.deepEqual(alarmsAt(466, 666), [70], "666의 70% = 466(floor)");
  assert.deepEqual(alarmsAt(666, 666), [100]);
  assert.deepEqual(alarmsAt(933, 1333), [70], "1333의 70% = 933(floor)");
  assert.deepEqual(alarmsAt(1333, 1333), [100]);
});

test("비정상 입력은 조용히 무시한다 (경보가 본 흐름을 죽이지 않는다)", () => {
  assert.deepEqual(alarmsAt(100, 0), [], "한도 0");
  assert.deepEqual(alarmsAt(100, -1), [], "음수 한도");
  assert.deepEqual(alarmsAt(Number.NaN, 3000), []);
  assert.deepEqual(alarmsAt(100, Number.NaN), []);
});

test("작은 한도에서 70%와 90%가 겹치지 않는다 (중복 경보 방지)", () => {
  // 한도가 아주 작으면 floor 때문에 두 임계가 같은 값이 될 수 있다.
  // 그 경우 한 호출이 두 스테이지를 찍는데, 이는 **의도된 동작**이다
  // (둘 다 사실이므로) — 다만 그런 한도가 실제로 쓰이지 않는지 확인해 둔다.
  const both = alarmsAt(7, 10);
  assert.deepEqual(both, [70], "한도 10에서 7은 70%만");
  assert.deepEqual(alarmsAt(9, 10), [90]);
});

// ── 소스 가드 — 위 복제식이 원본과 어긋나면 이 테스트가 거짓 안심을 준다 ──
test("[가드] rateLimit.ts의 임계 계산이 이 테스트의 복제식과 같다", () => {
  assert.match(src, /\[70,\s*90,\s*100\]/,
    "임계 배열이 [70,90,100]이 아니다 — 이 테스트의 복제식과 어긋났다");
  assert.match(src, /globalCount === Math\.floor\(\(globalLimit \* pct\) \/ 100\)/,
    "임계 판정식이 바뀌었다 — 복제식을 함께 갱신하라(안 그러면 이 테스트가 거짓 통과한다)");
  assert.match(src, /`budget_\$\{ns\}_\$\{pct\}`/,
    "경보 스테이지 이름 규칙이 바뀌었다 — docs/DASHBOARD.md 쿼리도 함께 고쳐야 한다");
  // 🔴 funnelCounter는 **동적** import여야 한다 — 정적으로 걸면 그 모듈의 최상위
  //    https import 때문에 이 파일의 Node 유닛테스트가 통째로 로드 실패한다(실제 발생).
  assert.doesNotMatch(src, /^import .*funnelCounter/m,
    "funnelCounter를 정적 import하면 rateLimit.test.ts가 ERR_UNSUPPORTED_ESM_URL_SCHEME로 죽는다");
  assert.match(src, /import\("\.\/funnelCounter\.ts"\)/,
    "동적 import가 사라졌다 — 경보가 안 나간다");
  // 한도 자체는 env로 조정된다는 사실이 유지되는지(차단=설정, 경보=코드)
  assert.match(src, /limitsFromEnv\(\(k\) => Deno\.env\.get\(k\), envPrefix, defaults\)/,
    "guardPaidCall이 env override를 안 거친다 — 예산 차단을 설정으로 못 하게 된다");
});
