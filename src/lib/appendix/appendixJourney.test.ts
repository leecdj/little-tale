import { test } from "node:test";
import assert from "node:assert/strict";
import { APPENDIX_SLOTS, narrationFor } from "./appendixJourney.ts";

test("슬롯이 정확히 5개이고 index가 1..5로 이어진다", () => {
  assert.equal(APPENDIX_SLOTS.length, 5);
  assert.deepEqual(APPENDIX_SLOTS.map((s) => s.index), [1, 2, 3, 4, 5]);
});

test("슬롯 3은 게임(흩어짐), 슬롯 5는 부모와 — 스펙이 고정한 두 자리", () => {
  // 값은 2026-08-05에 아이 말로 바뀌었다(아래 계약 테스트). 고정된 것은 **자리**다.
  assert.equal(APPENDIX_SLOTS[2].layer, "흩어지기");
  assert.equal(APPENDIX_SLOTS[4].layer, "내 낱말");
});

/**
 * 🔴 `layer`는 **아이가 보는 여정 레일에 그대로 찍히는 라벨**이다(편집장 판정 2026-08-05
 *    "직관적으로 이해되지 않는 스텝이 있다"). 종전 값 `의미·인출·귀속`은 학습심리 술어였다.
 *    다시 술어로 돌아가는 것을 막는 계약이다.
 */
test("여정 레일 라벨은 아이 말이다 — 학습심리 술어 금지, 4자 이하", () => {
  const 술어 = ["의미", "인출", "귀속", "부호화", "전이", "정교화", "위기·전환"];
  for (const s of APPENDIX_SLOTS) {
    assert.ok(!술어.includes(s.layer), `슬롯 ${s.index} 라벨이 교재 용어다: ${s.layer}`);
    // 레일은 5칸 그리드라 5자부터 줄이 접힌다(브라우저 실측 390px).
    assert.ok(s.layer.replace(/\s/g, "").length <= 4, `슬롯 ${s.index} 라벨이 길다: ${s.layer}`);
    // 제목과 같은 말이면 한 화면에 같은 문장이 두 번 뜬다.
    assert.notEqual(s.layer, s.title, `슬롯 ${s.index} 라벨이 제목과 같다`);
  }
});

test("서사 5줄이 전부 있고 아이 이름 자리를 갖는다", () => {
  for (const s of APPENDIX_SLOTS) {
    assert.ok(s.narration.length >= 8, `슬롯 ${s.index} 서사 없음`);
  }
  // 발단·결말은 아이를 부른다
  assert.ok(APPENDIX_SLOTS[0].narration.includes("{이름}"));
  assert.ok(APPENDIX_SLOTS[4].narration.includes("{이름}"));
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
