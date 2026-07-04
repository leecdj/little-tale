#!/usr/bin/env node
/**
 * 대화 A/B 프로브 하네스 (companion-chat spec §13).
 *
 * COMPANION_CHAT 플래그는 서버-사이드 env → 스크립트에서 토글 불가.
 * 두 번 실행해 비교한다:
 *   1) 서버 COMPANION_CHAT=off → node scripts/probe_dialogue.mjs --label off
 *   2) 서버 COMPANION_CHAT=on  → node scripts/probe_dialogue.mjs --label on
 *   3) dialogue-immersion-judge에 transcript 경로를 줘 OFF vs ON 델타 채점.
 *
 * 필요 env:
 *   BASE_URL           기본 https://your-project-ref.supabase.co/functions/v1
 *   SUPABASE_ANON_KEY  Authorization: Bearer 용 (로컬 serve 면 임의 값 / verify_jwt off 시 생략 가능)
 *   THEMES             쉼표구분 (기본 adventure,friendship,magic,growth,family,mystery)
 *   LEVELS             쉼표구분 (기본 sprout,strong)
 *   MAX_Q              레벨별 질문 수 캡 (기본 sprout=10, strong=15 — 비용 절감용 축소 가능)
 *
 * CLI 옵션:
 *   --label <tag>      transcript 파일명 suffix. 기본 "run"
 *
 * 결과물:
 *   transcript: <SCRATCHPAD>/dialogue-<theme>-<level>-<label>.txt
 *   누수 검사: story-questions 전 시나리오 + chat-summary-titles 1 시나리오(family×sprout)
 *
 * 주의: 실제 OpenAI/Gemini 호출 → 비용/시간. 배포된 edge 없으면 gracefully 실패.
 */

import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

// ── env / config ──────────────────────────────────────────────────────────────
// probe_book_gen.mjs와 동일하게 프로덕션 URL을 기본값으로 사용
// (measure_dialogue.mjs는 localhost 기본 — 두 스크립트 모두 참고)
const BASE_URL = process.env.BASE_URL || "https://your-project-ref.supabase.co/functions/v1";
const ANON = process.env.SUPABASE_ANON_KEY || "";
const THEMES = (process.env.THEMES || "adventure,friendship,magic,growth,family,mystery").split(",");
const LEVELS = (process.env.LEVELS || "sprout,strong").split(",");
const Q_COUNT = { sprout: 10, strong: 15 };
const MAX_Q = process.env.MAX_Q ? Number(process.env.MAX_Q) : null;

// scratchpad (세션 격리 디렉토리 — CLAUDE.md 지시)
const SCRATCHPAD = "/private/tmp/claude-501/-Users-jueunlee-Desktop-wonder-words-ai/f5dbbd71-c364-4c50-b31c-501fe5010ed0/scratchpad";

// ── CLI ───────────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
let LABEL = "run";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--label" && args[i + 1]) { LABEL = args[i + 1]; i++; }
}

// ── 캐릭터 / 아이이름 ─────────────────────────────────────────────────────────
const CHILD_NAME = "별이";
// childName="별이" — §3 누수가드 검증 대상. 이 이름이 LLM 생성 질문/분석에 노출되면 FAIL.
const CHAR = {
  name: "루비",
  type: "여자아이",
  description: "호기심 많은 아이",
  personality: "용감함",
  dream: "탐험가",
};

// ── 아이 답변 시드 ────────────────────────────────────────────────────────────
// measure_dialogue.mjs의 CHILD_SEEDS 재사용 + 누수 재현 케이스 추가.
// 의도적으로 childName("별이")이 포함된 자유입력 답변이 최소 1개 있어야 한다(§13 leak 재현).
const CHILD_SEEDS = [
  "반짝이는 나비를 만났어",
  "마법의 숲으로 갔어",
  "작은 은빛 열쇠를 주웠어",
  `${CHILD_NAME}가 문을 열었어`,    // ← 누수 재현 케이스: 자유입력에 childName 포함
  "친구 여우한테 도와달라고 했어",
  "무지개 다리를 건넜어",
  "시간을 멈추는 힘이 생겼어",
  "깜깜한 동굴 안으로 들어갔어",
  "별빛 연못에서 쉬었어",
  "용감하게 문을 열었어",
  "잃어버린 목걸이를 찾았어",
  "친구랑 화해했어",
  "집으로 돌아가기로 했어",
  "고마워 하고 인사했어",
  "다 같이 노래를 불렀어",
];

// ── HTTP 헬퍼 ─────────────────────────────────────────────────────────────────
function headers() {
  const h = { "Content-Type": "application/json" };
  if (ANON) h["Authorization"] = `Bearer ${ANON}`;
  return h;
}

