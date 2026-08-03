/**
 * D1=B 실현 가능성 판정.
 * 물어야 할 것은 "모든 책에 있는 Tier2가 몇 개냐"가 아니라
 * **"48경로 각각이 Tier2를 2개씩 갖는가"**다.
 */
import { readFileSync } from "node:fs";
import { bookBodyProseFor } from "../supabase/functions/_shared/prompts/companionBookProse.ts";

const REPO = new URL("..", import.meta.url).pathname;
const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"] as const;
const PARTICLES = ["에서는","에게서","으로는","이라고","에서","에게","으로","부터","까지","처럼","보다","마다","라고","은","는","이","가","을","를","에","의","와","과","도","만","로"];
const strip = (w: string) => { for (const p of PARTICLES) if (w.length > p.length && w.endsWith(p)) return w.slice(0, -p.length); return w; };
const HANGUL = /[가-힣]+/g;
const isMimetic = (w: string) =>
  (w.length === 4 && w.slice(0, 2) === w.slice(2)) ||
  (w.length === 3 && w[0] === w[1] && w[1] === w[2]) ||
  (w.length === 6 && w.slice(0, 3) === w.slice(3));

// 활용형·연결어미로 끝나는 조각은 사전 표제어가 될 수 없다(더 촘촘히).
const INFLECTED = /(었어요|았어요|했어요|였어요|어요|아요|지요|였지|었지|았지|했지|답니다|습니다|입니다|랍니다|겠어|을까|네요|군요|더니|면서|으며|해서|하고|하는|했던|하던|이던|이는|에는|하며|하니|하자|으로|고는|다가|는데|지만|어서|아서|려고|도록|든지|거나|던지|길래|느라|자마자|고요|구요)$/;
const CONNECTIVE = /(며|고|서|니|면|자|데|만|든|랑|랴)$/;
const STOP = new Set(["그런데","그때","그리고","하지만","그래서","다시","정말","모두","우리","너무","조금","가장","이제","아직","벌써","금방","드디어","마침내","어느새","서로","혼자","같이","함께","하나","무엇","어디","누구","언제","그것","이것","저것","여기","거기","저기","있었던","뭐예요"]);

const chat = new Map<string, number>();
for (const t of THEMES) {
  for (const line of readFileSync(`${REPO}/docs/content/companion-script-${t}.md`, "utf8").split("\n")) {
    if (!/^- (버블\d+:|\*\*질문\*\*:|카드:|결과)/.test(line.trim())) continue;
    for (const raw of line.replace(/\{[^}]*\}/g, " ").match(HANGUL) ?? []) {
      const w = strip(raw);
      if (w.length >= 2) chat.set(w, (chat.get(w) ?? 0) + 1);
    }
  }
}

const pathWords = new Map<string, Set<string>>();
const wordPaths = new Map<string, Set<string>>();
for (const theme of THEMES) {
  for (let seed = 0; seed < 4; seed++) {
    for (let branch = 0; branch < 2; branch++) {
      const key = `${theme}/s${seed}${branch === 0 ? "A" : "B"}`;
      const set = new Set<string>();
      for (const p of bookBodyProseFor(theme, seed, branch) ?? []) {
        if (!p) continue;
        for (const raw of p.replace(/\{[^}]*\}/g, " ").match(HANGUL) ?? []) {
          const w = strip(raw);
          if (w.length >= 2) set.add(w);
        }
      }
      pathWords.set(key, set);
      for (const w of set) { if (!wordPaths.has(w)) wordPaths.set(w, new Set()); wordPaths.get(w)!.add(key); }
    }
  }
}

/** 사전 표제어가 될 수 있는 형태인가 */
const isLemmaLike = (w: string) =>
  w.length >= 2 && !INFLECTED.test(w) && !STOP.has(w) &&
  (w.length >= 3 ? !CONNECTIVE.test(w) : true);

/** 교육용 범용어 후보: 표제어 꼴 · 여러 경로 · 우리 챗이 거의 안 쓰는 말 */
const eduPool = [...wordPaths.entries()]
  .filter(([w, p]) => isLemmaLike(w) && p.size >= 5 && (chat.get(w) ?? 0) <= 1)
  .map(([w, p]) => ({ w, paths: p.size, chat: chat.get(w) ?? 0, mim: isMimetic(w) }))
  .sort((a, b) => (b.mim ? 1 : 0) - (a.mim ? 1 : 0) || b.paths - a.paths);

const eduSet = new Set(eduPool.map((e) => e.w));

// 경로별로 그 풀에서 몇 개를 쓸 수 있나
const perPath = [...pathWords.entries()].map(([key, words]) => {
  const avail = [...words].filter((w) => eduSet.has(w));
  const availMim = avail.filter(isMimetic);
  return { path: key, n: avail.length, mim: availMim.length, sample: avail.slice(0, 6) };
});

console.log(JSON.stringify({
  eduPoolSize: eduPool.length,
  eduPoolTop: eduPool.slice(0, 40).map((e) => `${e.w}(${e.paths}경로/챗${e.chat}${e.mim ? "·의태" : ""})`),
  perPathAvailable: {
    min: Math.min(...perPath.map((p) => p.n)),
    avg: +(perPath.reduce((a, p) => a + p.n, 0) / perPath.length).toFixed(1),
    below2: perPath.filter((p) => p.n < 2).length,
  },
  perPathMimetic: {
    min: Math.min(...perPath.map((p) => p.mim)),
    below2: perPath.filter((p) => p.mim < 2).map((p) => `${p.path}:${p.mim}`),
  },
  sample: perPath.slice(0, 4),
}, null, 2));
