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

// 상대경로 + .ts 확장 — node --test(ESM)가 이 모듈을 import할 수 있게(리포 관례)
import { unlockUxSfx } from "./uxSfx.ts";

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
 *
 * 🔴 `playbackRate`도 지운다(2026-08-19). 이 풀은 **네 소비처가 공유**한다 —
 *    챗 버블(`useBubbleSequencer`)이 회전 대여로,
 *    힌트 음성(`useQuestionAudio`)·부록(`useAppendixAudio`)이 전용 대여(claim)로 쓴다.
 *    챗만 감속(CHAT_PLAYBACK_RATE=0.9)하는데, 그 엘리먼트가 리셋 없이 다음 소비처로
 *    돌아가면 티저·힌트·부록까지 조용히 느려진다. 대여 계약 = "깨끗한 엘리먼트".
 */
/**
 * 🔴 **대여는 «깨끗한 엘리먼트»를 준다** — 핸들러를 남긴 채 넘기면 지나간 소비처의 콜백이
 *    다음 재생에 붙어 산다. `ontimeupdate`만 빠져 있던 것을 2026-08-27 검수에서 잡았다.
 *    챗 턴 원테이크(ADR-0041)가 `timeupdate`로 버블을 드러내면서 실제 위험이 됐다.
 *    그 소비처의 seq 가드가 지금은 막아 주지만, 그건 **소비처가 우연히 방어적인 것**이지
 *    풀이 계약을 지킨 게 아니다. 다음 소비처는 그만큼 방어적이지 않을 수 있다.
 */
export function acquireBlessedAudio(): HTMLAudioElement {
  if (pool.length === 0) return new Audio();
  const el = pool[poolIdx++ % pool.length];
  try {
    el.pause();
    el.onended = null;
    el.onerror = null;
    el.ontimeupdate = null; // ⚠️ 대여 계약 = «깨끗한 엘리먼트» — 근거는 acquireBlessedAudio 위 주석
    el.currentTime = 0;
    el.loop = false;
    el.playbackRate = 1; // ⚠️ 아래 주석 참조 — 대여는 항상 등속으로 시작한다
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
    el.ontimeupdate = null; // ⚠️ 대여 계약 = «깨끗한 엘리먼트» — 근거는 acquireBlessedAudio 위 주석
    el.currentTime = 0;
    el.loop = false;
    el.playbackRate = 1; // 회전 대여와 같은 이유 — 챗이 남긴 감속을 물려받지 않는다
  } catch { /* ignore */ }
  return el;
}

// ── ②-b 효과음 전용 축복 풀 — 낭독 풀과 **분리한다** ─────────────────────────
/**
 * 왜 별도 풀인가 (2026-08-05):
 * ⑴ mp3 효과음(`useSfx`)은 원래 `new Audio()`를 썼다. 그 파일 헤더는 "탭 시점 재생
 *    (제스처 내)이라 별도 언락 불필요"를 전제로 적혀 있는데, **조각 착지음
 *    (`fragment-embed`)과 장면 완성음(`scene-complete`)은 탭이 아니라 탭 +1.8초 뒤
 *    MomentReward의 애니메이션 완료 콜백/안전망 타이머에서 운다.** 제스처 밖에서
 *    태어난 엘리먼트의 play()는 iOS가 거부한다 — 이 파일 ②가 존재하는 바로 그 이유다.
 *    (증상: "조각을 모았는데 소리가 안 난다".)
 * ⑵ 그렇다고 낭독 풀(`acquireBlessedAudio`)을 같이 쓰면 **대여가 곧 pause**라서,
 *    효과음 한 번이 재생 중인 버블 낭독을 끊는다(두 목소리 방지 장치가 거꾸로 문다).
 *    그래서 회전 풀을 따로 둔다.
 *
 * 크기 2 = 겹칠 수 있는 최대(등장음 + 조각 착지음). 부족하면 가장 오래된 것이 잘리는데,
 * 효과음은 0.15~0.9초라 실질 충돌이 없다.
 */
