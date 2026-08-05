import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";

/**
 * 슬롯 3 — **순서대로 쌓기** 엔진(순수).
 *
 * 낱말 하나가 음절 조각으로 흩어진다. 아이는 **앞에서부터 차례로** 맞는 조각을 탭한다.
 * 다른 조각을 눌러도 **벌이 없다** — 살짝 흔들리고 제자리다(`game-design` 스킬: 스테이크≠벌).
 *
 * 왜 이 활동인가(편집장 판정 2026-08-04): 부록 1·2·4가 전부 "카드 고르기"라 3까지 같으면
 * 같은 화면을 네 번 보는 셈이다. 여기는 동사가 **쌓기**이고, 음절 **순서**는 읽기의 직전 단계다.
 *
 * 결정론: `Math.random` 금지(스펙 불변식 5). 섞기도 해시로 한다 — 같은 경로면 늘 같은 배치라
 * 아이가 다시 펴도 화면이 안 튄다.
 */

export interface StackPiece {
  /** 조각 고유 id — 같은 음절이 둘 이상일 수 있어 값이 아니라 이 키로 다룬다(예: 씩씩하게). */
  id: string;
  syllable: string;
  placed: boolean;
}

export interface StackState {
  word: WordEntry;
  /** 흩어진 조각. 순서는 섞여 있다. */
  pieces: StackPiece[];
  /** 왼쪽부터 채워진 칸 수 = 다음에 맞혀야 할 인덱스. */
  filled: number;
  /** 방금 틀리게 눌린 조각 — 흔들림 연출용. 다음 탭에서 지워진다. */
  shakeId: string | null;
}

/** FNV-1a — `selectAppendixWords`와 같은 방식(같은 결정론 계약). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 🔴 **다섯 낱말 전부가 판이 된다**(편집장 결정 2026-08-06).
 *
 * 종전엔 이 함수(`stackTargetFor`)가 세트에서 **낱말 하나**만 골랐다 — 3음절 이상 중 가장
 * 짧은 것. 그래서 이 장만 문항이 하나였고, 편집장 실측에서 "하나만 되고 그다음 건 안 되더라"로
 * 보고됐다. 다른 장이 전부 다섯 문항인데 여기만 하나면 "다섯 낱말의 여정"이 3장에서 끊긴다.
 *
 * 이제 순서는 **세트 순서 그대로**다(슬롯 1·2의 문항 순서와 같다 — 모은 낱말 다섯 칸이
 * 세 장에서 같은 자리를 가리켜야 한다).
 *
 * ⚠️ **음절이 전부 같은 낱말**(`쿵쿵쿵`류)은 순서라는 게 없어서 아무 조각이나 맞는다.
 *    빼지 않는다 — 다섯을 다 세우는 것이 이 장의 약속이고, 벌이 없는 판에서 쉬운 낱말 하나는
 *    **쉬어 가는 칸**이지 결함이 아니다(종전엔 이 이유로 그런 낱말을 통째로 배제했다).
 * ⚠️ 2음절도 판이 된다 — 조각 둘의 순서도 4세에게는 순서다(`shuffle`이 원래 순서를 막는다).
 */
export function stackWordsFor(set: AppendixWordSet): readonly WordEntry[] {
  return set.all.filter((w) => w.syllables.length >= 2);
}

/**
 * 조각을 결정론으로 섞는다.
 *
 * ⚠️ **원래 순서 그대로면 게임이 아니다.** 그래서 섞되, 섞인 결과가 원래 순서와 같으면
 * 한 칸 회전시킨다 — 아이가 왼쪽부터 그냥 누르면 되는 판이 나오지 않게.
 */
function shuffle(syllables: readonly string[], seed: string): StackPiece[] {
  const idx = syllables.map((_, i) => i);
  // 해시 기반 Fisher-Yates — 각 단계의 난수를 seed+i로 뽑는다.
  for (let i = idx.length - 1; i > 0; i--) {
    const j = hash(`${seed}#${i}`) % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const same = idx.every((v, i) => v === i);
  const order = same ? [...idx.slice(1), idx[0]] : idx;
  return order.map((origin) => ({
    id: `p${origin}`,
    syllable: syllables[origin],
    placed: false,
  }));
}

/** 낱말 하나로 판을 세운다. 씨앗에 낱말 id를 섞어 **낱말마다 다른 배치**가 나오게 한다. */
export function initStackFor(word: WordEntry, seed: string): StackState {
  return { word, pieces: shuffle(word.syllables, `${seed}/${word.id}`), filled: 0, shakeId: null };
}

/** 세트의 n번째 판. 범위를 벗어나면 null(마지막 낱말을 세우면 그 장이 끝난다). */
export function initStackAt(set: AppendixWordSet, seed: string, index: number): StackState | null {
  const word = stackWordsFor(set)[index];
  return word ? initStackFor(word, seed) : null;
}

/**
 * 조각 하나를 탭한다.
 *
 * 맞으면 그 조각이 놓이고 다음 칸이 열린다. 틀리면 **아무것도 잃지 않고** 흔들림만 남는다 —
 * 진행 칸이 깎이지도, 판이 초기화되지도 않는다(벌 금지).
 *
 * ⚠️ 같은 음절이 여러 개면(씩씩하게) **탭한 그 조각**이 놓인다. 값으로 찾으면 엉뚱한 조각이
 *    사라져 화면과 손이 어긋난다.
 */
export function tapPiece(state: StackState, pieceId: string): StackState {
  if (isStackDone(state)) return state;
  const piece = state.pieces.find((p) => p.id === pieceId);
  if (!piece || piece.placed) return state;
  const want = state.word.syllables[state.filled];
  if (piece.syllable !== want) return { ...state, shakeId: pieceId };
  return {
    ...state,
    pieces: state.pieces.map((p) => (p.id === pieceId ? { ...p, placed: true } : p)),
    filled: state.filled + 1,
    shakeId: null,
  };
}

export function isStackDone(state: StackState): boolean {
  return state.filled >= state.word.syllables.length;
}

/** 채워진 칸의 글자들 — 렌더가 빈칸 줄을 그릴 때 쓴다. */
export function filledSyllables(state: StackState): string[] {
  return state.word.syllables.slice(0, state.filled);
}
