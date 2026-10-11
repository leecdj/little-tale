import { acquireTtsAttempt, recordTtsFailure, recordTtsSuccess, recordTtsTurnRateLimited } from "@/lib/ttsCircuit";

/**
 * turnAudioCache — 턴 원테이크 음성의 **선굽기와 재생이 공유하는** 캐시 (ADR-0041).
 *
 * 🔴 왜 공유해야 하나: 선굽기가 아직 굽는 중인데 재생이 따로 요청하면 서버는 캐시 미스로
 *    보고 **같은 턴을 두 번 합성한다**(비용 2배 + 지갑은 이미지와 공유). 여기 한 곳을 거치면
 *    재생이 진행 중인 선굽기에 **합류**한다.
 *
 * 수명: 모듈 변수 — 라우트 전환을 넘어 살고 전체 페이지 로드로 사라진다(새 문서 = 새 이야기).
 */

export interface TurnAudio {
  audioUrl: string;
  /** 씨딩된 턴에만 있다. 콜드 경로는 null이 정상 — 프런트가 글자수 비례로 추정한다. */
  offsets: number[] | null;
}

/** 클라 로컬 메모 키. **서버 캐시 키가 아니다** — 그건 서버가 bubbles로 유도한다(원본은 한 곳). */
const localKey = (storyId: string, bubbles: readonly string[]) => `${storyId}|${bubbles.join("|")}`;

/**
 * 받아 둔 URL 상한 — 넘으면 가장 오래된 것부터 버린다(Map은 삽입 순서를 지킨다).
 * 한 세션은 5~10건이라 평소엔 안 닿지만, 페이지 리로드 없이 여러 스토리를 도는 흐름
 * (편집장 QA 등)에서는 무한 누적된다(검수 지적 2026-08-27). URL만 들고 있어 항목당
 * 수십 바이트지만, 상한이 없는 캐시는 언젠가 문제를 만든다.
 */
const MAX_RESOLVED = 40;
const resolved = new Map<string, TurnAudio>();
const inFlight = new Map<string, Promise<TurnAudio | null>>();

/**
 * 🔴 **소리 파일을 미리 내려받아 기기 안 주소(blob:)로 바꾼다** (2026-10-11 · 챗 무음 재발).
 *
 * 종전엔 여기서 원격 URL만 받아 두고, 파일 자체는 재생할 때 `<audio>` 가 내려받았다.
 * 그런데 재생 쪽은 `play()` 가 **2.5초**(`FIRST_BUBBLE_SYNC_GRACE_MS`) 안에 시작 안 하면
 * 그 구간을 글로 넘기고 **소리를 버렸다**(useBubbleSequencer `startFloor`). 폰에서
 * 뭄바이 버킷의 mp3(콜드는 더 큰 wav)를 받는 시간이 그 2.5초를 넘나들었다 —
 * 「주소는 제때 왔는데 소리가 안 난다」. 9/15·10/07 수정은 주소 대기(8초)만 다뤘다.
 *
 * 바이트를 여기서 받으면 ⑴선굽기가 앞 턴이 말하는 동안 파일까지 받아 두고 ⑵재생은 네트워크
 * 0회로 즉시 시작한다. 받기가 실패하면 원격 URL 그대로 — 종전 동작과 같다.
 *
 * ⚠️ blob 은 `revokeObjectURL` 하지 않는다 — `useQuestionAudio` 가 같은 주소를 자기 캐시에
 *    들고 있어, 여기서 지우면 그쪽 재생이 깨진다. 한 세션 수십 건 × 수백 KB 라 새로고침까지 둔다.
 */
const BYTES_TIMEOUT_MS = 5000;
async function toPlayableUrl(url: string): Promise<string> {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return url;
  try {
    // 받기가 멈추면 원격 URL로 물러난다 — 이 대기가 «주소는 왔는데 무음»을 새로 만들면 안 된다.
    const signal = typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
      ? AbortSignal.timeout(BYTES_TIMEOUT_MS)
      : undefined;
    const res = await fetch(url, { signal });
    if (!res.ok) return url;
    const blob = await res.blob();
    return blob.size > 0 ? URL.createObjectURL(blob) : url;
  } catch {
    return url;
  }
}

/** 이 턴의 음성이 지금 굽는 중인가 — 대기 상한을 정할 때 쓴다(turnAudioWaitCapMs). */
export function isTurnAudioInFlight(storyId: string, bubbles: readonly string[]): boolean {
  return inFlight.has(localKey(storyId, bubbles));
}