const SFX_POOL_SIZE = 2;
let sfxPool: HTMLAudioElement[] = [];
let sfxIdx = 0;

/**
 * 효과음용 축복 엘리먼트 대여(라운드로빈). **언락 전이면 null** — 호출부가
 * `new Audio()`로 떨어져 종전 동작을 유지한다(소리는 가산점, 실패는 무음 통과).
 */
export function acquireBlessedSfx(): HTMLAudioElement | null {
  if (sfxPool.length === 0) return null;
  const el = sfxPool[sfxIdx++ % sfxPool.length];
  try {
    el.pause();
    el.onended = null;
    el.onerror = null;
    el.ontimeupdate = null; // ⚠️ 대여 계약 = «깨끗한 엘리먼트» — 근거는 acquireBlessedAudio 위 주석
    el.currentTime = 0;
    el.loop = false;
  } catch { /* ignore */ }
  return el;
}

// ── ③ 세션 키퍼 — 무음 루프로 iOS 오디오 세션을 미디어 모드에 고정 (PR#607) ──
let keeper: HTMLAudioElement | null = null;
/** 마지막 키퍼 재가동 시도 시각(ms) — 200ms 페이드 틱에서 불려도 실제 시도는 드물게 */
let lastPokeMs = 0;
/** 재가동 시도 최소 간격(ms). 실패가 반복돼도 초당 1회를 넘기지 않는다. */
const KEEPER_POKE_INTERVAL_MS = 2000;

/**
 * 키퍼가 죽어 있으면 되살린다 — **BGM이 살아 있는 동안 주기적으로 불린다**(`useBgm`의 페이드 틱).
 *
 * ## 왜 visibilitychange만으로는 부족한가
 * 키퍼는 iOS 오디오 세션을 미디어 모드에 붙들어 WebAudio(BGM)가 강등되지 않게 하는 유일한
 * 장치다(커밋 `772aa9ae`). 그런데 종전엔 되살아나는 계기가 **`visibilitychange` 하나뿐**이었다.
 * 키퍼는 그 밖의 이유로도 멈춘다 — iOS 세션 인터럽션, 다른 미디어에 세션을 뺏김, 메모리 압박.
 * 그 경우 화면은 계속 보이므로 `visibilitychange`가 영영 안 오고, **세션이 강등된 채로 남아
 * 그 세션 내내 BGM만 무음**이 된다(낭독은 HTMLAudio라 계속 들린다 = 관측된 비대칭).
 *
 * 새 타이머를 만들지 않는다 — 이미 200ms마다 도는 BGM 페이드 틱에 얹는다. 대부분의 호출은
 * `paused` 불리언 하나만 보고 끝나고, 실제 재생 시도는 위 간격으로 스로틀한다.
 * 언락 전(키퍼 없음)에는 아무 일도 하지 않는다 — 제스처 없는 재생은 어차피 거부된다.
 */
export function pokeAudioKeeper(nowMs = Date.now()): void {
  if (!keeper || !keeper.paused) return;
  if (nowMs - lastPokeMs < KEEPER_POKE_INTERVAL_MS) return;
  lastPokeMs = nowMs;
  try {
    void keeper.play().catch(() => {});
  } catch {
    /* 키퍼는 보조 장치 — 실패해도 본 흐름은 간다 */
  }
}

/**
 * 첫 제스처 핸들러에서 호출 — 키퍼 시작 + 공유 컨텍스트 언락 + 풀 축복 + 플래그 set.
 * 전부 실패해도 graceful(탭 재생 fallback) — 본 흐름은 죽지 않는다.
 */
