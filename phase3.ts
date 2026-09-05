/** Phase 3 지시서 — 죽은 표제어 제거 / 한 분기만 산 것에 분기 꼬리표. */
import { appendixThemes, appendixBackgroundsFor } from "./src/lib/appendix/wordDictionary.ts";
import { EN_DISTINCTIVE } from "./src/lib/appendix/wordDictionaryEn.ts";
import { inBook } from "./scripts/check_en_appendix.ts";
import { enLiveProse } from "./src/lib/appendix/enProse.ts";

const drop: string[] = [];
const tag: [string, 0|1][] = [];
let risk = 0;
for (const t of appendixThemes()) {
  const bgs = appendixBackgroundsFor(t);
  bgs.forEach((bg, seed) => {
    const pool = EN_DISTINCTIVE[`${t}/${bg}`]; if (!pool) return;
    const pr: Record<number,string|null> = { 0: enLiveProse(t,bg,seed,0), 1: enLiveProse(t,bg,seed,1) };
    for (const w of pool) {
      const live = ([0,1] as const).filter(b => (w.branch===undefined||w.branch===b) && pr[b] && inBook(pr[b]!, w.word));
      if (live.length === 0) drop.push(w.id);
      else if (live.length === 1 && w.branch === undefined) tag.push([w.id, live[0]]);
    }
    // 제거 후 분기별 잔량 확인 (5 미만이면 한국어 강등)
    for (const b of [0,1] as const) {
      const left = pool.filter(w => !drop.includes(w.id) && (w.branch===undefined||w.branch===b)
        && !tag.some(([id,tb])=>id===w.id&&tb!==b) && pr[b] && inBook(pr[b]!, w.word)).length;
      if (left < 5) { console.log(`  ⚠️ ${t}/s${seed}${b?"B":"A"} 제거 후 ${left}개 — 다섯 미만!`); risk++; }
    }
  });
}
console.log(`제거 ${drop.length} · 분기 꼬리표 ${tag.length} · 위험 경로 ${risk}`);
console.log(JSON.stringify({drop, tag}));
