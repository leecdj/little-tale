/**
 * capture_game.mjs — 랜딩 게임 시연 영상/스틸 캡처.
 * 설계: docs/superpowers/specs/2026-08-29-landing-game-demo-design.md §4
 *
 * ## 왜 이 방식인가
 * `/game-demo?slot=`이 **이미 실제 슬롯을 그대로 렌더한다**(그 파일 헤더 — 저작 검수용).
 * 별도 시연 하네스를 만들지 않고 진짜 화면을 찍는다 — 시연이 제품보다 앞서가지 않는다.
 * 게임을 고치면 같은 명령으로 다시 뽑으면 된다(자산 노후 대비 절차 = 스펙 §7).
 *
 * ## 🔴 [2026-08-29 전면 교체] playwright 녹화 → **시간을 늦춰 화면을 연속으로 찍는다**
 * 편집장 판정: "빛도 그렇고 어두웠다가 지지직거리고 화질이 굉장히 별로". 재보니 원인이 셋이었고
 * **셋 다 옛 방식(`recordVideo`) 때문**이었다.
 *
 *  ① **지면보다 영상이 작았다.** `recordVideo`는 캔버스가 **CSS 뷰포트 크기에서 막힌다**
 *     (`deviceScaleFactor`를 올려도 출력은 390×620). 아이폰은 CSS 1px을 3픽셀로 그리므로
 *     220×350 자리에 **660×1050**이 필요한데 390×620을 늘려 쓰고 있었다(0.59배).
 *     CDP `Page.startScreencast`도 같은 벽에 막힌다(실측). **`page.screenshot()`만 DPR을 따른다.**
 *  ② **두 번 압축했다.** `recordVideo`는 이미 VP8 845kbps로 눌러 저장한다. 그걸 다시 VP9로
 *     누르면 첫 압축의 얼룩이 두 번째 인코더에게 «디테일»로 보여서 비트를 거기에 쓴다.
 *     스크린샷은 무손실(PNG)/준무손실(JPEG q95)이라 압축이 **한 번**이다.
 *  ③ **압축이 «빛»부터 버렸다.** 방울 안의 별 반짝임(✦)은 작고 밝고 대비가 센 점 —
 *     인코더가 가장 먼저 버린다. 배포본에서 사방별이 흰 얼룩이 돼 있었다.
 *
 * ## 🔴 게임 시계를 **직접 한 칸씩 민다** — 프레임 간격이 수학적으로 정확해진다
 * [2026-08-30 교체] 편집장 신고: «첫 번째 게임에서 낙엽이 professional하게 움직이는 게 아니라
 * **지직거리면서 끊기듯이** 움직인다». 압축 얼룩이 아니라 **프레임 간격** 문제였다.
 *
 * 옛 방식은 시계를 «실시간 × TIME_SCALE»로 흘려보내고, 촬영 루프가 게임 시간을 **폴링**하다가
 * 목표(33.3ms)를 넘으면 한 장 찍었다. 그러면 실제로 찍히는 순간이 «목표 + 폴링·스크린샷 지연»이고
 * **그 지연이 매 프레임 다르다.** 유효 91fps ≈ 한 장에 게임시간 11ms이므로 33.3ms 간격에
 * **최대 ±11ms(±33%)의 흔들림**이 실린다. 재생은 정확히 33.3ms 간격으로 하니, 화면 속 물체가
 * «빨랐다 느렸다»를 반복한다. 실측(인접 프레임 움직임량의 흔들림):
 *   낙엽 **27.0%** · 홀씨 29.9% · 피하기 20.4% — **세 편에 다 있었다.**
 * 🔴 낙엽만 눈에 띄는 이유는 **평균 움직임이 가장 작아서**다(1.02 vs 2.30 · 3.51).
 *    느리고 일정한 움직임에서 타이밍 흔들림이 가장 잘 보인다. 나머지 둘은 터짐·점프 같은
 *    불연속 사건이 흔들림을 가린다. 즉 «첫 편만의 문제»가 아니라 **첫 편이 드러낸 문제**다.
 * 🔴 옛 방식엔 **시계가 둘**이었던 것도 있다 — 페이지 안의 `virt`(rAF가 돌 때만 전진)와
 *    Node 쪽 `gameMs()`(`Date.now()` 추정). 스크린샷 동안 렌더가 멎으면 둘이 벌어진다.
 *
 * **고침**: 게임은 시간을 **rAF의 `ts` 인자로만** 읽는다(`leafEngine.ts:23` "Math.random/Date.now 없음",
 * 각 게임의 rAF 루프가 `dt = Math.min(48, ts - last)`). 그러니 `ts`를 **우리가 정한 값**으로 먹인다:
 * 한 프레임 찍을 때마다 `__advance(33.3)`으로 시계를 정확히 한 칸 밀고, 그 프레임이 그려진 뒤 찍는다.
 * 시계가 **하나뿐이고 페이지가 진실**이므로 폴링도 추정도 없다 — **흔들림 0**.
 * 덤으로 `TIME_SCALE` 절충(촬영이 3배 느려지던 것)이 통째로 사라진다.
 * ⚠️ `dt` clamp가 48ms라 STEP(33.3ms)은 그 아래여야 한다. FPS를 20 아래로 낮추면 깨진다.
 * ⚠️ CSS transition/animation은 이 시계를 안 따른다(벽시계 그대로). 지금 걸리는 것은
 *    dodge의 새벽 빛 `transition: opacity 420ms` 하나뿐이고, 서서히 밝아지는 연출이라 티가 안 난다.
 *
 * ## 🔴 성공 플래시는 **랜딩 영상에서만 뺀다** (편집장 판정 2026-08-29)
 * 두 게임이 성공 순간 화면 전체를 흰색으로 번쩍인다 — `DodgeGame`(장애물 통과마다 14%·180ms)과
 * `SparkleGame`. 표식은 둘 다 `data-fx="flash"`다.
 * 편집장이 본 "점프할 때마다 어두워졌다 환해졌다"의 **절반이 이것**이고 나머지 절반은 압축
 * 펌핑이었다. 프레임 간 밝기 급변 비율 실측: **옛 배포본 13% · 새 방식(플래시 유지) 8% ·
 * 새 방식+플래시 제거 1%**. 두 벌을 만들어 보이고 편집장이 **«번쩍임만 뺀 것»을 골랐다.**
 *
 * 🔴 **게임은 안 건드린다.** 이 플래시는 아이가 해낸 순간의 보상이라 제품에서 지울 것이 아니다.
 *    빠지는 곳은 **랜딩 영상 한 자리**뿐이고, 그 자리엔 누르는 아이가 없어서 같은 번쩍임이
 *    «보상»이 아니라 «깜빡임»으로 읽힌다. 보상은 받는 사람이 있어야 보상이다.
 * ⚠️ 랜딩은 이 영상을 «실제 게임 화면»이라고 말한다. 한 겹(180ms 흰 오버레이)을 뺐다는 사실을
 *    여기 남긴다 — 세계도 주인공도 조작도 결과도 전부 실제 그대로다.
 * 💡 덤으로 **파일이 20% 가벼워진다**(같은 설정 783 → 655KB). 화면 전체가 밝아졌다 돌아오면
 *    인코더가 거기에 비트를 쓰느라 디테일에서 덜어내기 때문이다 — 즉 같은 무게로 더 선명해진다.
 *
 * 되돌리려면 `--flash`로 찍는다(그 판은 `scripts/capture/compare/`로만 나가고 배포본을 안 건드린다).
 *
 * ## 사용
 *   npm run dev                              (다른 터미널, :8080)
 *   🔴 **촬영 중에는 `src/`를 고치지 말 것.** Vite HMR이 페이지를 갈아엎어 촬영이 죽는다
 *      (`Execution context was destroyed` — 2026-08-30 실사고, 6편 중 2편째에서 중단).
 *   🔴 **그 폴더에 `.env`가 있어야 한다.** 없으면 앱이 부팅에 실패하는데(`VITE_SUPABASE_URL is
 *      not defined`) 촬영은 그것도 모르고 스플래시 화면을 찍는다 — 아래 fail-loud 가드가 막는다.
 *   node scripts/capture_game.mjs --still    스틸 3장  → scripts/capture/still-<slot>.png
 *   node scripts/capture_game.mjs --frames   프레임    → scripts/capture/frames-<variant>-<slot>/
 *   node scripts/capture_game.mjs --encode   배포본    → public/assets/landing-game/
 *   ... --frames --flash                     성공 플래시를 **켠** 판(비교용 — 배포본은 끈 판이다)
 *   (가로는 위 셋에 `--desktop`을 붙인다. 두 벌을 다 찍어야 한다 — 아래 VIEWPORT 주석)
 */
