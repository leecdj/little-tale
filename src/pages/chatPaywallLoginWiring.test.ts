import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [ADR-0053 D2 · §2.3] 페이월 로그인 스텝과 **초안 초상 업로드 순서**를 소스로 잠근다.
 *
 * 형제 계약(`chatPaywallRenderWiring.test.ts`)이 «DB row 없이 시트를 열지 않는다»를 잠갔다면,
 * 이 파일은 ADR-0053이 그 앞에 더한 두 가지를 잠근다 — **로그인이 부모 게이트 앞**이라는 것과
 * **초상이 dataURL인 채로 DB에 가지 않는다**는 것.
 */

const SRC = readFileSync("src/pages/StoryStudio.tsx", "utf8");

test("🔴 페이월 step을 resolvePayGate에서 유도한다 — 세 상태를 boolean으로 접지 않는다", () => {
  // 접으면 «세션 있는 부모가 첫 프레임에 로그인을 또 요구받는다»(감사 P0-5) 또는
  // «비로그인 부모가 어른 확인을 통과한 뒤에야 로그인을 만난다» 중 하나가 된다.
  assert.match(SRC, /step=\{\(\(\) => \{[\s\S]{0,300}resolvePayGate\(\{ authLoading, isLoggedIn \}\)/);
  assert.match(SRC, /g === "wait" \? "wait" : g === "login" \? "login" : "gate"/);
});

test("🔴 초안 초상 업로드가 saveProgressToDb **앞**이다", () => {
  // 순서가 뒤집히면 dataURL이 storyBible에 실려 stories row에 base64가 박히고,
  // 그 값은 이미지 앵커로 못 쓴다(Gemini는 HTTPS로 당긴다 — 절대룰 #8).
  const iUpload = SRC.indexOf("await uploadPendingDraftPortrait()");
  const iSave = SRC.indexOf("await saveProgressToDb();\n      if (!portraitReady");
  assert.ok(iUpload > 0, "uploadPendingDraftPortrait 호출이 없다");
  assert.ok(iSave > iUpload, "업로드가 DB 저장보다 뒤에 있다");
});

test("🔴 업로드 실패도 시트를 막는다 — 가드가 강해지는 방향으로만", () => {
  assert.match(SRC, /if \(!portraitReady \|\| !canOpenChatCheckout\(dbStoryIdRef\.current\)\)/);
});

test("🔴 초안 삭제는 가드를 통과한 **뒤**다 (S7)", () => {
  // 앞에서 지우면 실패한 플러시가 되돌아갈 곳을 잃는다.
  const iGuard = SRC.indexOf("if (!portraitReady || !canOpenChatCheckout");
  const iClear = SRC.indexOf("void clearDraftPortrait()");
  assert.ok(iClear > iGuard, "초안 삭제가 가드보다 앞에 있다 — 실패 시 초안이 사라진다");
});

test("🔴 로그인 이동이 한 함수다 — 한쪽만 표식을 심으면 그 경로만 책장으로 떨어진다", () => {
  assert.match(SRC, /const goToLoginForChat = \(\) => \{/, "goToLoginForChat 선언이 없다");
  const calls = SRC.match(/^\s+goToLoginForChat\(\);$/gm)?.length ?? 0;
  assert.equal(calls, 2, `호출부가 ${calls}곳 — 페이월 로그인 버튼과 openChatCheckout의 login 갈래 둘이어야 한다`);
  // 표식을 심는 곳은 그 함수 하나여야 한다(중복 구현 금지).
  const marks = SRC.match(/serializeChatLoginReturn\(/g)?.length ?? 0;
  assert.equal(marks, 1, `복귀 표식을 심는 곳이 ${marks}곳 — 하나여야 한다`);
});

test("🔴 로그인하러 나가기 전에 저장한다 — 저장 없이 나가면 돌아와도 이어할 것이 없다", () => {
  assert.match(SRC, /onLogin=\{\(\) => \{[\s\S]{0,300}saveProgress\(\);[\s\S]{0,200}goToLoginForChat\(\)/);
});
