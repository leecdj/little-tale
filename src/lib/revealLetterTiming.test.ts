import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANNOUNCE_MS,
  LETTER_GLOW_MS,
  LETTER_SEQUENCE_MS,
  REVEAL_LOOK_MS,
  REVEAL_NARRATION_EXTRA_CAP_MS,
  REVEAL_NARRATION_SPEECH_MS,
  TEXT_DELAY_MS,
  letterGlowProgress,
  letterGlowStart,
} from "./revealLetterTiming.ts";
import { CHARACTER_REVEAL_TEXT } from "./characterRevealCopy.ts";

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
  // 합성은 카드가 뜰 때 미리 굽고 발화는 REVEAL_NARRATION_SPEECH_MS라, 연출이 끝나는 시점엔
  // 이미 끝나 있다(정상 경로에서 이 상한에 도달하지 않는다).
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

test("실측 상수가 문구에 묶여 있다 — 문구가 바뀌면 여기서 걸린다", () => {
  // `REVEAL_NARRATION_SPEECH_MS`는 **이 문구를 읽은 시간**이다. 문구가 바뀌면 그 값은 조용히
  // 거짓이 되는데, 아래 관계식은 "내부적으로 일관된 두 상수"만 비교하므로 그린으로 남는다 —
  // 그동안 화면에서는 빛이 다 찬 편지가 목소리를 기다린다(또는 목소리가 잘린다).
  //
  // 이 리포는 같은 실패모드를 이미 겪었다(2026-08-30: `ttsFallbackGate`가 연출 숫자를 복제해
  // 두었다가 값이 바뀌자 거짓이 됐고, 주석이라 아무도 못 잡았다). 그래서 여기서는 주석이
  // 아니라 **테스트로** 묶는다 — 두 파일에 흩어진 상수를 코드가 연결하는 유일한 지점이다.
  assert.equal(
    CHARACTER_REVEAL_TEXT,
    "작가님의 동화 주인공을 만나봐!",
    "문구가 바뀌었다 — REVEAL_NARRATION_SPEECH_MS를 다시 재고(하네스: audio_play→audio_end 간격) " +
      "그 값과 LETTER_GLOW_MS를 갱신한 뒤, 여기 기대값도 새 문구로 바꿀 것",
  );
});

test("빛이 목소리보다 먼저 끝나지 않는다 — 편지가 멈춰 서서 낭독을 기다리지 않는다", () => {
  // 공개 = max(편지 연출, 낭독 끝). 그래서 연출을 낭독보다 짧게 잡으면 **화면이 빨라지는 게
  // 아니라** 빛이 100%인 편지가 멈춰 서서 목소리를 기다리는 구간이 생긴다. 이 관계가
  // `LETTER_GLOW_MS`의 진짜 하한이고, 여기 숫자는 추정이 아니라 하네스 실측이다.
  assert.ok(
    LETTER_SEQUENCE_MS >= REVEAL_NARRATION_SPEECH_MS,
    `연출(${LETTER_SEQUENCE_MS})이 낭독(${REVEAL_NARRATION_SPEECH_MS})보다 짧다 — 다 밝아진 편지가 목소리를 기다린다`,
  );
});

/*
 * 🔴 [2026-08-30] 여기 있던 `REVEAL_LOOK_MS <= LETTER_SEQUENCE_MS`("감상이 대기보다
 *    길어지지 않는다")는 **편집장 결정으로 은퇴했다.**
 *
 *    그 비율은 연출이 4.5초이던 시절에 세워졌다. 편집장 지적("편지가 너무 늦게 열린다")으로
 *    연출을 2.7초로 줄이는 순간, 이 관계는 "줄인 만큼 아이가 얼굴 보는 시간도 깎아라"는
 *    뜻이 된다. 그런데 지적의 대상은 **닫힌 편지 앞의 대기**였지 **얼굴**이 아니었다 —
 *    자를 것은 대기이고 남길 것은 보상이다. 그래서 `REVEAL_LOOK_MS`는 4000 그대로다.
 *    (선택지 A/B/C를 재고 B를 고른 결정. 2026-08-30.)
 *
 *    ⚠️ **되살리지 말 것.** 되살리면 `LETTER_GLOW_MS`가 3500 밑으로 못 내려가고, 그건
 *       위 결정을 조용히 되돌리는 것이다.
 *    ⚠️ 대신 «절대 상한»(예: `REVEAL_LOOK_MS <= 6000`)을 **넣지도 말 것.** 한 번 그렇게
 *       했다가 검수에서 항진명제로 지적받았다 — 같은 모듈의 상수라 어떤 절대값을 골라도
 *       현재 값에서 항상 참이고, 회귀를 하나도 못 잡는다. 상한이 필요해지는 사건이 실제로
 *       생기면 그때 **그 사건에 맞는 관계**로 적는다.
 *       하한(`>= 4000`, 위 테스트)은 남는다 — 그건 2026-07-11의 실제 사고를 방어한다.
 */
