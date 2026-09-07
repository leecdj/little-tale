import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 오디오 시작 관문이 **배선된 채로 남아 있는지** 소스에서 확인한다.
 *
 * 왜 소스 검사인가: 이 계약은 "화면에 무엇이 보이나"가 아니라 **"Q1을 언제 시작하나"** 이고,
 * 그 판정은 StoryStudio(2000줄+)의 mount effect 안에 있다. 컴포넌트 테스트로 그 지점까지
 * 도달시키려면 라우터·세션·초상·TTS를 전부 세워야 하는데, 정작 지키려는 건 한 줄이다.
 * `kakaoLoginWiring.test.ts`와 같은 방침 — 계약이 한 줄이면 소스가 곧 계약이다.
 *
 * 🔴 지키는 것: **언락 없이 Q1을 시작하지 않는다.**
 * 오디오 언락은 모듈 변수라 전체 페이지 로드로 소멸한다(`audioUnlock.ts`). 카카오 로그인은
 * 전체 페이지 리다이렉트라 홈 "시작" 탭의 언락이 사라진 채 채팅에 도착한다. 그대로 시작하면
 * iOS가 Q1 음성과 진입 BGM을 거부하고, 아이가 Q1에 답하려 탭하는 순간에야 풀려
 * **"Q1만 무음, Q2부터 정상"** 이 된다(2026-07-31 CEO 실기기 관측).
 *
 * 이 가드가 없으면 관문이 조용히 사라져도 **아무 테스트도 깨지지 않고**, 실기기에서만 드러난다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const gate = codeOnly(readFileSync(join(srcDir, "components", "ChatStartGate.tsx"), "utf8"));

test("[오디오 관문] StoryStudio가 언락 없이는 **아무 턴도** 시작하지 않는다", () => {
  /**
   * 🔴 [2026-09-05] 검사 모양이 바뀌었다 — **계약이 넓어졌기 때문이다(좁아진 게 아니다).**
   *
   * 옛 검사는 리터럴 `if (!isAudioUnlocked()) { setNeedsStartGesture(true); return; }`를 찾았고,
   * 그 분기는 **「새 이야기」 갈래에만** 있었다. 복원 두 갈래(로그인 왕복 복귀·새로고침
   * 자동복원)는 그보다 **앞에서** return해 관문을 한 번도 만나지 못했고, 그래서 그 경로의
   * 첫 턴이 글자로만 지나갔다(2026-09-05 진단 — 「Q1 소리가 날 때도 안 날 때도 있다」).
   *
   * 이제 판정은 `shouldAskStartGesture` 한 곳이고 **복원보다 앞**이다. 순서까지 잠그는 것은
   * `chatStartGate.test.ts`이고, 여기서는 «관문 분기가 배선돼 있다»만 본다.
   */
  assert.match(
    studio,
    /shouldAskStartGesture\(\{[\s\S]{0,200}?\}\)\s*\)\s*\{\s*setNeedsStartGesture\(true\);?\s*return;?\s*\}/,
    "언락 판정 → 관문 분기가 없다. 이게 빠지면 카카오 복귀 시 첫 턴의 음성·BGM이 통째로 죽는다",
  );
  assert.match(
    studio,
    /hasTurnToStart:\s*willResume \|\| !didStartFirstQuestionRef\.current/,
    "관문이 «새 이야기»만 보고 복원을 안 본다 — 복원 경로가 다시 무음이 된다",
  );
});

test("[오디오 관문] 관문이 렌더되고, 탭이 언락을 부른다", () => {
  assert.match(studio, /needsStartGesture\s*&&\s*\(?\s*<ChatStartGate/, "관문이 렌더되지 않는다");
  assert.match(
    studio,
    /onStart=\{\(\)\s*=>\s*\{\s*unlockAudioOnGesture\(\);/,
    "onStart가 unlockAudioOnGesture를 **먼저** 부르지 않는다 — 제스처 콜스택을 벗어나면 iOS가 거부한다",
  );
});

test("[오디오 관문] Q1 생성에 1회 가드가 있다 — 관문 해제로 effect가 재실행된다", () => {
  // 관문 해제(setNeedsStartGesture(false))가 effect 의존성을 바꿔 재실행시키는 구조다.
  // ref 가드가 없으면 Q1이 두 번 생성돼 gpt-4o 콜과 버블이 겹친다.
  assert.match(studio, /didStartFirstQuestionRef\.current\s*=\s*true;?\s*\n?\s*generateFirstQuestion\(\)/);
  assert.match(studio, /if\s*\(didStartFirstQuestionRef\.current\)\s*return;/);
});

test("[오디오 관문] 관문 자체도 탭 1회만 통과시킨다", () => {
  assert.match(gate, /firedRef\.current/, "이중 실행 가드(firedRef)가 없다");
});
