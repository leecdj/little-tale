/**
 * gameStageTiming.ts — 게임 셸 진입 타이밍 (ADR-0042).
 *
 * 포털(4초 파문·종이)은 사라졌다. 남은 연출은 **화면 중앙 아이리스 하나** — [게임하기] 탭 뒤
 * 게임 화면이 가운데 점에서 원으로 퍼진다. 짧아야 한다: 이 시간은 아이의 것이 아니다.
 * 450ms = 옛 reduced-motion 하드컷(PORTAL_REDUCED_MS)과 같은 값 — 그 경로는 이미 실사용으로 검증됐다.
 * 챗 BGM 빠른 페이드(FADE_STEP_FAST 0.15 × 200ms 틱 → 400ms)가 이 안에 0에 닿는다(bgmCore.test).
 */
export const GAME_OPEN_MS = 450;