/** 이미 받아 둔 것 — 있으면 네트워크 0회. */
export function peekTurnAudio(storyId: string, bubbles: readonly string[]): TurnAudio | null {
  return resolved.get(localKey(storyId, bubbles)) ?? null;
}

/**
 * 턴 음성 URL을 얻는다. 캐시 → 진행 중 요청 합류 → 없으면 새 요청.
 * 실패는 전부 null — 재생은 텍스트로 완주하고, 선굽기는 보너스를 잃을 뿐이다.
 */
export function requestTurnAudio(
  storyId: string,
  bubbles: readonly string[],
): Promise<TurnAudio | null> {
  const key = localKey(storyId, bubbles);
  const hit = resolved.get(key);
  if (hit) return Promise.resolve(hit);
  const running = inFlight.get(key);
  if (running) return running;

  const base = import.meta.env.VITE_SUPABASE_URL;
  const pub = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !pub || !bubbles.length) return Promise.resolve(null);
  // 연속 실패·429로 차단된 세션은 더 두드리지 않는다.
  const attempt = acquireTtsAttempt();
  if (!attempt.allowed) return Promise.resolve(null);

  const p = (async (): Promise<TurnAudio | null> => {
    try {
      const res = await fetch(`${base}/functions/v1/generate-tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${pub}` },
        /**
         * 🔴 조인된 스크립트를 보내지 않는다 — 서버가 bubbles로 만든다.
         *    클라가 스크립트를 만들면 원본이 둘이 되어 씨더 해시와 갈라진다.
         *
         * 🔴 **아이 이름도 보내지 않는다** (편집장 지시 2026-10-07). 챗 턴 문장에는 이름이
         *    안 들어가므로 서버가 알 필요가 없고, 알면 `script.includes(name)` 이 **챗이 말한
         *    보통 낱말을 이름으로 오인**해 씨딩분을 통째로 버리고 그 턴을 무음으로 만들었다
         *    (「Q4에서 갑자기 음성이 안 된다」 — 라이브 A/B: "토토" 3.8초 히트 ↔ "하늘" 11.4초 미스).
         *    덧붙여 이 값은 `character.authorName` = **아이 실명**이라, 쓰지도 않을 개인정보를
         *    서버로 보내던 셈이다. 근거·가드 = `geminiTurnTts.ts`의 `turnCacheIdentity` 주석.
         */
        body: JSON.stringify({ storyId, kind: "turn", persona: "child", bubbles }),
      });
      if (!res.ok) {
        // 429 = 이 «합성» 하나가 한도에 걸렸다 — 히트 조회까지 막으면 안 된다(recordTtsTurnRateLimited 주석).
        if (res.status === 429) recordTtsTurnRateLimited(attempt.token);
        else recordTtsFailure(res.status, Date.now(), attempt.token);
        return null;
      }
      recordTtsSuccess(attempt.token);
      const data = (await res.json()) as Partial<TurnAudio> | null;
      if (typeof data?.audioUrl !== "string") return null;
      const out: TurnAudio = {
        audioUrl: await toPlayableUrl(data.audioUrl),
        offsets: Array.isArray(data.offsets) ? data.offsets : null,
      };
      resolved.set(key, out);
      if (resolved.size > MAX_RESOLVED) {
        const oldest = resolved.keys().next().value;
        if (oldest !== undefined) resolved.delete(oldest);
      }
      return out;
    } catch {
      recordTtsFailure(0, Date.now(), attempt.token);
      return null;
    }
  })();
  inFlight.set(key, p);
  void p.finally(() => {
    inFlight.delete(key);
  });
  return p;
}

/**
 * 다음 턴 후보들을 미리 굽는다 (ADR-0041 선굽기).
 *
 * ⚠️ **순차**로 부른다 — 동시 다발 합성은 제공사 이상행동 감지를 부르고(2026-07-11 403 인시던트),
 *    지갑도 이미지와 공유라 버스트가 곧 위험이다. 후보는 실측상 2건뿐이다.
 *    어느 쪽을 아이가 고를지 모르므로 순서에 의미는 없고, 못 끝낸 쪽은 재생 시점에 합류한다.
 */
export async function prewarmTurnAudio(
  storyId: string,
  candidates: readonly (readonly string[])[],
): Promise<void> {
  for (const bubbles of candidates) {
    if (!bubbles?.length) continue;
    if (peekTurnAudio(storyId, bubbles)) continue;
    await requestTurnAudio(storyId, bubbles);
  }
}

/** 테스트 전용 — 모듈 캐시를 비운다. */
export function __resetTurnAudioCacheForTest(): void {
  resolved.clear();
  inFlight.clear();
}