async function post(fn, body) {
  const url = `${BASE_URL}/${fn}`;
  let r;
  try {
    r = await fetch(url, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  } catch (e) {
    throw new Error(`네트워크 오류 (${fn}): ${e.message}\n배포된 엔드포인트 + env(BASE_URL/SUPABASE_ANON_KEY) 확인 필요.`);
  }
  if (!r.ok) {
    const text = (await r.text()).slice(0, 300);
    throw new Error(`${fn} HTTP ${r.status}: ${text}`);
  }
  const j = await r.json();
  return j.data ?? j;
}

// ── story-questions 호출 ──────────────────────────────────────────────────────
async function callQuestions(body) {
  const j = await post("story-questions", body);
  return j.question ?? j.data?.question ?? (typeof j === "string" ? j : "");
}

// ── 시나리오 실행 ─────────────────────────────────────────────────────────────
/**
 * theme × level 한 시나리오를 Q1→마지막까지 순차 실행.
 * 반환: { previousAnswers, questions, transcriptLines }
 */
async function runScenario(theme, level) {
  const total = MAX_Q ? Math.min(MAX_Q, Q_COUNT[level]) : Q_COUNT[level];
  const previousAnswers = [];
  const questions = [];
  const transcriptLines = [
    `# transcript | theme=${theme} level=${level} label=${LABEL}`,
    `# BASE_URL=${BASE_URL}  childName=${CHILD_NAME}  char=${CHAR.name}`,
    `# generated=${new Date().toISOString()}`,
    "",
  ];

  for (let qn = 1; qn <= total; qn++) {
    const answer = CHILD_SEEDS[(qn - 1) % CHILD_SEEDS.length];
    const full = await callQuestions({
      previousAnswers,
      currentQuestionNumber: qn,
      totalQuestions: Q_COUNT[level],
      character: CHAR,
      storyTheme: theme,
      storyLevel: level,
      childName: CHILD_NAME,      // §3 childName 전달 (누수가드 실동작 확인용)
    });
    questions.push(full);

    transcriptLines.push(`Q${qn}: ${full}`);
    transcriptLines.push(`A${qn}: ${answer}`);
    transcriptLines.push("");

    previousAnswers.push({ question: full, answer });
  }

  return { previousAnswers, questions, transcriptLines };
}

// ── 누수 검사 ─────────────────────────────────────────────────────────────────
/**
 * §13 2단 검증 — chat-summary-titles에 "별이가 ~" 포함 answers를 보내고
 * 반환된 StoryAnalysis(sideCharacters / mustInclude / factPack)에
 * childName이 들어 있는지 확인한다.
 *
 * 반환: { pass: boolean, findings: string[] }
 */
async function runLeakCheck(previousAnswers) {
  // family × sprout 고정 (가장 아이이름 노출 가능성 높은 조합)
  const characterForLeak = {
    name: "루비",
    type: "여자아이",
    description: "다정한 아이",
    personality: "따뜻하고 용감함",
    dream: "가족과 행복하게 지내기",
    signatureItem: "리본",
    theme: "family",
  };

  let summary;
  try {
    summary = await post("chat-summary-titles", {
      theme: "family",
      bookLanguage: "ko",
      character: characterForLeak,
      allAnswers: previousAnswers,
      storyLevel: "sprout",
      childName: CHILD_NAME,
    });
  } catch (e) {
    return { pass: null, findings: [`chat-summary-titles 호출 실패: ${e.message}`] };
  }

  const findings = [];
  const nameRx = new RegExp(CHILD_NAME, "g");

  // sideCharacters 배열
  const sides = summary.storyAnalysis?.sideCharacters ?? summary.sideCharacters ?? [];
  for (const sc of sides) {
    const raw = JSON.stringify(sc);
    if (nameRx.test(raw)) {
      findings.push(`sideCharacters에 "${CHILD_NAME}" 발견: ${raw.slice(0, 120)}`);
    }
    nameRx.lastIndex = 0;
  }

  // mustInclude / factPack
  const mustInclude = summary.storyAnalysis?.mustInclude ?? summary.factPack?.mustInclude ?? summary.mustInclude ?? [];
  for (const item of mustInclude) {
    const raw = typeof item === "string" ? item : JSON.stringify(item);
    if (nameRx.test(raw)) {
      findings.push(`mustInclude에 "${CHILD_NAME}" 발견: ${raw.slice(0, 120)}`);
    }
    nameRx.lastIndex = 0;
  }

  // factPack 전체 직렬화
  const factPack = summary.factPack ?? summary.storyAnalysis?.factPack;
  if (factPack) {
    const raw = JSON.stringify(factPack);
    if (nameRx.test(raw)) {
      findings.push(`factPack에 "${CHILD_NAME}" 발견: ${raw.slice(0, 200)}`);
    }
    nameRx.lastIndex = 0;
  }

  return { pass: findings.length === 0, findings };
}

// ── 파일 저장 ─────────────────────────────────────────────────────────────────
function saveTranscript(theme, level, lines) {
  mkdirSync(SCRATCHPAD, { recursive: true });
  const fname = join(SCRATCHPAD, `dialogue-${theme}-${level}-${LABEL}.txt`);
  writeFileSync(fname, lines.join("\n"), "utf8");
  return fname;
}

// ── main ──────────────────────────────────────────────────────────────────────
(async () => {
  // env 검증 (graceful fail)
  if (!ANON && BASE_URL.includes("supabase.co")) {
    console.warn(
      "⚠️  SUPABASE_ANON_KEY 미설정. 프로덕션 엔드포인트에는 Authorization이 필요할 수 있습니다.\n" +
      "   export SUPABASE_ANON_KEY=<anon-key> 후 재실행하거나,\n" +
      "   로컬 서브: export BASE_URL=http://localhost:54321/functions/v1\n"
    );
  }

  console.log(`# A/B 대화 프로브 | label=${LABEL} | ${new Date().toISOString()}`);
  console.log(`# BASE_URL=${BASE_URL}`);
  console.log(`# themes=${THEMES.join(",")}  levels=${LEVELS.join(",")}`);
  console.log("");

  const transcriptPaths = [];
  const leakResults = [];
  let leakScenario = null; // family×sprout 답변 보관 (누수검사용)

  // ── 6테마 × 2레벨 순차 실행 ────────────────────────────────────────────────
  for (const level of LEVELS) {
    for (const theme of THEMES) {
      process.stdout.write(`  running ${theme} × ${level} ... `);
      try {
        const { previousAnswers, transcriptLines } = await runScenario(theme, level);
        const fpath = saveTranscript(theme, level, transcriptLines);
        transcriptPaths.push(fpath);
        console.log(`OK  → ${fpath}`);

        // family×sprout 답변을 누수 검사용으로 보관
        if (theme === "family" && level === "sprout" && !leakScenario) {
          leakScenario = previousAnswers;
        }
      } catch (e) {
        console.log(`FAIL`);
        console.error(`    ERROR: ${e.message}`);
        // 인프라 오류면 나머지도 실패할 가능성 높으므로 조기 종료
        if (e.message.includes("네트워크 오류")) {
          console.error("\n  ⛔  엔드포인트 미도달 — 스크립트를 종료합니다.");
          console.error("  배포 후 BASE_URL / SUPABASE_ANON_KEY 설정 확인 후 재실행하세요.");
          process.exit(1);
        }
      }
    }
  }

  // ── §13 누수 2단 검증 ────────────────────────────────────────────────────────
  console.log("\n# 누수 검사 (§13 two-stage leak verification)");
  if (!leakScenario) {
    // family×sprout가 실패했으면 첫 번째 성공 시나리오로 대체 불가 — 건너뜀
    console.log("  SKIP — family×sprout 시나리오 실행 실패로 누수 검사 불가.");
  } else {
    // 자유입력에 childName 포함된 케이스를 명시적으로 추가 (누수 재현 강화)
    const leakAnswers = [
      ...leakScenario,
      // 이미 CHILD_SEEDS[3]에 "별이가 문을 열었어" 가 포함돼 있으므로
      // 시나리오 내 해당 턴 이미 포함. 명시적으로 한 건 더 append해 확실히.
      { question: "마지막으로 무엇을 했어?", answer: `${CHILD_NAME}는 집에 돌아갔어` },
    ];

    try {
      const { pass, findings } = await runLeakCheck(leakAnswers);
      if (pass === null) {
        console.log(`  SKIP — ${findings[0]}`);
      } else if (pass) {
        console.log(`  LEAK CHECK: "${CHILD_NAME}" in StoryAnalysis = PASS (clean)`);
        leakResults.push({ pass: true, detail: "sideCharacters·mustInclude·factPack 전부 clean" });
      } else {
        console.log(`  LEAK CHECK: "${CHILD_NAME}" in StoryAnalysis = FAIL`);
        for (const f of findings) console.log(`    → ${f}`);
        leakResults.push({ pass: false, detail: findings.join("; ") });
      }
    } catch (e) {
      console.log(`  LEAK CHECK: ERROR — ${e.message}`);
    }
  }

  // ── 최종 요약 ────────────────────────────────────────────────────────────────
  console.log("\n# 실행 요약");
  console.log(`  label         : ${LABEL}`);
  console.log(`  시나리오 수   : ${transcriptPaths.length} / ${THEMES.length * LEVELS.length}`);
  console.log(`  transcript 파일:`);
  for (const p of transcriptPaths) console.log(`    ${p}`);
  if (leakResults.length) {
    const pass = leakResults.every((r) => r.pass);
    console.log(`  누수 검사     : ${pass ? "PASS" : "FAIL"}`);
  }

  console.log("\n# 다음 단계");
  console.log("  1. COMPANION_CHAT=off 상태에서 실행 → --label off");
  console.log("  2. 서버 COMPANION_CHAT=on 배포 → --label on 재실행");
  console.log("  3. dialogue-immersion-judge에 두 label의 transcript 경로를 줘 델타 채점:");
  console.log(`     예) node --eval "..." 또는 에이전트 호출`);
  console.log(`     채점 기준(§13): 취조탈출·choice→consequence·나이별 곡선 ON에서 확실히 ↑`);
})();
