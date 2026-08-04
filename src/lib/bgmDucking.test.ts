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

// ── 단건 낭독(힌트 카드 라벨·제목 후보) ─────────────────────────────────────────
// 이 낭독은 **선택지가 열린 뒤**에 일어나므로 bubbleSequenceActive는 항상 false다.
// 이 축이 없으면 아이가 스피커를 누른 내내 음악이 원래 볼륨으로 목소리와 겹친다.

test("shouldDuckBgm: 선택지가 열린 뒤에도 단건 낭독 중이면 낮춘다 (힌트 카드 라벨)", () => {
  assert.equal(shouldDuckBgm({ ...live, bubbleSequenceActive: false, voicePlaying: true }), true);
});

test("shouldDuckBgm: 재생이 이미 시작됐으면 회로·언락 추정을 덮어쓴다 (소리가 나는 중인데 안 낮추면 오판)", () => {
  assert.equal(
    shouldDuckBgm({ ...live, bubbleSequenceActive: false, voicePlaying: true, ttsCircuitOpen: true, audioUnlocked: false }),
    true,
  );
});

test("shouldDuckBgm: 단건 낭독이 끝나면 원래 볼륨으로 돌아온다", () => {
  assert.equal(shouldDuckBgm({ ...live, bubbleSequenceActive: false, voicePlaying: false }), false);
});

test("shouldDuckBgm: voicePlaying 미전달(기존 호출부)은 종전 동작 그대로", () => {
  assert.equal(shouldDuckBgm({ ...live, bubbleSequenceActive: false }), false);
  assert.equal(shouldDuckBgm(live), true);
});
