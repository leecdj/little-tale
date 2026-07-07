/** companionBookSheet.test.ts — 시트 파일 == 빌더 출력 byte-동일 (미동기 편집 가드). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCompanionBookSheet } from "./companionBookSheet.ts";

for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
  test(`북 시트 동기: companion-book-${theme}.md == buildCompanionBookSheet`, () => {
    const onDisk = readFileSync(`docs/content/companion-book-${theme}.md`, "utf8");
    assert.equal(onDisk, buildCompanionBookSheet(theme));
  });
}
