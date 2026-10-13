import type { TtsLanguage } from "./ttsLanguage.ts";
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
  language: TtsLanguage;  // Typecast language — 이게 발음 규칙을 고른다(kor로 영어를 읽으면 이름이 깨진다)
}

/** 목소리 자체의 설정 — 언어는 `resolveVoice`가 붙인다(같은 배우가 두 언어를 읽을 수 있으므로). */
type VoiceTuning = Omit<VoiceConfig, "language">;

// Typecast actorId(공개값) + emotion/tempo/pitch (사용자 샘플비교 확정, 2026-06-30).
// emotion = ssfm-v30 프리셋: normal | happy | sad | angry | whisper | toneup | tonedown.
//   (에디터의 "high tone" = API의 "toneup")
export const PERSONA_VOICE: Record<Persona, VoiceTuning> = {
  grandma: { actorId: "tc_61d55a84b8c48f42d69b2399", emotion: "normal", tempo: 0.9, pitch: 0, volume: 100 },
  grandpa: { actorId: "tc_60ad08c829e878c3c7d73965", emotion: "toneup", tempo: 0.9, pitch: 0, volume: 100 },
  mom:     { actorId: "tc_68ddea1e462b169ddd20b74d", emotion: "happy",  tempo: 0.9, pitch: 0, volume: 100 },
  dad:     { actorId: "tc_686dc43ebd6351e06ee64d74", emotion: "normal", tempo: 0.9, pitch: 0, volume: 100 },
  child:   { actorId: "tc_632a759503f3cb7b9c8a717b", emotion: "happy",  tempo: 1.0, pitch: 0, volume: 100 }, // 2026-07-16 5차 교체(6후보 tempo 1.0 청음 확정). pitch 0 = 청음 샘플과 동일 조건. 질문 kind는 emotion을 synthPlanForBubble이 문장별 덮어씀(q9 캐시)
};

export function isPersona(v: unknown): v is Persona {
  return typeof v === "string" && (PERSONAS as string[]).includes(v);
}

/**
 * 언어별 목소리 **교체표**. 비어 있는 칸은 위 한국어 목소리가 그대로 그 언어를 읽는다.
 *
 * ## 🔴 비어 있는 것이 **결정**이다 — 미완이 아니다 (편집장 확정 2026-08-23)
 * "한국어 배우가 다른 나라 언어도 쓸 수 있으면 동일한 배우를 쓴다."
 * 그래서 영어 책도 위 다섯 배우가 읽는다. `language` 필드만 그 언어로 바뀐다.
 *
 * **근거 — 후보 163명을 거른 것과 같은 자로 우리 배우를 쟀다**(판별 문장:
 * `Three brave rabbits laughed by the fresh river.` — th·r/l·f/v·자음군만 모은 문장을
 * `language:"eng"`로 읽히고 Whisper로 되받아적어 낱말 오류율을 잰다):
 *
 *   grandpa · mom · dad · child → **WER 0.000** (전사 완벽)
 *   grandma                     → WER 0.125 (`laughed` → `laugh`, 과거형 어미 하나)
 *
 * ⚠️ **한때 반대 결론을 적었다가 뒤집었다.** 처음엔 아이가 지은 이름("Byeoli")이 전사에
 * 살아남는지로 채점해 "배우가 문제다"라고 판정했는데, 없는 이름의 철자는 발음의 프록시가
 * 못 된다("Beoli"는 맞게 읽은 걸 Whisper가 다르게 적은 것). 실재하는 낱말로 다시 재니
 * 우리 배우가 통과했다. **채점 대상이 틀리면 결론도 틀린다.**
 *
 * 브랜드 측면 이득도 있다 — 할머니 목소리가 언어와 무관하게 같은 사람이다.
 *
 * ## 다시 열어야 한다면
 * 후보를 다시 뽑는 절차는 `scripts/tts_voice_probe.ts`에 그대로 있다(590명 → 이름 →
 * 판별 문장 WER → F0 띠). ja·zh를 열 때 이 결정을 자동 승계하지 말 것 — 한국어 배우가
 * 일본어·중국어를 읽는지는 **따로 재야 한다.**
 *
 * ⚠️ 여기 배우를 채우거나 바꾸면 `ttsHelpers.ts`의 `LANG_VOICE_VER`를 **함께 범프**할 것 —
 * 안 하면 그 사이 캐시된 mp3가 구 목소리를 영구히 서빙한다(한국어 child 교체 때 겪은 그 일).
 */
/*
 * ## 🔁 [2026-10-13 편집장] 영어 엄마·아빠만 원어민 배우로 바꾼다
 * «엄마·아빠 영어 목소리가 이상하다 — 엄마·아빠가 중요하니 바꾸자». 할머니·할아버지·아이는 그대로(편집장 청음 «괜찮다»).
 * 후보 = `scripts/tts_voice_probe.ts eng --limit 80`(608명 → 이름 80 → 판별 문장 WER 0 · F0 띠) 엄마 5·아빠 5,
 * 편집장이 같은 문장을 청음해 고름. emotion normal · tempo 0.9(다른 목소리와 같은 속도 — 편집장 «엄마가 빠르다» 2026-10-13).
 */
const VOICE_BY_LANG: Partial<Record<TtsLanguage, Partial<Record<Persona, VoiceTuning>>>> = {
  eng: {
    mom: { actorId: "tc_677f3763b5a012d3b3b3e85e", emotion: "normal", tempo: 0.9, pitch: 0, volume: 100 }, // Hailey · F0 222 · WER 0
    dad: { actorId: "tc_673eb45cdc1073aef51e6b90", emotion: "normal", tempo: 0.9, pitch: 0, volume: 100 }, // Dean · F0 111 · WER 0
  },
};

/**
 * 페르소나 + 읽어 줄 문장의 언어 → 합성 설정.
 * 언어를 안 주면 "kor" — 기존 호출부는 값이 한 글자도 안 바뀐다.
 */
export function resolveVoice(p: Persona, language: TtsLanguage = "kor"): VoiceConfig {
  return { ...(VOICE_BY_LANG[language]?.[p] ?? PERSONA_VOICE[p]), language };
}
