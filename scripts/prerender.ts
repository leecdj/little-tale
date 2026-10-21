// scripts/prerender.ts — 공개 쪽을 빌드 때 HTML로 굽는다(`npm run build` 마지막 단계).
//
// [2026-10-21 편집장 «구글·네이버 site: 결과 0건 — 로봇이 받는 본문이 51자, 모든 주소가 같은 index.html»]
//
// 하는 일
//   1. `vite build --ssr`로 만든 `dist-prerender/entry-prerender.js`(= 같은 <App />)를 jsdom 위에서 쪽마다 그린다.
//   2. dist/index.html(클라이언트 셸)을 틀로 삼아 쪽마다 머리(seoPages.ts)를 갈고 #root 안에 본문을 넣어
//      dist/<쪽>/index.html 로 쓴다. `/`는 dist/index.html 을 덮어쓴다.
//   3. 굽지 않은 주소(로그인·책장·결제·없는 주소…)가 받는 셸은 dist/spa.html — noindex, canonical 없음.
//      vercel.json 의 마지막 rewrite 가 이 파일을 가리킨다.
//
// 🔴 로봇에게만 다른 HTML을 주지 않는다 — 사람도 같은 파일을 받고, 브라우저에선 main.tsx 의 createRoot 가
//    이 본문을 지우고 처음부터 다시 그린다(종전 스플래시와 같은 자리). 그래서 JS가 뜬 뒤 화면은 굽기 전과 같다.
// 🔴 굽는 동안 네트워크 0 — 계측(funnel)·Supabase 호출이 운영 DB에 찍히지 않게 fetch/XHR/WebSocket 을 막는다.
//    effect 는 서버 렌더에서 돌지 않으므로 정상이면 시도조차 없다. 시도가 있으면 빌드를 실패시킨다(조용히 넘기지 않는다).
// ⚠️ `/`의 본문은 «꼬리표 없이 밖에서 온 손님»의 판(landingVariant 기본)이다. `?lp=`가 붙었거나 사이트 안에서
//    새로고침한 손님은 판이 다를 수 있어, 그때는 구운 본문을 숨기고 종전 스플래시를 보인다(아래 PRE_OFF_SCRIPT).
//    랜딩 실험(experiments.ts)을 켜면 같은 이유로 그 조건을 여기에 더해야 한다.
// React 운영 빌드로 굽는다(개발 빌드는 «useLayoutEffect does nothing on the server» 경고를 수십 줄 찍는다 — 브라우저 동작과 무관).
process.env.NODE_ENV = "production";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import { SEO_PAGES, SITE_ORIGIN, headTags, type SeoPage } from "../src/lib/seoPages.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const SSR_DIR = join(ROOT, "dist-prerender");

const template = readFileSync(join(DIST, "index.html"), "utf8");

// ── 브라우저 흉내(jsdom) ─────────────────────────────────────────────────────
const dom = new JSDOM(template, { url: SITE_ORIGIN + "/", pretendToBeVisual: true });
const w = dom.window as unknown as Window & typeof globalThis;
// 한국 손님 기준으로 굽는다 — 기기 언어 띠(«English version»)는 어차피 마운트 뒤에만 뜬다.
Object.defineProperty(w.navigator, "language", { get: () => "ko-KR" });
Object.defineProperty(w.navigator, "languages", { get: () => ["ko-KR", "ko"] });
const blocked: string[] = [];
const block = (what: string) => {
  blocked.push(what);
  return Promise.reject(new Error(`prerender: 네트워크 금지 (${what})`));
};
w.fetch = ((u: unknown) => block(String(u))) as typeof fetch;
w.XMLHttpRequest = class { open(_m: string, u: string) { blocked.push(`XHR ${u}`); } send() {} setRequestHeader() {} } as unknown as typeof XMLHttpRequest;
w.WebSocket = class { constructor(u: string) { blocked.push(`WS ${u}`); } } as unknown as typeof WebSocket;
w.matchMedia = ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof matchMedia;
class NoopObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
Object.assign(w, { IntersectionObserver: NoopObserver, ResizeObserver: NoopObserver });

