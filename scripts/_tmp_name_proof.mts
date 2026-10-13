/**
 * 이름 충돌 증명 — 같은 문장, 아이 이름만 바꿔 캐시가 갈리는지 본다.
 *
 * 가설: 턴 문장이 아이 이름을 **부분문자열로** 품으면 `isNameBearingText` 가 참이 되어
 * 키가 전역 `t2/` 에서 스토리 스코프 `{storyId}/t-…` 로 옮겨 가고, 씨딩분을 못 써서
 * 매번 콜드 합성(8.5~29.5초)이 된다. 대기 상한 8초를 넘으므로 그 턴은 **확정 무음**이다.
 *
 * 증명: 「하늘」이 든 씨딩된 턴 하나를 골라
 *   ⑴ childName="토토" (충돌 없음) → cached=true 여야 한다
 *   ⑵ childName="하늘" (충돌)     → cached=false + 느려야 한다
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { turnScript } from "../supabase/functions/_shared/tts/geminiTurnTts.ts";
import { readFileSync } from "node:fs";

const env: Record<string, string> = {};
for (const line of readFileSync("/Users/jueunlee/dev/wonder-words-ai/.env", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
  if (m) env[m[1]] = m[2];
}
const EP = `${env.VITE_SUPABASE_URL}/functions/v1/generate-tts`;
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;

const TARGET = "하늘";
const A = { childName: "체가", heroName: "체나" };

/** 「하늘」이 든 턴을 찾는다 — 질문 번호가 작은 쪽을 고른다(아이가 빨리 만난다). */
let found: { q: number; theme: string; seed: number; bubbles: string[] } | null = null;
outer:
for (const theme of ["adventure", "magic", "friendship", "family", "growth", "nature"]) {
  for (const seed of [0, 1, 2, 3]) {
    let frontier: QaPair[][] = [[]];
    for (let q = 1; q <= 10; q++) {
      const next: QaPair[][] = [];
      const seen = new Set<string>();
      for (const answers of frontier) {
        const state = deriveGameStateV2(answers, theme, seed);
        const sk = JSON.stringify(state);
        if (seen.has(sk)) continue;
        seen.add(sk);
        const t = renderAuthoredTurn({ q, theme, seed, ...A, state, language: "ko" });
        const b = [...t.say, t.questionBubble].map((x) => x.trim()).filter(Boolean);
        if (turnScript(b).includes(TARGET)) { found = { q, theme, seed, bubbles: b }; break outer; }
        for (const c of t.choices) next.push([...answers, { question: t.questionBubble, answer: c.value, optionId: c.id }]);
      }
      frontier = next;
    }
  }
}
if (!found) throw new Error(`「${TARGET}」이 든 턴을 못 찾았다`);
console.log(`표본 턴: ${found.theme} seed${found.seed} Q${found.q}`);
console.log(`  ${turnScript(found.bubbles).replace(/\n/g, " ⏎ ")}\n`);

async function probe(childName: string) {
  const t = Date.now();
  const r = await fetch(EP, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      storyId: `story_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
      childName, kind: "turn", persona: "child", bubbles: found!.bubbles,
    }),
  });
  const ms = Date.now() - t;
  const j = await r.json().catch(() => null);
  const url = String(j?.audioUrl ?? "");
  const scope = /\/t2\//.test(url) ? "전역 t2/ (씨딩분)" : "스토리 스코프 (영구 콜드)";
  return { ms, status: r.status, cached: j?.cached, scope };
}

for (const name of ["토토", TARGET]) {
  const r = await probe(name);
  const verdict = r.ms > 8000 ? "🔴 상한 8,000ms 초과 → 무음" : "✅ 상한 안";
  console.log(`아이 이름 "${name}": ${r.ms}ms · HTTP ${r.status} · cached=${r.cached} · ${r.scope} · ${verdict}`);
}
