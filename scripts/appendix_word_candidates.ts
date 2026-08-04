/**
 * appendix_word_candidates.ts — 한 테마의 부록 낱말 후보를 뽑는다.
 *
 *   node scripts/appendix_word_candidates.ts adventure
 *   node scripts/appendix_word_candidates.ts magic --n 30
 *
 * **저작 절차(테마 하나마다 이 순서를 반복한다)**
 *   1) 이 스크립트로 배경 4곳의 후보를 뽑는다
 *   2) 배경마다 10개를 고른다 — 아래 선별 규칙 5개를 전부 만족하는 것만
 *   3) `src/lib/appendix/wordDictionary.ts`에 표제어를 쓴다(뜻풀이 포함)
 *   4) `wordDictionary.test.ts`의 `ALL_BACKGROUNDS`에서 그 테마 줄의 주석을 **켠다**
 *   5) `npm test` — 게이트 4종이 그 테마에 걸린다. 붉으면 2)로 돌아간다
 *
 * **선별 규칙** (게이트가 강제하는 것 + 사람이 판단하는 것)
 *   ① 그 배경의 산문에 **실재**해야 한다        ← 게이트
 *   ② 표제어 꼴 — 활용형·연결어미 금지          ← 사람(아래 필터가 1차로 거른다)
 *   ③ 2음절 이상, **경로당 3음절+ 3개 이상**    ← 게이트(U9 · 조각 게임 선행조건)
 *   ④ 다른 배경·범용어와 **낱말이 겹치지 않는다** ← 게이트(그 책의 색이 흐려진다)
 *   ⑤ 4~8세가 뜻을 물을 만한 말 — 이미 아는 말(나무·친구·하늘)은 뺀다 ← 사람
 */
import { bookBodyProseFor } from "../supabase/functions/_shared/prompts/companionBookProse.ts";
import { PALETTES } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { allWordEntries } from "../src/lib/appendix/wordDictionary.ts";

const theme = process.argv[2];
const N = Number(process.argv[process.argv.indexOf("--n") + 1]) || 26;
if (!theme || !(theme in PALETTES)) {
  console.error(`테마를 주세요: ${Object.keys(PALETTES).join(" / ")}`);
  process.exit(1);
}

/** 이미 사전에 있는 낱말 — 규칙 ④(중복 금지)를 후보 단계에서 미리 거른다. */
const used = new Set(allWordEntries().map((w) => w.word));

const PARTICLES = ["에서는","에게서","으로는","이라고","에서","에게","으로","부터","까지","처럼","보다","마다","라고","은","는","이","가","을","를","에","의","와","과","도","만","로"];
const strip = (w: string) => {
  for (const p of PARTICLES) if (w.length > p.length && w.endsWith(p)) return w.slice(0, -p.length);
  return w;
};
/** 활용형·연결어미 — 표제어가 될 수 없는 꼴(규칙 ②의 1차 필터) */
const INFLECTED = /(었어요|았어요|했어요|였어요|어요|아요|지요|였지|었지|았지|했지|답니다|습니다|입니다|랍니다|겠어|을까|네요|군요|더니|면서|으며|해서|하고|하는|했던|하던|이던|이는|에는|하며|하니|하자|고는|다가|는데|지만|어서|아서|려고|도록|든지|거나|던지|길래|느라|고요|구요|으로)$/;
const CONNECTIVE = /(며|고|서|니|면|자|데|만|든|랑)$/;
const STOP = new Set(["그런데","그때","그리고","하지만","그래서","다시","정말","모두","우리","너무","조금","가장","이제","아직","벌써","금방","드디어","마침내","어느새","서로","혼자","같이","함께","하나","무엇","어디","누구","언제","그것","이것","저것","여기","거기","저기"]);

const backgrounds = PALETTES[theme as keyof typeof PALETTES].backgrounds;
console.log(`\n=== ${theme} — 배경 ${backgrounds.length}곳 ===`);
console.log(`(이미 사전에 있는 ${used.size}개는 뺐다. 괄호 = 음절 수, ★ = 3음절+)\n`);

backgrounds.forEach((bg, seed) => {
  // 분기 A·B는 같은 배경을 공유한다 → 합쳐서 본다(어느 분기에서 뽑혀도 성립해야 한다)
  const prose = [0, 1]
    .flatMap((br) => bookBodyProseFor(theme, seed, br) ?? [])
    .join(" ")
    .replace(/\{[^}]*\}/g, " ")   // {주인공:이가} 토큰
    .replace(/%[A-Z_0-9]+%/g, " "); // %HELPER_가% 슬롯

  const count = new Map<string, number>();
  for (const raw of prose.match(/[가-힣]+/g) ?? []) {
    const w = strip(raw);
    if (w.length < 2 || used.has(w) || STOP.has(w)) continue;
    if (INFLECTED.test(w)) continue;
    if (w.length >= 3 && CONNECTIVE.test(w)) continue;
    count.set(w, (count.get(w) ?? 0) + 1);
  }

  // 3음절+ 를 앞으로 — 규칙 ③(U9)을 채우기 쉽게
  const rows = [...count.entries()]
    .sort((a, b) => Number(b[0].length >= 3) - Number(a[0].length >= 3) || b[1] - a[1])
    .slice(0, N);

  console.log(`[시드 ${seed}] ${bg}`);
  console.log(`  ${rows.map(([w]) => `${w.length >= 3 ? "★" : " "}${w}(${w.length})`).join("  ")}\n`);
});
