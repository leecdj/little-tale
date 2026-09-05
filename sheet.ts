import { EN_DISTINCTIVE } from "./src/lib/appendix/wordDictionaryEn.ts";
import { selectAppendixWords } from "./src/lib/appendix/selectAppendixWords.ts";
import { RIME_BANK, isPlayableRime } from "./src/lib/appendix/rimeBank.ts";
import { inBook, enPaths } from "./scripts/check_en_appendix.ts";
const RIMES=Object.keys(RIME_BANK).filter(r=>RIME_BANK[r].length>=4);
for (const p of enPaths()) {
  const set = selectAppendixWords({theme:p.theme,background:p.bg,branch:0,language:"en",prose:p.prose});
  if (!set || set.all.some(w=>isPlayableRime(w.rime))) continue;
  const pool = EN_DISTINCTIVE[`${p.theme}/${p.bg}`] ?? [];
  // 그 배경 풀에서 «살아 있고 + 운 가족이 있는» 낱말이 있나 → 있으면 데이터가 아니라 보정 문제
  const aliveRime = pool.filter(w=>inBook(p.prose,w.word)&&isPlayableRime(w.rime));
  // 없으면: 죽은 id 중 하나를 «산문에 있고 운이 있는» 낱말로 다시 매겨야 한다
  const dead = pool.filter(w=>!inBook(p.prose,w.word));
  const words=[...new Set((p.prose.toLowerCase().match(/[a-z]+/g)??[]).filter(w=>w.length>=3))];
  const cands=words.map(w=>{const r=RIMES.find(r=>w.endsWith(r));return r&&!/(ed|ing|ly)$/.test(w)?`${w}(-${r})`:null;}).filter(Boolean);
  console.log(`\n■ ${p.tag} (${p.bg})`);
  console.log(`   지금 다섯: ${set.all.map(w=>w.word).join(" · ")}`);
  console.log(`   풀에 살아있는 운낱말: ${aliveRime.map(w=>w.word).join(" · ")||"(없음 → 재매핑 필요)"}`);
  console.log(`   재매핑 후보 id ${dead.length}: ${dead.slice(0,6).map(w=>`${w.id.split("-").slice(-1)[0]}(${w.word})`).join(" · ")}`);
  console.log(`   산문의 운 후보: ${cands.slice(0,10).join(" · ")}`);
}
