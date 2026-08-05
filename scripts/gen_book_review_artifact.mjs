/**
 * gen_book_review_artifact.mjs — 책 검수·편집 아티팩트 생성 (D1-A 편집판).
 *
 *   node scripts/gen_book_review_artifact.mjs <theme> <출력.html> [--old-ref origin/main]
 *
 * ## 왜 이 도구인가 (편집장 확정 2026-08-05)
 * 엑셀 왕복은 편집장 실사용에서 탈락했다 — %HELPER_가% 같은 원시 토큰이 그대로 보였고,
 * 멀티라인 편집이 어려웠다. 이 아티팩트는:
 *   - 왼쪽 = 비교 기준(--old-ref 시점) 읽기 전용 · 오른쪽 = **그 자리에서 직접 편집**
 *   - 토큰은 예시로 채운 **보호 칩**(contenteditable=false) — 실수로 못 지운다.
 *     🟡 아이 선택 자리 / 밑줄 = 이름 자리. 지워지면 트레이가 ⚠️로 표시하고 AI가 확인한다.
 *   - 하단 트레이 = 고친 쪽만 모은 JSON. 복사해 채팅에 붙여넣으면 AI가 반영한다.
 *
 * ## 반영 절차 (AI 몫)
 * 붙여넣은 JSON을 후보 JSON에 외과 반영(리터럴 치환) → check_book_prose 게이트 →
 * 토큰·계약 위반은 편집장에게 보고 → gen_book_prose.ts 재생성 → PR.
 * 워크북(엑셀) 파이프라인은 백업 경로로 남아 있다(gen/apply_book_workbook).
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [theme, outPath] = process.argv.slice(2);
if (!theme || !outPath) {
  console.error("사용: node scripts/gen_book_review_artifact.mjs <theme> <출력.html> [--old-ref <ref>]");
  process.exit(1);
}
const refIdx = process.argv.indexOf("--old-ref");
const OLD_REF = refIdx > 0 ? process.argv[refIdx + 1] : "origin/main";
const BASE_REV = execSync(`git -C ${ROOT} rev-parse --short HEAD`, { encoding: "utf8" }).trim();

const ROLES = ["무대 도착","놀이","발견","곤경","결심·조력자","이동","걸림돌","본무대","위기","착지","절정","축하","회수","되짚기","작별"];
/** 토큰 → 화면 표기. slot=아이 선택 자리(예시 문구), name=이름 자리. */
const CHIP = {
  "%PLAY_ACT%": ["slot", "폴짝폴짝 뛰며 신나게 놀았어요"],
  "%APPROACH_ACT%": ["slot", "발끝을 세우고 살금살금 다가갔어요"],
  "%OBSTACLE_ACT%": ["slot", "폴짝 뛰어 빠져나왔어요"],
  "%MID_ACT%": ["slot", "차근차근 살펴봤어요"],
  "%CELEBRATE_ACT%": ["slot", "야호 하고 크게 외쳤어요"],
  "%SOL1_ACT%": ["slot", "함께 좋은 방법을 찾아냈어요!"],
  "%HELPER_가%": ["slot", "강아지가"],
  "%HELPER_와%": ["slot", "강아지와"],
  "{주인공:이가}": ["name", "별이가"], "{주인공:이는}": ["name", "별이는"],
  "{주인공:을를}": ["name", "별이를"], "{주인공:이야}": ["name", "별이야"],
  "{주인공:과와}": ["name", "별이와"], "{주인공}": ["name", "별이"],
  "{이름:호격}": ["name", "민준아"], "{이름}": ["name", "민준"],
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** 토큰을 보호 칩으로, 줄바꿈을 <br>로. */
const render = (raw) => {
  const parts = raw.split(/(%[A-Z0-9_가-힣]+%|\{[^}]+\})/g);
  return parts.map((p) => {
    const c = CHIP[p];
    if (c) return `<span class="chip ${c[0]}" contenteditable="false" data-tok="${esc(p)}" title="바뀌는 자리 — 이 칩은 지우지 마세요">${esc(c[1])}</span>`;
    return esc(p).replace(/\n/g, "<br>");
  }).join("");
};

