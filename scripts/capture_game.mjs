/**
 * capture_game.mjs — 랜딩 게임 시연 영상/스틸 캡처.
 * 설계: docs/superpowers/specs/2026-08-29-landing-game-demo-design.md §4
 *
 * ## 왜 이 방식인가
 * `/game-demo?slot=`이 **이미 실제 슬롯을 그대로 렌더한다**(그 파일 헤더 — 저작 검수용).
 * 별도 시연 하네스를 만들지 않고 진짜 화면을 녹화한다 — 시연이 제품보다 앞서가지 않는다.
 * 게임을 고치면 같은 명령으로 다시 뽑으면 된다(자산 노후 대비 절차 = 스펙 §7).
 *
 * ## 주인공
 * `?character=/__capture/hero.webp`로 넘기고 그 요청을 playwright가 가로채 로컬 파일
 * (`scripts/capture/hero.webp`)로 응답한다. `public/`에 두지 않는 이유 = 프로덕션 번들 무게.
 * 화이트리스트는 `src/lib/qaCharacter.ts`가 소유한다(같은 출처 절대경로만).
 *
 * ## 사용
 *   npm run dev                              (다른 터미널, :8080)
 *   node scripts/capture_game.mjs --still    스틸 3장  → scripts/capture/still-<slot>.png
 *   node scripts/capture_game.mjs --video    원본 3편  → scripts/capture/raw-<slot>.webm
 *   node scripts/capture_game.mjs --encode   배포본    → public/assets/landing-game/
 */
import { chromium } from "playwright";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, existsSync, renameSync, readdirSync, unlinkSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "scripts/capture");
const DIST = resolve(ROOT, "public/assets/landing-game");
const HERO = resolve(OUT, "hero.webp");
const BASE = "http://localhost:8080";
/** 캡처 전용 가짜 경로 — 실제 파일은 리포에만 있고 playwright가 이 요청을 가로채 응답한다 */
const HERO_PATH = "/__capture/hero.webp";

/**
 * 뷰포트. 게임은 화면 전체를 덮으므로(`GameStage`가 `h-full w-full`) **찍는 뷰포트가 곧 화면 비율**이다.
 * - 기본(폰 세로 390×844): 실사용 주력 비율
 * - `--desktop`(1440×900): 랜딩 데스크탑에 그대로 넣고 모바일은 좌우를 크롭하는 안
 * ⚠️ 게임 배경 자산에 가로 전용 버전은 **없다**(`gameAssets.ts` — wide 변형 0건).
 *    같은 그림이 늘어나거나 잘리므로, 어느 쪽이 성립하는지는 눈으로 판정해야 한다.
 */
const DESKTOP = process.argv.includes("--desktop");
/**
 * `--tall N` — 세로 캡처의 높이를 바꿔 **랜딩이 먹는 세로**를 조절한다.
 * 실기기 비율(844)로 찍으면 9:19.5라 폭 210px일 때 높이가 455px가 되어 폰 랜딩에서
 * 한 화면을 거의 다 먹는다. 게임은 `h-full`이라 **프레임이 짧아지면 스스로 다시 배치**하므로,
 * 잘라내는 대신 짧은 프레임으로 찍는 것이 맞다(잘라내면 UI와 지평선이 함께 날아간다).
 */
const tallArg = (() => { const i = process.argv.indexOf("--tall"); return i > -1 ? Number(process.argv[i + 1]) : null; })();
const VIEWPORT = DESKTOP ? { width: 1440, height: 900 } : { width: 390, height: tallArg || 844 };

/**
 * 편집장 선택 3슬롯(2026-08-29). **순서가 곧 랜딩 재생 순서**이고
 * `src/lib/gamePlayDemoCopy.ts`의 `GAME_DEMO_CLIPS`와 같아야 한다.
 *
 * 탭 좌표는 뷰포트 **비율**(0~1)이다 — 해상도를 바꿔도 안 깨진다.
 * 제스처의 출처는 `src/pages/PlayIndex.tsx`의 `OP` 표다.
 */
