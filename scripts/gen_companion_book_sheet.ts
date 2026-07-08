/**
 * gen_companion_book_sheet.ts — 팔레트+조립 → docs/content/companion-book-{theme}.md 생성.
 * 사용: node scripts/gen_companion_book_sheet.ts [theme=magic] | all
 */
import { writeFileSync } from "node:fs";
import { buildCompanionBookSheet } from "../supabase/functions/_shared/prompts/companionBookSheet.ts";

const arg = process.argv[2] ?? "magic";
const themes = arg === "all" ? ["adventure", "magic", "family", "friendship", "growth", "nature"] : [arg];
for (const theme of themes) {
  const path = `docs/content/companion-book-${theme}.md`;
  writeFileSync(path, buildCompanionBookSheet(theme));
  console.log(`${path} written`);
}
