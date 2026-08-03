/**
 * card_review_sheet.ts — 카드 배경 검수 시트를 만든다(자체 완결 HTML).
 *
 * 왜: 배경 재생성은 "굽고 → 사람이 보고 → 반려된 장만 지시를 붙여 다시 굽는" 루프다.
 *   그 루프에서 사람 쪽 비용이 전부였다 — 어떤 id가 왜 틀렸는지 손으로 받아 적어야 했다.
 *   이 시트는 카드마다 통과/다시를 누르고 사유를 고르면 **`id :: 사유 :: 메모` 한 덩어리로 복사**해
 *   준다. 그대로 붙여넣으면 `gen_card_backgrounds.ts`의 NOTES 표로 옮겨 그 장만 다시 굽는다.
 *
 * 사용: node scripts/card_review_sheet.ts <id목록파일> <출력.html> ["제목"]
 *   예:  node scripts/card_review_sheet.ts batch1.txt /tmp/review1.html "배치 1 — 모험·마법사 탑"
 *
 * 입력 목록의 각 id는 `{id}.webp`(지금)와 `{id}.new.webp`(새로)를 나란히 보여준다.
 * 새 파일이 없으면 "미생성"으로 흐리게 표시한다.
 */
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CARDS = resolve(ROOT, "public/assets/choice-cards");
const PALETTE = resolve(ROOT, "supabase/functions/_shared/prompts/companionPalette.ts");
const THUMB_PX = 248;

const [listPath, outPath, titleArg] = process.argv.slice(2);
if (!listPath || !outPath) {
  console.log("사용법: node scripts/card_review_sheet.ts <id목록파일> <출력.html> [\"제목\"]");
  process.exit(1);
}
const ids = readFileSync(listPath, "utf8").split("\n").map((s) => s.trim()).filter(Boolean);
const title = titleArg ?? "카드 배경 검수";

/**
 * 표시 저장 키에 붙이는 빌드 도장 — 그림이 바뀌면 표시를 새로 시작한다.
 *
 * 왜: 반려된 장을 다시 구운 뒤 시트를 다시 만들면, 브라우저에 남은 옛 표시가 **이미 고친 카드에**
 *   "다시"를 그대로 붙여 놓는다(실제 발생). 검수 중 새로고침은 유지하되, 그림이 바뀌면 초기화한다.
 */
const stamp = ids.reduce((h, id) => {
  const p = resolve(CARDS, `${id}.new.webp`);
  const t = existsSync(p) ? Math.floor(statSync(p).mtimeMs / 1000) : 0;
  return (h * 31 + t) >>> 0;
}, 7).toString(36);

// ── 카드 문구 (팔레트가 진실) ─────────────────────────────────────────────────
const src = readFileSync(PALETTE, "utf8");
const DISPLAY = new Map<string, string>();
for (const m of src.matchAll(/"?id"?:\s*"([a-z]+\.[^"]+)"/g)) {
  const win = src.slice(m.index!, m.index! + 700);
  const d = win.match(/"?display"?:\s*"((?:[^"\\]|\\.)*)"/);
  if (d && !DISPLAY.has(m[1])) DISPLAY.set(m[1], d[1]);
}
for (const m of src.matchAll(/sol\("([a-z]+)",\s*(\d+),\s*([01]),\s*"((?:[^"\\]|\\.)*)"/g)) {
  DISPLAY.set(`${m[1]}.cs${m[2]}.s${m[3]}`, m[4]);
}

