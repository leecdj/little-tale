import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";
import { distinctiveWordsFor, universalWords } from "./wordDictionary.ts";

/** 스펙 D11 — 5낱말 = 고유 3 + 범용 2 */
const DISTINCTIVE_COUNT = 3;
const UNIVERSAL_COUNT = 2;

/**
 * 문자열 → 안정 해시. `Math.random` 없이 "골고루 흩어진 결정론"을 만든다.
 * (같은 입력이면 영원히 같은 값 — 스펙 불변식 5.)
 */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** 풀에서 n개를 결정론으로 고른다. 시작점을 seed로 옮기고 일정 보폭으로 건너뛴다. */
function pick(pool: WordEntry[], n: number, seed: string): WordEntry[] {
  if (pool.length === 0 || n <= 0) return [];
  const take = Math.min(n, pool.length);
  const start = hash(seed) % pool.length;
  // 보폭이 풀 크기와 서로소가 아니면 같은 항목을 다시 밟아 중복이 난다. 이 루프를 지우지 말 것.
  let step = (hash(`${seed}#step`) % (pool.length - 1)) + 1;
  while (gcd(step, pool.length) !== 1) step = (step % (pool.length - 1)) + 1;
  const out: WordEntry[] = [];
  for (let i = 0; i < take; i++) out.push(pool[(start + i * step) % pool.length]);
  return out;
}

/**
 * 그 책의 목표 낱말 5개.
 *
 * ⚠️ 분기 A·B는 **같은 배경을 공유**하므로 같은 고유어 풀에서 뽑는다.
 *    seed에 branch를 넣어 시작점을 옮겨야 두 권이 같은 3개가 되지 않는다.
 *
 * 미저작 테마·배경이면 **null**을 낸다 — 빈 세트를 조용히 내면 부록이
 * 낱말 0개로 렌더돼 무엇이 잘못됐는지 안 보인다.
 */
export function selectAppendixWords(input: {
  theme: string;
  background: string;
  branch: number;
}): AppendixWordSet | null {
  const { theme, background, branch } = input;
  const distinctivePool = distinctiveWordsFor(theme, background, branch as 0 | 1);
  const universalPool = universalWords();
  if (distinctivePool.length < DISTINCTIVE_COUNT) return null;
  if (universalPool.length < UNIVERSAL_COUNT) return null;

  const key = `${theme}/${background}/${branch}`;
  const distinctive = pick(distinctivePool, DISTINCTIVE_COUNT, key);
  const universal = pick(universalPool, UNIVERSAL_COUNT, `${key}#u`);
  return { distinctive, universal, all: [...distinctive, ...universal] };
}

/**
 * `factPack`에서 배경을 꺼낸다.
 * 근거: `companionBook.ts:359` `keyLocations: [state.background]`.
 */
export function backgroundFromFactPack(
  factPack: { keyLocations?: unknown } | null | undefined,
): string | null {
  const loc = factPack?.keyLocations;
  if (!Array.isArray(loc) || loc.length === 0) return null;
  const first = loc[0];
  return typeof first === "string" && first.length > 0 ? first : null;
}
