/**
 * gen_scene_video.ts — 무대 배경 그림 한 장을 «살아 있는 루프 영상»으로.
 *
 * 🔴 이 파일의 존재 이유는 «두 번 실패한 것»을 기록해 두는 데 있다:
 *
 *   ① 시작·끝 그림에 «같은 파일»을 넣으면 이음매는 사라지지만 **영상이 정지한다.**
 *      모델이 두 끝점을 잇는 최단 경로로 「움직이지 않는 것」을 고른다.
 *      실측: 프레임간 평균차 0.120 — 2초 간격 두 프레임의 차분이 완전 검정이었다.
 *      → 그래서 **end_image 를 쓰지 않는다.** 루프는 아래 crossfade 로 후처리한다.
 *
 *   ② 프롬프트에 생물 이름을 박으면(「다람쥐 1마리·파랑새 2마리」) **그 테마에서만 통한다.**
 *      다른 테마에 그대로 쓰면 없는 동물을 그려 넣는다. → 테마 무관 프롬프트를 쓴다.
 *
 * 품질 기준 (편집장 확정 2026-09-29 — 🔴 앞선 「잔잔」 해석을 **두 번** 뒤집은 최종본):
 *
 *   ① **배경 자체는 많이 움직일수록 좋다.** 「잔잔」이 목표가 아니다.
 *   ② **날아다니는 것은 있는 게 좋다.** 많아도 된다.
 *      싫은 것은 「**너무 같은 게 많이** 날아다니는 것」 — 조건은 **수량**이지 존재가 아니다.
 *   ③ **그림에 없던 것이 생겨도 «더 살아 보이면» 괜찮다.** (편집장 재량 — 옛 「객체 잠금은
 *      절대」 계약을 완화한 것이다. 프롬프트의 OBJECT LOCK 문구는 **군집 억제용으로 남겨 둔다**.)
 *   ④ 「잔잔한가/번잡한가」의 최종 판정은 **사람 눈**이다.
 *
 *   🔴 내가 두 번 오독한 경위 — 같은 실수를 반복하지 않으려고 적는다:
 *     1차 오독: 「일단 잔잔이 좋고」를 **「움직임 총량이 적은 것」**으로 번역 → 여섯 편을 그 축으로
 *               구웠다(3,600원·이틀). 축은 총량이 아니라 **반복·군집**이었다.
 *     2차 오독: 그 교정을 받고 이번엔 **비행을 통째로 금지**했다 → 과잉 교정. 「너무 많이」가
 *               조건인데 「날아다니는 것」만 떼어 읽었다.
 *     둘 다 **형용사를 내가 숫자로 옮길 수 있는 축으로 번역**한 것이 원인이다.
 *     → DEV-LESSONS 「자[尺]가 이름값을 못 하는데 그 눈금을 읽었다」 규칙 5.
 *
 *   🔺 **금지문은 약하다.** 「NO drifting leaves. NO falling petals」라고 이름을 불러 가며 금지한
 *      판에서 **나뭇잎이 그대로 날아다녔다**(실측). 생성 모델에서 부정문은 약하고 명사는 강하다 —
 *      금지 목록이 소환 목록이 된다. 결과적으로 편집장이 그 판을 골랐으니 **지금 프롬프트는
 *      그대로 둔다.** 다만 「금지문을 넣었으니 안 나온다」고 믿지 마라.
 *
 *   🔺 **2초 차분으로 «편끼리» 비교하지 마라.** 밝기 변화량이라 대비가 큰 그림에서 크게 나온다:
 *      마법 6.18(밝기 138) vs 자연 1.92(밝기 182) — **둘 다 통과본이다.**
 *      이 숫자는 **같은 그림의 전후**를 볼 때만 뜻이 있다.
 *
 * 쓰는 법:
 *   node --experimental-strip-types scripts/gen_scene_video.ts nature 1
 *   → public/assets/scenes/nature-1.mp4 (그림과 같은 이름, 확장자만 다름)
 *
 * 비용: 720p 8.75 크레딧 ≈ 600원 / 1080p 17.5 ≈ 1,200원.
 *
 * 🔴 **종전 주석은 틀렸다 — 지우지 않고 반증을 붙인다** (2026-10-01, DEV-LESSONS C16):
 *    「확정본은 720p 로 구웠다 — 1080p 는 단가만 2배고 **체감 차이를 못 봤다**.」
 *    그 「체감」을 **어디서 봤는지가 안 적혀 있었다.** 실제 무대(데스크톱 전체폭)에서 재니:
 *
 *      가로 영상 **1280×720** vs 같은 장면 그림 **2752×1536** → 데스크톱 3024px 에서 **2.36배 확대**
 *      세로 영상 832×1108 vs 그림 864×1184 → 폰에선 같은 수준 ✅
 *
 *    편집장 2026-10-01: 「전부 다 영상이 별로던데… 데스크탑에서는 우선 다 흐려」.
 *    **가로 24편이 흐린 채로 구워졌다.**
 *
 * 🔴 아래 `MAX_W.wide = 1600` 은 **한 번도 안 걸렸다** — 원본이 1280 이라서다.
 *    상한만 방향별로 가르고 **굽는 해상도를 안 올린** 절반짜리 판단이었다.
 *
 * ⚠️ **다시 구울 때**: 가로는 `--resolution 1080p`(1920×1080) 로 굽고 `MAX_W.wide` 도 함께 본다.
 *    그래도 2752 에는 못 미친다(1.58배 확대) — 모델 최대가 1080p 다.
 *    🔴 **전수를 굽기 전에 한 편으로 전후를 비교한다**(24편 28,800원 vs 1편 1,200원).
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const PROMPT_FILE = resolve(ROOT, "scripts/scene_video_prompt.txt");

/** 루프 겹침 — 꼬리 24프레임(0.8초)을 머리에 녹인다. */
const XFADE_FRAMES = 24;
/**
 * 최종 폭 상한 — **방향마다 다르다.** 원본이 이보다 좁으면 그대로 둔다.
 * 🔴 가로를 864 로 내보내면 데스크탑 전체폭에 늘어나 흐려진다(가로 원본은 2752 다).
 *    세로는 폰 폭이라 864 로 충분하다.
 */
