import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePortraitResponse } from "./portraitResponse.ts";

const APP = {
  hair: "짧은 갈색", eyes: "동그란 검정", face: "둥근", build: "작은",
  outfit: "노란 우비", accessories: "빨간 장화", signature: "왼쪽 볼 점",
  fullDescription: "짧은 갈색 머리에 노란 우비",
};

test("단일 응답: image + appearance 파싱", () => {
  const r = parsePortraitResponse({ image: "data:image/png;base64,AAA", index: 0, appearance: APP }, 0);
  assert.equal(r.imageDataUrl, "data:image/png;base64,AAA");
  assert.deepEqual(r.appearance, APP);
});

test("배치 응답: images[idx] + appearances[idx]", () => {
  const r = parsePortraitResponse(
    { images: ["data:image/png;base64,A0", "data:image/png;base64,A1"], appearances: [null, APP] },
    1,
  );
  assert.equal(r.imageDataUrl, "data:image/png;base64,A1");
  assert.deepEqual(r.appearance, APP);
});

test("appearance 없으면 undefined (이미지는 유지)", () => {
  const r = parsePortraitResponse({ image: "data:image/png;base64,AAA" }, 0);
  assert.equal(r.imageDataUrl, "data:image/png;base64,AAA");
  assert.equal(r.appearance, undefined);
});

test("appearances[idx]가 null이면 appearance undefined", () => {
  const r = parsePortraitResponse({ images: ["data:image/png;base64,A0"], appearances: [null] }, 0);
  assert.equal(r.appearance, undefined);
});

test("빈/이상 응답 → 둘 다 undefined", () => {
  assert.deepEqual(parsePortraitResponse(null, 0), {});
  assert.deepEqual(parsePortraitResponse({}, 0), {});
});
