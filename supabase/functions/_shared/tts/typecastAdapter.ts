import type { TtsAdapter } from "./ttsAdapter.ts";
import type { VoiceConfig } from "./personas.ts";

// Typecast 신 API (동기, 오디오 바이너리 반환). 인증=X-API-KEY 헤더.
const ENDPOINT = "https://api.typecast.ai/v1/text-to-speech";
const MODEL = "ssfm-v30"; // 최신 prosody
/** 언어를 못 읽는 배우를 만났을 때 되돌아갈 자리 — 이 값이 6주간 유일한 값이었다. */
const FALLBACK_LANG = "kor"; // ISO 639-3 한국어

/**
 * 이 응답이 «이 배우는 그 언어를 못 읽는다»인가, 아니면 «Typecast가 지금 아프다»인가.
 *
 * 둘을 구분하지 않으면 제공사 장애·레이트리밋 순간에 **모든 요청이 두 번씩** 나간다 —
 * 아픈 서비스를 더 때리는 꼴이라 회복을 늦춘다(검수 지적 2026-08-23).
 * 요청이 잘못됐다는 뜻인 4xx만 되돌려 본다. 429(과다요청)와 5xx(제공사 장애)는 언어 문제가
 * 아니므로 그대로 실패시킨다 — 재시도해도 같은 답이 온다.
 */
function isLanguageRejection(status: number): boolean {
  return status >= 400 && status < 500 && status !== 429;
}

/** Typecast 어댑터 — VoiceConfig(actorId/emotion/tempo/pitch/volume) → mp3 bytes. */
export function typecastAdapter(apiKey: string): TtsAdapter {
  return {
    name: "typecast",
    async synthesize(text: string, voice: VoiceConfig, promptOverride?: Record<string, unknown>): Promise<Uint8Array> {
      // promptOverride(문장별 연출: smart 문맥 / emotion_intensity)가 있으면 그대로,
      // 없으면 기존 프리셋 모드: prompt.emotion_preset (ssfm-v30: normal|happy|sad|angry|whisper|toneup|tonedown).
      // preset과 smart는 discriminated union — 동시 전송 금지.
      const prompt = promptOverride ?? (voice.emotion ? { emotion_preset: voice.emotion } : undefined);

      const post = (language: string) => {
        const body: Record<string, unknown> = {
          voice_id: voice.actorId,
          text,
          model: MODEL,
          language,
          output: {
            audio_format: "mp3",
            audio_tempo: voice.tempo,
            audio_pitch: voice.pitch,
            volume: voice.volume,
          },
        };
        if (prompt) body.prompt = prompt;
        return fetch(ENDPOINT, {
          method: "POST",
          headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      };

      const lang = voice.language ?? FALLBACK_LANG;
      let res = await post(lang);
      /**
       * 🔴 **무음보다 사투리가 낫다.** 배우가 그 언어를 지원하지 않으면 Typecast는 4xx를 주고,
       * 그러면 generate-tts가 500으로 끝나 **아이는 아무것도 못 듣는다**. 6주간 잘 돌던 한국어
       * 요청으로 한 번 되돌려 본다 — 그래도 실패하면 그건 언어 문제가 아니므로 그대로 던진다.
       * (이 되돌림이 필요 없어지는 시점 = personas.ts의 VOICE_BY_LANG에 그 언어 배우가 채워질 때.)
       */
      if (lang !== FALLBACK_LANG && isLanguageRejection(res.status)) {
        console.warn(`[typecast] language=${lang} 거절(${res.status}) — ${FALLBACK_LANG}로 되돌려 재시도`);
        res = await post(FALLBACK_LANG);
      }
      if (!res.ok) {
        let detail = "";
        try { detail = (await res.text()).slice(0, 300); } catch { /* ignore */ }
        throw new Error(`Typecast TTS ${res.status}: ${detail}`);
      }
      const buf = await res.arrayBuffer();
      return new Uint8Array(buf);
    },
  };
}
