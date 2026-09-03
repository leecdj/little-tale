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

// ─────────────────────────────────────────────────────────────────────────────
// 검수 지적 2026-09-03 — 회귀 가드 둘. 둘 다 **조용히** 틀렸고 화면은 멀쩡해 보였다.
// ─────────────────────────────────────────────────────────────────────────────

test("🔴 [회귀] 세션 해석 전에는 초상 생성을 시작하지 않는다 (S10)", () => {
  // `customCharacter`는 첫 렌더에 이미 값이 있고 effect deps가 그것뿐이라, 가드가 없으면
  // 마운트 첫 커밋에서 돈다. 그때 이 화면의 useAuth는 authLoading=true라 draftMode가
  // 결정론적으로 "wait" → allowDraft가 언제나 false → 무세션 사용자는 이미지를 태운 뒤
  // throw하고, 폴백이 **두 번째** 생성으로 메운다(무료 구간 유료 이미지 2장 = S10 위반).
  assert.match(SRC, /if \(draftMode === "wait"\) return;/);
});

test("🔴 [회귀] 그 effect가 draftMode 전이에 다시 돈다 — deps에 있어야 한다", () => {
  // 위 가드만 넣고 deps를 안 고치면 초상이 **영영 안 구워진다**(더 나쁜 실패).
  assert.match(SRC, /\}, \[customCharacter, draftMode\]\);/);
});

test("🔴 [회귀] 빈 localStoryId로 초안 초상을 저장하지 않는다 (S3)", () => {
  // `currentStoryIdRef`는 Q1 답변 뒤 자동저장에서 처음 채워지는데 초상은 그보다 앞서 굽는다.
  // 빈 문자열로 부르면 draftPortrait의 H15 가드가 조용히 거부하고 재시도가 없어
  // 그 초상은 영영 기록되지 않는다 = 새로고침하면 편지·아바타가 빈다.
  assert.doesNotMatch(SRC, /localStoryId:\s*currentStoryIdRef\.current\s*\?\?\s*""/);
  assert.match(SRC, /pendingDraftPortraitRef/);
});

test("🔴 [회귀] id가 생기는 순간 보류분을 쓴다", () => {
  assert.match(SRC, /pendingDraftPortraitRef\.current;[\s\S]{0,200}saveDraftPortrait\(\{ localStoryId: id/);
});
