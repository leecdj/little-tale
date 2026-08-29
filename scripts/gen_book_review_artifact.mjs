/**
 * gen_book_review_artifact.mjs — 책 검수·편집 아티팩트 생성 (D1-A 편집판).
 *
 *   node scripts/gen_book_review_artifact.mjs <theme|theme,theme|all> <출력.html>
 *        [--old-ref <ref>] [--done <theme/key,…>]
 *
 * ## 왜 이 도구인가 (편집장 확정 2026-08-05)
 * 엑셀 왕복은 편집장 실사용에서 탈락했다 — %HELPER_가% 같은 원시 토큰이 그대로 보였고,
 * 멀티라인 편집이 어려웠다. 이 아티팩트는:
 *   - **그 자리에서 직접 편집**(contenteditable) · 토큰은 예시로 채운 **보호 칩**
 *     (contenteditable=false) — 실수로 못 지운다. 🟡 아이 선택 자리 / 밑줄 = 이름 자리.
 *     지워지면 트레이가 ⚠️로 표시하고 AI가 확인한다.
 *   - 하단 트레이 = 고친 쪽만 모은 JSON. 복사해 채팅에 붙여넣으면 AI가 반영한다.
 *
 * ## 2026-08-24 확장 — 한 판에서 남은 권을 끝까지 (편집장 지적)
 * 전에는 **한 테마씩만** 뽑혔고 «어느 권을 이미 봤는지»를 판이 몰랐다. 그래서 편집장이
 * 링크를 여러 개 갖게 되고, 이미 끝낸 권이 매번 다시 목록에 떴다. 셋을 바꿨다:
 *   1. `<theme>` 자리에 **여러 테마**(`a,b,c`)나 `all`을 받는다 → 판 하나.
 *   2. `--done theme/key,…` = **이미 반영된 권**. ✅로 칠하고 기본 화면에서 접는다
 *      («다 한 건 두고 해야 할 것만»). 목록은 검수 라운드 커밋이 진실이므로 인자로 받는다 —
 *      스크립트에 박으면 그 순간부터 낡는다.
 *   3. `--old-ref`를 **안 주면 비교 칸 없이 한 칸으로 넓게** 편집한다. 아직 안 본 권은
 *      대조할 «전»이 없어서 좌우 두 칸이 폭만 절반으로 줄였다. 주면 종전대로 좌/우.
 *   4. **권 판정 3버튼**(통과 / 수정 후 통과 / 재생성) + 권별 메모 — 구판에 있던 것을 되살렸다.
 *      «고칠 곳은 없지만 봤다»를 기록할 자리가 없으면 그 권이 영원히 «안 본 권»으로 남는다.
 *      판정·메모·편집은 `base` 리비전으로 키를 만든 localStorage에 저장한다 — 23권을 한 번에
 *      보는 일이라 새로고침 한 번에 날아가면 안 된다. 본문이 바뀌면(rev 변경) 저장분은 자동 폐기.
 *
 * ## 반영 절차 (AI 몫)
 * 붙여넣은 JSON을 후보 JSON에 외과 반영(리터럴 치환) → check_book_prose 게이트 →
 * 토큰·계약 위반은 편집장에게 보고 → gen_book_prose.ts 재생성 → PR.
 * 워크북(엑셀) 파이프라인은 백업 경로로 남아 있다(gen/apply_book_workbook).
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { BOOK_PAGE_COUNT, listProseFiles, proseFileName, proseFileReFor, proseKeyOf } from "./bookProseFiles.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ALL_THEMES = ["family", "adventure", "friendship", "growth", "magic", "nature"];
const LABEL = { family: "가족", adventure: "모험", friendship: "우정", growth: "성장", magic: "마법", nature: "자연" };

const argv = process.argv.slice(2);
const [themeArg, outPath] = argv;
const flag = (name) => { const i = argv.indexOf(name); return i > 0 ? argv[i + 1] : undefined; };
if (!themeArg || !outPath) {
  console.error("사용: node scripts/gen_book_review_artifact.mjs <theme|theme,theme|all> <출력.html> [--old-ref <ref>] [--done theme/key,…]");
  process.exit(1);
}
const OLD_REF = flag("--old-ref");                       // 없으면 한 칸(넓게)
const DONE = new Set((flag("--done") ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const THEMES = (themeArg === "all" ? ALL_THEMES : themeArg.split(",").map((s) => s.trim())).filter(Boolean);
const unknown = THEMES.filter((t) => !ALL_THEMES.includes(t));
if (unknown.length) { console.error(`모르는 테마: ${unknown.join(", ")}`); process.exit(1); }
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
  "%HELPER_가%": ["slot", "조력자가"],
  "%HELPER_와%": ["slot", "조력자와"],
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
/** 한 테마의 규격 이름 후보들. 규격 밖 파일은 게이트도 생성기도 안 읽는다. */
const keysOf = (theme) => listProseFiles(`${ROOT}/${dir}`)
  .filter((f) => proseFileReFor(theme).test(f))
  .map((f) => proseKeyOf(f).split("-")[1]);

