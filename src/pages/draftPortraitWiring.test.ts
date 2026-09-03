import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [ADR-0053] 초안 초상 배선 — 소스로 잠근다.
 *
 * `StoryStudio.tsx`는 supabase·React를 물어 `node --test`로 실행할 수 없다. 그래서 이
 * 파일은 **배선의 존재**만 본다(프록시). 동작 증명은 브라우저 실측(S2·S3·S10)이 한다 —
 * 이 테스트는 «누가 나중에 이 줄을 지웠는가»를 잡는 그물이지 품질 증거가 아니다.
 */

const SRC = readFileSync("src/pages/StoryStudio.tsx", "utf8");

test("초상 생성이 초안 모드를 넘긴다 — 세션 유무로 유추하지 않는다", () => {
  // `portraitOutcome.ts`가 적어 둔 이유: `userId == null`을 초안으로 읽으면 토큰 갱신 창의
  // 일시적 null에 걸린 **로그인 사용자가 조용히 dataURL로 굳는다**.
  assert.match(SRC, /allowDraft\s*[:=]/);
  assert.match(SRC, /draftMode(Ref\.current)?\s*===\s*"draft"/);
});

test("pending 결과를 초안에 저장한다 — 없으면 새로고침 한 번에 주인공이 사라진다", () => {
  assert.match(SRC, /saveDraftPortrait\(/);
});

test("마운트에서 초안 초상을 복원한다", () => {
  assert.match(SRC, /loadDraftPortrait\(/);
});

test("🔴 초상 복원이 리빌 편지 카드(네 번째 지점)까지 덮는다", () => {
  // 로컬 저장은 dataURL을 네 곳에서 벗긴다. patchPortraitUrl이 셋만 덮고 있었고,
  // 네 번째(messages[].portraitUrl)를 빼면 **편지 그림만 빈 채** 나머지는 멀쩡해 보인다.
  // 선택자가 revealPhase인 이유: 복원 시점엔 portraitUrl이 이미 undefined다.
  assert.match(SRC, /revealPhase !== "done"[\s\S]{0,160}portraitUrl: url/);
});

test("🔴 초안에서는 조연 초상 프리페치를 하지 않는다 (S10 · 절대룰 #8)", () => {
  // coverHelpee 프리페치는 PORTRAIT_PREFETCH_AFTER_QUESTION 게이트 밖이라 Q3에 발동한다.
  // 세션이 없으면 helperPortrait가 이미지를 다 구운 뒤 null을 반환하고(돈은 쓰고 버림),
  // 그 null promise가 캐시되어 PreviewStory의 `??` 폴백을 무력화한다.
  const guarded = SRC.match(/draftModeRef\.current !== "draft" && data\.coverHelpee/g)?.length ?? 0;
  const total = SRC.match(/data\.coverHelpee\) startPortraitPrefetch/g)?.length ?? 0;
  assert.ok(total > 0, "coverHelpee 프리페치 호출부가 사라졌다 — 이 테스트의 전제가 깨졌다");
  assert.equal(guarded, total, `프리페치 호출부 ${total}개 중 ${guarded}개만 초안 가드가 있다`);
});

test("🔴 벽 판정을 프런트 플래그 하나로 하지 않는다 (S11)", () => {
  // isChatPaywallCopyEnabled()를 직접 draftMode에 넘기면 「프런트 ON + Edge 미설정」에서
  // 벽이 걷힌다 — 무인증 1인 268원. 반드시 isWallLifted를 거친다.
  assert.match(SRC, /wallLifted:\s*isWallLifted\(/);
  assert.doesNotMatch(SRC, /wallLifted:\s*isChatPaywallCopyEnabled\(\)/);
});
