/**
 * gen_book_review_board.mjs — 48권 통독 **검수판**(편집장 결정 1-A · 2026-09-05).
 *
 *   node scripts/gen_book_review_board.mjs <theme> <출력.html> [--done key,key]
 *
 * ## 기존 편집판(gen_book_review_artifact.mjs)과 무엇이 다른가
 * 그림이 옆에 있다. 그것 하나가 판의 구조를 바꾼다:
 *   1. **칩에 이번 렌더의 실제 값**을 띄운다. 옛 판은 하드코딩 예시를 띄웠는데, 그림이 옆에 오면
 *      글과 그림이 서로 다른 이야기를 하게 된다 — 편집장의 「안 맞는다」가 진짜인지 판 탓인지 갈리지 않는다.
 *   2. **그림 지적칸**이 쪽마다 따로 있다. 글 수정과 그림 지적은 반영처가 다르다(후보 JSON vs 프롬프트 모듈).
 *      한 칸에 섞어 받으면 AI가 분류를 추측하게 되고, 그 추측이 48권 전체를 흔드는 전역 수정이 된다.
 *   3. **가로 보기** — 같은 쪽을 8권 나란히. 「모든 p6가 같은 구도」 같은 전역 결함은 세로로 읽으면
 *      절대 안 보인다(권을 기억해야 하니까).
 *
 * ## 한 판에 한 테마인 이유
 * 아티팩트는 16MB가 상한이고 그림은 페이지 안에 data URI로 들어간다(외부 이미지는 CSP가 막는다).
 * 600px 리뷰판 1장 ≈ 17KB → 한 테마 80장 ≈ 1.4MB. 48권을 한 판에 넣는 것도 물리적으로는 되지만
 * 480장을 한 화면에 물리면 편집장 브라우저가 먼저 죽는다.
 *
 * ## 회수 (AI 몫)
 * 하단 트레이 JSON을 붙여넣으면 `apply_book_review.ts`가 ①글 = 후보 JSON 외과 반영
 * ②그림 = 분류 후 원장 등재로 가른다. **그림 지적은 자동 적용하지 않는다** — 판별 규율 3-A를 탄다.
 */
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { buildReviewSpecs, STYLE_LABEL } from "./bookReviewSpecs.ts";
import { PAGE_10_ROLES } from "../supabase/functions/_shared/pageMap10.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REVIEW_DIR = process.env.BOOK_REVIEW_DIR ?? resolve(homedir(), "dev/wonder-words-ai-review-48");
const LABEL = { family: "가족", adventure: "모험", friendship: "우정", growth: "성장", magic: "마법", nature: "자연" };
/**
 * 쪽 역할 = 가로 보기의 섹션 제목이자 「이 쪽이 무슨 일을 하는 쪽인가」의 답.
 * 🔴 여기에 손으로 적지 않는다 — 정본은 `pageMap10.ts`다(초판이 베껴 적었다가 실제 표와 어긋났다).
 */
const ROLES = PAGE_10_ROLES;
const MAX_BYTES = 14 * 1024 * 1024;

