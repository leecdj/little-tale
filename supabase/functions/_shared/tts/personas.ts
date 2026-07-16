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
  emotion: string;        // Typecast prompt.emotion_type (예: normal/happy)
  tempo: number;          // output.audio_tempo (1=기본; 추천 시작값, 귀로 조정)
  pitch: number;          // output.audio_pitch (0=기본)
  volume: number;         // 100=기본
}

// Typecast actorId(공개값) + emotion/tempo/pitch (사용자 샘플비교 확정, 2026-06-30).
// emotion = ssfm-v30 프리셋: normal | happy | sad | angry | whisper | toneup | tonedown.
//   (에디터의 "high tone" = API의 "toneup")
export const PERSONA_VOICE: Record<Persona, VoiceConfig> = {
  grandma: { actorId: "tc_61d55a84b8c48f42d69b2399", emotion: "normal", tempo: 0.9, pitch: 0, volume: 100 },
  grandpa: { actorId: "tc_60ad08c829e878c3c7d73965", emotion: "toneup", tempo: 0.9, pitch: 0, volume: 100 },
  mom:     { actorId: "tc_68ddea1e462b169ddd20b74d", emotion: "happy",  tempo: 0.9, pitch: 0, volume: 100 },
  dad:     { actorId: "tc_686dc43ebd6351e06ee64d74", emotion: "normal", tempo: 0.9, pitch: 0, volume: 100 },
  child:   { actorId: "tc_632a759503f3cb7b9c8a717b", emotion: "happy",  tempo: 1.0, pitch: 0, volume: 100 }, // 2026-07-16 5차 교체(6후보 tempo 1.0 청음 확정). pitch 0 = 청음 샘플과 동일 조건. 질문 kind는 emotion을 synthPlanForBubble이 문장별 덮어씀(q9 캐시)
};

export function isPersona(v: unknown): v is Persona {
  return typeof v === "string" && (PERSONAS as string[]).includes(v);
}

export function resolveVoice(p: Persona): VoiceConfig {
  return PERSONA_VOICE[p];
}