const books = [];
for (const theme of THEMES) {
  const keys = keysOf(theme);
  if (!keys.length) { console.error(`후보 없음: ${theme}`); process.exit(1); }
  for (const key of keys) {
    const path = `${dir}/${proseFileName(`${theme}-${key}`)}`;
    const neu = JSON.parse(readFileSync(`${ROOT}/${path}`, "utf8"));
    let oldP = null;
    if (OLD_REF) {
      try { oldP = JSON.parse(execSync(`git -C ${ROOT} show ${OLD_REF}:${path}`, { encoding: "utf8" })).pages; }
      catch { oldP = Array(BOOK_PAGE_COUNT).fill("(비교 기준에 없음)"); }
    }
    books.push({ theme, key, id: `${theme}/${key}`, background: neu.background, oldP, newP: neu.pages, done: DONE.has(`${theme}/${key}`) });
  }
}
const remaining = books.filter((b) => !b.done);
if (!remaining.length) console.warn("⚠️ 남은 권이 0이다 — --done 목록을 확인할 것");
const firstOpen = books.indexOf(remaining[0] ?? books[0]);

/** 테마 탭 · 권 도트 */
let themeTabs = "";
for (const theme of THEMES) {
  const of = books.filter((b) => b.theme === theme);
  const left = of.filter((b) => !b.done).length;
  themeTabs += `<button class="tt${theme === books[firstOpen].theme ? " on" : ""}${left ? "" : " clear"}" data-t="${theme}">${LABEL[theme]}<small>${left ? `${left}권 남음` : "끝"}</small></button>`;
}
let dots = "", sections = "";
books.forEach((b, bi) => {
  dots += `<button class="dot${bi === firstOpen ? " on" : ""}${b.done ? " done" : ""}" data-b="${bi}" data-t="${b.theme}"${b.theme === books[firstOpen].theme ? "" : " hidden"}>${b.key}${b.done ? "<em>✓</em>" : ""}<i class="v"></i></button>`;
  let rows = "";
  for (let i = 0; i < BOOK_PAGE_COUNT; i++) {
    const changed = OLD_REF && b.oldP[i] !== b.newP[i];
    rows += `<div class="prow${changed ? " chg" : ""}">
      <div class="pn">p${i + 1}<small>${ROLES[i]}</small>${changed ? "<em>변경</em>" : ""}
        <button class="reset" data-b="${bi}" data-p="${i}" title="내 편집 되돌리기" hidden>원래대로</button></div>
      ${OLD_REF ? `<div class="ptxt old">${render(b.oldP[i])}</div>` : ""}
      <div class="ptxt new edit" contenteditable="true" data-b="${bi}" data-p="${i}">${render(b.newP[i])}</div>
    </div>`;
  }
  sections += `<section class="book" data-b="${bi}" data-t="${b.theme}" ${bi === firstOpen ? "" : "hidden"}>
    <div class="bhead"><b>${LABEL[b.theme]} ${b.key} · ${b.background}</b>${b.done ? `<span class="bdone">✓ 반영 완료 — 다시 안 보셔도 됩니다</span>` : ""}</div>
    <div class="cols"><span></span>${OLD_REF ? `<span class="colh">비교 기준 (${OLD_REF})</span>` : ""}<span class="colh new">${OLD_REF ? "편집판 — 오른쪽을 직접 고치세요" : "여기를 직접 고치세요"}</span></div>
    ${rows}
    <div class="verdict">
      <b>이 책의 판정</b>
      <div class="vrow">
        <button class="vopt" data-b="${bi}" data-v="통과" aria-pressed="false">✅ 통과<small>이대로 좋다</small></button>
        <button class="vopt" data-b="${bi}" data-v="수정" aria-pressed="false">🔧 수정 후 통과<small>고친 문장만 반영하면 된다</small></button>
        <button class="vopt" data-b="${bi}" data-v="재생성" aria-pressed="false">♻️ 재생성<small>방향 자체가 틀렸다</small></button>
      </div>
      <textarea class="bnote" data-b="${bi}" placeholder="이 책 전체 메모 (선택) — 쪽을 안 고쳐도 하실 말씀이 있으면"></textarea>
    </div>
  </section>`;
});