const argv = process.argv.slice(2);
const [theme, outPath] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i > 0 ? argv[i + 1] : undefined; };
if (!theme || !outPath) {
  console.error("사용: node scripts/gen_book_review_board.mjs <theme> <출력.html> [--done key,key]");
  process.exit(1);
}
const DONE = new Set((flag("--done") ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const BASE_REV = execSync(`git -C ${ROOT} rev-parse --short HEAD`, { encoding: "utf8" }).trim();

const specs = buildReviewSpecs([theme]);
if (!specs.length) { console.error(`모르는 테마: ${theme}`); process.exit(1); }

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dataUri = (p) => `data:image/webp;base64,${readFileSync(p).toString("base64")}`;

/** 토큰 → 화면 표기. 이번 렌더 값이 있으면 그것을, 없으면(드롭) 일반 예시를 쓴다. */
const FALLBACK_CHIP = {
  "%PLAY_ACT%": "신나게 놀았어요", "%APPROACH_ACT%": "살금살금 다가갔어요",
  "%OBSTACLE_ACT%": "씩씩하게 지나갔어요", "%MID_ACT%": "차근차근 나아갔어요",
  "%CELEBRATE_ACT%": "폴짝폴짝 기뻐했어요", "%SOL1_ACT%": "좋은 방법을 찾아냈어요!",
  "%HELPER_가%": "조력자가", "%HELPER_와%": "조력자와", "%HELPER%": "조력자",
};
const isName = (t) => t.startsWith("{");

/** 한 쪽의 raw를 칩 섞인 HTML로. `fills`가 있으면 그 값을 칩에 띄운다. */
function renderPage(raw, lines) {
  const valueOf = new Map();
  for (const l of lines ?? []) for (const [tok, val] of l.fills ?? []) if (!valueOf.has(tok)) valueOf.set(tok, val);
  return raw.split(/(%[A-Z0-9_가-힣]+%|\{[^}]+\})/g).map((p) => {
    if (!p) return "";
    if (/^(%[A-Z0-9_가-힣]+%|\{[^}]+\})$/.test(p)) {
      const shown = (valueOf.get(p) ?? FALLBACK_CHIP[p] ?? p).split("\n")[0];
      return `<span class="chip ${isName(p) ? "name" : "slot"}" contenteditable="false" data-tok="${esc(p)}"
        title="바뀌는 자리 — 이번 판본의 값입니다. 이 칩은 지우지 마세요">${esc(shown)}</span>`;
    }
    return esc(p).replace(/\n/g, "<br>");
  }).join("");
}

const books = [];
for (const spec of specs) {
  const dir = `${REVIEW_DIR}/${spec.key}`;
  if (!existsSync(`${dir}/book.json`)) { console.error(`🔴 렌더 산출 없음: ${dir}/book.json — 먼저 render_book_review.ts를 돌린다`); process.exit(1); }
  const book = JSON.parse(readFileSync(`${dir}/book.json`, "utf8"));
  const pages = book.pages.map((p) => {
    const pad = String(p.page).padStart(2, "0");
    const img = `${dir}/review/p${pad}.webp`;
    return {
      ...p,
      img: existsSync(img) ? dataUri(img) : null,
      dropped: (p.lines ?? []).map((l, i) => (l.dropped ? i + 1 : 0)).filter(Boolean),
      prompt: existsSync(`${dir}/prompts/p${pad}.txt`) ? readFileSync(`${dir}/prompts/p${pad}.txt`, "utf8") : "",
    };
  });
  books.push({ spec, book, pages, done: DONE.has(spec.key) });
}
const missing = books.flatMap((b) => b.pages.filter((p) => !p.img).map((p) => `${b.spec.key} p${p.page}`));

