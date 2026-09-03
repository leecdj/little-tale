/**
 * tts_cache_sim.mjs — 낭독 조각 캐시의 경제성을 시뮬레이션한다 (감사 AIC-P1-002).
 *
 *   node --experimental-strip-types scripts/tts_cache_sim.mjs
 *
 * 왜 있나: 「권당 106→28원」은 오해를 부른다. 28원은 그 조각이 **이미 캐시에 있을 때**의
 * 값이고, 캐시를 채우는 건 앞선 사용자들이다. 그래서 절감은 «권당 얼마»가 아니라
 * «몇 권째냐»의 함수다 — 이 스크립트가 그 곡선을 조각별 캐시 히트로 실제로 센다.
 *
 * A안 = 이름 든 줄에서만 자른다(이음매 1.97/쪽). 조각 정체 = 책좌표 + 그 조각이 쓴 카드 선택.
 * 이름 든 조각은 아이마다 텍스트가 달라 **영원히 캐시가 안 된다** — 절감 상한 72%의 이유.
 *
 * ⚠️ 조합은 무작위 균등으로 가정한다. 실제 분포는 미계측이고, 겹칠수록(=같은 책이 많을수록)
 *    절감이 커진다(같은 책 100권 = −70%, 서로 다른 100권 = −36%).
 * 결과 해석 = docs/audits/2026-09-03-ai-cost.md §AIC-P1-002.
 */
const P='/Users/jueunlee/dev/wonder-words-ai/supabase/functions/_shared/prompts/';
const prose=await import(P+'companionBookProse.ts'); const pal=await import(P+'companionPalette.ts');
const THEMES=['adventure','magic','friendship','family','growth','nature'];
const RATE=0.095;

// 슬롯 → 그 테마의 카드 후보 개수 (companionBook.ts:548-604 근거)
function pools(p){
  const solAvg = p.challengeSets.map(c=>c.solutions.length);
  return {
    '%PLAY_ACT%': p.playActions.length,
    '%APPROACH_ACT%': 2,
    '%OBSTACLE_ACT%': 2,
    '%MID_ACT%': 2,
    '%CELEBRATE_ACT%': p.celebrateActions.length,
    '%HELPER_가%': p.helpers.length,
    '%HELPER_와%': p.helpers.length,
    '%SOL1_ACT%': Math.round(solAvg.reduce((a,b)=>a+b,0)/solAvg.length),
  };
}
// 한 권의 조각들을 만든다(A안 = 이름 든 줄에서만 자른다)
function bookChunks(theme,seed,branch,pick,POOL){
  const p=pal.paletteV2For(theme); const bgs=p.backgrounds;
  const body=prose.bookBodyProseFor(theme,seed,branch); if(!body) return null;
  const all=[prose.introProseFor(theme,bgs[seed],branch),prose.playProseFor(theme,bgs[seed],branch),...body];
  const out=[];
  all.forEach((txt,pi)=>{ if(txt==null) return;
    const ls=txt.split('\n').map(x=>x.trim()).filter(Boolean);
    const runs=[]; let prev=null;
    for(const l of ls){ const n=/\{주인공/.test(l);
      if(runs.length&&prev===n) runs[runs.length-1].lines.push(l); else runs.push({named:n,lines:[l]});
      prev=n; }
    runs.forEach((r,ci)=>{ const b=r.lines.join('\n');
      const slots=[...new Set(b.match(/%[A-Z0-9_가-힣]+%/g)||[])];
      // 조각 정체 = 책좌표 + 그 조각이 쓴 카드 선택
      const key=[theme,seed,branch,pi,ci,...slots.map(s=>s+':'+pick[s])].join('|');
      out.push({named:r.named,key,len:b.length});
    });
  });
  return out;
}
function randomBook(rnd){
  const theme=THEMES[Math.floor(rnd()*6)], seed=Math.floor(rnd()*4), branch=Math.floor(rnd()*2);
  const p=pal.paletteV2For(theme); const POOL=pools(p);
  const pick={}; for(const k in POOL) pick[k]=Math.floor(rnd()*POOL[k]);
  // HELPER_가 / HELPER_와 는 같은 조력자다
  pick['%HELPER_와%']=pick['%HELPER_가%'];
  return bookChunks(theme,seed,branch,pick,POOL);
}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

function sim(N,trials,seeded){
  let tot=0;
  for(let t=0;t<trials;t++){
    const rnd=mulberry(t*7919+N);
    const seen=new Set(); let cost=0;
    for(let i=0;i<N;i++){
      const cs=randomBook(rnd); if(!cs) {i--; continue;}
      for(const c of cs){
        if(c.named){ cost+=c.len*RATE; continue; }        // 이름 조각 = 늘 새로 굽는다
        if(seeded) continue;                               // 미리 구워 뒀다
        if(seen.has(c.key)) continue;                      // 전역 캐시 히트
        seen.add(c.key); cost+=c.len*RATE;                 // 첫 사람이 낸다
      }
    }
    tot+=cost;
  }
  return tot/trials;
}
function today(N,trials){
  let tot=0;
  for(let t=0;t<trials;t++){ const rnd=mulberry(t*7919+N); let cost=0;
    for(let i=0;i<N;i++){ const cs=randomBook(rnd); if(!cs){i--;continue;}
      for(const c of cs) cost+=c.len*RATE; }               // storyId 스코프 = 전량 매번
    tot+=cost; }
  return tot/trials;
}
const won=x=>Math.round(x).toLocaleString()+'원';
console.log('■ 서로 다른 책 N권 (페르소나 1종, 조합 무작위) — 낭독 비용 총액\n');
console.log('N권'.padStart(7), '오늘'.padStart(12), 'A안(씨딩없이)'.padStart(16), '절감'.padStart(12), '절감율'.padStart(7), '권당실질'.padStart(9));
for(const [N,tr] of [[1,60],[10,40],[100,20],[1000,6],[10000,2]]){
  const a=today(N,tr), b=sim(N,tr,false);
  console.log(String(N).padStart(7), won(a).padStart(12), won(b).padStart(16), won(a-b).padStart(12),
    ((100*(a-b)/a).toFixed(1)+'%').padStart(7), won(b/N).padStart(9));
}
console.log('\n■ 같은 책 100권 (테마·시드·분기·카드·페르소나 동일, 주인공 이름만 다름)');
{ const POOL=pools(pal.paletteV2For('adventure'));
  const pick={'%PLAY_ACT%':0,'%APPROACH_ACT%':0,'%OBSTACLE_ACT%':0,'%MID_ACT%':0,'%CELEBRATE_ACT%':0,'%HELPER_가%':0,'%HELPER_와%':0,'%SOL1_ACT%':0};
  const cs=bookChunks('adventure',0,0,pick,POOL);
  const named=cs.filter(c=>c.named).reduce((a,c)=>a+c.len,0)*RATE;
  const free=cs.filter(c=>!c.named).reduce((a,c)=>a+c.len,0)*RATE;
  console.log('  한 권 = 이름 조각',won(named),'+ 이름없는 조각',won(free),'=',won(named+free));
  console.log('  오늘        :',won(100*(named+free)));
  console.log('  A안(씨딩없이):',won(free+100*named),'  ← 이름없는 조각은 첫 사람만 낸다');
  console.log('  절감        :',won(100*(named+free)-(free+100*named)),
    '('+(100*(100*(named+free)-(free+100*named))/(100*(named+free))).toFixed(1)+'%)');
}
