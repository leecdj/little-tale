#!/usr/bin/env node
/**
 * 대화 엔진 A/B 측정 하네스 (spec v3 §11, plan T9).
 *
 * 기존(OFF) vs 강화(ON)를 6테마 × 2레벨로 시퀀스 생성해 7문제 지표를 실측한다.
 * 서버의 DIALOGUE_ENRICHMENT env로 OFF/ON을 가르므로 **두 번 실행**한다:
 *   1) 서버를 OFF로 서브 → `node scripts/measure_dialogue.mjs > off.txt`
 *   2) 서버를 ON으로 서브(DIALOGUE_ENRICHMENT=on) → `node scripts/measure_dialogue.mjs > on.txt`
 *   3) off.txt vs on.txt 대조 (게이트: 메타회고 0, 답활용·인과 상승, 반복 하락 — 양 레벨)
 *
 * 필요 env:
 *   BASE_URL           기본 http://localhost:54321/functions/v1
 *   SUPABASE_ANON_KEY  Authorization: Bearer 용 (로컬 serve면 아무 값이나, verify_jwt off 시 생략 가능)
 *   THEMES             쉼표구분 (기본 adventure,friendship,magic,growth,family,mystery)
 *   LEVELS             쉼표구분 (기본 sprout,strong)
 *   MAX_Q              레벨별 질문 수 캡 (기본 sprout=10, strong=15; 비용 절감용 축소 가능)
 *
 * 주의: 실제 OpenAI 호출 → 비용/시간. 아이 답변은 대표 시드를 순환 사용(실아동 아님).
 */

const BASE_URL = process.env.BASE_URL || "http://localhost:54321/functions/v1";
const ANON = process.env.SUPABASE_ANON_KEY || "";
const THEMES = (process.env.THEMES || "adventure,friendship,magic,growth,family,mystery").split(",");
const LEVELS = (process.env.LEVELS || "sprout,strong").split(",");
const Q_COUNT = { sprout: 10, strong: 15 };
const MAX_Q = process.env.MAX_Q ? Number(process.env.MAX_Q) : null;

// 대표 아이 답변 시드(턴마다 순환) — 요소·장소·행동이 섞이도록.
const CHILD_SEEDS = [
  "반짝이는 나비를 만났어",
  "마법의 숲으로 갔어",
  "작은 은빛 열쇠를 주웠어",
  "속삭이는 바람이 불었어",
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

const CHAR = { name: "루비", type: "여자아이", description: "호기심 많은 아이", personality: "용감함", dream: "탐험가" };

function headers() {
  const h = { "Content-Type": "application/json" };
  if (ANON) h.Authorization = `Bearer ${ANON}`;
  return h;
}

async function callQuestions(body) {
  const r = await fetch(`${BASE_URL}/story-questions`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`story-questions ${r.status}: ${await r.text()}`);
  const j = await r.json();
  return j.question ?? j.data?.question ?? "";
}

async function callHints(body) {
  const r = await fetch(`${BASE_URL}/story-hints`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  if (!r.ok) return { hintType: "", hintsList: [] };
  const j = await r.json();
  return { hintType: j.hintType ?? j.data?.hintType ?? "", hintsList: j.hintsList ?? j.data?.hintsList ?? [] };
}

// --- 지표 ---
const CAUSAL = /(그래서|하니까|그러자|때문에|덕분에|하고는|그러곤)/;
const META_RECALL = /(가장\s*[^?]*순간|어떤\s*기분|무엇을\s*배웠|뭘\s*배웠|어떤\s*느낌)/;
const firstToken = (s) => (s.trim().split(/\s+/)[0] || "").replace(/[.,!?]/g, "");
// 질문 유형 추정(행동 vs 묘사) — 힌트 정합 근사
const isActionQ = (q) => /(어떻게 했|무엇을 했|어떻게 할|다음|행동)/.test(q);

function questionText(full) {
  // "장면 문장 + 질문 문장" 중 마지막 물음표 문장
  const qs = full.split(/(?<=[.!?])\s+/).filter((s) => s.includes("?"));
  return qs[qs.length - 1] || full;
}

async function runScenario(theme, level) {
  const total = MAX_Q ? Math.min(MAX_Q, Q_COUNT[level]) : Q_COUNT[level];
  const previousAnswers = [];
  const questions = [];
  const hintTypes = [];
  let hintMatch = 0;
  for (let qn = 1; qn <= total; qn++) {
    const full = await callQuestions({
      previousAnswers, currentQuestionNumber: qn, totalQuestions: Q_COUNT[level],
      character: CHAR, storyTheme: theme, storyLevel: level,
    });
    questions.push(full);
    const qOnly = questionText(full);
    // 힌트 정합 측정
    const { hintType } = await callHints({
      currentQuestion: full, previousAnswers, character: CHAR,
      storyLevel: level, storyTheme: theme, currentQuestionNumber: qn, totalQuestions: Q_COUNT[level],
    });
    hintTypes.push(hintType);
    if (hintType) {
      const wantAction = isActionQ(qOnly);
      if ((wantAction && hintType === "direction") || (!wantAction && hintType === "answer")) hintMatch++;
    }
    // 다음 턴 답변(시드 순환)
    previousAnswers.push({ question: full, answer: CHILD_SEEDS[(qn - 1) % CHILD_SEEDS.length] });
  }
  // 지표 계산
  const openers = questions.map((q) => firstToken(questionText(q)));
  const openerUniq = new Set(openers).size / openers.length;
  const causal = questions.filter((q) => CAUSAL.test(q)).length / questions.length;
  const meta = questions.filter((q) => META_RECALL.test(questionText(q))).length;
  // 답활용: 직전 답 내용어(2글자+)가 다음 질문에 등장?
  let usage = 0, usageDen = 0;
  for (let i = 1; i < questions.length; i++) {
    const prevAns = previousAnswers[i - 1]?.answer || "";
    const words = prevAns.split(/\s+/).map((w) => w.replace(/[을를이가은는와랑로에서]$/g, "")).filter((w) => w.length >= 2);
    usageDen++;
    if (words.some((w) => questions[i].includes(w))) usage++;
  }
  return {
    theme, level,
    openerVariety: openerUniq.toFixed(2),
    causalityRate: causal.toFixed(2),
    metaRecall: meta,
    answerUsage: usageDen ? (usage / usageDen).toFixed(2) : "-",
    hintAlign: hintTypes.filter(Boolean).length ? (hintMatch / hintTypes.filter(Boolean).length).toFixed(2) : "-",
  };
}

(async () => {
  console.log(`# 대화 엔진 측정 | BASE_URL=${BASE_URL} | ${new Date().toISOString()}`);
  console.log("theme\tlevel\topenerVar\tcausal\tmetaRecall\tanswerUse\thintAlign");
  for (const level of LEVELS) {
    for (const theme of THEMES) {
      try {
        const m = await runScenario(theme, level);
        console.log(`${m.theme}\t${m.level}\t${m.openerVariety}\t${m.causalityRate}\t${m.metaRecall}\t${m.answerUsage}\t${m.hintAlign}`);
      } catch (e) {
        console.log(`${theme}\t${level}\tERROR\t${String(e).slice(0, 80)}`);
      }
    }
  }
})();
