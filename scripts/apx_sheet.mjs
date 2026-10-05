#!/usr/bin/env node
/**
 * 부록 대조 시트 — **4슬롯 × 4치수 = 16컷을 한 장으로** 낸다.
 *
 * ## 왜 이게 리포에 산다 (편집장 결정 3-A · 2026-08-15)
 * 이 계측을 지금까지 매 세션 스크래치패드에서 새로 짜고 버렸다. 그래서 두 가지가 반복됐다:
 *   ① 한 슬롯을 고치고 다른 세 슬롯 × 세 치수를 안 재서, 조용히 어긋난 것을 라이브에서
 *      편집장이 먼저 봤다(2026-08-15 새벽에도 CollectedWords를 고쳤더니 슬롯 3 렌더가 바뀌었다).
 *   ② 판정 근거가 **넘침 px·빈 띠 %** 같은 프록시였다. 어제 PR은 "빈 띠 162px→2px"로 통과했고
 *      편집장 판정은 "기존이 낫다"였다 — 그 커밋 주석에 이미 적혀 있다:
 *      *"지표가 배치를 대신 판정하지 못한다"*.
 *
 * 그래서 이 스크립트는 **점수를 매기지 않는다.** 16컷을 나란히 놓고 수치는 곁들일 뿐,
 * "좋아졌나"는 편집장이 눈으로 판정한다. 스크립트의 일은 **볼 것을 빠짐없이 가져오는 것**이다.
 *
 * ## 전제
 * - dev 서버가 떠 있어야 한다 (`npm run dev` → http://localhost:8080). `/_design`은 DEV 전용 라우트다.
 * - headless Chrome + CDP (`ws` 없이 Node 18+ 내장 WebSocket).
 *
 * ## 사용
 *   node scripts/apx_sheet.mjs                          # 지금 코드로 16컷
 *   node scripts/apx_sheet.mjs --out /tmp/apx/after
 *   node scripts/apx_sheet.mjs --out /tmp/apx/after --baseline /tmp/apx/before
 *        → sheet.html이 before/after를 **나란히** 놓는다(이게 편집장 제출물이다)
 *
 * 대조를 만들려면 기준 커밋에서 한 번(`--out .../before`), 브랜치에서 한 번(`--out .../after
 * --baseline .../before`) 돌린다. 같은 dev 서버를 쓰므로 그 사이 `git stash`가 필요하다.
 */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const CHROME =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const DEFAULT_URL = "http://localhost:8080/_design";
const DEFAULT_OUT = "/tmp/apx-sheet";

/** 하네스의 뷰포트 알약 라벨 — `DesignPreview.tsx`의 `VIEWPORTS`와 **같은 글자**여야 찾는다.
 *  「아이패드 세로 820」(fix round 2, talk_sheet.mjs와 같은 추가) — 이 목록은 `VIEWPORTS`를
 *  공유하는 AppendixHarness도 같이 쓰므로, 토론 쪽에서 치수를 더하면 여기도 같이 더해야
 *  슬롯 4개 × 치수가 어긋나지 않는다. */
const VIEWPORTS = ["데스크탑 1440", "노트북 1180", "아이패드 세로 820", "아이폰 390", "크게 보기 390", "짧은 창 390", "좁은 폰 320"];
/** 슬롯 알약 라벨 — `APPENDIX_SLOTS`의 제목. */
const SLOTS = ["1. 듣고 찾기", "2. 뜻 알기", "3. 글자 쌓기", "4. 질문하기"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const out = { url: DEFAULT_URL, outDir: DEFAULT_OUT, baseline: null, renderOnly: false, theme: null, bg: null, branch: null };
  for (let i = 2; i < argv.length; i += 2) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--url") out.url = v;
    else if (k === "--out") out.outDir = v;
    else if (k === "--baseline") out.baseline = v;
    /* 재촬영 없이 시트만 다시 그린다 — 템플릿을 고쳤을 때 몇 분짜리 캡처를 되풀이하지 않는다. */
    else if (k === "--render-only") { out.renderOnly = true; i -= 1; }
    /* 테마·배경·분기를 고른다 — **최악 케이스를 겨냥해 찍기 위해서**다. 기본 조합만 찍으면
       긴 낱말(5글자+)이 안 뽑혀 라벨 잘림을 영영 못 본다(48조합 중 6개 = 13%에만 나온다). */
    else if (k === "--theme") out.theme = v;
    else if (k === "--bg") out.bg = v;
    else if (k === "--branch") out.branch = v;
  }
  return out;
}

