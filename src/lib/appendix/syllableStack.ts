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
 * 목표 낱말 고르기 — 세트에서 **3음절 이상 중 가장 짧은 것**.
 *
 * 3음절 하한: 2음절은 조각이 둘뿐이라 순서를 알아낼 것이 없다(U9가 경로당 3개 이상을 보장한다).
 * 가장 짧은 것: 5음절(`네잎클로버`·`두발자전거`)은 4~5세에게 길다 — 첫 경험은 짧은 쪽이 낫다.
 * 동점이면 id 사전순으로 끊는다(결정론).
 *
 * ⚠️ **음절이 전부 같은 낱말은 뺀다**(`짝짝짝`·`쿵쿵쿵`류 — 테스트가 잡았다, 2026-08-04).
 *    조각 셋이 똑같으면 아무거나 눌러도 맞아서 **순서라는 게 아예 없다.** 게임이 아니라
 *    버튼 누르기 반복이 되고, 그건 `game-design` 스킬의 금지 항목이다.
 *    (의성어가 많은 사전이라 이런 낱말이 실제로 있다 — 48경로 중 2곳에서 뽑혔다.)
 */
export function stackTargetFor(set: AppendixWordSet): WordEntry | null {
  const long = set.all.filter(
    (w) => w.syllables.length >= 3 && new Set(w.syllables).size >= 2,
  );
  if (long.length === 0) return null;
  return long.reduce((best, w) => {
    if (w.syllables.length !== best.syllables.length) {
      return w.syllables.length < best.syllables.length ? w : best;
    }
    return w.id < best.id ? w : best;
  });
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

export function initStack(set: AppendixWordSet, seed: string): StackState | null {
  const word = stackTargetFor(set);
  if (!word) return null;
  return { word, pieces: shuffle(word.syllables, `${seed}/${word.id}`), filled: 0, shakeId: null };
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
