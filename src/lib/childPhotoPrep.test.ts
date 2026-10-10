import { test } from "node:test";
import assert from "node:assert/strict";
import { fitWithin, CHILD_PHOTO_MAX_SIDE } from "./childPhotoPrep.ts";

test("긴 변을 1024로 줄이고 비율을 지킨다", () => {
  assert.deepEqual(fitWithin(4032, 3024), { w: CHILD_PHOTO_MAX_SIDE, h: 768 });
  assert.deepEqual(fitWithin(3024, 4032), { w: 768, h: CHILD_PHOTO_MAX_SIDE });
});
test("이미 작은 사진은 키우지 않는다", () => {
  assert.deepEqual(fitWithin(640, 480), { w: 640, h: 480 });
});
