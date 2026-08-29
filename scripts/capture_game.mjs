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
 * 힌트 카드의 그 아이(`HERO_CARD`)를 `?character=`로 넘긴다 — 상세는 그 상수 주석.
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
import { mkdirSync, existsSync, renameSync, unlinkSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "scripts/capture");
const DIST = resolve(ROOT, "public/assets/landing-game");
/**
 * 게임 시연의 주인공 = **힌트 카드 823장의 그 아이**(편집장 확정 2026-08-29).
 * `/game-demo`가 원래 기본값으로 쓰던 그림이고(`DEMO_CHARACTER_SRC`), 랜딩 위쪽 챗 시연에
 * 같은 아이가 화자로 서 있어 **한 페이지에서 같은 아이로 읽힌다.**
 * ⚠️ 한때 `generate-character-images` 규약대로 3D 초상을 따로 뽑아 태웠으나 반려됐다 —
 *    옷은 같아도 머리색(진갈색 vs 주황)과 화풍(3D vs 2D 플랫)이 달라 다른 아이로 보였다.
 */
const HERO_CARD = "/assets/choice-cards/adventure.advance.2.webp";
const BASE = "http://localhost:8080";
/** 데모 라우트에 넘길 값 — 화이트리스트(같은 출처 절대경로)를 통과한다 */
const HERO_PATH = HERO_CARD;

/**
 * 뷰포트. 게임은 화면 전체를 덮으므로(`GameStage`가 `h-full w-full`) **찍는 뷰포트가 곧 화면 비율**이다.
 * - 기본(폰 세로 390×844): 실사용 주력 비율
 * - `--desktop`(1440×900): 랜딩 데스크탑에 그대로 넣고 모바일은 좌우를 크롭하는 안
 * ⚠️ 게임 배경 자산에 가로 전용 버전은 **없다**(`gameAssets.ts` — wide 변형 0건).
 *    같은 그림이 늘어나거나 잘리므로, 어느 쪽이 성립하는지는 눈으로 판정해야 한다.
 */
const LANDING_TALL_H = 620;
const DESKTOP = process.argv.includes("--desktop");
/**
 * `--tall N` — 세로 캡처의 높이를 바꿔 **랜딩이 먹는 세로**를 조절한다.
 * 실기기 비율(844)로 찍으면 9:19.5라 폭 210px일 때 높이가 455px가 되어 폰 랜딩에서
 * 한 화면을 거의 다 먹는다. 게임은 `h-full`이라 **프레임이 짧아지면 스스로 다시 배치**하므로,
 * 잘라내는 대신 짧은 프레임으로 찍는 것이 맞다(잘라내면 UI와 지평선이 함께 날아간다).
 */
const tallArg = (() => { const i = process.argv.indexOf("--tall"); return i > -1 ? Number(process.argv[i + 1]) : null; })();
const VIEWPORT = DESKTOP ? { width: 1440, height: 900 } : { width: 390, height: tallArg || LANDING_TALL_H };
/** 랜딩용 세로 프레임 높이. 실기기(844)는 9:19.5라 랜딩 세로를 476px 먹는다 — 620이면 350px */
const VARIANT = DESKTOP ? "wide" : "tall";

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
  // sparkle — "톡": 민들레 홀씨를 터뜨린다(nature.1, 편집장 교체 2026-08-29).
  // 🔴 고정 좌표로는 **거의 못 맞힌다** — 홀씨는 drift로 흘러다닌다(실측: 눈대중 6점으로 10초에
  //    0~1개 터짐 = 아무 일도 안 일어나는 영상). 그래서 좌표를 짐작하지 않고 **DOM에서 읽는다**.
  { slot: "nature.1", gesture: "probe", everyMs: 420 },
  // dodge — "폴짝": 어디를 눌러도 점프라 위치는 고정, 리듬만 맞춘다
  { slot: "adventure.0", gesture: "tap", everyMs: 880, taps: [[0.5, 0.7]] },
];

