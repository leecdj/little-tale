/**
 * [게임 여정] 포털 전주 — 음표 스케줄만 담는 순수 모듈(WebAudio 의존 0).
 *
 * ## 왜 "효과음"이 아니라 "전주"인가
 * 현행 sfxPortalOpen은 220→880Hz(A3→A5) 글리산도였다. 게임 BGM은 C major·BPM 120이라
 * **조성도 박자도 맞지 않아** 포털이 끝나고 곡이 시작되면 두 소리가 남남이었다.
 * 이 스케줄은 게임곡과 같은 조성·템포로, 마지막 펜타 음이 끝나는 자리에
 * 게임곡 첫 마디 C 화음이 들어오도록 짜여 있다 — **도착 효과음이 따로 없다.**
 *
 * ## 3박 구조
 *   뜸(0~500ms)      G 페달(도미넌트) — 해소를 요구한다
 *   릴리즈(500ms)     B3 이끔음 — C로 가고 싶어지는 음
 *   파문(500~2000ms)  C 펜타토닉 상행 8분음표 6개 → 마지막 C5가 다운비트 직전에 닫힌다
 */
import { PORTAL_POOL_MS, PORTAL_SPREAD_MS } from "./portalTiming.ts";

export type PortalNote = {
  from: number;
  to?: number;
  durMs: number;
  type: OscillatorType;
  gain: number;
  delayMs: number;
};

/** C 장5음계 상행 — 게임곡의 어느 코드(C·Am·F·G) 위에서도 불협이 없다 */
export const PENTATONIC_RISE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

/** 8분음표 길이(ms) — BPM 120에서 250ms. 6음 × 250 = 1500ms = 파문 3박 */
const EIGHTH_MS = PORTAL_SPREAD_MS / PENTATONIC_RISE.length;

export function portalIntroSchedule(): PortalNote[] {
  const notes: PortalNote[] = [
    // ① 뜸 — G 페달. 주파수를 거의 안 올린다(기대는 아직 해소되지 않는다)
    { from: 98, to: 98, durMs: PORTAL_POOL_MS + 20, type: "sine", gain: 0.26, delayMs: 0 },
    { from: 196, to: 196, durMs: PORTAL_POOL_MS + 20, type: "triangle", gain: 0.09, delayMs: 0 },
    // ② 릴리즈 — B3 이끔음. 파문이 나가는 타격점
    { from: 246.94, durMs: 150, type: "triangle", gain: 0.2, delayMs: PORTAL_POOL_MS },
  ];
  // ③ 파문 — 상행 8분음표. 각 음에 옥타브 위 배음을 옅게 얹어 "빛"의 질감을 준다
  PENTATONIC_RISE.forEach((f, i) => {
    const at = PORTAL_POOL_MS + i * EIGHTH_MS;
    notes.push({ from: f, durMs: EIGHTH_MS - 10, type: "triangle", gain: 0.2, delayMs: at });
    notes.push({ from: f * 2, durMs: EIGHTH_MS - 70, type: "sine", gain: 0.055, delayMs: at });
  });
  return notes;
}
