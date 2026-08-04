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
 *   node scripts/seed_tts_corpus.ts --run --limit 3  # 배포 직후 엔드투엔드 스모크(소액)
 *   node scripts/seed_tts_corpus.ts --run --labels-only  # 힌트 카드 라벨만 (버블 구간 건너뜀)
 *
 * --labels-only가 있는 이유: 버블 구간은 이미 씨딩됐어도 **재저작 때마다 미스로 되돌아온다**
 *   (문구가 바뀌면 해시가 바뀐다 — v7 챗 재저작 2026-08-04). 라벨만 승인받은 실행에서
 *   버블 미스가 딸려 들어가면 승인 안 한 크레딧을 태운다. 범위를 명시적으로 자른다.
 * 필요 env(.env): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
 *
 * ⚠️ --run은 Typecast 크레딧을 실제로 소모한다(1크레딧=1글자). 열거 리포트로 규모 확인 후 실행.
 *   문구를 수정하면 수정된 문장만 캐시 미스로 자동 재합성 — 재씨딩은 선택(첫 유저가 1회 대납).
 */
import { readFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { normalizeTextForTts } from "../supabase/functions/_shared/tts/ttsHelpers.ts";
import { synthPlanForBubble } from "../supabase/functions/_shared/tts/emotionForText.ts";
import { stripLeadingEmoji } from "../src/lib/choiceCardArt.ts";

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
// 씨딩 단위 = (prev, text, next) 튜플 — 합성정책 v2(smart)는 문맥이 소리·캐시 해시를 바꾼다.
// 이름이 본문 또는 (smart일 때) 문맥에 들어가면 렌더링이 유저별 → 씨딩 제외(첫 유저가 1회 대납).
type SeedItem = { text: string; prev?: string; next?: string; mode: "smart" | "preset" };
const nameFree = new Map<string, SeedItem>(); // 캐시 해시 동등 키(모드별) → 원문 튜플
let nameBoundCount = 0;
let nameBoundChars = 0;
/**
 * 힌트 카드 라벨 — 버블과 **다른 항목**이다. 프런트는 탭 시 문맥 없이 라벨 문자열만 보내므로
 * (ChoiceCards → onSpeakLabel(stripLeadingEmoji(display)) → useQuestionAudio) 캐시 키가 preset 해시다.
 * 여기 없으면 아이가 스피커를 누른 그 자리에서 실합성이 일어난다 = 탭→소리 지연의 하한.
 */
const nameFreeLabels = new Map<string, SeedItem>();
let labelNameBoundCount = 0;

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
        // ⚠️ 프로덕션(story-questions)과 동일하게 **버블 통짜** — 해시 일치 필수.
        // e980cbe(2026-07-15)에서 런타임 문장 분할이 폐지됨: sayBubbles가 그대로 generate-tts의
        // text가 되므로 여기서 splitBubbleSentences를 쓰면 씨딩 캐시가 전부 미스가 된다 (2026-07-16 리뷰 적발).
        const textsA = [...tA.say, tA.questionBubble];
        const textsB = [...tB.say, tB.questionBubble];
        // (continue 금지: frontier 확장은 항상 실행돼야 이후 턴 커버리지가 안 빠짐 — 리뷰 지적)
        const lengthMismatch = textsA.length !== textsB.length;
        if (lengthMismatch) {
          nameBoundCount += textsA.length; nameBoundChars += textsA.join("").length;
        }
        for (let i = 0; !lengthMismatch && i < textsA.length; i++) {
          const a = textsA[i]?.trim();
          if (!a) continue;
          const prevA = textsA[i - 1]?.trim() ?? "";
          const nextA = textsA[i + 1]?.trim() ?? "";
          // 서버(generate-tts)와 동일 정책·동일 정규화로 모드 판정 — 해시 일치 필수
          const plan = synthPlanForBubble(
            normalizeTextForTts(a), normalizeTextForTts(prevA), normalizeTextForTts(nextA),
          );
          const textMatch = a === textsB[i]?.trim();
          const ctxMatch = prevA === (textsB[i - 1]?.trim() ?? "") && nextA === (textsB[i + 1]?.trim() ?? "");
          const shareable = plan.mode === "smart" ? textMatch && ctxMatch : textMatch;
          if (shareable) {
            const dedupeKey = plan.mode === "smart"
              ? `${normalizeTextForTts(prevA)}\x1f${normalizeTextForTts(a)}\x1f${normalizeTextForTts(nextA)}`
              : normalizeTextForTts(a);
            if (!nameFree.has(dedupeKey)) {
              nameFree.set(dedupeKey, { text: a, prev: prevA || undefined, next: nextA || undefined, mode: plan.mode });
            }
          } else {
            nameBoundCount++;
            nameBoundChars += a.length;
          }
        }
        // 카드 라벨: 문맥 없이(prev/next 미전달) 프런트가 보내는 문자열 그대로 — 선두 이모지 strip 포함.
        // 이름이 든 라벨(A/B 렌더가 다름)은 유저별이라 씨딩 제외 = 첫 유저가 1회 대납(버블과 같은 정책).
        for (let i = 0; i < tA.choices.length; i++) {
          const label = stripLeadingEmoji(tA.choices[i].display).trim();
          if (!label) continue;
          if (label !== stripLeadingEmoji(tB.choices[i].display).trim()) { labelNameBoundCount++; continue; }
          const norm = normalizeTextForTts(label);
          if (!nameFreeLabels.has(norm)) {
            nameFreeLabels.set(norm, { text: label, mode: synthPlanForBubble(norm, "", "").mode });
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

const bubbleItems = [...nameFree.values()];
const labelItems = [...nameFreeLabels.values()];
const labelsOnly = process.argv.includes("--labels-only");
const items = labelsOnly ? labelItems : [...bubbleItems, ...labelItems];
const totalChars = bubbleItems.reduce((s, it) => s + it.text.length, 0);
const labelChars = labelItems.reduce((s, it) => s + it.text.length, 0);
const smartCount = bubbleItems.filter((it) => it.mode === "smart").length;
console.log(`이름 미포함(씨딩 대상): ${bubbleItems.length}건(문맥 튜플 dedupe, smart ${smartCount}·preset ${bubbleItems.length - smartCount}), ${totalChars.toLocaleString()}자`);
console.log(`  (크레딧은 본문 기준 추정 — smart의 prev/next가 크레딧에 포함되는지 미확인: 첫 --run에서 잔량 대조)`);
console.log(`힌트 카드 라벨(씨딩 대상, preset·문맥없음): ${labelItems.length}건, ${labelChars.toLocaleString()}자 — 이름 포함 ${labelNameBoundCount}건 제외`);
console.log(`이름 포함(유저별 합성, 씨딩 제외): ${nameBoundCount}건 관측(중복 포함), ~${nameBoundChars.toLocaleString()}자`);
if (labelsOnly) console.log(`--labels-only: 버블 ${bubbleItems.length}건을 건너뛰고 라벨 ${labelItems.length}건만 실행한다`);

if (!process.argv.includes("--run")) {
  console.log("\n[dry] --run 을 붙이면 실제 씨딩. 샘플 5문장:");
  for (const it of items.slice(0, 5)) console.log("  ·", it.text.slice(0, 60));
  process.exit(0);
}

// ── 씨딩 실행: 순차 + 페이싱 (IP 60/10분 post-increment → 기본 12s 간격 = 50/10분) ──
const base = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!base || !key) { console.error(".env에 VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY 필요"); process.exit(1); }
const PACE_MS = process.argv.includes("--fast") ? 1500 : 12_000;
const STORY_BUCKET_SIZE = 150; // story 한도(200) 여유
// story 버킷은 누적·무리셋 — 고정 이름(seed-corpus-N)은 과거 실행 카운트가 남아 영구 429가 된다
// (2026-07-17 실측: 7/11 중단된 씨딩의 seed-corpus-0 잔여 카운트로 첫 요청부터 429.
//  q1VoicePrefetch의 세션별 UUID 버킷과 같은 교훈 — 실행마다 고유 접두사).
const RUN_ID = crypto.randomUUID().slice(0, 8);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// --limit N: 앞 N건만 실행 — 배포 직후 엔드투엔드 스모크용 (--run --limit 3 권장, 크레딧 소액)
const limitArg = process.argv.indexOf("--limit");
const runItems = limitArg >= 0 ? items.slice(0, Math.max(0, Number(process.argv[limitArg + 1]) || 0)) : items;
if (runItems.length < items.length) console.log(`--limit: ${runItems.length}/${items.length}건만 실행`);

// 유휴 keep-alive 소켓 재사용 실패("fetch failed") 대응 — 12s 페이싱 사이 LB가 연결을 끊어
// 간헐 ECONNRESET류 발생(2026-07-17 실측: 1차 패스 실패 643건, 단발 재시도는 즉시 성공).
// 3s 대기 후 최대 2회 재시도 — 새 시도는 새 소켓을 잡아 회복된다.
async function fetchWithRetry(input: string, init: RequestInit): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await fetch(input, init);
    } catch (e) {
      lastErr = e;
      if (attempt < 2) await sleep(3000);
    }
  }
  throw lastErr;
}

