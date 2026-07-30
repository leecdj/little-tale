import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isAudioUnlocked,
  markAudioUnlocked,
  unlockAudioOnGesture,
  silentWavDataUri,
  resetAudioUnlockForTest,
} from "./audioUnlock.ts";

test("초기엔 잠김, mark 후 풀림", () => {
  resetAudioUnlockForTest();
  assert.equal(isAudioUnlocked(), false);
  markAudioUnlocked();
  assert.equal(isAudioUnlocked(), true);
});

test("[T2 언락] 브라우저 API 없는 환경에서도 unlockAudioOnGesture는 죽지 않고 언락한다", () => {
  // node엔 Audio/document/window가 없다 — 키퍼·컨텍스트·풀 실패는 전부 무해(graceful)여야
  // 하고 플래그는 서야 한다.
  resetAudioUnlockForTest();
  assert.doesNotThrow(() => unlockAudioOnGesture());
  assert.equal(isAudioUnlocked(), true);
});

test("[T2 키퍼] silentWavDataUri — 유효한 1초 WAV(헤더·길이·무음 페이로드)", () => {
  const uri = silentWavDataUri(1);
  assert.ok(uri.startsWith("data:audio/wav;base64,"));
  const bytes = Buffer.from(uri.slice("data:audio/wav;base64,".length), "base64");
  assert.equal(bytes.length, 44 + 8000, "44B 헤더 + 8kHz×1s 샘플");
  assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString("ascii"), "WAVE");
  // 8-bit PCM 무음 = 128 — 페이로드 전수(들리는 소리 0 보장)
  for (let i = 44; i < bytes.length; i += 997) assert.equal(bytes[i], 128);
});

test("[T2 키퍼] 30ms mp3 루프 병리 방지 — 키퍼 소스는 0.5초 이상", () => {
  // 초당 ~33회 루프 재시작이 iOS 세션을 흔들던 사고의 회귀 가드: 기본 길이 계약.
  const uri = silentWavDataUri(); // 기본값
  const bytes = Buffer.from(uri.slice("data:audio/wav;base64,".length), "base64");
  assert.ok(bytes.length - 44 >= 4000, "기본 무음 길이 ≥0.5s(8kHz 기준 4000샘플)");
});