// ────────────────────────── CDP 최소 클라이언트 ──────────────────────────

async function connectCdp(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  const { webSocketDebuggerUrl } = await res.json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  let nextId = 0;
  const pending = new Map();

  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));

  /* ⚠️ 타임아웃 필수 — CDP가 죽으면 응답이 영영 안 와 하네스가 행이 된다(2026-07-20 166s 행). */
  const send = (method, params = {}) =>
    new Promise((resolve_) => {
      const id = ++nextId;
      const timer = setTimeout(() => {
        if (pending.has(id)) { pending.delete(id); resolve_({ result: {} }); }
      }, 15000);
      pending.set(id, (msg) => { clearTimeout(timer); resolve_(msg); });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    return r.result?.result?.value ?? null;
  };
  return { send, evaluate };
}

// ─────────────────────────── 페이지 조작 ───────────────────────────

/**
 * 알약 버튼을 라벨 **앞부분**으로 눌러 준다.
 *
 * ⚠️ 정확일치를 쓰면 안 된다 — 뷰포트 알약은 라벨 뒤에 치수를 덧붙여 렌더한다
 *    ("데스크탑 1440 · 576px · 2장"). 그 꼬리는 `computeSquareFlipDims`가 만드는 값이라
 *    스크립트가 베껴 두면 규격이 바뀔 때 조용히 0컷이 된다(실제로 첫 실행이 0컷이었다).
 *    앞부분 일치면 라벨만 계약이고 꼬리는 자유다.
 */
const clickPill = (label) => `
(() => {
  const want = ${JSON.stringify(label)};
  const b = [...document.querySelectorAll('button')]
    .find((n) => (n.textContent || '').trim().startsWith(want));
  if (!b) return false;
  b.click();
  return true;
})()`;

/**
 * 부록 하네스의 액자들을 잰다.
 *
 * 데스크탑은 리프가 2장(무대 + 슬롯)이라 액자도 둘이다 — 둘 다 가져온다.
 *
 * ⚠️ **좌표계 주의.** `getBoundingClientRect`는 뷰포트 기준인데 `captureBeyondViewport`를 켠
 *    스크린샷 clip은 **문서 기준**이다. 스크롤을 더하지 않으면 하네스가 화면 아래에 있을 때
 *    엉뚱한 자리를 찍는다(빈 컷이 나오는데 스크립트는 성공으로 보고한다 — 가장 나쁜 실패).
 */
const READ_FRAMES = `
(() => {
  const frames = [...document.querySelectorAll('[data-testid="page-frame"]')];
  if (frames.length === 0) return null;
  const badges = [...document.querySelectorAll('[data-testid="fit-badge"]')].map((n) => (n.textContent || '').trim());
  const box = frames.reduce((acc, f) => {
    const r = f.getBoundingClientRect();
    return {
      x: Math.min(acc.x, r.left), y: Math.min(acc.y, r.top),
      right: Math.max(acc.right, r.right), bottom: Math.max(acc.bottom, r.bottom),
    };
  }, { x: Infinity, y: Infinity, right: -Infinity, bottom: -Infinity });
  const sx = window.scrollX, sy = window.scrollY;
  return {
    clip: { x: Math.max(0, box.x + sx - 8), y: Math.max(0, box.y + sy - 8),
            width: (box.right - box.x) + 16, height: (box.bottom - box.y) + 16 },
    badges,
    frameCount: frames.length,
    /* 판정 기준을 코드와 같은 축에서 뽑기 위해 리프 한 변을 같이 낸다(아래 shelfExpected). */
    leafW: Math.round(frames[0].getBoundingClientRect().width),
  };
})()`;

