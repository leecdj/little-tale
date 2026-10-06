import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * 🔴 **배선 가드 — 순수 판정만 맞고 호출부가 안 넘기면 같은 사고가 난다.**
 *
 * `shouldReopenPaywallOnReturn`(순수)은 `chatLoginReturn.test.ts`가 전수로 잠근다.
 * 그런데 ⑴`Login.tsx`가 `reopenPaywallAtQ`를 **안 실으면** ⑵`StoryStudio`가 그걸
 * **안 읽으면** 판정이 항상 false다 — **타입은 통과하고 테스트도 초록인데 복원이 죽는다.**
 *
 * 이 함정은 오늘 두 번 나왔다: 「순수함수 테스트는 배선을 증명하지 못한다」(DEV-LESSONS C21,
 * 인자를 더해 놓고 안 넘겼는데 15건이 초록이었다) · 병행 세션이 번들에서 같은 지적을 받았다.
 * 그래서 **소스 문자열**로 세 지점을 센다.
 *
 * ⚠️ 프록시 검사임을 안다(존재 ≠ 동작). 대안은 라우터·세션을 다 띄우는 통합 테스트인데,
 *    그건 이 리포에서 「인공 픽스처가 결함을 가린다」로 이미 비싼 실패를 했다. 여기서 재는
 *    것은 **「세 지점이 서로를 가리키는가」** 하나이고, 동작은 브라우저 실측이 맡는다.
 */
const SRC = join(process.cwd(), "src");
const read = (...p: string[]) => readFileSync(join(SRC, ...p), "utf8");
/** 주석을 지운다 — 주석에 적힌 심볼 이름이 배선으로 세어지면 가짜 통과가 된다. */
const codeOnly = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("🔴 [배선] 로그인 복귀가 `reopenPaywallAtQ`를 실어 보낸다", () => {
  const login = codeOnly(read("pages", "Login.tsx"));
  assert.match(login, /reopenPaywallAtQ:\s*marker\?\.q/,
    "Login.tsx가 복귀 state에 `reopenPaywallAtQ: marker?.q`를 안 싣는다 — 받는 쪽이 영영 false다");
});

test("🔴 [배선] StoryStudio가 그 신호로 벽을 연다 — effect가 아니라 «초기값»으로", () => {
  const studio = codeOnly(read("pages", "StoryStudio.tsx"));
  assert.match(studio, /shouldReopenPaywallOnReturn\(/,
    "StoryStudio가 판정 함수를 안 부른다");
  /* 🔴 초기값이어야 한다. effect로 열면 한 프레임 «벽 없는 챗»이 보이고 그 사이 다른 턴
     로직이 돌 수 있다. `useState(` 와 같은 호출 안에 있는지로 센다. */
  const m = studio.match(/useState\(([\s\S]{0,400}?)\);/g) ?? [];
  assert.ok(
    m.some((block) => block.includes("shouldReopenPaywallOnReturn")),
    "판정이 `useState` 초기값 안에 없다 — effect로 열면 벽 없는 프레임이 보인다",
  );
});

test("🔴 [경계 숫자] 복귀 배선이 질문 번호를 직접 비교하지 않는다", () => {
  /* ADR-0049 §1. 여기에 `>= 5` 같은 비교가 생기면 경계가 한 곳 더 늘고,
     그 복제가 20곳까지 번진 전례가 있다(ADR-0063). */
  const login = codeOnly(read("pages", "Login.tsx"));
  assert.doesNotMatch(login, /reopenPaywallAtQ[^;]{0,40}[<>]=?\s*\d/,
    "복귀 배선이 질문 번호를 직접 비교한다 — 경계 숫자가 복제된다");
});

test("🔴 [금액 대칭] 벽의 두 분기가 **둘 다** 금액을 말한다", () => {
  /* 편집장 결정 C. 종전엔 비로그인 분기에만 금액이 없어서, 금액을 알려면 계정을
     먼저 만들어야 했다(설계검토 발견 — 아무도 모르던 비대칭). */
  const wall = codeOnly(read("components", "ChatPaywall.tsx"));
  const hits = (wall.match(/DIGITAL_PRICE_LABEL/g) ?? []).length;
  assert.ok(hits >= 3,
    `벽에서 금액이 ${hits}곳에만 쓰인다 — import 1 + 두 분기 2 = 최소 3이어야 한다. ` +
    "한 분기만 금액을 말하면 「금액을 알려면 로그인해야 하는」 비대칭이 돌아온다");
});
