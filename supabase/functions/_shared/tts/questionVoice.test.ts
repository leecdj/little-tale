import { test } from "node:test";
import assert from "node:assert/strict";
import { buildGoogleTtsRequestBody, decodeAudioContent } from "./questionVoice.ts";

test("buildGoogleTtsRequestBody: ko-KR + MP3 + Chirp3-HD 고정 음성/속도(피치 미포함)", () => {
  const b = buildGoogleTtsRequestBody("어디로 갈까?") as {
    input: { text: string };
    voice: { languageCode: string; name: string };
    audioConfig: { audioEncoding: string; speakingRate: number; pitch?: number };
  };
  assert.equal(b.input.text, "어디로 갈까?");
  assert.equal(b.voice.languageCode, "ko-KR");
  assert.equal(b.voice.name, "ko-KR-Chirp3-HD-Leda");
  assert.equal(b.audioConfig.audioEncoding, "MP3");
  assert.equal(b.audioConfig.speakingRate, 0.90);
  // Chirp3-HD는 pitch 미지원 → audioConfig에 pitch 키 자체가 없어야 함
  assert.equal("pitch" in b.audioConfig, false);
});

test("decodeAudioContent: base64 → bytes", () => {
  // "Hi" = SGk=
  const bytes = decodeAudioContent("SGk=");
  assert.deepEqual(Array.from(bytes), [72, 105]);
});
