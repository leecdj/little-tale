/**
 * gen_contact_sheet.mjs — 구운 책 한 권을 **한 장에 나란히** 놓는 판정지.
 *
 * ## 왜 이 도구인가 (편집장 결정 2026-08-22)
 * 이식 결정에서 **E(굽기 전 보드 승인)를 «안 함»으로 정했다.** 그래서 그림 품질의 판정 지점은
 * **구운 뒤 이 시트 하나뿐**이다. 릴스 쪽이 먼저 배운 것과 같다 — 드리프트는 컷 하나만 보면
 * 안 보이고 **나란히 놓아야** 보인다(`little-tale-marketing/scripts/cast-sheet.py`).
 * 「확인하라」는 지시로는 안 지켜지므로 판정 파일을 손에 쥐여 준다.
 *
 * ## 프로덕션과 같은 그림을 보여준다
 * 프로덕션은 흰 액자를 **브라우저에서 잘라내고**(`src/lib/fullBleedCrop.ts`) 저장한다.
 * 파일럿 렌더는 원본이라, 안 자르면 시트가 **아이가 볼 화면과 다른 것**을 보여 준다
 * (2026-08-22 실사고: 편집장이 시트에서 흰 엣지를 지적했는데 라이브엔 없는 것이었다).
 * 판정 로직은 새로 쓰지 않고 리포의 순수 함수 `detectBorderInset`을 그대로 부른다 —
 * 바뀌는 건 픽셀을 어디서 읽느냐뿐이다(Canvas → sips가 뽑은 BMP).
 *
 * ## 사용
 *   node scripts/gen_contact_sheet.mjs <렌더폴더> --out sheet.html [--compare <이전폴더>] [--title "..."]
 *   렌더폴더 = pilot_scene_spec_render.ts 산출물(pNN.png · pNN.prompt.txt · rows.json)
 *   --compare 를 주면 **왼쪽 이전 / 오른쪽 이번**으로 나란히 놓는다(전후 대조).
 *
 * ⚠️ macOS 전용 — 이미지 변환에 `sips`를 쓴다(외부 의존 0을 위해 일부러 골랐다).
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { detectBorderInset, WHITE_MIN } from "../supabase/functions/_shared/imageBorderDetect.ts";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--"));
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const out = flag("out");
const compare = flag("compare");
if (!dir || !out) {
  console.error("사용: node scripts/gen_contact_sheet.mjs <렌더폴더> --out sheet.html [--compare <폴더>] [--title ...]");
  process.exit(1);
}

const ROLE = ["무대 도착", "놀이", "발견", "곤경", "결심·조력자", "이동", "걸림돌", "본무대",
  "위기", "착지", "절정", "축하", "회수", "되짚기", "작별"];
const pad = (n) => String(n).padStart(2, "0");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const sips = (...a) => execFileSync("sips", a, { stdio: ["ignore", "pipe", "pipe"] }).toString();

const TMP = mkdtempSync(join(tmpdir(), "contact-"));

/** 무압축 BMP 파서 — sips가 내는 형식만 다룬다. */
function readBmp(path) {
  const b = readFileSync(path);
  const off = b.readUInt32LE(10), width = b.readInt32LE(18), hRaw = b.readInt32LE(22);
  const height = Math.abs(hRaw), bytes = b.readUInt16LE(28) / 8;
  const rowSize = Math.floor((bytes * 8 * width + 31) / 32) * 4;
  const at = (x, y) => {
    const row = hRaw > 0 ? height - 1 - y : y;
    const i = off + row * rowSize + x * bytes;
    return [b[i + 2], b[i + 1], b[i]];
  };
  return { width, height, at };
}

