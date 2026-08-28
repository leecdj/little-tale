/**
 * gamePlayDemoCopy.ts — 랜딩 게임 시연의 **모든 문장과 자산 경로**.
 * 설계: docs/superpowers/specs/2026-08-29-landing-game-demo-design.md §5
 *
 * ## 왜 컴포넌트가 아니라 여기인가
 * 컴포넌트에 문자열을 박으면 금칙 검사가 jsdom 렌더를 거쳐야 한다. `AppendixDemo`가 같은
 * 문제를 `appendixDemoBeats.ts`로 풀었다 — 값은 lib에, 가드는 `node --test`에.
 *
 * ## 🔴 금칙 4종 (`gamePlayDemoCopy.test.ts`가 강제한다)
 * ① **아이가 "배경"을 고른다는 서술** — `seed`는 랜덤이다(`qaSeed.ts:3` "호출부가 기존 랜덤 유지").
 *    아이가 실제로 고르는 것은 ⓐ테마 ⓑQ5 카드(게임 **속 사물**이 바뀐다 — `resolveGameSlot`,
 *    gameSlots.ts:131) ⓒ주인공 ⓓ게임 여부(ADR-0042)다. "배경을 고른다"는 허위 표시다.
 * ② **학습 효과 주장** — 근거를 요구한다(마케팅 감사 F1과 같은 계열).
 * ③ **후기 형식** — 별점·이름·나이·"후기" 라벨. `HomePage.tsx`의 기존 가드와 같은 규칙.
 * ④ **무조건적 종료 약속** — `PLAY_MAX_MS`(45s)는 **한 판** 상한이고 「한 번 더」에는 횟수
 *    제한이 없다(`GameStage.tsx:302` `setRunId((n) => n + 1)`, 새 판은 상한을 새로 받는다).
 *    그래서 "45초 안에 끝나요"는 거짓이고, 문장에 **"한 판"**이 반드시 들어간다.
 *
 * ⚠️ 카피를 고칠 일이 생기면 **이 파일만** 고친다. 컴포넌트가 문자열을 갖게 되는 순간
 *    금칙 게이트 밖으로 나간다.
 */
export const GAME_DEMO_COPY = {
  title: "이야기가 막힌 순간, 아이가 직접 해요",
  guarantee: "한 판은 45초를 넘지 않아요. 언제든 건너뛸 수 있어요",
  /**
   * 숫자는 `GAME_SLOTS` 개수와 묶여 있다 — 슬롯이 늘거나 줄면 테스트가 깨져서 알게 된다.
   * "24종"은 편집장 판정이다(2026-08-29). AI는 "게임 24가지 · 이야기마다 하나씩"을 권고했고
   * (엔진은 8종이고 `dodge` 하나가 24 중 8개라 "종"이 오해를 만든다) 기각됐다 — 스펙 §1.1.
   */
  badge: "24종 게임",
} as const;

export type GameDemoClip = {
  /** `gameSlots.ts`의 키. **자산 파일명도 이 값**이다(캡처 스크립트 출력과 같은 이름) */
  slot: string;
  /** 썸네일 라벨 — 세계 이름 */
  label: string;
  /** 영상 대체 텍스트. 장식이 아니라 내용이므로 반드시 있다 */
  alt: string;
};

/**
 * 편집장 선택(2026-08-29). **순서가 곧 재생 순서**이고 `scripts/capture_game.mjs`의
 * `SHOTS` 순서와 같아야 한다. 엔진이 셋 다 다르다 — sparkle · dodge · catch.
 * (`dodge`가 24슬롯 중 8개라 셋 다 피하기가 될 위험이 있었는데 피했다.)
 */
export const GAME_DEMO_CLIPS: readonly GameDemoClip[] = [
  { slot: "adventure.2", label: "낮의 들판", alt: "들판에서 날아다니는 홀씨를 톡톡 터뜨리며 지나가는 게임 화면" },
  { slot: "adventure.0", label: "새벽 오솔길", alt: "새벽 오솔길에서 낙엽 더미를 폴짝 뛰어넘는 게임 화면" },
  { slot: "friendship.3", label: "소풍 언덕", alt: "소풍 언덕에서 바람에 떠오른 물건을 톡 잡아 모으는 게임 화면" },
] as const;

/** 자산 경로 — 확장자만 갈아끼운다. 파일은 `scripts/capture_game.mjs --encode`가 만든다 */
export const clipSrc = (slot: string, ext: "webm" | "mp4" | "jpg") =>
  `/assets/landing-game/${slot}.${ext}`;
