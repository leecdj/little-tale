import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANNOUNCE_MS,
  LETTER_GLOW_MS,
  LETTER_SEQUENCE_MS,
  TEXT_DELAY_MS,
  letterGlowProgress,
  letterGlowStart,
} from "./previewLetterTiming.ts";

/**
 * 편지 시퀀스는 **눈으로만 보이는 계약**이라 어긋나도 화면을 봐야 안다.
 * 2026-08-05에 실제로 그렇게 샜다 — 그림이 미리 준비된 흔한 경로에서 진행률을 한 번도
 * 패치하지 않아 편지가 어둡게 스쳐 지나갔고, 편집장이 라이브에서 발견했다.
 * 여기 있는 것들이 그 곡선을 대신 본다.
 */

test("순서: 문구 → 편지 → 빛 → 그림, 각 구간이 0보다 크다", () => {
  for (const [name, v] of [["TEXT_DELAY_MS", TEXT_DELAY_MS], ["ANNOUNCE_MS", ANNOUNCE_MS], ["LETTER_GLOW_MS", LETTER_GLOW_MS]] as const) {
    assert.ok(v > 0, `${name}이 0이면 그 단계가 사라진다`);
  }
  assert.equal(LETTER_SEQUENCE_MS, ANNOUNCE_MS + LETTER_GLOW_MS, "합이 구간의 합과 다르다");
});

test("편지 비행(760ms)이 끝나기 전에 열리지 않는다", () => {
  // CSS `ww-parcel-arrive`가 760ms다. 빛나는 시간이 그보다 짧으면 날아오다 말고 열린다.
  assert.ok(LETTER_GLOW_MS > 760, `LETTER_GLOW_MS(${LETTER_GLOW_MS})가 비행보다 짧다`);
});

test("빛은 편지가 앉은 뒤에 오르기 시작한다 — 안 보이는 구간을 태우지 않는다", () => {
  const shownAt = 1_000_000;
  assert.equal(letterGlowStart(shownAt), shownAt + ANNOUNCE_MS);
  assert.equal(letterGlowProgress(shownAt, shownAt), 20, "편지가 뜨기도 전에 이미 밝다");
  assert.equal(letterGlowProgress(shownAt + ANNOUNCE_MS, shownAt), 20, "앉는 순간은 바닥값이어야 한다");
});

test("빛은 빛나는 시간 동안 끝까지 오른다 — 어둡게 스쳐 지나가지 않는다", () => {
  const shownAt = 1_000_000;
  const mid = letterGlowProgress(shownAt + ANNOUNCE_MS + LETTER_GLOW_MS / 2, shownAt);
  assert.ok(mid > 50 && mid < 70, `중간값(${mid})이 선형 상승이 아니다`);
  assert.equal(letterGlowProgress(shownAt + ANNOUNCE_MS + LETTER_GLOW_MS, shownAt), 100, "끝에 100이 아니다");
});

test("단조 증가 — 되감기지 않는다", () => {
  const shownAt = 0;
  let prev = -1;
  for (let t = 0; t <= ANNOUNCE_MS + LETTER_GLOW_MS + 500; t += 50) {
    const v = letterGlowProgress(t, shownAt);
    assert.ok(v >= prev, `t=${t}에서 빛이 줄었다(${prev} → ${v})`);
    prev = v;
  }
  assert.equal(prev, 100, "끝까지 가도 100에 도달하지 않는다");
});

test("창을 넘겨도 100에서 멈춘다 — 100을 넘겨 주장하지 않는다", () => {
  assert.equal(letterGlowProgress(999_999, 0), 100);
});
