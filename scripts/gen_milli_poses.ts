/**
 * gen_milli_poses.ts — 「숨은 밀리」가 쓸 **자세 스프라이트**를 힌트 카드에서 떠낸다.
 *
 * ## 왜 새로 그리지 않나
 * 힌트 카드 `*.advance.N`은 **이미 밀리 전신**이고(주황 곱슬·노란 비옷·빨간 장화),
 * 사람이 보고 확정해 라이브에 나가 있는 그림이다. 새로 생성하면 ⑴ 같은 애로 보이는지를
 * 또 판정해야 하고 ⑵ 화풍이 또 주사위가 된다. **있는 것을 떠내는 편이 싸고 안전하다.**
 * (`gameHero.ts:32`가 이미 같은 말을 해 뒀다 — 「힌트 카드를 그대로 쓰거나(823장에 자세가 많다)」.)
 *
 * ## 왜 단색 컷아웃이 아니라 «이웃 비교»인가
 * 카드 배경은 하늘→풀밭 **그라데이션**이다(모서리 간 거리 94 실측). `gen_milli_sprite.ts`의
 * 단색 flood fill(시드색 기준 허용치 28)은 첫 몇 픽셀에서 멈춘다. 그래서 여기서는
 * **직전 픽셀과의 차이**로 번진다 — 완만한 그라데이션은 타고 넘고, 밀리의 **굵은 갈색 테두리**
 * 에서 멈춘다.
 *
 * 🔴 그 방식의 알려진 위험은 「소프트 엣지를 디딤돌 삼아 캐릭터 안으로 진입」이다
 *    (`spriteCutoutCore.ts` 파스텔 잠식 사고). 그래서 두 가지를 같이 건다:
 *      ① **총 드리프트 상한** — 시드색에서 너무 멀어지면 더 안 번진다(밝은 배경 → 어두운 몸 차단)
 *      ② **제거 비율 밴드** — 너무 적게/많이 지운 장은 **쓰지 않고 실패로 남긴다**
 *    반쯤 파인 밀리가 조용히 들어가는 것보다 그 장이 없는 편이 낫다.
 *
 * ## 🔴 상류가 바뀌면 여기도 다시 돌린다
 * 이 파일들은 `public/assets/choice-cards/*.advance.N.webp`의 **파생물**이다. 그 카드를
 * `gen_choice_cards.ts`로 다시 그리면 **여기 자세는 옛 그림 그대로 남는다** — 그리고
 * `hiddenMilli.test.ts`는 파일 «존재»만 보므로 아무 데서도 안 걸린다. 그래서 상류 쪽
 * 머리말에도 같은 말을 적어 뒀다(양쪽에서 읽히게).
 *
 * ## 쓰는 법
 *   npx tsx scripts/gen_milli_poses.ts            # 24장 전수
 *   npx tsx scripts/gen_milli_poses.ts adventure  # 그 테마만
 *
 * 결과 = `public/characters/milli-poses/pose-01.png` … (투명 배경)
 *
 * 🔴 **중복을 스스로 걷는다.** 24장 중 서로 다른 그림은 12뿐이다(테마가 달라도 같은 자세를
 *    쓰는 카드가 많다). 내용 해시로 접고 **`pose-NN`**으로 낸다 — 파일명에 테마를 남기면
 *    「adventure-0인데 family에도 쓰인다」는 거짓말이 된다. 번호는 원본 파일명 사전순으로
 *    안정적이라 다시 돌려도 같은 번호가 나온다.
 *
 * 🔴 **사람이 눈으로 고른다.** 이 스크립트는 후보를 떠낼 뿐이고, 어떤 자세가 「숨은 것처럼
 *    보이는지」는 편집장이 판정한다.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng, largestIsland, trim, downscale } from "./gen_milli_sprite.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CARDS = resolve(ROOT, "public/assets/choice-cards");
const OUT = resolve(ROOT, "public/characters/milli-poses");
const TMP = "/tmp/milli-pose-src.png";

/** 직전 픽셀과 이만큼 안이면 같은 배경으로 보고 계속 번진다. 그라데이션 한 걸음의 폭. */
const STEP_TOLERANCE = 14;
/** 시드(모서리)색에서 이만큼 멀어지면 멈춘다 — 「디딤돌 진입」 방지. */
const DRIFT_MAX = 165;
/** 이 밴드 밖이면 실패로 본다(너무 조금 = 안 잘림 · 너무 많이 = 몸을 먹음). */
const REMOVED_MIN = 0.30;
const REMOVED_MAX = 0.88;
/** 화면에서 밀리는 그림의 5% 안팎 — 레티나까지 덮는 크기면 충분하다. */
const TARGET_MAX_DIM = 260;

