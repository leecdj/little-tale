/**
 * 선택형 스토리 게임 대화(동행 캐릭터) — 순수 로직.
 * spec: docs/superpowers/specs/2026-07-04-choice-based-companion-chat-design.md
 */
import { stripCharacterName, escapeRegExp } from "./hintSanitizer.ts";
import type { WriterLevel, ChatPhase } from "./types.ts";
import { getChatPhase, getQuestionCountForLevel, getChatPhaseInfo, CHAT_PHASE_ORDER } from "./types.ts";

const SECOND_PERSON = /(?:^|(?<=\s))(너의|네가|너를|너는|널|너)(?=$|[\s,.!?…])/g;

/**
 * book-gen 입력(질문·답변)에서 아이 호칭을 제거해 유령 2번째 캐릭터 방지(spec §3).
 * ⚠️ stripCharacterName은 주격/목적격 등 조사는 잡지만 **호격 "야/아"는 의도적으로 제외**
 * ("별이야기" 단어 보존용). companion 호칭("별이야,")은 반드시 제거해야 하므로 호격을 추가 처리.
 * 단어 내부 보존을 위해 호격 뒤가 한글이 아닐 때만 제거.
 */
export function stripCompanionAddress(text: string, childName?: string): string {
  const n = (childName ?? "").trim();
  if (!n) return text;
  // 1) 조사 붙은 이름(주격 "별이가" 등) — 검증된 stripCharacterName 재사용.
  let out = stripCharacterName(text, n);
  // 2) 호격("별이야"/"별이아") — 뒤가 한글이 아닐 때만(→ "별이야기" 보존).
  out = out.replace(new RegExp(`${escapeRegExp(n)}(?:야|아)(?![가-힣])`, "g"), "");
  // 3) 2인칭 호칭 중립화.
  out = out.replace(SECOND_PERSON, "");
  // 4) 잔여 호격 쉼표("별이야, " → " ")·중복 공백 정리.
  out = out.replace(/\s{2,}/g, " ").replace(/(^|\s)[,、]\s*/g, "$1").trim();
  return out;
}

export type Angle = "immediate" | "roleReversal" | "conspiracy" | "predictionBreak" | "ritual";

/** level 기반 정확 phase(totalQuestions 폴백 함정 회피) + phase 내 0-based 위치. */
export function phaseLocalIndex(level: WriterLevel, questionNumber: number): { phase: ChatPhase; index: number } {
  const total = getQuestionCountForLevel(level);
  const phase = getChatPhase(questionNumber, total, level);
  const info = getChatPhaseInfo(level);
  let start = 0;
  for (const ph of CHAT_PHASE_ORDER) {
    if (ph === phase) break;
    start += info[ph].questions;
  }
  return { phase, index: Math.max(0, questionNumber - start - 1) };
}

// 스케줄: [phase][index] = 스파이스 각도(①는 항상 ON이라 미포함). spec §6.1/§6.2.
const SCHEDULE: Record<WriterLevel, Partial<Record<ChatPhase, Angle[][]>>> = {
  sprout: {
    A: [[]],                                             // Q1 도입
    B: [["ritual"]],                                     // Q2 ⑤ 후렴 첫 등장
    C: [[], ["conspiracy"]],                             // Q3 쉼표 · Q4 ③
    D: [["roleReversal"], ["ritual"], ["predictionBreak"]], // Q5 ② · Q6 ⑤ · Q7 ④ (아크)
    E: [["roleReversal"], []],                           // Q8 ② 회수 · Q9 쉼표
    F: [[]],                                             // Q10 마무리
  },
  strong: {
    A: [[], []],                                         // Q1·Q2 도입(쉼표) — ④는 B부터(cap ≤4 유지)
    B: [["predictionBreak"], ["conspiracy"]],            // Q3 ④ · Q4 ③ 밑밥
    C: [["conspiracy"], ["predictionBreak"], []],        // Q5 ③ · Q6 ④ · Q7 쉼표
    D: [["roleReversal"], ["ritual"], ["predictionBreak"]], // Q8 ② · Q9 ⑤ · Q10 ④ (아크)
    E: [["roleReversal"], [], ["predictionBreak"]],      // Q11 ② 회수 · Q12 쉼표 · Q13 ④ 반전
    F: [[], []],                                         // Q14 · Q15 마무리
  },
  // ④ predictionBreak 발동: B0·C1·D2·E2 = 4회(cap 3~4 준수). roleReversal 2·conspiracy 2·ritual 1.
};

