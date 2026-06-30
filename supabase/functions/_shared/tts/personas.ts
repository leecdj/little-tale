// 읽어주기 페르소나 — 라이브러리 음성(클로닝 X). 5종: 할머니·할아버지·엄마·아빠·아이.
export type Persona = "grandma" | "grandpa" | "mom" | "dad" | "child";

export const PERSONAS: Persona[] = ["grandma", "grandpa", "mom", "dad", "child"];

export const PERSONA_LABEL: Record<Persona, string> = {
  grandma: "할머니",
  grandpa: "할아버지",
  mom: "엄마",
  dad: "아빠",
  child: "아이",
};

/** Typecast TTS 파라미터 — 제공사 확정 후 actorId 채움. emotion/tempo/pitch는 추천 시작값(귀로 조정). */
export interface VoiceConfig {
  actorId: string;        // Typecast actor_id (GET /api/actor로 획득) — ⚠️ 제공사 확정 후 채움
  emotion: string;        // emotion_tone_preset (예: normal/happy)
  tempo: number;          // 속도 (1=기본, 할머니/할아버지 0.9 느릿)
  pitch: number;          // 음높이 (0=기본)
  volume: number;         // 100=기본
}

// ⚠️ actorId 5값은 사용자 Typecast 샘플비교 후 채움(Task 9). emotion/tempo/pitch는 추천 기본값.
export const PERSONA_VOICE: Record<Persona, VoiceConfig> = {
  grandma: { actorId: "", emotion: "normal", tempo: 0.9,  pitch: 0, volume: 100 },
  grandpa: { actorId: "", emotion: "normal", tempo: 0.9,  pitch: 0, volume: 100 },
  mom:     { actorId: "", emotion: "happy",  tempo: 1.0,  pitch: 0, volume: 100 },
  dad:     { actorId: "", emotion: "normal", tempo: 1.0,  pitch: 0, volume: 100 },
  child:   { actorId: "", emotion: "happy",  tempo: 1.05, pitch: 1, volume: 100 },
};

export function isPersona(v: unknown): v is Persona {
  return typeof v === "string" && (PERSONAS as string[]).includes(v);
}

export function resolveVoice(p: Persona): VoiceConfig {
  return PERSONA_VOICE[p];
}
