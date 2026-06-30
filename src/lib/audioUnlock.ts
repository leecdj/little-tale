// 모바일 자동재생 정책: 첫 사용자 제스처에서 무음 1회 재생해 오디오 컨텍스트 언락.
// 이후 질문 자동재생(Sprout) 허용 판정에 사용.
let unlocked = false;

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function markAudioUnlocked(): void {
  unlocked = true;
}

/** 첫 제스처 핸들러에서 호출 — 무음 재생 시도 후 플래그 set. 실패해도 graceful(탭 재생 fallback). */
export function unlockAudioOnGesture(): void {
  try {
    const a = new Audio(
      "data:audio/mp3;base64,SUQzBAAAAAABEVRYWFgAAAAtAAADY29tbWVudABCaWdTb3VuZEJhbmsuY29tAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    );
    a.volume = 0;
    void a.play().catch(() => {});
  } catch { /* ignore */ }
  markAudioUnlocked();
}
