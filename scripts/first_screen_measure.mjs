import pw from '/home/user/wonder-words-ai/node_modules/playwright/index.js';
const { chromium } = pw;
const b = await chromium.launch({ executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args:['--no-sandbox'] });
const out = [];
for (const [n,w,h] of [['모바일 390×844',390,844],['작은폰 360×780',360,780],['데스크탑 1440×900',1440,900]]) {
  const ctx = await b.newContext({ viewport:{width:w,height:h}, locale:'ko-KR' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle'}); await p.waitForTimeout(1000);
  const r = await p.evaluate((vh) => {
    /* 🔴 숨은 것을 「보인다」고 세지 않는다 — 퀘스트 오버레이가 aria-hidden 으로 떠 있다. */
    const shown = (e) => {
      for (let x = e; x && x !== document.body; x = x.parentElement) {
        const cs = getComputedStyle(x);
        if (cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0') return false;
        if (x.getAttribute('aria-hidden')==='true') return false;
      }
      return true;
    };
    const vis = (sel) => [...document.querySelectorAll(sel)].filter(e => shown(e) && e.getBoundingClientRect().height>0);
    const pick = (sel) => { const e=vis(sel)[0]; if(!e) return null;
      const b=e.getBoundingClientRect(); return { top:Math.round(b.top+scrollY), h:Math.round(b.height), fold:(b.top+scrollY)<vh }; };
    const texts = [...document.querySelectorAll('h1,h2,p,b,em,small,li')]
      .filter(e => { if(!shown(e)) return false; const b=e.getBoundingClientRect();
        return b.top < vh && b.bottom > 0 && b.height > 0 && !e.querySelector('h1,h2,p,b,em,small,li'); })
      .map(e => e.textContent.trim().replace(/\s+/g,' ')).filter(Boolean);
    return {
      doc: Math.round(document.body.scrollHeight), vh,
      hero: pick('.qh-hero'), img: pick('.qh-hero-img'), badge: pick('.qh-face-note'),
      h1: pick('.qh-h1'), body: pick('.qh-body'), meta: pick('.qh-l10-meta'),
      cta: pick('.qh-cta'), ways: pick('[data-seen="ways"]'), how: pick('[data-seen="how"]'),
      texts: [...new Set(texts)],
    };
  }, h);
  const L = [`### ${n}`, ``,
    `- 문서 **${r.doc}px** = 첫 화면 **${(r.doc/r.vh).toFixed(1)}개 분량** · 히어로 **${r.hero?.h}px**`, ``,
    `| 요소 | top | 높이 | 첫 화면 |`, `|---|---:|---:|:--:|`];
  for (const [k,label] of [['img','큰 그림'],['badge','얼굴 배지'],['h1','제목'],['body','본문'],['meta','「1분·15분」 한 줄'],['cta','버튼'],['ways','두 가지 방법'],['how','아이가 고르는 장면']]) {
    const v = r[k]; L.push(v ? `| ${label} | ${v.top}px | ${v.h}px | ${v.fold?'✅':'❌'} |` : `| ${label} | — | — | (없음) |`);
  }
  L.push('', `**스크롤 없이 읽히는 글 ${r.texts.length}줄**:`, '');
  r.texts.forEach(t=>L.push(`- ${t}`));
  out.push(L.join('\n'));
  console.log(`[${n}] 읽히는 글 ${r.texts.length}줄 · how 첫화면 ${r.how?.fold}`);
  await ctx.close();
}
await b.close();
import fs from 'fs'; fs.writeFileSync('fold-ledger.md', out.join('\n\n'));
console.log('→ fold-ledger.md');
