#!/usr/bin/env node
/**
 * 토론 대조 시트 — **2문항 × 2상태 × 7치수 = 28컷을 한 장으로** 낸다
 * (§12로 문항이 다시 둘이 됐다 — 치수 목록은 그대로다).
 *
 * `scripts/apx_sheet.mjs`(부록 16컷 시트)를 복제했다 — CDP 최소 클라이언트·알약 클릭·
 * clip 계산·편집판 아티팩트(태그+메모+하단 트레이) 구조가 전부 같다. 다른 것은 셋뿐이다:
 * 찍는 대상(속마음 질문 1·2 문항), 상태 축(슬롯이 아니라 **접힘 vs 펼침+칩**), 재는 수치
 * (부록의 다섯 지표 대신 토론 리프 자신의 **스크롤 넘침** 하나).
 *
 * ## 왜 넘침 하나만 재는가
 * 부록은 선반·카드·글자 잘림처럼 층이 여럿이라 다섯 축이 필요했다. 토론 리프(`TalkPage`)는
 * 그 자체가 `overflow-y-auto` 스크롤 상자 **하나**다 — 말풍선 둘 + 읽어줄게 버튼 + 도움말
 * (펼치면 자람). 이 시트가 지키려는 계약은 스펙·global-constraints 하나다:
 * **데스크탑 리프(576px)에서 도움말 펼침 넘침 0 · 폰(371px) 접힘 넘침 0.** 그래서 이 시트가
 * 편집장 눈에 올리는 수치는 `[data-testid="talk-page"]`의 `scrollHeight - clientHeight` 뿐이다.
 *
 * ## 이 시트는 점수를 매기지 않는다 (apx_sheet.mjs와 같은 입장)
 * 넘침 수치는 **곁들이는 것**이지 판정이 아니다. 넘침 0이어도 카드가 그림 띠를 덮거나,
 * 글자가 답답하게 눌리거나, 칩이 겹쳐 보일 수 있다 — 그건 전부 숫자로 안 잡힌다. 전 컷을
 * 빠짐없이 나란히 놓는 것이 이 스크립트의 일이고, "좋아 보이나"는 편집장이 눈으로 본다.
 *
 * ## 전제
 * - dev 서버가 떠 있어야 한다 (`npm run dev` → http://localhost:8080). `/_design`은 DEV 전용 라우트다.
 * - headless Chrome + CDP (`ws` 없이 Node 18+ 내장 WebSocket).
 *
 * ## 사용
 *   node scripts/talk_sheet.mjs                                # 지금 코드로 28컷 → /tmp/talk-sheet
 *   node scripts/talk_sheet.mjs --out /tmp/talk-sheet/after
 *   node scripts/talk_sheet.mjs --out /tmp/talk-sheet/after --baseline /tmp/talk-sheet/before
 *        → sheet.html이 before/after를 나란히 놓는다(이게 편집장 제출물이다)
 *   node scripts/talk_sheet.mjs --treatment "안 A" --out /tmp/talk-sheet/anA
 *        → 하네스의 **분리안 알약**(스펙 §13.2)을 먼저 누르고 28컷을 찍는다. 안 주면 하네스
 *          기본값(「현재 — 책 종이」 = 라이브 ON 모양)이라 종전과 같은 시트가 나온다.
 */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const CHROME =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const DEFAULT_URL = "http://localhost:8080/_design";
const DEFAULT_OUT = "/tmp/talk-sheet";

/** 하네스의 뷰포트 알약 라벨 — `DesignPreview.tsx`의 `VIEWPORTS`와 **같은 글자**여야 찾는다.
 *  「아이패드 세로 820」(fix round 2) — R8의 narrow-desk(≈340-479px 리프) 분기가 이 목록에
 *  없으면 한 번도 렌더되지 않는다. 문자열은 `DesignPreview.tsx`와 **정확히** 같아야 한다. */
