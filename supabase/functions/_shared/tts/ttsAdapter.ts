import { ttsStubAdapter } from "./ttsStubAdapter.ts";

/** 제공사 추상화 — 텍스트+voiceId → mp3 bytes. 제공사 어댑터는 이 인터페이스만 구현. */
export interface TtsAdapter {
  readonly name: string;
  synthesize(text: string, voiceId: string): Promise<Uint8Array>;
}

export class TtsNotConfiguredError extends Error {
  constructor() {
    super("TTS provider not configured");
    this.name = "TtsNotConfiguredError";
  }
}

/**
 * 현재 stub 반환. 제공사 확정 후(Task 9) env 키 유무로 실제 어댑터 선택:
 *   const key = Deno.env.get("TYPECAST_API_KEY");
 *   return key ? typecastAdapter(key) : ttsStubAdapter;
 */
export function getTtsAdapter(): TtsAdapter {
  return ttsStubAdapter;
}
