/**
 * [게임화 2단계] 앰비언트 BGM 코어 — 스펙 §4 가드레일
 * "노래" 아님(앰비언트만). 페이드 곡선·덕킹·음소거는 여기(순수), 재생은 useBgm.
 */

const BGM_THEMES = new Set(["adventure", "magic", "friendship", "family", "growth", "nature"]);

export function bgmSrc(theme?: string): string {
  const t = theme && BGM_THEMES.has(theme) ? theme : "adventure";
  return `/bgm/${t}.mp3`;
}

/** 상시 일관 볼륨(사용자 확정 2026-07-12 — 진행 페이드 폐기) */
export const BGM_BASE_VOLUME = 0.3;
/** 모바일 스피커가 더 크게 들린다는 사용자 확정(2026-07-14) — 어림값, 실기기로 조정 가능 */
export const BGM_BASE_VOLUME_MOBILE = 0.18;

/** TTS 내레이션(버블 reveal) 중 추가 감쇠 */
export const BGM_DUCK_FACTOR = 0.35;

export function targetBgmVolume(ducked: boolean, muted: boolean, isMobile = false): number {
  if (muted) return 0;
  const base = isMobile ? BGM_BASE_VOLUME_MOBILE : BGM_BASE_VOLUME;
  return base * (ducked ? BGM_DUCK_FACTOR : 1);
}

/** 페이드 한 틱 — target으로 step만큼 이동, 오버슛 없이 수렴 */
export function stepToward(current: number, target: number, step: number): number {
  if (Math.abs(target - current) <= step) return target;
  // IEEE754 잔차 제거(0.3-0.02=0.2799…) — 200ms 틱 누적 드리프트 방지 + 십진 수렴 보장
  return Math.round((current + Math.sign(target - current) * step) * 1e4) / 1e4;
}
