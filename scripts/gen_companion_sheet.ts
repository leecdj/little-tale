/**
 * gen_companion_sheet.ts — 팔레트 → docs/content/companion-script-{theme}.md 생성.
 * 사용: node scripts/gen_companion_sheet.ts [theme=magic]
 * [완전저작 spec 2026-07-07 §⑧] 시트는 생성물, 팔레트가 단일 진실.
 */
import { writeFileSync } from "node:fs";
import { buildCompanionSheet } from "../supabase/functions/_shared/prompts/companionSheet.ts";

const theme = process.argv[2] ?? "magic";
const path = `docs/content/companion-script-${theme}.md`;
writeFileSync(path, buildCompanionSheet(theme));
console.log(`${path} written`);
