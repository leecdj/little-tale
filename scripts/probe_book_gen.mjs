#!/usr/bin/env node
/**
 * book-gen 프로브 — 별이/가족 실제 Q&A로 20페이지 재생성 + 지표.
 * chat-summary-titles → generate-story-pages 호출(프로덕션). 서버 STORY_GEN_V2로 OFF/ON.
 *
 * ⚠️ [ADR-0019 텍스트 페이월, 2026-07-30] generate-story-pages의 유료 범위(range 없음 = 전체
 * 20장 포함)는 이제 JWT + 소유권 + payment_status='paid'를 요구한다 — 이 스크립트의 무인증
 * 호출은 **401로 깨진다**(의도된 fail-closed). full-book judge는 파킹 중(전환 우선 결정)이라
 * 수용. 재가동하려면 결제된 테스트 스토리의 세션 JWT + storyId를 실어야 한다(BACKLOG 후속).
 *
 * 실행: node scripts/probe_book_gen.mjs   (기본=프로덕션)
 *   flag OFF(현재) = baseline, 배포+STORY_GEN_V2=on 후 재실행 = v2 비교.
 * 지표: pages수·endingRun(최대 연속 동일 종결어미)·offTheme(가족인데 판타지어)·
 *   childUse(아이 답 요소 등장/전체)·causal(인과 신호어 페이지수)·climaxHint(절정 근처 긴장어).
 */
const BASE = process.env.BASE_URL || "https://your-project-ref.supabase.co/functions/v1";

// 사용자 제공 별이/가족 실측 Q&A (아이 답 = 힌트 클릭)
const CHARACTER = { name: "별이", type: "여자아이", description: "다정한 아이", personality: "따뜻하고 용감함", dream: "가족과 행복하게 지내기", signatureItem: "리본", theme: "family" };
const ALL_ANSWERS = [
  { question: "어디선가 달콤한 냄새가 났어. 그 냄새는 어디서 나는 걸까?", answer: "과일 가게야" },
  { question: "그 가게 안에는 무슨 비밀이 숨어 있을까?", answer: "노래하는 포도야" },
  { question: "그 멜로디를 들으면서 무슨 생각을 했을까?", answer: "엄마 생각나" },
  { question: "포도 옆에서 반짝인 게 뭐였을까?", answer: "작은 요정이야" },
  { question: "요정이 준비한 선물은 무엇일까?", answer: "마법의 꽃이야" },
  { question: "눈을 떴을 때 어떤 일이 벌어졌을까?", answer: "가까이 가봐" },
  { question: "요정이 무슨 비밀 이야기를 했을까?", answer: "가족의 모험이야" },
  { question: "별이는 이제 어떤 일을 할까?", answer: "용기를 내봐" },
  { question: "빛 속에서 무엇을 하게 될까?", answer: "노래해봐" },
  { question: "마지막으로 가족과 무엇을 하며 마무리했을까?", answer: "따뜻하게 안아줘" },
];

async function post(fn, body) {
  const r = await fetch(`${BASE}/${fn}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${fn} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return j.data ?? j;
}

const CHILD_ELEMS = ["과일", "포도", "엄마", "요정", "마법", "꽃", "가족", "노래", "안아"];
// 아이가 고른 요정/마법은 드리프트 아님 → FANTASY에서 제외(인어/마녀/유니콘만 진짜 드리프트).
const FANTASY = /(인어|주문|마녀|유니콘|드래곤)/;
// 자연스러운 인과 포함(는 바람에/~아서/~어서/~니까/~자). '그래서' 단독 아님.
const CAUSAL = /(그래서|때문|그러자|덕분|하니까|는 바람에|[가-힣]아서|[가-힣]어서|[가-힣]니까)/;
const GEURAESEO = /그래서/;
const endingOf = (s) => (s.trim().match(/([가-힣]{1,3})[.!?"']*\s*$/) || [,""])[1];

function metrics(pages) {
  const texts = pages.map((p) => p.storyText || "");
  // endingRun: 문장 종결어미 최대 연속 반복
  const sentences = texts.join(" ").split(/(?<=[.!?])\s+/).map(endingOf).filter(Boolean);
  let run = 1, maxRun = 1;
  for (let i = 1; i < sentences.length; i++) { if (sentences[i] === sentences[i - 1]) { run++; maxRun = Math.max(maxRun, run); } else run = 1; }
  const all = texts.join(" ");
  const offTheme = (all.match(FANTASY) || []).length;
  const childUse = CHILD_ELEMS.filter((e) => all.includes(e)).length;
  const causal = texts.filter((t) => CAUSAL.test(t)).length;
  const geuraeseo = texts.filter((t) => GEURAESEO.test(t)).length; // '그래서' 도배 감지
  return { pages: pages.length, endingRunMax: maxRun, offTheme, childUse: `${childUse}/${CHILD_ELEMS.length}`, causalPages: causal, geuraeseoPages: geuraeseo };
}

(async () => {
  console.log(`# book-gen 프로브 | ${BASE} | ${new Date().toISOString()}`);
  const summary = await post("chat-summary-titles", { theme: "family", bookLanguage: "ko", character: CHARACTER, allAnswers: ALL_ANSWERS, storyLevel: "sprout" });
  const finalTitle = (summary.titleSuggestions?.[0]) || summary.title || "별이의 이야기";
  console.log(`제목: ${finalTitle}`);
  const gen = await post("generate-story-pages", {
    theme: "family", bookLanguage: "ko", character: CHARACTER, finalTitle, allAnswers: ALL_ANSWERS, storyLevel: "sprout",
    outline20: summary.outline20, factPack: summary.factPack, storyBible: summary.storyBible,
  });
  const pages = gen.pages ?? [];
  for (const p of pages) console.log(`${p.pageNumber}. ${p.storyText}`);
  console.log("\n지표:", JSON.stringify(metrics(pages)));
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
