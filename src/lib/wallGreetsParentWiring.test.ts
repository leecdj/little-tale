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
  /* 🔴 [2026-10-14 · ADR-0068] 종전엔 `DIGITAL_PRICE_LABEL` 식별자를 **3회 이상** 세어
     「import 1 + 두 분기 2」를 확인했다. 비로그인 분기의 금액이 `CHAT_PAYWALL_FREE_PRICE_LINE`
     상수 **안으로** 들어가면서 그 셈이 2로 떨어졌다 — 보호는 그대로인데 세는 법이 낡았다.
     지키려는 것은 숫자가 아니라 **두 분기가 각자 금액을 말한다**는 사실이라, 분기별로 본다. */
  const login = wall.slice(wall.indexOf('step === "login"'));
  const loginBranch = login.slice(0, login.indexOf("</>"));
  assert.ok(
    /CHAT_PAYWALL_FREE_PRICE_LINE/.test(loginBranch),
    "비로그인 분기가 금액을 말하지 않는다 — 「금액을 알려면 로그인해야 하는」 비대칭이 돌아온다",
  );
  /* 결제 분기는 버튼이 금액을 진다. 🔴 단 **무료로 받을 수 있는 부모의 버튼에는 금액이 없다** —
     돈이 안 나가는 버튼이라 그게 맞다. 그래서 「금액을 말하는 갈래가 있다」만 본다. */
  assert.ok(
    /CHAT_PAYWALL_CTA_ACTION\} · \{DIGITAL_PRICE_LABEL/.test(wall),
    "결제 분기의 버튼이 금액을 안 달았다 — 돈을 내는 부모가 얼마인지 모른 채 누른다",
  );
});

/*
 * ── 독립 검수 FAIL 반영 (2026-10-06) — [심각] 둘을 배선으로 잠근다 ──────────────
 * 둘 다 「순수 판정은 맞는데 호출부가 안 쓴다」로 조용히 깨지는 모양이다.
 */

test("🔴 [심각1] 벽 재노출이 «결제 상태»를 교차검증한다", () => {
  const studio = codeOnly(read("pages", "StoryStudio.tsx"));
  /* 초기값이 결제 여부를 같이 본다 — 안 보면 다른 탭에서 결제한 부모에게 벽이 선다. */
  const init = (studio.match(/useState\(([\s\S]{0,500}?)\);/g) ?? [])
    .find((b) => b.includes("shouldReopenPaywallOnReturn"));
  assert.ok(init, "복귀 판정이 useState 초기값에 없다");
  assert.ok(init.includes("paidInThisSession"),
    "초기값이 결제 여부를 안 본다 — 다른 탭에서 결제한 부모에게 벽이 다시 선다");
  /* 그리고 서버 재조회가 결제를 확정하면 벽을 **닫아야** 한다(세션이 못 잡는 경로). */
  const paidBranch = studio.match(/payment_status === 'paid'[\s\S]{0,600}?\}/);
  assert.ok(paidBranch, "결제 재조회 분기를 못 찾았다");
  assert.ok(/setChatPaywallOpen\(false\)/.test(paidBranch[0]),
    "서버가 결제를 확정했는데 벽을 안 닫는다 — 렌더는 hasPaid 와 독립이다");
});

test("🔴 [심각2] 벽 재노출이 퍼널 스코프를 «얼린다» — 분모·분자가 갈라지지 않게", () => {
  const studio = codeOnly(read("pages", "StoryStudio.tsx"));
  assert.match(studio, /const freezeChatPaywallScope = \(\) =>/,
    "스코프 동결이 따로 떼어져 있지 않다");
  /* `trackChatPaywallShown` 은 동결을 **재사용**해야 한다 — 복붙하면 한쪽만 바뀐다. */
  const shown = studio.match(/const trackChatPaywallShown = \(\) => \{[\s\S]{0,300}?\};/);
  assert.ok(shown, "trackChatPaywallShown 을 못 찾았다");
  assert.ok(shown[0].includes("freezeChatPaywallScope()"),
    "trackChatPaywallShown 이 동결 함수를 재사용하지 않는다 — 두 곳이 갈라진다");
  /* 복귀 effect 가 동결을 부른다. 안 부르면 분자가 `chat_paywall:new` 로 쏘여
     원래 스코프가 「shown=1·gate_passed=0」 영구 미전환으로 오독된다. */
  const effect = studio.match(/paywallReopenHandledRef\.current = true;[\s\S]{0,400}?\}, \[\]\);/);
  assert.ok(effect, "복귀 뒤처리 effect 를 못 찾았다");
  assert.ok(effect[0].includes("freezeChatPaywallScope()"),
    "복귀 경로가 스코프를 안 얼린다 — 분모와 분자가 다른 키로 갈라진다");
  /* 🔴 그리고 history 슬롯을 소모해야 한다 — back 으로 되살아나면 벽이 또 선다. */
  assert.ok(/replace: true/.test(effect[0]),
    "history 슬롯을 소모하지 않는다 — 브라우저 back 으로 벽이 다시 선다");
});
