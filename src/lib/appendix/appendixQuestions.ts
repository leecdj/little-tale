import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";

/** 한 문항 — 들려주는 낱말 하나와 보기 3개(정답 포함) */
export interface ListenQuestion {
  answer: WordEntry;
  choices: WordEntry[];
}

const CHOICE_COUNT = 3;

/**
 * 슬롯 → 정답 자리를 몇 칸 어긋나게 할 것인가.
 *
 * ⚠️ **슬롯 번호를 그대로 더하면 안 된다** — 슬롯끼리 배치가 겹치면 아이가 위치를 외워
 *    소리를 안 듣고 통과한다. 그래서 표로 둔다. 슬롯 1은 0 — 라이브와 같은 배치 유지.
 *    슬롯 4는 표에서 **빠졌다**(편집장 결정 1-D · 2026-08-06 — `WordPaint` 낱말 쓰기로 교체).
 */
const SLOT_SHIFT: Readonly<Record<number, number>> = { 1: 0, 2: 1 };

function slotShift(slotIndex: number): number {
  return SLOT_SHIFT[slotIndex] ?? 0;
}

/**
 * 소리 듣고 찾기 문항 — 스펙 D16. 슬롯 1·2·4가 이 문항을 공유한다.
 *
 * 오답은 **같은 책의 다른 목표 낱말**이다(스펙 §3.6) — 저작 비용이 들지 않고,
 * 아이가 그 다섯을 서로 **변별**하게 된다(변별 = 5세 급발달 과제).
 *
 * 결정론: 인덱스 회전으로 고른다. `Math.random` 금지(불변식 5).
 *
 * 🔴 **`slotIndex`를 없애지 말 것**(2026-08-05).
 *    종전엔 인자가 없어 세 슬롯이 **같은 배열을 그대로 공유**했다(`appendixPages`가 한 번
 *    만들어 셋에 넘겼다). 정답 위치가 `i % 3` 고정이라 슬롯 1을 푼 아이는 슬롯 4에서
 *    **같은 자리를 순서대로 누르면** 소리를 한 번도 안 듣고 통과했다 — 슬롯 4의 목적이
 *    "인출(기억해서 떠올리기)"인데 실제로는 위치 회상 연습이 되어 있었다.
 *    보기 낱말 자체는 건드리지 않는다(변별 대상은 그대로 그 다섯이어야 한다).
 */
export function buildListenQuestions(set: AppendixWordSet, slotIndex = 1): ListenQuestion[] {
  const pool = set.all;
  if (pool.length < CHOICE_COUNT) return [];
  const shift = slotShift(slotIndex);
  return pool.map((answer, i) => {
    // 정답 다음 두 낱말을 오답으로 — 회전이라 매 문항 조합이 달라지고, 중복이 없다.
    const choices = [answer];
    for (let step = 1; choices.length < CHOICE_COUNT; step++) {
      const cand = pool[(i + step) % pool.length];
      if (!choices.some((c) => c.id === cand.id)) choices.push(cand);
    }
    // 정답 위치를 문항마다 옮긴다 — 늘 첫 칸이면 아이가 소리를 안 듣고 찍는다.
    // 여기에 슬롯 몫을 더해 **슬롯끼리도** 자리가 어긋나게 한다(위 주석).
    const at = (i + shift) % CHOICE_COUNT;
    const rest = choices.slice(1);
    const ordered = [...rest.slice(0, at), answer, ...rest.slice(at)];
    return { answer, choices: ordered };
  });
}
