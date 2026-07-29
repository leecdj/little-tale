/**
 * audit_question_sounds.ts — Q1 진입·Q1 선택 직후(Q2)·Q2 선택 직후(Q3)에 실제로 나오는
 * 소리를 전부 로컬 mp3로 모은다.
 *
 * 배포된 story-questions + generate-tts를 그대로 호출 — COMPANION_LLM 등 운영 플래그
 * 값을 몰라도(supabase link 불필요) 실제 서비스와 동일한 응답을 그대로 재현한다.
 * 폴더당 파일이 "그 턴에 순서대로 재생되는 버블"이라 afplay로 이어 들으면 실제 체감과 같다.
 *
 * 사용: node scripts/audit_question_sounds.ts
 * 필요: .env의 VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (프론트와 동일 키)
 * 서비스 코드 무접촉 — 조회 + TTS 합성만, 결과는 로컬 littletale-evals/에만 남음.
 */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";

/** story-questions·generate-tts 양쪽에 **같은 값**이 가야 한다 — 다르면 서버가 캐시
 * 네임스페이스를 잘못 골라 이름 든 문장이 전역 q9/에 쌓인다(보안 8단계 P0-4). */
const CHILD_NAME_FOR_AUDIT = "지호";

const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(".env에 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY 없음");
  process.exit(1);
}

const headers = { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` };
const OUT_ROOT = "littletale-evals/question-sound-audit";
mkdirSync(OUT_ROOT, { recursive: true });

type Hint = { display: string; value: string; id?: string };
type Turn = { question: string; sayBubbles?: string[]; hints?: Hint[] };
type Answer = { question: string; answer: string; optionId?: string };

async function askQuestion(previousAnswers: Answer[], currentQuestionNumber: number): Promise<Turn> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/story-questions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      previousAnswers,
      currentQuestionNumber,
      totalQuestions: 10,
      character: { name: "토토", type: "animal" },
      storyTheme: "adventure",
      storyLevel: "sprout",
      childName: CHILD_NAME_FOR_AUDIT,
      variationSeed: 0,
    }),
  });
  if (!res.ok) throw new Error(`story-questions ${res.status}: ${await res.text()}`);
  return res.json();
}

async function urlToBytes(url: string): Promise<Uint8Array> {
  if (url.startsWith("data:")) {
    const b64 = url.split(",")[1] ?? "";
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const res = await fetch(url);
  return new Uint8Array(await res.arrayBuffer());
}

async function synthBubble(text: string, storyId: string): Promise<Uint8Array | null> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/generate-tts`, {
    method: "POST",
    headers,
    body: JSON.stringify({ storyId, childName: CHILD_NAME_FOR_AUDIT, // [보안 8단계 P0-4] 없으면 이름 든 문장이 전역 q9/에 다시 쌓인다
        kind: "question", persona: "child", text }),
  });
  if (!res.ok) {
    console.log(`    ✗ TTS ${res.status}: ${(await res.text()).slice(0, 150)}`);
    return null;
  }
  const data = await res.json();
  if (typeof data?.audioUrl !== "string") return null;
  return urlToBytes(data.audioUrl);
}

async function saveTurn(label: string, note: string, turn: Turn) {
  const dir = `${OUT_ROOT}/${label}`;
  mkdirSync(dir, { recursive: true });
  const bubbles = turn.sayBubbles && turn.sayBubbles.length > 0 ? turn.sayBubbles : [turn.question];
  console.log(`\n[${label}] ${note} — 버블 ${bubbles.length}개:`);
  const manifest: string[] = [`# ${note}`];
  for (let i = 0; i < bubbles.length; i++) {
    const text = bubbles[i];
    const fname = `${String(i + 1).padStart(2, "0")}.mp3`;
    console.log(`  [${i + 1}] "${text}"`);
    manifest.push(`${fname}\t${text}`);
    const bytes = await synthBubble(text, `audit-${label}-${i}`);
    if (bytes) {
      writeFileSync(`${dir}/${fname}`, bytes);
      console.log(`    ✓ 저장 ${dir}/${fname}`);
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  writeFileSync(`${dir}/manifest.txt`, manifest.join("\n"));
}

(async () => {
  console.log("Q1 요청 중...");
  const q1 = await askQuestion([], 1);
  await saveTurn("q1-arrival", "Q1 화면 진입 시 들리는 소리(인사말+질문)", q1);

  const firstHint = q1.hints?.[0];
  if (!firstHint) {
    console.log("\nQ1 응답에 hints 없음 — companion 폴백 상태(SR-1)라 여기서 중단.");
    return;
  }

  console.log(`\nQ1에서 "${firstHint.display}" 선택 → Q2 요청 중...`);
  const q1Answer: Answer = { question: q1.question, answer: firstHint.value, optionId: firstHint.id };
  const q2 = await askQuestion([q1Answer], 2);
  await saveTurn("q2-after-q1-select", "Q1 선택 직후 들리는 소리(반응+Q2 질문)", q2);

  const secondHint = q2.hints?.[0];
  if (secondHint) {
    console.log(`\nQ2에서 "${secondHint.display}" 선택 → Q3 요청 중...`);
    const q2Answer: Answer = { question: q2.question, answer: secondHint.value, optionId: secondHint.id };
    const q3 = await askQuestion([q1Answer, q2Answer], 3);
    await saveTurn("q3-after-q2-select", "Q2 선택 직후 들리는 소리(반응+Q3 질문)", q3);
  }

  console.log(`\n완료 — 폴더: ${OUT_ROOT}/`);
  console.log(`macOS에서 한 턴 이어 듣기 (예: q2-after-q1-select):`);
  console.log(`  for f in ${OUT_ROOT}/q2-after-q1-select/*.mp3; do afplay "$f"; sleep 0.3; done`);
})();