const VIEWPORTS = ["데스크탑 1440", "노트북 1180", "아이패드 세로 820", "아이폰 390", "크게 보기 390", "짧은 창 390", "좁은 폰 320"];
/** 문항 알약 라벨 — `TalkHarness`의 `TALK_ITEM_LABELS`와 **같은 글자**(§12로 다시 **둘**이다). */
const ITEMS = ["토론 1 · 소원", "토론 2 · 내 마음"];
/** 도움말 토글·셋째 칩 — `src/content/talk/magic.ts`의 고정 어휘(`TalkFollowWhen`) 그대로. */
const HELP_TOGGLE_TEXT = "부모님을 위한 도움말";
/** 셋째 칩 — follow[2]가 항상 「그 얘기도 좋아」로 시작하는 답을 담는다(가장 긴 답, 넘침 최악 케이스). */
const THIRD_CHIP_TEXT = "다른 얘기를 하면";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const out = { url: DEFAULT_URL, outDir: DEFAULT_OUT, baseline: null, renderOnly: false, treatment: null };
  for (let i = 2; i < argv.length; i += 2) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--url") out.url = v;
    else if (k === "--out") out.outDir = v;
    else if (k === "--baseline") out.baseline = v;
    /** 분리안 알약(§13.2) — 라벨 **앞부분**이면 된다("안 A" / "안 B" / "현재"). */
    else if (k === "--treatment") out.treatment = v;
    /* 재촬영 없이 시트만 다시 그린다 — 템플릿을 고쳤을 때 몇 분짜리 캡처를 되풀이하지 않는다. */
    else if (k === "--render-only") { out.renderOnly = true; i -= 1; }
  }
  return out;
}

// ────────────────────────── CDP 최소 클라이언트 (apx_sheet.mjs와 동일) ──────────────────────────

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

  /* ⚠️ 타임아웃 필수 — CDP가 죽으면 응답이 영영 안 와 하네스가 행이 된다(apx_sheet.mjs 교훈). */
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
 * 버튼을 텍스트 **앞부분**으로 눌러 준다 — `apx_sheet.mjs`의 `clickPill`과 같은 이유다.
 * 뷰포트·문항 알약은 라벨 뒤에 치수·장수를 덧붙여 렌더하므로 정확일치를 쓰면 0컷이 된다.
 * 도움말 토글·칩도 같은 헬퍼로 찾는다.
 *
 * ⚠️ **`[data-testid="talk-harness"]` 안쪽만 찾는다 — 전역 금지.** 이 절의 뷰포트 알약은
 *    부록 절(AppendixHarness)과 **같은 라벨 문구**를 쓴다(`leafSizeFor`를 재사용하는 계약이라
 *    문구도 같다). 전역으로 찾으면 DOM에서 먼저 나오는 부록 절 버튼을 집어, 부록의 뷰포트만
 *    바뀌고 이 절은 기본값(데스크탑 576)에 멈춰 있는 채 캡처된다 — 실제로 겪은 사고다(전 컷이
 *    전부 리프폭 576으로 찍혔다, 「좁은 폰 320」을 눌러도). 문항 알약("토론 1 · 소원" 등)·
 *    도움말 토글·칩 텍스트는 이 절에만 있어 스코프가 없어도 사고는 안 났지만, 한 헬퍼로
 *    통일해 같은 함정을 다시 안 만든다.
 *
 * 🔴 **Task 14 — 시트 안쪽도 본다.** roomy(≥480)는 종전대로 `talk-harness` 안에서 칩을 찾지만,
 *    !roomy(폰·아이패드 세로)는 도움말 토글을 누르면 칩이 `ParentHelpSheet`를 통해 `document.body`
 *    끝에 **포털**된다 — `talk-harness` 밖이라 1차 스코프로는 못 찾는다. 두 번째 뿌리로
 *    `[data-testid="talk-help-sheet"]`를 추가한다. 이 testid는 이 하네스의 TalkPage 하나만
 *    만들 수 있어(한 번에 한 장만 뜬다) 전역으로 찾아도 "DOM에서 먼저 나오는 남의 버튼을 집는"
 *    사고가 안 난다 — 위 주석이 경계하는 것과 다른 종류의 전역 쿼리다.
 */
