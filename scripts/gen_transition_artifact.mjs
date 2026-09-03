/**
 * gen_transition_artifact.mjs — 이음말 감사 편집판 (편집장 회신용).
 *
 *   node scripts/gen_transition_artifact.mjs [리포트.json] [출력.html]
 *
 * ## 왜 편집판인가 (CLAUDE.md 계약)
 * 전수 검수(20항목+)는 **읽기 전용으로 내지 않는다** — 고를 것이면 선택이, 고칠 것이면
 * 입력칸이 있어야 하고 결과는 하단 트레이에 쌓여 붙여넣기로 돌아온다(클립보드 API 불가).
 *
 * ## 이 판이 보여 주는 것
 * - **축 1** 쪽 안 장면 전환에 이음말이 빠진 자리 (LLM 판정)
 * - **축 2** 한↔영 이음말 정합이 어긋난 자리 (결정론)
 * - 카드마다 **예산 계기** — A안은 「줄 머리 흡수」라 줄 수는 그대로, 글자 수만 는다.
 *   삽입 후 102자를 넘으면 그 자리는 손대면 안 된다(check_book_prose 분량(글자) 차단).
 */
import { readFileSync, writeFileSync } from "node:fs";

const [reportPath = ".tmp-audit/transition-report.json", outPath = ".tmp-audit/transition-review.html"] = process.argv.slice(2);
const rep = JSON.parse(readFileSync(reportPath, "utf8"));
const LABEL = { family: "가족", adventure: "모험", friendship: "우정", growth: "성장", magic: "마법", nature: "자연" };
const themeOf = (k) => k.split("-")[0];

