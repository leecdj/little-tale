/**
 * Chat phase mirror — edge `getChatPhase` (`supabase/functions/_shared/types.ts`)와 동일 경계.
 * 프론트 ProgressStars(6 phases) 표시용. edge 분배 변경 시 이 파일도 함께 갱신.
 */
import { getQuestionCountForLevel } from "./storyConstants.ts";

export type ChatPhase = "A" | "B" | "C" | "D" | "E" | "F";
export type WriterLevel = "sprout" | "strong";

export const CHAT_PHASE_ORDER: ChatPhase[] = ["A", "B", "C", "D", "E", "F"];
export const CHAT_PHASE_COUNT = 6;

const SPROUT_PHASE_QUESTIONS: Record<ChatPhase, number> = {
  A: 1,
  B: 1,
  C: 2,
  D: 3,
  E: 2,
  F: 1,
};

const STRONG_PHASE_QUESTIONS: Record<ChatPhase, number> = {
  A: 2,
  B: 2,
  C: 3,
  D: 3,
  E: 3,
  F: 2,
};

function getPhaseQuestions(level: WriterLevel): Record<ChatPhase, number> {
  return level === "sprout" ? SPROUT_PHASE_QUESTIONS : STRONG_PHASE_QUESTIONS;
}

function totalPlannedPhaseQuestions(level: WriterLevel): number {
  const info = getPhaseQuestions(level);
  return CHAT_PHASE_ORDER.reduce((s, ph) => s + info[ph], 0);
}

/** 질문 번호 → ChatPhase (edge와 동일) */
export function getChatPhase(
  questionNumber: number,
  totalQuestions: number = getQuestionCountForLevel("strong"),
  level: WriterLevel = "strong",
): ChatPhase {
  const t = Math.max(1, totalQuestions);
  const q = Math.min(Math.max(1, questionNumber), t);
  const planned = totalPlannedPhaseQuestions(level);
  if (t === planned) {
    let cursor = 0;
    const info = getPhaseQuestions(level);
    for (const ph of CHAT_PHASE_ORDER) {
      cursor += info[ph];
      if (q <= cursor) return ph;
    }
    return "F";
  }
  const ratio = (q - 0.5) / t;
  if (ratio < 1 / 6) return "A";
  if (ratio < 2 / 6) return "B";
  if (ratio < 3 / 6) return "C";
  if (ratio < 4 / 6) return "D";
  if (ratio < 5 / 6) return "E";
  return "F";
}

/** ProgressStars `current` (1-based phase index) */
export function getChatPhaseStarIndex(
  questionNumber: number,
  totalQuestions: number,
  level: WriterLevel,
): number {
  const phase = getChatPhase(questionNumber, totalQuestions, level);
  return CHAT_PHASE_ORDER.indexOf(phase) + 1;
}
