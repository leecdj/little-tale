/**
 * render_freewrite.ts — 재저작 후보 8권을 «아이가 받는 모양»으로 조립해 텍스트로 뽑는다.
 * 3렌즈(인과·입말·슬롯)와 편집장 판정판이 읽는 것이 이 산출물이다.
 *
 *   npx tsx scripts/render_freewrite.ts <theme> <후보디렉토리> [출력파일]
 *
 * 🔴 **라이브와 같은 조립 규칙을 쓴다.** 2026-09-23에 이 조립이 코드의 드롭 레지스트리를
 * 반영하지 않아, 라이브에서는 빠지는 카드(«왜 울어?»)를 아티팩트에 인쇄했고 인과 렌즈가
 * 그것을 산문 결함으로 보고했다 — 하네스가 거짓 결함을 만든 것이다. 그래서 여기서
 * `APPROACH_GOAL`·`DROP_SLOT`을 `companionBook.ts`에서 읽어 그대로 적용한다.
 *
 * 기본 카드(각 풀의 첫 번째)로 조립한다 — 「가장 흔한 한 경로」를 보여 주는 것이고,
 * 카드 전 조합 정합은 슬롯 렌즈가 팔레트와 대조해 따로 본다.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import {
  paletteV2For, episodeFor, helperPairForSeed,
} from "../supabase/functions/_shared/prompts/companionPalette.ts";

const THEME = process.argv[2];
const CAND = process.argv[3];
if (!THEME || !CAND) {
  console.error("사용: npx tsx scripts/render_freewrite.ts <theme> <후보디렉토리> [출력파일]");
  process.exit(1);
}
const OUT = process.argv[4] ?? `/tmp/freewrite-${THEME}-render.txt`;

const palSrc = readFileSync("supabase/functions/_shared/prompts/companionPalette.ts", "utf8");
const bookSrc = readFileSync("supabase/functions/_shared/prompts/companionBook.ts", "utf8");

function fragOf(id: string, fallback: string): string {
  const esc = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const at = palSrc.search(new RegExp(`"?id"?:\\s*"${esc}"`));
  if (at < 0) return fallback;
  const win = palSrc.slice(at, at + 600);
  const frag = win.match(/"?bookFrag"?:\s*"((?:[^"\\]|\\.)*)"/);
  return frag ? JSON.parse(`"${frag[1]}"`) : fallback;
}

/** 조사 — 받침 유무로 고른다(엔진 josa()와 같은 규칙). */
const josa = (w: string, pair: string): string => {
  const c = w.charCodeAt(w.length - 1);
  const hasBatchim = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  const [withB, withoutB] = pair.split("/");
  return w + (hasBatchim ? withB : withoutB);
};

const APPROACH_GOAL: Record<string, (0 | 1 | null)[]> = {};
for (const m of bookSrc.matchAll(/"([a-z]+):(\d)":\s*\[([^\]]+)\]/g)) {
  APPROACH_GOAL[`${m[1]}:${m[2]}`] = m[3].split(",").map((x) => {
    const v = x.trim();
    return v === "null" ? null : (Number(v) as 0 | 1);
  });
}
/** 그 목표에 맞는 탐색 카드 — 어긋난 카드는 라이브에서 줄째 빠진다. */
const approachSuffix = (seed: number, bi: 0 | 1): "a" | "b" => {
  const ag = APPROACH_GOAL[`${THEME}:${seed}`];
  if (!ag) return bi === 0 ? "a" : "b";
  if (ag[0] === null || ag[0] === bi) return "a";
  if (ag[1] === null || ag[1] === bi) return "b";
  return bi === 0 ? "a" : "b";
};
const midDropped = (seed: number, bi: 0 | 1) =>
  new RegExp(`"${THEME}:${seed}:${bi}:%MID_ACT%"`).test(bookSrc);

const HERO = "하늘이";
const out: string[] = [];
let rendered = 0;
for (let seed = 0; seed < 4; seed++) {
  const ep: any = episodeFor(THEME, seed);
  const helpers: any[] = helperPairForSeed(THEME, seed);
  for (const bi of [0, 1] as const) {
    const key = `${THEME}-s${seed}${bi === 0 ? "A" : "B"}`;
    const file = `${CAND}/${key}.json`;
    if (!existsSync(file)) { console.log(`— ${key}: 미수거`); continue; }
    const cand = JSON.parse(readFileSync(file, "utf8"));
    const cs: any = paletteV2For(THEME).challengeSets[ep.crisisSingle[bi]];
    const helper = helpers[0].label;
    const midOpt = ep.mids?.[bi]?.options?.[0];
    const obsOpt = ep.obstaclePlay?.options?.[0];
    const drop = midDropped(seed, bi);

    const sub = (t: string) => t
      .replaceAll("%PLAY_ACT%", fragOf(`${THEME}.play.0`, "신나게 놀았어요"))
      .replaceAll("%APPROACH_ACT%", fragOf(`${THEME}.explore.${seed}.${approachSuffix(seed, bi)}`, "살금살금 다가가 보았어요"))
      .replaceAll("%OBSTACLE_ACT%", obsOpt?.bookFrag ?? obsOpt?.value ?? "씩씩하게 지나갔어요")
      .replaceAll("%MID_ACT%", midOpt?.bookFrag ?? midOpt?.value ?? "차근차근 나아갔어요")
      .replaceAll("%SOL1_ACT%", cs.solutions[0].bookFrag ?? cs.solutions[0].result)
      .replaceAll("%CELEBRATE_ACT%", fragOf(`${THEME}.celebrate.0`, "폴짝폴짝 뛰며 기뻐했어요"))
      .replaceAll("%HELPER_가%", josa(helper, "이/가"))
      .replaceAll("%HELPER_와%", josa(helper, "과/와"))
      .replaceAll("{주인공:이가}", `${HERO}가`)
      .replaceAll("{주인공:이는}", `${HERO}는`)
      .replaceAll("{주인공:을를}", `${HERO}를`)
      .replaceAll("{주인공:과와}", `${HERO}와`)
      .replaceAll("{주인공:이도}", `${HERO}도`)
      .replaceAll("{주인공}", HERO);

    const pages = (cand.pages as string[]).map((p, i) => {
      const body = drop ? p.split("\n").filter((l) => !l.includes("%MID_ACT%")).join("\n") : p;
      return `--- ${key} p${i + 1} ---\n${sub(body)}`;
    });
    out.push(pages.join("\n\n"));
    rendered++;
  }
}
writeFileSync(OUT, out.join("\n\n\n"));
console.log(`렌더 ${rendered}권 → ${OUT}`);