import { chromium } from "playwright";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, existsSync, rmSync, writeFileSync, readFileSync, statSync, readdirSync } from "node:fs";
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
/**
 * 촬영 대상 서버. 기본 8080이지만 **다른 세션이 그 포트를 쓰고 있을 수 있다** —
 * 그러면 남의 워크트리를 찍는다(2026-09-01: 8080·8081이 다른 세션 차지). 반드시
 * `npm run dev`가 출력한 포트를 확인하고, 다르면 `CAPTURE_BASE`로 넘긴다.
 *   CAPTURE_BASE=http://localhost:8082 node scripts/capture_game.mjs --frames --only adventure.0
 */
const BASE = process.env.CAPTURE_BASE || "http://localhost:8080";
/** 데모 라우트에 넘길 값 — 화이트리스트(같은 출처 절대경로)를 통과한다 */
const HERO_PATH = HERO_CARD;

const DESKTOP = process.argv.includes("--desktop");
const VARIANT = DESKTOP ? "wide" : "tall";
/**
 * 성공 플래시를 **켜고** 찍는다 — 비교용. 기본(플래그 없음)은 **꺼짐 = 배포본**이다.
 * 🔴 기본값이 «꺼짐»인 것이 편집장 판정이다(2026-08-29) — 근거는 헤더 «성공 플래시» 절.
 *    플래그 이름이 `--noflash`가 아니라 `--flash`인 이유도 그것이다: **나가는 것이 기본**이어야
 *    실수로 다른 판을 배포하지 않는다(옛 `--noflash`는 비교판이 배포본을 덮어쓸 수 있었다 — 검수 지적).
 */
const WITH_FLASH = process.argv.includes("--flash");