const clickButtonText = (want) => `
(() => {
  const want = ${JSON.stringify(want)};
  const scope = document.querySelector('[data-testid="talk-harness"]');
  const sheet = document.querySelector('[data-testid="talk-help-sheet"]');
  const roots = [scope, sheet].filter(Boolean);
  for (const root of roots) {
    const b = [...root.querySelectorAll('button')]
      .find((n) => (n.textContent || '').trim().startsWith(want));
    if (b) { b.click(); return true; }
  }
  return false;
})()`;

/**
 * 토론 하네스의 액자(들)를 잰다 — `apx_sheet.mjs`의 `READ_FRAMES`와 같은 좌표계 주의가 적용된다.
 * 데스크탑은 리프가 2장(왼쪽 삽화 + 오른쪽 토론), 폰은 1장(그림 띠 위 토론 카드).
 *
 * ⚠️ **`[data-testid="talk-harness-frames"]` 안쪽만 본다** — `PageFrame`(`data-testid="page-frame"`)은
 *    부록 하네스(`AppendixHarness`)와 공유하는 컴포넌트라, `/_design`엔 둘 다 동시에 떠 있다.
 *    전역으로 `page-frame`을 찾으면 부록 하네스의 프레임까지 같은 바운딩박스에 섞여 들어가
 *    클립이 두 절을 통째로 담는다(실측 사고: 576×576 리프를 찍으려다 1180×1484 스크린샷이
 *    나왔다 — 부록 절 상단부터 토론 절 하단까지). 스코프를 주면 그 사고가 구조적으로 안 난다.
 */
const READ_FRAMES = `
(() => {
  const scope = document.querySelector('[data-testid="talk-harness-frames"]');
  if (!scope) return null;
  const frames = [...scope.querySelectorAll('[data-testid="page-frame"]')];
  if (frames.length === 0) return null;
  const badges = [...scope.querySelectorAll('[data-testid="fit-badge"]')].map((n) => (n.textContent || '').trim());

  /* 🔴 Task 14 — 시트(position:fixed)가 떠 있으면 캡처 영역에 시트까지 포함해야 한다("전/후"
     스크린샷이 paper만 보이면 시트가 생긴 사실 자체를 사진으로 못 본다 — 결정은 그림으로).
     시트는 "지금 뷰포트의 바닥"에 붙는 물건이라 그걸 박스에 더하면 되는데, 그러려면 **프레임이
     지금 뷰포트 안에 있어야** 그 "바닥"이 프레임과 같은 자리를 가리킨다. 그런데 이 /_design
     페이지는(다른 절의 효과 때문으로 보인다) 클릭 0번에도 \`scrollY\`가 7000대로 가 있을 때가
     있다 — 그 상태에서 "지금 뷰포트 바닥"을 섞으면 프레임과 아무 상관없는 곳까지 박스가
     벌어진다(실측 사고: 14000px+ 캡처, \`sheet.getBoundingClientRect()\`를 썼을 때도 같은
     병이었다 — position:fixed는 뷰포트 기준이라 +scrollY를 더해도 "문서 좌표"가 안 된다).
     그래서 시트가 있을 때는 **먼저 프레임이 보이는 곳으로 스크롤**해 둘을 같은 뷰포트에
     놓는다 — \`behavior:'instant'\`로 전역 \`scroll-behavior:smooth\`(src/index.css:1012)를
     이긴다(안 그러면 애니메이션 도중 좌표를 읽어 똑같이 어긋난다). */
  const sheet = document.querySelector('[data-testid="talk-help-sheet"]');
  if (sheet) {
    const r0 = frames[0].getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, r0.top + window.scrollY - 40), left: 0, behavior: "instant" });
  }

  const box = frames.reduce((acc, f) => {
    const r = f.getBoundingClientRect();
    return {
      x: Math.min(acc.x, r.left), y: Math.min(acc.y, r.top),
      right: Math.max(acc.right, r.right), bottom: Math.max(acc.bottom, r.bottom),
    };
  }, { x: Infinity, y: Infinity, right: -Infinity, bottom: -Infinity });
  if (sheet) {
    box.x = Math.min(box.x, 0); box.right = Math.max(box.right, window.innerWidth);
    box.bottom = Math.max(box.bottom, window.innerHeight);
  }
  const sx = window.scrollX, sy = window.scrollY;
  return {
    clip: { x: Math.max(0, box.x + sx - 8), y: Math.max(0, box.y + sy - 8),
            width: (box.right - box.x) + 16, height: (box.bottom - box.y) + 16 },
    badges,
    leafW: Math.round(frames[0].getBoundingClientRect().width),
  };
})()`;