type Img = { w: number; h: number; rgba: Uint8ClampedArray };

function dist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/** 이웃 비교 flood fill — 그라데이션 배경을 타고 넘되 굵은 테두리에서 멈춘다. */
function cutoutGradient(img: Img): { img: Img; removed: number } {
  const { w, h, rgba } = img;
  const out = new Uint8ClampedArray(rgba);
  const seen = new Uint8Array(w * h);
  const at = (i: number) => [rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!] as const;

  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  const seed = at(corners[0]!);
  const stack: number[] = [];
  for (const c of corners) {
    if (seen[c]) continue;
    seen[c] = 1;
    out[c * 4 + 3] = 0;
    stack.push(c);
  }

  while (stack.length) {
    const i = stack.pop()!;
    const [cr, cg, cb] = at(i);
    const x = i % w, y = (i / w) | 0;
    const nbrs = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const n of nbrs) {
      if (n < 0 || seen[n]) continue;
      const [nr, ng, nb] = at(n);
      // ① 한 걸음이 완만한가  ② 시드에서 너무 멀어지지 않았는가
      if (dist(nr, ng, nb, cr, cg, cb) > STEP_TOLERANCE) continue;
      if (dist(nr, ng, nb, seed[0], seed[1], seed[2]) > DRIFT_MAX) continue;
      seen[n] = 1;
      out[n * 4 + 3] = 0;
      stack.push(n);
    }
  }

  let removed = 0;
  for (let i = 3; i < out.length; i += 4) if (out[i] === 0) removed++;
  return { img: { w, h, rgba: out }, removed: removed / (w * h) };
}

function main() {
  const only = process.argv[2];
  mkdirSync(OUT, { recursive: true });

  const files = readdirSync(CARDS)
    .filter((f) => /\.advance\.\d+\.webp$/.test(f))
    .filter((f) => !only || f.startsWith(only + "."))
    .sort();

  console.log(`자세 후보 ${files.length}장`);
  let skipped = 0;
  /** 내용 해시 → 이미 쓴 번호. 같은 그림은 한 번만 낸다. */
  const seen = new Map<string, string>();
  const written: string[] = [];

  for (const f of files) {
    const from = f.replace(/\.webp$/, "");
    try {
      execSync(`sips -s format png "${resolve(CARDS, f)}" --out "${TMP}"`, { stdio: "ignore" });
      const src = decodePng(readFileSync(TMP));
      const { img: cut, removed } = cutoutGradient(src);
      if (removed < REMOVED_MIN || removed > REMOVED_MAX) {
        console.log(`  ⏭  ${from} — 제거 ${(removed * 100).toFixed(0)}% (밴드 밖, 안 씀)`);
        skipped++;
        continue;
      }
      const { img: solo } = largestIsland(cut);
      const png = encodePng(downscale(trim(solo), TARGET_MAX_DIM));

      const hash = createHash("md5").update(png).digest("hex");
      const already = seen.get(hash);
      if (already) {
        console.log(`  ↺ ${from} — ${already}와 같은 그림(안 씀)`);
        continue;
      }
      const name = `pose-${String(seen.size + 1).padStart(2, "0")}.png`;
      seen.set(hash, name);
      writeFileSync(resolve(OUT, name), png);
      written.push(name);
      console.log(`  ✅ ${name}  ← ${from}  ${Math.round(png.length / 1024)}KB`);
    } catch (e) {
      console.log(`  ❌ ${from} — ${(e as Error).message.slice(0, 80)}`);
      skipped++;
    }
  }

  /* 전수로 돌렸으면 **남은 옛 파일을 지운다** — 자세가 줄었는데 옛 번호가 남으면
     `hiddenMilli.ts`의 POSES가 없는 그림을 가리키거나(깨진 이미지) 지운 자세가 계속 나온다. */
  if (!only) {
    for (const f of readdirSync(OUT)) {
      if (f.endsWith(".png") && !written.includes(f)) {
        rmSync(resolve(OUT, f));
        console.log(`  🗑  ${f} — 이번 판에 없는 옛 자세`);
      }
    }
  }

  console.log(`\n자세 ${written.length}종 · 중복·실패 ${files.length - written.length}장`);
  console.log(`🔴 ${written.length}종을 \`hiddenMilli.ts\`의 POSES와 맞출 것 — 수가 다르면 테스트가 잡는다.`);
  console.log(`🔴 사람이 눈으로 고른다 — 자세가 «숨은 것처럼» 보이는지는 여기서 못 잰다.`);
  if (existsSync(TMP)) execSync(`rm -f "${TMP}"`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