/**
 * `--shutter N` — **가짜 셔터**. 출력 한 프레임을 만들 때 게임 시간을 N등분해 N장을 찍고
 * 인코딩에서 **평균낸다**. 즉 «1/30초 동안 열려 있던 셔터»를 흉내 낸다.
 *
 * 🔴 왜 필요한가(2026-08-30): 시계를 정확히 밀어도 편집장이 «여전히 끊긴다»고 판정했다.
 *    남은 원인은 타이밍이 아니라 **모션 블러가 0**이라는 것이다. 우리 프레임은 스크린샷,
 *    즉 **셔터 속도 무한대**다. 필름은 프레임마다 노출 시간만큼 번져 있어서 느리고 작은 것이
 *    부드럽게 이어져 보이는데, 스크린샷 연속은 그게 없어 «한 칸씩 튀는» 계단으로 읽힌다.
 *    낙엽처럼 **작고 대비 높고 느린** 것이 이 계단에 가장 취약하다.
 * ⚠️ 시계가 정확해진 **다음에만** 쓸 수 있다 — 흔들리는 프레임을 평균내면 번짐이 고르지 않다.
 * 비용은 촬영 시간 N배(파일 무게는 거의 안 변한다 — 오히려 번짐이 압축을 돕는다).
 */
const shutterArg = (() => { const i = process.argv.indexOf("--shutter"); return i > -1 ? Number(process.argv[i + 1]) : 1; })();
const SHUTTER = Number.isFinite(shutterArg) && shutterArg >= 1 && shutterArg <= 8 ? Math.round(shutterArg) : 1;

/**
 * `--angle <도>` — **셔터 각도**. 한 프레임 간격 중 셔터가 열려 있는 비율이다.
 *
 * 🔴 왜 생겼나(2026-08-30): 셔터를 넣었더니 편집장이 «새벽 오솔길이 어지럽다»고 했고,
 *    보내온 화면에서 주인공이 **세로 줄무늬로 번져** 있었다. 원인은 노출 시간이 너무 길어서다 —
 *    조각 4장을 **전부** 평균내면 셔터가 프레임 간격 내내 열려 있는 것(**360°**)이고,
 *    그건 실사 카메라에서도 안 쓰는 값이다. **영화 표준은 180°**(간격의 절반).
 *    빠르게 움직이는 것(점프하는 주인공)은 360°에서 두 배로 길게 번진다.
 * 조각 N장 중 **마지막 M장**만 평균낸다: `M = round(N × 각도/360)`.
 *   · 360° → M=N (프레임 간격 내내 열림 — 종전 값)
 *   · 180° → M=N/2 (영화 표준)
 *   ·  90° → M=N/4 (거의 안 번짐)
 * 마지막 장들을 쓰는 이유: 노출이 **프레임 시각에서 끝나야** 움직임이 뒤로 끌린다(앞이 아니라).
 */
const angleArg = (() => { const i = process.argv.indexOf("--angle"); return i > -1 ? Number(process.argv[i + 1]) : 360; })();
const ANGLE = Number.isFinite(angleArg) && angleArg > 0 && angleArg <= 360 ? angleArg : 360;

/** `--only <slot>` — 한 편만 찍는다(실험·재촬영용). 제스처 설정은 그대로 쓴다. */
const onlyArg = (() => { const i = process.argv.indexOf("--only"); return i > -1 ? process.argv[i + 1] : null; })();

/**
 * 뷰포트 · 픽셀 밀도 · 출력 폭.
 *
 * 게임은 화면 전체를 덮으므로(`GameStage`가 `h-full w-full`) **찍는 뷰포트가 곧 화면 비율**이고,
 * 프레임이 바뀌면 스스로 다시 배치한다. 그래서 가로/세로를 크롭이 아니라 **따로 찍는다**
 * (피하기는 주인공이 왼쪽 고정·장애물이 오른쪽에서 와서 가로를 잘라 세로를 못 만든다 — 실측).
 *
 * 🔴 `out`은 **랜딩 지면 × 그 화면의 픽셀 밀도**다. 지면을 바꾸면 여기도 같이 바꾼다.
 *   · tall — 지면 220×350(`GamePlayDemo`), 아이폰 DPR 3 → 660×1050
 *   · wide — 지면 760×475,               레티나 DPR 2 → 1520×950
 * 촬영은 그보다 조금 크게(`dsf`) 잡아 **줄이면서** 선명도를 얻는다. 늘리면 아무것도 안 얻는다.
 * ⚠️ 게임 배경 자산에 가로 전용 버전은 **없다**(`gameAssets.ts` — wide 변형 0건).
 *    같은 그림이 늘어나거나 잘리므로, 어느 쪽이 성립하는지는 눈으로 판정해야 한다.
 */
const LANDING_TALL_H = 620;
const tallArg = (() => { const i = process.argv.indexOf("--tall"); return i > -1 ? Number(process.argv[i + 1]) : null; })();
const VIEWPORT = DESKTOP ? { width: 1440, height: 900 } : { width: 390, height: tallArg || LANDING_TALL_H };
const DSF = DESKTOP ? 1.1 : 2;
const OUT_W = DESKTOP ? 1520 : 660;

/**
 * 한 프레임에 밀 게임 시간(ms) = `1000 / FPS`. 촬영 루프가 시계를 **이 값만큼만** 민다.
 * 🔴 게임의 `dt` clamp(48ms)보다 작아야 한다 — 넘으면 게임이 시간을 잘라 먹어 실제보다 느려진다.
 */
