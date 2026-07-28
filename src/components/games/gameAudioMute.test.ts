/**
 * [감사 P1 B-1] 게임 오디오 뮤트 회귀 가드.
 * 핵심 시나리오: 챗에서 음소거 → 게임 진입(그때서야 AudioContext/master 생성).
 * ensure()가 muted 플래그를 존중하지 않으면 마스터가 상수 gain으로 태어나
 * "부모가 끈 소리가 게임에서 최대 음량으로 부활"한다 — 그 회귀를 고정한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

class FakeGain {
  gain = { value: -1 };
  connect() {}
}
class FakeCompressor {
  threshold = { value: 0 };
  knee = { value: 0 };
  ratio = { value: 0 };
  attack = { value: 0 };
  release = { value: 0 };
  connect() {}
}
class FakeAudioContext {
  state = "running";
  destination = {};
  currentTime = 0;
  createGain() { return new FakeGain(); }
  createDynamicsCompressor() { return new FakeCompressor(); }
  resume() { return Promise.resolve(); }
}
// 두 모듈 모두 window를 모듈 로드가 아니라 ensure() 호출 시점에 읽으므로,
// import 뒤에 스텁을 세워도 유효하다. setInterval은 스케줄러용 — 실타이머 위임.
(globalThis as { window?: unknown }).window = {
  AudioContext: FakeAudioContext,
  setInterval: globalThis.setInterval.bind(globalThis),
  clearInterval: globalThis.clearInterval.bind(globalThis),
};

import { setGameAudioMuted, unlockGameAudio, isGameAudioMuted, __audio } from "./gameAudio.ts";
import { setGameMusicMuted, startGameMusic, stopGameMusic, __music } from "./gameMusic.ts";

test("게임 SFX: 마스터 생성 전에 뮤트 → ensure 시 gain 0으로 태어난다", () => {
  setGameAudioMuted(true);
  assert.equal(isGameAudioMuted(), true);
  unlockGameAudio(); // ensure() 트리거 — 여기서 master 최초 생성
  assert.equal(__audio.masterGainValue(), 0);
  setGameAudioMuted(false);
  assert.equal(__audio.masterGainValue(), __audio.MASTER_GAIN);
  setGameAudioMuted(true);
  assert.equal(__audio.masterGainValue(), 0);
});

test("게임 BGM: 마스터 생성 전에 뮤트 → ensure 시 gain 0으로 태어난다", () => {
  setGameMusicMuted(true);
  startGameMusic(); // ensure() 트리거
  stopGameMusic(); // 스케줄러 즉시 해제 (테스트 프로세스 누수 방지)
  assert.equal(__music.masterGainValue(), 0);
  setGameMusicMuted(false);
  assert.equal(__music.masterGainValue(), __music.MASTER_GAIN);
});