/**
 * 스피커 후광이 **잘리는지** 잰다 — 이 리포에서 세 번 난 사고라 시트가 매번 직접 본다.
 *
 * 방법: 후광 span의 시각 경계(ring + 컬러 그림자)가 조상 스크롤 상자의 안쪽 경계보다 위로
 * 나가는지 본다. 그림자는 `getBoundingClientRect`에 안 잡히므로 **선언값에서 유도**한다.
 *
 * ⚠️ **Tailwind의 `ring`은 `outline`이 아니라 `box-shadow`다.** 그리고 한 요소의 box-shadow는
 *    `ring-offset` · `ring` · 임의 그림자가 콤마로 이어진 **목록**이다. 첫 항만 읽으면 ring-offset
 *    (0px)을 읽고 "bleed 3px"처럼 엉뚱한 값이 나온다 — 첫 실행이 실제로 그랬다. 목록을 전부
 *    훑어 blur+spread의 최댓값을 취한다. 측정이 틀리면 "잘림 0"이라는 결론도 못 믿는다.
 */
const READ_CUE_CLIP = `
(() => {
  /** box-shadow 목록에서 상자 **밖으로** 나가는 최대 거리. spread가 없는 3값 그림자도 받는다. */
  const shadowBleed = (v) => {
    let worst = 0;
    const re = /(-?[\\d.]+)px\\s+(-?[\\d.]+)px(?:\\s+([\\d.]+)px)?(?:\\s+(-?[\\d.]+)px)?/g;
    let m;
    while ((m = re.exec(v || '')) !== null) {
      const blur = parseFloat(m[3] ?? '0') || 0;
      const spread = parseFloat(m[4] ?? '0') || 0;
      const offset = Math.max(Math.abs(parseFloat(m[1])) || 0, Math.abs(parseFloat(m[2])) || 0);
      worst = Math.max(worst, blur + spread + offset);
    }
    return worst;
  };
  const out = [];
  for (const glow of document.querySelectorAll('[data-testid="cue-glow"]')) {
    const cs = getComputedStyle(glow);
    const bleed = Math.max(parseFloat(cs.outlineWidth) || 0, shadowBleed(cs.boxShadow));
    const gr = glow.getBoundingClientRect();
    const top = gr.top - bleed;
    // 가장 가까운 스크롤 조상(부록 활동은 전부 overflow-y-auto 안에 산다)
    let p = glow.parentElement, clipper = null;
    while (p) {
      const s = getComputedStyle(p);
      if (s.overflowY !== 'visible' || s.overflowX !== 'visible') { clipper = p; break; }
      p = p.parentElement;
    }
    if (!clipper) { out.push({ bleed, clippedPx: 0, clipper: null }); continue; }
    const cr = clipper.getBoundingClientRect();
    out.push({
      bleed: Math.round(bleed),
      clippedPx: Math.max(0, Math.round(cr.top - top)),
      clipper: clipper.getAttribute('data-testid') || clipper.className.slice(0, 40),
    });
  }
  return out;
})()`;

/**
 * **붕괴** — 층이 제 높이를 못 지키고 쪼그라들었나.
 *
 * 🔴 왜 넘침만으로는 부족한가(2026-08-15 실사고): 선반이 56px에서 **28px로 붕괴**했는데
 *    테스트 156개와 "넘침 0"이 전부 통과했다. 넘침은 *삐져나감*만 보고 *쪼그라듦*은 못 본다 —
 *    지표군이 반쪽이었다. 화면이 망가지는 방향은 둘인데 하나만 재고 있었던 것이다.
 *
 * 하한의 근거는 `appendixSizing.ts` ②("줄" 56px · 좁은 페이지 32px). 그 값의 75% 밑으로
 * 내려가면 "자리를 못 잡았다"로 본다 — 정확히 56을 요구하면 `shrink`가 정상 작동한 경우까지 붉는다.
 */
const READ_COLLAPSE = `
(() => {
  const shelf = document.querySelector('[data-testid="activity-shelf"]');
  if (!shelf) return null;
  const cells = [...shelf.querySelectorAll('[data-testid="collected-slot"]')];
  if (cells.length === 0) return null;
  const h = Math.round(Math.min(...cells.map((c) => c.getBoundingClientRect().height)));
  const w = Math.round(Math.min(...cells.map((c) => c.getBoundingClientRect().width)));
  return { 칸높이: h, 칸너비: w, 칸수: cells.length };
})()`;