const STEP_MS = () => 1000 / FPS;

/**
 * 클리어 앞에서 잘라 낼 길이(ms) — **게임 자기 피날레의 길이**다.
 * 각 게임은 클리어를 감지하면 피날레(무지개·물보라·별빛)를 틀고 그게 끝난 뒤 `onClear()`를 부른다.
 * 실측: lure 1400 · catch·echo·sparkle·dodge 1600 · leaf 1700 · slide 1800 · **rhythm 2000**.
 * 8엔진 최대값을 쓴다 — 어느 슬롯을 시연에 넣어도 피날레가 안 새어 나온다.
 * 대가는 짧은 엔진에서 진짜 플레이 0.2~0.6초를 더 버리는 것이고, 그쪽이 안전한 방향이다.
 */
const FINALE_TRIM_MS = 2000;
/** 출력 fps. 옛 방식은 25였다 — 촬영이 25에 묶여 있었기 때문이고, 지금은 골라서 쓴다. */
const FPS = 30;
/** 아이리스(450) + 뜸(2000) + 진입 시연(3900) = 6350. 여유 포함 — 근거는 `gameStageTiming`·`introDemo`. */
const SETTLE_GAME_MS = 7000;
/** 클립 길이(게임 시간). 스펙 §3.4 "편당 ≤12초" */
const PLAY_GAME_MS = 10_000;

/**
 * 편집장 선택 3슬롯(2026-08-29). **순서가 곧 랜딩 재생 순서**이고
 * `src/lib/gamePlayDemoCopy.ts`의 `GAME_DEMO_CLIPS`와 같아야 한다.
 *
 * `everyMs`는 **게임 시간** 기준이다(벽시계 아님) — 시계를 늦춰 찍으므로 실제 간격은 그 나누기 SCALE이다.
 * 제스처의 출처는 `src/pages/PlayIndex.tsx`의 `OP` 표다.
 */
const SHOTS = [
  // echo — "톡": 깜깜 동굴에서 메아리로 발광석을 순서대로 잇는다(adventure.3).
  // [2026-09-20 편집장 교체] «가을 큰 나무»(nature.2 · leaf)가 빠지고 동굴이 들어왔다.
  // 🔴 좌표를 짐작하지 않는다 — 판정 대상이 언제나 «다음 돌» 하나라, 빗나가면 파동만 나고
  //    **빛의 길이 안 생긴다**(시연의 전부가 그 길이다). 게임이 내보내는 `data-next`를 읽는다.
  { slot: "adventure.3", gesture: "echoProbe", everyMs: 340 },
  // sparkle — "톡": 민들레 홀씨를 터뜨린다(nature.1, 편집장 교체 2026-08-29).
  // 🔴 고정 좌표로는 **거의 못 맞힌다** — 홀씨는 drift로 흘러다닌다(실측: 눈대중 6점으로 10초에
  //    0~1개 터짐 = 아무 일도 안 일어나는 영상). 그래서 좌표를 짐작하지 않고 **DOM에서 읽는다**.
  { slot: "nature.1", gesture: "probe", everyMs: 420 },
  // dodge — "폴짝": 어디를 눌러도 점프라 위치는 고정, 리듬만 맞춘다
  // dodge — "폴짝": 어디를 눌러도 점프라 **위치는 고정, 타이밍이 전부**다.
  // 🔴 고정 간격(옛 880ms)으로는 못 찍는다 — 장애물 간격이 난이도 구간마다 다르고
  //    (1.71→1.28초) 튜닝을 바꾸면 통째로 어긋난다. 실제로 2026-09-01 재튜닝에서 어긋났다.
  //    그래서 게임이 내보내는 `data-tapat`(지금 뛰어야 하는 장애물 x)을 읽어 그때만 누른다.
  //    everyMs는 «폴링 주기»지 탭 간격이 아니다.
  { slot: "adventure.0", gesture: "dodgeProbe", everyMs: 60, taps: [[0.5, 0.7]] },
];

const mode = process.argv.includes("--frames") ? "frames"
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

if (onlyArg) {
  const keep = SHOTS.filter((s) => s.slot === onlyArg);
  if (!keep.length) { console.error(`--only ${onlyArg}: SHOTS에 없는 슬롯`); process.exit(1); }
  SHOTS.length = 0; SHOTS.push(...keep);
}

const framesDir = (variant, slot) => resolve(OUT, `frames-${variant}-${slot}${WITH_FLASH ? "-flash" : ""}`);
/** 그 프레임 폴더가 몇 등분으로 찍혔나. 촬영이 적고 인코딩이 읽는다 — 섞이면 번짐이 깨진다. */
const subFile = (dir) => resolve(dir, "shutter.txt");
const readSub = (dir) => { try { return Math.max(1, parseInt(readFileSync(subFile(dir), "utf8"), 10) || 1); } catch { return 1; } };

