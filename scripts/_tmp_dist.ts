import { allPaths } from "./render_chat_paths.ts";
const THEMES=["adventure","magic","family","friendship","growth","nature"];
const lens: number[] = []; const over: Record<number,string[]> = {40:[],45:[],50:[],55:[]};
const seen=new Set<string>();
for(const p of allPaths(THEMES)) for(const t of p.turns) for(const b of [...t.say,t.question]){
  if(!b||seen.has(b)) continue; seen.add(b);
  const n=b.replace(/\s/g,"").length; lens.push(n);
  for(const th of [40,45,50,55]) if(n>th) over[th].push(`${n}자 ${b.slice(0,46)}`);
}
lens.sort((a,b)=>a-b);
const pct=(p:number)=>lens[Math.floor(lens.length*p/100)];
console.log(`문장 ${lens.length}개 · 중앙값 ${pct(50)}자 · 90분위 ${pct(90)}자 · 95분위 ${pct(95)}자 · 최대 ${lens[lens.length-1]}자`);
console.log(`\n[현재 main 기준] 상한별 초과 건수`);
for(const th of [40,45,50,55]) console.log(`  ${th}자 초과: ${over[th].length}건`);
console.log(`\n50자 초과 문장 전체:`); over[50].forEach(s=>console.log("  "+s));