// ── 세로(권) 보기 ──
let dots = "", sections = "";
books.forEach((b, bi) => {
  dots += `<button class="dot${bi === 0 ? " on" : ""}${b.done ? " done" : ""}" data-b="${bi}">${b.spec.key.split("-")[1]}${b.done ? "<em>✓</em>" : ""}<i class="v"></i></button>`;
  const rows = b.pages.map((p, i) => `
    <div class="prow">
      <div class="pn">p${p.page}<small>${ROLES[i] ?? ""}</small><b>${esc(p.shot ?? "")}</b></div>
      <div class="pimg">${p.img ? `<img id="v-${bi}-${p.page}" src="${p.img}" alt="${b.spec.key} p${p.page}" loading="lazy">` : `<div class="noimg">그림 없음</div>`}
        <button class="pp" data-b="${bi}" data-p="${p.page}">프롬프트</button></div>
      <div class="ptxt edit" contenteditable="true" data-b="${bi}" data-p="${i}">${renderPage(p.raw, p.lines)}</div>
      <div class="pside">
        ${p.dropped.length ? `<div class="gone">이번 판본에서 빠진 줄: ${p.dropped.join(", ")}번 — 다른 선택을 한 아이에게는 인쇄됩니다</div>` : ""}
        <textarea class="anote" data-b="${bi}" data-p="${p.page}" placeholder="이 그림에 대한 지적 (선택)"></textarea>
        <button class="reset" data-b="${bi}" data-p="${i}" hidden>글 되돌리기</button>
      </div>
      <pre class="prompt" id="pr-${bi}-${p.page}" hidden>${esc(p.prompt)}</pre>
    </div>`).join("");
  sections += `<section class="book" data-b="${bi}" ${bi === 0 ? "" : "hidden"}>
    <div class="bhead"><b>${esc(b.book.title)}</b>
      <span class="meta">${b.spec.key} · ${b.book.background} · ${STYLE_LABEL[b.spec.styleIdx]} · ${b.spec.world === "human" ? "사람" : "동물"} · 주인공 ${b.spec.hero.name}${b.book.helper ? ` · 조력자 ${b.book.helper.name}` : ""}</span>
      ${b.done ? `<span class="bdone">✓ 반영 완료</span>` : ""}</div>
    ${rows}
    <div class="verdict"><b>이 책의 판정</b>
      <div class="vrow">
        <button class="vopt" data-b="${bi}" data-v="통과" aria-pressed="false">✅ 통과<small>이대로 좋다</small></button>
        <button class="vopt" data-b="${bi}" data-v="수정" aria-pressed="false">🔧 수정 후 통과<small>고친 것만 반영</small></button>
        <button class="vopt" data-b="${bi}" data-v="재생성" aria-pressed="false">♻️ 재생성<small>방향이 틀렸다</small></button>
      </div>
      <textarea class="bnote" data-b="${bi}" placeholder="이 책 전체 메모 (선택)"></textarea>
    </div></section>`;
});

// ── 가로(쪽 역할) 보기 ──
// 🔴 여기서 data URI를 **다시 박지 않는다.** 초판이 그랬다가 판이 6.26MB가 됐다(같은 그림이 두 벌).
//    자리만 만들고, 가로로 전환할 때 세로 보기의 <img>를 런타임에 복제한다 — 파일 크기는 반이 되고
//    브라우저도 같은 디코드 결과를 재사용한다.
let across = "";
for (let i = 0; i < ROLES.length; i++) {
  const cells = books.map((b, bi) => {
    const p = b.pages[i];
    return `<figure><button class="jump" data-b="${bi}" data-p="${p?.page ?? i + 1}"
      ><span class="slot" data-from="v-${bi}-${p?.page ?? i + 1}"></span
      ></button><figcaption>${b.spec.key.split("-")[1]} · ${STYLE_LABEL[b.spec.styleIdx]}</figcaption></figure>`;
  }).join("");
  across += `<section class="rowsec"><h3>p${i + 1} <small>${ROLES[i]}</small></h3><div class="strip">${cells}</div></section>`;
}

