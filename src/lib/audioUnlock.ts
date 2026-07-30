// 모바일 자동재생 정책: 첫 사용자 제스처에서 무음 1회 재생해 오디오 컨텍스트 언락.
// 이후 질문 자동재생(Sprout) 허용 판정에 사용.
let unlocked = false;

const SILENT_MP3 =
  "data:audio/mp3;base64,SUQzBAAAAAABEVRYWFgAAAAtAAADY29tbWVudABCaWdTb3VuZEJhbmsuY29tAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function markAudioUnlocked(): void {
  unlocked = true;
}

/**
 * [T2 · iOS 세션 키퍼 2026-07-30] 무음 오디오를 **계속 루프**시켜 iOS 오디오 세션을
 * 미디어 재생 모드에 고정한다.
 *
 * 왜: BGM은 WebAudio(AudioContext) 출력이라 iOS에서 무음 스위치·세션 강등에 걸리지만,
 * TTS는 HTMLAudio(미디어 카테고리)라 안 걸린다. iOS는 HTMLAudio가 **재생 중일 때만**
 * 세션을 미디어 모드로 승격해 그동안만 WebAudio도 들리게 한다 — 실기기 증상
 * "TTS 읽을 때만 배경음이 나온다"(2026-07-30)와 그 전의 "버블 경계마다 끊긴다"
 * (경계에서 모드 널뛰기)의 공통 원인. 무음 루프가 도는 동안은 세션이 항상 미디어
 * 모드라 BGM이 끊기지 않는다(unmute.js 등 업계 표준 기법).
 *
 * - 콘텐츠가 무음이라 들리는 출력은 없다(볼륨 조작 아님 — 볼륨 0은 iOS가 최적화로
 *   무시할 수 있어 원본 무음 파일을 정상 볼륨으로 튼다).
 * - 백그라운드 전환 시 iOS가 pause시킬 수 있어 visibilitychange 복귀 시 재시도.
 * - 실패는 전부 무해(graceful) — 키퍼 없이도 기존 동작(승격 널뛰기)으로 돌아갈 뿐.
 */
let keeper: HTMLAudioElement | null = null;

function startSessionKeeper(): void {
  try {
    if (!keeper) {
      keeper = new Audio(SILENT_MP3);
      keeper.loop = true;
      // iOS는 백그라운드 전환 시 미디어를 pause시킨다 — 복귀하면 키퍼를 재가동
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && keeper && keeper.paused) {
          void keeper.play().catch(() => {});
        }
      });
    }
    void keeper.play().catch(() => {});
  } catch { /* ignore — 키퍼는 보너스, 본 흐름은 죽지 않는다 */ }
}

/** 첫 제스처 핸들러에서 호출 — 무음 키퍼 시작 + 플래그 set. 실패해도 graceful(탭 재생 fallback). */
export function unlockAudioOnGesture(): void {
  startSessionKeeper();
  markAudioUnlocked();
}
