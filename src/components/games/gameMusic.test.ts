import { test } from "node:test";
import assert from "node:assert/strict";
import { __music, armGameMusicDelay } from "./gameMusic.ts";
/** 옛 포털 1마디(2000ms) — 산술 계약만 남긴다(ADR-0042 뒤 호출부는 지연을 걸지 않는다). */
const DELAY_MS = 2000;

test("BPM 120 — 8분음표 간격이 0.25초", () => {
  assert.equal(__music.BPM, 120);
  assert.ok(Math.abs(__music.BEAT - 0.5) < 1e-9);
  assert.ok(Math.abs(__music.BAR - 2) < 1e-9);
});

test("코드 진행이 I-vi-IV-V (아동곡에서 가장 흔한 밝은 진행)", () => {
  const p = __music.PROGRESSION;
  assert.equal(p.length, 4, "4마디 루프");
  // C(130.81) → Am(110) → F(174.61) → G(196)
  const bass = p.map((x) => Math.round(x.bass));
  assert.deepEqual(bass, [131, 110, 175, 196]);
  for (const chord of p) {
    assert.equal(chord.triad.length, 3, "3화음");
    for (const f of chord.triad) assert.ok(f > 100 && f < 600, `음역 ${f}`);
  }
});

test("멜로디는 마디마다 4음이고 전부 C 장5음계 안에 있다", () => {
  // C 장5음계: C D E G A (반음 제외 — 아동곡에서 불협이 안 생긴다)
  const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 493.88];
  assert.equal(__music.MELODY.length, 4);
  for (const bar of __music.MELODY) {
    assert.equal(bar.length, 4, "마디당 4음 슬롯");
    for (const n of bar) {
      if (n === null) continue;
      assert.ok(
        PENTA.some((p) => Math.abs(p - n) < 0.5),
        `${n}Hz가 음계 밖 — 불협이 생긴다`,
      );
    }
  }
});

test("멜로디에 쉼이 있다 — 쉼 없는 멜로디는 4-8세에게 피로하다", () => {
  const rests = __music.MELODY.flat().filter((n) => n === null).length;
  assert.ok(rests >= 3, `쉼 ${rests}개`);
});

test("음악 볼륨은 사용자 청취 판정값이되 클리핑 한계 안에 있다", () => {
  // 0.13 → 0.26("너무 작아") → 0.39("1.5배 더") — 전부 사용자 판정(2026-07-18).
  assert.ok(__music.MASTER_GAIN >= 0.2, `음악 ${__music.MASTER_GAIN} — 들릴 만큼은 커야 한다`);
  // 동시 발음 합이 약 1.37배라 0.5를 넘으면 리미터로도 못 잡는다
  assert.ok(__music.MASTER_GAIN <= 0.5, `음악 ${__music.MASTER_GAIN} — 0.5 초과는 클리핑`);
});

test("armGameMusicDelay: 걸어둔 지연을 한 번만 소비한다", () => {
  armGameMusicDelay(2000);
  const first = __music.takeStartDelay();
  assert.ok(first > 1900 && first <= 2000, `남은 지연 ${first}ms가 2000 근방이어야 한다`);
  assert.equal(__music.takeStartDelay(), 0, "두 번째 읽기는 0 — 다음 게임이 옛 지연을 물려받지 않는다");
});

test("armGameMusicDelay: 걸지 않았으면 0 (기존 즉시 시작 동작 보존)", () => {
  __music.takeStartDelay(); // 앞 테스트와 무관하게 비운 상태에서 시작
  assert.equal(__music.takeStartDelay(), 0);
});

test("armGameMusicDelay: 음수·NaN은 0으로 방어된다", () => {
  armGameMusicDelay(-500);
  assert.equal(__music.takeStartDelay(), 0);
  armGameMusicDelay(Number.NaN);
  assert.equal(__music.takeStartDelay(), 0);
});

test("지연이 걸리면 다운비트 = 그 지연 시각. 0.08 리드를 더하지 않는다", () => {
  // 이 테스트가 잠그는 회귀: nextNoteTime을 `0.08 + delay`로 되돌리면
  // 전주 끝(1990ms)과 다운비트 사이에 90ms 정적이 생긴다.
  assert.equal(__music.startOffsetS(DELAY_MS), DELAY_MS / 1000);
  assert.notEqual(__music.startOffsetS(DELAY_MS), DELAY_MS / 1000 + 0.08);
});

test("지연이 없으면 기존 스케줄러 리드(0.08)를 그대로 쓴다", () => {
  assert.equal(__music.startOffsetS(0), 0.08);
});
