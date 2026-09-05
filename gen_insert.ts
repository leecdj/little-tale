/** Phase 1 삽입 코드 생성 — 배경별로 «살아 있는 범용어»를 그 배경 배열에 꽂는 소스 조각. */
import { existsSync, readFileSync } from "node:fs";
import { EN_DISTINCTIVE, EN_UNIVERSAL } from "./src/lib/appendix/wordDictionaryEn.ts";
import { inBook, enPaths } from "./scripts/check_en_appendix.ts";

const src = readFileSync("src/lib/appendix/wordDictionaryEn.ts","utf8");
/** "theme/bg" → 배열 상수명 (EN_DISTINCTIVE 맵 리터럴에서 읽는다) */
const key2arr = new Map<string,string>();
for (const m of src.matchAll(/"([^"]+\/[^"]+)":\s*([A-Z0-9_]+),/g)) key2arr.set(m[1], m[2]);

const noArt = new Set([...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL]
  .filter(w=>!existsSync(`public/assets/appendix/${w.id}.webp`)).map(w=>w.id));

const paths = enPaths();
/** 배경 → 꽂을 범용어 + 살아 있는 분기 */
const plan = new Map<string, Map<string, Set<0|1>>>();
for (const u of EN_UNIVERSAL) {
  if (noArt.has(u.id)) continue;
  for (const p of paths) {
    if (!inBook(p.prose, u.word)) continue;
    const k = `${p.theme}/${p.bg}`;
    if (!plan.has(k)) plan.set(k, new Map());
    const m = plan.get(k)!;
    if (!m.has(u.id)) m.set(u.id, new Set());
    m.get(u.id)!.add(p.branch);
  }
}
const q=(s:string)=>JSON.stringify(s);
const out: string[] = [];
for (const [k, m] of [...plan].sort()) {
  const arr = key2arr.get(k); if(!arr){console.error("배열명 못 찾음:",k);continue;}
  const lines:string[] = [];
  for (const [id, brs] of m) {
    const u = EN_UNIVERSAL.find(x=>x.id===id)!;
    const branch = brs.size===2 ? "" : `, branch: ${[...brs][0]}`;
    const talk = u.talk ? `, talk: ${q(u.talk)}` : "";
    lines.push(`  { id: ${q(u.id)}, word: ${q(u.word)}, role: "distinctive", pos: ${q(u.pos)}, rime: ${q(u.rime??"")}${branch}${talk},\n` +
               `    gloss: ${q(u.gloss)},\n` +
               `    syllables: [], onsetKey: ${q(u.onsetKey)}, partnerIds: [] },`);
  }
  out.push(`###${arr}###\n  /* ── [ADR-0054 · Phase 1] 정서·태도 낱말 ${lines.length} — 이 배경 책 산문에 실제로 나오는 것만 ── */\n${lines.join("\n")}`);
}
console.log(out.join("\n@@@\n"));
