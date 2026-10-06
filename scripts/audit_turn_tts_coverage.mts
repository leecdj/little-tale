/**
 * audit_turn_tts_coverage.mts — 챗 턴 낭독이 **질문별로 몇 %나 소리가 나는가**를 센다.
 *
 *   npx tsx scripts/audit_turn_tts_coverage.mts            # 한국어
 *   npx tsx scripts/audit_turn_tts_coverage.mts --lang en   # 영어
 *   npx tsx scripts/audit_turn_tts_coverage.mts --name 하늘 # 그 이름으로 세어 본다
 *
 * ## 왜 이 스크립트가 필요한가 (2026-10-07)
 *
 * 챗 낭독은 **8초 안에 오디오가 오지 않으면 그 턴을 통째로 글로 완주한다**
 * (`useBubbleSequencer` 의 `turnAudioWaitCapMs` → `runTextOnly`, 늦은 합류 없음).
 * 그리고 콜드 합성은 길이에 따라 **8.5~29.5초**다(라이브 실측 2026-10-07):
 *
 *     36자 → 8,565ms · 75자 → 9,703ms · 159자 → 29,521ms
 *
 * 즉 **씨딩이 안 된 턴 = 확정 무음**이다. 캐시 히트는 중앙 482ms 라 들린다.
 * 그래서 「소리가 나는가」는 느낌이 아니라 **버킷에 물건이 있는가**로 셀 수 있고, 이 스크립트가
 * 그것을 센다. 「Q4에서 갑자기 음성이 안 된다」(편집장)를 이 자로 재서 원인을 갈랐다:
 * 한국어는 790/790 꽉 차 있었고(구멍 0), 영어는 **46턴이 비어 있었다**(Q2가 67%).
 *
 * ⚠️ 이 스크립트는 **판정하지 않는다** — 숫자를 보여 줘서 「봤는가」를 강제한다.
 *    빈 칸이 있으면 `scripts/seed_turn_tts.ts --lang <ko|en> --run` 이 메운다(Gemini 지갑 소비).
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { hashTextForCache, nameHeadCount, turnCacheKeyBase } from "../supabase/functions/_shared/tts/ttsHelpers.ts";
import { turnScript } from "../supabase/functions/_shared/tts/geminiTurnTts.ts";
import { readFileSync, existsSync } from "node:fs";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const LANG = (arg("--lang") ?? "ko").toLowerCase();
/**
 * 아이 이름 — 기본은 씨더가 쓰는 **충돌 없는** 더미다.
 * 실제 아이 이름을 주면 「그 아이에게 몇 턴이 무음인가」가 나온다(이름 충돌 점검).
 */
const CHILD = arg("--name");

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];
const QUESTIONS = 10;
const A = LANG === "ko"
  ? { childName: "체가", heroName: "체나" }
  : { childName: "Chega", heroName: "Chena" };
const B = LANG === "ko"
  ? { childName: "첵강", heroName: "첵낭" }
  : { childName: "Chekgang", heroName: "Cheknang" };

/** 공개 버킷 — 키가 텍스트 해시라 **읽기는 인증이 필요 없다**(설계상 공개). */
const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}
const BASE = `${env.VITE_SUPABASE_URL ?? ""}/storage/v1/object/public/story-tts`;
if (!env.VITE_SUPABASE_URL) throw new Error(".env 의 VITE_SUPABASE_URL 이 필요하다");

type Row = { q: number; script: string; nameBound: boolean };
const rows: Row[] = [];
const seenScript = new Set<string>();

