import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANNOUNCE_MS,
  LETTER_GLOW_MS,
  LETTER_SEQUENCE_MS,
  OFFER_NARRATION_EXTRA_CAP_MS,
  TEASER_STALL_CAP_MS,
  TEXT_DELAY_MS,
  letterGlowProgress,
  letterGlowStart,
  teaserReadMs,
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

test("오퍼 낭독 대기 상한 — 정상 잔여(1~2초)보다 넉넉하되, stall에서 아이를 붙잡아 두지 않는다", () => {
  // 카피(≈50자) 낭독은 합성 ~1.5초 + 발화 4~5초 — 연출(4.5초)이 끝난 시점의 잔여는 1~2초다.
  // 상한이 그보다 짧으면 정상 낭독을 매번 자르고, 너무 길면 ended 유실 시 빈 편지 앞에 갇힌다.
  assert.ok(OFFER_NARRATION_EXTRA_CAP_MS >= 3000, `상한(${OFFER_NARRATION_EXTRA_CAP_MS})이 정상 잔여보다 짧다`);
  assert.ok(OFFER_NARRATION_EXTRA_CAP_MS <= 10000, `상한(${OFFER_NARRATION_EXTRA_CAP_MS})이 너무 길다`);
});

// ── 그림이 열린 뒤: 읽기 시간 (ADR-0037) ────────────────────────────────────

test("소리가 없어도 그림 앞에 머문다 — 2026-07-11의 '감상 시간 0초'가 돌아오지 않는다", () => {
  // 이 하한이 무너지면 done 직후 다음 질문이 밀고 들어오던 그 결함이 그대로 재현된다.
  for (const text of ["", " ", "짧다"]) {
    assert.ok(teaserReadMs(text) >= 4000, `"${text}"에서 체류가 ${teaserReadMs(text)}ms로 너무 짧다`);
  }
});

test("읽기 시간은 낭독 길이를 닮는다 — 2문장(≈50자)이면 9초 안팎", () => {
  // 기준: 티저는 2문장(b946e9cf 재저작)이고 소리로 들으면 9~10초다. 소리가 없다고
  // 절반만 머물면 같은 자리에서 두 아이가 전혀 다른 속도를 겪는다.
  const ms = teaserReadMs("가".repeat(50));
  assert.ok(ms >= 8000 && ms <= 10000, `50자 체류가 ${ms}ms — 낭독(9~10초)과 어긋난다`);
});

test("길이에 따라 늘지만 상한에서 멈춘다 — 산문이 길어도 아이를 붙잡아 두지 않는다", () => {
  assert.ok(teaserReadMs("가".repeat(30)) < teaserReadMs("가".repeat(60)), "길수록 오래 머물지 않는다");
  assert.equal(teaserReadMs("가".repeat(500)), teaserReadMs("가".repeat(1000)), "상한이 없다");
  assert.ok(teaserReadMs("가".repeat(1000)) <= 11000, "상한이 11초를 넘는다");
});

test("stall 상한은 읽기 시간보다 확실히 길다 — 낭독을 문장 중간에 자르지 않는다", () => {
  // 상한이 읽기 시간에 가까우면 낭독이 정상 재생 중인데 상한이 먼저 터져 두 목소리가 된다.
  assert.ok(
    TEASER_STALL_CAP_MS > teaserReadMs("가".repeat(1000)) * 2,
    `상한(${TEASER_STALL_CAP_MS}ms)이 최대 읽기 시간에 너무 가깝다`,
  );
});
