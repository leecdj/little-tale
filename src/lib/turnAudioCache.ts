import { acquireTtsAttempt, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";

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
        recordTtsFailure(res.status, Date.now(), attempt.token);
        return null;
      }
      recordTtsSuccess(attempt.token);
      const data = (await res.json()) as Partial<TurnAudio> | null;
      if (typeof data?.audioUrl !== "string") return null;
      const out: TurnAudio = {
        audioUrl: data.audioUrl,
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