/**
 * **겹침** — 두 층이 서로를 덮는가. 편집장이 건 유일한 절대 제약이다
 * ("그냥 스크롤 돼도 돼 … 지금처럼 겹치면 안 돼", 2026-08-15).
 *
 * 넘침·붕괴와 별개 축이다: 넘침 0이어도 겹칠 수 있고(절대 위치·음수 마진),
 * 붕괴한 층이 이웃 위로 올라앉기도 한다. 세 축을 다 재야 "형태가 성했다"고 말할 수 있다.
 */
const READ_OVERLAP = `
(() => {
  const board = document.querySelector('[data-testid="activity-board"]');
  if (!board) return null;
  const layers = [...board.children]
    .map((el) => ({ el, r: el.getBoundingClientRect(),
                    name: el.getAttribute('data-testid') || (el.querySelector('[data-testid="speak"]') ? '도구' : '?') }))
    .filter((l) => l.r.height > 1);
  const hits = [];
  for (let i = 0; i < layers.length - 1; i++) {
    const a = layers[i], b = layers[i + 1];
    const px = Math.round(a.r.bottom - b.r.top);
    if (px > 1) hits.push({ 위: a.name, 아래: b.name, px });
  }
  return hits;
})()`;

/**
 * **글자 잘림** — 라벨이 제 칸을 넘어 말없이 깎이는가.
 *
 * 🔴 왜 네 번째 축이 필요한가(검수 FAIL 2026-08-16): 앞의 세 축(넘침·붕괴·겹침)은 전부
 *    **프레임/층 단위**다. 그래서 카드 **안**에서 글자가 잘리는 것은 원리상 못 잡았고,
 *    실제로 놓쳤다 — `WordCard`가 "잘리지 않게 구조적으로"를 표방하면서 5·6글자 낱말을
 *    조용히 깎고 있었는데 20컷 전부 `ok`였다. 지표가 못 보는 곳에서 결함이 산다.
 *
 * `scrollWidth > clientWidth`가 곧 "들어갈 자리보다 글자가 길다"이다. `overflow-hidden`이
 * 말줄임 없이 자르므로 화면에는 **아무 표시 없이** 글자만 사라진다(가장 나쁜 실패 모양).
 */
const READ_TEXT_CLIP = `
(() => {
  const out = [];
  const sel = '[data-testid="choice-card"] span, [data-testid="pick-word"] span, [data-testid="stack-hole"], [data-testid="stack-piece"]';
  for (const el of document.querySelectorAll(sel)) {
    const t = (el.textContent || '').trim();
    if (!t) continue;
    const over = Math.round(el.scrollWidth - el.clientWidth);
    if (over > 1) out.push({ 글자: t, 길이: [...t].length, 넘친폭: over, 폰트: getComputedStyle(el).fontSize });
  }
  return out;
})()`;

/** 층 순서 — 선반이 판보다 뒤인가. 시트가 눈으로도 보여주지만 수치로도 남긴다. */
const READ_ORDER = `
(() => {
  const board = document.querySelector('[data-testid="activity-board"]');
  if (!board) return null;
  const seq = [...board.children].map((c) => {
    const t = c.getAttribute('data-testid');
    if (t) return t;
    return c.querySelector('[data-testid="speak"]') ? '도구(스피커)' : '?';
  });
  return seq;
})()`;

// ─────────────────────────── 실행 ───────────────────────────


/**
 * 선반 칸이 그 치수에서 **원래 얼마여야 하는가** — `appendixSizing.ts` ②와 같은 축을 쓴다.
 *
 * 🔴 종전엔 뷰포트 **이름에 "320"이 들어 있나**로 갈랐다(2026-08-16 오탐). 짧은 창(리프 296px)을
 *    새로 넣자 이름에 320이 없다는 이유로 정상 32px을 "붕괴"로 붉혔다 — 판정 기준이 코드와 다른
 *    축을 쓰면 지표가 거짓말을 한다(오늘 하네스에서 겪은 것과 같은 종류). 리프 폭에서 유도한다.
 * 하한은 기대값의 75% — 정확히 요구하면 `shrink`가 정상 작동한 경우까지 붉는다.
 */
function shelfExpected(leafW) {
  if (leafW >= 480) return 80;   // roomy
  if (leafW < 340) return 32;    // narrow
  return 56;
}

