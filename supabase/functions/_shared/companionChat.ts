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
