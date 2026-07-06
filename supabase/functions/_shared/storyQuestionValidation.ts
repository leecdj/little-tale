/**
 * story-questions 응답 검증 (PEER 순서, 키워드 반영, ①② 금지, Phase D 갈등 씨앗, 문장 수)
 */

import type { ChatPhase, WriterLevel } from "./types.ts";
import { normalizeVerbSlot, normalizeNounSlot } from "./prompts/companionTemplates.ts";

const PRAISE_RE = /(멋진\s*답|잘했어|대단해|참\s*잘|훌륭해|최고야)/;
const BLANK_RE = /_{2,}/;
const CIRCLED_CHOICE_RE = /[①②]/;

/** Phase D 본문에 갈등/망설임 뉘앙스가 있는지 느슨하게 검사 */
const CONFLICT_MARKERS = [
  "막히",
  "망설",
  "잠깐",
  "꼬이",
  "잘못",
  "떨",
  "어려",
  "엇갈",
  "엇갈리",
  "걱정",
  "위기",
  "막막",
  "고민",
  "오작동",
  "잃",
  "까다",
];

function normalizeForMatch(s: string): string {
  return s.replace(/\s+/g, "").toLowerCase();
}

/** 직전 답변에서 핵심 단어 1~2개 (길이 우선) */
export function extractKeywordsFromAnswer(answer: string): string[] {
  const raw = (answer || "").replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
  if (!raw) return [];
  const STOP = new Set(["그리고", "그런데", "그래서", "근데", "그냥", "뭔가", "이제", "또"]);
  const trimEndings = (t: string) =>
    t
      .replace(/(고|며|면서|더니|해서|하고|이고|인데)$/u, "")
      .replace(/(했어|됐어|있어|없어)$/u, "")
      // 서술형 어미
      .replace(/(이야|야)$/u, "")
      // 명령형 어미
      .replace(/(해봐|봐)$/u, "")
      // 청유/의문형 어미
      .replace(/(하자|할래|할까)$/u, "");
  const tokens = raw
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .map((t) => trimEndings(t))
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP.has(t));
  if (tokens.length === 0) return [];
  const sorted = [...tokens].sort((a, b) => b.length - a.length);
  return sorted.slice(0, 2);
}

/**
 * 출력 문장 수 카운트
 * 줄바꿈(\n) 기준 우선, 없으면 문장 종결 부호(! ? ！ ？) 기준 카운트
 */
function countOutputSentences(text: string): number {
  const trimmed = text.trim();
  const byNewline = trimmed
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  if (byNewline.length >= 2) return byNewline.length;
  // 줄바꿈 없을 경우: 문장 종결 부호 개수
  const terminals = (trimmed.match(/[!?！？]/g) || []).length;
  return terminals >= 1 ? terminals : 1;
}

/** Expand = 본문의 첫 줄(또는 첫 문장) */
function getExpandPortion(body: string): string {
  const t = body.trim();
  if (!t) return "";
  const firstLine = t.split("\n")[0] || t;
  const bySentence = firstLine.split(/(?<=[。!?？.!?])/);
  return (bySentence[0] || firstLine).trim();
}

function expandContainsKeywords(expand: string, keywords: string[]): boolean {
  if (keywords.length === 0) return true;
  const n = normalizeForMatch(expand);

  // keyword가 "이야"/"야"로 끝나는데 narrative가 "이야기"로 변환된 경우 차단
  // (substring match가 "꽃이야" ⊂ "꽃이야기"를 통과시키는 false-positive 방지)
  for (const k of keywords) {
    const nk = normalizeForMatch(k);
    if (nk.length < 2) continue;
    if (nk.endsWith("이야") || nk.endsWith("야")) {
      const antiPattern = nk + "기";
      const idxAnti = n.indexOf(antiPattern);
      const idxGood = n.indexOf(nk);
      if (idxAnti !== -1 && idxGood === idxAnti) {
        return false;
      }
    }
  }

  return keywords.some((k) => {
    const nk = normalizeForMatch(k);
    return nk.length >= 2 && n.includes(nk);
  });
}

