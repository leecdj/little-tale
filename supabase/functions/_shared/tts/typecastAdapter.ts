import type { TtsAdapter } from "./ttsAdapter.ts";
import type { VoiceConfig } from "./personas.ts";

// Typecast 신 API (동기, 오디오 바이너리 반환). 인증=X-API-KEY 헤더.
const ENDPOINT = "https://api.typecast.ai/v1/text-to-speech";
const MODEL = "ssfm-v30"; // 최신 prosody
const LANG = "kor";       // ISO 639-3 한국어

/** Typecast 어댑터 — VoiceConfig(actorId/emotion/tempo/pitch/volume) → mp3 bytes. */
export function typecastAdapter(apiKey: string): TtsAdapter {
  return {
    name: "typecast",
    async synthesize(text: string, voice: VoiceConfig): Promise<Uint8Array> {
      const body: Record<string, unknown> = {
        voice_id: voice.actorId,
        text,
        model: MODEL,
        language: LANG,
        output: {
          audio_format: "mp3",
          audio_tempo: voice.tempo,
          audio_pitch: voice.pitch,
          volume: voice.volume,
        },
      };
      // emotion_type은 선택 — 비어있으면 생략(자동). ("high tone" 등 비표준이면 API가 400 가능 → 호출부 에러 표면화)
      if (voice.emotion) body.prompt = { emotion_type: voice.emotion };

      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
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