// ── 인코딩만 하는 경로 (브라우저 안 띄운다) ────────────────────────────────
if (mode === "encode") {
  /**
   * 🔴 비교판은 배포 폴더에 못 쓴다(검수 지적 2026-08-29).
   * 종전엔 출력 파일명이 `${slot}.${variant}`로 고정이라, 비교판을 찍고 그대로 인코딩하면
   * **라이브 자산을 같은 이름으로 조용히 덮어썼다**. 표식도 경고도 없었다.
   * 그래서 나가는 자리를 아예 가른다 — 비교판은 `scripts/capture/compare/`에만 떨어진다.
   */
  const DEST = WITH_FLASH ? resolve(OUT, "compare") : DIST;
  if (WITH_FLASH) console.log("· --flash = 비교용. 배포 폴더가 아니라", DEST.replace(ROOT + "/", ""), "에 쓴다");
  mkdirSync(DEST, { recursive: true });
  /**
   * VP9 CRF — 낮을수록 고화질. 옛 값은 가로 38 · 세로 35였는데, 그건 **세 편 합쳐 1.8MB**라는
   * 예산 아래에서 고른 값이었다. 그 예산이 틀렸다 — 방문자는 **재생되는 한 편만** 내려받는다
   * (`preload="none"`, 라이브 실측 폰 517KB·데스크탑 763KB). 그래서 편당으로 다시 잡았다.
   * 40은 «새 촬영 경로 + 원래 해상도»에서 잰 값이다. 소스가 깨끗해져 같은 CRF라도 더 잘 나온다.
   */
  const CRF = { wide: 43, tall: 40 };
  const CRF_H264 = { wide: 33, tall: 30 };
  /**
   * 🔴 가로가 세로보다 CRF가 높은(=더 눌린) 이유는 **픽셀 수**다. 1520×950은 660×1050의 **2.1배**라
   * 같은 CRF면 파일도 대략 그만큼 커진다. 게다가 가로는 같은 세계를 더 넓게 보여줘 움직이는
   * 것이 많다(실측: 같은 CRF 40에서 세로 718KB · 가로 1309KB).
   * 값의 근거 = 편당 1200KB 안에 드는 가장 낮은 CRF(실측 40→1309 · 42→1130 · 43→1050 · 44→982).
   */
  /** 포스터를 뽑을 자리(초). 첫 화면에 뜨는 정지 그림이라 **뭔가 일어나는 중**이어야 한다. */
  const POSTER_AT = 3.4;
  let grand = 0;
  for (const variant of ["wide", "tall"]) {
    let sum = 0;
    for (const { slot } of SHOTS) {
      const dir = framesDir(variant, slot);
      if (!existsSync(dir)) { console.log(`· ${variant} ${slot} 프레임 없음 — 건너뜀`); continue; }
      const n = readdirSync(dir).filter((f) => f.endsWith(".jpg")).length;
      const w = variant === "wide" ? 1520 : 660;
      const base = `${slot}.${variant}`;
      /**
       * 셔터 N이면 입력이 N배 fps로 들어와, `tmix`가 N장을 평균내고 `select`가 그중 마지막만 남긴다.
       * 그게 «1/FPS초 동안 열려 있던 셔터»다. `setpts`로 시간축을 다시 FPS에 맞춘다.
       * (N=1이면 이 셋이 통째로 빠져 옛 경로와 정확히 같다.)
       */
      const sub = readSub(dir);
      /** 셔터 각도 → 조각 N장 중 마지막 몇 장을 평균낼지. 1이면 번짐 0(조각 하나만 고른다). */
      const open = Math.min(sub, Math.max(1, Math.round(sub * ANGLE / 360)));
      const src = ["-framerate", String(FPS * sub), "-i", resolve(dir, "f%04d.jpg")];
      const blur = sub > 1
        ? (open > 1 ? `tmix=frames=${open}:weights='${Array(open).fill(1).join(" ")}',` : "")
          + `select='eq(mod(n\\,${sub})\\,${sub - 1})',setpts=N/${FPS}/TB,`
        : "";
      const vf = `${blur}scale=${w}:-2:flags=lanczos`;
      execFileSync("ffmpeg", ["-v", "error", "-y", ...src, "-vf", vf, "-pix_fmt", "yuv420p",
        "-c:v", "libvpx-vp9", "-crf", String(CRF[variant]), "-b:v", "0", "-row-mt", "1",
        resolve(DEST, `${base}.webm`)]);
      execFileSync("ffmpeg", ["-v", "error", "-y", ...src, "-vf", vf,
        "-c:v", "libx264", "-crf", String(CRF_H264[variant]), "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        resolve(DEST, `${base}.mp4`)]);
      // 포스터 — webp 인코더가 없는 ffmpeg가 흔해서 jpg로 간다(`cwebp`를 따로 부르지 않는다)
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(POSTER_AT), ...src, "-frames:v", "1",
        "-vf", vf, "-q:v", "6", resolve(DEST, `${base}.jpg`)]);
      const kb = (f) => Math.round(statSync(resolve(DEST, f)).size / 1024);
      sum += kb(`${base}.mp4`);            // 실제로 나가는 파일(위 SERVED와 같은 축)
      console.log(`✓ ${base}  ${n}조각(셔터 ${sub} · 각도 ${ANGLE}° → ${open}장 평균) · webm ${kb(`${base}.webm`)}KB · mp4 ${kb(`${base}.mp4`)}KB · jpg ${kb(`${base}.jpg`)}KB`);
    }
    /**
     * 🔴 게이트는 **한 편**이다 — 세 편 합계가 아니다(위 CRF 주석의 근거).
     * ⚠️ 재는 것은 **실제로 나가는 파일**이어야 한다. 2026-08-30에 랜딩이 webm을 버리고
     *    mp4 한 벌만 주게 바뀌었는데 게이트가 webm을 계속 재고 있었다 —
     *    그러면 «아무도 안 받는 파일»을 재고 진짜 무게는 안 보는 게이트가 된다.
     *    `GamePlayDemo`의 `<source>`를 바꾸면 **여기 확장자도 같이 바꾼다.**
     */
    const SERVED = "mp4";
    const worst = SHOTS.map(({ slot }) => {
      const f = resolve(DEST, `${slot}.${variant}.${SERVED}`);
      return existsSync(f) ? Math.round(statSync(f).size / 1024) : 0;
    }).reduce((a, b) => Math.max(a, b), 0);
    console.log(`  ${variant} 가장 무거운 한 편 ${worst}KB (편당 예산 1200KB) · 세 편 합 ${sum}KB`);
    grand = Math.max(grand, worst);
  }
  process.exit(grand > 1200 ? 1 : 0);
}