// ── 썸네일 ────────────────────────────────────────────────────────────────────
const tmp = mkdtempSync(resolve(tmpdir(), "cardreview-"));
const thumb = (path: string): string => {
  if (!existsSync(path)) return "";
  const png = resolve(tmp, "t.png"), webp = resolve(tmp, "t.webp");
  execFileSync("dwebp", ["-quiet", path, "-o", png]);
  execFileSync("cwebp", ["-quiet", "-q", "66", "-resize", String(THUMB_PX), String(THUMB_PX), png, "-o", webp]);
  return `data:image/webp;base64,${readFileSync(webp).toString("base64")}`;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const moment = (id: string) =>
  /\.explore\./.test(id) ? "Q2 장소를 처음 살핀다"
  : /\.obstacle\./.test(id) ? "Q5 사고가 난다"
  : /\.mid\d\./.test(id) ? "Q6 앞으로 나아간다"
  : /\.cs\d+\.s\d$/.test(id) ? "Q7 큰 위기"
  : /\.rest\d\./.test(id) ? "Q9 한숨 돌린다"
  : "Q10 작별";
/** 세계별 Q7 위기 세트 [A분기, B분기] — companionPalette.ts의 crisisSingle. cs 카드를 제 세계로 되돌린다. */
const CRISIS: Record<string, [number, number]> = {
  "adventure.0": [4, 5], "adventure.1": [7, 6], "adventure.2": [8, 9], "adventure.3": [10, 11],
  "magic.0": [4, 5], "magic.1": [6, 7], "magic.2": [8, 9], "magic.3": [10, 11],
  "family.0": [4, 5], "family.1": [6, 7], "family.2": [8, 9], "family.3": [10, 11],
  "friendship.0": [5, 4], "friendship.1": [6, 7], "friendship.2": [8, 9], "friendship.3": [10, 11],
  "growth.0": [16, 17], "growth.1": [18, 19], "growth.2": [20, 21], "growth.3": [22, 23],
  "nature.0": [4, 5], "nature.1": [6, 7], "nature.2": [8, 9], "nature.3": [10, 11],
};
const PLACE: Record<string, string> = {
  "adventure.0": "숲속 산책길", "adventure.1": "시냇가", "adventure.2": "초록 언덕", "adventure.3": "깜깜 동굴",
  "magic.0": "마법 숲", "magic.1": "마법사 탑", "magic.2": "반짝 연못", "magic.3": "하늘 사탕성",
  "family.0": "거실 소파", "family.1": "고소한 부엌", "family.2": "마당 그네", "family.3": "포근한 침대",
  "friendship.0": "놀이터", "friendship.1": "나무 아지트", "friendship.2": "잔디 운동장", "friendship.3": "소풍 언덕",
  "growth.0": "도서관", "growth.1": "작은 무대", "growth.2": "미술 교실", "growth.3": "자전거 동산",
  "nature.0": "시냇가", "nature.1": "꽃밭", "nature.2": "큰 나무", "nature.3": "단풍 언덕",
};
const worldOf = (id: string) => {
  const ep = id.match(/^([a-z]+)\.ep(\d)\./) ?? id.match(/^([a-z]+)\.explore\.(\d)\./);
  if (ep) return `${ep[1]}.${ep[2]}`;
  const cs = id.match(/^([a-z]+)\.cs(\d+)\.s\d$/);
  if (cs) {
    const n = Number(cs[2]);
    for (let s = 0; s < 4; s++) {
      const pair = CRISIS[`${cs[1]}.${s}`];
      if (pair && (pair[0] === n || pair[1] === n)) return `${cs[1]}.${s}`;
    }
  }
  return id.split(".")[0];
};

/** 반려 사유 — 고르면 그대로 재생성 지시가 된다. */
const REASONS = [
  ["동작", "문구가 말하는 동작을 안 하고 있다"],
  ["장소", "이 순간에 있어야 할 곳이 아니다"],
  ["테두리", "인물이 흰 테두리로 오려져 배경에 안 녹았다"],
  ["소품", "들고 있어야 할 것·동료가 빠졌다"],
  ["복잡", "배경이 요란해서 뭘 고르는지 안 읽힌다"],
  ["색", "너무 어둡거나 밝다"],
];

const cardsHtml = ids.map((id) => {
  const before = thumb(resolve(CARDS, `${id}.webp`));
  const after = thumb(resolve(CARDS, `${id}.new.webp`));
  const chips = REASONS.map(([k]) => `<button type="button" class="chip" data-r="${k}">${k}</button>`).join("");
  return `<article class="pc" data-id="${esc(id)}" data-state="ok">
    <div class="row">
      <figure class="b"><img src="${before}" alt="지금" loading="lazy"><figcaption>지금</figcaption></figure>
      <figure class="a"><img src="${after || before}" alt="새로" class="${after ? "" : "missing"}" loading="lazy">
        <figcaption>${after ? "새로" : "미생성"}</figcaption></figure>
    </div>
    <div class="meta">
      <div class="cid">${esc(id)}</div>
      <div class="lbl">${esc(DISPLAY.get(id) ?? "")}</div>
      <div class="mom">${moment(id)}</div>
    </div>
    <div class="ctl">
      <button type="button" class="tg ok" data-set="ok">통과</button>
      <button type="button" class="tg no" data-set="redo">다시</button>
    </div>
    <div class="fix">
      <div class="chips">${chips}</div>
      <input class="memo" type="text" placeholder="무엇이 어떻게 되어야 하는지 한 줄 (선택)">
    </div>
  </article>`;
}).join("\n");

const groups = new Map<string, string[]>();
for (const id of ids) {
  const w = worldOf(id);
  if (!groups.has(w)) groups.set(w, []);
  groups.get(w)!.push(id);
}

const HTML = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--paper:#F6F7F4;--panel:#fff;--ink:#22272B;--ink2:#585F66;--ink3:#878E95;--line:#E2E5DF;--line2:#EFF1ED;
 --ok:#2F7D5C;--ok-bg:#E6F1EA;--no:#D65F35;--no-bg:#FBEDE7;
 --shadow:0 1px 2px rgba(34,39,43,.05),0 8px 24px -16px rgba(34,39,43,.28);
 --mono:ui-monospace,SFMono-Regular,Menlo,monospace;
 --sans:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard",system-ui,sans-serif}
@media (prefers-color-scheme:dark){:root{--paper:#14171A;--panel:#1B1F23;--ink:#E6E9E5;--ink2:#A5ACB2;--ink3:#767D84;
 --line:#2B3136;--line2:#232830;--ok:#6FBF97;--ok-bg:#16271F;--no:#F0865C;--no-bg:#33211A;
 --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px -16px rgba(0,0,0,.7)}}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:15px;line-height:1.6;
 -webkit-font-smoothing:antialiased;padding-bottom:88px}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
