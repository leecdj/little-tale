import { TtsAdapter, TtsNotConfiguredError } from "./ttsAdapter.ts";

/** 미구성 stub — 제공사 어댑터 확정 전까지. 호출 시 명확한 미구성 신호(엣지가 501로 변환). */
export const ttsStubAdapter: TtsAdapter = {
  name: "stub",
  synthesize(_text: string, _voiceId: string): Promise<Uint8Array> {
    return Promise.reject(new TtsNotConfiguredError());
  },
};