/** 축 1 — 삽입 후 글자 수를 미리 계산해 예산 초과 자리를 카드에 박아 둔다. */
const jumps = (rep.jumps ?? []).map((j, i) => ({
  ...j, id: `j${i}`, axis: 1, theme: themeOf(j.book),
  after: j.chars + j.add.replace(/\s/g, "").length,
  over: j.chars + j.add.replace(/\s/g, "").length > 102,
}));
const gaps = (rep.gaps ?? []).map((g, i) => ({ ...g, id: `g${i}`, axis: 2, theme: themeOf(g.book) }));
/** 필터가 버린 제안 — 편집장이 뒤집을 수 있어야 한다(「뭘 바꿨는지 다 보여줘」, 2026-09-04). */
const dropped = (rep.dropped ?? []).map((d, i) => ({ ...d, id: `d${i}`, axis: 0, theme: themeOf(d.book) }));
const data = { jumps, gaps, dropped, generatedAt: rep.generatedAt, books: rep.books, passes: rep.passes ?? 1 };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const html = `<title>이음말 감사 편집판</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>
:root{
  --paper:#F6F7F3; --card:#FFFFFF; --ink:#17201C; --muted:#6E756B; --rule:#DDE0D8;
  --accent:#B3391F; --accept:#2F6B4F; --warn:#8A6206; --chip:#EDEFE9;
  --shadow:0 1px 2px rgba(23,32,28,.06),0 8px 24px -16px rgba(23,32,28,.28);
}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){
  --paper:#141715; --card:#1B1F1C; --ink:#E8EAE4; --muted:#98A096; --rule:#2C312D;
  --accent:#E4795C; --accept:#6FBB92; --warn:#D6A73F; --chip:#242925;
  --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px -16px rgba(0,0,0,.7);
}}
:root[data-theme="dark"]{
  --paper:#141715; --card:#1B1F1C; --ink:#E8EAE4; --muted:#98A096; --rule:#2C312D;
  --accent:#E4795C; --accept:#6FBB92; --warn:#D6A73F; --chip:#242925;
  --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px -16px rgba(0,0,0,.7);
}
*{box-sizing:border-box}
body{background:var(--paper);color:var(--ink);font-family:"IBM Plex Sans KR",system-ui,sans-serif;
  margin:0;line-height:1.6;-webkit-font-smoothing:antialiased}
.wrap{display:grid;grid-template-columns:248px minmax(0,1fr);gap:0;min-height:100vh}
@media(max-width:900px){.wrap{grid-template-columns:1fr}.rail{position:static!important;height:auto!important;border-right:0!important;border-bottom:1px solid var(--rule)}}

/* ── 좌측 레일 ─────────────────────────────────────────── */
.rail{position:sticky;top:0;height:100vh;overflow-y:auto;border-right:1px solid var(--rule);
  padding:28px 20px;display:flex;flex-direction:column;gap:22px;background:var(--paper)}
.brand{font-family:"Gowun Batang",serif;font-size:20px;font-weight:700;line-height:1.3;text-wrap:balance}
.brand small{display:block;font-family:"IBM Plex Mono",monospace;font-size:11px;color:var(--muted);
  font-weight:400;letter-spacing:.06em;margin-top:6px}
.stat{display:flex;flex-direction:column;gap:9px}
.stat-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:13px}
.stat-row b{font-family:"IBM Plex Mono",monospace;font-size:17px;font-variant-numeric:tabular-nums;font-weight:500}
.meter{height:5px;border-radius:3px;background:var(--chip);overflow:hidden}
.meter i{display:block;height:100%;background:var(--accept);transition:width .3s}
.grp{display:flex;flex-direction:column;gap:7px}
.grp h3{margin:0;font-size:10px;letter-spacing:.13em;text-transform:uppercase;color:var(--muted);font-weight:600}
.filters{display:flex;flex-wrap:wrap;gap:5px}
.fbtn{font:inherit;font-size:12px;padding:4px 9px;border:1px solid var(--rule);background:transparent;
  color:var(--muted);border-radius:999px;cursor:pointer;transition:.15s}
.fbtn:hover{border-color:var(--ink);color:var(--ink)}
.fbtn[aria-pressed="true"]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.fbtn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

/* ── 카드 스트림 ───────────────────────────────────────── */
.main{padding:28px 32px 220px;max-width:1000px}
@media(max-width:640px){.main{padding:20px 16px 240px}}
.axis-head{margin:34px 0 14px;padding-bottom:9px;border-bottom:1px solid var(--rule);
  display:flex;align-items:baseline;gap:11px;flex-wrap:wrap}
.axis-head:first-child{margin-top:0}
.axis-head h2{margin:0;font-family:"Gowun Batang",serif;font-size:19px;font-weight:700}
.axis-head p{margin:0;font-size:12.5px;color:var(--muted)}
.card{background:var(--card);border:1px solid var(--rule);border-radius:9px;padding:15px 17px;
  margin-bottom:11px;box-shadow:var(--shadow);border-left:3px solid var(--rule);transition:border-color .2s}
.card[data-v="ok"]{border-left-color:var(--accept)}
.card[data-v="no"]{border-left-color:var(--muted);opacity:.5}
.card[data-over="1"]{border-left-color:var(--warn)}
.card.drop{border-left-style:dashed;background:transparent}
.stamp{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px}
.stamp code{font-family:"IBM Plex Mono",monospace;font-size:11.5px;color:var(--muted);
  font-variant-numeric:tabular-nums;letter-spacing:.02em}
.tag{font-size:10.5px;padding:2px 7px;border-radius:4px;background:var(--chip);color:var(--muted);
  letter-spacing:.04em;font-weight:500}
.tag.hot{background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent)}
.why{font-size:12.5px;color:var(--muted);margin:0 0 10px}
.prose{font-family:"Gowun Batang",serif;font-size:15.5px;line-height:1.85;margin:0 0 4px;
  padding:9px 12px;background:var(--paper);border-radius:6px;overflow-x:auto}
.prose .ins{color:var(--accent);font-weight:700;border-bottom:2px solid var(--accent);padding-bottom:1px}
.en{font-family:"IBM Plex Sans KR",sans-serif;font-size:13.5px;color:var(--muted);
  padding:8px 12px;background:var(--paper);border-radius:6px;margin:0 0 4px;overflow-x:auto}
.budget{display:flex;align-items:center;gap:7px;font-family:"IBM Plex Mono",monospace;font-size:11px;
  color:var(--muted);font-variant-numeric:tabular-nums;margin:9px 0 0}
.budget b{color:var(--ink);font-weight:500}
.budget.over{color:var(--warn)}.budget.over b{color:var(--warn)}
.acts{display:flex;align-items:center;gap:7px;margin-top:11px;flex-wrap:wrap}
.acts input{font:inherit;font-family:"Gowun Batang",serif;font-size:14px;padding:5px 10px;width:120px;
  border:1px solid var(--rule);border-radius:6px;background:var(--paper);color:var(--ink)}
.acts input:focus-visible{outline:2px solid var(--accent);outline-offset:1px;border-color:var(--accent)}
.vbtn{font:inherit;font-size:12.5px;padding:5px 13px;border-radius:6px;border:1px solid var(--rule);
  background:transparent;color:var(--muted);cursor:pointer;transition:.15s}
.vbtn:hover{border-color:var(--ink);color:var(--ink)}
.vbtn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.vbtn[aria-pressed="true"]{color:var(--paper)}
.vbtn.yes[aria-pressed="true"]{background:var(--accept);border-color:var(--accept)}
.vbtn.no[aria-pressed="true"]{background:var(--muted);border-color:var(--muted)}
.empty{color:var(--muted);font-size:13px;padding:22px 0}

/* ── 하단 트레이 ───────────────────────────────────────── */
.tray{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:1px solid var(--rule);
  padding:13px 20px;box-shadow:0 -8px 24px -18px rgba(0,0,0,.5);z-index:9}
.tray-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:9px}
.tray-top strong{font-size:13px}
.tray-top span{font-family:"IBM Plex Mono",monospace;font-size:11.5px;color:var(--muted);
  font-variant-numeric:tabular-nums}
.tray textarea{width:100%;height:96px;font-family:"IBM Plex Mono",monospace;font-size:11px;line-height:1.5;
  border:1px solid var(--rule);border-radius:6px;padding:9px;background:var(--paper);color:var(--ink);resize:vertical}
.hint{font-size:11.5px;color:var(--muted);margin:7px 0 0}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>

<div class="wrap">
<aside class="rail">
  <div class="brand">이음말 감사<small>48권 · 480쪽 · 2,705줄</small></div>
  <div class="stat">
    <div class="stat-row"><span>판정한 자리</span><b id="s-done">0</b></div>
    <div class="meter"><i id="s-bar" style="width:0%"></i></div>
    <div class="stat-row"><span style="color:var(--accent)">축 1 · 장면 전환</span><b id="s-a1">0</b></div>
    <div class="stat-row"><span>축 2 · 한↔영 정합</span><b id="s-a2">0</b></div>
    <div class="stat-row"><span>필터가 버린 제안</span><b id="s-a0">0</b></div>
  </div>
  <div class="grp"><h3>축</h3><div class="filters" id="f-axis">
    <button class="fbtn" data-f="axis" data-v="all" aria-pressed="true">전체</button>
    <button class="fbtn" data-f="axis" data-v="1" aria-pressed="false">축 1</button>
    <button class="fbtn" data-f="axis" data-v="2" aria-pressed="false">축 2</button>
    <button class="fbtn" data-f="axis" data-v="0" aria-pressed="false">버린 제안</button>
  </div></div>
  <div class="grp"><h3>테마</h3><div class="filters" id="f-theme"></div></div>
  <div class="grp"><h3>상태</h3><div class="filters">
    <button class="fbtn" data-f="state" data-v="all" aria-pressed="true">전체</button>
    <button class="fbtn" data-f="state" data-v="todo" aria-pressed="false">미판정</button>
    <button class="fbtn" data-f="state" data-v="yes" aria-pressed="false">채택</button>
  </div></div>
  <p class="hint" style="margin-top:auto">고친 것만 트레이에 쌓입니다.<br>복사해서 채팅에 붙여넣으면 반영합니다.</p>
</aside>

<main class="main" id="stream"></main>
</div>

<div class="tray">
  <div class="tray-top"><strong>회신 트레이</strong><span id="t-count">0건</span>
    <button class="vbtn" id="t-all" type="button">전체 선택</button></div>
  <textarea id="t-out" readonly aria-label="회신 JSON"></textarea>
  <p class="hint">브라우저 보안상 자동 복사가 안 됩니다 — 위 칸을 클릭해 전체 선택(⌘A) 후 복사하세요.</p>
</div>

<script>
const DATA = ${JSON.stringify(data)};
const LABEL = ${JSON.stringify(LABEL)};
const KEY = "transition-review-" + (DATA.generatedAt||"").slice(0,16);
/* 프라이빗 창·사이트 데이터 차단에서는 접근 자체가 던진다 — 저장이 안 되는 것과 판이 죽는 것은 다르다. */
let state = {};
try { state = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { state = {}; }
const filt = { axis:"all", theme:"all", state:"all" };
const all = [...DATA.jumps, ...DATA.gaps, ...DATA.dropped];
const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

/* 테마 필터는 데이터에 실제로 있는 테마만 만든다 — 빈 버튼은 거짓말이다. */
const themes = [...new Set(all.map(r=>r.theme))].sort();
document.getElementById("f-theme").innerHTML =
  ['<button class="fbtn" data-f="theme" data-v="all" aria-pressed="true">전체</button>']
  .concat(themes.map(t=>\`<button class="fbtn" data-f="theme" data-v="\${t}" aria-pressed="false">\${LABEL[t]||t}</button>\`)).join("");

function save(){ try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

function cardHTML(r){
  const st = state[r.id] || {};
  const word = st.word !== undefined ? st.word : (r.add || "");
  if (r.axis === 1){
    const after = r.chars + (word||"").replace(/\\s/g,"").length;
    const over = after > 102;
    return \`<article class="card" data-id="\${r.id}" data-v="\${st.v||""}" data-over="\${over?1:0}">
      <div class="stamp"><code>\${r.book} · p\${r.page} · \${r.line}번째 줄</code>
        <span class="tag hot">축 1 장면 전환</span></div>
      <p class="why">\${esc(r.why||"")}</p>
      <p class="prose"><span class="ins">\${esc(word)}</span> \${esc(r.before)}</p>
      <p class="budget \${over?"over":""}">쪽 글자 <b>\${r.chars}</b> → <b>\${after}</b> / 102
        \${over?" · 예산 초과 — 이 자리는 손대지 않습니다":""} &nbsp;|&nbsp; 줄 <b>\${r.lines}</b>(변화 없음)</p>
      <div class="acts">
        <input type="text" value="\${esc(word)}" data-role="word" aria-label="이음말" placeholder="이음말">
        <button class="vbtn yes" data-role="yes" type="button" aria-pressed="\${st.v==="ok"}">채택</button>
        <button class="vbtn no" data-role="no" type="button" aria-pressed="\${st.v==="no"}">반려</button>
      </div></article>\`;
  }
  if (r.axis === 0){
    return \`<article class="card drop" data-id="\${r.id}" data-v="\${st.v||""}" data-over="0">
      <div class="stamp"><code>\${r.book} · p\${r.page} · \${r.line}번째 줄</code>
        <span class="tag">버림 · \${esc(r.reason)}</span></div>
      <p class="why">기계가 제안한 것: 「\${esc(r.add)}」 — \${esc(r.why||"")}</p>
      <p class="prose">\${esc(r.before)}</p>
      <div class="acts">
        <input type="text" value="\${esc(st.word||"")}" data-role="word" aria-label="그래도 넣을 이음말" placeholder="그래도 넣을 이음말">
        <button class="vbtn yes" data-role="yes" type="button" aria-pressed="\${st.v==="ok"}">되살린다</button>
        <button class="vbtn no" data-role="no" type="button" aria-pressed="\${st.v==="no"}">버린 게 맞다</button>
      </div></article>\`;
  }
  const koOnly = r.kind === "KO만";
  return \`<article class="card" data-id="\${r.id}" data-v="\${st.v||""}" data-over="0">
    <div class="stamp"><code>\${r.book} · p\${r.page} · \${r.line}번째 줄</code>
      <span class="tag">축 2 한↔영</span>
      <span class="tag \${koOnly?"hot":""}">\${koOnly?"영어가 「"+r.mark+"」를 흘림":"영어가 「"+r.mark+"」를 지어냄"}</span></div>
    <p class="prose">\${esc(r.ko)}</p>
    <p class="en">\${esc(r.en)}</p>
    <div class="acts">
      <input type="text" value="\${esc(st.word||"")}" data-role="word" aria-label="영어 수정안" placeholder="영어 수정안" style="width:280px;font-family:'IBM Plex Sans KR',sans-serif;font-size:13px">
      <button class="vbtn yes" data-role="yes" type="button" aria-pressed="\${st.v==="ok"}">고친다</button>
      <button class="vbtn no" data-role="no" type="button" aria-pressed="\${st.v==="no"}">그대로</button>
    </div></article>\`;
}

function visible(){
  return all.filter(r=>{
    if (filt.axis!=="all" && String(r.axis)!==filt.axis) return false;
    if (filt.theme!=="all" && r.theme!==filt.theme) return false;
    const v = (state[r.id]||{}).v;
    if (filt.state==="todo" && v) return false;
    if (filt.state==="yes" && v!=="ok") return false;
    return true;
  });
}

function render(){
  const rows = visible();
  const byAxis = {1:rows.filter(r=>r.axis===1), 2:rows.filter(r=>r.axis===2), 0:rows.filter(r=>r.axis===0)};
  let h = "";
  if (byAxis[1].length) h += \`<div class="axis-head"><h2>축 1 · 쪽 안 장면 전환</h2>
    <p>앞줄과 뒷줄이 다른 일인데 표지가 없는 자리 — 줄 머리에 이음말만 얹습니다</p></div>\` + byAxis[1].map(cardHTML).join("");
  if (byAxis[2].length) h += \`<div class="axis-head"><h2>축 2 · 한↔영 이음말 정합</h2>
    <p>한국어와 영어가 같은 줄에서 다른 이음말을 쓰거나 한쪽만 쓰는 자리</p></div>\` + byAxis[2].map(cardHTML).join("");
  if (byAxis[0].length) h += \`<div class="axis-head"><h2>필터가 버린 제안</h2>
    <p>기계가 냈지만 계약에 어긋나 자동으로 뺀 것 — 판단이 틀렸으면 되살립니다</p></div>\` + byAxis[0].map(cardHTML).join("");
  if (!h) h = '<p class="empty">이 조건에 걸리는 자리가 없습니다.</p>';
  document.getElementById("stream").innerHTML = h;
  stats();
}

function stats(){
  const done = all.filter(r=>(state[r.id]||{}).v).length;
  document.getElementById("s-done").textContent = done + " / " + all.length;
  document.getElementById("s-bar").style.width = (all.length? done/all.length*100:0) + "%";
  document.getElementById("s-a1").textContent = DATA.jumps.length;
  document.getElementById("s-a2").textContent = DATA.gaps.length;
  document.getElementById("s-a0").textContent = DATA.dropped.length;
  const picked = all.filter(r=>(state[r.id]||{}).v==="ok");
  document.getElementById("t-count").textContent = picked.length + "건";
  document.getElementById("t-out").value = picked.length ? JSON.stringify(picked.map(r=>{
    const st = state[r.id]||{};
    return r.axis===1
      ? { 축:1, 권:r.book, 쪽:r.page, 줄:r.line, 이음말: st.word!==undefined?st.word:r.add }
      : r.axis===2
        ? { 축:2, 권:r.book, 쪽:r.page, 줄:r.line, 종류:r.kind, 영어수정: st.word||"(AI가 정함)" }
        : { 축:"되살림", 권:r.book, 쪽:r.page, 줄:r.line, 이음말: st.word||r.add, 버린이유:r.reason };
  }), null, 1) : "";
}

document.addEventListener("click", e=>{
  const f = e.target.closest(".fbtn[data-f]");
  if (f){ filt[f.dataset.f] = f.dataset.v;
    f.parentElement.querySelectorAll(".fbtn").forEach(b=>b.setAttribute("aria-pressed", String(b===f)));
    render(); return; }
  const b = e.target.closest(".vbtn[data-role]");
  if (b){ const card = b.closest(".card"); const id = card.dataset.id;
    const v = b.dataset.role==="yes" ? "ok" : "no";
    state[id] = state[id] || {};
    state[id].v = state[id].v===v ? undefined : v;
    save();
    card.dataset.v = state[id].v || "";
    card.querySelectorAll(".vbtn").forEach(x=>x.setAttribute("aria-pressed",
      String(state[id].v === (x.dataset.role==="yes"?"ok":"no"))));
    stats(); return; }
  if (e.target.id==="t-all"){ const t=document.getElementById("t-out"); t.select(); }
});

document.addEventListener("input", e=>{
  const inp = e.target.closest('input[data-role="word"]');
  if (!inp) return;
  const card = inp.closest(".card"); const id = card.dataset.id;
  state[id] = state[id] || {}; state[id].word = inp.value; save();
  const r = all.find(x=>x.id===id);
  if (r && r.axis===1){
    const after = r.chars + inp.value.replace(/\\s/g,"").length;
    const over = after > 102;
    card.dataset.over = over ? 1 : 0;
    const bg = card.querySelector(".budget");
    bg.classList.toggle("over", over);
    bg.innerHTML = \`쪽 글자 <b>\${r.chars}</b> → <b>\${after}</b> / 102\` +
      (over ? " · 예산 초과 — 이 자리는 손대지 않습니다" : "") + \` &nbsp;|&nbsp; 줄 <b>\${r.lines}</b>(변화 없음)\`;
    card.querySelector(".prose").innerHTML = \`<span class="ins">\${esc(inp.value)}</span> \${esc(r.before)}\`;
  }
  stats();
});

render();
</script>`;

writeFileSync(outPath, html);
console.log(`편집판 → ${outPath}  (축1 ${jumps.length} · 축2 ${gaps.length})`);
