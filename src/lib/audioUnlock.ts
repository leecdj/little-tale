// 모바일 자동재생 정책: 첫 사용자 제스처에서 오디오 자원 일체를 언락.
// 이후 질문 자동재생(Sprout) 허용 판정에 사용.
//
// [T2 · 진입 오디오 총점검 2026-07-30] CEO 실기기 "진입~Q1 내내 노래·음성 무음,
// 두 번째 질문(=스튜디오 안 첫 탭 이후)부터 정상"의 구조적 원인 2개를 여기서 뿌리 뽑는다:
//  ①BGM: AudioContext가 스튜디오 마운트 시(제스처 밖) 생성돼 iOS가 suspended로 묶고,
//    스튜디오 안 첫 탭(pointerdown resume)에서야 풀렸다 → 진입~Q1 무음.
//    ⇒ 시작 탭 제스처 안에서 **공유 컨텍스트를 생성+resume**해 두고 useBgm이 재사용.
//  ②TTS: 버블마다 `new Audio()`를 제스처 밖에서 만들어 play() — 시작 탭에서 수 초가
//    지나면 iOS가 거부한다. 첫 버블에 이름이 들어가며(항상 콜드 합성 ~3s+) 거부가
//    "가끔"에서 "항상"이 됐다(원래 T1 "첫말 가끔 무음"의 뿌리).
//    ⇒ 제스처 안에서 **엘리먼트 풀을 미리 축복**(무음 재생→pause — 축복된 엘리먼트는
//    이후 프로그램적 src 교체+play가 허용되는 iOS 표준 패턴). 소비처는 새로 만들지
//    않고 풀에서 빌려 쓴다.
//  ③세션 키퍼(PR#607)의 무음 소스가 ~30ms mp3 루프(초당 ~33회 재시작 — 병적)였다
//    ⇒ 런타임 생성 1초 무음 WAV로 교체.

let unlocked = false;

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function markAudioUnlocked(): void {
  unlocked = true;
}

/** 1초 무음 WAV(8kHz·8bit·mono PCM) data URI — 런타임 생성(대형 리터럴 불필요). */
export function silentWavDataUri(seconds = 1): string {
  const rate = 8000;
  const n = Math.max(1, Math.round(rate * seconds));
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const w = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE");
  w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, "data"); v.setUint32(40, n, true);
  new Uint8Array(buf, 44).fill(128); // 8-bit PCM 무음 = 중앙값 128
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return `data:audio/wav;base64,${btoa(bin)}`;
}

let silentSrc: string | null = null;
function getSilentSrc(): string {
  if (!silentSrc) silentSrc = silentWavDataUri(1);
  return silentSrc;
}

// ── ① 공유 AudioContext — 제스처 안에서 생성+resume해야 iOS에서 살아난다 ──
let sharedCtx: AudioContext | null = null;

/** useBgm 등 WebAudio 소비자가 재사용할 언락된 컨텍스트. 없으면 null(소비자가 자체 생성). */
export function getSharedAudioContext(): AudioContext | null {
  return sharedCtx;
}

// ── ② 축복 엘리먼트 풀 — 제스처 안에서 play()된 엘리먼트는 이후 재생이 허용된다 ──
const POOL_SIZE = 4; // 한 턴 버블 최대 3 + 질문 낭독 1
let pool: HTMLAudioElement[] = [];
let poolIdx = 0;

/**
 * 축복된 오디오 엘리먼트 대여(라운드로빈). 소비처는 src 교체 후 play()한다.
 * 풀이 없으면(언락 전·데스크톱 직진입 등) 새 Audio — 종전 동작 그대로.
 * 대여 시 이전 사용 흔적(핸들러·재생)을 지운다 — 소비처가 자기 핸들러를 다시 단다.
 */
export function acquireBlessedAudio(): HTMLAudioElement {
  if (pool.length === 0) return new Audio();
  const el = pool[poolIdx++ % pool.length];
  try {
    el.pause();
    el.onended = null;
    el.onerror = null;
    el.currentTime = 0;
    el.loop = false;
  } catch { /* ignore */ }
  return el;
}

/**
 * 축복 엘리먼트 **전용** 대여 — 풀에서 꺼내 소유권을 넘긴다(회전 대상에서 제외).
 * useQuestionAudio처럼 엘리먼트를 캐시해 계속 쓰는 소비처용 — 회전 대여(acquire)와
 * 섞이면 같은 엘리먼트를 두 소비처가 잡아 소리가 뒤섞인다.
 */
export function claimBlessedAudio(): HTMLAudioElement {
  const el = pool.pop();
  if (!el) return new Audio();
  try {
    el.pause();
    el.onended = null;
    el.onerror = null;
    el.currentTime = 0;
    el.loop = false;
  } catch { /* ignore */ }
  return el;
}

// ── ③ 세션 키퍼 — 무음 루프로 iOS 오디오 세션을 미디어 모드에 고정 (PR#607) ──
let keeper: HTMLAudioElement | null = null;

/**
 * 첫 제스처 핸들러에서 호출 — 키퍼 시작 + 공유 컨텍스트 언락 + 풀 축복 + 플래그 set.
 * 전부 실패해도 graceful(탭 재생 fallback) — 본 흐름은 죽지 않는다.
 */
export function unlockAudioOnGesture(): void {
  try {
    const silent = getSilentSrc();
    // 키퍼: 세션을 미디어 모드에 고정 (iOS는 백그라운드 전환 시 pause — 복귀 시 재가동)
    if (!keeper) {
      keeper = new Audio(silent);
      keeper.loop = true;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && keeper && keeper.paused) {
          void keeper.play().catch(() => {});
        }
      });
    }
    void keeper.play().catch(() => {});
    // 공유 컨텍스트: 제스처 안 생성+resume — useBgm이 재사용해 진입 즉시 BGM
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC && !sharedCtx) sharedCtx = new AC();
    if (sharedCtx && sharedCtx.state === "suspended") void sharedCtx.resume().catch(() => {});
    // 축복 풀: 무음 재생→pause로 엘리먼트를 미리 허가 목록에 올린다
    if (pool.length === 0) {
      for (let i = 0; i < POOL_SIZE; i++) {
        const el = new Audio(silent);
        void el
          .play()
          .then(() => el.pause())
          .catch(() => {});
        pool.push(el);
      }
    }
  } catch { /* ignore — 언락 부속은 전부 보너스 */ }
  markAudioUnlocked();
}

/** 테스트 전용 — 모듈 상태 리셋. */
export function resetAudioUnlockForTest(): void {
  unlocked = false;
  sharedCtx = null;
  pool = [];
  poolIdx = 0;
  keeper = null;
  silentSrc = null;
}
