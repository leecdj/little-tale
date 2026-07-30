import test from "node:test";
import assert from "node:assert/strict";
import { shouldDuckBgm } from "./bgmDucking.ts";

const live = { readAloud: true, bubbleSequenceActive: true, ttsCircuitOpen: false, audioUnlocked: true };

test("shouldDuckBgm: 낭독 중이고 목소리가 나올 수 있으면 낮춘다", () => {
  assert.equal(shouldDuckBgm(live), true);
});

test("shouldDuckBgm: 읽어주기 OFF → 낮추지 않음", () => {
  assert.equal(shouldDuckBgm({ ...live, readAloud: false }), false);
});

test("shouldDuckBgm: 버블 시퀀스가 끝났으면(선택지 열림) 원래 볼륨", () => {
  assert.equal(shouldDuckBgm({ ...live, bubbleSequenceActive: false }), false);
});

test("shouldDuckBgm: TTS 회로가 열린 세션은 목소리가 없다 → 낮추지 않음 (무음인데 음악만 작아지던 구간)", () => {
  assert.equal(shouldDuckBgm({ ...live, ttsCircuitOpen: true }), false);
});

test("shouldDuckBgm: 오디오 언락 전이면 아무 소리도 못 낸다 → 낮추지 않음", () => {
  assert.equal(shouldDuckBgm({ ...live, audioUnlocked: false }), false);
});
