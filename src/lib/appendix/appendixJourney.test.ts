import { test } from "node:test";
import assert from "node:assert/strict";
import { APPENDIX_SLOTS, appendixSlotsFor, narrationFor } from "./appendixJourney.ts";
import { APPENDIX_PAGE_COUNT } from "../storyConstants.ts";

test("슬롯이 정확히 4개이고 index가 1..4로 이어진다 (2026-08-06 · 낱말 쓰기 폐지)", () => {
  assert.equal(APPENDIX_SLOTS.length, 4);
  assert.deepEqual(APPENDIX_SLOTS.map((s) => s.index), [1, 2, 3, 4]);
});

/** 장수의 진실은 상수 하나다 — 둘이 어긋나면 페이지 매핑과 결제 카피가 서로 다른 말을 한다. */
test("APPENDIX_PAGE_COUNT와 여정 배열 길이가 같다", () => {
  assert.equal(APPENDIX_SLOTS.length, APPENDIX_PAGE_COUNT);
});

test("슬롯 3은 게임, 마지막은 부모와 — 스펙이 고정한 두 자리", () => {
  // 이름은 화면을 따라 바뀐다(아래 계약). 고정된 것은 **자리**다.
  assert.equal(APPENDIX_SLOTS[2].title, "글자 쌓기");
  assert.equal(APPENDIX_SLOTS[APPENDIX_SLOTS.length - 1].title, "질문하기");
});

/**
 * 🔴 여정 삽화는 **자리가 아니라 정체를 따른다**(2026-08-06).
 *    질문하기가 5번 → 4번으로 오면서, 삽화를 자리로 고르면 낱말 쓰기용 그림이 붙는다.
 */
test("질문하기 장의 삽화는 부모와 아이 그림(journey-5)이다", () => {
  const talk = APPENDIX_SLOTS[APPENDIX_SLOTS.length - 1];
  assert.equal(talk.art, 5);
  // 나머지는 제 자리 번호 그대로여야 레일과 그림이 어긋나지 않는다.
  for (const s of APPENDIX_SLOTS.slice(0, -1)) assert.equal(s.art, s.index);
});

/**
 * 🔴 이름은 **장당 하나**이고 아이 말이다(편집장 판정 2026-08-05).
 *    ①한때 `의미·인출·귀속` 같은 학습심리 술어였다.
 *    ②그 뒤에도 `title`/`layer` 두 벌이 남아 한 장의 이름이 화면에 두 번(레일+머리글) 떴다.
 *    둘 다 되돌아가지 못하게 막는다.
 */
test("장 이름은 아이 말이고 하나뿐이다 — 술어 금지 · 별도 층 이름 금지", () => {
  const 술어 = ["의미", "인출", "귀속", "부호화", "전이", "정교화", "위기·전환"];
  for (const s of APPENDIX_SLOTS) {
    assert.ok(!술어.includes(s.title), `슬롯 ${s.index} 이름이 교재 용어다: ${s.title}`);
    // 레일이 5칸 그리드라 6자부터 줄이 접힌다(브라우저 실측 390px).
    assert.ok(s.title.replace(/\s/g, "").length <= 5, `슬롯 ${s.index} 이름이 길다: ${s.title}`);
    // `layer`가 되살아나면 같은 장의 이름이 다시 둘이 된다.
    assert.ok(!("layer" in s), `슬롯 ${s.index}에 layer가 되살아났다`);
  }
  // 넷이 서로 달라야 레일이 진행을 말한다.
  assert.equal(new Set(APPENDIX_SLOTS.map((s) => s.title)).size, APPENDIX_SLOTS.length);
});

test("서사가 장마다 있고 처음과 끝은 아이 이름 자리를 갖는다", () => {
  for (const s of APPENDIX_SLOTS) {
    assert.ok(s.narration.length >= 8, `슬롯 ${s.index} 서사 없음`);
  }
  // 발단·결말은 아이를 부른다
  assert.ok(APPENDIX_SLOTS[0].narration.includes("{이름}"));
  assert.ok(APPENDIX_SLOTS[APPENDIX_SLOTS.length - 1].narration.includes("{이름}"));
});

test("voice-bible: 서사에 대시(—)가 없고 전부 존댓말로 끝난다", () => {
  for (const s of APPENDIX_SLOTS) {
    assert.ok(!s.narration.includes("—"), `슬롯 ${s.index} 대시`);
    assert.match(s.narration, /(요|죠|다)[.!?]$/, `슬롯 ${s.index} 종결`);
  }
});

test("narrationFor: 이름 토큰이 치환된다", () => {
  assert.ok(narrationFor(APPENDIX_SLOTS[0], "지우").includes("지우"));
  assert.ok(!narrationFor(APPENDIX_SLOTS[0], "지우").includes("{이름}"));
});

test("이름이 비면 토큰만 지우고 문장이 깨지지 않는다", () => {
  const s = narrationFor(APPENDIX_SLOTS[0], "");
  assert.ok(!s.includes("{이름}"));
  assert.ok(s.trim().length > 0);
});

test("slotCount=2면 앞 두 장(듣고 찾기 → 뜻 알기)만 — 순서·정체 불변", () => {
  const two = appendixSlotsFor("ko", 2);
  assert.deepEqual(two.map((s) => s.index), [1, 2]);
  assert.deepEqual(two.map((s) => s.title), ["듣고 찾기", "뜻 알기"]);
  assert.deepEqual(appendixSlotsFor("en", 2).map((s) => s.title), ["Listen and find", "What it means"]);
  // 인자 없음 = 종전(4장) — 플래그 OFF 회귀 가드
  assert.equal(appendixSlotsFor("ko").length, 4);
});
