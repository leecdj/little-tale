import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePreviewSceneSpec } from "./previewSceneSpec.ts";

const heroOnly = {
  cast: [{ ref: "hero", name: "토토", expression: "amazed", action: "reaching for the glowing acorn" }],
  action: "A small rabbit stands in a moonlit forest clearing, reaching for a glowing acorn.",
  place: "moonlit forest clearing",
  crowd: "none",
  emotion: "wonder",
};

test("hero 단독 cast + 유효 필드 → 통과 + version 스탬프", () => {
  const spec = normalizePreviewSceneSpec(heroOnly);
  assert.ok(spec, "유효한 hero 단독 spec이 기각됐다");
  assert.equal(spec.version, 1);
  assert.equal(spec.cast[0].name, "토토");
});

test("version은 LLM 주장이 아니라 강제 스탬프 — 잘못된 version 입력도 1로 덮는다", () => {
  const spec = normalizePreviewSceneSpec({ ...heroOnly, version: "2" });
  assert.ok(spec);
  assert.equal(spec.version, 1);
});

test("비-hero가 cast에 있으면 전체 기각(부분 수리 금지) — 동료 종 오류 차단", () => {
  assert.equal(
    normalizePreviewSceneSpec({
      ...heroOnly,
      cast: [...heroOnly.cast, { ref: "helper", name: "다람이", expression: "happy" }],
    }),
    null,
    "hero+helper 2인 cast가 통과했다",
  );
  assert.equal(
    normalizePreviewSceneSpec({
      ...heroOnly,
      cast: [{ ref: "helper", name: "다람이", expression: "happy" }],
    }),
    null,
    "helper 단독 cast가 통과했다",
  );
});

test("동일 hero 2명도 기각 — 주인공 복제 방지", () => {
  assert.equal(
    normalizePreviewSceneSpec({ ...heroOnly, cast: [heroOnly.cast[0], heroOnly.cast[0]] }),
    null,
  );
});

test("형태 위반은 isValidSceneSpec 게이트에서 기각", () => {
  assert.equal(normalizePreviewSceneSpec(null), null);
  assert.equal(normalizePreviewSceneSpec("scene"), null);
  assert.equal(normalizePreviewSceneSpec([heroOnly]), null, "배열 입력");
  assert.equal(normalizePreviewSceneSpec({ ...heroOnly, cast: [] }), null, "빈 cast");
  assert.equal(normalizePreviewSceneSpec({ ...heroOnly, action: undefined }), null, "action 누락");
  assert.equal(normalizePreviewSceneSpec({ ...heroOnly, crowd: "many" }), null, "crowd 화이트리스트 밖");
  assert.equal(
    normalizePreviewSceneSpec({ ...heroOnly, cast: [{ ref: "hero", name: "  ", expression: "x" }] }),
    null,
    "공백뿐인 이름",
  );
});

test("place는 선택 필드 — 없어도 통과", () => {
  const { place: _place, ...noPlace } = heroOnly;
  assert.ok(normalizePreviewSceneSpec(noPlace));
});