let ok = 0, cached = 0, fail = 0;
for (let i = 0; i < runItems.length; i++) {
  const storyId = `seed-${RUN_ID}-${Math.floor(i / STORY_BUCKET_SIZE)}`;
  let wasCached = false;
  try {
    const res = await fetchWithRetry(`${base}/functions/v1/generate-tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        storyId, kind: "question", persona: "child",
        text: runItems[i].text, prevText: runItems[i].prev, nextText: runItems[i].next,
      }),
    });
    if (res.status === 429) {
      console.log(`[${i}] 429 — 11분 대기 후 재개`);
      await sleep(11 * 60_000);
      i--; continue;
    }
    const d = (await res.json().catch(() => null)) as { cached?: boolean } | null;
    if (res.ok) { if (d?.cached) { cached++; wasCached = true; } else ok++; }
    else { fail++; console.log(`[${i}] HTTP ${res.status}`); }
  } catch (e) {
    fail++; console.log(`[${i}] ERR ${String(e).slice(0, 80)}`);
  }
  if (i % 25 === 0) console.log(`진행 ${i + 1}/${runItems.length} (합성 ${ok} · 캐시히트 ${cached} · 실패 ${fail})`);
  // 캐시 히트는 rate limit 미집계(generate-tts가 카운터 증가 전에 반환) → 페이싱 불필요.
  // 재개 실행에서 이미 씨딩된 구간을 12s씩 기다리던 낭비 제거(2026-07-18: ~700건 = 2.3시간).
  await sleep(wasCached ? 150 : PACE_MS);
}
console.log(`\n완료: 합성 ${ok} · 캐시히트 ${cached} · 실패 ${fail} / 총 ${runItems.length}`);
