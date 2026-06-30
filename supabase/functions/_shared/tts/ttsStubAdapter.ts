import { TtsAdapter, TtsNotConfiguredError } from "./ttsAdapter.ts";
import type { VoiceConfig } from "./personas.ts";

/** 미구성 stub — TYPECAST_API_KEY 없을 때. 호출 시 명확한 미구성 신호(엣지가 501로 변환). */
export const ttsStubAdapter: TtsAdapter = {
  name: "stub",
  synthesize(_text: string, _voice: VoiceConfig): Promise<Uint8Array> {
    return Promise.reject(new TtsNotConfiguredError());
  },
};
