import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";

/** 한 문항 — 들려주는 낱말 하나와 보기 3개(정답 포함) */
export interface ListenQuestion {
  answer: WordEntry;
  choices: WordEntry[];
}

const CHOICE_COUNT = 3;

/**
 * 소리 듣고 찾기(슬롯 1) 문항 — 스펙 D16.
 *
 * 오답은 **같은 책의 다른 목표 낱말**이다(스펙 §3.6) — 저작 비용이 들지 않고,
 * 아이가 그 다섯을 서로 **변별**하게 된다(변별 = 5세 급발달 과제).
 *
 * 결정론: 인덱스 회전으로 고른다. `Math.random` 금지(불변식 5).
 */
export function buildListenQuestions(set: AppendixWordSet): ListenQuestion[] {
  const pool = set.all;
  if (pool.length < CHOICE_COUNT) return [];
  return pool.map((answer, i) => {
    // 정답 다음 두 낱말을 오답으로 — 회전이라 매 문항 조합이 달라지고, 중복이 없다.
    const choices = [answer];
    for (let step = 1; choices.length < CHOICE_COUNT; step++) {
      const cand = pool[(i + step) % pool.length];
      if (!choices.some((c) => c.id === cand.id)) choices.push(cand);
    }
    // 정답 위치를 문항마다 옮긴다 — 늘 첫 칸이면 아이가 소리를 안 듣고 찍는다.
    const at = i % CHOICE_COUNT;
    const rest = choices.slice(1);
    const ordered = [...rest.slice(0, at), answer, ...rest.slice(at)];
    return { answer, choices: ordered };
  });
}
