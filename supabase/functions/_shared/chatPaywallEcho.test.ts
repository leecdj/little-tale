import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [ADR-0053 §2.5] **서버가 게이트 상태를 말해 준다** — 그 배선이 살아 있는지 소스로 잠근다.
 *
 * ## 왜 이 계약이 필요한가
 * 게이트의 유일한 진실은 Edge 시크릿 `CHAT_PAYWALL_Q3`이고(`featureFlags.ts`), 프런트
 * `VITE_CHAT_PAYWALL_Q3`는 **문구** 플래그다. 둘은 독립이라 「프런트 ON + Edge 미설정」이
 * 실수 하나로 만들어지는데, 그 상태에서 프런트가 로그인 벽을 걷으면 **Q4~Q10이 무인증·무료**로
 * 열린다(1인 268원). 프런트가 Edge 시크릿을 알 방법은 **서버가 실어 보내는 것 하나뿐**이다.
 *
 * ## 왜 응답 경로 **전부**인가
 * `story-questions`에는 successResponse가 둘이다 — 저작 경로와 LLM 폴백. 한쪽만 실으면
 * 폴백으로 떨어진 세션에서 프런트가 «미확인»으로 읽어 벽을 유지한다. fail-closed라
 * 사고는 아니지만 **기능이 조용히 안 켜지고**, 그 원인을 찾는 데 드는 값이 이 테스트보다 크다.
 * 같은 종류의 누락이 `chatLanguage` 주석(`index.ts:326-338`)에 기록돼 있다.
 */

const SRC = readFileSync("supabase/functions/story-questions/index.ts", "utf8");

test("🔴 게이트 상태를 응답에 싣는다 — 프런트가 Edge 시크릿을 알 방법이 이것뿐이다", () => {
  assert.match(SRC, /chatPaywallOn:\s*isChatPaywallQ3Enabled\(\)/);
});

test("🔴 응답 경로 전부에 실린다 (successResponse 개수 = chatPaywallOn 개수)", () => {
  const responses = SRC.match(/return successResponse\(/g)?.length ?? 0;
  const echoes = SRC.match(/chatPaywallOn:/g)?.length ?? 0;
  assert.ok(responses > 0, "successResponse 호출이 사라졌다 — 이 테스트의 전제가 깨졌다");
  assert.equal(
    echoes,
    responses,
    `응답 경로 ${responses}개 중 ${echoes}개에만 chatPaywallOn이 실려 있다`,
  );
});

test("🔴 값은 조건 없이 항상 싣는다 — 없는 키와 false를 구분해야 한다", () => {
  // `chatLanguage`처럼 `...(cond ? { k } : {})` 로 감싸면 안 된다. 프런트는 세 상태를
  // 구분해야 한다: 미확인(키 없음) → 벽 유지 · false(Edge OFF) → 벽 유지 · true → 벽 제거.
  // 조건부로 실으면 「Edge OFF」와 「아직 안 물어봄」이 같아 보이고, 그러면 «켰는데 안 켜진다»의
  // 원인을 응답만 보고는 가릴 수 없다.
  assert.doesNotMatch(SRC, /\.\.\.\([^)]*chatPaywallOn/);
});
