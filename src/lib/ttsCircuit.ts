/**
 * ttsCircuit — 질문/버블 TTS 회로 차단기 (순수 모듈 상태, node:test 가능)
 *
 * 배경(2026-07-11): Typecast가 무료 계정 이상행동 감지로 403(UNUSUAL_ACTIVITY_DETECTED)을
 * 반환하면 모든 합성이 실패한다. 그 상태에서 버블마다 계속 재시도하면 차단을 악화시킬 뿐이라
 * 세션 내 TTS 시도를 멈춘다. 텍스트 폴백(1.5s 페이스)은 기존대로 동작 — 아이 플로우는 안 죽는다.
 *
 * [T1 2026-07-30] half-open 복구: 종전엔 한 번 열리면 **새로고침까지 영구 무음**이라
 * 모바일 일시 네트워크 실패 2회로 세션 전체 음성이 죽었다(RC1). 이제 쿨다운 경과 후
 * **프로브 1건**만 내보내 성공하면 닫고, 실패하면 쿨다운을 재시작한다 — 버스트 방지
 * 의도(한 번에 1건·쿨다운 동안 침묵)는 유지하면서 회복 경로만 연다.
 *
 * [검수 반영] 프로브에는 **신원 토큰**이 있다: 허가 시점의 토큰을 결과 기록에 되돌려줘야
 * 프로브로 인정된다. 신원 없는 전역 boolean이면, 회로가 열리기 전에 발사된 stale 요청
 * (탭-스킵·턴 전환으로 버려진 fetch — AbortController가 없어 끝까지 settle된다)이
 * 프로브 대기 창 안에서 settle될 때 프로브 자격을 훔쳐, 진짜 프로브의 성공이 무시되고
 * 회로가 계속 열려 있었다(무음 지속 재발).
 *
 * 규칙:
 * - 429(rate limit) → 즉시 열림, 쿨다운 5분(서버 창이 10분 — 더 두드리면 악화)
 * - 그 외 실패(5xx·네트워크 예외=0) 연속 2회 → 열림, 쿨다운 60s (단발 transient는 허용)
 * - 시도 허가는 `acquireTtsAttempt()` 한 곳: 닫힘 → {allowed, token:0(비프로브)},
 *   열림+쿨다운 경과 → 프로브 1건 {allowed, token>0}, 그 외 → 차단.
 *   ⚠️ allowed면 **즉시 fetch로 이어져야** 한다 — 허가만 받고 발사하지 않으면 프로브 슬롯이
 *   TTS_PROBE_TIMEOUT_MS 동안 잠긴다(만료 후 자동 회수).
 * - 프로브 성공(같은 토큰) → 닫힘 / 프로브 실패(같은 토큰) → 재개방+쿨다운 재시작 /
 *   응답 유실(언마운트·swallowed 예외) → 만료 후 다음 프로브 재허용
 * - 토큰 없는(stale·비프로브) 성공은 회로를 닫지 않고, 실패는 열린 회로의 쿨다운을 건드리지
 *   않는다(429 예외 — stale이어도 rate limit 증거는 유효). 신원 오귀속 원천 차단.
 * - `isTtsCircuitOpen()`은 **순수 조회**(부수효과 없음) — 가드는 acquireTtsAttempt로.
 */

const TTS_CIRCUIT_FAILURE_THRESHOLD = 2;
/** 일반 실패(5xx·네트워크) 후 재시도까지 대기 — transient 회복엔 충분, 버스트는 방지 */
export const TTS_RETRY_COOLDOWN_MS = 60_000;
/** 429 후 대기 — 서버 IP 창이 10분(600s)이라 그 절반 뒤에 1건만 찔러본다 */
export const TTS_RATE_LIMIT_COOLDOWN_MS = 300_000;
/** 프로브 응답이 이 시간 안에 성공/실패로 기록되지 않으면 유실로 보고 재프로브 허용 */
export const TTS_PROBE_TIMEOUT_MS = 30_000;

let consecutiveFailures = 0;
let open = false;
let cooldownUntil = 0;
let probeSeq = 0; // 프로브 토큰 발급 카운터 (0은 "비프로브"로 예약)
let activeProbe = 0; // 진행 중 프로브의 토큰, 0 = 없음
let probeDeadline = 0;

