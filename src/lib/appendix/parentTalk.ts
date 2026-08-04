import type { WordEntry } from "./appendixTypes.ts";

/**
 * 슬롯 5 — 부모와 나누는 대화(스펙 §3.5).
 *
 * 왜 채점이 없는가: §1.2의 child-analytic talk 효과는 **아이가 말할 때** 나온다.
 * 앱이 3지선다로 채점하는 건 토론이 아니라 시험이다. 그래서 여기는 **정답이 없는 자리**다.
 *
 * 어투는 **부모 대상 해요체**(`docs/PRODUCT.md` 부모 카피 규칙) — 아이 대사 규칙이 아니다.
 */
export interface TalkPrompt {
  /** CROWD 어디에 해당하는가 — 부모에게 왜 이 질문인지 보여준다. */
  kind: "recall" | "open" | "distancing";
  label: string;
  question: string;
}

/**
 * 테마 무관 3줄로 시작한다(여정 서사와 같은 원칙 — §4.2).
 * `{이름}`은 아이 이름 자리다.
 */
export const TALK_PROMPTS: readonly TalkPrompt[] = [
  {
    kind: "recall",
    label: "떠올리기",
    question: "오늘 이야기에서 가장 재미있었던 데가 어디였어?",
  },
  {
    kind: "open",
    label: "상상하기",
    question: "만약 그때 다르게 했으면 어떻게 됐을까?",
  },
  {
    kind: "distancing",
    label: "내 삶과 잇기",
    question: "{이름:이도} 그런 적 있어?",
  },
] as const;

/** `_shared/koreanJosa.ts` josa('이도/도')의 FE 미러(소스는 _shared가 진실 — FE 런타임 import 선례 없음).
 *  받침 있는 이름은 접미 '이'를 포함한다("주은이도"), 없으면 그냥 붙인다("하나도").
 *  비한글 종결은 원본과 동일하게 받침형("이도")으로 폴백. */
function withIdo(name: string): string {
  const c = name.charCodeAt(name.length - 1);
  const isHangul = c >= 0xac00 && c <= 0xd7a3;
  const noBatchim = isHangul && (c - 0xac00) % 28 === 0;
  return `${name}${noBatchim ? "도" : "이도"}`;
}

/** 질문의 이름 자리를 채운다. 이름이 없으면 **조사까지 함께** 지운다 —
 *  토큰만 지우면 "도 그런 적 있어?"가 남는다(2026-08-04 실측, 라이브 결함). */
export function talkQuestionFor(prompt: TalkPrompt, authorName: string): string {
  const name = authorName.trim();
  if (!name) return prompt.question.replace(/\{이름(?::[가-힣]+)?\}(?:이?도)?\s*/g, "").trim();
  return prompt.question
    .replace(/\{이름:이도\}/g, withIdo(name))
    .replace(/\{이름\}/g, name);
}

/** 본문에서 그 낱말이 **처음 나오는** 쪽. 없으면 null. */
export function firstPageWithWord(
  pages: readonly { number: number; content?: string }[],
  word: string,
): number | null {
  for (const p of [...pages].sort((a, b) => a.number - b.number)) {
    if (typeof p.content === "string" && p.content.includes(word)) return p.number;
  }
  return null;
}

/**
 * 부모가 보는 "오늘의 낱말" 목록 — 낱말·뜻·나온 쪽.
 *
 * 나온 쪽이 있으면 부모가 그리로 가서 다시 읽어준다 → §1.2의 **반복 읽기**가 여기서 발생한다.
 * 못 찾으면 `page: null`로 두고 링크를 숨긴다(거짓 링크보다 없는 게 낫다).
 */
export function todayWords(
  words: readonly WordEntry[],
  pages: readonly { number: number; content?: string }[],
): Array<{ id: string; word: string; gloss: string; page: number | null }> {
  return words.map((w) => ({
    id: w.id,
    word: w.word,
    gloss: w.gloss,
    page: firstPageWithWord(pages, w.word),
  }));
}
