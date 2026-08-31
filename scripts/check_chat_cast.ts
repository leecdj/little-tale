/**
 * check_chat_cast.ts — 등장인물이 일반명사로 뭉개졌는지 재는 게이트.
 * 계약·근거는 `chatCastIdentity.ts` 머리말. `npm run chat-cast`.
 */
import { readFileSync, existsSync } from "node:fs";
import { CAST, PENDING } from "./chatCastIdentity.ts";

const FILE = "docs/content/chat-i18n/en.json";
if (!existsSync(FILE)) { console.error(`저작이 없다: ${FILE}`); process.exit(1); }
const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en?: string }>;

const bad: Array<{ key: string; label: string; ko: string; en: string }> = [];
let checked = 0;
for (const [key, v] of Object.entries(data)) {
  const en = v.en?.trim();
  if (!en || !v.ko) continue;
  for (const c of CAST) {
    if (!c.ko.test(v.ko)) continue;
    checked++;
    if (!c.en.test(en)) bad.push({ key, label: c.label, ko: v.ko, en });
  }
}

const pending = PENDING.map((p) => ({
  ...p,
  n: Object.values(data).filter((v) => v.en && v.ko && p.ko.test(v.ko)).length,
})).filter((p) => p.n > 0);

console.log(`\n영어 챗 등장인물 — ${checked}개 자리 검사 · 뭉갬 ${bad.length}개`);
if (pending.length) {
  console.log("\n⏳ 편집장 판정 대기 (게이트는 통과시킨다):");
  for (const p of pending) console.log(`   ${p.label} — 지금은 «${p.now}», ${p.n}건`);
}
if (bad.length) {
  console.log("\n❌ 등장인물이 일반명사로 뭉개졌다 — 카드 그림과 글이 어긋난다\n");
  for (const b of bad.slice(0, 30)) {
    console.log(`   ${b.key}  [${b.label}]`);
    console.log(`     ko: ${b.ko.slice(0, 70)}`);
    console.log(`     en: ${b.en.slice(0, 70)}\n`);
  }
  if (bad.length > 30) console.log(`   … 외 ${bad.length - 30}개`);
  process.exit(1);
}
console.log("\n✅ 통과\n");