export interface TtsAttempt {
  allowed: boolean;
  /** 0 = 일반 시도(비프로브). >0 = half-open 프로브 — 결과 기록에 반드시 되돌려줄 것. */
  token: number;
}

/** fetch 직전에 호출 — 시도 허용 여부 + 이 시도의 신원. allowed면 즉시 발사해야 한다(헤더 주석). */
export function acquireTtsAttempt(now: number = Date.now()): TtsAttempt {
  if (!open) return { allowed: true, token: 0 };
  if (activeProbe !== 0) {
    if (now < probeDeadline) return { allowed: false, token: 0 }; // 프로브 진행 중 — 추가 시도 차단
    activeProbe = 0; // 응답 유실 — 만료 처리 후 아래에서 재프로브 판정
  }
  if (now >= cooldownUntil) {
    activeProbe = ++probeSeq;
    probeDeadline = now + TTS_PROBE_TIMEOUT_MS;
    return { allowed: true, token: activeProbe };
  }
  return { allowed: false, token: 0 };
}

/** 순수 조회 — 열림 = 지금 acquireTtsAttempt가 시도를 거부할 상태 (텍스트 폴백으로 진행). */
export function isTtsCircuitOpen(now: number = Date.now()): boolean {
  if (!open) return false;
  if (activeProbe !== 0 && now < probeDeadline) return true;
  return now < cooldownUntil;
}

/** token: acquireTtsAttempt가 준 값. 프로브 토큰이 일치할 때만 회로를 닫는다. */
export function recordTtsSuccess(token = 0): void {
  consecutiveFailures = 0;
  if (token !== 0 && token === activeProbe) {
    // 프로브 성공 = 서비스 회복. (stale/비프로브 성공은 토큰이 0이라 여기 못 온다)
    open = false;
    activeProbe = 0;
  }
}

/** status: HTTP 상태 코드, 네트워크 예외는 0. token: acquireTtsAttempt가 준 값. */
export function recordTtsFailure(status: number, now: number = Date.now(), token = 0): void {
  consecutiveFailures++;
  const isProbe = token !== 0 && token === activeProbe;
  if (isProbe) activeProbe = 0;
  // 열린 회로의 쿨다운은 프로브 결과와 429만 움직인다 — stale 실패가 다음 프로브를
  // 무한정 미루지 못하게(!open 가드). 닫힘→열림 전이는 기존 문턱 그대로.
  if (status === 429 || isProbe || (!open && consecutiveFailures >= TTS_CIRCUIT_FAILURE_THRESHOLD)) {
    open = true;
    cooldownUntil = now + (status === 429 ? TTS_RATE_LIMIT_COOLDOWN_MS : TTS_RETRY_COOLDOWN_MS);
  }
}

/**
 * 🔴 **턴 음성(kind:"turn")의 429 전용** — 회로를 열지 않는다 (2026-10-11 · 챗 무음 재발).
 *
 * 턴 경로의 서버 한도는 **캐시 미스(합성)에만** 걸린다 — 조회가 먼저고 히트는 세지 않는다
 * (`generate-tts` 의 `enforceSynthesisRateLimit`). 그런데 429 한 번이 위 규칙으로 회로를 열면
 * **5분 동안 히트 조회까지 전부 막혀** 씨딩된(공짜인) 턴이 줄줄이 무음이 됐다. 힌트 카드
 * 미리 받기도 같은 회로를 쓰므로, 카드 라벨 몇 장의 콜드 합성이 본 대화를 끄는 모양이었다.
 *
 * 429 는 «서버가 살아 있다»의 증거이기도 하다 — 그래서 프로브였다면 성공처럼 회로를 닫고,
 * 아니면 아무 상태도 바꾸지 않는다(연속 실패 수도 건드리지 않는다).
 */
export function recordTtsTurnRateLimited(token = 0): void {
  if (token !== 0 && token === activeProbe) {
    open = false;
    activeProbe = 0;
  }
}

/** 테스트 전용 — 프로덕션 코드에서 호출 금지 (세션 리셋은 새로고침). */
export function resetTtsCircuit(): void {
  consecutiveFailures = 0;
  open = false;
  cooldownUntil = 0;
  probeSeq = 0;
  activeProbe = 0;
  probeDeadline = 0;
}
