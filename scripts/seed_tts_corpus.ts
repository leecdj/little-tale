/**
 * seed_tts_corpus.ts — 질문/버블 TTS 글로벌 캐시(questionCacheKey 현행 버전) 사전 씨딩.
 *
 * 원리: Sprout companion 턴은 저작 결정론(LLM 0콜) — 전 테마×시드×상태분기의 버블/질문
 * 텍스트를 열거할 수 있다. 이름 미포함 문장(유저 간 동일 = 글로벌 캐시 공유 가능)만 골라
 * 미리 합성해두면 첫 사용자부터 캐시 히트(~1.5s)로 재생된다.
 * 이름 포함 여부 판별: 서로 다른 이름 두 벌로 렌더해 텍스트가 동일하면 이름 미포함.
 *
 * 사용:
 *   node scripts/seed_tts_corpus.ts            # 열거만 — 문장 수·글자 수(=크레딧) 리포트
 *   node scripts/seed_tts_corpus.ts --run      # 실제 씨딩 (generate-tts 순차 호출, IP 한도 페이싱)
 *   node scripts/seed_tts_corpus.ts --run --fast  # 페이싱 축소(자체 IP 한도 상향 후에만)
 * 필요 env(.env): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
 *
 * ⚠️ --run은 Typecast 크레딧을 실제로 소모한다(1크레딧=1글자). 열거 리포트로 규모 확인 후 실행.
 *   문구를 수정하면 수정된 문장만 캐시 미스로 자동 재합성 — 재씨딩은 선택(첫 유저가 1회 대납).
 */
import { readFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { normalizeTextForTts } from "../supabase/functions/_shared/tts/ttsHelpers.ts";
import { splitBubbleSentences } from "../supabase/functions/_shared/bubbleSplit.ts";

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];
const SEEDS = [0, 1, 2, 3];
const QUESTIONS = 10; // sprout (companion은 sprout 전용)
const NAMES_A = { childName: "체가", heroName: "체나" }; // 받침 없는 쌍
const NAMES_B = { childName: "첵강", heroName: "첵낭" }; // 받침 있는 쌍 (호격 조사 분기까지 커버)

// ── .env 로드 ──
const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}

// ── 열거: 상태 dedupe BFS (턴 출력은 (q, theme, seed, state, 이름)으로 결정) ──
const nameFree = new Map<string, string>(); // normalized → 원문 (dedupe)
let nameBoundCount = 0;
let nameBoundChars = 0;

for (const theme of THEMES) {
  for (const seed of SEEDS) {
    // frontier: 대표 answers 목록, (q, stateKey)로 dedupe
    let frontier: QaPair[][] = [[]];
    for (let q = 1; q <= QUESTIONS; q++) {
      const nextFrontier: QaPair[][] = [];
      const seen = new Set<string>();
      for (const answers of frontier) {
        const state = deriveGameStateV2(answers, theme, seed);
        const stateKey = JSON.stringify(state);
        if (seen.has(stateKey)) continue;
        seen.add(stateKey);

        const tA = renderAuthoredTurn({ q, theme, seed, ...NAMES_A, state });
        const tB = renderAuthoredTurn({ q, theme, seed, ...NAMES_B, state });
        // 프로덕션(story-questions)과 동일하게 문장 단위 분할 — 해시 일치 필수
        const textsA = [...tA.say, tA.questionBubble].flatMap(splitBubbleSentences);
        const textsB = [...tB.say, tB.questionBubble].flatMap(splitBubbleSentences);
        // 이름이 분할 경계를 바꾼 드문 케이스 — 이 턴 텍스트만 보수적으로 이름-포함 취급.
        // (continue 금지: frontier 확장은 항상 실행돼야 이후 턴 커버리지가 안 빠짐 — 리뷰 지적)
        const lengthMismatch = textsA.length !== textsB.length;
        if (lengthMismatch) {
          nameBoundCount += textsA.length; nameBoundChars += textsA.join("").length;
        }
        for (let i = 0; !lengthMismatch && i < textsA.length; i++) {
          const a = textsA[i]?.trim();
          if (!a) continue;
          if (a === textsB[i]?.trim()) {
            nameFree.set(normalizeTextForTts(a), a);
          } else {
            nameBoundCount++;
            nameBoundChars += a.length;
          }
        }
        for (const c of tA.choices) {
          nextFrontier.push([...answers, { question: tA.questionBubble, answer: c.value, optionId: c.id }]);
        }
      }
      frontier = nextFrontier;
      if (frontier.length > 2048) throw new Error(`frontier 폭주: ${frontier.length} (state dedupe 가정 재검토 필요)`);
    }
  }
}

const texts = [...nameFree.values()];
const totalChars = texts.reduce((s, t) => s + t.length, 0);
console.log(`이름 미포함(씨딩 대상): ${texts.length}문장, ${totalChars.toLocaleString()}자(≈크레딧)`);
console.log(`이름 포함(유저별 합성, 씨딩 제외): ${nameBoundCount}건 관측(중복 포함), ~${nameBoundChars.toLocaleString()}자`);

if (!process.argv.includes("--run")) {
  console.log("\n[dry] --run 을 붙이면 실제 씨딩. 샘플 5문장:");
  for (const t of texts.slice(0, 5)) console.log("  ·", t.slice(0, 60));
  process.exit(0);
}

// ── 씨딩 실행: 순차 + 페이싱 (IP 60/10분 post-increment → 기본 12s 간격 = 50/10분) ──
const base = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!base || !key) { console.error(".env에 VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY 필요"); process.exit(1); }
const PACE_MS = process.argv.includes("--fast") ? 1500 : 12_000;
const STORY_BUCKET_SIZE = 150; // story 한도(200) 여유
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let ok = 0, cached = 0, fail = 0;
for (let i = 0; i < texts.length; i++) {
  const storyId = `seed-corpus-${Math.floor(i / STORY_BUCKET_SIZE)}`;
  try {
    const res = await fetch(`${base}/functions/v1/generate-tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ storyId, kind: "question", persona: "child", text: texts[i] }),
    });
    if (res.status === 429) {
      console.log(`[${i}] 429 — 11분 대기 후 재개`);
      await sleep(11 * 60_000);
      i--; continue;
    }
    const d = (await res.json().catch(() => null)) as { cached?: boolean } | null;
    if (res.ok) { d?.cached ? cached++ : ok++; }
    else { fail++; console.log(`[${i}] HTTP ${res.status}`); }
  } catch (e) {
    fail++; console.log(`[${i}] ERR ${String(e).slice(0, 80)}`);
  }
  if (i % 25 === 0) console.log(`진행 ${i + 1}/${texts.length} (합성 ${ok} · 캐시히트 ${cached} · 실패 ${fail})`);
  // 캐시 히트는 rate limit 미집계 → 페이싱 불필요하지만 판별 전이므로 보수적으로 일괄 대기
  await sleep(PACE_MS);
}
console.log(`\n완료: 합성 ${ok} · 캐시히트 ${cached} · 실패 ${fail} / 총 ${texts.length}`);
