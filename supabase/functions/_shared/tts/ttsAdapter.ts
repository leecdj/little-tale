import type { VoiceConfig } from "./personas.ts";
import { ttsStubAdapter } from "./ttsStubAdapter.ts";
import { typecastAdapter } from "./typecastAdapter.ts";

/** 제공사 추상화 — 텍스트+음성설정 → mp3 bytes. 제공사 어댑터는 이 인터페이스만 구현. */
export interface TtsAdapter {
  readonly name: string;
  synthesize(text: string, voice: VoiceConfig): Promise<Uint8Array>;
}

export class TtsNotConfiguredError extends Error {
  constructor() {
    super("TTS provider not configured");
    this.name = "TtsNotConfiguredError";
  }
}

/** TYPECAST_API_KEY 있으면 Typecast 어댑터, 없으면 stub(501). */
export function getTtsAdapter(): TtsAdapter {
  const key = Deno.env.get("TYPECAST_API_KEY");
  return key ? typecastAdapter(key) : ttsStubAdapter;
}