/** 프로덕션과 같은 규칙으로 흰 액자를 잘라 data URI로. 자를 게 없으면 그냥 축소한다. */
function thumb(png, tag) {
  const bmp = `${TMP}/${tag}.bmp`;
  const jpg = `${TMP}/${tag}.jpg`;
  sips("-Z", "512", "-s", "format", "bmp", png, "--out", bmp);
  const { width, height, at } = readBmp(bmp);
  const isWhite = (x, y) => { const [r, g, b] = at(x, y); return r >= WHITE_MIN && g >= WHITE_MIN && b >= WHITE_MIN; };
  const insetSmall = detectBorderInset(width, height, isWhite);
  if (insetSmall > 0) {
    const full = Number(sips("-g", "pixelWidth", png).match(/pixelWidth:\s*(\d+)/)[1]);
    const side = full - Math.round(insetSmall * (full / width)) * 2;
    sips("-c", String(side), String(side), png, "--out", jpg);
    sips("-Z", "520", "-s", "format", "jpeg", "-s", "formatOptions", "72", jpg, "--out", jpg);
    cropped.push(tag);
  } else {
    sips("-Z", "520", "-s", "format", "jpeg", "-s", "formatOptions", "72", png, "--out", jpg);
  }
  return `data:image/jpeg;base64,${readFileSync(jpg).toString("base64")}`;
}
const cropped = [];

/** 프롬프트 파일에서 «모델이 실제로 받은 지시»를 뽑는다 — 그림과 지시를 같이 봐야 판정이 된다. */
function direction(root, page) {
  const f = `${root}/p${pad(page)}.prompt.txt`;
  if (!existsSync(f)) return {};
  const t = readFileSync(f, "utf8");
  const cast = t.split("\n").filter((l) => /^\d\. .+ — expression: /.test(l)).map((l) => {
    const m = l.match(/^\d\. (.+?) \((main character|side character)[^)]*\) — expression: (.+)$/);
    if (!m) return null;
    const parts = m[3].split(" — ");
    return { name: m[1], side: m[2] === "side character", expression: parts[0], action: parts.slice(1).join(" — ") };
  }).filter(Boolean);
  const grab = (re) => (t.match(re) ?? [])[1]?.trim();
  return {
    cast,
    camera: grab(/CAMERA — THIS PAGE ONLY\n=+\n([\s\S]+?)\nThese proportions/),
    moment: grab(/MOMENT — WHICH INSTANT OF THIS PAGE\n=+\n(.+)/),
    extras: t.split("\n").filter((l) => /^\d\. .+ — the /.test(l) && !/expression:/.test(l)).map((l) => l.replace(/^\d\.\s*/, "")),
  };
}

const rows = JSON.parse(readFileSync(`${dir}/rows.json`, "utf8"));
const title = flag("title") ?? `${rows.title ?? "책"} — ${rows.theme} ${rows.pick === "B" ? "B" : "A"}분기`;

const frames = rows.rows.map((r) => {
  const png = `${dir}/p${pad(r.page)}.png`;
  if (!existsSync(png)) return "";
  const d = direction(dir, r.page);
  const before = compare && existsSync(`${compare}/p${pad(r.page)}.png`)
    ? `<figure><span class="badge b1">이전</span><img src="${thumb(`${compare}/p${pad(r.page)}.png`, `b${r.page}`)}" alt="${r.page}쪽 이전"></figure>` : "";
  const castHtml = (d.cast ?? []).map((c) => `
      <div class="actor${c.side ? " side" : ""}"><span class="who">${esc(c.name)}${c.side ? " · 조연" : ""}</span>
        <span class="dir">${esc(c.expression)}</span>${c.action ? `<span class="dir act">${esc(c.action)}</span>` : ""}</div>`).join("");
  return `
  <section class="pair" id="p${r.page}">
    <div class="phead"><span class="pn">${r.page}</span><span class="role">${ROLE[r.page - 1]}</span>
      <span class="prose">${esc(r.action)}</span></div>
    <div class="two${before ? "" : " single"}">${before}
      <figure><span class="badge b2">${before ? "이번" : "렌더"}</span><img src="${thumb(png, `a${r.page}`)}" alt="${r.page}쪽"></figure>
    </div>
    <div class="cast">${castHtml}</div>
    ${d.extras?.length ? `<div class="extras">조역 — ${esc(d.extras.map((e) => e.split(" — ")[0]).join(", "))}</div>` : ""}
    ${d.moment ? `<div class="moment">순간 · ${esc(d.moment)}</div>` : ""}
  </section>`;
}).join("");

