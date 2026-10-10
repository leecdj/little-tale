import { test } from "node:test";
import assert from "node:assert/strict";
import { toVerdict } from "./childPhotoVerdict.ts";

test("사진 확인 — 거절 코드만 거절, 나머지는 전부 통과(fail-open)", () => {
  for (const c of ["no_face", "multi_face", "too_small", "too_dark", "unsafe"]) assert.equal(toVerdict({ code: c }), c);
  for (const d of [{ code: "ok" }, { code: "weird" }, null, undefined, {}, { image: "data:..." }]) assert.equal(toVerdict(d), "ok");
});