const html = `<title>${LABEL[theme] ?? theme} 통독 검수판</title>
<style>
/* 그림을 판정하는 판이라 **배경을 고정한다** — 뷰어 테마에 따라 종이색이 흔들리면
   같은 삽화가 다르게 보인다. 그래서 다크 대응 대신 밝은 종이 한 벌로 못박는다. */
:root{color-scheme:light;--bg:#FBF9F5;--card:#fff;--ink:#292418;--sub:#6E6552;--line:#E7E0D2;
--accent:#1E7A6F;--accent-soft:#E3F0EE;--amber:#B26E00;--amber-soft:#FBF0DC;--chip:#F3EFE6;
--danger:#A83A2E;--danger-soft:#F9E8E5;
--sans:"Apple SD Gothic Neo","Pretendard","Noto Sans KR",system-ui,sans-serif}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--sans);font-size:15px;line-height:1.7}
header{position:sticky;top:0;z-index:9;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 16px}
.hrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
h1{font-size:17px;margin:0;font-weight:800}
.mode{display:flex;gap:4px;background:var(--chip);border-radius:9px;padding:3px}
.mode button{border:0;background:none;padding:5px 12px;border-radius:7px;font:inherit;font-weight:700;color:var(--sub);cursor:pointer}
.mode button[aria-pressed=true]{background:var(--card);color:var(--ink);box-shadow:0 1px 3px #0001}
.dots{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}
.dot{position:relative;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:5px 10px;font:inherit;font-size:13px;cursor:pointer}
.dot.on{border-color:var(--accent);background:var(--accent-soft);font-weight:800}
.dot.dirty::after{content:"";position:absolute;top:3px;right:3px;width:6px;height:6px;border-radius:50%;background:var(--amber)}
.dot em{font-style:normal;color:var(--accent);margin-left:3px}
.dot .v{font-style:normal;margin-left:3px}
main{padding:14px 16px 220px;max-width:1180px;margin:0 auto}
.bhead{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin:6px 0 12px}
.bhead b{font-size:19px}
.meta{color:var(--sub);font-size:13px}
.bdone{color:var(--accent);font-size:13px;font-weight:700}
.prow{display:grid;grid-template-columns:74px 260px 1fr 230px;gap:12px;padding:12px 0;border-top:1px solid var(--line);align-items:start}
.pn{font-weight:800;font-size:13px;color:var(--sub)}
.pn small{display:block;font-weight:600;font-size:11px;opacity:.75}
.pn b{display:block;font-weight:600;font-size:10px;color:var(--accent);text-transform:uppercase;letter-spacing:.04em}
.pimg img{width:100%;border-radius:10px;display:block;background:var(--chip)}
.noimg{aspect-ratio:1;display:grid;place-items:center;background:var(--chip);border-radius:10px;color:var(--sub);font-size:12px}
.pp{margin-top:5px;border:1px solid var(--line);background:var(--card);border-radius:6px;font:inherit;font-size:11px;padding:2px 7px;color:var(--sub);cursor:pointer}
.ptxt{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:11px 13px;min-height:120px;white-space:pre-wrap}
.ptxt:focus{outline:2px solid var(--accent);outline-offset:1px}
.ptxt.edited{border-color:var(--amber);background:var(--amber-soft)}
.ptxt.tokbroken{border-color:var(--danger);background:var(--danger-soft)}
.chip{background:var(--chip);border-radius:6px;padding:1px 6px;font-size:.92em;color:#4A5D3A;white-space:nowrap}
.chip.name{background:transparent;border-bottom:2px dotted #A9B48F;border-radius:0;padding:0 1px;color:inherit}
.pside{display:flex;flex-direction:column;gap:6px}
.gone{background:var(--amber-soft);border-radius:8px;padding:6px 9px;font-size:12px;color:var(--amber);line-height:1.5}
.anote,.bnote{width:100%;border:1px solid var(--line);border-radius:8px;padding:8px;font:inherit;font-size:13px;background:var(--card);resize:vertical}
.anote{min-height:66px}
.anote.filled{border-color:var(--accent);background:var(--accent-soft)}
.reset{border:1px solid var(--line);background:var(--card);border-radius:7px;font:inherit;font-size:12px;padding:3px 8px;cursor:pointer;color:var(--sub)}
.prompt{grid-column:1/-1;background:#2A2620;color:#E8E2D4;border-radius:9px;padding:11px;font-size:11px;white-space:pre-wrap;overflow-x:auto;max-height:280px}
.verdict{margin:18px 0 30px;padding:14px;background:var(--card);border:1px solid var(--line);border-radius:12px}
.vrow{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
.vopt{flex:1;min-width:150px;border:1px solid var(--line);background:var(--bg);border-radius:10px;padding:9px;font:inherit;font-weight:700;cursor:pointer;text-align:left}
.vopt small{display:block;font-weight:500;font-size:11px;color:var(--sub)}
.vopt[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}
.rowsec{margin:0 0 26px}
.rowsec h3{font-size:15px;margin:0 0 8px;border-bottom:1px solid var(--line);padding-bottom:5px}
.rowsec h3 small{font-weight:600;color:var(--sub);font-size:12px;margin-left:5px}
.strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:10px}
.strip figure{margin:0}
.strip .jump{padding:0;border:0;background:none;cursor:pointer;display:block;width:100%}
.strip img{width:100%;border-radius:9px;display:block}
.strip .noimg{aspect-ratio:1}
.strip figcaption{font-size:11px;color:var(--sub);margin-top:3px;text-align:center}
footer{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:2px solid var(--accent);padding:9px 16px;z-index:10}
footer .frow{display:flex;gap:9px;align-items:center;max-width:1180px;margin:0 auto;flex-wrap:wrap}
#reply{width:100%;height:64px;font-family:ui-monospace,Menlo,monospace;font-size:11px;border:1px solid var(--line);border-radius:8px;padding:7px;background:var(--bg)}
#sel{border:1px solid var(--accent);background:var(--accent-soft);color:var(--accent);border-radius:8px;font:inherit;font-weight:800;padding:7px 13px;cursor:pointer}
#cnt{font-weight:800;font-size:13px}
#warns{color:var(--danger);font-size:12px;font-weight:700}
.note{color:var(--sub);font-size:12px}
@media(max-width:900px){.prow{grid-template-columns:1fr;gap:8px}.pn{display:flex;gap:8px;align-items:baseline}.pn small,.pn b{display:inline}}
</style>
<header>
  <div class="hrow">
    <h1>${LABEL[theme] ?? theme} 통독 검수판</h1>
    <div class="mode">
      <button id="mv" aria-pressed="true">세로 — 권으로 읽기</button>
      <button id="mh" aria-pressed="false">가로 — 같은 쪽 나란히</button>
    </div>
    <span class="note">그림 옆 글은 <b>직접 고치면</b> 되고, 그림 지적은 오른쪽 칸에. 판정 <b id="judged">0</b>/${books.length}권</span>
  </div>
  <div class="dots" id="dots">${dots}</div>
</header>
<main>
  <div id="vertical">${sections}</div>
  <div id="horizontal" hidden>${across}</div>
</main>
<footer>
  <div class="frow"><span id="cnt">수정 0건</span><span id="warns"></span>
    <button id="sel">전체 선택 → ⌘C</button>
    <span class="note">복사해서 채팅에 붙여넣어 주세요</span></div>
  <div class="frow"><textarea id="reply" readonly></textarea></div>
</footer>
<script>
const IDS=${JSON.stringify(books.map((b) => b.spec.key))};
const BASE=${JSON.stringify(books.map((b) => b.pages.map((p) => p.raw)))};
const PAGENO=${JSON.stringify(books.map((b) => b.pages.map((p) => p.page)))};
const BASEREV=${JSON.stringify(BASE_REV)};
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
/* 보기 전환 */
const MV=document.getElementById("mv"),MH=document.getElementById("mh");
let filled=false;
function fillStrips(){
  if(filled) return; filled=true;
  document.querySelectorAll("#horizontal .slot").forEach(sl=>{
    const src=document.getElementById(sl.dataset.from);
    if(!src){sl.className="noimg";sl.textContent="—";return}
    const img=new Image(); img.src=src.src; img.loading="lazy"; img.alt="";
    sl.replaceWith(img);
  });
}
function mode(v){
  if(!v) fillStrips();                       // 가로를 처음 열 때만 채운다
  document.getElementById("vertical").hidden=!v;
  document.getElementById("horizontal").hidden=v;
  document.getElementById("dots").hidden=!v;
  MV.setAttribute("aria-pressed",String(v));MH.setAttribute("aria-pressed",String(!v));
}
MV.onclick=()=>mode(true); MH.onclick=()=>mode(false);
document.querySelectorAll(".jump").forEach(j=>j.addEventListener("click",()=>{
  mode(true); show(+j.dataset.b);
  const el=document.querySelector('.edit[data-b="'+j.dataset.b+'"]');
  setTimeout(()=>{const r=document.querySelectorAll('.book[data-b="'+j.dataset.b+'"] .prow')[PAGENO[+j.dataset.b].indexOf(+j.dataset.p)];
    if(r) r.scrollIntoView({block:"center"});},30);
}));
/* 프롬프트 원문 토글 — 판별 규율 3-A 1단(원문 대조)이 0원인 이유 */
document.querySelectorAll(".pp").forEach(b=>b.addEventListener("click",()=>{
  const pre=document.getElementById("pr-"+b.dataset.b+"-"+b.dataset.p); pre.hidden=!pre.hidden;
}));
/* 권 이동 */
const dotEls=[...document.querySelectorAll(".dot")];
function show(bi){
  document.querySelectorAll(".book").forEach(s=>s.hidden=+s.dataset.b!==bi);
  dotEls.forEach(d=>d.classList.toggle("on",+d.dataset.b===bi));
  window.scrollTo({top:0,behavior:"instant"});
}
dotEls.forEach(d=>d.addEventListener("click",()=>show(+d.dataset.b)));
/* 편집 되돌리기 */
const RENDERED={};
document.querySelectorAll(".edit").forEach(el=>{RENDERED[el.dataset.b+"_"+el.dataset.p]=el.innerHTML});
document.querySelectorAll(".reset").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelector('.edit[data-b="'+btn.dataset.b+'"][data-p="'+btn.dataset.p+'"]').innerHTML
    =RENDERED[btn.dataset.b+"_"+btn.dataset.p];
  refresh();
}));
/* 판정·메모·그림지적 */
const VERDICT={},NOTE={},ART={},VMARK={"통과":"✅","수정":"🔧","재생성":"♻️"};
document.querySelectorAll(".vopt").forEach(b=>b.addEventListener("click",()=>{
  const bi=b.dataset.b;
  if(VERDICT[bi]===b.dataset.v) delete VERDICT[bi]; else VERDICT[bi]=b.dataset.v;
  refresh();
}));
document.querySelectorAll(".bnote").forEach(t=>t.addEventListener("input",()=>{
  const v=t.value.trim(); if(v) NOTE[t.dataset.b]=v; else delete NOTE[t.dataset.b]; refresh();
}));
document.querySelectorAll(".anote").forEach(t=>t.addEventListener("input",()=>{
  const k=t.dataset.b+"_"+t.dataset.p, v=t.value.trim();
  if(v) ART[k]=v; else delete ART[k];
  t.classList.toggle("filled",!!v); refresh();
}));
/* 저장 — 80쪽을 한 번에 보는 일이라 새로고침 한 번에 날아가면 안 된다.
   키에 base 리비전이 들어가 본문이 바뀌면 옛 저장분이 자동 무효. */
const LSKEY="book-board-"+${JSON.stringify(theme)}+"-"+BASEREV;
function save(){try{
  const h={};document.querySelectorAll(".edit.edited").forEach(el=>{h[el.dataset.b+"_"+el.dataset.p]=el.innerHTML});
  localStorage.setItem(LSKEY,JSON.stringify({v:VERDICT,n:NOTE,a:ART,h}));
}catch(e){}}
function restore(){
  let d=null;try{d=JSON.parse(localStorage.getItem(LSKEY)||"null")}catch(e){}
  if(!d)return;
  Object.assign(VERDICT,d.v||{});Object.assign(NOTE,d.n||{});Object.assign(ART,d.a||{});
  for(const k in (d.h||{})){const a=k.split("_");
    const el=document.querySelector('.edit[data-b="'+a[0]+'"][data-p="'+a[1]+'"]');if(el)el.innerHTML=d.h[k];}
  document.querySelectorAll(".bnote").forEach(t=>{if(NOTE[t.dataset.b])t.value=NOTE[t.dataset.b]});
  document.querySelectorAll(".anote").forEach(t=>{const v=ART[t.dataset.b+"_"+t.dataset.p];
    if(v){t.value=v;t.classList.add("filled")}});
}
function refresh(){
  const pages={},arts={},warns=[];let n=0;
  document.querySelectorAll(".edit").forEach(el=>{
    const b=el.dataset.b,p=+el.dataset.p;
    const cur=ser(el),base=BASE[+b][p].trim();
    const dirty=cur!==base;
    el.classList.toggle("edited",dirty);
    const broken=dirty&&TOKS(cur)!==TOKS(base);
    el.classList.toggle("tokbroken",broken);
    el.closest(".prow").querySelector(".reset").hidden=!dirty;
    if(dirty){n++;(pages[b]??={})[PAGENO[+b][p]]=cur;
      if(broken)warns.push(IDS[+b]+" p"+PAGENO[+b][p]+": 보호 칩이 지워졌습니다");}
  });
  for(const k in ART){const a=k.split("_");(arts[a[0]]??={})[a[1]]=ART[k]}
  document.querySelectorAll(".vopt").forEach(b=>
    b.setAttribute("aria-pressed",String(VERDICT[b.dataset.b]===b.dataset.v)));
  dotEls.forEach(d=>{const bi=d.dataset.b;
    d.classList.toggle("dirty",!!pages[bi]||!!arts[bi]);
    d.querySelector(".v").textContent=VERDICT[bi]?VMARK[VERDICT[bi]]:"";});
  const out={};
  for(let i=0;i<IDS.length;i++){const bi=String(i);
    if(!VERDICT[bi]&&!NOTE[bi]&&!pages[bi]&&!arts[bi])continue;
    const o={};
    if(VERDICT[bi])o["판정"]=VERDICT[bi];
    if(NOTE[bi])o["메모"]=NOTE[bi];
    if(pages[bi])o["글"]=pages[bi];
    if(arts[bi])o["그림"]=arts[bi];
    out[IDS[i]]=o;}
  const judged=Object.keys(VERDICT).length;
  const artN=Object.keys(ART).length;
  document.getElementById("judged").textContent=judged;
  document.getElementById("cnt").textContent="글 수정 "+n+"건 · 그림 지적 "+artN+"건 · 판정 "+judged+"권";
  const w=document.getElementById("warns");
  w.hidden=!warns.length;w.textContent=warns.length?("⚠️ "+warns.join(" · ")+" — 그대로 복사해 주세요, AI가 확인합니다"):"";
  document.getElementById("reply").value=Object.keys(out).length
    ?"통독 회신 v1 · "+${JSON.stringify(theme)}+" · base "+BASEREV+"\\n"+JSON.stringify(out)
    :"통독 회신 v1 · "+${JSON.stringify(theme)}+" · base "+BASEREV+" · 지적 0건 — 이대로 진행";
  save();
}
document.querySelectorAll(".edit").forEach(el=>el.addEventListener("input",refresh));
document.getElementById("sel").addEventListener("click",()=>{
  const t=document.getElementById("reply");t.focus();t.select();
});
restore();refresh();
</script>`;

writeFileSync(outPath, html);
const bytes = statSync(outPath).size;
console.log(`생성: ${outPath}`);
console.log(`  ${LABEL[theme] ?? theme} ${books.length}권 · ${books.reduce((a, b) => a + b.pages.length, 0)}쪽 · base ${BASE_REV}`);
console.log(`  크기 ${(bytes / 1024 / 1024).toFixed(2)}MB (상한 ${MAX_BYTES / 1024 / 1024}MB)`);
if (missing.length) console.warn(`  ⚠️ 그림 없는 쪽 ${missing.length}건: ${missing.slice(0, 8).join(", ")}`);
if (bytes > MAX_BYTES) { console.error(`  🔴 상한 초과 — 아티팩트로 못 낸다. 리뷰판 해상도를 낮추거나 권을 나눈다.`); process.exit(1); }
