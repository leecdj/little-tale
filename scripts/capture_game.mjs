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

/** 폰 세로 — 게임은 화면 전체를 덮는 세로 경험이다(`GameStage`가 h-full w-full) */
const VIEWPORT = { width: 390, height: 844 };

/**
 * 편집장 선택 3슬롯(2026-08-29). **순서가 곧 랜딩 재생 순서**이고
 * `src/lib/gamePlayDemoCopy.ts`의 `GAME_DEMO_CLIPS`와 같아야 한다.
 *
 * 탭 좌표는 뷰포트 **비율**(0~1)이다 — 해상도를 바꿔도 안 깨진다.
 * 제스처의 출처는 `src/pages/PlayIndex.tsx`의 `OP` 표다.
 */
const SHOTS = [
  // sparkle — "톡: 통통 튀는 반짝이 터뜨리기". 홀씨가 화면 위쪽을 떠다녀 상단을 넓게 훑는다
  { slot: "adventure.2", everyMs: 380, taps: [[0.5, 0.42], [0.32, 0.33], [0.68, 0.38], [0.5, 0.28], [0.38, 0.5], [0.62, 0.52], [0.45, 0.36], [0.58, 0.3]] },
  // dodge — "폴짝: 장애물 넘기". 어디를 눌러도 점프라 위치는 고정, 리듬만 맞춘다
  { slot: "adventure.0", everyMs: 880, taps: [[0.5, 0.7]] },
  // catch — "톡: 떠오르는 물건 잡기". 물건이 아래에서 떠올라 중하단을 훑는다
  { slot: "friendship.3", everyMs: 460, taps: [[0.4, 0.5], [0.6, 0.44], [0.5, 0.58], [0.33, 0.52], [0.67, 0.5], [0.5, 0.4], [0.45, 0.62], [0.6, 0.56]] },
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
    SHOTS.push({ slot, everyMs: 500, taps: [[0.5, 0.45], [0.4, 0.55], [0.6, 0.4], [0.5, 0.6]] });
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

  const tap = async (i) => {
    const [x, y] = shot.taps[i % shot.taps.length];
    await page.mouse.click(x * VIEWPORT.width, y * VIEWPORT.height);
    await page.waitForTimeout(shot.everyMs);
  };

  if (mode === "still") {
    // 조작을 두 번 넣어 **게임이 돌고 있는** 프레임을 찍는다 — 정지 화면은 판정에 못 쓴다
    await tap(0); await tap(1);
    await page.screenshot({ path: resolve(OUT, `still-${shot.slot}.png`) });
    console.log(`✓ 스틸 ${shot.slot}`);
    await ctx.close();
  } else {
    const until = Date.now() + PLAY_MS;
    let i = 0;
    while (Date.now() < until) await tap(i++);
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
