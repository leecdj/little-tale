import { existsSync } from "node:fs";
import { EN_DISTINCTIVE, EN_UNIVERSAL, enDistinctiveWordsFor } from "./src/lib/appendix/wordDictionaryEn.ts";
import { isPlayableRime } from "./src/lib/appendix/rimeBank.ts";
import { inBook, enPaths } from "./scripts/check_en_appendix.ts";

const paths = enPaths();
const noArt = new Set([...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL]
  .filter(w => !existsSync(`public/assets/appendix/${w.id}.webp`)).map(w => w.id));

// ① 범용어가 어느 (배경,분기)에서 살아 있나 → 삽입 대상
const ins = new Map<string,string[]>();   // "theme/bg" → ["id(word) b0b1", ...]
for (const u of EN_UNIVERSAL) {
  if (noArt.has(u.id)) continue;
  for (const p of paths) {
    if (!inBook(p.prose, u.word)) continue;
    const k = `${p.theme}/${p.bg}`;
    const cur = ins.get(k) ?? [];
    const tag = `${u.id}(${u.word})`;
    if (!cur.includes(tag)) cur.push(tag);
    ins.set(k, cur);
  }
}
console.log(`■ 삽입 대상 — 범용어가 살아 있는 배경 ${ins.size}개`);
let insCount = 0;
for (const [k, v] of ins) { insCount += v.length; }
console.log(`   총 편입 ${insCount}건\n`);

// ② 삽입 + 무그림 제거 후 각 경로의 상태
let ok=0, shortW=0, noRime=0;
const work: string[] = [];
for (const p of paths) {
  const base = [...enDistinctiveWordsFor(p.theme,p.bg,0), ...enDistinctiveWordsFor(p.theme,p.bg,1)];
  const added = EN_UNIVERSAL.filter(u => !noArt.has(u.id) && inBook(p.prose, u.word));
  const pool = [...new Map([...base, ...added].map(w=>[w.id,w])).values()].filter(w => !noArt.has(w.id));
  const alive = pool.filter(w => inBook(p.prose, w.word));
  const rime = alive.filter(w => isPlayableRime(w.rime)).length;
  const need = Math.max(0, 5 - alive.length);
  const dead = pool.filter(w => !inBook(p.prose, w.word));
  if (!need && rime) { ok++; continue; }
  if (need) shortW++;
  if (!rime) noRime++;
  work.push(`${p.tag.padEnd(15)} 살아있음 ${String(alive.length).padStart(2)}/5 · 운 ${rime}${need?` · ${need}개 부족`:""}${!rime?" · 운없음":""} · 재매핑 여유 ${dead.length}`);
}
console.log(`■ Phase 1(삽입+무그림 제거) 후 — 그대로 성립 ${ok}/48 · 손봐야 할 ${work.length}`);
console.log(`   낱말 부족 ${shortW} · 운 없음 ${noRime}\n`);
work.sort((a,b)=>{const f=(s:string)=>+(s.match(/여유 (\d+)/)?.[1]??99); return f(a)-f(b);});
work.forEach(w=>console.log("   "+w));
