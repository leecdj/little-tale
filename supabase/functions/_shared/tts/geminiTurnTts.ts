/**
 * geminiTurnTts — 챗 한 턴을 **한 번의 호출로** 굽는다 (원테이크).
 *
 * ## 왜 Typecast가 아니라 Gemini인가
 * 편집장 청음 판정. 마케팅 파이프라인이 2026-08-20에 이미 «현행 vs 원테이크 vs Typecast»
 * 3-way 청음으로 Typecast를 떨어뜨렸고(ADR-0039, little-tale-marketing), 챗도 같은 귀로
 * 같은 결론이 나왔다. 음향 지표(HNR·jitter·유성끊김)는 **네 번 다 편집장 판정과 어긋났다** —
 * 목소리 선택을 지표로 하지 않는다. 근거는 ADR-0041.
 *
 * ## 왜 버블별이 아니라 턴 통짜인가 — 제공사가 강제한다
 * Gemini TTS는 **호출마다 낭독을 리롤한다**(마케팅 실측: 한 편 6줄이 208~390Hz, 거의
 * 한 옥타브). 버블마다 따로 구우면 «버블마다 다른 아이»가 된다. 일관성은 장치가 아니라
 * 구조에서 나온다 — 그래서 턴이 합성의 최소 단위다. 버블 경계는 합성이 아니라
 * **무음 탐지로 나중에** 찾는다(씨딩 단계, ffmpeg silencedetect).
 *
 * ## 되돌리기
 * Typecast 경로(`typecastAdapter`)는 **책 낭독에서 그대로 살아 있다**. 챗을 되돌리려면
 * generate-tts의 `kind:"turn"` 분기만 끄면 되고, 버블별 q9 캐시도 지우지 않는다.
 */

import { pcmToWav } from "./pcmWav.ts";

const MODEL = "gemini-2.5-flash-preview-tts";
const ENDPOINT = (model: string, key: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;

/**
 * 🔴 연기 지시는 **짧게** 유지한다. 마케팅 실측에서 301자짜리 페르소나는 Gemini TTS가
 *    0/7로 오디오를 아예 못 냈다. 그리고 **장면을 넣지 않는다** — 「무서운 걸」 같은 말을
 *    박으면 다른 감정의 대사에도 그 톤이 그대로 실린다.
 */
export const MAX_PERSONA_CHARS = 200;

export interface GeminiTurnVoice {
  /** Gemini prebuilt voice 이름 */
  readonly voiceName: string;
  /** 연기 지시 — 본문 앞에 붙는다. MAX_PERSONA_CHARS 이하 */
  readonly persona: string;
}

/**
 * 챗 아이 목소리 — 편집장 청음 확정 2026-08-27 (Zephyr·Leda·Puck 3종 비교, Leda 채택).
 * ⚠️ 이 값을 바꾸면 `ttsHelpers.ts`의 챗 음성 캐시 버전을 **함께 범프**할 것.
 *    안 하면 그 사이 캐시된 오디오가 옛 목소리를 영구히 서빙한다.
 */
export const CHAT_TURN_VOICE: GeminiTurnVoice = {
  voiceName: "Leda",
  persona: "일곱 살 아이가 옆에 앉은 친구에게 신나서 말을 거는 목소리로. 낭독하지 말고, 또랑또랑하게",
};

export class GeminiTtsNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY not configured");
    this.name = "GeminiTtsNotConfiguredError";
  }
}
/** 재시도까지 했는데 오디오 파트가 안 온 경우 — 안전필터·모델 이상 등. 호출부는 텍스트로 폴백한다. */
export class GeminiTtsNoAudioError extends Error {
  // ⚠️ 파라미터 프로퍼티(constructor(readonly x))를 쓰지 말 것 — node의 타입 스트리핑이
  //    «지울 수 없는 구문»으로 거부해 테스트가 통째로 실행조차 안 된다.
  readonly finishReason: string;
  constructor(finishReason: string) {
    super(`Gemini TTS returned no audio (finishReason=${finishReason})`);
    this.name = "GeminiTtsNoAudioError";
    this.finishReason = finishReason;
  }
}

/**
 * 합성에 실제로 넘어가는 문자열 (순수).
 * 🔴 이 함수가 **캐시 정체성의 원본**이다 — 씨더와 서버가 같은 문자열을 만들어야 같은 캐시다.
 *    버블 사이는 개행 하나. 개행을 바꾸면 문장 경계 무음의 길이가 달라져 분할까지 흔들린다.
 */
export function turnScript(bubbles: readonly string[]): string {
  return bubbles.map((b) => b.trim()).filter(Boolean).join("\n");
}

/** 요청 본문 (순수 — 테스트가 모양을 고정한다). */
export function geminiTurnRequestBody(script: string, voice: GeminiTurnVoice): string {
  return JSON.stringify({
    contents: [{ parts: [{ text: `${voice.persona}\n\n${script}` }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.voiceName } } },
    },
  });
}

/** 응답에서 base64 오디오를 꺼낸다. 없으면 finishReason을 돌려준다 (순수). */
export function audioFromResponse(
  resp: unknown,
): { ok: true; base64: string } | { ok: false; finishReason: string } {
  const cand = (resp as { candidates?: Array<Record<string, unknown>> })?.candidates?.[0];
  const parts = (cand?.content as { parts?: Array<Record<string, unknown>> } | undefined)?.parts ?? [];
  for (const p of parts) {
    const data = (p as { inlineData?: { data?: unknown } }).inlineData?.data;
    if (typeof data === "string" && data.length > 0) return { ok: true, base64: data };
  }
  return { ok: false, finishReason: String(cand?.finishReason ?? "unknown") };
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * 턴 한 개를 굽는다 → WAV 바이트.
 *
 * 재시도는 **오디오가 안 온 경우와 5xx에만**. 4xx는 요청이 잘못됐다는 뜻이라 다시 보내도
 * 같은 답이 오고, 아픈 서비스를 더 때리기만 한다(typecastAdapter가 같은 이유로 같은 규율).
 */
export async function synthesizeTurn(
  apiKey: string | undefined,
  script: string,
  voice: GeminiTurnVoice = CHAT_TURN_VOICE,
  opts: { attempts?: number; model?: string; fetchImpl?: typeof fetch } = {},
): Promise<Uint8Array> {
  if (!apiKey) throw new GeminiTtsNotConfiguredError();
  const attempts = opts.attempts ?? 3;
  const doFetch = opts.fetchImpl ?? fetch;
  const body = geminiTurnRequestBody(script, voice);
  const url = ENDPOINT(opts.model ?? MODEL, apiKey);
  let lastReason = "unknown";
  for (let i = 0; i < attempts; i++) {
    const res = await doFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) {
      if (res.status < 500 && res.status !== 429) {
        throw new Error(`Gemini TTS ${res.status}: ${(await res.text()).slice(0, 300)}`);
      }
      lastReason = `http_${res.status}`;
      continue; // 429·5xx만 재시도
    }
    const got = audioFromResponse(await res.json());
    if (got.ok) return pcmToWav(base64ToBytes(got.base64));
    lastReason = got.finishReason;
  }
  throw new GeminiTtsNoAudioError(lastReason);
}