/**
 * **이 시트가 재는 유일한 수치** — 토론 리프 자신의 스크롤 넘침.
 * `TalkPage`(`src/components/talk/TalkPage.tsx:62-73`)는 그 자체가 `overflow-y-auto` 상자다.
 * `scrollHeight - clientHeight`가 0을 넘으면 그 상자 안에서 뭔가 잘리거나 스크롤로 숨는다는 뜻 —
 * 계약은 "데스크탑 576 펼침 0 · 폰 371 접힘 0"이고, 판정은 숫자가 아니라 편집장의 눈이 한다.
 *
 * ⚠️ **`[data-testid="talk-harness-frames"]` 안쪽만 본다** — `READ_FRAMES`·`clickButtonText`와
 *    같은 이유다(검수 지적 2026-10-01, fix round 2). `talk-page`는 오늘 한 번에 하나만 뜨므로
 *    전역 쿼리도 우연히는 맞았지만, 그건 "안전"이 아니라 "아직 안 틀렸다"일 뿐이다 — 구조적으로
 *    안전하게 스코프를 맞춘다.
 */
const READ_TALK_OVERFLOW = `
(() => {
  const scope = document.querySelector('[data-testid="talk-harness-frames"]');
  const el = scope?.querySelector('[data-testid="talk-page"]');
  if (!el) return null;
  return Math.round(el.scrollHeight - el.clientHeight);
})()`;

/** 도움말이 펼쳐져 있는가 — 토글을 두 번 누르는 실수(접혔다 열렸다)를 캡처 전에 걸러낸다.
 *  roomy는 종전대로 `talk-harness-frames` 안의 인라인 바디를 본다. !roomy(Task 14)는 인라인
 *  바디가 아예 없고 대신 포털된 \`talk-help-sheet\`가 뜬다 — 둘 중 하나라도 있으면 "열림". */
const READ_HELP_OPEN = `
(() => {
  const scope = document.querySelector('[data-testid="talk-harness-frames"]');
  const inline = scope?.querySelector('[data-testid="talk-help-body"]');
  const sheet = document.querySelector('[data-testid="talk-help-sheet"]');
  return !!(inline || sheet);
})()`;

// ─────────────────────────── 실행 ───────────────────────────

async function captureCut({ cdp, outDir, vp, item, state }) {
  const { send, evaluate } = cdp;
  const frames = await evaluate(READ_FRAMES);
  if (!frames) return null;
  const file = `${vp.replace(/\s+/g, "")}--${item.replace(/[·\s]+/g, "")}--${state}.png`;
  const shot = await send("Page.captureScreenshot", {
    format: "png",
    clip: { ...frames.clip, scale: 1 },
    captureBeyondViewport: true,
  });
  if (shot.result?.data) writeFileSync(join(outDir, file), Buffer.from(shot.result.data, "base64"));
  return {
    뷰포트: vp,
    문항: item,
    상태: state,
    파일: file,
    리프폭: frames.leafW,
    맞음: frames.badges,
    넘침: await evaluate(READ_TALK_OVERFLOW),
  };
}