const SHOTS = [
  // leaf — "쓸기": 로스터 **유일한 비-탭 제스처**. 낙엽을 쓸어 중앙 더미로 모은다
  { slot: "nature.2", gesture: "swipe", everyMs: 520,
    strokes: [[[0.22, 0.62], [0.5, 0.72]], [[0.78, 0.6], [0.5, 0.72]], [[0.3, 0.8], [0.52, 0.7]], [[0.7, 0.82], [0.5, 0.7]]] },
  // rhythm — "박자 탭": 빛이 발판에 앉는 순간 톡. 발판이 아래쪽 띠를 따라 온다
  { slot: "growth.2", gesture: "tap", everyMs: 700, taps: [[0.5, 0.66]] },
  // dodge — "폴짝": 어디를 눌러도 점프라 위치는 고정, 리듬만 맞춘다
  { slot: "adventure.0", gesture: "tap", everyMs: 880, taps: [[0.5, 0.7]] },
];

/** 아이리스(450ms) + 진입 시연(2000ms 지연 + 연기)이 끝나고 아이 차례가 될 때까지 */
const SETTLE_MS = 3600;
/** 한 편의 조작 길이 상한 — 스펙 §3.4 "편당 ≤12초" */
const PLAY_MS = 11_000;

const mode = process.argv.includes("--video") ? "video"
  : process.argv.includes("--encode") ? "encode" : "still";

/**
 * `--slots a.0,b.1` — 확정 3편 말고 **다른 슬롯도 스틸로 비교**할 수 있게 한다.
 * 편집장 체크포인트에서 "이걸로 바꿀까"를 말이 아니라 실제 화면으로 판정하기 위한 통로다.
 * 탭 패턴은 중앙 근처 기본값을 쓴다 — 비교용이라 슬롯별로 최적화하지 않는다.
 */
const slotsArg = (() => { const i = process.argv.indexOf("--slots"); return i > -1 ? process.argv[i + 1] : null; })();
if (slotsArg) {
  SHOTS.length = 0;
  for (const slot of slotsArg.split(",").map((x) => x.trim()).filter(Boolean)) {
    SHOTS.push({ slot, gesture: "tap", everyMs: 500, taps: [[0.5, 0.45], [0.4, 0.55], [0.6, 0.4], [0.5, 0.6]] });
  }
}

// ── 인코딩만 하는 경로 (브라우저 안 띄운다) ────────────────────────────────
if (mode === "encode") {
  mkdirSync(DIST, { recursive: true });
  for (const { slot } of SHOTS) {
    const raw = resolve(OUT, `raw-${slot}.webm`);
    if (!existsSync(raw)) throw new Error(`원본 없음: ${raw} — 먼저 --video 로 녹화한다`);
    const vf = "scale=540:-2";
    // VP9: CRF가 낮을수록 고화질. 31은 랜딩용으로 충분하고 무게가 예산 안에 든다.
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-t", "12", "-an", "-vf", vf,
      "-c:v", "libvpx-vp9", "-crf", "31", "-b:v", "0", resolve(DIST, `${slot}.webm`)]);
    // mp4 폴백 — Safari 구버전. faststart라야 첫 프레임이 빨리 뜬다.
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-t", "12", "-an", "-vf", vf,
      "-c:v", "libx264", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
      resolve(DIST, `${slot}.mp4`)]);
    // 포스터 = 4초 지점(게임이 한창인 프레임). 첫 프레임은 아이리스가 덜 열려 못 쓴다.
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", "4", "-i", raw, "-frames:v", "1", "-vf", vf,
      "-q:v", "6", resolve(DIST, `${slot}.jpg`)]);
    const kb = (f) => Math.round(statSync(resolve(DIST, f)).size / 1024);
    console.log(`✓ ${slot}  webm ${kb(`${slot}.webm`)}KB · mp4 ${kb(`${slot}.mp4`)}KB · jpg ${kb(`${slot}.jpg`)}KB`);
  }
  const total = SHOTS.reduce((n, s) => n + statSync(resolve(DIST, `${s.slot}.webm`)).size, 0);
  console.log(`webm 합계 ${Math.round(total / 1024)}KB (예산 1800KB)`);
  process.exit(total > 1800 * 1024 ? 1 : 0);
}

