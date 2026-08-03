import { test } from "node:test";
import assert from "node:assert/strict";
import { APPENDIX_SLOTS, narrationFor } from "./appendixJourney.ts";

test("슬롯이 정확히 5개이고 index가 1..5로 이어진다", () => {
  assert.equal(APPENDIX_SLOTS.length, 5);
  assert.deepEqual(APPENDIX_SLOTS.map((s) => s.index), [1, 2, 3, 4, 5]);
});

test("슬롯 3은 게임(위기), 슬롯 5는 부모와 — 스펙이 고정한 두 자리", () => {
  assert.equal(APPENDIX_SLOTS[2].layer, "위기·전환");
  assert.equal(APPENDIX_SLOTS[4].layer, "귀속");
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
