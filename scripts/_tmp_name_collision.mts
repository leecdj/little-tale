/**
 * 이름 충돌 전수 — 아이 이름이 턴 문장의 부분문자열이면 그 턴은 전역 캐시를 못 쓴다.
 *
 * 런타임: `turnCacheIdentity` → `isNameBearingText(script, childName)` = `script.includes(name)`.
 * 참이면 키가 `{storyId}/t-…` 로 가므로 **매 세션 콜드**다. 콜드 합성은 8.5~29.5초(실측)이고
 * 대기 상한은 8초이므로 그 턴은 **반드시 무음**이 된다.
 *
 * 그래서 묻는다: 흔한 한국 아이 이름 중 어떤 것이 어느 질문에서 충돌하는가.
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { turnScript } from "../supabase/functions/_shared/tts/geminiTurnTts.ts";

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];
const SEEDS = [0, 1, 2, 3];
const A = { childName: "체가", heroName: "체나" };

/** q → 그 질문의 모든 턴 스크립트 */
const byQ = new Map<number, string[]>();
for (let q = 1; q <= 10; q++) byQ.set(q, []);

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
        const t = renderAuthoredTurn({ q, theme, seed, ...A, state, language: "ko" });
        const b = [...t.say, t.questionBubble].map((x) => x.trim()).filter(Boolean);
        byQ.get(q)!.push(turnScript(b));
        for (const c of t.choices) next.push([...answers, { question: t.questionBubble, answer: c.value, optionId: c.id }]);
      }
      frontier = next;
    }
  }
}

/** 흔한 한국 아이 이름(2자) — 사전이 아니라 «실제로 쓰이는 이름»의 표본. */
const NAMES = [
  "하늘", "바다", "가을", "겨울", "봄이", "이슬", "별이", "달이", "햇살", "보라",
  "서윤", "지우", "하윤", "서아", "지아", "수아", "하은", "민서", "지유", "채원",
  "도윤", "시우", "주원", "하준", "지호", "준우", "предо", "건우", "우진", "선우",
  "나래", "다래", "소리", "미소", "사랑", "슬기", "아름", "한결", "새싹", "꽃님",
  "토토", "루루", "코코", "모모", "뽀삐", "방울", "구름", "노을", "단비", "은하",
].filter((n) => /^[가-힣]{2,3}$/.test(n));

type Hit = { name: string; perQ: number[]; total: number };
const hits: Hit[] = [];
for (const name of NAMES) {
  const perQ: number[] = [];
  let total = 0;
  for (let q = 1; q <= 10; q++) {
    const n = byQ.get(q)!.filter((s) => s.includes(name)).length;
    perQ.push(n);
    total += n;
  }
  if (total > 0) hits.push({ name, perQ, total });
}

console.log(`검사한 이름 ${NAMES.length}개 · 충돌한 이름 ${hits.length}개\n`);
if (hits.length) {
  console.log("이름 | Q1 Q2 Q3 Q4 Q5 Q6 Q7 Q8 Q9 Q10 | 합계(영구콜드 턴)");
  for (const h of hits.sort((a, b) => b.total - a.total)) {
    console.log(`${h.name.padEnd(4)} | ${h.perQ.map((n) => String(n).padStart(2)).join(" ")} | ${h.total}`);
  }
  console.log("\n— 턴수 대비 비율 (그 질문이 통째로 무음이 되는가) —");
  for (const h of hits.sort((a, b) => b.total - a.total).slice(0, 8)) {
    const parts = h.perQ.map((n, i) => (n ? `Q${i + 1} ${n}/${byQ.get(i + 1)!.length}` : null)).filter(Boolean);
    console.log(`  ${h.name}: ${parts.join(" · ")}`);
  }
} else {
  console.log("충돌 0건 — 이 표본 안에서는 이름이 턴 문장에 안 들어간다.");
}

// 역방향: 턴 문장에 실제로 등장하는 2자 한글 조각 중, 이름일 수 있는 것
const frag = new Map<string, Set<number>>();
for (let q = 1; q <= 10; q++) {
  for (const s of byQ.get(q)!) {
    const clean = s.replace(/[^가-힣]/g, " ");
    for (const w of clean.split(/\s+/)) {
      for (let i = 0; i + 2 <= w.length; i++) {
        const f = w.slice(i, i + 2);
        if (!frag.has(f)) frag.set(f, new Set());
        frag.get(f)!.add(q);
      }
    }
  }
}
console.log(`\n턴 문장에 등장하는 2자 한글 조각: ${frag.size}종 — 이 중 어느 것이든 아이 이름이면 그 질문은 무음이 된다`);
const q4only = [...frag.entries()].filter(([, qs]) => qs.has(4) && qs.size <= 2).map(([f]) => f);
console.log(`그중 Q4 를 포함하고 2개 질문 이하에만 나오는 조각 ${q4only.length}종 (앞 60): ${q4only.slice(0, 60).join(" ")}`);