async function capture({ cdp, outDir, theme, bg, branch }) {
  const { send, evaluate } = cdp;
  const cuts = [];

  /* 조합을 먼저 고정한다 — 뷰포트·슬롯을 돌기 전에 한 번만. 하네스가 테마를 바꾸면 배경도
     그 테마 것으로 리셋되므로 **테마 → 배경 → 분기** 순서를 지킨다. */
  for (const [label, want] of [["테마", theme], ["배경", bg], ["분기", branch]]) {
    if (!want) continue;
    const ok = await evaluate(clickPill(want));
    console.log(`  ${label} "${want}" ${ok ? "고정" : "⚠️ 못 찾음"}`);
    await sleep(700);
  }

  for (const vp of VIEWPORTS) {
    const okVp = await evaluate(clickPill(vp));
    if (!okVp) { console.warn(`  ⚠️ 뷰포트 알약을 못 찾았다: ${vp}`); continue; }
    await sleep(500);

    for (const slot of SLOTS) {
      const okSlot = await evaluate(clickPill(slot));
      if (!okSlot) { console.warn(`  ⚠️ 슬롯 알약을 못 찾았다: ${slot}`); continue; }
      /* 이미지·폰트가 도착한 뒤에 재야 한다 — 안 그러면 "넘침 1px" 오탐이 난다(QA 2026-08-07). */
      await sleep(900);

      const frames = await evaluate(READ_FRAMES);
      if (!frames) { console.warn(`  ⚠️ 액자를 못 찾았다: ${vp} / ${slot}`); continue; }

      const file = `${vp.replace(/\s+/g, "")}--${slot.replace(/[.\s]+/g, "")}.png`;
      const shot = await send("Page.captureScreenshot", {
        format: "png",
        clip: { ...frames.clip, scale: 1 },
        captureBeyondViewport: true,
      });
      if (shot.result?.data) writeFileSync(join(outDir, file), Buffer.from(shot.result.data, "base64"));

      cuts.push({
        뷰포트: vp,
        슬롯: slot,
        파일: file,
        리프폭: frames.leafW,
        맞음: frames.badges,
        후광잘림: await evaluate(READ_CUE_CLIP),
        층순서: await evaluate(READ_ORDER),
        선반: await evaluate(READ_COLLAPSE),
        글자잘림: await evaluate(READ_TEXT_CLIP),
        겹침: await evaluate(READ_OVERLAP),
      });
      process.stdout.write(".");
    }
  }
  process.stdout.write("\n");
  return cuts;
}

/**
 * 편집장 제출물 — 16~20컷을 격자로, baseline이 있으면 **한 칸에 전/후 둘**을 놓는다.
 *
 * 🔴 **읽기 전용으로 내지 않는다**(WORKFLOW §0.1.2 · 편집장 지시 2026-08-15
 *    "아티팩트에서 내가 동일한 아티팩트에서 입력 가능하게 해 줘").
 *    종전 시트는 보기만 되는 표라, 편집장이 컷을 보고 고칠 것을 **채팅에 다시 타이핑**해야 했다.
 *    그 왕복이 이 리포 재작업 비용의 대부분이었다(2026-08-05 실측). 이제 컷마다 태그와 메모 칸이
 *    붙고, 적은 것만 하단 트레이에 쌓여 붙여넣기 한 번으로 돌아온다.
 *
 * ⚠️ `navigator.clipboard`는 이 런타임에서 막혀 있다(2026-08-05 실측) — 복사 버튼을 만들지 않고
 *    `[전체 선택]`이 Range를 잡아 준다. 편집장이 ⌘C를 누른다.
 *
 * HTML로 내는 이유: 이미지 라이브러리 없이 되고(리포에 없다), 그대로 아티팩트로 발행돼
 * 편집장이 브라우저에서 확대해 볼 수 있다. 수치는 곁들이되 **판정은 안 한다.**
 */