const MAX_W = {
  portrait: 864,
  /**
   * 🔴 2026-10-01: 1600 은 **한 번도 안 걸렸다** — 굽는 원본이 720p(1280)라서다.
   *    1080p 로 구우면 1920 이 들어오므로 이 값이 비로소 뜻을 갖는다.
   *    `SCENE_MAX_W` 로 덮어쓸 수 있게 둔다(전/후 비교용).
   */
  wide: Number(process.env.SCENE_MAX_W ?? 1920),
} as const;

/**
 * 굽는 해상도 — 모델이 받는 값은 `480p|720p|1080p` (`higgsfield model get wan3_0`).
 * 🔴 기본을 720p 로 둔 것이 48편을 흐리게 만든 판단이다(DEV-LESSONS C16).
 *    가로는 데스크탑 전체폭에 깔리므로 **1080p 가 맞다** — 그래도 그림(2752)에는 못 미친다.
 */
const SCENE_RES = process.env.SCENE_RES ?? "720p";
/**
 * 인코딩 품질 — 낮을수록 좋다(= 무겁다). 🔴 **무게가 문제면 해상도가 아니라 여기**를 올린다.
 *
 * 2026-10-01 실측(같은 1920×1080 원본, SSIM 은 1 이 원본과 동일):
 *   CRF 24 → 1401KB · 0.9910   CRF 26 → 1088KB · 0.9893   **CRF 28 → 864KB · 0.9870**
 *   (참고: VP9 864KB·0.9849 — 더 무겁고 더 나쁘다 / AV1 715KB·0.9924 — 가장 좋지만
 *    Safari 는 **하드웨어 디코드가 되는 기기에서만** 재생한다. 아이들 구형 아이패드가 못 본다.)
 *
 * 🔴 **가로는 28** 로 간다 — 1080p 로 올리면서 무게를 지금 수준 근처로 잡는 유일한 손잡이다.
 *    한 판(데스크톱)에 뜨는 영상은 테마에 따라 **1~5편**이다(`currentSceneIndex` = ceil(질문/2)).
 *    모험·성장이 5편이라, CRF 24 로 두면 한 판 7MB 가 된다. 28 이면 4.3MB(지금 3.0MB).
 *    SSIM 차이 0.004 는 눈에 안 보이고, 화소는 2.25배다.
 */
