/**
 * build_freewrite_board.ts — 편집장 판정판 HTML 생성(테마 8권, 현행 vs 재저작 쪽별 대조).
 *
 *   npx tsx scripts/build_freewrite_board.ts <theme> <후보디렉토리> [출력HTML] [칩JSON]
 *
 * 왜 아티팩트인가: 편집장은 쪽마다 👍👎, 권마다 채택/수정/반려를 누르고 **하단 트레이의
 * 회신을 복사해** 세션에 붙여넣는다(클립보드 API는 아티팩트에서 쓸 수 있지만 실패 시
 * 선택-복사로 떨어진다). 산문을 터미널에 쏟으면 80쪽을 스크롤해야 하고 판정이 남지 않는다.
 *
 * 칩 JSON(선택) = {"<theme>-s0A": {"3": [["plus","..."],["flag","..."]]}} — 쪽마다 배지.
 * plus = 새로 생긴 재미, flag = 수선·주의. 렌즈 발견과 편집장 지시 반영을 여기에 싣는다.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import {
  paletteV2For, episodeFor, goalPairForSeed, helperPairForSeed,
} from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { BOOK_PROSE_DIR } from "./bookProseFiles.ts";

const THEME = process.argv[2];
const CAND = process.argv[3];
if (!THEME || !CAND) {
  console.error("사용: npx tsx scripts/build_freewrite_board.ts <theme> <후보디렉토리> [출력HTML] [칩JSON]");
  process.exit(1);
}
const OUT = process.argv[4] ?? `/tmp/freewrite-${THEME}-board.html`;
const CHIPS_FILE = process.argv[5];

const KOREAN: Record<string, string> = {
  growth: "성장", magic: "마법", nature: "자연", adventure: "모험", family: "가족", friendship: "우정",
};
const NAME = KOREAN[THEME] ?? THEME;
const palSrc = readFileSync("supabase/functions/_shared/prompts/companionPalette.ts", "utf8");
const bookSrc = readFileSync("supabase/functions/_shared/prompts/companionBook.ts", "utf8");

function fragOf(id: string, fallback: string): string {
  const esc = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const at = palSrc.search(new RegExp(`"?id"?:\\s*"${esc}"`));
  if (at < 0) return fallback;
  const win = palSrc.slice(at, at + 600);
  const frag = win.match(/"?bookFrag"?:\s*"((?:[^"\\]|\\.)*)"/);
  return frag ? JSON.parse(`"${frag[1]}"`) : fallback;
}
const josa = (w: string, pair: string): string => {
  const c = w.charCodeAt(w.length - 1);
  const hasBatchim = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  const [withB, withoutB] = pair.split("/");
  return w + (hasBatchim ? withB : withoutB);
};
const APPROACH_GOAL: Record<string, (0 | 1 | null)[]> = {};
for (const m of bookSrc.matchAll(/"([a-z]+):(\d)":\s*\[([^\]]+)\]/g)) {
  APPROACH_GOAL[`${m[1]}:${m[2]}`] = m[3].split(",").map((x) => {
    const v = x.trim();
    return v === "null" ? null : (Number(v) as 0 | 1);
  });
}
const approachSuffix = (seed: number, bi: 0 | 1): "a" | "b" => {
  const ag = APPROACH_GOAL[`${THEME}:${seed}`];
  if (!ag) return bi === 0 ? "a" : "b";
  if (ag[0] === null || ag[0] === bi) return "a";
  if (ag[1] === null || ag[1] === bi) return "b";
  return bi === 0 ? "a" : "b";
};

const books: any[] = [];
for (let seed = 0; seed < 4; seed++) {
  const ep: any = episodeFor(THEME, seed);
  const goals = goalPairForSeed(THEME, seed);
  const helpers: any[] = helperPairForSeed(THEME, seed);
  for (const bi of [0, 1] as const) {
    const key = `${THEME}-s${seed}${bi === 0 ? "A" : "B"}`;
    const file = `${CAND}/${key}.json`;
    if (!existsSync(file)) { console.log(`— ${key}: 미수거 (판정판에서 제외)`); continue; }
    const orig = JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/${key}-10p.json`, "utf8"));
    const neu = JSON.parse(readFileSync(file, "utf8"));
    const cs: any = paletteV2For(THEME).challengeSets[ep.crisisSingle[bi]];
    const helper = helpers[0].label;
    const midOpt = ep.mids?.[bi]?.options?.[0];
    const obsOpt = ep.obstaclePlay?.options?.[0];
    books.push({
      key, label: `${goals[bi].label} (${orig.background})`,
      midDrop: new RegExp(`"${THEME}:${seed}:${bi}:%MID_ACT%"`).test(bookSrc),
      orig: orig.pages, neu: neu.pages,
      cards: {
        "%PLAY_ACT%": fragOf(`${THEME}.play.0`, "신나게 놀았어요"),
        "%APPROACH_ACT%": fragOf(`${THEME}.explore.${seed}.${approachSuffix(seed, bi)}`, "살금살금 다가가 보았어요"),
        "%OBSTACLE_ACT%": obsOpt?.bookFrag ?? obsOpt?.value ?? "씩씩하게 지나갔어요",
        "%MID_ACT%": midOpt?.bookFrag ?? midOpt?.value ?? "차근차근 나아갔어요",
        "%SOL1_ACT%": cs.solutions[0].bookFrag ?? cs.solutions[0].result,
        "%CELEBRATE_ACT%": fragOf(`${THEME}.celebrate.0`, "폴짝폴짝 뛰며 기뻐했어요"),
      },
      names: {
        "%HELPER_가%": josa(helper, "이/가"), "%HELPER_와%": josa(helper, "과/와"),
        "{주인공:이가}": "하늘이가", "{주인공:이는}": "하늘이는", "{주인공:을를}": "하늘이를",
        "{주인공:과와}": "하늘이와", "{주인공:이도}": "하늘이도", "{주인공}": "하늘이",
      },
    });
  }
}
const chips = CHIPS_FILE && existsSync(CHIPS_FILE) ? readFileSync(CHIPS_FILE, "utf8") : "{}";

const html = `<title>${NAME} 여덟 권 판정판</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Noto+Sans+KR:wght@400;500;700&display=swap">
<style>
:root{
  --ground:#F5F7F2; --card:#FFF; --ink:#26301F; --sub:#61705A;
  --accent:#4A7C2F; --accent-soft:#E7F0DF; --warn:#A15C1B; --warn-soft:#F6ECDD;
  --line:#DEE5D6; --mark:#E1EED6; --mark-ink:#2C5A18; --name:#E8E4F4; --name-ink:#4A3D7A;
  --down:#A33A2E;
}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){
  --ground:#171B13; --card:#20261B; --ink:#E9EEE2; --sub:#A2B096;
  --accent:#8CC163; --accent-soft:#2B3823; --warn:#D9A45E; --warn-soft:#3A2F1F;
  --line:#353E2D; --mark:#33471F; --mark-ink:#C2E3A0; --name:#332C4A; --name-ink:#B8A9E8;
  --down:#D97A6C;
}}
:root[data-theme="dark"]{
  --ground:#171B13; --card:#20261B; --ink:#E9EEE2; --sub:#A2B096;
  --accent:#8CC163; --accent-soft:#2B3823; --warn:#D9A45E; --warn-soft:#3A2F1F;
  --line:#353E2D; --mark:#33471F; --mark-ink:#C2E3A0; --name:#332C4A; --name-ink:#B8A9E8;
  --down:#D97A6C;
}
body{background:var(--ground); color:var(--ink); font-family:"Noto Sans KR",-apple-system,sans-serif; line-height:1.6; font-size:15px;}
.wrap{max-width:980px; margin:0 auto; padding:32px 18px 240px; display:flex; flex-direction:column; gap:22px;}
h1{font-family:"Gowun Batang",serif; font-size:27px; font-weight:700; margin:0; line-height:1.3; text-wrap:balance;}
.eyebrow{font-size:12px; letter-spacing:.12em; color:var(--accent); font-weight:700; margin-bottom:6px;}
.sub{color:var(--sub); margin:6px 0 0; font-size:14px;}
.nav{position:sticky; top:0; z-index:5; background:var(--ground); padding:10px 0; display:flex; gap:6px; flex-wrap:wrap; border-bottom:1px solid var(--line);}
.nav a{font-size:12.5px; text-decoration:none; color:var(--ink); border:1px solid var(--line); border-radius:20px; padding:4px 12px; background:var(--card);}
.book{background:var(--card); border:1px solid var(--line); border-radius:12px; padding:20px 22px; scroll-margin-top:70px;}
.book>h2{font-family:"Gowun Batang",serif; font-size:20px; margin:0 0 4px;}
.bnote{font-size:12.5px; color:var(--sub); margin:0 0 12px;}
.page{border-top:1px solid var(--line); padding:14px 0;}
.page-head{display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; flex-wrap:wrap;}
.page-head h3{margin:0; font-size:14px; font-weight:700; color:var(--sub);}
.chips{display:flex; gap:6px; flex-wrap:wrap;}
.chip{font-size:11px; border-radius:20px; padding:2px 9px; font-weight:500;}
.chip.plus{background:var(--accent-soft); color:var(--accent);}
.chip.flag{background:var(--warn-soft); color:var(--warn);}
.duo{display:grid; grid-template-columns:1fr 1fr; gap:12px;}
@media(max-width:680px){.duo{grid-template-columns:1fr;}}
.pane{border:1px solid var(--line); border-radius:8px; padding:11px 13px; font-size:13.5px; white-space:pre-line;}
.pane .tag{display:block; white-space:normal; font-size:10.5px; letter-spacing:.1em; color:var(--sub); font-weight:700; margin-bottom:6px;}
.pane.new{border-color:var(--accent); border-width:1.5px;}
.pane.new .tag{color:var(--accent);}
mark.cardtxt{background:var(--mark); color:var(--mark-ink); border-radius:3px; padding:0 2px;}
mark.nametxt{background:var(--name); color:var(--name-ink); border-radius:3px; padding:0 2px;}
.vote{display:flex; gap:8px; margin-top:8px;}
button{font-family:inherit; cursor:pointer;}
button.v{border:1.5px solid var(--line); background:var(--ground); border-radius:8px; padding:5px 12px; font-size:13px; color:var(--ink);}
button.v.up.sel{background:var(--accent); border-color:var(--accent); color:#fff;}
button.v.down.sel{background:var(--down); border-color:var(--down); color:#fff;}
button.v:focus-visible,button.opt:focus-visible,button.copyall:focus-visible{outline:3px solid var(--accent-soft); outline-offset:2px;}
.verdict{display:flex; gap:8px; flex-wrap:wrap; margin-top:14px;}
button.opt{background:var(--ground); color:var(--ink); border:1.5px solid var(--line); border-radius:8px; padding:8px 14px; font-size:13.5px;}
button.opt.sel{background:var(--accent); border-color:var(--accent); color:#fff; font-weight:700;}
textarea.memo{width:100%; box-sizing:border-box; min-height:48px; background:var(--ground); color:var(--ink); border:1px solid var(--line); border-radius:8px; padding:8px 10px; font-family:inherit; font-size:13.5px; resize:vertical; margin-top:10px;}
.tray{position:fixed; left:0; right:0; bottom:0; background:var(--card); border-top:2px solid var(--accent); padding:10px 18px 14px; box-shadow:0 -4px 16px rgba(0,0,0,.08);}
.tray-inner{max-width:980px; margin:0 auto; display:flex; flex-direction:column; gap:6px;}
.tray-top{display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;}
.tray-top b{font-size:13px;} .tray-top span{font-size:11.5px; color:var(--sub);}
button.copyall{background:var(--accent); color:#fff; border:0; border-radius:8px; padding:8px 18px; font-size:13.5px; font-weight:700;}
textarea#tray{width:100%; box-sizing:border-box; height:64px; background:var(--ground); color:var(--ink); border:1px solid var(--line); border-radius:8px; padding:7px 9px; font-size:11.5px; line-height:1.5; font-family:ui-monospace,monospace; resize:none;}
</style>
<div class="wrap">
  <header>
    <div class="eyebrow">자유 재저작 · 편집장 판정</div>
    <h1>${NAME} 여덟 권 판정판</h1>
    <p class="sub">왼쪽 = 지금 라이브 판 · 오른쪽 = 재저작판(기계 게이트 통과).
    <br><mark class="cardtxt">초록</mark> = 아이 선택 카드가 꽂히는 자리(예시 카드로 조립) · <mark class="nametxt">보라</mark> = 아이 이름·조력자.
    쪽마다 👍👎, 권마다 판정 — 끝나면 맨 아래 회신을 복사해 세션에 붙여 주세요.</p>
  </header>
  <nav class="nav" id="nav"></nav>
  <div id="books"></div>
</div>
<div class="tray">
  <div class="tray-inner">
    <div class="tray-top"><b>회신 (자동 조립)</b><span>복사가 안 되면 상자 클릭 → ⌘C</span><button class="copyall" id="copyReply">회신 복사</button></div>
    <textarea id="tray" readonly></textarea>
  </div>
</div>
<script type="application/json" id="data">${JSON.stringify(books)}</script>
<script type="application/json" id="chips">${chips}</script>
<script>
const BOOKS = JSON.parse(document.getElementById("data").textContent);
const CHIPS = JSON.parse(document.getElementById("chips").textContent);
const THEME = ${JSON.stringify(THEME)};
const NAME = ${JSON.stringify(NAME)};
const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
function render(t, b){
  let h = esc(t);
  for(const [k,v] of Object.entries(b.cards)) h = h.replaceAll(esc(k), '<mark class="cardtxt">'+esc(v)+'</mark>');
  for(const [k,v] of Object.entries(b.names)) h = h.replaceAll(esc(k), '<mark class="nametxt">'+esc(v)+'</mark>');
  return h;
}
const state = { verdicts:{}, votes:{}, memos:{} };
const LSKEY = "lt-freewrite-" + THEME + "-review";
try{ Object.assign(state, JSON.parse(localStorage.getItem(LSKEY)||"{}")); }catch(e){}
const navEl = document.getElementById("nav"), booksEl = document.getElementById("books");
for(const b of BOOKS){
  const a = document.createElement("a");
  a.href = "#" + b.key; a.textContent = b.label; navEl.appendChild(a);
  const sec = document.createElement("section");
  sec.className = "book"; sec.id = b.key;
  let inner = '<h2>'+esc(b.label)+'</h2><p class="bnote">'+b.key+(b.midDrop?' · ⚠️ 이 권은 6쪽 카드 줄이 실제 책에서 빠집니다(정상)':'')+'</p>';
  for(let i=0;i<b.neu.length;i++){
    const p = i+1;
    const ch = ((CHIPS[b.key]||{})[p]||[]).map(c=>'<span class="chip '+c[0]+'">'+esc(c[1])+'</span>').join("");
    inner += '<div class="page"><div class="page-head"><h3>'+p+'쪽</h3><div class="chips">'+ch+'</div></div>'+
      '<div class="duo">'+
      '<div class="pane"><span class="tag">라이브 현행</span>'+render(b.orig[i],b)+'</div>'+
      '<div class="pane new"><span class="tag">재저작판</span>'+render(b.neu[i],b)+'</div>'+
      '</div><div class="vote">'+
      '<button class="v up" data-b="'+b.key+'" data-p="'+p+'" data-d="up">👍 재저작판</button>'+
      '<button class="v down" data-b="'+b.key+'" data-p="'+p+'" data-d="down">👎 현행 유지 / 수정</button>'+
      '</div></div>';
  }
  inner += '<div class="verdict">'+
    '<button class="opt" data-b="'+b.key+'" data-v="adopt">이 권 채택</button>'+
    '<button class="opt" data-b="'+b.key+'" data-v="revise">수정 후 재판</button>'+
    '<button class="opt" data-b="'+b.key+'" data-v="reject">반려(현행 유지)</button>'+
    '</div><textarea class="memo" data-b="'+b.key+'" placeholder="이 권 메모 (선택)"></textarea>';
  sec.innerHTML = inner;
  booksEl.appendChild(sec);
}
function save(){ try{ localStorage.setItem(LSKEY, JSON.stringify(state)); }catch(e){} }
function trayText(){
  const V = {adopt:"채택", revise:"수정 후 재판", reject:"반려"};
  const lines = ["["+NAME+" 8권 판정]"];
  for(const b of BOOKS){
    const votes = [];
    for(let p=1;p<=b.neu.length;p++){ const v=(state.votes[b.key]||{})[p]; votes.push(v==="up"?"👍":v==="down"?"👎":"—"); }
    lines.push(b.key+" ["+(V[state.verdicts[b.key]]||"미선택")+"] 쪽별:"+votes.join("")+((state.memos[b.key]||"").trim()?" 메모:"+state.memos[b.key].trim():""));
  }
  return lines.join("\\n");
}
function refresh(){
  document.querySelectorAll("button.v").forEach(x=>x.classList.toggle("sel", ((state.votes[x.dataset.b]||{})[x.dataset.p])===x.dataset.d));
  document.querySelectorAll("button.opt").forEach(x=>x.classList.toggle("sel", state.verdicts[x.dataset.b]===x.dataset.v));
  document.querySelectorAll("textarea.memo").forEach(x=>{ if(document.activeElement!==x) x.value = state.memos[x.dataset.b]||""; });
  document.getElementById("tray").value = trayText();
  save();
}
booksEl.addEventListener("click", e=>{
  const v = e.target.closest("button.v");
  if(v){ const m = state.votes[v.dataset.b] = state.votes[v.dataset.b]||{};
    m[v.dataset.p] = m[v.dataset.p]===v.dataset.d ? null : v.dataset.d; refresh(); return; }
  const o = e.target.closest("button.opt");
  if(o){ state.verdicts[o.dataset.b] = state.verdicts[o.dataset.b]===o.dataset.v ? null : o.dataset.v; refresh(); }
});
booksEl.addEventListener("input", e=>{
  const t = e.target.closest("textarea.memo");
  if(t){ state.memos[t.dataset.b] = t.value; document.getElementById("tray").value = trayText(); save(); }
});
document.getElementById("copyReply").addEventListener("click", async ()=>{
  const btn = document.getElementById("copyReply");
  const done = ok=>{ btn.textContent = ok?"복사됨 ✓":"선택됨 — ⌘C"; setTimeout(()=>btn.textContent="회신 복사",2500); };
  try{ await navigator.clipboard.writeText(trayText()); done(true); }
  catch(e){ const ta=document.getElementById("tray"); ta.focus(); ta.select();
    let ok=false; try{ ok=document.execCommand("copy"); }catch(e2){} done(ok); }
});
document.getElementById("tray").addEventListener("click", e=>e.target.select());
refresh();
</script>`;
writeFileSync(OUT, html);
console.log(`판정판 ${books.length}권 → ${OUT} (${(html.length / 1024).toFixed(0)}KB)`);