async function capture({ cdp, outDir, treatment }) {
  const { evaluate } = cdp;
  const cuts = [];

  /* 분리안을 먼저 고른다(§13.2) — 뷰포트·문항 알약과 달리 **한 번만** 누르면 되고, 그 상태는
     이후 알약 클릭에도 유지된다(하네스 state). 못 찾으면 멈춘다 — 못 찾은 채로 찍으면 「현재」
     28컷을 「안 A」라고 부르게 된다(하네스 알약을 전역으로 찾다 겪은 사고와 같은 종류). */
  if (treatment) {
    const ok = await evaluate(clickButtonText(treatment));
    if (!ok) throw new Error(`분리안 알약을 못 찾았다: ${treatment} — /_design 하네스의 라벨을 확인할 것`);
    await sleep(700);
  }

  for (const vp of VIEWPORTS) {
    const okVp = await evaluate(clickButtonText(vp));
    if (!okVp) { console.warn(`  ⚠️ 뷰포트 알약을 못 찾았다: ${vp}`); continue; }
    await sleep(500);

    for (const item of ITEMS) {
      const okItem = await evaluate(clickButtonText(item));
      if (!okItem) { console.warn(`  ⚠️ 문항 알약을 못 찾았다: ${item}`); continue; }
      /* 문항 알약 클릭이 리프 key를 바꿔 TalkPage를 새로 마운트한다 — 접힘 상태로 돌아온다. */
      await sleep(700);

      // 상태 1: 접힘 — 진입 상태 그대로 찍는다.
      const collapsed = await captureCut({ cdp, outDir, vp, item, state: "접힘" });
      if (collapsed) { cuts.push(collapsed); process.stdout.write("."); }
      else { console.warn(`  ⚠️ 액자를 못 찾았다(접힘): ${vp} / ${item}`); }

      // 상태 2: 펼침+칩 — 실제 아이가 가는 경로 그대로 클릭한다(토글 → 셋째 칩).
      const okToggle = await evaluate(clickButtonText(HELP_TOGGLE_TEXT));
      if (!okToggle) { console.warn(`  ⚠️ 도움말 토글을 못 찾았다: ${vp} / ${item}`); continue; }
      await sleep(400); // animate-pop
      const opened = await evaluate(READ_HELP_OPEN);
      if (!opened) { console.warn(`  ⚠️ 도움말이 안 펼쳐졌다: ${vp} / ${item}`); continue; }
      const okChip = await evaluate(clickButtonText(THIRD_CHIP_TEXT));
      if (!okChip) console.warn(`  ⚠️ 셋째 칩을 못 찾았다: ${vp} / ${item}`);
      await sleep(400);

      const expanded = await captureCut({ cdp, outDir, vp, item, state: "펼침+칩" });
      if (expanded) { cuts.push(expanded); process.stdout.write("."); }
      else { console.warn(`  ⚠️ 액자를 못 찾았다(펼침): ${vp} / ${item}`); }
    }
  }
  process.stdout.write("\n");
  return cuts;
}

/**
 * 편집장 제출물 — apx_sheet.mjs와 같은 꼴(컷 격자 + baseline 전/후 쌍 + 태그·메모 + 하단 트레이).
 * 🔴 읽기 전용으로 내지 않는다(WORKFLOW §0.1.2) — 컷마다 태그·메모가 붙고 하단 트레이에 쌓여
 *    편집장이 ⌘C 한 번으로 돌려준다. `navigator.clipboard`는 이 런타임에서 막혀 있어 복사
 *    버튼 대신 `[전체 선택]`을 둔다(apx_sheet.mjs와 같은 이유).
 */