const dir = `docs/content/book-prose-candidates`;
const keys = readdirSync(`${ROOT}/${dir}`)
  .filter((f) => f.startsWith(`${theme}-s`) && f.endsWith("-15p.json"))
  .map((f) => f.match(/-(s\d[AB])-15p\.json$/)[1])
  .sort();
if (keys.length === 0) { console.error(`후보 없음: ${theme}`); process.exit(1); }

const books = keys.map((key) => {
  const path = `${dir}/${theme}-${key}-15p.json`;
  const neu = JSON.parse(readFileSync(`${ROOT}/${path}`, "utf8"));
  let old;
  try { old = JSON.parse(execSync(`git -C ${ROOT} show ${OLD_REF}:${path}`, { encoding: "utf8" })); }
  catch { old = { pages: Array(15).fill("(비교 기준에 없음)"), background: neu.background }; }
  return { key, background: neu.background, oldP: old.pages, newP: neu.pages };
});

let tabs = "", sections = "";
books.forEach(({ key, background, oldP, newP }, bi) => {
  tabs += `<button class="tab${bi === 0 ? " on" : ""}" data-b="${bi}">${key}<small>${background}</small></button>`;
  let rows = "";
  for (let i = 0; i < 15; i++) {
    const changed = oldP[i] !== newP[i];
    rows += `<div class="prow${changed ? " chg" : ""}">
      <div class="pn">p${i + 1}<small>${ROLES[i]}</small>${changed ? "<em>변경</em>" : ""}
        <button class="reset" data-b="${bi}" data-p="${i}" title="내 편집 되돌리기" hidden>원래대로</button></div>
      <div class="ptxt old">${render(oldP[i])}</div>
      <div class="ptxt new edit" contenteditable="true" data-b="${bi}" data-p="${i}">${render(newP[i])}</div>
    </div>`;
  }
  sections += `<section class="book" data-b="${bi}" ${bi ? "hidden" : ""}>
    <div class="bhead"><b>${theme} ${key} · ${background}</b></div>
    <div class="cols"><span></span><span class="colh">비교 기준 (${OLD_REF})</span><span class="colh new">편집판 — 오른쪽을 직접 고치세요</span></div>
    ${rows}
  </section>`;
});

