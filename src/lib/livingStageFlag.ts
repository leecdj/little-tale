/**
 * livingStageFlag — 「살아 있는 무대」 개편의 **단일 스위치**.
 *
 * 무엇을 켜나: 챗 무대의 배경을 정지 그림 → **루프 영상**으로 바꾸고, 이어서 말풍선·
 * 「톡!」·고른 카드 보드를 새 규격으로 바꾼다(단계적으로 이 플래그 뒤에 쌓는다).
 *
 * 🔴 OFF 면 **지금과 완전히 같아야 한다.** 영상 파일이 있어도 쳐다보지 않는다.
 *    무대 전체를 한 번에 갈아끼우는 변경이라, 되돌릴 자리가 한 곳이어야 한다.
 *
 * 기본 OFF — 명시적으로 켤 때만 켠다. 판정 값은 companionFlag 와 같은 어휘를 쓴다
 * (on/true/1) — 스위치마다 규칙이 다르면 Preview 환경변수에서 사고가 난다.
 */
export const isLivingStageEnabled = (): boolean =>
  ["on", "true", "1"].includes(String(import.meta.env.VITE_LIVING_STAGE ?? "").trim().toLowerCase());
