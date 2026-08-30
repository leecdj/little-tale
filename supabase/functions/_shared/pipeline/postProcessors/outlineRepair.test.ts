import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOutlineRepair, buildOutlineRepairInstruction } from "./outlineRepair.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";
import { validateOutline } from "./outlineValidators.ts";

// 픽스처 쪽 번호는 현행 장수에서 만든다 — 15를 박으면 컷오버 때 검증기가 아니라 픽스처가 붉어진다.
const LAST = STORYBOOK_PAGE_COUNT;

test("applyOutlineRepair replaces conflict without mutating the original", () => {
  const factPack = { storySpine: { conflict: "용기 부족" } };
  const patch = { conflict: "별이가 늦게 와서 엄마가 걱정하고 서로 서먹해졌다" };
  const out = applyOutlineRepair([{ page: 1 }], factPack, patch);
  assert.equal(out.factPack.storySpine?.conflict, patch.conflict);
  assert.equal(factPack.storySpine.conflict, "용기 부족"); // original intact (pure)
});

test("applyOutlineRepair plants a foreshadow on the named page", () => {
  const out = applyOutlineRepair(
    [{ page: 1, beat: "x" }, { page: 4, beat: "y" }],
    {},
    { foreshadowing: { page: 4, hint: "익숙한 가락", payoffPage: 15 } },
  );
  assert.deepEqual(out.outline.find((p) => p.page === 4)?.foreshadowing, { hint: "익숙한 가락", payoffPage: 15 });
});

test("applyOutlineRepair replaces the ending (last-page) beat", () => {
  const out = applyOutlineRepair([{ page: 20, beat: "가족의 소중함을 깨달았어요" }], {}, { endingBeat: "창가의 꽃이 은은히 빛났어요" });
  assert.equal(out.outline.find((p) => p.page === 20)?.beat, "창가의 꽃이 은은히 빛났어요");
});

test("a full patch clears all gate issues on a broken outline", () => {
  const factPack = { storySpine: { conflict: "용기 부족" } };
  const outline = [
    { page: 4, beat: "포도 발견" },
    { page: LAST - 3, beat: "가족이 춤을 춰요" },
    { page: LAST, beat: "가족의 소중함을 깨달았어요" },
  ];
  assert.ok(validateOutline(outline, factPack).filter((i) => i.severity === "gate").length > 0);
  const out = applyOutlineRepair(outline, factPack, {
    conflict: "별이가 노래하는 포도에 빠져 저녁 약속에 늦어 엄마가 걱정하고 서먹해졌다",
    foreshadowing: { page: 4, hint: "어디서 들어본 가락", payoffPage: LAST },
    endingBeat: "창가에 놓인 마법의 꽃이 은은히 빛나고 노래가 집 안에 번진다",
  });
  assert.equal(validateOutline(out.outline, out.factPack).filter((i) => i.severity === "gate").length, 0);
});

test("applyOutlineRepair ignores patch fields whose gate did not fail (gate-aware)", () => {
  // reviewer [심각]#1: 단일 gate 수정 시 LLM이 반환한 무관 필드가 멀쩡한 beat을 덮어쓰던 버그
  const outline = [{ page: 20, beat: "창가의 꽃이 은은히 빛났어요" }];
  const factPack = { storySpine: { conflict: "용기 부족" } };
  const out = applyOutlineRepair(
    outline,
    factPack,
    { conflict: "별이가 늦게 와서 엄마가 걱정하고 서먹해졌다", endingBeat: "LLM이 멋대로 덮어쓴 결말" },
    ["conflictAbstract"], // 오직 conflict gate만 활성
  );
  assert.equal(out.factPack.storySpine?.conflict, "별이가 늦게 와서 엄마가 걱정하고 서먹해졌다"); // 적용
  assert.equal(out.outline.find((p) => p.page === 20)?.beat, "창가의 꽃이 은은히 빛났어요"); // 미덮어씀
});

test("buildOutlineRepairInstruction includes only keys for active gates + lists pages", () => {
  const issues = validateOutline([{ page: 20, beat: "정상적인 장면형 결말이에요" }], { storySpine: { conflict: "용기 부족" } });
  // 여기 gate = conflictAbstract + foreshadowMissing (ending은 정상)
  const instr = buildOutlineRepairInstruction(issues, [1, 4, 20]);
  assert.match(instr, /conflict/);
  assert.doesNotMatch(instr, /endingBeat/); // ending gate 아님 → 지시에 없어야
  assert.match(instr, /1.*4.*20/); // 현존 페이지 목록
});

test("buildOutlineRepairInstruction names the specific deficiencies + return format", () => {
  const issues = validateOutline(
    [{ page: 12, beat: "가족이 춤을 춰요" }, { page: 20, beat: "소중함을 깨달았어요" }],
    { storySpine: { conflict: "용기 부족" } },
  );
  const instr = buildOutlineRepairInstruction(issues);
  assert.match(instr, /갈등|복선|결말/);
  assert.match(instr, /conflict|foreshadowing|endingBeat/); // return-shape hint
});