/** 이번 턴 스파이스 각도(①는 항상 별도 ON). 범위 밖이면 쉼표(빈 배열)로 안전 폴백. */
export function getAngleForTurn(level: WriterLevel, phase: ChatPhase, index: number): Angle[] {
  return SCHEDULE[level]?.[phase]?.[index] ?? [];
}

const ANGLE_INSTRUCTION: Record<Angle, string> = {
  immediate: "", // ①은 아래 상시 블록에서 항상 적용
  roleReversal: "· [역할역전] 루비가 아이에게 **의지**하라. 약한 모습을 보이고(무섭다·못하겠다) '네가 앞장서주면 나도 갈 수 있어' 식으로 아이를 영웅으로 세워라. 징징대지 말고 딱 한 번 진심으로.",
  conspiracy: "· [공모] **속삭임 톤**으로 '우리만 아는 비밀 작전'을 제안하라(예: 작전 이름을 아이가 정하게). 괄호 지문·말줄임표로 소곤소곤 느낌을.",
  predictionBreak: "· [예측깨기] 아이 **선택은 그대로 존중·반영**하되, 그 *결과(세계의 반응)*에만 예상 밖의 **유쾌한** 전개 1개를 얹어라(무섭거나 부정적이지 않게). 선택 자체를 뒤집지 마라('내 선택이 의미없네' 금지).",
  ritual: "· [리추얼] 아이와 **함께 외치는 주문/카운트다운**을 만들어라(예: '내가 무지개야~ 하면 네가 이어서!'). 결과에서 '우리 둘이라서 됐다'를 명시해 합체 성공감을.",
};

export function buildCompanionHintGuide(level: WriterLevel, phase: ChatPhase, index: number): string {
  const angles = getAngleForTurn(level, phase, index);
  const tone = angles.includes("conspiracy") ? "지금은 **속삭임 비밀 작전** 장면 — 힌트도 소곤소곤 작전 선택지처럼."
    : angles.includes("ritual") ? "지금은 **함께 외치는 주문** 장면 — 힌트도 외칠 말 선택지처럼."
    : "";
  return `[힌트 = 아이가 주인공에게 해주는 말]
- 힌트 2개 = 아이가 주인공에게 "~해봐"라고 건네는 **행동 제안**(1인칭 주인공이 할 행동). 서로 다른 방향, 정답 아님.
- **지금 질문과 같은 종류로**: 질문이 '어떤 주문 외울까?'면 힌트도 주문("반짝반짝!"), '어떻게 할까?'면 행동("문을 밀어봐"). 질문과 어긋난 힌트 금지.
- 완성 정답형("빛나는 나비야") 지양. 아이 말투의 짧은 제안.
- **아동 구어체 필수**: 무조건 ~자!·~해봐! 구어 형태. 평서문("무지개 작전이야")·명령조·존댓말 금지.
- **스포일러 금지(반-과거형/결과)**: 과거형("~했어"·"~가 되었어") 또는 결과-상태 힌트 금지(아이 선택의 결과를 미리 보여줌). 현재형 행동 제안만("~해봐"·"~가봐"). 아이는 "선택하는" 입장이지 "이미 결과를 아는" 입장이 아님.
${tone}`.trim();
}

export function buildCompanionGuide(input: {
  level: WriterLevel; phase: ChatPhase; index: number; childName: string; isLastQuestion: boolean;
}): string {
  const { level, phase, index, childName, isLastQuestion } = input;
  const name = (childName || "친구").trim();
  const angles = getAngleForTurn(level, phase, index);
  const angleLines = angles.map((a) => ANGLE_INSTRUCTION[a]).filter(Boolean).join("\n");
  const closing = isLastQuestion
    ? "· 지금은 마지막이야. 새 각도 없이 따뜻하게 마무리 행동만."
    : "";
  return `[선택형 스토리 게임 — 너는 '루비'다]
- 너(루비)는 관찰자·사회자가 아니라 **이야기 속 등장인물**이다. ${name}에게 **직접 말을 걸고 상황을 던져라**. ("${name}야, 앞에 ~가 있어! 어떻게 할까?")
- ❌ 취조·관찰자 질문 금지: "다음에 뭐 했어?"·"어떤 기분이야?"·"뭘 배웠어?" 절대 금지.
- ① [즉각반영·상시] ${name}의 직전 답 핵심어를 **다음 문장 첫머리에 물성·감각으로** 되돌려라. "그 말이 통했다"는 전능감을 줘라. (직전 답 없어도 똑같을 대사면 실패)
- ${name}는 루비 곁의 **보이지 않는 단짝**이다. 루비가 겪는 모험이 이야기가 된다.
${angleLines ? angleLines + "\n" : ""}${closing}`.trim();
}