for (const theme of THEMES) {
  for (const seed of [0, 1, 2, 3]) {
    let frontier: QaPair[][] = [[]];
    for (let q = 1; q <= QUESTIONS; q++) {
      const next: QaPair[][] = [];
      const seen = new Set<string>();
      for (const answers of frontier) {
        const state = deriveGameStateV2(answers, theme, seed);
        const sk = JSON.stringify(state);
        if (seen.has(sk)) continue;
        seen.add(sk);
        const tA = renderAuthoredTurn({ q, theme, seed, ...A, state, language: LANG });
        const tB = renderAuthoredTurn({ q, theme, seed, ...B, state, language: LANG });
        const bA = [...tA.say, tA.questionBubble].map((x) => x.trim()).filter(Boolean);
        const bB = [...tB.say, tB.questionBubble].map((x) => x.trim()).filter(Boolean);
        const sA = turnScript(bA);
        if (sA !== turnScript(bB)) {
          // 이름 종속 턴 — 씨더와 **같은 경계**로 꼬리만 센다(갈리면 조회가 빗나간다).
          const cut = nameHeadCount(bA, A.childName);
          const tail = cut ? bA.slice(cut) : [];
          const ts = tail.length ? turnScript(tail) : "";
          if (ts && ts === turnScript(bB.slice(cut))) {
            if (!seenScript.has(ts)) { seenScript.add(ts); rows.push({ q, script: ts, nameBound: false }); }
          } else {
            rows.push({ q, script: sA, nameBound: true });
          }
        } else if (!seenScript.has(sA)) {
          seenScript.add(sA);
          rows.push({ q, script: sA, nameBound: false });
        }
        for (const c of tA.choices) {
          next.push([...answers, { question: tA.questionBubble, answer: c.value, optionId: c.id }]);
        }
      }
      frontier = next;
      if (frontier.length > 2048) throw new Error(`frontier 폭주: ${frontier.length} (state dedupe 가정 재검토)`);
    }
  }
}

const head = async (url: string) => {
  try { return (await fetch(url, { method: "HEAD" })).ok; } catch { return false; }
};

type Stat = { total: number; nameBound: number; present: number; collide: number; missing: string[] };
const byQ = new Map<number, Stat>();
for (let q = 1; q <= QUESTIONS; q++) byQ.set(q, { total: 0, nameBound: 0, present: 0, collide: 0, missing: [] });

let i = 0;
await Promise.all(Array.from({ length: 24 }, async () => {
  while (i < rows.length) {
    const r = rows[i++];
    const st = byQ.get(r.q)!;
    st.total++;
    if (r.nameBound) { st.nameBound++; continue; }
    /**
     * 🔴 이름 충돌 — 이 이름을 쓰는 아이에게 이 턴이 **스토리 스코프로 떨어지는가**.
     * 2026-10-07 서버 수정으로 조회가 전역을 먼저 보게 됐으므로 이제는 들린다.
     * 그래도 센다: 숫자가 0이 아니면 **그 수정이 유일한 방어선**이라는 뜻이다.
     */
    if (CHILD && CHILD.trim().length >= 2 && r.script.includes(CHILD.trim())) st.collide++;
    const kb = turnCacheKeyBase(await hashTextForCache(r.script));
    if ((await head(`${BASE}/${kb}.mp3`)) || (await head(`${BASE}/${kb}.wav`))) st.present++;
    else if (st.missing.length < 3) st.missing.push(r.script.replace(/\n/g, " ⏎ ").slice(0, 72));
  }
}));

console.log(`\n턴 낭독 커버리지 [${LANG}]${CHILD ? ` · 아이 이름 "${CHILD}"` : ""}`);
console.log("질문 | 턴수 | 이름종속 | 버킷에있음 | 빈칸(=확정 무음)" + (CHILD ? " | 이름충돌" : ""));
let totMissing = 0;
for (let q = 1; q <= QUESTIONS; q++) {
  const s = byQ.get(q)!;
  const cold = s.total - s.nameBound - s.present;
  totMissing += cold;
  console.log(
    `Q${String(q).padEnd(3)}| ${String(s.total).padStart(4)} | ${String(s.nameBound).padStart(6)} | ` +
    `${String(s.present).padStart(9)} | ${String(cold).padStart(5)}` +
    (cold > 0 ? ` ← ${Math.round((cold / s.total) * 100)}%` : "     ") +
    (CHILD ? ` | ${String(s.collide).padStart(6)}` : ""),
  );
}
console.log(`\n빈칸 합계 ${totMissing}턴${totMissing ? " — scripts/seed_turn_tts.ts 로 메운다(Gemini 지갑 소비)" : " — 구멍 없음"}`);
if (totMissing) {
  console.log("\n빠진 샘플:");
  for (let q = 1; q <= QUESTIONS; q++) for (const m of byQ.get(q)!.missing) console.log(`  Q${q}: ${m}`);
}