const CRF = Number(process.env.SCENE_CRF ?? 24);

function run(cmd: string) { return execSync(cmd, { encoding: "utf8" }); }

function probe(f: string, entries: string) {
  return run(`ffprobe -v error -show_entries ${entries} -of csv=p=0 "${f}"`).trim();
}

/** 프레임간 평균 밝기차 — 「정지가 아닌가」만 본다(바닥선). 높일 대상이 아니다. */
/**
 * 「정지인가」를 판정하는 자 — **2초 떨어진 두 프레임의 차이**를 본다.
 *
 * 🔴 프레임간 평균차(`motion`)로는 판정할 수 없다(실측 2026-09-29). growth-6 은 프레임간
 *    0.120 이 나와 옛 경고선(<0.2)에 걸렸는데, 2초 차분은 평균 1.30·최대 89 였다 —
 *    **움직인다. 느릴 뿐이다.** 하필 0.120 은 옛 정지 사고와 같은 숫자였고(그때는 차분이
 *    «완전 검정»이었다) 그래서 나를 한 번 속였다. 프레임간 지표는 「느림」과 「멈춤」을
 *    구별하지 못한다 — 부드럽고 느린 움직임은 인접 프레임이 거의 같기 때문이다.
 *    정지 판정은 **시간을 벌려서** 해야 한다.
 *
 * 참고값(전부 사람이 「움직인다」고 확인한 것): nature-1 1.92 · friendship-1 2.30 ·
 * family-2 2.24 · growth-6 1.30. 진짜 정지는 0 에 붙는다.
 */
function stillness(f: string): { mean: number; max: number } {
  const A = "/tmp/_scene_f1.png", B = "/tmp/_scene_f2.png";
  run(`ffmpeg -v error -y -ss 0.6 -i "${f}" -frames:v 1 "${A}"`);
  run(`ffmpeg -v error -y -ss 2.6 -i "${f}" -frames:v 1 "${B}"`);
  const out = run(`ffmpeg -v error -i "${A}" -i "${B}" -filter_complex ` +
    `"blend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null - 2>&1`);
  const mean = Number(/YAVG=([0-9.]+)/.exec(out)?.[1] ?? 0);
  const outMax = run(`ffmpeg -v error -i "${A}" -i "${B}" -filter_complex ` +
    `"blend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-" -f null - 2>&1`);
  const max = Number(/YMAX=([0-9.]+)/.exec(outMax)?.[1] ?? 0);
  return { mean, max };
}

/** 프레임간 평균차 — 참고용으로만 찍는다. 🔴 정지 판정에 쓰지 마라(위 stillness 주석) */
function motion(f: string): number {
  const tmp = "/tmp/_scene_yavg.txt";
  run(`ffmpeg -v error -y -i "${f}" -vf "format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=${tmp}" -f null -`);
  const vals = [...readFileSync(tmp, "utf8").matchAll(/YAVG=([0-9.]+)/g)].map((m) => Number(m[1]));
  return vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
}

