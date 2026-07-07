/**
 * companionSheet.test.ts — 시트↔팔레트 동기 가드. [완전저작 spec 2026-07-07 §⑧]
 * 시트 파일을 직접 고치고 팔레트에 반영하지 않으면 여기서 실패한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCompanionSheet } from "./companionSheet.ts";

test("magic 시트 == 팔레트 생성물 (편집분 미동기 시 실패)", () => {
  const onDisk = readFileSync("docs/content/companion-script-magic.md", "utf8");
  assert.equal(
    onDisk,
    buildCompanionSheet("magic"),
    "시트와 팔레트가 어긋남 — 팔레트 반영 후 `node scripts/gen_companion_sheet.ts magic` 재실행",
  );
});