// ── 브라우저 경로 ──────────────────────────────────────────────────────────
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
for (const shot of SHOTS) {
  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DSF,
    // 시연은 모션이 있어야 성립한다 — 여기서 reduce면 게임이 정지 화면으로 찍힌다
    reducedMotion: "no-preference",
  });
  /**
   * 게임 시계를 **우리가 쥔다** — 이 파일 헤더 «게임 시계를 직접 한 칸씩 민다» 참조.
   * `addInitScript`라 **페이지 스크립트보다 먼저** 깔린다(rAF 루프가 시작되기 전).
   *
   * 두 모드가 있다:
   *  · `stepped = false`(기본) — 시계가 실시간을 그대로 따라간다. **정착 구간**(아이리스·뜸·
   *    진입 시연)이 이 모드다. 거기엔 CSS transition과 `setTimeout`이 섞여 있어 실시간이 맞다.
   *  · `stepped = true` — 시계가 `__advance()`로만 전진한다. **촬영 구간**이 이 모드다.
   * `__advance`가 rAF 두 번을 기다리는 이유: 첫 번째에 게임이 계산하고, 두 번째에 그 결과가
   * 그려진다. 그 뒤에 찍어야 «민 만큼 움직인 화면»이 담긴다.
   */
  await ctx.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let lastReal = null;
    window.__t = 0;
    window.__stepped = false;
    window.requestAnimationFrame = (cb) => raf((ts) => {
      if (!window.__stepped) {
        if (lastReal === null) lastReal = ts;
        window.__t += ts - lastReal;
        lastReal = ts;
      }
      cb(window.__t);
    });
    window.__advance = (ms) => new Promise((res) => {
      window.__t += ms;
      raf(() => raf(() => res()));
    });

    /**
     * 🔴 **긴 벽시계 타이머를 늦춘다** — 안 그러면 셸의 안전망이 촬영 도중 새치기한다.
     * `GameStage`의 P0-7 안전망은 `setTimeout(… , PLAY_MAX_MS = 45_000)`인데 **실제 벽시계**다.
     * 그런데 셔터 4로 게임 10초를 찍는 데 실제로는 ~50초가 걸린다(스크린샷 IPC 왕복).
     * 그래서 게임이 클리어되지도 않았는데 45초쯤에 `phase`가 `clear`로 넘어가고,
     * 셸이 축하·완료 화면을 띄운다 — **그게 «뒤에 게임 끝나는 부분»의 진짜 정체였다**
     * (reviewer FAIL 2026-08-30이 라이브 계측으로 잡았다. 같은 슬롯을 셔터 1로 찍으면
     *  촬영이 4배 빨라 안전망이 안 걸리고 10초 전량이 나온다 — 즉 클립 길이가 기계 속도에 종속됐다).
     * ⚠️ **30초 이상짜리만 늦춘다.** 게임 자기 피날레(1.4~2.0초)나 React 내부 타이머는
     *    그대로 둬야 한다 — 그건 실제로 짧은 시간에 일어나야 하는 것들이다.
     */
    const st = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...rest) => st(fn, typeof ms === "number" && ms >= 30000 ? ms * 60 : ms, ...rest);
  });

  const page = await ctx.newPage();
  await page.goto(`${BASE}/game-demo?slot=${shot.slot}&character=${HERO_PATH}`, { waitUntil: "networkidle" });
  // 검수 전용 UI(슬롯 칩·게임 전환 칩)를 지운다 — 홍보 영상에 "slot: … → dodge"가 찍히면 안 된다.
  // 표식은 `GameDemo.tsx`의 `data-devchrome`이다(클래스명으로 잡으면 마감 수정마다 조용히 깨진다).
  /**
   * 검수 전용 UI(`data-devchrome`)와 성공 플래시(`data-fx="flash"`)를 지운다.
   * 앞은 홍보 영상에 "slot: … → dodge" 칩이 찍히면 안 되기 때문이고,
   * 뒤는 편집장 판정이다(헤더 «성공 플래시» 절). **둘 다 속성으로 잡는다** —
   * 클래스명으로 잡으면 마감을 고칠 때마다 캡처가 조용히 깨진다.
   */
  await page.addStyleTag({ content: "[data-devchrome]{display:none !important}"
    + (WITH_FLASH ? "" : '[data-fx="flash"]{display:none !important}') });

  const t0 = Date.now();
  /** 정착 구간은 실시간 = 게임시간이다(위 init script의 `stepped = false`). */
  await page.waitForTimeout(SETTLE_GAME_MS);

  /**
   * 🔴 **게임이 진짜 떠 있는지 확인하고 넘어간다.** 없으면 여기서 죽는다.
   * 2026-08-30 사고: 워크트리에 `.env`가 없어 앱이 부팅에 실패했는데(`VITE_SUPABASE_URL is not
   * defined`), 촬영은 그것도 모르고 **스플래시 화면 1,200장**을 정상 종료로 찍어 냈다.
   * 눈으로 프레임을 열어 보기 전엔 아무 신호도 없었다 — 조용한 실패가 배포본까지 갈 수 있는 자리다.
   * `data-stage-phase`는 `GameStage`가 마운트돼야만 생기므로 «게임이 떴다»의 최소 증거다.
   */
  const phase0 = await page.evaluate(() => document.querySelector("[data-stage-phase]")?.getAttribute("data-stage-phase") ?? null);
  if (phase0 === null) {
    throw new Error(`[${shot.slot}] 정착 ${SETTLE_GAME_MS}ms 뒤에도 게임이 없다(data-stage-phase 없음). `
      + `dev 서버가 앱을 못 띄웠을 수 있다 — 이 폴더에 .env가 있는지, ${BASE}가 그 폴더를 서빙하는지 확인할 것.`);
  }

  const px = ([x, y]) => [x * VIEWPORT.width, y * VIEWPORT.height];
  /**
   * 한 번의 조작. 엔진마다 제스처가 다르다 — 출처는 `src/pages/PlayIndex.tsx`의 `OP` 표다.
   * ⚠️ leaf는 **탭이 아니라 쓸기**다. 탭으로 찍으면 아무 일도 안 일어난 화면이 녹화된다.
   */
  let strokeI = 0, tapI = 0;
  const act = async () => {
    if (shot.gesture === "swipe") {
      const [from, to] = shot.strokes[strokeI++ % shot.strokes.length];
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
    } else if (shot.gesture === "echoProbe") {
      /**
       * **«다음 켤 돌»의 자리를 화면에서 읽어** 그 자리를 톡.
       * echo는 판정 대상이 언제나 **다음 돌 하나**다(`echoEngine.tapAt`) — 좌표를 짐작하면
       * 빈 어둠만 눌러 **파동만 나고 빛의 길이 안 생긴다**(시연의 전부가 그 길인데).
       * 그래서 `EchoGame.tsx`의 검수 훅 `[data-game-probe="echo"]`이 싣는 `data-next`를 읽는다.
       * 좌표계는 sparkle과 같다 — 퍼센트, y는 **bottom 기준**이라 화면 y는 `(1 - y/100)`.
       */
      const pt = await page.evaluate(() => {
        const probe = document.querySelector('[data-game-probe="echo"]');
        const stage = probe?.parentElement;
        if (!probe || !stage) return null;
        const raw = probe.getAttribute("data-next");
        if (!raw) return null;
        let n = null;
        try { n = JSON.parse(raw); } catch { return null; }
        if (!Array.isArray(n) || n.length !== 2) return null;
        const r = stage.getBoundingClientRect();
        return [r.left + (n[0] / 100) * r.width, r.top + (1 - n[1] / 100) * r.height];
      });
      if (pt) await page.mouse.click(pt[0], pt[1]);
    } else if (shot.gesture === "dodgeProbe") {
      /**
       * **게임이 계산한 «지금 눌러야 하는 거리»를 그대로 읽는다**(`dodgeEngine.jumpLeadX`).
       * 하네스가 점프 물리를 흉내 내지 않으므로, 체공·속도·장애물 크기를 다시 튜닝해도
       * 촬영이 따라온다. sparkle이 `data-alive`를 읽는 것과 같은 계약.
       * 공중이면 안 누른다 — 버퍼에 쌓여 착지 직후 엉뚱하게 다시 뛴다.
       */
      const should = await page.evaluate(() => {
        const probe = document.querySelector('[data-game-probe="dodge"]');
        const hero = document.querySelector("[data-hero]");
        if (!probe || !hero || hero.getAttribute("data-hero") === "air") return false;
        const fx = parseFloat(probe.getAttribute("data-firstx") || "");
        const at = parseFloat(probe.getAttribute("data-tapat") || "");
        return Number.isFinite(fx) && Number.isFinite(at) && fx <= at;
      });
      if (should) {
        const [x, y] = px(shot.taps[0]);
        await page.mouse.click(x, y);
      }
    } else {
      const [x, y] = px(shot.taps[tapI++ % shot.taps.length]);
      await page.mouse.click(x, y);
    }
  };

  if (mode === "still") {
    // 조작을 몇 번 넣어 **게임이 돌고 있는** 프레임을 찍는다 — 정지 화면은 판정에 못 쓴다
    for (let i = 0; i < 3; i++) { await act(); await page.waitForTimeout(shot.everyMs); }
    await page.screenshot({ path: resolve(OUT, `still-${VARIANT}-${shot.slot}.png`) });
    console.log(`✓ 스틸 ${shot.slot}`);
    await ctx.close();
    continue;
  }

  /**
   * 프레임을 **정확히 STEP(게임ms)마다** 저장한다 — 폴링도 추정도 없다.
   * 시계를 한 칸 밀고 → 그 프레임이 그려지길 기다리고 → 찍는다. 기계가 빠르든 느리든
   * 프레임 N의 게임 시각은 언제나 정확히 `N × STEP`이다(위 헤더 «게임 시계를 직접 한 칸씩 민다»).
   */
  const dir = framesDir(VARIANT, shot.slot);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const STEP = STEP_MS() / SHUTTER;              // 셔터 N등분 — 평균낼 조각들
  const TOTAL = Math.round(PLAY_GAME_MS / STEP);
  writeFileSync(subFile(dir), String(SHUTTER));
  await page.evaluate(() => { window.__stepped = true; });
  /**
   * 🔴 **«게임하는 부분»에서 끊는다**(편집장 2026-08-30 "게임 끝나는 부분도 짤려 있던데 … 게임하는
   * 부분만"). 클리어되면 그 앞에서 잘라 낸다.
   *
   * ⚠️ **`data-stage-phase`가 바뀌는 시점은 이미 늦다.** 각 게임은 클리어를 감지하면 **자기 피날레를
   *    먼저 틀고**(무지개·물보라·별빛) 그게 끝난 뒤에야 `onClear()`를 부른다 — 셸의 국면은 그때 바뀐다.
   *    지연 실측(각 게임 컴포넌트의 `setTimeout(() => onClear(), …)`):
   *      lure 1400 · catch·echo·sparkle·dodge 1600 · leaf 1700 · slide 1800 · **rhythm 2000**
   *    편집장이 «민들레 판 뒤에 무지개가 보인다»고 한 것이 정확히 이 창이다
   *    (`SparkleGame.tsx:519` `{cleared && finale === "rainbow" && …}`).
   * → 그래서 **쓰기를 `FINALE_TRIM_MS`만큼 늦춘다.** 한 장 찍으면 바로 안 쓰고 줄을 세워 두었다가,
   *   그만큼 지난 뒤에도 여전히 `play`일 때만 꺼내 쓴다. 클리어되는 순간 줄에 남은 것이 곧
   *   피날레 구간이고, 그건 **안 쓰고 버린다**. 값은 8엔진 최대(2000)라 어느 슬롯을 넣어도 덮인다.
   * ⚠️ 클리어가 **아예 없으면**(상한까지 계속 play) 줄을 그대로 흘려보낸다 — 자를 피날레가 없으니까.
   * ⚠️ **셔터 경계에서만 끊는다** — 조각이 덜 모인 채 끝나면 마지막 출력 프레임의 번짐이 다르다.
   * ⚠️ 표식은 `data-stage-phase`다(`GameStage`가 내놓는다). 화면 모양으로 잡지 말 것 —
   *    마감을 고칠 때마다 촬영이 조용히 깨진다.
   */
  const FINALE_FRAMES = Math.ceil(FINALE_TRIM_MS / STEP / SHUTTER) * SHUTTER;
  const queue = [];                            // 아직 안 쓴 프레임 — 피날레면 통째로 버려진다
  const flush = (f) => writeFileSync(resolve(dir, `f${String(f.n).padStart(4, "0")}.jpg`), f.buf);
  let lastAct = -shot.everyMs;
  let n = 0, stoppedAt = null;
  for (; n < TOTAL; n++) {
    const at = n * STEP;                       // 이 프레임의 게임 시각 — 오차 0
    if (at - lastAct >= shot.everyMs) { await act(); lastAct = at; }   // 제스처는 게임 시각 기준
    const phase = await page.evaluate((ms) => window.__advance(ms)
      .then(() => document.querySelector("[data-stage-phase]")?.getAttribute("data-stage-phase") ?? null), STEP);
    /** 표식이 사라지면 «계속 play»로 넘기지 않는다 — 위 사고가 정확히 그 fail-open으로 숨었다. */
    if (phase === null) throw new Error(`[${shot.slot}] 촬영 중 게임이 사라졌다(data-stage-phase 없음, 프레임 ${n})`);
    if (phase !== "play" && n % SHUTTER === 0) { stoppedAt = n; break; }
    queue.push({ n, buf: await page.screenshot({ type: "jpeg", quality: 95 }) });
    if (queue.length > FINALE_FRAMES) flush(queue.shift());
  }
  /** 클리어가 없었으면 줄에 남은 것도 진짜 플레이다 — 흘려보낸다. */
  if (stoppedAt === null) for (const f of queue) flush(f);
  const kept = stoppedAt === null ? n : Math.max(0, stoppedAt - queue.length);
  if (stoppedAt !== null) {
    console.log(`  · ${shot.slot} 게임이 ${(stoppedAt * STEP / 1000).toFixed(1)}초에 끝나 `
      + `피날레 ${(queue.length * STEP / 1000).toFixed(1)}초를 버리고 ${(kept * STEP / 1000).toFixed(1)}초만 남겼다`);
  }
  const realS = (Date.now() - t0) / 1000;
  console.log(`✓ ${shot.slot} ${kept}프레임(셔터 ${SHUTTER}) · ${Math.round(VIEWPORT.width * DSF)}x${Math.round(VIEWPORT.height * DSF)} · 실촬영 ${realS.toFixed(0)}s`);
  await ctx.close();
}
await browser.close();
console.log("완료 →", OUT.replace(ROOT + "/", ""));