const g = globalThis as Record<string, unknown>;
for (const k of ["window", "document", "navigator", "location", "history", "localStorage", "sessionStorage", "matchMedia", "IntersectionObserver", "ResizeObserver", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle", "HTMLElement", "HTMLCanvasElement", "Element", "Node", "Image", "XMLHttpRequest", "WebSocket", "CustomEvent", "Event", "DOMParser", "MutationObserver", "screen", "innerWidth", "innerHeight", "devicePixelRatio"]) {
  Object.defineProperty(g, k, { configurable: true, get: () => (w as unknown as Record<string, unknown>)[k] });
}
g.fetch = w.fetch;

// ── 굽기 ─────────────────────────────────────────────────────────────────────
const { render } = (await import(pathToFileURL(join(SSR_DIR, "entry-prerender.js")).href)) as { render: () => Promise<string> };

/** 틀의 «쪽마다 다른 머리 태그»를 지운다 — 남는 것: charset·viewport·author·구글 확인·파비콘·폰트·스크립트·CSS. */
function stripPageHead(html: string): string {
  return html
    .replace(/<title>[\s\S]*?<\/title>\s*/, "")
    .replace(/<meta name="description"[^>]*>\s*/g, "")
    .replace(/<link rel="canonical"[^>]*>\s*/g, "")
    .replace(/<meta property="og:[^>]*>\s*/g, "")
    .replace(/<meta name="twitter:[^>]*>\s*/g, "");
}

const SPLASH_OPEN = '<div id="lt-splash"';
if (!template.includes(SPLASH_OPEN)) throw new Error("prerender: index.html 에서 #lt-splash 를 못 찾았다 — 본문 끼울 자리가 바뀌었다");

/** `/`에서만 — 기본 판이 아닐 수 있는 손님에겐 구운 본문 대신 종전 스플래시. */
const PRE_OFF_SCRIPT = `<script>
      (function () {
        try {
          var internal = document.referrer && document.referrer.indexOf(location.origin) === 0;
          if (/[?&]lp=/.test(location.search) || internal) document.documentElement.classList.add("lt-pre-off");
        } catch (e) {}
      })();
    </script>`;
/** 구운 본문이 있으면 스플래시는 숨는다 — `lt-pre-off`면 반대. 둘 다 createRoot 가 #root 를 비우는 순간 사라진다. */
const PRE_STYLE = `<style>html:not(.lt-pre-off) #lt-splash{display:none}html.lt-pre-off #root>:not(#lt-splash):not(style){display:none}</style>`;

function bake(page: SeoPage, body: string): string {
  let html = stripPageHead(template).replace('<html lang="ko">', `<html lang="${page.lang}">`);
  html = html.replace(/(<meta name="author"[^>]*>)/, `$1\n    ${headTags(page)}`);
  if (page.path === "/") html = html.replace("</head>", `  ${PRE_OFF_SCRIPT}\n  </head>`);
  // #lt-splash 안에는 span 둘뿐(div 없음) → 그 뒤 첫 </div> 가 스플래시의 끝. 본문은 그 뒤, #root 가 닫히기 전에 넣는다.
  const splashEnd = html.indexOf("</div>", html.indexOf(SPLASH_OPEN)) + "</div>".length;
  return html.slice(0, splashEnd) + `\n      ${PRE_STYLE}` + body + html.slice(splashEnd);
}

const report: string[] = [];
for (const page of SEO_PAGES) {
  dom.reconfigure({ url: SITE_ORIGIN + page.path });
  const body = await render();
  const text = new JSDOM(body).window.document.body.textContent?.replace(/\s+/g, " ").trim() ?? "";
  if (text.length < 300) throw new Error(`prerender: ${page.path} 본문이 ${text.length}자 — 렌더가 비었다(폴백만 구워졌나?)`);
  const out = join(DIST, page.file);
  mkdirSync(dirname(out), { recursive: true });
  const baked = bake(page, body);
  // 검색 소유 확인 태그가 모든 공개 쪽 머리에 있어야 한다(구글·네이버) — index.html 에서 빠지면 여기서 멈춘다.
  for (const v of ["google-site-verification", "naver-site-verification"]) {
    if (!baked.includes(`<meta name="${v}"`)) throw new Error(`prerender: ${page.path} 머리에 ${v} 가 없다`);
  }
  writeFileSync(out, baked);
  report.push(`${page.path.padEnd(16)} ${String(text.length).padStart(6)}자  → dist/${page.file}`);
}

// 굽지 않은 주소의 셸 — 종전 index.html 그대로 + noindex, canonical 없음(모든 주소가 `/`를 canonical 로 주장하던 것을 없앤다).
const spa = template
  .replace(/<link rel="canonical"[^>]*>\s*/, "")
  .replace(/(<meta name="author"[^>]*>)/, `$1\n    <meta name="robots" content="noindex" />`);
writeFileSync(join(DIST, "spa.html"), spa);
rmSync(SSR_DIR, { recursive: true, force: true });

if (blocked.length) throw new Error(`prerender: 굽는 중 네트워크 시도 ${blocked.length}건 — ${blocked.slice(0, 5).join(", ")}`);
console.log(`prerender ✓\n${report.join("\n")}\n/(그 밖)           → dist/spa.html (noindex)`);
process.exit(0); // Supabase 클라이언트 타이머가 이벤트 루프를 붙잡지 않게