header.top{padding:44px 0 26px;border-bottom:1px solid var(--line)}
.eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink3)}
h1{font-size:26px;margin:9px 0 10px;letter-spacing:-.015em}
.lede{color:var(--ink2);max-width:64ch}
.how{margin:18px 0 0;background:var(--panel);border:1px solid var(--line);border-radius:11px;padding:13px 15px;box-shadow:var(--shadow)}
.how ol{margin:0;padding-left:19px;font-size:13.4px;color:var(--ink2)}
.how li{margin:2px 0}
.how b{color:var(--ink);font-weight:400}
.legend{display:flex;flex-wrap:wrap;gap:6px 9px;margin-top:11px;font-size:12.3px;color:var(--ink3)}
.legend span b{font-family:var(--mono);color:var(--ink2);font-weight:400}
h2.wh{margin:30px 0 12px;font-size:16.5px;display:flex;gap:10px;align-items:baseline}
h2.wh span{font-family:var(--mono);font-size:11.5px;color:var(--ink3)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(318px,1fr));gap:14px}
.pc{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px;box-shadow:var(--shadow)}
.pc[data-state=redo]{border-color:var(--no);background:var(--no-bg)}
.row{display:grid;grid-template-columns:1fr 1fr;gap:9px}
figure{margin:0}
.row img{width:100%;border-radius:8px;display:block;background:var(--line2)}
.row img.missing{opacity:.28;filter:grayscale(1)}
figcaption{font-family:var(--mono);font-size:9.5px;letter-spacing:.06em;text-align:center;margin-top:5px}
.b figcaption{color:var(--ink3)} .a figcaption{color:var(--ok)}
.meta{margin-top:10px;padding-top:9px;border-top:1px solid var(--line2)}
.cid{font-family:var(--mono);font-size:10px;color:var(--ink3);word-break:break-all}
.lbl{font-size:13.2px;margin-top:2px}
.mom{font-size:11.5px;color:var(--ink3)}
.ctl{display:flex;gap:6px;margin-top:10px}
.tg{flex:1;font-family:var(--mono);font-size:12px;padding:7px 0;border-radius:8px;border:1px solid var(--line);
 background:transparent;color:var(--ink3);cursor:pointer}
