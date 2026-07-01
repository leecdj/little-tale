// 질문 읽어주기 전용 저가 제공자(Google Cloud TTS ko-KR). 책 읽어주기(Typecast)와 분리.
// 고정 "아이 친구" 음성 — 샘플 비교로 확정(2026-07-01): Chirp3-HD-Leda, rate 0.90.
// 음성 바꾸려면 이 파일의 상수만 변경. (Chirp3-HD 계열은 pitch 미지원 → 자동 생략.)
const ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize";
const VOICE_NAME = "ko-KR-Chirp3-HD-Leda";
const SPEAKING_RATE = 0.90;
const PITCH = 0; // Chirp3-HD는 pitch 미지원이라 미사용. 비-Chirp 음성으로 교체 시에만 적용됨.

export class QuestionTtsNotConfiguredError extends Error {
  constructor() {
    super("Question TTS provider not configured");
    this.name = "QuestionTtsNotConfiguredError";
  }
}

/** Google TTS 요청 바디(순수). Chirp3-HD 계열은 pitch 미지원 → 생략. */
export function buildGoogleTtsRequestBody(text: string): object {
  const audioConfig: Record<string, unknown> = { audioEncoding: "MP3", speakingRate: SPEAKING_RATE };
  if (!VOICE_NAME.includes("Chirp3")) audioConfig.pitch = PITCH;
  return {
    input: { text },
    voice: { languageCode: "ko-KR", name: VOICE_NAME },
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

/** 질문 텍스트 → mp3 bytes. apiKey 없으면 QuestionTtsNotConfiguredError. */
export async function synthesizeQuestion(text: string, apiKey: string): Promise<Uint8Array> {
  if (!apiKey) throw new QuestionTtsNotConfiguredError();
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(buildGoogleTtsRequestBody(text)),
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
