/**
 * [게임 여정] 포털 전주 — 음표 스케줄만 담는 순수 모듈(WebAudio 의존 0).
 *
 * ## 왜 "효과음"이 아니라 "전주"인가
 * 현행 sfxPortalOpen은 220→880Hz(A3→A5) 글리산도였다. 게임 BGM은 C major·BPM 120이라
 * **조성도 박자도 맞지 않아** 포털이 끝나고 곡이 시작되면 두 소리가 남남이었다.
 * 이 스케줄은 게임곡과 같은 조성·템포로, 마지막 펜타 음이 끝나는 자리에
 * 게임곡 첫 마디 C 화음이 들어오도록 짜여 있다 — **도착 효과음이 따로 없다.**
 *
 * ## 구조 (4초 2마디, 2026-08-02)
 *   뜸(0~2000ms)       G 페달(도미넌트) — 해소를 요구하며 대기 창 전체를 덮는다
 *   릴리즈(R)          B3 이끔음 — 아이가 문을 민 순간(또는 자동 2000ms)
 *   파문(R~4000ms)     C 펜타토닉 상행 8분음표 → 마지막 음이 다운비트 직전에 닫힌다
 *
 * ## 왜 음 개수가 고정이 아닌가
 * 아이가 일찍 밀면 파문이 길어진다(최대 3000ms = 12개 8분음표). 6음 고정이면
 * 상행이 1500ms에 끝나고 나머지가 정적이 된다. 그래서 사다리를 **2옥타브**로 넓히고
 * 파문 길이만큼 올라간다 — **일찍 밀수록 더 높이 올라간다.**
 * 벌이 아니라 보상이다(ADR-0015 스테이크≠벌): 늦게 밀어도 8음 한 옥타브는 온전히 오른다.
 */
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS, PORTAL_SNAP_MS } from "./portalTiming.ts";

export type PortalNote = {
  from: number;
  to?: number;
  durMs: number;
  type: OscillatorType;
  gain: number;
  delayMs: number;
};

/**
 * C 장5음계 상행 사다리 — 2옥타브. 게임곡의 어느 코드(C·Am·F·G) 위에서도 불협이 없다.
 * 파문 길이가 몇 개를 쓸지 정한다(자동 8개 = C4~E5, 가장 이른 탭 12개 = D6까지 두 옥타브).
 */
export const PENTATONIC_LADDER = [
  261.63, 293.66, 329.63, 392.0, 440.0, // C4 D4 E4 G4 A4
  523.25, 587.33, 659.25, 783.99, 880.0, // C5 D5 E5 G5 A5
  1046.5, 1174.66, // C6 D6
];

/** 옛 이름 — 자동 경로(1마디 파문)에서 실제로 울리는 8음. 상행 검증이 이 배열에 붙어 있다 */
export const PENTATONIC_RISE = PENTATONIC_LADDER.slice(0, PORTAL_SPREAD_MS / PORTAL_SNAP_MS);

/**
 * ① 뜸 — G 페달. 주파수를 거의 안 올린다(기대는 아직 해소되지 않는다).
 * 대기 창 전체를 덮으므로 아이가 언제 밀든 그 아래에 도미넌트가 깔려 있다.
 * 포털 시작 시점에 예약된다(릴리즈 시각을 아직 모른다).
 */
export function portalPoolSchedule(): PortalNote[] {
  return [
    { from: 98, to: 98, durMs: PORTAL_POOL_MS + 20, type: "sine", gain: 0.26, delayMs: 0 },
    { from: 196, to: 196, durMs: PORTAL_POOL_MS + 20, type: "triangle", gain: 0.09, delayMs: 0 },
  ];
}

/**
 * ②③ 릴리즈 + 파문 — 문이 열리는 순간 예약된다. `delayMs`는 **그 순간 기준 상대 시각**이다.
 * 상행 음 개수 = 파문 길이 ÷ 8분음표. 마지막 음이 끝나는 자리가 곧 게임곡 다운비트다.
 */
export function portalRiseSchedule(spreadMs: number): PortalNote[] {
  const count = Math.max(1, Math.min(PENTATONIC_LADDER.length, Math.round(spreadMs / PORTAL_SNAP_MS)));
  // ② 릴리즈 — B3 이끔음. 파문이 나가는 타격점
  const notes: PortalNote[] = [{ from: 246.94, durMs: 150, type: "triangle", gain: 0.2, delayMs: 0 }];
  // ③ 파문 — 상행 8분음표. 아래 옥타브에만 배음을 옅게 얹어 "빛"의 질감을 준다
  //    (위 옥타브까지 얹으면 2kHz대가 날카로워져 아동 청감에 거칠다)
  for (let i = 0; i < count; i++) {
    const f = PENTATONIC_LADDER[i];
    const at = i * PORTAL_SNAP_MS;
    notes.push({ from: f, durMs: PORTAL_SNAP_MS - 10, type: "triangle", gain: 0.2, delayMs: at });
    if (f * 2 <= 1200) notes.push({ from: f * 2, durMs: PORTAL_SNAP_MS - 70, type: "sine", gain: 0.055, delayMs: at });
  }
  return notes;
}

/**
 * 전체 타임라인(절대 시각) — 테스트가 "전주가 포털 끝까지 이어지는가"를 재는 용도.
 * 재생은 pool/rise를 따로 예약한다(릴리즈 시각이 런타임에 정해지므로).
 */
export function portalIntroSchedule(releaseAtMs: number = PORTAL_POOL_MS): PortalNote[] {
  // 도착(PORTAL_MS)은 릴리즈가 언제든 고정이다 — 남는 시간이 곧 파문 길이
  const spreadMs = PORTAL_MS - releaseAtMs;
  return [
    ...portalPoolSchedule(),
    ...portalRiseSchedule(spreadMs).map((n) => ({ ...n, delayMs: n.delayMs + releaseAtMs })),
  ];
}