function writeSheet({ outDir, baseline, cuts, stamp }) {
  const rel = (dir, file) => relative(outDir, join(dir, file)) || file;
  const TAGS = ["너무 작다", "너무 크다", "간격 넓다", "간격 좁다", "위치 이상", "잘림", "색·대비", "조잡함"];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

  const cell = (c, i) => {
    const bad = c.맞음.filter((b) => b.includes("넘침"));
    const over = c.넘침 ?? 0;
    const key = `${c.뷰포트} · ${c.문항} · ${c.상태}`;
    const id = `c${i}`;
    return `<figure data-key="${esc(key)}">
      <figcaption><span class="n">${String(i + 1).padStart(2, "0")}</span> ${esc(key)}</figcaption>
      <div class="pair">
        ${baseline && existsSync(join(baseline, c.파일))
          ? `<div><span class="tag">전</span><img loading="lazy" src="${rel(baseline, c.파일)}" alt=""></div>` : ""}
        <div><span class="tag">${baseline ? "후" : "현재"}</span><img loading="lazy" src="${c.파일}" alt=""></div>
      </div>
      <dl>
        <dt>리프 맞음</dt><dd class="${bad.length ? "bad" : "ok"}">${bad.length ? bad.join(" · ") : "넘침 없음"}</dd>
        <dt>talk-page 넘침</dt><dd class="${over > 0 ? "bad" : "ok"}">${over > 0 ? `${over}px` : "0px"}</dd>
        <dt>리프폭</dt><dd>${c.리프폭}px</dd>
      </dl>
      <div class="tags">
        ${TAGS.map((t) => `<label><input type="checkbox" data-cut="${id}" value="${esc(t)}"><span>${esc(t)}</span></label>`).join("")}
      </div>
      <input class="memo" data-cut="${id}" placeholder="이 컷에서 고칠 것 (선택)">
    </figure>`;
  };

  const html = `<title>토론 조판 ${stamp}</title>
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
  <h1>토론 조판 · ${stamp}</h1>
  <p class="lede">${cuts.length}컷(${new Set(cuts.map((c) => c.문항)).size}문항 × 2상태 × ${new Set(cuts.map((c) => c.뷰포트)).size}치수).
  <b>고칠 것이 보이면 그 컷에 바로 적어 주세요</b> — 태그를 누르거나 메모를 쓰면 아래에 쌓입니다.
  <code>talk-page 넘침</code>은 곁들인 수치이고 <b>판정은 눈으로</b> 합니다 — 계약은 데스크탑 576
  펼침 0 · 폰 371 접힘 0.</p>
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
  const { url, outDir, baseline, renderOnly, treatment } = parseArgs(process.argv);
  mkdirSync(outDir, { recursive: true });

  if (renderOnly) {
    const prev = JSON.parse(readFileSync(join(outDir, "report.json"), "utf8"));
    writeSheet({ outDir, baseline: baseline && resolve(baseline), cuts: prev.cuts, stamp: prev.stamp });
    console.log(`시트만 다시 그렸다(${prev.cuts.length}컷): ${join(outDir, "sheet.html")}`);
    return;
  }

  const port = 9600 + Math.floor(process.pid % 100);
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
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1600, height: 1200, deviceScaleFactor: 2, mobile: false,
    });
    await cdp.send("Page.navigate", { url });
    await sleep(4000);
    cuts = await capture({ cdp, outDir, treatment });
  } finally {
    chrome.kill();
  }

  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  writeFileSync(join(outDir, "report.json"), JSON.stringify({ url, stamp, cuts }, null, 2));
  writeSheet({ outDir, baseline: baseline && resolve(baseline), cuts, stamp });

  // ── 사람이 읽을 요약. ⚠️ 점수를 매기지 않는다 — 숫자는 곁들임, 판정은 눈.
  console.log(`\n토론 대조 시트 — ${cuts.length}컷\n`);
  for (const c of cuts) {
    const bad = c.맞음.filter((b) => b.includes("넘침"));
    const over = c.넘침 ?? 0;
    const flags = [
      bad.length ? `⚠️ 리프 ${bad.join(" · ")}` : null,
      over > 0 ? `⚠️ talk-page 넘침 ${over}px` : null,
    ].filter(Boolean);
    console.log(`  ${c.뷰포트.padEnd(12)} ${c.문항.padEnd(14)} ${c.상태.padEnd(8)} ${flags.length ? flags.join(" / ") : "ok"}`);
  }
  console.log(`\n시트: ${join(outDir, "sheet.html")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
