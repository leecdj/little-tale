/**
 * [게임화 1단계] SFX 큐 레지스트리 + 음소거 영속 — 스펙 §3.2
 * 소리는 가산점, 의존 아님 — 재생 실패는 전부 무음 통과 (useSfx가 담당).
 * 짧은 타악기형만 (TTS 내레이션 위에 깔리지 않게) — 에셋 큐레이션 기준은 Task 8.
 */

export type SfxCue =
  | "card-appear"
  | "card-select"
  | "scene-complete"
  | "fragment-collect"
  | "fragment-embed";

export const SFX_VARIANTS: Record<SfxCue, string[]> = {
  "card-appear": ["/sfx/card-appear.mp3"],
  // 샘플 단일 유지 — 사용자 확정 2026-07-12(샘플 로테이션 폐기), card-select-2/3.mp3는 디스크 보관(추후 교체용).
  // 피치 변주는 2026-07-14 재개(playbackRateForCue) — 샘플과 피치는 별개 결정.
  "card-select": ["/sfx/card-select-1.mp3"],
  "scene-complete": ["/sfx/scene-complete.mp3"],
  // fragment-collect: 2026-07-12 제거된 옛 수집음(무작위 타이밍). 레지스트리만 보존(현재 미재생).
  "fragment-collect": ["/sfx/fragment-collect.mp3"],
  // fragment-embed: 조각이 헤더 트래커에 '박히는' 순간 재생 — 사용자 선택 '반짝'(마법 3음 상승, 2026-07-15).
  //   fragment-collect와 별개 큐: fly-to 종료(onFlyComplete)와 동기, 무작위 아님.
  "fragment-embed": ["/sfx/fragment-embed.mp3"],
};

/**
 * 큐별 재생 볼륨 — 기본 0.55.
 *
 * 예전엔 `useSfx`가 모든 mp3에 0.55를 그대로 먹였다. 그 결과 **카드가 뜨는 소리**가
 * **아이가 카드를 누르는 소리**(합성 ②)보다 9dB 컸다 — 손이 닿은 쪽이 더 조용한 역전.
 * 편집장 판정(2026-08-03): 등장은 조금 낮추고 탭을 크게. 여기서 낮추는 건 등장 하나뿐이라
 * 큐마다 값을 갖게 하고, 나머지는 기존 0.55를 유지한다(조각·장면 완성의 크기는 판정 대상이 아니었다).
 */
export const SFX_VOLUME: Record<SfxCue, number> = {
  "card-appear": 0.46, // −1.5dB. "아주 조금만 작게"
  "card-select": 0.55, // 미재생(합성 ②로 대체) — 되살릴 때를 위한 기준값
  "scene-complete": 0.55,
  "fragment-collect": 0.55, // 미재생
  "fragment-embed": 0.55,
};

export function volumeForCue(cue: SfxCue): number {
  return SFX_VOLUME[cue] ?? 0.55;
}

export function pickSfxSrc(cue: SfxCue, rand: () => number = Math.random): string {
  const variants = SFX_VARIANTS[cue];
  return variants[Math.min(variants.length - 1, Math.floor(rand() * variants.length))];
}

/** 피치 변주 0.92~1.08 — 같은 파일도 매번 다르게 들리게 (에셋 추가 없는 변형) */
export function pickPlaybackRate(rand: () => number = Math.random): number {
  return 0.92 + rand() * 0.16;
}

/**
 * 큐별 피치 정책 — card-select 피치 고정(2026-07-12)을 부분 재오픈(사용자 확정 2026-07-14):
 * 단일음 10회 반복 습관화 방지. 샘플은 여전히 card-select-1 하나(로테이션 없음).
 * 3종 샘플 로테이션은 실플레이에서 피치만으로 부족할 때 재론 (몰입 스프린트 S6).
 */
export function playbackRateForCue(_cue: SfxCue, rand: () => number = Math.random): number {
  return pickPlaybackRate(rand);
}

/** 큐별 햅틱 — 탭 계열은 한 틱, 완성 계열은 짧은 패턴. 미지원(iOS)·차단 무해 통과. */
const HAPTIC_BY_CUE: Partial<Record<SfxCue, number | number[]>> = {
  "card-select": 12,
  "fragment-collect": 18,
  "fragment-embed": 14, // 박힘 = 한 틱, 짧게
  "scene-complete": [24, 60, 36],
};

export function vibrateForCue(
  cue: SfxCue,
  nav: { vibrate?: (pattern: number | number[]) => boolean },
): void {
  const pattern = HAPTIC_BY_CUE[cue];
  if (!pattern) return;
  try {
    nav.vibrate?.(pattern);
  } catch {
    /* 권한 차단 등 — 햅틱은 가산점 */
  }
}

const MUTE_KEY = "lt-sfx-muted";

export function readSfxMuted(storage: Pick<Storage, "getItem">): boolean {
  try {
    return storage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSfxMuted(storage: Pick<Storage, "setItem">, muted: boolean): void {
  try {
    storage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* private mode 등 — 무해 통과 */
  }
}
