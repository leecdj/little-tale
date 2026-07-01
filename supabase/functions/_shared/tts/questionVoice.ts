// 질문 읽어주기 전용 저가 제공자(Google Cloud TTS ko-KR). 책 읽어주기(Typecast)와 분리.
// 고정 "아이 친구" 음성 — 채택 전 샘플 비교로 귀 조정(name/rate/pitch 이 파일만 변경).
const ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize";
const VOICE_NAME = "ko-KR-Neural2-A";
const SPEAKING_RATE = 0.95;
const PITCH = 3.0;

export class QuestionTtsNotConfiguredError extends Error {
  constructor() {
    super("Question TTS provider not configured");
    this.name = "QuestionTtsNotConfiguredError";
  }
}

/** 음성 튜닝용 오버라이드(선택). 미지정 시 고정 기본값 사용. */
export interface QuestionVoiceOpts {
  voiceName?: string;
  pitch?: number;
  speakingRate?: number;
}

/** Google TTS 요청 바디(순수). opts로 음성/피치/속도 오버라이드 가능(샘플 비교용). */
export function buildGoogleTtsRequestBody(text: string, opts: QuestionVoiceOpts = {}): object {
  const name = opts.voiceName ?? VOICE_NAME;
  const rate = typeof opts.speakingRate === "number" ? opts.speakingRate : SPEAKING_RATE;
  const pitch = typeof opts.pitch === "number" ? opts.pitch : PITCH;
  const audioConfig: Record<string, unknown> = { audioEncoding: "MP3", speakingRate: rate };
  // Chirp3-HD 계열은 pitch 미지원 → 생략. 그 외(Neural2/Wavenet)만 pitch 포함.
  if (!name.includes("Chirp3")) audioConfig.pitch = pitch;
  return {
    input: { text },
    voice: { languageCode: "ko-KR", name },
    audioConfig,
  };
}

/** base64 → Uint8Array (Deno 전역 atob). */
export function decodeAudioContent(base64: string): Uint8Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** 질문 텍스트 → mp3 bytes. apiKey 없으면 QuestionTtsNotConfiguredError. opts로 음성 오버라이드(샘플용). */
export async function synthesizeQuestion(text: string, apiKey: string, opts: QuestionVoiceOpts = {}): Promise<Uint8Array> {
  if (!apiKey) throw new QuestionTtsNotConfiguredError();
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(buildGoogleTtsRequestBody(text, opts)),
  });
  if (!res.ok) {
    let detail = "";
    try { detail = (await res.text()).slice(0, 300); } catch { /* ignore */ }
    throw new Error(`Google TTS ${res.status}: ${detail}`);
  }
  const data = await res.json() as { audioContent?: string };
  if (!data.audioContent) throw new Error("Google TTS: audioContent 없음");
  return decodeAudioContent(data.audioContent);
}
