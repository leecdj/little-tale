import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANNOUNCE_MS,
  LETTER_GLOW_MS,
  LETTER_SEQUENCE_MS,
  REVEAL_LOOK_MS,
  REVEAL_NARRATION_EXTRA_CAP_MS,
  TEXT_DELAY_MS,
  letterGlowProgress,
  letterGlowStart,
} from "./revealLetterTiming.ts";

/**
 * 편지 시퀀스는 **눈으로만 보이는 계약**이라 어긋나도 화면을 봐야 안다.
 * 2026-08-05에 실제로 그렇게 샜다 — 그림이 미리 준비된 흔한 경로에서 진행률을 한 번도
 * 패치하지 않아 편지가 어둡게 스쳐 지나갔고, 편집장이 라이브에서 발견했다.
 * 여기 있는 것들이 그 곡선을 대신 본다.
 */

test("순서: 문구 → 편지 → 빛 → 주인공, 각 구간이 0보다 크다", () => {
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

test("편지 문구 낭독 대기 상한 — 정상 잔여보다 넉넉하되, stall에서 아이를 붙잡아 두지 않는다", () => {
  // 문구(고정 13자) 낭독은 합성 ~1.5초 + 발화 ~2초 — 연출(4.5초)이 끝난 시점엔 이미 끝나 있다.
  // 상한이 너무 짧으면 느린 합성을 매번 자르고, 너무 길면 ended 유실 시 빈 편지 앞에 갇힌다.
  assert.ok(REVEAL_NARRATION_EXTRA_CAP_MS >= 3000, `상한(${REVEAL_NARRATION_EXTRA_CAP_MS})이 정상 잔여보다 짧다`);
  assert.ok(REVEAL_NARRATION_EXTRA_CAP_MS <= 10000, `상한(${REVEAL_NARRATION_EXTRA_CAP_MS})이 너무 길다`);
});

// ── 주인공이 열린 뒤: 보는 시간 (ADR-0037 → ADR-0045) ──────────────────────

test("소리가 없어도 얼굴 앞에 머문다 — 2026-07-11의 '감상 시간 0초'가 돌아오지 않는다", () => {
  // 이 하한이 무너지면 done 직후 다음 질문이 밀고 들어오던 그 결함이 그대로 재현된다.
  // [ADR-0045] 글자 수 비례(teaserReadMs)가 사라진 자리 — 읽을 산문이 없으므로 상수 하나다.
  assert.ok(REVEAL_LOOK_MS >= 4000, `보는 시간이 ${REVEAL_LOOK_MS}ms로 너무 짧다`);
});

test("보는 시간이 편지 연출보다 짧다 — 감상이 대기보다 길어지지 않는다", () => {
  // 얼굴을 보는 시간이 편지가 오는 시간보다 길면 무게중심이 사건에서 정지화면으로 옮겨간다.
  //
  // 🔴 [2026-08-30] 이 관계가 `LETTER_GLOW_MS`의 **하한을 정한다**. 편집장 지적으로 연출을
  //    줄일 때 2200까지 내렸다가 여기서 걸렸고(4000 > 2700), 통과시키려면 둘 중 하나를 해야
  //    했다: 얼굴 보는 시간을 함께 깎거나, 이 불변식을 버리거나. **둘 다 편집장 결정 사항이라
  //    내가 고르지 않았다** — 대신 이 관계가 허용하는 한계값(GLOW 3500 → SEQUENCE 4000)까지만
  //    줄였다. 더 줄이려면 결정 브리프의 답이 먼저다.
  //    ⚠️ 이 assertion을 «절대 상한»(예: `<= 6000`)으로 바꾸지 말 것 — REVEAL_LOOK_MS가
  //       같은 모듈의 상수라 어떤 절대값도 항진명제가 되고, 회귀를 하나도 못 잡는다(검수 지적).
  assert.ok(REVEAL_LOOK_MS <= LETTER_SEQUENCE_MS, `보는 시간(${REVEAL_LOOK_MS})이 연출(${LETTER_SEQUENCE_MS})보다 길다`);
});