// ── 브라우저 경로 ──────────────────────────────────────────────────────────
if (!existsSync(HERO)) throw new Error(`주인공 없음: ${HERO} — node scripts/gen_capture_hero.mjs`);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
for (const shot of SHOTS) {
  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 3,
    // 시연은 모션이 있어야 성립한다 — 여기서 reduce면 게임이 정지 화면으로 찍힌다
    reducedMotion: "no-preference",
    ...(mode === "video" ? { recordVideo: { dir: OUT, size: { width: 1170, height: 2532 } } } : {}),
  });
  const page = await ctx.newPage();
  // ⚠️ glob("**/__capture/hero.webp")을 쓰면 **주소창 URL에도 걸린다** — goto URL이
  //    `?character=/__capture/hero.webp`로 끝나서 페이지 이동 자체가 가로채여 초상 이미지가
  //    통째로 렌더됐다(실측 2026-08-29). 그래서 **경로로만** 판정한다.
  await page.route(
    (url) => url.pathname === HERO_PATH,
    (r) => r.fulfill({ path: HERO, contentType: "image/webp" }),
  );
  await page.goto(`${BASE}/game-demo?slot=${shot.slot}&character=${HERO_PATH}`, { waitUntil: "networkidle" });
  // 검수 전용 UI(슬롯 칩·게임 전환 칩)를 지운다 — 홍보 영상에 "slot: … → dodge"가 찍히면 안 된다.
  // 표식은 `GameDemo.tsx`의 `data-devchrome`이다(클래스명으로 잡으면 마감 수정마다 조용히 깨진다).
  await page.addStyleTag({ content: "[data-devchrome]{display:none !important}" });
  await page.waitForTimeout(SETTLE_MS);

  const px = ([x, y]) => [x * VIEWPORT.width, y * VIEWPORT.height];
  /**
   * 한 번의 조작. 엔진마다 제스처가 다르다 — 출처는 `src/pages/PlayIndex.tsx`의 `OP` 표다.
   * ⚠️ leaf는 **탭이 아니라 쓸기**다. 탭으로 찍으면 아무 일도 안 일어난 화면이 녹화된다.
   */
  const act = async (i) => {
    if (shot.gesture === "swipe") {
      const [from, to] = shot.strokes[i % shot.strokes.length];
      const [x0, y0] = px(from);
      const [x1, y1] = px(to);
      await page.mouse.move(x0, y0);
      await page.mouse.down();
      for (let s = 1; s <= 8; s++) await page.mouse.move(x0 + ((x1 - x0) * s) / 8, y0 + ((y1 - y0) * s) / 8);
      await page.mouse.up();
    } else {
      const [x, y] = px(shot.taps[i % shot.taps.length]);
      await page.mouse.click(x, y);
    }
    await page.waitForTimeout(shot.everyMs);
  };

  if (mode === "still") {
    // 조작을 두 번 넣어 **게임이 돌고 있는** 프레임을 찍는다 — 정지 화면은 판정에 못 쓴다
    await act(0); await act(1); await act(2);
    await page.screenshot({ path: resolve(OUT, `still-${DESKTOP ? "desktop-" : tallArg ? `t${tallArg}-` : ""}${shot.slot}.png`) });
    console.log(`✓ 스틸 ${shot.slot}`);
    await ctx.close();
  } else {
    const until = Date.now() + PLAY_MS;
    let i = 0;
    while (Date.now() < until) await act(i++);
    const before = new Set(readdirSync(OUT).filter((f) => f.endsWith(".webm")));
    await ctx.close();   // recordVideo는 context가 닫혀야 파일이 flush된다
    const made = readdirSync(OUT).filter((f) => f.endsWith(".webm") && !before.has(f));
    if (made.length !== 1) throw new Error(`녹화 파일 판별 실패(${made.length}개) — ${shot.slot}`);
    const dest = resolve(OUT, `raw-${shot.slot}.webm`);
    if (existsSync(dest)) unlinkSync(dest);
    renameSync(resolve(OUT, made[0]), dest);
    console.log(`✓ 녹화 ${shot.slot} → ${dest.replace(ROOT + "/", "")}`);
  }
}
await browser.close();
console.log("완료 →", OUT.replace(ROOT + "/", ""));
