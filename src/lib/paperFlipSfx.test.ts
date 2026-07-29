/**
 * [감사 P0-1 ③] 미리보기 넘김음 — 뮤트 존중과 fail-open을 고정한다.
 * WebAudio 노드 그래프 자체는 브라우저 실측이 판정하고, 여기서는 **소리를 내면 안 되는
 * 조건에서 정말 안 내는지**(부모가 끈 소리가 되살아나는 사고 = 감사 P1 B-1)를 핀으로 박는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

/** 최소 WebAudio 스텁 — 생성된 노드 수와 start 호출을 센다. */
function installFakeAudio() {
  const calls = { ctx: 0, bufferSource: 0, started: 0, gain: 0, filter: 0 };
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
    createBiquadFilter() { calls.filter += 1; return Object.assign(new FakeNode(), { type: "", Q: new FakeParam(), frequency: new FakeParam() }); }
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

test("뮤트 해제면 넘김마다 1회씩 재생한다", () => {
  mutedFlag = false;
  const before = calls.started;
  playPaperFlip("next");
  assert.equal(calls.started, before + 1);
  playPaperFlip("prev");
  assert.equal(calls.started, before + 2);
});

test("노이즈 버퍼는 재사용된다 — 넘김마다 새로 만들지 않는다", () => {
  mutedFlag = false;
  const beforeSources = calls.bufferSource;
  playPaperFlip("next");
  playPaperFlip("next");
  // 매 호출 BufferSource는 새로(WebAudio 계약상 1회용) 만들지만, AudioContext는 하나만 유지
  assert.equal(calls.bufferSource, beforeSources + 2);
  assert.equal(calls.ctx, 1, "AudioContext가 호출마다 새로 생성되고 있다");
});

test("WebAudio가 없는 환경이면 조용히 통과한다 (fail-open)", () => {
  const saved = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {};
  assert.doesNotThrow(() => playPaperFlip("next"));
  (globalThis as { window?: unknown }).window = saved;
});
