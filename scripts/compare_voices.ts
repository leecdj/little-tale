/**
 * compare_voices.ts — 후보 목소리 N개를 실제 서비스 문장으로 합성해 나란히 듣기 비교.
 *
 * 저작 코퍼스에서 대표 문장(질문형·평서형·sad·whisper 신호)을 자동 추출해
 * 각 actorId로 전부 합성 → littletale-evals/voice-compare/{actorId}/01-*.mp3 저장.
 * 폴더별로 같은 순번 파일이 같은 문장이라 바로 비교 청취 가능.
 *
 * 사용:
 *   node scripts/compare_voices.ts tc_aaa tc_bbb tc_ccc tc_ddd tc_eee
 *   node scripts/compare_voices.ts tc_aaa tc_bbb --tempo 0.9 --emotion happy
 *
 * 필요: .env의 TYPECAST_API_KEY (기존 typecastAdapter와 동일 키).
 * 서비스 코드 무접촉 — 합성 결과만 로컬에 남음, 캐시(q6 등)와 무관한 별도 스토리지.
 */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { splitBubbleSentences } from "../supabase/functions/_shared/bubbleSplit.ts";
import { normalizeTextForTts } from "../supabase/functions/_shared/tts/ttsHelpers.ts";

// ── .env 로드 ──
const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}
const API_KEY = process.env.TYPECAST_API_KEY || env.TYPECAST_API_KEY;
if (!API_KEY) {
  console.error("TYPECAST_API_KEY 없음 (.env 또는 셸 env)");
  process.exit(1);
}

const args = process.argv.slice(2);
const actorIds = args.filter((a) => a.startsWith("tc_"));
const tempoArg = args.indexOf("--tempo");
const emotionArg = args.indexOf("--emotion");
const tempo = tempoArg >= 0 ? Number(args[tempoArg + 1]) : 0.9;
const fixedEmotion = emotionArg >= 0 ? args[emotionArg + 1] : null; // 지정 시 전 문장 동일 감정(순수 톤 비교용)

if (actorIds.length === 0) {
  console.error("사용: node scripts/compare_voices.ts tc_아이디1 tc_아이디2 ... (최대 권장 5개)");
  process.exit(1);
}

// ── 대표 문장 자동 추출: 질문형 2 · 평서형 2 · sad 1 · whisper 1 (최대 6개) ──
function pickSamples(): { label: string; text: string }[] {
  const answers: QaPair[] = [];
  const theme = "adventure";
  const seed = 0;
  const bubbles: string[] = [];
  for (let q = 1; q <= 6; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "지호", heroName: "토토", state });
    bubbles.push(...[...t.say, t.questionBubble].flatMap(splitBubbleSentences));
    const c = t.choices[0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  const isQuestion = (s: string) => /[?？]\s*["”’』」]?$/.test(s.trim());
  const isSad = (s: string) => /훌쩍|울음|눈물|낑낑|흑흑|시무룩/.test(s);
  const isWhisper = (s: string) => /살금살금|속닥|쉿|조용히|몰래/.test(s);

  const questions = bubbles.filter(isQuestion);
  const sads = bubbles.filter(isSad);
  const whispers = bubbles.filter(isWhisper);
  const plains = bubbles.filter((s) => !isQuestion(s) && !isSad(s) && !isWhisper(s));

  const picked: { label: string; text: string }[] = [];
  questions.slice(0, 2).forEach((t, i) => picked.push({ label: `question-${i + 1}`, text: t }));
  plains.slice(0, 2).forEach((t, i) => picked.push({ label: `plain-${i + 1}`, text: t }));
  if (sads[0]) picked.push({ label: "sad-1", text: sads[0] });
  if (whispers[0]) picked.push({ label: "whisper-1", text: whispers[0] });
  return picked;
}

const samples = pickSamples();
console.log(`샘플 ${samples.length}개 추출, 배우 ${actorIds.length}명 × ${samples.length}문장 = ${actorIds.length * samples.length}회 합성`);
samples.forEach((s, i) => console.log(`  [${i + 1}] (${s.label}) ${s.text}`));

const OUT_ROOT = "littletale-evals/voice-compare";
mkdirSync(OUT_ROOT, { recursive: true });

const EMOTION_OF = (text: string): string => {
  if (fixedEmotion) return fixedEmotion;
  if (/훌쩍|울음|눈물|낑낑|흑흑|시무룩/.test(text)) return "sad";
  if (/살금살금|속닥|쉿|조용히|몰래/.test(text)) return "whisper";
  if (/[?？]\s*["”’』」]?$/.test(text.trim())) return "toneup";
  return "happy";
};

async function synth(actorId: string, text: string, tempoV: number): Promise<Uint8Array> {
  const emotion = EMOTION_OF(text);
  const res = await fetch("https://api.typecast.ai/v1/text-to-speech", {
    method: "POST",
    headers: { "X-API-KEY": API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({
      voice_id: actorId,
      text: normalizeTextForTts(text),
      model: "ssfm-v30",
      language: "kor",
      output: { audio_format: "mp3", audio_tempo: tempoV, audio_pitch: 0, volume: 100 },
      prompt: { emotion_preset: emotion },
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Typecast ${res.status}: ${detail.slice(0, 200)}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

for (const actorId of actorIds) {
  const dir = `${OUT_ROOT}/${actorId}`;
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < samples.length; i++) {
    const { label, text } = samples[i];
    const fname = `${String(i + 1).padStart(2, "0")}-${label}.mp3`;
    try {
      const bytes = await synth(actorId, text, tempo);
      writeFileSync(`${dir}/${fname}`, bytes);
      console.log(`  ✓ ${actorId}/${fname}`);
    } catch (e) {
      console.log(`  ✗ ${actorId}/${fname}: ${String(e).slice(0, 150)}`);
    }
    await new Promise((r) => setTimeout(r, 800)); // 가벼운 페이싱
  }
}

console.log(`\n완료 — 폴더: ${OUT_ROOT}/<actorId>/`);
console.log(`macOS에서 한 배우 전체 듣기: for f in ${OUT_ROOT}/<actorId>/*.mp3; do afplay "$f"; done`);