async function main() {
  const [theme, sceneRaw, dirRaw] = process.argv.slice(2);
  if (!theme || !sceneRaw) {
    console.error("쓰는 법: node --experimental-strip-types scripts/gen_scene_video.ts <theme> <scene> [wide]");
    console.error("예:      ... gen_scene_video.ts nature 1        (세로 — 폰)");
    console.error("         ... gen_scene_video.ts nature 1 wide   (가로 — 데스크탑)");
    process.exit(1);
  }
  /**
   * 🔴 화면 방향은 «둘 다 굽는다». 그림이 `<picture>` 로 갈리는 것과 같은 축이고,
   *    가로 그림은 세로를 늘린 것이 **아니라 다른 그림**이다(실측: 세로 adventure-5 는
   *    낮의 초록 들판, 가로는 노을 지는 언덕 — 구도·색·화풍이 전부 다르다).
   *    그래서 세로 영상을 데스크탑에 깔 수 없고, 따로 구워야 한다.
   */
  const wide = dirRaw === "wide";
  const suffix = wide ? "-wide" : "";
  /**
   * 🔴 **출발 그림을 바꿀 수 있다** (`SCENE_START`) — 편집장 지시 2026-10-01.
   *
   * 기본은 그 장면의 원본 그림이다. 그런데 모델이 **원본에 없던 것을 자라게** 만들면
   * (실제: 나무 0그루인 그림 → 나무 여러 그루인 영상) 루프의 머리 0.8초가
   * «원본 그림 ↔ 꼬리»를 섞어 **나무가 스르르 생겼다 사라진다.**
   *
   * 그래서 **이미 다 자란 프레임**(앞선 판의 중간 프레임)을 출발로 주면,
   * 머리와 꼬리가 같은 세계가 되어 흔들리기만 한다. 편집장 표현 그대로:
   * 「새 영상에서 나무들이랑 다 있는 부분, 그걸 활용해서 클립을 만드는 거야」.
   */
  const still = process.env.SCENE_START
    ? resolve(ROOT, process.env.SCENE_START)
    : resolve(ROOT, `public/assets/scenes/${theme}-${sceneRaw}${suffix}.webp`);
  if (!existsSync(still)) throw new Error(`배경 그림이 없다: ${still}`);
  const out = resolve(ROOT, `public/assets/scenes/${theme}-${sceneRaw}${suffix}.mp4`);
  if (existsSync(out) && !process.env.FORCE) {
    console.log(`이미 있다 (FORCE=1 로 덮어쓴다): ${out}`);
    return;
  }
  /**
   * 🔴 **장면 하나만 규칙을 풀 수 있다** (`SCENE_PROMPT_ADD`) — 편집장 지시 2026-10-01.
   *
   * 기본 프롬프트의 가장 강한 두 규칙은 「객체를 늘리지 마라」와 「아무것도 날아가지 마라」다.
   * 그런데 growth-8 처럼 **원래 그림이 너무 고요한** 장면은 그 규칙대로 구우면 거의 정지로 보인다
   * (편집장: 「너무 안 움직인다, 새가 좀 날아다니거나 해야겠다」).
   *
   * ⚠️ 이건 **의도된 예외**다. 그 장면의 영상은 원본 그림보다 객체가 늘어난다 —
   *    굽고 나서 뜨는 「객체가 늘었으면 못 쓴다」 경고를 **그 장면에서는 합격으로 읽어야 한다.**
   *    전역 프롬프트를 고치면 24편 전부가 바뀐다. 그래서 한 장면에만 붙인다.
   * ⚠️ 과거에 반대 방향으로 과잉 교정한 적이 있다(「잔잔」을 두 번 오독 → 비행 전면 금지).
   *    푸는 쪽도 **그 장면에만** 푼다.
   */
  const prompt = readFileSync(PROMPT_FILE, "utf8")
    + (process.env.SCENE_PROMPT_ADD ? `\n\n${process.env.SCENE_PROMPT_ADD}\n` : "");

  console.log(`굽는다: ${theme}-${sceneRaw}${suffix}  (${wide ? "가로 16:9" : "세로 3:4"} · ${SCENE_RES} · ${SCENE_RES === "1080p" ? "17.5 크레딧 ≈ 1,200원" : "8.75 크레딧 ≈ 600원"})`);
  const raw = "/tmp/_scene_raw.mp4";
  /* 🔴 --end-image 를 쓰지 않는다. 쓰면 영상이 정지한다(파일 머리 주석 ①). */
  const url = run(
    `higgsfield generate create wan3_0 --prompt ${JSON.stringify(prompt)} ` +
    `--start-image "${still}" --aspect-ratio ${wide ? "16:9" : "3:4"} --duration 5 --resolution ${SCENE_RES} ` +
    `--wait --wait-timeout 12m --wait-interval 8s`
  ).match(/https:\/\/\S+\.mp4/g)?.pop();
  if (!url) throw new Error("생성 실패 — 크레딧(higgsfield account status)과 API 상태를 확인해라");
  run(`curl -sL -o "${raw}" "${url}"`);

  const n = Number(probe(raw, "stream=nb_read_frames").split("\n")[0] || 0)
         || Number(run(`ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "${raw}"`).trim());
  const w = Number(probe(raw, "stream=width").split("\n")[0]);
  const L = n - XFADE_FRAMES;
  const outW = Math.min(wide ? MAX_W.wide : MAX_W.portrait, w);

  /* 꼬리를 머리에 녹인다 — out(t<X) = 꼬리(L+t)→머리(t) 교차, 그 뒤는 원본.
     끝→첫 전이가 «원본의 연속 두 프레임»이 되므로 이음매가 평범한 한 칸과 구별되지 않는다. */
  run(`ffmpeg -v error -y -i "${raw}" -filter_complex ` +
    `"[0:v]trim=start_frame=${L}:end_frame=${n},setpts=PTS-STARTPTS[t];` +
    `[0:v]trim=start_frame=0:end_frame=${XFADE_FRAMES},setpts=PTS-STARTPTS[h];` +
    `[t][h]blend=all_expr='A*(1-T/0.8)+B*(T/0.8)'[m];` +
    `[0:v]trim=start_frame=${XFADE_FRAMES}:end_frame=${L},setpts=PTS-STARTPTS[r];` +
    `[m][r]concat=n=2:v=1,scale=${outW}:-2,format=yuv420p[v]" ` +
    `-map "[v]" -an -c:v libx264 -preset slow -crf ${CRF} -g 60 -movflags +faststart "${out}"`);

  const m = motion(out);
  const kb = Math.round(Number(probe(out, "format=size")) / 1024);
  console.log(`\n출력 ${out}`);
  console.log(`  ${probe(out, "stream=width,height").replace(",", "×")} · ${kb}KB · 움직임 ${m.toFixed(3)}`);
  const st = stillness(out);
  console.log(`  2초 차분 평균 ${st.mean.toFixed(2)} · 최대 ${st.max}  (프레임간 참고값 ${m.toFixed(3)})`);
  console.log(st.mean < 0.4
    ? "  🔴 정지다 — end_image 를 썼는지, 프롬프트에 동사가 있는지 확인해라"
    : "  ✅ 정지가 아니다. 🔺 이 숫자로 «편끼리» 비교하지 마라 — 밝기 변화량이라 대비가 큰 그림에서"
      + " 크게 나온다(마법 6.18/밝기138 vs 자연 1.92/밝기182, 둘 다 통과). 같은 그림의 전후에만 쓴다");
  console.log(`  🔴 육안 확인 둘 — ①객체 수가 원본과 같은가(늘었으면 못 쓴다) ` +
    `②«같은 것 여러 개가 공중을 지나가지» 않는가(새·나뭇잎·꽃잎 = 번잡, 그 장은 못 쓴다)`);
}

await main();