function writeSheet({ outDir, baseline, cuts, stamp }) {
  const rel = (dir, file) => relative(outDir, join(dir, file)) || file;
  /** 자주 쓰는 지적 — 타이핑을 줄이려는 것뿐이라 언제든 메모로 덮어쓸 수 있다. */
  const TAGS = ["너무 작다", "너무 크다", "간격 넓다", "간격 좁다", "위치 이상", "잘림", "색·대비", "조잡함"];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

  const cell = (c, i) => {
    const bad = c.맞음.filter((b) => b.includes("넘침"));
    const clipped = (c.후광잘림 ?? []).filter((g) => g.clippedPx > 0);
    const order = (c.층순서 ?? []).join(" → ");
    const collapsed = c.선반 && c.선반.칸높이 < shelfExpected(c.리프폭) * 0.75;
    const over = (c.겹침 ?? []).length;
    const key = `${c.뷰포트} · ${c.슬롯}`;
    const id = `c${i}`;
    return `<figure data-key="${esc(key)}">
      <figcaption><span class="n">${String(i + 1).padStart(2, "0")}</span> ${esc(key)}</figcaption>
      <div class="pair">
        ${baseline && existsSync(join(baseline, c.파일))
          ? `<div><span class="tag">전</span><img loading="lazy" src="${rel(baseline, c.파일)}" alt=""></div>` : ""}
        <div><span class="tag">${baseline ? "후" : "현재"}</span><img loading="lazy" src="${c.파일}" alt=""></div>
      </div>
      <dl>
        <dt>맞음</dt><dd class="${bad.length ? "bad" : "ok"}">${bad.length ? bad.join(" · ") : "넘침 없음"}</dd>
        <dt>후광</dt><dd class="${clipped.length ? "bad" : "ok"}">${
          clipped.length ? `${clipped.length}곳 잘림(최대 ${Math.max(...clipped.map((g) => g.clippedPx))}px)` : "잘림 없음"}</dd>
        <dt>선반</dt><dd class="${collapsed ? "bad" : "ok"}">${
          c.선반 ? `${c.선반.칸수}칸 · ${c.선반.칸높이}×${c.선반.칸너비}px${collapsed ? " 붕괴" : ""}` : "없음"}</dd>
        <dt>글자</dt><dd class="${(c.글자잘림 ?? []).length ? "bad" : "ok"}">${
          (c.글자잘림 ?? []).length ? c.글자잘림.map((t) => `${t.글자} ${t.넘친폭}px 잘림`).join(" · ") : "잘림 없음"}</dd>
        <dt>겹침</dt><dd class="${over ? "bad" : "ok"}">${
          over ? c.겹침.map((o) => `${o.위}↔${o.아래} ${o.px}px`).join(" · ") : "없음"}</dd>
        <dt>층순서</dt><dd>${esc(order || "—")}</dd>
      </dl>
      <div class="tags">
        ${TAGS.map((t) => `<label><input type="checkbox" data-cut="${id}" value="${esc(t)}"><span>${esc(t)}</span></label>`).join("")}
      </div>
      <input class="memo" data-cut="${id}" placeholder="이 컷에서 고칠 것 (선택)">
    </figure>`;
  };

  const html = `<title>부록 조판 ${stamp}</title>
<style>
  :root{--ink:#14181d;--soft:#525c67;--faint:#8a949f;--ground:#eef0f2;--card:#fff;--line:#d7dbe0;
    --bad:#a8321c;--ok:#3d6b52;--pick:#1f4fa8;--pick-w:#e6edfa;
    --sans:"Apple SD Gothic Neo","Pretendard","Noto Sans KR",system-ui,sans-serif;
    --mono:ui-monospace,"SF Mono",Menlo,monospace;}
  @media (prefers-color-scheme:dark){:root:not([data-theme="light"]){
    --ink:#e6e9ed;--soft:#a4adb8;--faint:#727c88;--ground:#111418;--card:#1a1e24;--line:#2e343c;
    --bad:#f0917a;--ok:#7cc39c;--pick:#8fb0f0;--pick-w:#1c2740;}}
  :root[data-theme="dark"]{--ink:#e6e9ed;--soft:#a4adb8;--faint:#727c88;--ground:#111418;--card:#1a1e24;
    --line:#2e343c;--bad:#f0917a;--ok:#7cc39c;--pick:#8fb0f0;--pick-w:#1c2740;}
  *{box-sizing:border-box}
  body{margin:0;padding:28px 20px 340px;background:var(--ground);color:var(--ink);
       font:15px/1.6 var(--sans);-webkit-font-smoothing:antialiased}
  .head{max-width:1240px;margin:0 auto 22px}
  h1{font-size:22px;margin:0 0 8px}
  p.lede{color:var(--soft);margin:0;max-width:62ch}
  .global{max-width:1240px;margin:0 auto 22px}
  .global input{width:100%;padding:11px 13px;border:1px solid var(--line);border-radius:10px;
    background:var(--card);color:var(--ink);font:15px var(--sans)}
  .global input:focus{outline:2px solid var(--pick);outline-offset:1px}
  .grid{max-width:1240px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}
  figure{margin:0;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}
  figure:has(input:checked),figure:has(.memo:not(:placeholder-shown)){border-color:var(--pick);box-shadow:0 0 0 1px var(--pick)}
  figcaption{font-weight:700;font-size:12.5px;margin-bottom:8px}
  .n{font:700 11px var(--mono);color:var(--faint);margin-right:5px}
  .pair{display:flex;gap:8px;align-items:flex-start;overflow-x:auto}
  .pair>div{flex:1 1 0;min-width:0}
  .tag{display:inline-block;font-size:10px;color:var(--faint);margin-bottom:2px}
  img{width:100%;height:auto;display:block;border-radius:6px;border:1px solid var(--line)}
  dl{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;margin:10px 0;font-size:11px}
  dt{color:var(--faint)}dd{margin:0}
  .bad{color:var(--bad);font-weight:700}.ok{color:var(--ok)}
  .tags{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 8px}
  .tags label{display:inline-flex;align-items:center;gap:4px;font-size:12px;padding:4px 9px;
    border:1px solid var(--line);border-radius:20px;cursor:pointer;user-select:none}
  .tags label:has(input:checked){background:var(--pick-w);border-color:var(--pick);color:var(--pick);font-weight:700}
  .tags input{position:absolute;opacity:0;width:0;height:0}
  .tags label:focus-within{outline:2px solid var(--pick);outline-offset:1px}
  .memo{width:100%;padding:7px 10px;border:1px solid var(--line);border-radius:8px;
    background:var(--ground);color:var(--ink);font:13.5px var(--sans)}
  .memo:focus{outline:2px solid var(--pick);outline-offset:1px}
  .tray{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:2px solid var(--ink);
    padding:12px 20px;max-height:42vh;overflow:auto}
  .tray .inner{max-width:1240px;margin:0 auto}
  .tray h2{font-size:11px;margin:0 0 7px;color:var(--faint);letter-spacing:.06em;text-transform:uppercase}
  #out{font:13px/1.75 var(--mono);white-space:pre-wrap;margin:0 0 9px;min-height:1.75em}
  #out:empty::before{content:"컷에 태그를 누르거나 메모를 쓰면 여기에 쌓입니다.";color:var(--faint);font-family:var(--sans)}
  button{font:600 13px var(--sans);padding:7px 15px;border-radius:8px;border:1px solid var(--ink);
    background:var(--ink);color:var(--card);cursor:pointer}
  button:focus-visible{outline:2px solid var(--pick);outline-offset:2px}
  .hint{font-size:11px;color:var(--faint);margin:6px 0 0}
</style>
<div class="head">
  <h1>부록 조판 · ${stamp}</h1>
  <p class="lede">${cuts.length}컷(4슬롯 × ${new Set(cuts.map((c) => c.뷰포트)).size}치수).
  <b>고칠 것이 보이면 그 컷에 바로 적어 주세요</b> — 태그를 누르거나 메모를 쓰면 아래에 쌓입니다.
  수치는 곁들인 것이고 <b>판정은 눈으로</b> 합니다.</p>
</div>
<div class="global"><input id="all" placeholder="전체에 해당하는 것 (선택)"></div>
<div class="grid">${cuts.map(cell).join("\n")}</div>
<div class="tray"><div class="inner">
  <h2>회신 — 전체 선택 후 ⌘C</h2>
  <div id="out"></div>
  <button id="sel" type="button">전체 선택</button>
  <p class="hint">복사 버튼은 두지 않았습니다 — 이 런타임에서 클립보드 API가 막혀 있어 눌러도 아무 일이 안 납니다.</p>
</div></div>
<script>
  const out = document.getElementById("out");
  const render = () => {
    const lines = [];
    const all = document.getElementById("all").value.trim();
    if (all) lines.push("전체: " + all);
    document.querySelectorAll("figure").forEach((f, i) => {
      const tags = [...f.querySelectorAll('input[type="checkbox"]:checked')].map((n) => n.value);
      const memo = f.querySelector(".memo").value.trim();
      if (!tags.length && !memo) return;
      let s = String(i + 1).padStart(2, "0") + " [" + f.dataset.key + "]";
      if (tags.length) s += " " + tags.join(", ");
      if (memo) s += (tags.length ? " · " : " ") + memo;
      lines.push(s);
    });
    out.textContent = lines.join("\\n");
  };
  document.addEventListener("change", render);
  document.addEventListener("input", render);
  document.getElementById("sel").addEventListener("click", () => {
    const r = document.createRange();
    r.selectNodeContents(out);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  });
</script>`;

  writeFileSync(join(outDir, "sheet.html"), html);
}

