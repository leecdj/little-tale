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

import { setGameAudioMuted, unlockGameAudio, isGameAudioMuted, sfxStar, sfxClear, __audio } from "./gameAudio.ts";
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

// ───────────────────── GAM-P1-004 햅틱 계약 가드 ─────────────────────
// 게임 감사 2026-08-02에서 햅틱 0/8이 나와 배선했다. 두 가지 규율을 고정한다.

/**
 * navigator를 갈아끼운다.
 * ⚠️ 단순 대입이 안 된다 — Node 26의 `globalThis.navigator`는 **getter 전용**이라
 *    `globalThis.navigator = …`는 TypeError를 던진다. defineProperty로 덮고 원본 서술자를 되돌린다.
 */
function stubNavigator(value: unknown): () => void {
  const prev = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value, configurable: true, writable: true });
  return () => {
    if (prev) Object.defineProperty(globalThis, "navigator", prev);
    else delete (globalThis as { navigator?: unknown }).navigator;
  };
}

/** navigator.vibrate 스텁을 세우고 호출 패턴을 수집한다 */
function withVibrate(fn: (calls: (number | number[])[]) => void): void {
  const calls: (number | number[])[] = [];
  const restore = stubNavigator({ vibrate: (p: number | number[]) => (calls.push(p), true) });
  try {
    fn(calls);
  } finally {
    restore();
  }
}

test("[GAM-P1-004] 햅틱 — 음소거면 떨지 않는다", () => {
  withVibrate((calls) => {
    setGameAudioMuted(false);
    sfxClear();
    assert.equal(calls.length, 1, "음소거 해제 상태에선 완주에 떤다");

    setGameAudioMuted(true);
    sfxClear();
    sfxStar();
    assert.equal(
      calls.length,
      1,
      "음소거인데 떨었다 — 잠자리에 소리를 끈 부모에게 '책상이 드르륵'은 음소거를 누른 이유를 배신한다",
    );
    setGameAudioMuted(false);
  });
});

test("[GAM-P1-004] 햅틱 — 성공 비트에만. 입력마다 부르는 곳은 끌 수 있다", () => {
  withVibrate((calls) => {
    setGameAudioMuted(false);
    sfxStar(1, false); // slide가 밀 때마다 부르는 방식(링 명중이 아닐 때)
    assert.equal(calls.length, 0, "withHaptic=false인데 떨었다 — slide는 5초에 47번 민다");
    sfxStar(1, true);
    assert.equal(calls.length, 1, "성공 비트에는 떨어야 한다");
  });
});

test("[GAM-P1-004] 햅틱 — Vibration API가 없는 환경(iOS Safari)에서 throw하지 않는다", () => {
  setGameAudioMuted(false);
  const restoreMissing = stubNavigator({}); // vibrate 없음 — iOS Safari
  assert.doesNotThrow(() => sfxClear());
  restoreMissing();

  const restoreBlocked = stubNavigator({ vibrate: () => { throw new Error("blocked"); } });
  assert.doesNotThrow(() => sfxClear(), "권한 차단도 무해 통과해야 한다 — 햅틱은 가산점");
  restoreBlocked();
});
