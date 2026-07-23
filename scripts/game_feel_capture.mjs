#!/usr/bin/env node
/**
 * 게임필 계측 하네스 — 결정적 순간을 잡고 수치를 낸다.
 *
 * 계획: docs/superpowers/plans/2026-07-20-game-feel-layer-plan.md (P1)
 * 루브릭: docs/superpowers/specs/2026-07-20-game-feel-rubric.md
 *
 * ## 왜 이게 필요한가
 * 피하기 프로토타입에 대해 5회 연속 사용자가 먼저 문제를 발견했다. 되짚어 보니
 * 원인은 판단력이 아니라 **결정적 순간을 안 잡은 것**이었다 — 겹치는 순간, 성공하는
 * 순간을 한 번도 캡처하지 않았다. 잡은 것은 대체로 바로 알아봤다.
 *
 * ## 어떻게 잡는가
 * 게임 play 단계는 rAF 루프라 밖에서 폴링하면 사건을 놓친다. 그래서 **페이지 안에
 * rAF 레코더를 심어** 매 프레임을 기록하고, 밖에서는 그 기록을 잘라 읽는다.
 * (`2026-07-19-game-verification-standard.md` §1ⓔ: play 단계는 스크린샷이 아니라 DOM 계측)
 *
 * ## ⚠️ 이 스크립트가 하지 않는 것
 * **판정하지 않는다.** 수치와 스크린샷만 낸다. "재미있는가"는 아이가, "이 정도면 됐나"는
 * 사람이 판정한다. 자동 점수화로 키우면 그건 judge를 스크립트로 다시 짓는 것이다
 * (계획서 §1 킬스위치).
 *
 * ## 전제
 * - headless Chrome + CDP. `ws` 패키지 없이 Node 18+ 내장 WebSocket 사용
 * - dev 서버가 이미 떠 있어야 한다 (`npm run dev` → http://localhost:8080)
 * - 게임이 `data-game-probe` / `data-hero` / `data-obstacle` 훅을 노출해야 한다
 *
 * ## 사용
 *   node scripts/game_feel_capture.mjs
 *   node scripts/game_feel_capture.mjs --url http://localhost:8080/game-demo?game=dodge
 *   node scripts/game_feel_capture.mjs --viewport 390x844 --out /tmp/gf
 */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ─────────────────────────────── 설정 ───────────────────────────────

const CHROME =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** 계획서 §4 가정 13 — 뷰포트 2종 고정 */
const DEFAULT_VIEWPORTS = [
  { name: "mobile", w: 390, h: 844 },
  { name: "desktop", w: 1440, h: 900 },
];

const DEFAULT_URL = "http://localhost:8080/game-demo?game=dodge";
const DEFAULT_OUT = "/tmp/game-feel";

/** rAF 레코더가 유지할 최대 샘플 수 — 60fps × 20초. 메모리 폭주 방지 */
const MAX_SAMPLES = 1200;

function parseArgs(argv) {
  const out = { url: DEFAULT_URL, outDir: DEFAULT_OUT, viewports: DEFAULT_VIEWPORTS };
  for (let i = 2; i < argv.length; i += 2) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--url") out.url = v;
    else if (k === "--out") out.outDir = v;
    else if (k === "--viewport") {
      const [w, h] = v.split("x").map(Number);
      out.viewports = [{ name: `${w}x${h}`, w, h }];
    }
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ────────────────────────── CDP 최소 클라이언트 ──────────────────────────

async function connectCdp(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  const { webSocketDebuggerUrl } = await res.json();

  const ws = new WebSocket(webSocketDebuggerUrl);
  let nextId = 0;
  const pending = new Map();
  const events = [];

  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method) {
      events.push(msg);
    }
  });
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));

  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++nextId;
      // ⚠️ 타임아웃 필수 — CDP 연결이 죽으면 응답이 영영 안 와 하네스가 행이 된다
      //    (2026-07-20 166s 행). 죽은 호출은 null로 흘려보내 다음 단계로 넘어간다.
      const timer = setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          resolve({ result: { result: { value: null } } });
        }
      }, 8000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      ws.send(JSON.stringify({ id, method, params }));
    });

  /** 페이지에서 식을 평가해 값만 돌려준다. 예외는 null */
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return r.result?.result?.value ?? null;
  };

  return { send, evaluate, events };
}

// ───────────────────── 페이지에 심을 rAF 레코더 ─────────────────────

