import { test } from "node:test";
import assert from "node:assert/strict";
import { slimVisualAnchorForApi } from "./slimVisualAnchor.ts";

const APP = {
  hair: "짧은 갈색", eyes: "동그란 검정", face: "둥근", build: "작은",
  outfit: "노란 우비", accessories: "빨간 장화", signature: "왼쪽 볼 점",
  fullDescription: "짧은 갈색 머리",
};

test("appearance 보존", () => {
  const slim = slimVisualAnchorForApi({
    description: "d", selectedImageUrl: "https://x/y.png",
    signatureFeatures: ["a"], artStyle: "s", appearance: APP,
  });
  assert.deepEqual(slim?.appearance, APP);
});

// 브리프 예시 코드는 data URL → "" (빈문자)를 기대했으나, 실제 StoryStudio.tsx의
// slimVa는 `selectedImageUrl = undefined`로 비운다(583-593행). 본 헬퍼는 실제 동작을
// 그대로 재현해야 하므로(Task 5 지시: "Match the REAL slimVa"), undefined를 기대값으로 둔다.
test("selectedImageUrl이 data URL이면 제거(undefined) — 실제 slimVa 동작과 일치", () => {
  const slim = slimVisualAnchorForApi({
    description: "d", selectedImageUrl: "data:image/png;base64,AAA", appearance: APP,
  });
  assert.equal(slim?.selectedImageUrl, undefined);
  assert.deepEqual(slim?.appearance, APP);
});

test("https selectedImageUrl은 유지", () => {
  const slim = slimVisualAnchorForApi({ selectedImageUrl: "https://x/y.png" });
  assert.equal(slim?.selectedImageUrl, "https://x/y.png");
});

test("undefined 입력 → undefined", () => {
  assert.equal(slimVisualAnchorForApi(undefined), undefined);
});

// 실제 slimVa와 동일한 길이 제한(size limit)을 재현하는지 확인 — 회귀 방지
test("selectedImageUrl 2000자 초과 시 잘림(trim 후 slice)", () => {
  const long = "https://x/" + "a".repeat(3000);
  const slim = slimVisualAnchorForApi({ selectedImageUrl: `  ${long}  ` });
  assert.equal(slim?.selectedImageUrl, long.slice(0, 2000));
});

test("description은 2000자로 잘림", () => {
  const longDesc = "가".repeat(3000);
  const slim = slimVisualAnchorForApi({ description: longDesc });
  assert.equal(slim?.description, longDesc.slice(0, 2000));
});

test("signatureFeatures는 15개/각 200자로 잘림", () => {
  const feats = Array.from({ length: 20 }, (_, i) => `feature-${i}-${"x".repeat(300)}`);
  const slim = slimVisualAnchorForApi({ signatureFeatures: feats });
  assert.equal((slim?.signatureFeatures as string[]).length, 15);
  assert.equal((slim?.signatureFeatures as string[])[0], feats[0].slice(0, 200));
});

test("artStyle은 800자로 잘림", () => {
  const longStyle = "s".repeat(1000);
  const slim = slimVisualAnchorForApi({ artStyle: longStyle });
  assert.equal(slim?.artStyle, longStyle.slice(0, 800));
});

test("appearance 없으면 필드 자체가 없음", () => {
  const slim = slimVisualAnchorForApi({ description: "d" });
  assert.equal("appearance" in (slim ?? {}), false);
});
