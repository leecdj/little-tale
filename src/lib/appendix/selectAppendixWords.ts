import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";
import { distinctiveWordsFor, universalWords } from "./wordDictionary.ts";
import { enDistinctiveWordsFor, EN_UNIVERSAL } from "./wordDictionaryEn.ts";
import { isPlayableRime } from "./rimeBank.ts";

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
  /**
   * 책 언어. 없거나 "ko"면 한국어 사전.
   *
   * ⚠️ **그 언어 사전이 없으면 조용히 한국어로 떨어진다** — 본문 폴백과 같은 규칙이다
   * (`companionBook.ts`의 langFallback). 부록만 빈 채로 두면 책이 반쪽이 되고,
   * 한국어라도 있는 편이 낫다는 판단이다. 어느 쪽으로 떨어졌는지는
   * `appendixWordLanguage()`가 말해 주므로 화면이 그에 맞춰 문구를 고를 수 있다.
   */
  language?: string;
}): AppendixWordSet | null {
  const { theme, background, branch } = input;
  const useEn = isEnglishSet(theme, background, branch as 0 | 1, input.language);
  const distinctivePool = useEn
    ? enDistinctiveWordsFor(theme, background, branch as 0 | 1)
    : distinctiveWordsFor(theme, background, branch as 0 | 1);
  const universalPool = useEn ? EN_UNIVERSAL : universalWords();
  if (distinctivePool.length < DISTINCTIVE_COUNT) return null;
  if (universalPool.length < UNIVERSAL_COUNT) return null;

  const key = `${theme}/${background}/${branch}`;
  const distinctive = pick(distinctivePool, DISTINCTIVE_COUNT, key);
  let universal = pick(universalPool, UNIVERSAL_COUNT, `${key}#u`);

  /**
   * 🔴 **영어 책은 다섯 중 하나가 반드시 운을 가져야 한다** — 3장이 운 놀이이기 때문이다.
   *
   * 선택기는 해시로 뽑을 뿐 운을 모른다. 한국어는 데이터가 보장한다(U9 — 경로당 3음절+ 낱말
   * 3개, 48경로 전부). 영어는 운 있는 낱말이 절반쯤이라 **운 없는 다섯이 실제로 나왔다**
   * (포근한 침대 분기 B: eye·soft·special·count·excited → 3장이 통째로 사라진다).
   *
   * 그래서 그럴 때만 **범용 하나를 운 있는 것으로 바꾼다.** 고유어는 안 건드린다 —
   * 그 책의 낱말이라 바꾸면 «이 책에서 나온 낱말»이 거짓이 된다. 범용은 어느 책에나
   * 실릴 수 있는 자리라 바꿔도 그 약속이 안 깨진다.
   * 교체 대상도 해시로 고르므로 결정론은 그대로다(불변식 5).
   */
  if (useEn && ![...distinctive, ...universal].some((w) => isPlayableRime(w.rime))) {
    const playable = universalPool.filter((w) => isPlayableRime(w.rime));
    if (playable.length) {
      const swap = pick(playable, 1, `${key}#rime`)[0];
      if (!universal.some((u) => u.id === swap.id)) universal = [universal[0], swap];
    }
  }
  return { distinctive, universal, all: [...distinctive, ...universal] };
}

/**
 * 이 (테마·배경·분기)에 **영어 낱말이 실제로 있는가.**
 *
 * 언어만 보고 정하면 안 된다 — 영어 책이어도 그 테마 사전이 아직 없으면
 * 고유어 풀이 3개 미만이라 `selectAppendixWords`가 null을 내고 **부록이 통째로 사라진다**.
 * 그래서 «영어를 골랐다»가 아니라 «영어로 낼 수 있다»를 묻는다.
 */
function isEnglishSet(theme: string, background: string, branch: 0 | 1, language?: string): boolean {
  if (!language || language === "ko") return false;
  return enDistinctiveWordsFor(theme, background, branch).length >= DISTINCTIVE_COUNT
    && EN_UNIVERSAL.length >= UNIVERSAL_COUNT;
}

/** 부록이 실제로 어느 언어로 나가는가 — 화면 문구가 이걸 보고 고른다. */
export function appendixWordLanguage(input: {
  theme: string; background: string; branch: number; language?: string;
}): "ko" | "en" {
  return isEnglishSet(input.theme, input.background, input.branch as 0 | 1, input.language) ? "en" : "ko";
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