/**
 * 매 프레임 상태를 기록한다. 밖에서 폴링하면 사건 사이를 건너뛰므로,
 * **기록은 안에서 하고 판독은 밖에서** 한다.
 */
const RECORDER_SRC = `
(() => {
  if (window.__gf) return "already";
  const MAX = ${MAX_SAMPLES};
  window.__gf = { samples: [], marks: [] };

  const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };

  const sample = () => {
    const probe = document.querySelector('[data-game-probe]');
    const hero  = document.querySelector('[data-hero]');
    const cs    = hero ? getComputedStyle(hero) : null;
    const hr    = hero ? hero.getBoundingClientRect() : null;

    const obstacles = [...document.querySelectorAll('[data-obstacle]')].map((n) => ({
      kind: n.dataset.obstacle,
      x: num(n.dataset.x),
    }));

    // 연출 요소 — P3에서 [data-fx]가 생긴다. 없으면 0으로 기록해 "비어 있음"을 증명한다.
    const fx = document.querySelectorAll('[data-fx]').length;

    return {
      t: performance.now(),
      cleared: probe ? num(probe.dataset.cleared) : null,
      hits:    probe ? num(probe.dataset.hits)    : null,
      gameT:   probe ? num(probe.dataset.t)       : null,
      pose:    hero ? hero.dataset.hero : null,
      // 주인공 세로 위치·크기 — idle·점프·스쿼시를 전부 여기서 읽는다
      heroTop:    hr ? Math.round(hr.top) : null,
      heroBottom: hr ? Math.round(hr.bottom) : null,
      heroH:      hr ? Math.round(hr.height) : null,
      heroTransform: cs ? cs.transform : null,
      obstacles,
      fx,
    };
  };

  const loop = () => {
    const s = sample();
    window.__gf.samples.push(s);
    if (window.__gf.samples.length > MAX) window.__gf.samples.shift();
    window.__gf._raf = requestAnimationFrame(loop);
  };
  loop();

  window.__gfMark = (label) => {
    window.__gf.marks.push({ label, t: performance.now() });
  };
  return "ok";
})()
`;

// ─────────────────────────── 페이지 조작 헬퍼 ───────────────────────────

/** 버튼을 라벨로 찾아 pointerdown을 쏜다 (게임 버튼은 onClick이 아니라 onPointerDown) */
const pressExpr = (label) => `
(() => {
  const b = [...document.querySelectorAll('button')].find((n) => n.textContent.includes('${label}'));
  if (!b) return false;
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  window.__gfMark && window.__gfMark('press:${label}');
  return true;
})()
`;

/** 아직 주인공을 지나지 않은 가장 가까운 장애물의 x (없으면 999) */
const nearestExpr = (kind) => `
(() => {
  const xs = [...document.querySelectorAll('[data-obstacle="${kind}"]')]
    .map((n) => parseFloat(n.dataset.x))
    .filter((x) => Number.isFinite(x) && x > 20)
    .sort((a, b) => a - b);
  return xs.length ? xs[0] : 999;
})()
`;

/** 조건이 참이 될 때까지 기다린다. 타임아웃이면 false */
async function waitFor(evaluate, expr, predicate, timeoutMs = 15000, stepMs = 40) {
  let waited = 0;
  while (waited < timeoutMs) {
    const v = await evaluate(expr);
    if (predicate(v)) return v;
    await sleep(stepMs);
    waited += stepMs;
  }
  return false;
}

// ─────────────────────────── 순간별 판독 ───────────────────────────

/**
 * M1 생명감(S1) — 무입력 상태에서 주인공이 움직이는가.
 * 착지 상태(pose=stand)인 샘플만 모아 transform·높이가 변하는지 본다.
 */
function readIdle(samples) {
  const stand = samples.filter((s) => s.pose === "stand");
  if (stand.length < 20) return { 판정: "샘플부족", 표본: stand.length };

  // ⚠️ **주인공 자신의 transform만 본다.** getBoundingClientRect().top을 쓰면
  //    화면 흔들림(컨테이너 transform)이 섞여 idle이 없는데도 "움직임 있음"이 된다
  //    — 첫 실행에서 실제로 오탐이 났다(2026-07-20).
  const transforms = new Set(stand.map((s) => s.heroTransform).filter(Boolean));
  const heights = stand.map((s) => s.heroH).filter((v) => v !== null);
  const 높이변화 = heights.length ? Math.max(...heights) - Math.min(...heights) : 0;

  return {
    표본: stand.length,
    고유transform수: transforms.size,
    높이변화px: 높이변화,
    // 계획서 가정 11 — idle 진폭 2~4px. transform이 매 프레임 같으면 얼어 있는 것이다.
    판정: transforms.size > 1 ? "움직임 있음" : "🔴 정지 — idle 없음",
  };
}