/**
 * 촬영을 시작하기 전에 **버리는** 앞 구간 — 인코딩에서 `-ss`로 잘려 나간다.
 *
 * 🔴 [2026-08-29 정정] 3600이었고 **모자랐다.** 편집장 판정 "게임 시연 안의 시연이 있는 장면은
 *    없애자" — nature.2 클립의 첫 1초가 어두워진 세상 + «쓱! 하면 모여!» 자막이었다.
 *    진입 시연은 다음 셋의 **합**이고, 셋 다 코드가 진실이다:
 *      GAME_OPEN_MS 450(아이리스) + DEMO_START_DELAY_MS 2000(뜸) + DEMO_MS 3900(연기 3400 +
 *      걷힘 500) = **6350ms**  ← `gameStageTiming.ts` · `introDemo.ts`
 *    3600은 그중 «뜸»까지만 덮었다. 7000 = 6350 + 마운트/디코드 여유.
 * ⚠️ 이 값을 줄이려면 위 세 상수를 **다시 더해 볼 것**. 진입 시연은 편집장이 별도로 넣은
 *    제품 기능이라(2026-08-13) 껐다 켤 스위치가 아니고, 랜딩 영상만 그 뒤부터 쓰는 것이다.
 */
const SETTLE_MS = 7000;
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
  /**
   * 렌더 폭의 2배로 인코딩한다 — 가로는 랜딩에서 최대 760px, 세로는 220px에 그려진다.
   * 그 이상은 눈에 안 보이고 무게만 는다(스펙 §3.4 예산).
   */
  // 녹화 캔버스가 뷰포트 크기라 그보다 키우면 흐려지기만 한다 — 세로는 원본 그대로 둔다.
  const SCALE = { wide: 960, tall: 390 };
  /**
   * VP9 CRF — 낮을수록 고화질. 가로가 세로보다 높은 이유는 **화면이 넓고 움직임이 많아서**다:
   * 낙엽·물감처럼 화면 전체가 움직이는 장면이라 프레임 간 예측이 잘 안 먹는다.
   * 값은 실측으로 잡았다(2026-08-29): 가로 34 = 합계 약 1.5MB로 예산(1.8MB) 안.
   */
  const CRF = { wide: 38, tall: 35 };
  const CRF_H264 = { wide: 30, tall: 28 };
  let grand = 0;
  for (const variant of ["wide", "tall"]) {
    let total = 0;
    for (const { slot } of SHOTS) {
      const raw = resolve(OUT, `raw-${variant}-${slot}.webm`);
      if (!existsSync(raw)) { console.log(`· 건너뜀 ${variant}/${slot} — 원본 없음`); continue; }
      const vf = `scale=${SCALE[variant]}:-2`;
      const base = `${slot}.${variant}`;
      // VP9: CRF가 낮을수록 고화질. 31은 랜딩용으로 충분하고 예산 안에 든다.
      // 🔴 앞 `SETTLE_MS`를 잘라낸다 — 그 구간은 아이리스(450ms) + 대기 + **진입 시연**이다.
      //    시연은 세상을 0.46으로 눌러 어둡게 만들므로(GameIntroDemo), 그대로 두면 랜딩 영상의
      //    첫 3.6초가 흐린 튜토리얼이 된다. 랜딩이 팔 것은 아이가 **실제로 하는** 장면이다.
      const START = String(SETTLE_MS / 1000);
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", START, "-i", raw, "-t", "10", "-an", "-vf", vf,
        "-c:v", "libvpx-vp9", "-crf", String(CRF[variant]), "-b:v", "0", resolve(DIST, `${base}.webm`)]);
      // mp4 폴백 — Safari. faststart라야 첫 프레임이 빨리 뜬다.
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", START, "-i", raw, "-t", "10", "-an", "-vf", vf,
        "-c:v", "libx264", "-crf", String(CRF_H264[variant]), "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        resolve(DIST, `${base}.mp4`)]);
      // 포스터 = 플레이 시작 후 3.4초(게임이 한창인 프레임). 시연 구간이면 화면이 눌려 있어 못 쓴다.
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(SETTLE_MS / 1000 + 3.4), "-i", raw,
        "-frames:v", "1", "-vf", vf, "-q:v", "6", resolve(DIST, `${base}.jpg`)]);
      const kb = (f) => Math.round(statSync(resolve(DIST, f)).size / 1024);
      total += statSync(resolve(DIST, `${base}.webm`)).size;
      console.log(`✓ ${base}  webm ${kb(`${base}.webm`)}KB · mp4 ${kb(`${base}.mp4`)}KB · jpg ${kb(`${base}.jpg`)}KB`);
    }
    if (total) console.log(`  ${variant} webm 합계 ${Math.round(total / 1024)}KB (뷰포트당 예산 1800KB)`);
    grand = Math.max(grand, total);
  }
  // 뷰포트는 자기 비율만 내려받는다 — 예산은 합계가 아니라 **한 비율**에 건다
  process.exit(grand > 1800 * 1024 ? 1 : 0);
}