.pc[data-state=ok] .tg.ok{background:var(--ok-bg);border-color:var(--ok);color:var(--ok)}
.pc[data-state=redo] .tg.no{background:var(--no);border-color:var(--no);color:#fff}
.tg:focus-visible{outline:2px solid var(--no);outline-offset:2px}
.fix{display:none;margin-top:9px}
.pc[data-state=redo] .fix{display:block}
.chips{display:flex;flex-wrap:wrap;gap:5px}
.chip{font-family:var(--mono);font-size:11px;padding:3px 9px;border-radius:20px;border:1px solid var(--line);
 background:var(--panel);color:var(--ink2);cursor:pointer}
.chip[aria-pressed=true]{background:var(--no);border-color:var(--no);color:#fff}
.memo{width:100%;margin-top:7px;padding:7px 10px;border-radius:8px;border:1px solid var(--line);
 background:var(--panel);color:var(--ink);font-family:var(--sans);font-size:13px}
.memo:focus{outline:2px solid var(--no);outline-offset:1px}
/* 반려 목록 출력 — 아티팩트는 iframe 안이라 클립보드 API가 막힐 수 있다(실제 발생).
   그래서 복사에 기대지 않고 **전체 선택된 텍스트 칸**을 띄운다. 이건 어디서든 된다. */
.out{position:fixed;left:0;right:0;bottom:56px;background:var(--panel);border-top:1px solid var(--line);
 padding:12px 20px 14px;z-index:21;box-shadow:0 -8px 24px -18px rgba(0,0,0,.5)}
.out p{margin:0 0 7px;font-size:12.6px;color:var(--ink2)}
.out p b{font-family:var(--mono);color:var(--ink)}
.out textarea{width:100%;font-family:var(--mono);font-size:12px;line-height:1.55;padding:9px 11px;
 border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink);resize:vertical}
.dock{position:fixed;left:0;right:0;bottom:0;background:var(--panel);border-top:1px solid var(--line);
 padding:11px 20px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;z-index:20;
 box-shadow:0 -8px 24px -18px rgba(0,0,0,.5)}
.dock .s{font-family:var(--mono);font-size:13px;font-variant-numeric:tabular-nums}
.dock .s b{font-weight:400;font-size:17px}
.dock .s.no b{color:var(--no)} .dock .s.ok b{color:var(--ok)}
.sp{flex:1}
.btn{font-family:var(--mono);font-size:11.5px;letter-spacing:.05em;padding:8px 14px;border-radius:8px;
 border:1px solid var(--line);background:var(--panel);color:var(--ink2);cursor:pointer}
.btn.pri{background:var(--no);border-color:var(--no);color:#fff}
.btn:focus-visible{outline:2px solid var(--no);outline-offset:2px}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body>
<div class="wrap">
<header class="top">
  <span class="eyebrow">Little Tale · 카드 배경 검수</span>
  <h1>${esc(title)}</h1>
  <p class="lede">왼쪽이 지금, 오른쪽이 새로 구운 것. <b>기본값은 통과</b>라서 이상한 것만 손대면 된다.</p>
  <div class="how">
    <ol>
      <li>이상한 카드에서 <b>다시</b>를 누른다</li>
      <li>이유 칩을 고르고, 필요하면 <b>어떻게 되어야 하는지 한 줄</b> 적는다</li>
      <li>맨 아래 <b>반려 목록 복사</b>를 누르고 그대로 붙여넣는다 — 그 장만 다시 굽는다</li>
    </ol>
    <div class="legend">${REASONS.map(([k, v]) => `<span><b>${k}</b> ${v}</span>`).join("")}</div>
  </div>
</header>
${[...groups.entries()].map(([w, list]) => {
  const tiles = list.map((id) => {
    const start = cardsHtml.indexOf(`<article class="pc" data-id="${id}"`);
    const end = cardsHtml.indexOf("</article>", start) + "</article>".length;
    return cardsHtml.slice(start, end);
  }).join("");
  return `<h2 class="wh">${PLACE[w] ?? w}<span>${w} · ${list.length}장</span></h2><div class="grid">${tiles}</div>`;
}).join("\n")}
</div>
<div class="out" id="out" hidden>
  <p>아래 칸이 이미 전체 선택돼 있다 — <b>⌘C</b>(윈도우는 Ctrl+C)로 복사하면 된다.</p>
  <textarea id="outtext" readonly rows="6"></textarea>
</div>
<div class="dock">
  <span class="s ok">통과 <b id="nok">0</b></span>
  <span class="s no">다시 <b id="nno">0</b></span>
  <span class="sp"></span>
  <button class="btn" id="reset">전부 통과로</button>
  <button class="btn pri" id="copy">반려 목록 꺼내기</button>
</div>
<script>
(function(){
  var KEY = 'cardreview:' + ${JSON.stringify(title)} + ':' + ${JSON.stringify(stamp)};
  var cards = Array.prototype.slice.call(document.querySelectorAll('.pc'));
  function state(){
    var out = {};
    cards.forEach(function(c){
      var chips = Array.prototype.slice.call(c.querySelectorAll('.chip[aria-pressed=true]')).map(function(b){return b.dataset.r;});
      out[c.dataset.id] = { s: c.dataset.state, r: chips, m: c.querySelector('.memo').value };
    });
    return out;
  }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(state())); } catch(e){} }
  function load(){
    var raw; try { raw = localStorage.getItem(KEY); } catch(e){ return; }
    if (!raw) return;
    var d; try { d = JSON.parse(raw); } catch(e){ return; }
    cards.forEach(function(c){
      var v = d[c.dataset.id]; if (!v) return;
      c.dataset.state = v.s || 'ok';
      c.querySelector('.memo').value = v.m || '';
      (v.r || []).forEach(function(r){
        var b = c.querySelector('.chip[data-r="' + r + '"]'); if (b) b.setAttribute('aria-pressed','true');
      });
    });
  }
  function refresh(){
    var no = cards.filter(function(c){ return c.dataset.state === 'redo'; }).length;
    document.getElementById('nno').textContent = no;
    document.getElementById('nok').textContent = cards.length - no;
    save();
  }
  cards.forEach(function(c){
    c.querySelectorAll('.tg').forEach(function(b){
      b.addEventListener('click', function(){ c.dataset.state = b.dataset.set; refresh(); });
    });
    c.querySelectorAll('.chip').forEach(function(b){
      b.addEventListener('click', function(){
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        if (c.dataset.state !== 'redo') { c.dataset.state = 'redo'; }
        refresh();
      });
    });
    c.querySelector('.memo').addEventListener('input', save);
  });
  document.getElementById('reset').addEventListener('click', function(){
    cards.forEach(function(c){
      c.dataset.state = 'ok'; c.querySelector('.memo').value = '';
      c.querySelectorAll('.chip').forEach(function(b){ b.setAttribute('aria-pressed','false'); });
    });
    refresh();
  });
  document.getElementById('copy').addEventListener('click', function(){
    var lines = cards.filter(function(c){ return c.dataset.state === 'redo'; }).map(function(c){
      var chips = Array.prototype.slice.call(c.querySelectorAll('.chip[aria-pressed=true]')).map(function(b){return b.dataset.r;});
      var memo = c.querySelector('.memo').value.trim();
      return c.dataset.id + ' :: ' + (chips.join(',') || '-') + (memo ? ' :: ' + memo : '');
    });
    var text = lines.length ? lines.join('\\n') : '반려 없음 — 전부 통과';
    // 아티팩트는 iframe 안이라 클립보드 API가 막힐 수 있다. 그래서 칸을 띄우고 전체 선택해 둔다 —
    // 클립보드가 되면 덤으로 복사까지 되고, 안 되면 사용자가 ⌘C만 누르면 된다.
    var box = document.getElementById('out'), ta = document.getElementById('outtext');
    ta.value = text; box.hidden = false;
    ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function(){
        var p = box.querySelector('p');
        p.innerHTML = '복사했다 — 그대로 붙여넣으면 된다. (안 됐으면 아래 칸에서 <b>⌘C</b>)';
      }, function(){});
    }
  });
  load(); refresh();
})();
</script></body></html>`;

writeFileSync(outPath, HTML);
rmSync(tmp, { recursive: true, force: true });
console.log(`검수 시트 ${ids.length}장 → ${outPath} (${(HTML.length / 1048576).toFixed(2)}MB)`);