/**
 * M2 성공 피드백(S2) — 장애물을 통과한 순간 무엇이 일어나는가.
 * cleared가 증가한 프레임을 찾아 직후 3프레임의 연출 요소 수를 본다.
 */
function readSuccess(samples) {
  const events = [];
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const cur = samples[i];
    if (prev.cleared === null || cur.cleared === null) continue;
    if (cur.cleared > prev.cleared) {
      const after = samples.slice(i, i + 3);
      events.push({
        직전fx: prev.fx,
        직후fx: after.map((s) => s.fx),
        최대fx: Math.max(...after.map((s) => s.fx)),
      });
    }
  }
  if (events.length === 0) return { 판정: "성공 순간 없음(장애물을 못 피함)" };

  const 최대 = Math.max(...events.map((e) => e.최대fx));
  return {
    성공횟수: events.length,
    통과직후_최대연출요소: 최대,
    // 루브릭 C — 성공 시 최소 3개가 동시에 일어나야 한다
    판정: 최대 >= 3 ? "보상 있음" : `🔴 보상 없음 — 통과해도 연출 ${최대}개`,
    표본: events.slice(0, 3),
  };
}

/**
 * M3 히트스톱(S3) — 부딪힌 직후 월드가 멎는가.
 * hits가 증가한 프레임 직후 장애물 x 이동량을 본다. 멎으면 ≈0이다.
 */
function readHitStop(samples) {
  const events = [];
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const cur = samples[i];
    if (prev.hits === null || cur.hits === null) continue;
    if (cur.hits > prev.hits) {
      const after = samples.slice(i, i + 4);
      const dx = [];
      for (let k = 1; k < after.length; k++) {
        const a = after[k - 1].obstacles[0];
        const b = after[k].obstacles[0];
        if (a && b && a.x !== null && b.x !== null) dx.push(+Math.abs(b.x - a.x).toFixed(2));
      }
      events.push({ 직후_장애물이동: dx, 직전fx: prev.fx, 직후최대fx: Math.max(...after.map((s) => s.fx)) });
    }
  }
  if (events.length === 0) return { 판정: "피격 순간 없음(전부 피함)" };

  const 최소이동 = Math.min(...events.flatMap((e) => e.직후_장애물이동).filter((v) => v !== undefined));
  return {
    피격횟수: events.length,
    직후_최소이동량: Number.isFinite(최소이동) ? 최소이동 : null,
    // 히트스톱이 있으면 한 프레임이라도 이동량이 0에 가깝다
    판정: Number.isFinite(최소이동) && 최소이동 < 0.15 ? "멎음" : "🔴 히트스톱 없음 — 그대로 흐른다",
    표본: events.slice(0, 3),
  };
}

/**
 * M4 입력 버퍼(S4) — 착지 직전 점프 입력이 착지 순간 발동하는가.
 * 점프 → 하강 중 입력 → 착지 후 다시 떠오르면 버퍼가 있는 것이다.
 */
async function probeJumpBuffer(evaluate) {
  const heroTopExpr = `(() => { const n = document.querySelector('[data-hero]'); return n ? Math.round(n.getBoundingClientRect().top) : null })()`;
  const poseExpr = `(() => { const n = document.querySelector('[data-hero]'); return n ? n.dataset.hero : null })()`;

  // 1) 점프
  await evaluate(pressExpr("점프"));
  await sleep(60);

  // 2) 하강해서 땅에 거의 닿을 때까지 기다린다
  const baseline = await evaluate(heroTopExpr);
  let last = baseline;
  let descending = false;
  for (let i = 0; i < 120; i++) {
    const top = await evaluate(heroTopExpr);
    if (top === null) break;
    if (top > last) descending = true; // top이 커진다 = 내려온다
    // 착지 직전: 원래 높이의 90% 이상 돌아옴
    if (descending && top >= baseline - 6) break;
    last = top;
    await sleep(16);
  }

  // 3) 착지 직전에 점프를 누른다 — 버퍼가 없으면 무시된다
  await evaluate(pressExpr("점프"));
  const pressedAt = Date.now();

  // 4) 착지 후 150ms 안에 다시 떠오르는가
  let rose = false;
  let poseSeen = [];
  while (Date.now() - pressedAt < 220) {
    const [top, pose] = await Promise.all([evaluate(heroTopExpr), evaluate(poseExpr)]);
    poseSeen.push(pose);
    if (top !== null && baseline !== null && top < baseline - 10) {
      rose = true;
      break;
    }
    await sleep(16);
  }

  return {
    판정: rose ? "버퍼 있음 — 착지 직전 입력이 먹었다" : "🔴 버퍼 없음 — 입력이 씹혔다",
    관찰포즈: [...new Set(poseSeen)].filter(Boolean),
  };
}

