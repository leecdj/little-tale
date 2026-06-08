import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPageLockSection } from "./pageLockSection.ts";

test("returns a CHARACTER LOCK block when appearance fields are present", () => {
  const out = buildPageLockSection({
    visualAnchor: {
      appearance: { hair: "short brown hair", eyes: "big round eyes", signature: "red beret" },
    },
    characterName: "별이",
  });
  assert.ok(out.includes("CHARACTER LOCK"));
  assert.ok(out.includes("short brown hair"));
  assert.ok(out.includes("red beret"));
  assert.ok(out.includes("별이"));
});

test("returns empty string when no appearance is present", () => {
  assert.equal(buildPageLockSection({ visualAnchor: {}, characterName: "별이" }), "");
  assert.equal(buildPageLockSection(undefined), "");
});

test("returns empty string when appearance has no usable fields", () => {
  assert.equal(buildPageLockSection({ visualAnchor: { appearance: {} }, characterName: "별이" }), "");
});
