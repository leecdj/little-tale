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
 * 품질 기준(편집장 확정 2026-09-27):
 *   - 계약: **객체 수가 원본 그림과 같아야 한다.** 움직임이 그림을 다시 그리면 위반.
 *     (「번잡」판은 원본 26 → 47 개가 되어 기각됐다)
 *   - 바닥선: 「정지가 아니다」. 이 숫자를 **높이는 게 목표가 아니다**.
 *   - 「잔잔한가/번잡한가」는 **사람이 눈으로** 판정한다 — 숫자로 정하지 않는다.
 *
 * 쓰는 법:
 *   node --experimental-strip-types scripts/gen_scene_video.ts nature 1
 *   → public/assets/scenes/nature-1.mp4 (그림과 같은 이름, 확장자만 다름)
 *
 * 비용: 720p 8.75 크레딧 ≈ 600원 / 1080p 17.5 ≈ 1,200원.
 *   🔴 확정본은 **720p** 로 구웠다 — 1080p 는 단가만 2배고 체감 차이를 못 봤다.
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const PROMPT_FILE = resolve(ROOT, "scripts/scene_video_prompt.txt");

/** 루프 겹침 — 꼬리 24프레임(0.8초)을 머리에 녹인다. */
const XFADE_FRAMES = 24;
/** 최종 폭 상한. 원본이 이보다 좁으면 그대로 둔다. */
const MAX_W = 864;
/** 인코딩 품질 — 낮을수록 좋다. 무게가 문제면 **해상도가 아니라 여기**를 올린다. */
const CRF = 24;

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
  const [theme, sceneRaw] = process.argv.slice(2);
  if (!theme || !sceneRaw) {
    console.error("쓰는 법: node --experimental-strip-types scripts/gen_scene_video.ts <theme> <scene>");
    console.error("예:      ... gen_scene_video.ts nature 1");
    process.exit(1);
  }
  const still = resolve(ROOT, `public/assets/scenes/${theme}-${sceneRaw}.webp`);
  if (!existsSync(still)) throw new Error(`배경 그림이 없다: ${still}`);
  const out = resolve(ROOT, `public/assets/scenes/${theme}-${sceneRaw}.mp4`);
  if (existsSync(out) && !process.env.FORCE) {
    console.log(`이미 있다 (FORCE=1 로 덮어쓴다): ${out}`);
    return;
  }
  const prompt = readFileSync(PROMPT_FILE, "utf8");

  console.log(`굽는다: ${theme}-${sceneRaw}  (720p · 8.75 크레딧 ≈ 600원)`);
  const raw = "/tmp/_scene_raw.mp4";
  /* 🔴 --end-image 를 쓰지 않는다. 쓰면 영상이 정지한다(파일 머리 주석 ①). */
  const url = run(
    `higgsfield generate create wan3_0 --prompt ${JSON.stringify(prompt)} ` +
    `--start-image "${still}" --aspect-ratio 3:4 --duration 5 --resolution 720p ` +
    `--wait --wait-timeout 12m --wait-interval 8s`
  ).match(/https:\/\/\S+\.mp4/g)?.pop();
  if (!url) throw new Error("생성 실패 — 크레딧(higgsfield account status)과 API 상태를 확인해라");
  run(`curl -sL -o "${raw}" "${url}"`);

  const n = Number(probe(raw, "stream=nb_read_frames").split("\n")[0] || 0)
         || Number(run(`ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "${raw}"`).trim());
  const w = Number(probe(raw, "stream=width").split("\n")[0]);
  const L = n - XFADE_FRAMES;
  const outW = Math.min(MAX_W, w);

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
    : "  ✅ 정지가 아니다 (바닥선 통과). 잔잔한지 번잡한지는 «눈으로» 판정한다");
  console.log(`  🔺 객체 수가 원본 그림과 같은지 육안 확인 — 늘었으면 그 장은 못 쓴다(계약)`);
}

await main();