/** 치수 계약(spec §11) — 서기 > 개구부 > 숙임 */
async function readDimensions(evaluate) {
  const rect = (sel) => `
    (() => { const n = document.querySelector('${sel}'); if (!n) return null;
      const r = n.getBoundingClientRect();
      return { h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top) } })()`;

  // ⚠️ 아치가 화면에 있을 때 재야 한다. 없는 순간에 재면 개구부가 null이 되고
  //    치수 계약(서기 > 개구부 > 숙임)을 검증할 수 없다 — 첫 실행에서 실제로 그랬다.
  const poseExpr = `(() => { const n = document.querySelector('[data-hero]'); return n ? n.dataset.hero : null })()`;
  await waitFor(evaluate, `document.querySelectorAll('[data-obstacle="high"]').length`, (n) => n > 0, 12000);
  // 공중이면 숙이기가 안 먹으므로 착지를 기다린다
  await waitFor(evaluate, poseExpr, (p) => p === "stand", 3000);

  const stand = await evaluate(rect("[data-hero]"));
  await evaluate(pressExpr("숙이기"));
  await sleep(220);
  const duck = await evaluate(rect("[data-hero]"));
  const gate = await evaluate(rect('[data-obstacle="high"]'));

  // gate.webp는 컷아웃 후 개구부가 전체 높이의 약 76% (spec §11)
  const 개구부 = gate ? Math.round(gate.h * 0.76) : null;

  return {
    서기: stand?.h ?? null,
    숙임: duck?.h ?? null,
    아치전체: gate?.h ?? null,
    개구부: 개구부,
    "주인공/아치배율": stand && gate ? +(stand.h / gate.h).toFixed(2) : null,
    "서기>개구부(막힘)": stand && 개구부 ? stand.h > 개구부 : null,
    "숙임<개구부(통과)": duck && 개구부 ? duck.h < 개구부 : null,
  };
}

// ─────────────────────────── 뷰포트 1회 실행 ───────────────────────────

