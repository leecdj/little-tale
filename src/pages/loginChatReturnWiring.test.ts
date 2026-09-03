import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [ADR-0053 §2.4] 챗 복귀 표식의 **소비 지점**을 소스로 잠근다.
 *
 * 이 계약이 필요한 이유는 실패가 조용하기 때문이다. 표식을 못 읽으면 에러도 토스트도 없이
 * **로그인에 성공한 부모가 같은 로그인 화면에 남는다** — 그리고 그 화면은 «로그인하세요»라고
 * 말하고 있다. 계측으로도 안 잡힌다(`chat_paywall_login_done`이 아예 안 오른다).
 */

const SRC = readFileSync("src/pages/Login.tsx", "utf8");

test("🔴 [회귀] 표식 소비가 마운트 effect 하나에만 걸려 있지 않다", () => {
  // 마운트 effect는 deps가 안정 참조라 **1회만** 돈다. 이메일 로그인은 같은 `/login`
  // 라우트로 SPA 이동하므로 리마운트가 없고, 그러면 세션이 방금 생겼는데 볼 사람이 없다.
  // 카카오는 전면 리다이렉트라 우연히 동작한다 — 그 우연에 기대지 않는다.
  const uses = SRC.match(/resumeChatLoginIfPending\(\)/g)?.length ?? 0;
  assert.ok(uses >= 3, `소비 지점이 ${uses}곳 — 마운트 + 로그인 + 가입 셋이어야 한다`);
});

test("🔴 [회귀] 두 handler가 기본 낙하보다 **먼저** 표식을 본다", () => {
  // `returnTo`가 이 화면 자신(`/login?chat-return=1`)이라, 순서가 뒤집히면 그대로 죽은 끝이다.
  const falls = [...SRC.matchAll(/navigate\(returnTo \?\? "\/my-library"/g)];
  assert.equal(falls.length, 2, "기본 낙하 지점이 둘이어야 한다(로그인·가입)");
  for (const m of falls) {
    const before = SRC.slice(Math.max(0, m.index! - 400), m.index!);
    assert.match(
      before,
      /if \(await resumeChatLoginIfPending\(\)\) return;/,
      "기본 낙하 앞에 표식 판정이 없다",
    );
  }
});

test("🔴 [회귀] 이야기를 못 찾아도 로그인 화면에 가두지 않는다", () => {
  // 표식은 이미 지운 뒤라 다시 시도할 수도 없다. 그냥 return하면 인증된 사용자가
  // `/login?chat-return=1`에 남는다(호출부의 기본 낙하도 같은 자리로 돌아온다).
  assert.match(SRC, /if \(!saved\) \{[\s\S]{0,400}navigate\("\/my-library"/);
});

test("표식은 세션이 설 때까지 지우지 않는다 — 로그인하러 온 사람의 것을 뺏지 않는다", () => {
  assert.match(
    SRC,
    /is_anonymous\) return false;[\s\S]{0,200}removeItem\(CHAT_LOGIN_RETURN_KEY\)/,
  );
});

test("🔴 [브라우저 실측 회귀] 표식이 없어도 챗 복귀 착지면 여기 가두지 않는다", () => {
  // 실측에서 표식이 안 써진 세션을 만났다 — 답이 하나도 없어 `saveProgress`가 로컬 기록을
  // 만들지 않았고(`hasResumableProgress`), 그러면 심을 `savedId`가 없다. 그 상태로 로그인하면
  // `returnTo`가 이 화면 자신이라 기본 낙하가 같은 자리로 돌아와 **인증된 사용자가 갇힌다.**
  // 원인은 그것 하나가 아니다 — sessionStorage 차단·저장 실패·형식 변경도 같은 자리로 온다.
  // 그래서 «표식이 있나»가 아니라 «여기가 챗 복귀 착지인가»로 책임 범위를 잡는다.
  assert.match(SRC, /const isChatReturnLanding = intent === "chat-return";/);
  assert.match(SRC, /if \(!marker && !isChatReturnLanding\) return false;/);
});
