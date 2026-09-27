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
  console.log(m < 0.2
    ? "  🔴 정지에 가깝다 — end_image 를 썼는지, 프롬프트에 동사가 있는지 확인해라"
    : "  ✅ 정지가 아니다 (바닥선 통과). 잔잔한지 번잡한지는 «눈으로» 판정한다");
  console.log(`  🔺 객체 수가 원본 그림과 같은지 육안 확인 — 늘었으면 그 장은 못 쓴다(계약)`);
}

await main();