async function runViewport({ url, outDir, viewport, cdp }) {
  const { send, evaluate, events } = cdp;
  const tag = viewport.name;
  const shot = async (name) => {
    const r = await send("Page.captureScreenshot", { format: "png" });
    const path = join(outDir, `${tag}-${name}.png`);
    writeFileSync(path, Buffer.from(r.result.data, "base64"));
    return path;
  };

  await send("Emulation.setDeviceMetricsOverride", {
    width: viewport.w,
    height: viewport.h,
    deviceScaleFactor: 2,
    mobile: viewport.w < 700,
  });
  await send("Page.navigate", { url });
  await sleep(4000);

  // [ADR-0016] 진입 화면·시작 버튼은 사라졌다 — 포털(1.3s)이 지나면 바로 플레이라
  // 위 4s 대기로 이미 플레이 중이다. 버튼 탐색은 구셸 호환 잔재(항상 false여도 무해).
  const introShot = await shot("01-entry");
  const started = await evaluate(`
    (() => { const b = [...document.querySelectorAll('button')].find((n) => /보자|가자/.test(n.textContent));
      if (!b) return false; b.click(); return true })()`);
  await sleep(1200);

  const recorder = await evaluate(RECORDER_SRC);

  // ── M1 생명감: 2초간 아무것도 누르지 않는다 ──
  await sleep(2000);
  const idleSamples = await evaluate(`window.__gf ? window.__gf.samples.slice() : []`);
  const idle = readIdle(idleSamples ?? []);
  const idleShot = await shot("02-idle");

  // ── M2 성공: 장애물이 올 때마다 올바르게 대응한다 ──
  // ⚠️ 대기가 라운드를 소모하면 한 번도 성공 못 하고 끝난다 — 첫 실행에서 실제로 그랬다.
  //    "가까워질 때까지 기다린다"와 "라운드"를 분리한다.
  let 성공시도 = 0;
  const 목표시도 = 5;
  while (성공시도 < 목표시도) {
    // 어느 종류든 주인공 앞 34% 안으로 들어올 때까지 기다린다
    const 도달 = await waitFor(
      evaluate,
      `(() => {
        const xs = [...document.querySelectorAll('[data-obstacle]')]
          .map((n) => ({ k: n.dataset.obstacle, x: parseFloat(n.dataset.x) }))
          .filter((o) => Number.isFinite(o.x) && o.x > 20)
          .sort((a, b) => a.x - b.x);
        return xs.length ? JSON.stringify(xs[0]) : null;
      })()`,
      (v) => v !== null && JSON.parse(v).x <= 34,
      6000,
      30,
    );
    if (도달 === false) break;
    const { k } = JSON.parse(도달);
    await evaluate(pressExpr(k === "high" ? "숙이기" : "점프"));
    성공시도 += 1;
    await sleep(500); // 장애물이 지나가고 판정이 끝날 때까지
  }
  const successShot = await shot("03-success");

  // ── M3 피격: 4초간 아무것도 안 눌러 일부러 부딪힌다 ──
  await sleep(4200);
  const hitShot = await shot("04-hit");

  const playSamples = (await evaluate(`window.__gf ? window.__gf.samples.slice() : []`)) ?? [];
  const success = readSuccess(playSamples);
  const hitStop = readHitStop(playSamples);

  // ── M4 입력 버퍼 ──
  const buffer = await probeJumpBuffer(evaluate);

  // ── 치수 계약 ──
  const dims = await readDimensions(evaluate);
  const duckShot = await shot("05-duck");

  const consoleErrors = events
    .filter((e) => e.method === "Runtime.consoleAPICalled" && e.params.type === "error")
    .map((e) => e.params.args?.[0]?.value);
  const logErrors = events
    .filter((e) => e.method === "Log.entryAdded" && e.params.entry.level === "error")
    .map((e) => e.params.entry.text);

  return {
    뷰포트: `${viewport.w}x${viewport.h}`,
    시작됨: started,
    레코더: recorder,
    샘플수: playSamples.length,
    "M1 생명감(S1)": idle,
    "M2 성공보상(S2)": success,
    "M3 히트스톱(S3)": hitStop,
    "M4 입력버퍼(S4)": buffer,
    치수계약: dims,
    콘솔에러: consoleErrors,
    로그에러: logErrors,
    스크린샷: [introShot, idleShot, successShot, hitShot, duckShot],
  };
}

// ────────────────────────────── 진입점 ──────────────────────────────

async function main() {
  const { url, outDir, viewports } = parseArgs(process.argv);
  mkdirSync(outDir, { recursive: true });

  const port = 9400 + Math.floor(process.pid % 100);
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${join(outDir, "chrome-profile")}`,
      "--no-first-run",
      "--autoplay-policy=no-user-gesture-required",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  const report = { url, 시각: new Date().toISOString(), 뷰포트별: [] };
  try {
    await sleep(2500);
    const cdp = await connectCdp(port);
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");
    await cdp.send("Page.enable");

    for (const viewport of viewports) {
      report.뷰포트별.push(await runViewport({ url, outDir, viewport, cdp }));
    }
  } finally {
    chrome.kill();
  }

  const jsonPath = join(outDir, "report.json");
  writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  // 사람이 읽을 요약 — ⚠️ 점수를 매기지 않는다. 판정은 사람이 한다(계획서 §1 킬스위치)
  console.log(`\n게임필 계측 — ${url}\n`);
  for (const v of report.뷰포트별) {
    console.log(`■ ${v.뷰포트}  (샘플 ${v.샘플수}프레임)`);
    console.log(`  M1 생명감    ${v["M1 생명감(S1)"].판정}`);
    console.log(`  M2 성공보상  ${v["M2 성공보상(S2)"].판정}`);
    console.log(`  M3 히트스톱  ${v["M3 히트스톱(S3)"].판정}`);
    console.log(`  M4 입력버퍼  ${v["M4 입력버퍼(S4)"].판정}`);
    const d = v.치수계약;
    console.log(
      `  치수         서기 ${d.서기} · 개구부 ${d.개구부} · 숙임 ${d.숙임} · 배율 ${d["주인공/아치배율"]}`,
    );
    console.log(`  콘솔에러     ${v.콘솔에러.length + v.로그에러.length}건`);
    console.log("");
  }
  console.log(`리포트: ${jsonPath}`);
  console.log(`스크린샷: ${outDir}\n`);
  process.exit(0);
}

main().catch((err) => {
  console.error("[game-feel-capture] 실패:", err);
  process.exit(1);
});