const TITLE = THEMES.length === 1 ? `${LABEL[THEMES[0]]} 검수·편집판` : `동화책 재저작 편집판`;
const html = `<title>${TITLE}</title>
<style>
:root{--bg:#FBF9F5;--card:#fff;--ink:#292418;--sub:#6E6552;--line:#E7E0D2;--accent:#1E7A6F;
--accent-soft:#E3F0EE;--amber:#B26E00;--amber-soft:#FBF0DC;--chip:#F3EFE6;--old:#F6F2EA;--danger:#A83A2E;--danger-soft:#F9E8E5}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#181510;--card:#221E17;--ink:#EDE7DA;--sub:#A99F8A;
--line:#3A342A;--accent:#5BC0B1;--accent-soft:#1E322F;--amber:#E5A93F;--amber-soft:#33290F;--chip:#2C2720;--old:#1D1A14;--danger:#E08074;--danger-soft:#3A1F1B}}
:root[data-theme=dark]{--bg:#181510;--card:#221E17;--ink:#EDE7DA;--sub:#A99F8A;--line:#3A342A;--accent:#5BC0B1;
--accent-soft:#1E322F;--amber:#E5A93F;--amber-soft:#33290F;--chip:#2C2720;--old:#1D1A14;--danger:#E08074;--danger-soft:#3A1F1B}
:root[data-theme=light]{--bg:#FBF9F5;--card:#fff;--ink:#292418;--sub:#6E6552;--line:#E7E0D2;--accent:#1E7A6F;
--accent-soft:#E3F0EE;--amber:#B26E00;--amber-soft:#FBF0DC;--chip:#F3EFE6;--old:#F6F2EA;--danger:#A83A2E;--danger-soft:#F9E8E5}
*{box-sizing:border-box}
/* display를 지정한 요소는 UA의 [hidden]을 이긴다 — 도트·되돌리기 버튼이 안 숨던 원인. */
[hidden]{display:none!important}
body{background:var(--bg);color:var(--ink);margin:0;line-height:1.66;font-size:15px;word-break:keep-all;
font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
.wrap{max-width:${OLD_REF ? 1000 : 860}px;margin:0 auto;padding:24px 18px 90px}
h1{font-size:1.3rem;font-weight:800;margin:.2em 0}
.sub{color:var(--sub)} .legend{font-size:.82rem;color:var(--sub);margin:8px 0 14px}
.chip{border-radius:6px;padding:0 5px;white-space:nowrap;cursor:default}
.chip.slot{background:var(--amber-soft)}
.chip.name{border-bottom:2px dotted var(--sub)}
.bar{display:flex;align-items:center;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:12px 0}
.bar b{font-size:.95rem;white-space:nowrap}.bar b i{font-style:normal;color:var(--accent)}
.bar .track{flex:1;height:7px;border-radius:4px;background:var(--line);overflow:hidden}
.bar .track i{display:block;height:100%;background:var(--accent)}
.onlybtn{border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:9px;padding:6px 11px;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;white-space:nowrap}
.onlybtn[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}
.sticky{position:sticky;top:0;background:var(--bg);padding:8px 0 6px;z-index:5;border-bottom:1px solid var(--line)}
.tabs{display:flex;gap:6px;flex-wrap:wrap}
.tt{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;
padding:5px 12px;font:inherit;font-weight:700;cursor:pointer;display:flex;flex-direction:column;align-items:center;line-height:1.3}
.tt small{font-weight:400;font-size:.66rem;color:var(--sub)}
.tt.on{border-color:var(--accent);background:var(--accent-soft)}
.tt.clear{opacity:.55}
.dots{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px}
.dot{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:9px;padding:4px 10px;
font:inherit;font-size:.8rem;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:4px}
.dot.on{border-color:var(--accent);background:var(--accent-soft)}
.dot.done{opacity:.5}.dot em{font-style:normal;color:var(--accent);font-size:.72rem}
.dot.dirty{border-color:var(--amber)}
.bhead{margin:16px 0 6px;font-size:1.02rem;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.bdone{font-size:.72rem;font-weight:700;color:var(--accent);background:var(--accent-soft);border-radius:8px;padding:2px 8px}
.cols{display:grid;grid-template-columns:${OLD_REF ? "66px 1fr 1fr" : "66px 1fr"};gap:10px;font-size:.76rem;color:var(--sub);font-weight:700;margin:6px 0}
.cols .new{color:var(--accent)}
.prow{display:grid;grid-template-columns:${OLD_REF ? "66px 1fr 1fr" : "66px 1fr"};gap:10px;margin:8px 0}
.pn{font-weight:800;font-size:.85rem;padding-top:10px}
.pn small{display:block;font-weight:600;color:var(--sub);font-size:.68rem}
.pn em{display:inline-block;font-style:normal;background:var(--accent);color:#fff;font-size:.62rem;border-radius:6px;padding:1px 6px;margin-top:4px}
.reset{display:block;margin-top:4px;font-size:.62rem;border:1px solid var(--line);background:var(--card);
color:var(--sub);border-radius:6px;padding:1px 6px;cursor:pointer}
.ptxt{border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:.9rem;background:var(--card)}
.ptxt.old{background:var(--old);color:var(--sub)}
.prow.chg .ptxt.new{border-color:var(--accent)}
.ptxt.new:focus{outline:2px solid var(--accent);outline-offset:1px}
.ptxt.new.edited{border-color:var(--amber);background:var(--amber-soft)}
.ptxt.new.tokbroken{border-color:var(--danger);background:var(--danger-soft)}
.verdict{background:var(--card);border:2px solid var(--accent);border-radius:14px;padding:14px 16px;margin-top:18px}
.verdict>b{font-size:.95rem}
.vrow{display:flex;gap:8px;margin:10px 0;flex-wrap:wrap}
.vopt{flex:1 1 150px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:10px;
padding:10px 8px;font:inherit;font-size:.86rem;font-weight:700;cursor:pointer;text-align:center;line-height:1.35}
.vopt small{display:block;font-weight:400;font-size:.7rem;color:var(--sub);margin-top:2px}
.vopt:hover{border-color:var(--sub)}
.vopt:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.vopt[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
.vopt[aria-pressed=true] small{color:rgba(255,255,255,.86)}
.bnote{width:100%;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);
font:inherit;font-size:.86rem;padding:9px 11px;min-height:52px;resize:vertical}
.bnote:focus{outline:2px solid var(--accent);outline-offset:1px}
.dot .v{font-style:normal;font-size:.72rem}
.dot.judged{border-color:var(--accent)}
.nav{display:flex;justify-content:space-between;gap:10px;margin-top:18px}
.nav button{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:9px 18px;font:inherit;font-weight:700;cursor:pointer}
.nav .next{background:var(--accent);border-color:var(--accent);color:#fff}
.tray{background:var(--card);border:2px solid var(--accent);border-radius:14px;padding:16px 18px;margin-top:24px}
.tray textarea{width:100%;min-height:120px;border:1px solid var(--line);border-radius:10px;padding:12px;
font:inherit;font-size:.84rem;background:var(--bg);color:var(--ink);font-family:ui-monospace,Menlo,monospace}
.selbtn{margin-top:10px;background:var(--accent);color:#fff;border:0;border-radius:10px;padding:10px 18px;font:inherit;font-weight:800;cursor:pointer}
#warns{color:var(--danger);font-size:.85rem;font-weight:700;margin:8px 0 0}
@media(max-width:700px){.prow,.cols{grid-template-columns:${OLD_REF ? "46px 1fr 1fr" : "46px 1fr"}}.ptxt{font-size:.85rem}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
<div class="wrap">
<h1>✏️ ${TITLE}</h1>
<p class="sub">글을 <b>그 자리에서 바로 고치세요.</b> 다 고치면 맨 아래 트레이를 복사해 채팅에 붙여넣으면 AI가 반영합니다.</p>
<p class="legend">🟡 노란 칩 = 아이 선택에 따라 달라지는 자리 · 밑줄 칩 = 이름 자리(예시 별이·민준) — <b>칩은 지우지 마세요.</b>
칩이 지워지면 그 칸이 빨갛게 표시되고 AI가 확인 후 알려 드립니다. 문장·단어는 자유롭게 고치셔도 됩니다.</p>
<div class="bar">
  <b>남은 <i id="left">${remaining.length}</i>권 <span class="sub">/ 전체 ${books.length}권</span></b>
  <b class="sub" style="font-weight:600">이번에 판정 <i id="judged" style="color:var(--accent)">0</i></b>
  <span class="track"><i style="width:${Math.round((books.length - remaining.length) / books.length * 100)}%"></i></span>
  <button class="onlybtn" id="only" aria-pressed="true">남은 권만</button>
</div>
<div class="sticky"><div class="tabs">${themeTabs}</div><div class="dots" id="dots">${dots}</div></div>
${sections}
<div class="nav"><button id="prev">← 이전 권</button><button class="next" id="next">다음 권 →</button></div>
<div class="tray">
<p style="margin-top:0;font-weight:700">회신 — <span id="cnt">수정 0건</span></p>
<div id="warns" hidden></div>
<div id="nudge" class="legend" style="margin:6px 0 0" hidden></div>
<textarea id="reply" readonly></textarea>
<button class="selbtn" onclick="const t=document.getElementById('reply');t.focus();t.select()">전체 선택</button>
<p class="legend" style="margin-bottom:0">수정이 없으면 그대로 "수정 0건"을 붙여넣어 주세요 — 승인으로 처리하고 다음 단계로 갑니다.</p>
</div>
</div>
<script>
const BASEREV=${JSON.stringify(BASE_REV)};
const IDS=${JSON.stringify(books.map((b) => b.id))};
const DONEF=${JSON.stringify(books.map((b) => b.done))};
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
let onlyLeft=true;
const dotEls=[...document.querySelectorAll(".dot")];
function curBook(){const s=document.querySelector(".book:not([hidden])");return s?+s.dataset.b:0}
function show(bi){
  document.querySelectorAll(".book").forEach(s=>s.hidden=+s.dataset.b!==bi);
  const t=IDS[bi].split("/")[0];
  document.querySelectorAll(".tt").forEach(x=>x.classList.toggle("on",x.dataset.t===t));
  paintDots(t);
  dotEls.forEach(d=>d.classList.toggle("on",+d.dataset.b===bi));
  window.scrollTo({top:0,behavior:"instant"});
}
function paintDots(theme){
  dotEls.forEach(d=>{
    const mine=d.dataset.t===theme;
    d.hidden=!mine||(onlyLeft&&DONEF[+d.dataset.b]&&!d.classList.contains("on"));
  });
}
document.querySelectorAll(".tt").forEach(t=>t.addEventListener("click",()=>{
  const first=dotEls.find(d=>d.dataset.t===t.dataset.t&&(!onlyLeft||!DONEF[+d.dataset.b]))
           ?? dotEls.find(d=>d.dataset.t===t.dataset.t);
  show(+first.dataset.b);
}));
dotEls.forEach(d=>d.addEventListener("click",()=>show(+d.dataset.b)));
document.getElementById("only").addEventListener("click",e=>{
  onlyLeft=!onlyLeft; e.currentTarget.setAttribute("aria-pressed",String(onlyLeft));
  e.currentTarget.textContent=onlyLeft?"남은 권만":"전체 보기";
  paintDots(IDS[curBook()].split("/")[0]);
});
function step(dir){
  const pool=IDS.map((_,i)=>i).filter(i=>!onlyLeft||!DONEF[i]);
  if(!pool.length) return;
  const at=pool.indexOf(curBook());
  show(pool[(( at<0?0:at)+dir+pool.length)%pool.length]);
}
document.getElementById("prev").addEventListener("click",()=>step(-1));
document.getElementById("next").addEventListener("click",()=>step(1));
const RENDERED={};
document.querySelectorAll(".edit").forEach(el=>{RENDERED[el.dataset.b+"_"+el.dataset.p]=el.innerHTML});
document.querySelectorAll(".reset").forEach(btn=>btn.addEventListener("click",()=>{
  const el=document.querySelector('.edit[data-b="'+btn.dataset.b+'"][data-p="'+btn.dataset.p+'"]');
  el.innerHTML=RENDERED[btn.dataset.b+"_"+btn.dataset.p]; refresh();
}));

/* ── 권 판정 · 메모 ── */
const VERDICT={},NOTE={},VMARK={"통과":"✅","수정":"🔧","재생성":"♻️"};
document.querySelectorAll(".vopt").forEach(b=>b.addEventListener("click",()=>{
  const bi=b.dataset.b;
  if(VERDICT[bi]===b.dataset.v) delete VERDICT[bi]; else VERDICT[bi]=b.dataset.v;
  refresh();
}));
document.querySelectorAll(".bnote").forEach(t=>t.addEventListener("input",()=>{
  const v=t.value.trim(); if(v) NOTE[t.dataset.b]=v; else delete NOTE[t.dataset.b]; refresh();
}));

/* ── 저장 — 23권을 한 번에 보는 일이라 새로고침에 날아가면 안 된다.
      키에 base 리비전을 넣어, 본문이 바뀌면 옛 저장분이 자동으로 무효가 된다. ── */
const LSKEY="book-edit-"+BASEREV;
function save(){
  try{
    const h={};
    document.querySelectorAll(".edit.edited").forEach(el=>{h[el.dataset.b+"_"+el.dataset.p]=el.innerHTML});
    localStorage.setItem(LSKEY,JSON.stringify({v:VERDICT,n:NOTE,h:h}));
  }catch(e){}
}
function restore(){
  let d=null; try{d=JSON.parse(localStorage.getItem(LSKEY)||"null")}catch(e){}
  if(!d) return;
  Object.assign(VERDICT,d.v||{}); Object.assign(NOTE,d.n||{});
  const h=d.h||{};
  for(const k in h){
    const a=k.split("_");
    const el=document.querySelector('.edit[data-b="'+a[0]+'"][data-p="'+a[1]+'"]');
    if(el) el.innerHTML=h[k];
  }
  document.querySelectorAll(".bnote").forEach(t=>{ if(NOTE[t.dataset.b]) t.value=NOTE[t.dataset.b]; });
}

function refresh(){
  const pages={}; const warns=[]; let n=0;
  document.querySelectorAll(".edit").forEach(el=>{
    const b=el.dataset.b,p=+el.dataset.p;
    const cur=ser(el), base=BASE[+b][p].trim();
    const dirty=cur!==base;
    el.classList.toggle("edited",dirty);
    const broken=dirty&&TOKS(cur)!==TOKS(base);
    el.classList.toggle("tokbroken",broken);
    el.closest(".prow").querySelector(".reset").hidden=!dirty;
    if(dirty){n++;(pages[b]??={})[p+1]=cur;
      if(broken) warns.push(IDS[+b]+" p"+(p+1)+": 보호 칩이 지워지거나 바뀌었습니다");}
  });
  document.querySelectorAll(".vopt").forEach(b=>
    b.setAttribute("aria-pressed",String(VERDICT[b.dataset.b]===b.dataset.v)));
  dotEls.forEach(d=>{
    const bi=d.dataset.b;
    d.classList.toggle("dirty",!!pages[bi]);
    d.classList.toggle("judged",!!VERDICT[bi]);
    d.querySelector(".v").textContent=VERDICT[bi]?VMARK[VERDICT[bi]]:"";
  });
  const out={};
  for(let i=0;i<IDS.length;i++){
    const bi=String(i);
    if(!VERDICT[bi]&&!NOTE[bi]&&!pages[bi]) continue;
    const o={};
    if(VERDICT[bi]) o["판정"]=VERDICT[bi];
    if(NOTE[bi]) o["메모"]=NOTE[bi];
    if(pages[bi]) o["쪽"]=pages[bi];
    out[IDS[i]]=o;
  }
  const judged=Object.keys(VERDICT).length;
  document.getElementById("judged").textContent=judged;
  document.getElementById("cnt").textContent="수정 "+n+"건 · 판정 "+judged+"권";
  const w=document.getElementById("warns");
  w.hidden=!warns.length; w.textContent=warns.length?("⚠️ "+warns.join(" · ")+" — 그대로 복사해 주세요, AI가 확인합니다"):"";
  const un=Object.keys(pages).filter(bi=>!VERDICT[bi]).map(bi=>IDS[+bi]);
  const nd=document.getElementById("nudge");
  nd.hidden=!un.length;
  nd.textContent=un.length?("고쳤는데 판정을 안 고른 권 "+un.length+": "+un.join(" · ")+" — 안 고르셔도 반영은 됩니다"):"";
  document.getElementById("reply").value=Object.keys(out).length
    ? "책 편집 v3 · base "+BASEREV+"\\n"+JSON.stringify(out)
    : "책 편집 v3 · base "+BASEREV+" · 수정 0건 — 이대로 진행";
  save();
}
document.querySelectorAll(".edit").forEach(el=>el.addEventListener("input",refresh));
restore();
paintDots(IDS[${firstOpen}].split("/")[0]); refresh();
</script>`;

writeFileSync(outPath, html);
console.log(`생성: ${outPath} (${THEMES.join("·")} ${books.length}권 · 남은 ${remaining.length}권 · base ${BASE_REV}${OLD_REF ? ` · 비교 ${OLD_REF}` : " · 비교칸 없음"})`);