const html = `<title>${theme} 검수·편집판</title>
<style>
:root{--bg:#FBF9F5;--card:#fff;--ink:#292418;--sub:#6E6552;--line:#E7E0D2;--accent:#1E7A6F;
--accent-soft:#E3F0EE;--amber:#B26E00;--amber-soft:#FBF0DC;--chip:#F3EFE6;--old:#F6F2EA;--danger:#A83A2E;--danger-soft:#F9E8E5}
@media (prefers-color-scheme:dark){:root{--bg:#181510;--card:#221E17;--ink:#EDE7DA;--sub:#A99F8A;
--line:#3A342A;--accent:#5BC0B1;--accent-soft:#1E322F;--amber:#E5A93F;--amber-soft:#33290F;--chip:#2C2720;--old:#1D1A14;--danger:#E08074;--danger-soft:#3A1F1B}}
:root[data-theme=dark]{--bg:#181510;--card:#221E17;--ink:#EDE7DA;--sub:#A99F8A;--line:#3A342A;--accent:#5BC0B1;
--accent-soft:#1E322F;--amber:#E5A93F;--amber-soft:#33290F;--chip:#2C2720;--old:#1D1A14;--danger:#E08074;--danger-soft:#3A1F1B}
:root[data-theme=light]{--bg:#FBF9F5;--card:#fff;--ink:#292418;--sub:#6E6552;--line:#E7E0D2;--accent:#1E7A6F;
--accent-soft:#E3F0EE;--amber:#B26E00;--amber-soft:#FBF0DC;--chip:#F3EFE6;--old:#F6F2EA;--danger:#A83A2E;--danger-soft:#F9E8E5}
*{box-sizing:border-box}
body{background:var(--bg);color:var(--ink);margin:0;line-height:1.66;font-size:15px;
font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
.wrap{max-width:1000px;margin:0 auto;padding:28px 18px 90px}
h1{font-size:1.3rem;font-weight:800;margin:.2em 0}
.sub{color:var(--sub)} .legend{font-size:.82rem;color:var(--sub);margin:8px 0 14px}
.chip{border-radius:6px;padding:0 5px;white-space:nowrap;cursor:default}
.chip.slot{background:var(--amber-soft)}
.chip.name{border-bottom:2px dotted var(--sub)}
.tabs{display:flex;gap:6px;flex-wrap:wrap;position:sticky;top:0;background:var(--bg);padding:10px 0;z-index:5}
.tab{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;
padding:6px 12px;font:inherit;font-weight:700;cursor:pointer;display:flex;flex-direction:column;align-items:center}
.tab small{font-weight:400;font-size:.68rem;color:var(--sub)}
.tab.on{border-color:var(--accent);background:var(--accent-soft)}
.tab.dirty::after{content:"✎";color:var(--amber);margin-top:2px}
.bhead{margin:14px 0 6px;font-size:1.02rem}
.cols{display:grid;grid-template-columns:66px 1fr 1fr;gap:10px;font-size:.76rem;color:var(--sub);font-weight:700;margin:6px 0}
.cols .new{color:var(--accent)}
.prow{display:grid;grid-template-columns:66px 1fr 1fr;gap:10px;margin:8px 0}
.pn{font-weight:800;font-size:.85rem;padding-top:10px}
.pn small{display:block;font-weight:600;color:var(--sub);font-size:.68rem}
.pn em{display:inline-block;font-style:normal;background:var(--accent);color:#fff;font-size:.62rem;border-radius:6px;padding:1px 6px;margin-top:4px}
.reset{display:block;margin-top:4px;font-size:.62rem;border:1px solid var(--line);background:var(--card);
color:var(--sub);border-radius:6px;padding:1px 6px;cursor:pointer}
.ptxt{border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:.88rem;background:var(--card)}
.ptxt.old{background:var(--old);color:var(--sub)}
.prow.chg .ptxt.new{border-color:var(--accent)}
.ptxt.new:focus{outline:2px solid var(--accent);outline-offset:1px}
.ptxt.new.edited{border-color:var(--amber);background:var(--amber-soft)}
.ptxt.new.tokbroken{border-color:var(--danger);background:var(--danger-soft)}
.tray{background:var(--card);border:2px solid var(--accent);border-radius:14px;padding:16px 18px;margin-top:24px}
.tray textarea{width:100%;min-height:120px;border:1px solid var(--line);border-radius:10px;padding:12px;
font:inherit;font-size:.84rem;background:var(--bg);color:var(--ink);font-family:ui-monospace,Menlo,monospace}
.selbtn{margin-top:10px;background:var(--accent);color:#fff;border:0;border-radius:10px;padding:10px 18px;font:inherit;font-weight:800;cursor:pointer}
#warns{color:var(--danger);font-size:.85rem;font-weight:700;margin:8px 0 0}
@media(max-width:700px){.prow,.cols{grid-template-columns:46px 1fr 1fr}.ptxt{font-size:.8rem}}
</style>
<div class="wrap">
<h1>✏️ ${theme} 검수·편집판</h1>
<p class="sub">오른쪽 글을 <b>그 자리에서 바로 고치세요.</b> 다 고치면 맨 아래 트레이를 복사해 채팅에 붙여넣으면 AI가 반영합니다.</p>
<p class="legend">🟡 노란 칩 = 아이 선택에 따라 달라지는 자리 · 밑줄 칩 = 이름 자리(예시 별이·민준) — <b>칩은 지우지 마세요.</b>
칩이 지워지면 그 칸이 빨갛게 표시되고 AI가 확인 후 알려 드립니다. 문장·단어는 자유롭게 고치셔도 됩니다.</p>
<div class="tabs">${tabs}</div>
${sections}
<div class="tray">
<p style="margin-top:0;font-weight:700">회신 — <span id="cnt">수정 0건</span></p>
<div id="warns" hidden></div>
<textarea id="reply" readonly></textarea>
<button class="selbtn" onclick="const t=document.getElementById('reply');t.focus();t.select()">전체 선택</button>
<p class="legend" style="margin-bottom:0">수정이 없으면 그대로 "수정 0건"을 붙여넣어 주세요 — 승인으로 처리하고 다음 단계로 갑니다.</p>
</div>
</div>
<script>
const KEYS=${JSON.stringify(keys)};
const BASE=${JSON.stringify(books.map((b) => b.newP))};
const TOKS=s=>(s.match(/%[A-Z0-9_가-힣]+%|\\{[^}]+\\}/g)??[]).sort().join("|");
function ser(el){
  let out="";
  (function walk(n){
    for(const c of n.childNodes){
      if(c.nodeType===3) out+=c.textContent;
      else if(c.nodeName==="BR") out+="\\n";
      else if(c.classList&&c.classList.contains("chip")) out+=c.dataset.tok;
      else { if(out&&!out.endsWith("\\n")) out+="\\n"; walk(c); }
    }
  })(el);
  return out.replace(/\\u00A0/g," ").replace(/[ \\t]+\\n/g,"\\n").replace(/\\n{3,}/g,"\\n\\n").trim();
}
document.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.remove("on"));t.classList.add("on");
  document.querySelectorAll(".book").forEach(s=>s.hidden=s.dataset.b!==t.dataset.b);
}));
const RENDERED={};
document.querySelectorAll(".edit").forEach(el=>{RENDERED[el.dataset.b+"_"+el.dataset.p]=el.innerHTML});
document.querySelectorAll(".reset").forEach(btn=>btn.addEventListener("click",()=>{
  const el=document.querySelector('.edit[data-b="'+btn.dataset.b+'"][data-p="'+btn.dataset.p+'"]');
  el.innerHTML=RENDERED[btn.dataset.b+"_"+btn.dataset.p]; refresh();
}));
function refresh(){
  const edits={}; const warns=[]; let n=0;
  document.querySelectorAll(".edit").forEach(el=>{
    const b=+el.dataset.b,p=+el.dataset.p;
    const cur=ser(el), base=BASE[b][p].trim();
    const dirty=cur!==base;
    el.classList.toggle("edited",dirty);
    const broken=dirty&&TOKS(cur)!==TOKS(base);
    el.classList.toggle("tokbroken",broken);
    el.closest(".prow").querySelector(".reset").hidden=!dirty;
    if(dirty){n++;(edits[KEYS[b]]??={})[p+1]=cur;
      if(broken) warns.push(KEYS[b]+" p"+(p+1)+": 보호 칩이 지워지거나 바뀌었습니다");}
  });
  document.querySelectorAll(".tab").forEach((t,i)=>t.classList.toggle("dirty",!!edits[KEYS[i]]));
  document.getElementById("cnt").textContent="수정 "+n+"건";
  const w=document.getElementById("warns");
  w.hidden=!warns.length; w.textContent=warns.length?("⚠️ "+warns.join(" · ")+" — 그대로 복사해 주세요, AI가 확인합니다"):"";
  document.getElementById("reply").value=n
    ? "책 편집 v1 · ${theme} · base ${BASE_REV}\\n"+JSON.stringify(edits)
    : "책 편집 v1 · ${theme} · base ${BASE_REV} · 수정 0건 — 이대로 진행";
}
document.querySelectorAll(".edit").forEach(el=>el.addEventListener("input",refresh));
refresh();
</script>`;

writeFileSync(outPath, html);
console.log(`생성: ${outPath} (${theme} ${keys.length}권 · base ${BASE_REV} · 비교 ${OLD_REF})`);
