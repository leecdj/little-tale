import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SFX_VARIANTS,
  pickSfxSrc,
  pickPlaybackRate,
  playbackRateForCue,
  vibrateForCue,
  readSfxMuted,
  writeSfxMuted,
} from "./sfxCore.ts";

test("SFX_VARIANTS: card-select는 단일음 고정(사용자 확정 2026-07-12), 나머지 큐도 1종 이상", () => {
  assert.equal(SFX_VARIANTS["card-select"].length, 1);
  for (const paths of Object.values(SFX_VARIANTS)) {
    assert.ok(paths.length >= 1);
    for (const p of paths) assert.match(p, /^\/sfx\/[a-z0-9-]+\.mp3$/);
  }
});

test("pickSfxSrc: rand로 변형 선택 — 경계값 안전", () => {
  assert.equal(pickSfxSrc("card-select", () => 0), SFX_VARIANTS["card-select"][0]);
  assert.equal(pickSfxSrc("card-select", () => 0.999), SFX_VARIANTS["card-select"][0]);
  assert.equal(pickSfxSrc("scene-complete", () => 0.5), SFX_VARIANTS["scene-complete"][0]);
});

test("fragment-embed: 조각이 트래커에 박히는 순간 재생하는 '반짝' 큐 — 경로·짧은 햅틱", () => {
  // 예전에 제거한 fragment-collect와 별개의 새 큐 (사용자 선택: 마법 3음 상승).
  assert.equal(pickSfxSrc("fragment-embed", () => 0), "/sfx/fragment-embed.mp3");
  const calls: Array<number | number[]> = [];
  vibrateForCue("fragment-embed", { vibrate: (p) => (calls.push(p), true) });
  assert.ok(typeof calls[0] === "number" && calls[0] <= 20); // 박힘 = 한 틱, 짧게
});

test("pickPlaybackRate: 0.92~1.08 범위 — 피치 변주", () => {
  assert.equal(pickPlaybackRate(() => 0), 0.92);
  assert.equal(pickPlaybackRate(() => 1), 1.08);
  assert.equal(pickPlaybackRate(() => 0.5), 1);
});

test("playbackRateForCue: card-select도 피치 변주 재개(사용자 확정 2026-07-14) — 전 큐 0.92~1.08, 샘플은 여전히 단일", () => {
  assert.equal(playbackRateForCue("card-select", () => 0), 0.92);
  assert.equal(playbackRateForCue("card-select", () => 1), 1.08);
  assert.equal(playbackRateForCue("scene-complete", () => 0.5), 1);
  assert.equal(playbackRateForCue("card-appear", () => 0), 0.92);
});

test("vibrateForCue: 탭 계열은 짧게(≤20ms), vibrate 부재(iOS)·예외 무해", () => {
  const calls: Array<number | number[]> = [];
  vibrateForCue("card-select", { vibrate: (p) => (calls.push(p), true) });
  assert.ok(typeof calls[0] === "number" && calls[0] <= 20);
  vibrateForCue("scene-complete", { vibrate: (p) => (calls.push(p), true) });
  assert.ok(Array.isArray(calls[1])); // 팡파레는 패턴
  vibrateForCue("card-select", {}); // iOS — vibrate 없음, throw 금지
  vibrateForCue("card-select", { vibrate: () => { throw new Error("blocked"); } }); // 권한 차단도 무해
});

test("mute: 저장·복원 round-trip + 저장소 예외 무해(폴백 false)", () => {
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
  };
  assert.equal(readSfxMuted(storage), false); // 기본값
  writeSfxMuted(storage, true);
  assert.equal(readSfxMuted(storage), true);
  writeSfxMuted(storage, false);
  assert.equal(readSfxMuted(storage), false);
  const broken = { getItem: () => { throw new Error("private mode"); } };
  assert.equal(readSfxMuted(broken), false);
});
