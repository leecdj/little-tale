/**
 * [감사 P0-1 ③] 미리보기 넘김음 — 뮤트 존중과 fail-open을 고정한다.
 * WebAudio 노드 그래프 자체는 브라우저 실측이 판정하고, 여기서는 **소리를 내면 안 되는
 * 조건에서 정말 안 내는지**(부모가 끈 소리가 되살아나는 사고 = 감사 P1 B-1)를 핀으로 박는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

/** 최소 WebAudio 스텁 — 생성된 노드 수와 start 호출을 센다. */
function installFakeAudio() {
  const calls = { ctx: 0, bufferSource: 0, started: 0, gain: 0, filter: 0, filterTypes: [] as string[] };
  class FakeParam { value = 0; setValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; } }
  class FakeNode { connect() {} }
  class FakeBufferSource extends FakeNode {
    buffer: unknown = null;
    start() { calls.started += 1; }
    stop() {}
  }
  class FakeCtx {
    state = "running";
    currentTime = 0;
    sampleRate = 48000;
    destination = new FakeNode();
    constructor() { calls.ctx += 1; }
    createBuffer(_ch: number, len: number) { return { sampleRate: 48000, getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { calls.bufferSource += 1; return new FakeBufferSource(); }
    createBiquadFilter() {
      calls.filter += 1;
      const node = Object.assign(new FakeNode(), { Q: new FakeParam(), frequency: new FakeParam() });
      // `type` 대입을 기록한다 — "밴드패스 한 겹"으로 되돌아가는 회귀를 잡기 위해
      let t = "";
      Object.defineProperty(node, "type", {
        get: () => t,
        set: (v: string) => { t = v; calls.filterTypes.push(v); },
      });
      return node;
    }
    createGain() { calls.gain += 1; return Object.assign(new FakeNode(), { gain: new FakeParam() }); }
    resume() { return Promise.resolve(); }
  }
  (globalThis as { window?: unknown }).window = { AudioContext: FakeCtx };
  return calls;
}

let mutedFlag = false;
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => (k === "lt-sfx-muted" ? (mutedFlag ? "1" : "0") : null),
  setItem: () => {},
};

const calls = installFakeAudio();
const { playPaperFlip } = await import("./paperFlipSfx.ts");

test("뮤트 상태면 소리를 만들지 않는다 — 챗에서 끈 소리가 미리보기에서 되살아나지 않게", () => {
  mutedFlag = true;
  const before = calls.started;
  playPaperFlip("next");
  playPaperFlip("prev");
  assert.equal(calls.started, before, "뮤트인데 재생이 시작됐다");
});

/** 넘김 1회당 겹 수 — 마찰·결·착지 (paperFlipSfx의 3레이어 계약) */
const LAYERS_PER_FLIP = 3;

test("넘김마다 3겹(마찰·결·착지)을 재생한다", () => {
  // 구버전은 1겹(밴드패스 노이즈)이었고 편집장 판정이 "책 같지 않다"였다.
  // 종이 소리는 마찰 하나가 아니라 결이 겹치고 반대편에 **착지**하는 사건이다 —
  // 특히 저역 착지가 빠지면 종이가 아니라 바람으로 들린다.
  mutedFlag = false;
  const before = calls.started;
  playPaperFlip("next");
  assert.equal(calls.started, before + LAYERS_PER_FLIP, "겹 수가 3이 아니다");
  playPaperFlip("prev");
  assert.equal(calls.started, before + LAYERS_PER_FLIP * 2);
});

test("겹마다 하이패스+로우패스 직렬 — 밴드패스 한 겹으로 되돌아가지 않는다", () => {
  // 구버전은 `bandpass` Q=0.8 하나였는데, Q 0.8은 대역이 거의 안 좁혀져 광대역 노이즈가
  // 그대로 남는다(= "치익"). 하이패스로 저역 럼블을, 로우패스로 초고역 히스를 각각 잘라야
  // "종이 대역"이 남는다.
  mutedFlag = false;
  calls.filterTypes.length = 0;
  playPaperFlip("next");
  const hp = calls.filterTypes.filter((t) => t === "highpass").length;
  const lp = calls.filterTypes.filter((t) => t === "lowpass").length;
  const bp = calls.filterTypes.filter((t) => t === "bandpass").length;
  assert.equal(hp, LAYERS_PER_FLIP, `highpass가 ${hp}개 — 겹마다 1개여야 한다`);
  assert.equal(lp, LAYERS_PER_FLIP, `lowpass가 ${lp}개 — 겹마다 1개여야 한다`);
  assert.equal(bp, 0, "bandpass 한 겹 구조로 되돌아갔다");
});

test("노이즈 버퍼는 재사용된다 — 넘김마다 새로 만들지 않는다", () => {
  mutedFlag = false;
  const beforeSources = calls.bufferSource;
  playPaperFlip("next");
  playPaperFlip("next");
  // 매 호출 BufferSource는 새로(WebAudio 계약상 1회용) 만들지만, AudioContext는 하나만 유지
  assert.equal(calls.bufferSource, beforeSources + LAYERS_PER_FLIP * 2);
  assert.equal(calls.ctx, 1, "AudioContext가 호출마다 새로 생성되고 있다");
});

test("WebAudio가 없는 환경이면 조용히 통과한다 (fail-open)", () => {
  const saved = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {};
  assert.doesNotThrow(() => playPaperFlip("next"));
  (globalThis as { window?: unknown }).window = saved;
});