// ── 브라우저 경로 ──────────────────────────────────────────────────────────
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
for (const shot of SHOTS) {
  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 3,
    // 시연은 모션이 있어야 성립한다 — 여기서 reduce면 게임이 정지 화면으로 찍힌다
    reducedMotion: "no-preference",
    /**
     * 🔴 녹화 캔버스 = **뷰포트와 정확히 같은 크기**.
     *
     * 두 번 틀렸다(2026-08-29). ①1170×2532로 하드코딩돼 데스크탑도 세로 캔버스에 들어갔다.
     * ②그래서 뷰포트보다 **큰** 값을 줬더니, playwright는 페이지를 **업스케일하지 않고**
     *   남는 자리를 회색으로 채운다 — 포스터의 내용이 정확히 1440/1920 = 0.75 자리만
     *   차지했다. 즉 이 값의 상한은 뷰포트 CSS 크기다.
     * 화질은 `deviceScaleFactor: 3`이 만든 래스터를 다운샘플해서 얻는다.
     */
    ...(mode === "video" ? { recordVideo: { dir: OUT, size: { ...VIEWPORT } } } : {}),
  });
  const page = await ctx.newPage();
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
    } else if (shot.gesture === "probe") {
      /**
       * **살아 있는 목표물의 자리를 화면에서 읽어** 그 자리를 톡.
       * 출처는 게임이 이미 내보내는 검수 훅이다 — `SparkleGame.tsx`의
       * `[data-game-probe="sparkle"]`이 `data-alive`에 안 터진 방울의 `[x, y]`를 싣는다.
       * 좌표계는 **퍼센트**이고 y는 `bottom` 기준이다(`left:${x}% bottom:${y}%`, 같은 파일) —
       * 그래서 화면 y는 `(1 - y/100)`로 뒤집는다.
       * 벌(`[data-cloud]`)은 피한다: 누르면 터지는 게 아니라 감전이라, 시연이 실패 장면이 된다.
       */
      const pt = await page.evaluate(() => {
        const probe = document.querySelector('[data-game-probe="sparkle"]');
        const stage = probe?.parentElement;
        if (!probe || !stage) return null;
        const r = stage.getBoundingClientRect();
        let alive = [];
        try { alive = JSON.parse(probe.getAttribute("data-alive") || "[]"); } catch { return null; }
        if (!alive.length) return null;
        const bees = [...document.querySelectorAll("[data-cloud]")].map((el) => {
          const b = el.getBoundingClientRect();
          return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: Math.max(b.width, b.height) / 2 + 28 };
        });
        const pts = alive.map(([x, y]) => ({ x: r.left + (x / 100) * r.width, y: r.top + (1 - y / 100) * r.height }));
        const safe = pts.filter((p) => bees.every((b) => Math.hypot(p.x - b.x, p.y - b.y) > b.r));
        const pick = (safe.length ? safe : pts)[0];
        return [pick.x, pick.y];
      });
      if (pt) await page.mouse.click(pt[0], pt[1]);
    } else {
      const [x, y] = px(shot.taps[i % shot.taps.length]);
      await page.mouse.click(x, y);
    }
    await page.waitForTimeout(shot.everyMs);
  };

  if (mode === "still") {
    // 조작을 두 번 넣어 **게임이 돌고 있는** 프레임을 찍는다 — 정지 화면은 판정에 못 쓴다
    await act(0); await act(1); await act(2);
    await page.screenshot({ path: resolve(OUT, `still-${VARIANT}${tallArg && tallArg !== LANDING_TALL_H ? `-${tallArg}` : ""}-${shot.slot}.png`) });
    console.log(`✓ 스틸 ${shot.slot}`);
    await ctx.close();
  } else {
    const until = Date.now() + PLAY_MS;
    let i = 0;
    while (Date.now() < until) await act(i++);
    // ⚠️ 디렉터리 diff로 파일을 찾지 말 것 — playwright가 언제 flush하는지 보장이 없어
    //    "0개 발견"으로 터진다(실측 2026-08-29). `page.video()`가 공식 경로다.
    const vid = page.video();
    if (!vid) throw new Error(`녹화가 켜지지 않았다 — ${shot.slot}`);
    await ctx.close();   // recordVideo는 context가 닫혀야 파일이 flush된다
    const src = await vid.path();
    const dest = resolve(OUT, `raw-${VARIANT}-${shot.slot}.webm`);
    if (existsSync(dest)) unlinkSync(dest);
    renameSync(src, dest);
    console.log(`✓ 녹화 ${shot.slot} → ${dest.replace(ROOT + "/", "")}`);
  }
}
await browser.close();
console.log("완료 →", OUT.replace(ROOT + "/", ""));