async function main() {
  const { url, outDir, baseline, renderOnly, theme, bg, branch } = parseArgs(process.argv);
  mkdirSync(outDir, { recursive: true });

  if (renderOnly) {
    const prev = JSON.parse(readFileSync(join(outDir, "report.json"), "utf8"));
    writeSheet({ outDir, baseline: baseline && resolve(baseline), cuts: prev.cuts, stamp: prev.stamp });
    console.log(`시트만 다시 그렸다(${prev.cuts.length}컷): ${join(outDir, "sheet.html")}`);
    return;
  }

  const port = 9500 + Math.floor(process.pid % 100);
  const chrome = spawn(CHROME, [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${join(outDir, "chrome-profile")}`,
    "--no-first-run",
    "--hide-scrollbars",
    "about:blank",
  ], { stdio: "ignore" });

  let cuts = [];
  try {
    await sleep(2500);
    const cdp = await connectCdp(port);
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    /* 시트는 **한 창**에서 뷰포트 알약만 바꾼다 — 하네스가 리프 치수를 뷰포트가 아니라
       `computeSquareFlipDims`로 유도하므로, 창을 줄이는 대신 알약이 진짜 축이다. */
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1600, height: 1200, deviceScaleFactor: 2, mobile: false,
    });
    await cdp.send("Page.navigate", { url });
    await sleep(4000);
    cuts = await capture({ cdp, outDir, theme, bg, branch });
  } finally {
    chrome.kill();
  }

  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  writeFileSync(join(outDir, "report.json"), JSON.stringify({ url, stamp, cuts }, null, 2));
  writeSheet({ outDir, baseline: baseline && resolve(baseline), cuts, stamp });

  // ── 사람이 읽을 요약. ⚠️ 점수를 매기지 않는다.
  console.log(`\n부록 대조 시트 — ${cuts.length}컷\n`);
  for (const c of cuts) {
    const bad = c.맞음.filter((b) => b.includes("넘침"));
    const clipped = (c.후광잘림 ?? []).filter((g) => g.clippedPx > 0);
    const collapsed = c.선반 && c.선반.칸높이 < shelfExpected(c.리프폭) * 0.75;
    const flags = [
      bad.length ? `⚠️ ${bad.join(" · ")}` : null,
      clipped.length ? `⚠️ 후광 ${Math.max(...clipped.map((g) => g.clippedPx))}px 잘림` : null,
      collapsed ? `⚠️ 선반 붕괴 ${c.선반.칸높이}px` : null,
      (c.글자잘림 ?? []).length ? `🛑 글자 잘림 ${c.글자잘림.map((t) => `${t.글자}(${t.넘친폭}px)`).join(" · ")}` : null,
      (c.겹침 ?? []).length ? `🛑 겹침 ${c.겹침.map((o) => `${o.위}/${o.아래} ${o.px}px`).join(" · ")}` : null,
    ].filter(Boolean);
    console.log(`  ${c.뷰포트.padEnd(12)} ${c.슬롯.padEnd(12)} ${flags.length ? flags.join(" / ") : "ok"}`);
    if (c.층순서) console.log(`${" ".repeat(28)}층: ${c.층순서.join(" → ")}`);
  }
  console.log(`\n시트: ${join(outDir, "sheet.html")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