const html = `<meta charset="utf-8">
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Mono:wght@400&family=Noto+Sans+KR:wght@400;500;700&display=swap">
<style>
:root{--bg:#E8E6E1;--sheet:#FBFAF8;--ink:#1B1917;--sub:#6B6560;--line:#D4D0C9;
  --now:#0E6E6B;--was:#8A7FA8;--slab:#171513;--slab-ink:#F0EDE8;--flag:#B5451B}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){
  --bg:#141210;--sheet:#1E1B18;--ink:#EFEBE5;--sub:#9C948B;--line:#332E29;
  --now:#4FB3AC;--was:#B0A3D4;--slab:#0A0908;--slab-ink:#EFEBE5;--flag:#E58A63}}
:root[data-theme="dark"]{--bg:#141210;--sheet:#1E1B18;--ink:#EFEBE5;--sub:#9C948B;--line:#332E29;
  --now:#4FB3AC;--was:#B0A3D4;--slab:#0A0908;--slab-ink:#EFEBE5;--flag:#E58A63}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Noto Sans KR",system-ui,sans-serif;font-size:14px;line-height:1.65}
.wrap{max-width:1100px;margin:0 auto;padding:28px 16px 60px}
.slate{background:var(--slab);color:var(--slab-ink);border-radius:3px;padding:20px 22px;margin-bottom:18px}
.slate h1{font-family:"Gowun Batang",serif;font-size:26px;margin:0 0 6px;font-weight:700;text-wrap:balance}
.slate p{margin:0;font-size:13px;color:#A79E95;max-width:66ch}
.pair{background:var(--sheet);border:1px solid var(--line);border-radius:3px;padding:12px 14px;margin-bottom:12px}
.phead{display:flex;align-items:baseline;gap:9px;margin-bottom:9px;flex-wrap:wrap}
.pn{font-family:"IBM Plex Mono",monospace;font-size:16px;color:var(--now)}
.role{font-weight:700;font-size:14px}
.phead .prose{flex:1 1 100%;font-size:12.5px;color:var(--sub);line-height:1.55}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.two.single{grid-template-columns:1fr;max-width:520px}
.two figure{margin:0;position:relative}
.two img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:2px;background:var(--line);display:block}
.badge{position:absolute;top:6px;left:6px;font-size:10px;font-weight:700;letter-spacing:.08em;padding:2px 7px;border-radius:2px;color:#fff}
.badge.b1{background:var(--was)}.badge.b2{background:var(--now)}
.cast{display:flex;flex-wrap:wrap;gap:14px;margin-top:9px;padding-top:8px;border-top:1px dashed var(--line)}
.actor{display:flex;flex-direction:column;gap:1px;max-width:46%}
.who{font-size:11px;font-weight:700;color:var(--sub)}.actor.side .who{color:var(--now)}
.dir{font-family:"IBM Plex Mono",monospace;font-size:11px;line-height:1.5}
.dir.act{color:var(--sub)}
.extras{margin-top:7px;font-size:12px;color:var(--now);font-weight:500}
.moment{margin-top:6px;font-size:11.5px;color:var(--flag);line-height:1.5}
@media (max-width:640px){.two{grid-template-columns:1fr}.actor{max-width:100%}}
</style>
<div class="wrap">
  <header class="slate">
    <h1>${esc(title)}</h1>
    <p>한 장씩 보면 다 그럴듯하다 — <b>나란히 놓아야</b> 조연이 쪽마다 다른 얼굴인지, 같은 그림이 반복되는지가 보인다.
       쪽 아래는 <b>모델이 실제로 받은 지시</b>다. 흰 액자는 프로덕션과 같은 규칙으로 잘라 뒀다(아이가 볼 화면과 같은 그림).</p>
  </header>
  ${frames}
</div>`;

writeFileSync(out, html);
rmSync(TMP, { recursive: true, force: true });
console.log(`시트 생성: ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
if (cropped.length) console.log(`  흰 액자 제거 ${cropped.length}장 — 프로덕션과 같은 판정`);
