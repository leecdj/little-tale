/**
 * 질문(Q1~Q10)별 턴 음성 캐시 커버리지 — 버킷 실존 판정.
 *
 * 씨더(scripts/seed_turn_tts.ts)와 **같은 열거**를 돌리되 질문 번호를 들고 다니면서,
 * 각 턴의 전역 키 `t2/{hash}.mp3|.wav` 가 공개 버킷에 **실제로 있는지** HEAD 로 확인한다.
 * 「Q4 에서 갑자기 음성이 안 된다」가 커버리지 구멍인지 아닌지를 가른다.
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { hashTextForCache, nameHeadCount, turnCacheKeyBase } from "../supabase/functions/_shared/tts/ttsHelpers.ts";
import { turnScript } from "../supabase/functions/_shared/tts/geminiTurnTts.ts";

const BASE = "https://your-project-ref.supabase.co/storage/v1/object/public/story-tts";
const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];
const SEEDS = [0, 1, 2, 3];
const A = { childName: "Chega", heroName: "Chena" };
const B = { childName: "Chekgang", heroName: "Cheknang" };

type Row = { q: number; script: string; nameBound: boolean };
const rows: Row[] = [];
const seenScript = new Set<string>();

for (const theme of THEMES) {
  for (const seed of SEEDS) {
    let frontier: QaPair[][] = [[]];
    for (let q = 1; q <= 10; q++) {
      const next: QaPair[][] = [];
      const seen = new Set<string>();
      for (const answers of frontier) {
        const state = deriveGameStateV2(answers, theme, seed);
        const sk = JSON.stringify(state);
        if (seen.has(sk)) continue;
        seen.add(sk);
        const tA = renderAuthoredTurn({ q, theme, seed, ...A, state, language: "en" });
        const tB = renderAuthoredTurn({ q, theme, seed, ...B, state, language: "en" });
        const bA = [...tA.say, tA.questionBubble].map((t) => t.trim()).filter(Boolean);
        const bB = [...tB.say, tB.questionBubble].map((t) => t.trim()).filter(Boolean);
        const sA = turnScript(bA);
        if (sA !== turnScript(bB)) {
          const cut = nameHeadCount(bA, A.childName);
          const tail = cut ? bA.slice(cut) : [];
          const ts = tail.length ? turnScript(tail) : "";
          if (ts && ts === turnScript(bB.slice(cut))) {
            if (!seenScript.has(ts)) { seenScript.add(ts); rows.push({ q, script: ts, nameBound: false }); }
          } else {
            rows.push({ q, script: sA, nameBound: true });
          }
        } else if (!seenScript.has(sA)) {
          seenScript.add(sA); rows.push({ q, script: sA, nameBound: false });
        }
        for (const c of tA.choices) next.push([...answers, { question: tA.questionBubble, answer: c.value, optionId: c.id }]);
      }
      frontier = next;
      if (frontier.length > 2048) throw new Error(`frontier 폭주 ${frontier.length}`);
    }
  }
}

const head = async (url: string) => {
  try { const r = await fetch(url, { method: "HEAD" }); return r.ok; } catch { return false; }
};

type Stat = { total: number; nameBound: number; present: number; missing: string[] };
const byQ = new Map<number, Stat>();
for (let q = 1; q <= 10; q++) byQ.set(q, { total: 0, nameBound: 0, present: 0, missing: [] });

let i = 0;
const CONC = 24;
await Promise.all(Array.from({ length: CONC }, async () => {
  while (i < rows.length) {
    const r = rows[i++];
    const st = byQ.get(r.q)!;
    st.total++;
    if (r.nameBound) { st.nameBound++; continue; }
    const kb = turnCacheKeyBase(await hashTextForCache(r.script));
    const ok = (await head(`${BASE}/${kb}.mp3`)) || (await head(`${BASE}/${kb}.wav`));
    if (ok) st.present++;
    else if (st.missing.length < 3) st.missing.push(r.script.replace(/\n/g, " ⏎ ").slice(0, 70));
  }
}));

console.log("질문 | 턴수 | 이름종속(영구콜드) | 버킷에있음 | 없음(콜드)");
for (let q = 1; q <= 10; q++) {
  const s = byQ.get(q)!;
  const cold = s.total - s.nameBound - s.present;
  console.log(
    `Q${String(q).padEnd(3)}| ${String(s.total).padStart(4)} | ${String(s.nameBound).padStart(6)} | ${String(s.present).padStart(9)} | ${String(cold).padStart(5)}` +
    (cold > 0 ? `   ← ${Math.round((cold / s.total) * 100)}% 무음 위험` : ""),
  );
}
console.log("\n빠진 샘플:");
for (let q = 1; q <= 10; q++) {
  const s = byQ.get(q)!;
  for (const m of s.missing) console.log(`  Q${q}: ${m}`);
}