function phaseDHasConflictSeed(body: string): boolean {
  return CONFLICT_MARKERS.some((m) => body.includes(m));
}

/** 공백·따옴표 제거 후 부분 문자열 비교 */
function normalizeForEcho(s: string): string {
  return s
    .replace(/\s+/g, "")
    .replace(/["""''「」]/g, "")
    .toLowerCase();
}

/**
 * Expand 첫 부분이 아이 답을 문장째로 그대로 이어 쓴 경우 (짧은 답·색 답에 흔함)
 * 예: 답 "파란색이야!" → 본문 "파란색이야! 루비가…"
 */
function expandLeadsWithVerbatimChildAnswer(expand: string, lastAnswer: string): boolean {
  const raw = (lastAnswer || "").trim();
  if (raw.length < 2 || raw.length > 80) return false;
  const ex = expand.trim();
  if (!ex) return false;
  const aNorm = normalizeForEcho(raw);
  const eNorm = normalizeForEcho(ex);
  if (aNorm.length < 2) return false;
  if (eNorm.startsWith(aNorm)) return true;
  const aNoEndPunct = aNorm.replace(/[.!?？！…]+$/u, "");
  return aNoEndPunct.length >= 2 && eNorm.startsWith(aNoEndPunct);
}

/** 아이 답변이 질문 본문에 거의 그대로 들어갔는지 (복붙·따옴표 인용) */
function answerVerbatimEchoed(question: string, lastAnswer: string): boolean {
  const raw = (lastAnswer || "").trim();
  if (raw.length < 8) return false;
  const qn = normalizeForEcho(question);
  const parts = raw
    .split(/[\n.!?]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 8);
  for (const p of parts) {
    const pn = normalizeForEcho(p);
    if (pn.length >= 8 && qn.includes(pn)) return true;
  }
  const whole = normalizeForEcho(raw);
  return whole.length >= 10 && qn.includes(whole);
}

/**
 * 답변이 명령형/청유형/의문형 어미로 끝났는데 narrative 중간에 그대로 박힌 경우.
 * 종결 부호로 바로 끝나는 경우(자연스러운 문장 종결)는 통과.
 */
function answerImperativeEndingInNarrative(
  expand: string,
  answer: string,
): boolean {
  if (!answer || !expand) return false;

  const imperativePattern = /(?:해봐|봐|하자|할래|할까)$/u;
  if (!imperativePattern.test(answer.trim())) return false;

  const normalizedAnswer = normalizeForMatch(answer.trim());
  const normalizedExpand = normalizeForMatch(expand);
  if (normalizedAnswer.length === 0) return false;

  const idx = normalizedExpand.indexOf(normalizedAnswer);
  if (idx === -1) return false;

  const nextCharIdx = idx + normalizedAnswer.length;
  if (nextCharIdx >= normalizedExpand.length) return false;
  const nextChar = normalizedExpand[nextCharIdx];

  if (/[.!?\n。]/.test(nextChar)) return false;

  return true;
}

/** 따옴표·인용부호로 대사/답을 옮긴 형태 */
function hasQuotedDialogueSnippet(text: string): boolean {
  if (/"[^"\n]{8,}"/.test(text)) return true;
  if (/「[^」\n]{8,}」/.test(text)) return true;
  if (/“[^”\n]{8,}”/.test(text)) return true;
  return false;
}

/** 아이 답(짧은 계획·목적지)을 「OO 갈래 하고 외쳤어」 식으로 끼워 넣은 경우 */
function awkwardForcedShoutEcho(question: string, lastAnswer: string): boolean {
  const raw = (lastAnswer || "").trim();
  if (raw.length < 2 || raw.length > 48) return false;
  const qn = normalizeForEcho(question);
  if (!/(하고외쳤|라고외쳤)/.test(qn)) return false;
  const an = normalizeForEcho(raw).replace(/[.!?？！…]+$/u, "");
  if (an.length < 3) return false;
  return qn.includes(an);
}

export interface ValidationInput {
  text: string;
  keywords: string[];
  isFirstQuestion: boolean;
  isLastQuestion: boolean;
  phase: ChatPhase;
  /** 직전 아이 답변 — 답 문장 그대로 복붙·인용 검사용 */
  lastAnswerPlain?: string;
  /** 레벨 — 문장 수 검증용 (sprout: 2문장, strong: 3문장) */
  level?: WriterLevel;
  /** 최근 질문들 — 질문 골격 반복 검출용 (B). enrichment ON일 때만 사용. */
  previousQuestions?: string[];
  /** 대화 엔진 강화 flag. true일 때만 골격 반복 검출 적용(기본 false=기존 동작). */
  enrichment?: boolean;
  /** Companion-native 모드 여부. true일 때 companion 전용 검증(3인칭 금지·발견형 금지·메타 금지·3문장)으로 early-return. */
  companionNative?: boolean;
  /** Companion 모드의 주인공 이름 — 3인칭 주어 검출용. */
  heroName?: string;
}

export interface ValidationResult {
  ok: boolean;
  reasons: string[];
}

/** 물음표 포함 마지막 문장(=질문 문장) 추출. 없으면 전체. 끝 문장부호 제거. */
function extractQuestionSentence(text: string): string {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const sentences = t.split(/(?<=[.!?…。！？])\s+/).map((s) => s.trim()).filter(Boolean);
  const q = [...sentences].reverse().find((s) => s.includes("?") || s.includes("？"));
  return (q || t).replace(/[?？!！.…。]+$/g, "").trim();
}

/** 질문 문장의 마지막 n 어절(=질문 골격 꼬리) */
function frameTail(qSentence: string, n: number): string {
  const words = qSentence.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  return words.slice(-n).join(" ");
}

/** 한글 실글자 수 */
function koLen(s: string): number {
  return (s.match(/[가-힣]/g) || []).length;
}

/**
 * 질문 골격 반복 검출 (B, #1). 생성 질문의 프레임 꼬리(마지막 3·2 어절) 또는 '만약~' 도입이
 * 최근 windowSize개 질문과 겹치면 반복으로 판정 → retry 유발. 결정론(프롬프트 두더지잡기 대체).
 * 오탐 시 retry 1회 비용뿐이라 다소 공격적으로 잡아도 안전.
 */
export function detectFrameRepetition(
  candidate: string,
  previousQuestions: string[],
  windowSize = 4,
): { repeats: boolean; reason?: string } {
  const cq = extractQuestionSentence(candidate);
  if (!cq) return { repeats: false };
  const c3 = frameTail(cq, 3);
  const c2 = frameTail(cq, 2);
  const cManyak = /^만약(\s|\b)/.test(cq);
  const recent = (Array.isArray(previousQuestions) ? previousQuestions : []).slice(-windowSize);
  for (const prev of recent) {
    const pq = extractQuestionSentence(prev);
    if (!pq) continue;
    if (c3 && frameTail(pq, 3) === c3) {
      return { repeats: true, reason: `직전 질문과 똑같은 질문 형태('…${c3}?')를 반복함 — 완전히 다른 형태(행동/선택/발견/만남)로 물어라` };
    }
    if (c2 && koLen(c2) >= 5 && frameTail(pq, 2) === c2) {
      return { repeats: true, reason: `직전 질문과 같은 끝맺음('…${c2}?')을 반복함 — 다른 형태로 물어라` };
    }
    if (cManyak && /^만약/.test(pq)) {
      return { repeats: true, reason: `'만약 ~라면' 형태를 연달아 반복함 — 직접 행동·선택을 묻는 형태로 바꿔라` };
    }
  }
  return { repeats: false };
}

/** sentence-final ? 만 셈 (캐릭터 자신의 감탄/수사 부호는 무시) */
function countChildFacingQuestions(text: string): number {
  return text.split(/(?<=[.!?…。！？])\s+/).filter((s) => /[?？]\s*$/.test(s.trim())).length;
}

/** 절 경계 + 주어 조사 + 서술 동사로 진짜 3인칭 주어 검출 (부분일치 오탐 방지) */
function isThirdPersonSubject(text: string, hero?: string): boolean {
  if (!hero || hero.length < 2) return false;
  const h = hero.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[\\s.!?…。「("'])${h}(는|가|은|이)\\s*\\S*?(했|였|었|한다|보였|들렸|웃었|갔)`, "u");
  return re.test(text);
}

export function validateGeneratedStoryQuestion(v: ValidationInput): ValidationResult {
  const reasons: string[] = [];
  const text = (v.text || "").trim();
  if (!text) {
    return { ok: false, reasons: ["출력이 비어 있음"] };
  }

  // ── Companion-native 전용 검증 (early-return — 기존 비-companion 룰과 완전 격리) ──
  if (v.companionNative) {
    // 3인칭 주어 금지 (절 경계 + 주어 조사 + 서술 동사 패턴)
    if (isThirdPersonSubject(text, v.heroName)) {
      reasons.push(`3인칭 서술 금지 — '${v.heroName}는/가'로 자기를 서술하지 말고 1인칭('나 ~')으로`);
    }
    // 수동 발견형 질문 금지
    if (
      /(무엇이|뭐가)\s*[^?]*(있을까|나타났을까|일까|들렸을까|생겼을까)\s*[?？]/.test(text) ||
      /무슨\s*[^?]*(있을까|나타났을까|들렸을까|생겼을까)\s*[?？]/.test(text)
    ) {
      reasons.push("수동 발견형 질문 금지 — 아이에게 '무엇이 있을까'가 아니라 네 *행동*을 물어라('나 어떻게 할까?')");
    }
    // 메타/시스템 언어 금지
    if (/(이제 마지막 질문|이야기 계속 이어갈게|천천히 마무리|다음 질문)/.test(text)) {
      reasons.push("메타/시스템 멘트 금지 — 이야기 안에서만");
    }
    // 이진 선택 메뉴 금지: "A할까 아니면/또는 B할까?" 패턴 — 열린 질문으로
    const BINARY_MENU_RE =
      /(갈까|할까|열까|볼까|줄까|눌까|들까|탈까|먹을까|만날까|저을까|부를까|출까|열어볼까|건너볼까)[^?]{0,60}(아니면|또는)[^?]{0,60}(갈까|할까|열까|볼까|줄까|눌까|들까|탈까|먹을까|만날까|저을까|부를까|출까|열어볼까|건너볼까)/;
    if (BINARY_MENU_RE.test(text)) {
      reasons.push("선택지 나열(A할까 아니면 B할까) 금지 — 열린 질문으로");
    }
    // 문장 수: 2-6 허용 (70/30 richer dialogue headroom), 아이 향 질문 1개
    const sc = countOutputSentences(text);
    if (sc < 2 || sc > 6) reasons.push(`형식: 2-6문장 필요 (현재 ${sc})`);
    if (countChildFacingQuestions(text) !== 1) reasons.push("물음표 딱 1번");
    return { ok: reasons.length === 0, reasons };
  }
  // (이하 기존 비-companion 검증 그대로)

  if (PRAISE_RE.test(text)) {
    reasons.push("평가/칭찬 멘트 금지(멋진 답변이야 등)");
  }
  if (BLANK_RE.test(text)) {
    reasons.push("빈칸 채우기(____) 금지 — 자연스러운 질문 문장으로");
  }
  if (CIRCLED_CHOICE_RE.test(text)) {
    reasons.push("①② 선택지·원문자 선택 기호 금지 — 장면+열린 질문만 출력");
  }

  const qCount = (text.match(/\?/g) || []).length;
  if (qCount !== 1 && !v.isLastQuestion) {
    reasons.push("전체 응답에서 물음표는 딱 한 번(열린 질문 1개)");
  }

  const expand = getExpandPortion(text);

  if (!v.isFirstQuestion && v.keywords.length > 0) {
    if (!expandContainsKeywords(expand, v.keywords)) {
      reasons.push(
        `Expand 첫 문장에 직전 답변 핵심 단어 반영: ${v.keywords.join(", ")}`,
      );
    }
  }

  if (v.phase === "D" && !v.isLastQuestion) {
    if (!phaseDHasConflictSeed(text)) {
      reasons.push("Phase D: 본문에 작은 갈등/망설임/꼬임 뉘앙스 한 번 포함");
    }
  }

  // 문장 수 검증: sprout=2문장, strong=3문장 (마지막 질문 포함)
  if (v.level) {
    const sentenceCount = countOutputSentences(text);
    const expected = v.level === "sprout" ? 2 : 3;
    if (sentenceCount !== expected) {
      reasons.push(
        v.level === "sprout"
          ? `새싹 형식 오류: 장면 1문장 + 질문 1문장, 총 2문장 출력 필요 (현재 약 ${sentenceCount}문장)`
          : `튼튼 형식 오류: 장면 2문장 + 질문 1문장, 총 3문장 출력 필요 (현재 약 ${sentenceCount}문장)`,
      );
    }
  }

  if (!v.isFirstQuestion && v.lastAnswerPlain?.trim()) {
    if (expandLeadsWithVerbatimChildAnswer(expand, v.lastAnswerPlain)) {
      reasons.push(
        "Expand는 아이 답 문장으로 시작하지 말 것(예: '파란색이야!'를 맨 앞에 붙이지 말 것). 핵심만 장면 서술 안에 녹일 것",
      );
    }
    if (answerVerbatimEchoed(text, v.lastAnswerPlain)) {
      reasons.push(
        "직전 아이 답변을 문장째로 반복하거나 따옴표로 인용하지 말 것 — 뜻만 이어가고 말은 새로 써",
      );
    }
    if (answerImperativeEndingInNarrative(expand, v.lastAnswerPlain)) {
      reasons.push(
        "사용자 답변이 명령형(예: '~봐', '~하자')으로 끝났는데 narrative에 그대로 박힘 — 서술형으로 변환 필요",
      );
    }
    if (awkwardForcedShoutEcho(text, v.lastAnswerPlain)) {
      reasons.push(
        "아이 답을 「OO 갈래 하고 외쳤어」처럼 끼워 넣지 말 것 — 바다로 가기로 했어·걸음을 옮겼어처럼 서술체로 이어갈 것",
      );
    }
  }
  if (hasQuotedDialogueSnippet(text)) {
    reasons.push("따옴표·인용부호로 대사를 옮기지 말 것 — 한 줄 서술체로만 출력");
  }

  // B(#1) — 질문 골격 반복 검출 (enrichment ON 전용, 최근 질문과 프레임 겹치면 retry)
  if (v.enrichment && !v.isFirstQuestion && v.previousQuestions && v.previousQuestions.length > 0) {
    const rep = detectFrameRepetition(text, v.previousQuestions);
    if (rep.repeats && rep.reason) reasons.push(rep.reason);
  }

  return { ok: reasons.length === 0, reasons };
}

export function buildRetryInstruction(reasons: string[]): string {
  return `**재작성(이전 출력이 아래를 어김):**\n${reasons.map((r) => `- ${r}`).join("\n")}\n위를 모두 만족하는 한 번의 응답만 출력. 메타 설명·사과 금지.`;
}

/**
 * D3: companion 배열 출력 검증.
 * LLM이 {say: string[], choices: [{display, value}]} 를 반환했을 때,
 * joined say(=question 문자열)로 기존 content 검사를 재사용하고,
 * 추가로 배열 shape와 choices 계약을 검증한다.
 *
 * @param sayBubbles  LLM say[] 배열 (2-3개 허용, 마지막 원소는 물음표 질문이어야 함)
 * @param choices     [{display, value}] 배열 (Sprout 기준 정확히 2개, 각 필드 non-empty)
 * @param heroName    주인공 이름 — isThirdPersonSubject 재사용용
 * @param opts.verbatimValueOptions  goal/helper 비트 전용 — value가 이 옵션 목록의 원문(trim 매칭)이어야 함.
 *   resolveGoalIndex·mustInclude(D10)가 원문 정확일치로 매칭하므로 계약 검증 대상(프록시 아님).
 *   미전달 시 기존 동작 그대로 (다른 비트는 자유 value).
 */
/** coreStems 복제 (beatEnricher/companionGameState와 동일 규칙) — R1 직전답 반영 판정용. */
function companionCoreStems(phrase: string): string[] {
  return String(phrase ?? "")
    .split(/\s+/)
    .map((t) => t.replace(/(이야|야|를|을|과|와|가|이|은|는|에게|에|도|해줘|줘)+$/u, ""))
    .filter((t) => t.length >= 2);
}

export function validateCompanionOutput(
  sayBubbles: string[],
  choices: Array<{ display: string; value: string }>,
  heroName: string,
  opts?: {
    verbatimValueOptions?: string[];
    /** [R1] 직전 아이 답 — say(join)에 핵심어(stem) ≥1개 반영 필수 (첫 버블 인과 계약의 결정론 근사). 미전달=스킵(Q1). */
    lastAnswer?: string;
    /** [R4] value = 완결 행동구(2어절+) 강제 — 명사 단독("손전등") 차단. goal/helper verbatim 비트에는 전달 금지. */
    requireActionValues?: boolean;
    /** [S3] 카드의 두 대상이 say 장면에 먼저 등장해야 함 — helper 비트 전용 (후보=구체 명사라 결정론 판정 가능). */
    requireChoiceReferentsInSay?: boolean;
    /** [변주시드] Q1 전용 — say에 이 배경명이 리터럴로 포함돼야 함 (Q1 역파생을 희망이 아닌 계약으로). */
    requireBackgroundInSay?: string;
  },
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  // ── 1. say[] 배열 shape 검증 ──
  if (sayBubbles.length < 2 || sayBubbles.length > 3) {
    issues.push(`sayBubbles 2-3개 필요 (현재 ${sayBubbles.length}개)`);
  }

  // 마지막 원소가 물음표로 끝나야 함
  const lastBubble = sayBubbles[sayBubbles.length - 1] ?? "";
  if (!/[?？]\s*$/.test(lastBubble.trim())) {
    issues.push(`마지막 sayBubble이 물음표로 끝나야 함 (현재: "${lastBubble}")`);
  }

  // ── 1b. [S1] 물음표 단일성 — 질문은 마지막 버블에 딱 1개 (질문 2개 중첩·중간 버블 질문 차단) ──
  for (let i = 0; i < sayBubbles.length - 1; i++) {
    if (/[?？]/.test(sayBubbles[i])) {
      issues.push(`버블${i + 1}에 물음표 — 질문은 마지막 버블에 딱 1개만 (중간 버블에서 묻지 말 것)`);
    }
  }
  const lastQMarks = (lastBubble.match(/[?？]/g) ?? []).length;
  if (lastQMarks > 1) {
    issues.push(`마지막 버블에 물음표 ${lastQMarks}개 — 질문은 정확히 1개만 ("뭘까? 어디로 갈까?" 중첩 금지)`);
  }

  // ── 2. choices 계약 검증 (Sprout: 정확히 2개) ──
  if (choices.length !== 2) {
    issues.push(`choices 정확히 2개 필요 (현재 ${choices.length}개)`);
  }
  for (let i = 0; i < choices.length; i++) {
    const c = choices[i];
    if (!c.display || !c.display.trim()) {
      issues.push(`choices[${i}].display가 비어 있음`);
    }
    if (!c.value || !c.value.trim()) {
      issues.push(`choices[${i}].value가 비어 있음`);
    }
    // [S2b] display 하드캡 — 소프트 가이드(10자 안팎)만으론 폭주 가능 → 이모지 제외 18자 상한.
    //   retry 지시는 "잘라내기"가 아니라 "더 짧은 완결 표현으로 재작성" (끊김 방지 계약과 양립).
    const displayText = (c.display ?? "").replace(/\p{Extended_Pictographic}|️/gu, "").trim();
    if (displayText.length > 18) {
      issues.push(
        `choices[${i}].display가 너무 김(이모지 제외 ${displayText.length}자 > 18자) — 잘라내지 말고 **더 짧은 완결 표현**으로 다시 써`,
      );
    }
  }

  // ── 2b. verbatim value 계약 (goal/helper 비트) ──
  const verbatimOptions = opts?.verbatimValueOptions;
  if (verbatimOptions && verbatimOptions.length > 0 && choices.length === 2) {
    const optionSet = new Set(verbatimOptions.map((o) => o.trim()));
    for (let i = 0; i < choices.length; i++) {
      const v = (choices[i].value ?? "").trim();
      if (v && !optionSet.has(v)) {
        issues.push(
          `choices[${i}].value "${v}"는 후보 원문이 아님 — 반드시 다음 중 원문 그대로: ${verbatimOptions.join(" · ")}`,
        );
      }
    }
    if (
      (choices[0].value ?? "").trim() &&
      (choices[0].value ?? "").trim() === (choices[1].value ?? "").trim()
    ) {
      issues.push(`choices 두 value는 서로 달라야 함 (현재 둘 다 "${(choices[0].value ?? "").trim()}")`);
    }
  }

  // ── 2c. [R4] value 완결 행동구 계약 (명사 단독/명사구 금지 — "손전등" 사고) ──
  // 휴리스틱 1차 방어: ①2어절 이상 ②행동 어미(기/자/해/줘)로 끝나는 토큰 ≥1개.
  // 완전한 문법 판정은 불가(프록시 성격) — 진짜 계약은 static base의 "질문에 대답되는 완결 행동구".
  // 검증 실패는 retry 재작성 유도용, fail-open 유지.
  if (opts?.requireActionValues && choices.length === 2) {
    for (let i = 0; i < choices.length; i++) {
      const v = (choices[i].value ?? "").trim();
      if (!v) continue;
      const tokens = v.split(/\s+/);
      const hasActionEnding = tokens.some((t) => /(기|자|해|줘)$/u.test(t));
      if (tokens.length < 2 || !hasActionEnding) {
        issues.push(
          `choices[${i}].value "${v}"는 완결 행동구가 아님 — 질문에 그대로 대답이 되는 행동구(2어절+, 행동 어미)로 (예: "손전등 불빛으로 놀래키기")`,
        );
      }
    }
  }

  // ── 3. joined say에 기존 content 검사 적용 ──
  // (isThirdPersonSubject — 3인칭 회귀 방지, D3 명시)
  const joinedSay = sayBubbles.join(" ");
  if (isThirdPersonSubject(joinedSay, heroName)) {
    issues.push(`3인칭 서술 금지 — '${heroName}는/가'로 자기를 서술하지 말고 1인칭으로`);
  }

  // ── 3a. [S3] 카드 대상 선반영 (helper 비트) — 장면에 없는 후보 고르게 하기 금지 ──
  if (opts?.requireChoiceReferentsInSay && choices.length === 2) {
    for (let i = 0; i < choices.length; i++) {
      const stems = companionCoreStems(choices[i].value ?? "");
      if (stems.length > 0 && !stems.some((s) => joinedSay.includes(s))) {
        issues.push(
          `choices[${i}] "${choices[i].value}"가 장면(say)에 등장하지 않음 — 카드의 대상은 질문 전에 장면에 먼저 구체적으로 보여줘`,
        );
      }
    }
  }

  // ── 3a-2. [변주시드] Q1 배경명 verbatim — 역파생(deriveGameState)·mustInclude가 이 리터럴에 의존 ──
  const requiredBg = opts?.requireBackgroundInSay?.trim();
  if (requiredBg && !joinedSay.includes(requiredBg)) {
    issues.push(
      `Q1 say에 배경명 "${requiredBg}"이 그대로 없음 — 첫 소개에서 배경 이름을 정확히 한 번 말해줘 (상태 추적·책 생성이 이 이름에 의존)`,
    );
  }

  // ── 3b. [R1] 직전 답 반영 (judge: magic Q4→Q5 무연결 — "직전 답 없어도 똑같을 문장" 차단) ──
  const lastAnswer = opts?.lastAnswer?.trim();
  if (lastAnswer) {
    const stems = companionCoreStems(lastAnswer);
    if (stems.length > 0 && !stems.some((s) => joinedSay.includes(s))) {
      issues.push(
        `say가 직전 답("${lastAnswer}")을 반영하지 않음 — 첫 버블에 직전 선택이 세계를 바꾼 결과를 담아라`,
      );
    }
  }

  return { valid: issues.length === 0, issues };
}

// ── [장면 대본 재설계] V2 — say(장면 버블만)·슬롯 검증. 질문·선택지는 코드 렌더라 검증 불요. ──

export function validateCompanionSayV2(
  say: string[], heroName: string, opts: { lastAnswer?: string },
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  // 불신 LLM 출력 방어: 비배열·null 원소도 throw 없이 issues로 (호출부 배열화와 이중 방어).
  const bubbles = Array.isArray(say) ? say.map((s) => String(s ?? "")) : [];
  if (!Array.isArray(say) || bubbles.length < 1 || bubbles.length > 2) {
    issues.push(`say 버블 1-2개 필요 (현재 ${bubbles.length}개)`);
  }
  for (let i = 0; i < bubbles.length; i++) {
    if (!bubbles[i].trim()) issues.push(`버블${i + 1}이 비어 있음 — 장면 서술 문장으로 채워`);
    if (/[?？]/.test(bubbles[i])) issues.push(`버블${i + 1}에 물음표 — 질문은 시스템이 붙인다, say는 서술만`);
    if (bubbles[i].length > 60) issues.push(`버블${i + 1} 60자 초과 — 40자 이내로 짧게`);
  }
  const joined = bubbles.join(" ");
  if (isThirdPersonSubject(joined, heroName)) {
    issues.push(`3인칭 서술 금지 — '${heroName}는/가'가 아니라 1인칭으로`);
  }
  const last = (opts.lastAnswer ?? "").trim();
  if (last) {
    const stems = companionCoreStems(last);
    if (stems.length > 0 && !stems.some((s) => joined.includes(s))) {
      issues.push(`첫 버블이 직전 선택("${last.slice(0, 20)}")의 결과를 반영해야 함 — 핵심어를 넣어 인과로 열어`);
    }
  }
  return { valid: issues.length === 0, issues };
}

export function parseSlots(
  raw: unknown, kind: "noun" | "verb",
): { optionA: { text: string; emoji: string }; optionB: { text: string; emoji: string } } | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as { optionA?: { text?: unknown; emoji?: unknown }; optionB?: { text?: unknown; emoji?: unknown } };
  const norm = kind === "noun" ? normalizeNounSlot : normalizeVerbSlot;
  const a = norm(String(rec.optionA?.text ?? ""));
  const b = norm(String(rec.optionB?.text ?? ""));
  if (!a || !b || a === b) return null;
  const emoji = (v: unknown, fb: string) => {
    const s = String(v ?? "").trim();
    return /\p{Extended_Pictographic}/u.test(s) ? [...s][0] ?? fb : fb;
  };
  return {
    optionA: { text: a, emoji: emoji(rec.optionA?.emoji, "🌟") },
    optionB: { text: b, emoji: emoji(rec.optionB?.emoji, "✨") },
  };
}
