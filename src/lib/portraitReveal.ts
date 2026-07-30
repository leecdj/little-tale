/**
 * [초상 공개 — 탭 방식] 아이가 **직접 열어야** 초상이 커진다 (사용자 결정 2026-07-31).
 *
 * 이전 방식(챗에 카드 자동 삽입)의 문제: 아무도 부르지 않았는데 대화 로그에 끼어들어
 * "뜬금없다 · 이야기와 안 이어진다"(CEO 실기기 관찰). 원인은 위치·크기가 아니라
 * **호출되지 않은 등장**이었다.
 *
 * 그래서 공개 주체를 시스템 → 아이로 뒤집는다:
 *   초상이 준비되면 **아무것도 안 뜬다.** 아바타에 빛이 한 번 돌 뿐이고(준비 신호),
 *   아이가 그 얼굴을 탭하면 그때 크게 열린다.
 *
 * 안 눌러도 손해 0 — 아바타는 이미 그 초상이다(fail-open). 새 메시지 0이라
 * 질문-답변 페어링·버블 시퀀서와 접점이 없다(기존 block 오염 결함이 구조적으로 불가능).
 */

/** 아바타에 "열 수 있음" 신호를 띄울지 — 준비됐고, 아직 안 열었고, 오버레이가 없을 때만. */
export function shouldOfferPortraitReveal(opts: {
  hasUrl: boolean;
  alreadyOpened: boolean;
  /** 게임 등 풀스크린 오버레이 중이면 신호가 가려져 낭비된다 */
  overlayActive: boolean;
}): boolean {
  return opts.hasUrl && !opts.alreadyOpened && !opts.overlayActive;
}