export function unlockAudioOnGesture(): void {
  // iOS 16.4+: 세션을 «재생»으로 선언 — 무음 스위치가 켜져 있어도 배경음악(WebAudio)이 들린다.
  // 없으면 낭독(HTMLAudio)만 나오고 노래만 조용한 폰이 생긴다(편집장 실기기 2026-10-11). 미지원 브라우저는 무시.
  try {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
  } catch { /* 보너스 */ }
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
    // 효과음 전용 풀 — 낭독 풀과 분리(대여 = pause라 섞으면 목소리가 잘린다, ②-b 주석)
    if (sfxPool.length === 0) {
      for (let i = 0; i < SFX_POOL_SIZE; i++) {
        const el = new Audio(silent);
        void el
          .play()
          .then(() => el.pause())
          .catch(() => {});
        sfxPool.push(el);
      }
    }
  } catch { /* ignore — 언락 부속은 전부 보너스 */ }
  // [사운드 팔레트 · DESIGN §12] uxSfx는 자체 AudioContext를 쓴다(합성 그래프가 따로다).
  // 여기서 함께 깨워 두지 않으면 **제스처 밖에서 우는 큐**(그림 완성·대기 앰비언트·결제 성공)가
  // 첫 회에 통째로 죽는다 — 특히 책장→/preview 직행 경로(검수 2026-08-03).
  try { unlockUxSfx(); } catch { /* 보너스 */ }
  markAudioUnlocked();
}

/** 테스트 전용 — 모듈 상태 리셋. */
export function resetAudioUnlockForTest(): void {
  unlocked = false;
  sharedCtx = null;
  pool = [];
  poolIdx = 0;
  sfxPool = [];
  sfxIdx = 0;
  keeper = null;
  silentSrc = null;
  lastPokeMs = 0;
}

/** 리스너를 달 대상(테스트 주입용) — `document`가 이 모양을 만족한다. */
export interface GestureTarget {
  addEventListener(type: string, handler: () => void, options?: unknown): void;
  removeEventListener(type: string, handler: () => void, options?: unknown): void;
}

/** 언락 트리거로 인정하는 제스처. iOS는 pointerdown이면 충분하지만 키보드·구형 터치도 받는다. */
const UNLOCK_GESTURES = ["pointerdown", "touchstart", "keydown"] as const;

/**
 * 아직 언락 전이면 **첫 제스처에서 한 번** 언락한다. 이미 언락됐으면 아무것도 하지 않는다.
 *
 * 왜 필요한가 (채팅 진입 로그인 B단계): 언락 상태(`unlocked`·`sharedCtx`·`pool`)는 **모듈 변수**라
 * 풀 페이지 로드로 소멸한다. 평소엔 홈의 "시작" 탭 제스처 안에서 언락하고 SPA 이동이라 유지되는데,
 * **로그인하러 다른 사이트에 다녀오면 그 제스처가 없다** → iOS가 Q1 음성·진입 BGM을 거부한다
 * (T2가 뿌리 뽑은 "진입~Q1 무음"이 정확히 이 형태로 되살아난다).
 *
 * 새로고침·북마크 진입도 같은 상황이므로 게이트와 무관하게 이득이다.
 *
 * @returns 정리 함수(언마운트 시 호출). 언락 후에는 스스로도 떼어낸다.
 */
export function armUnlockOnFirstGesture(target?: GestureTarget | null): () => void {
  if (isAudioUnlocked()) return () => {};
  const t = target ?? (typeof document !== "undefined" ? (document as unknown as GestureTarget) : null);
  if (!t) return () => {};

  let done = false;
  const off = () => {
    if (done) return;
    done = true;
    for (const g of UNLOCK_GESTURES) {
      try { t.removeEventListener(g, onGesture, true); } catch { /* noop */ }
    }
  };
  function onGesture() {
    // ⚠️ 언락을 **먼저** 부른다 — 제스처 콜스택 안에서 실행돼야 iOS가 허용한다.
    try { unlockAudioOnGesture(); } finally { off(); }
  }
  for (const g of UNLOCK_GESTURES) {
    try { t.addEventListener(g, onGesture, true); } catch { /* noop */ }
  }
  return off;
}
