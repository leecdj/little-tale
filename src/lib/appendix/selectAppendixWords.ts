import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";
import { distinctiveWordsFor } from "./wordDictionary.ts";
import { enDistinctiveWordsFor, EN_UNIVERSAL } from "./wordDictionaryEn.ts";
import { isPlayableRime } from "./rimeBank.ts";

/** 한 권이 아이에게 주는 낱말 수. 스펙 D11. */
const WORD_COUNT = 5;

/**
 * **영어만 「범용」 칸을 남긴다.**
 *
 * 한국어는 2026-09-01에 이 칸을 없앴다(편집장 회신 「안 A′ 이관」). 「어느 책에나 있는
 * 낱말」이라는 가정이 재저작을 못 넘겼고 — 48권 «전부»에 있는 표제어는 「그때」 하나
 * (불용어)였다 — 그 결과 라이브에서 아이가 받는 5낱말 중 24%가 그 책에 없었다.
 * 지금은 사전이 그 낱말들을 «나오는 배경 풀에만» 꽂으므로 다섯 개 전부가 그 책 낱말이다.
 *
 * 영어는 아직 3테마뿐이고 3장이 **운(rhyme) 놀이**라 범용 풀에서 운을 빌려 오는 보정이
 * 걸려 있다(아래). 그 설계를 함께 갈아엎지 않으려고 현행 3+2를 유지한다 — 영어 부록은
 * 별도 축이다(편집장 회신 ③ 「한국어 먼저」).
 */
const EN_UNIVERSAL_COUNT = 0;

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

/**
 * 풀에서 n개를 결정론으로 고른다. 시작점을 seed로 옮기고 일정 보폭으로 건너뛴다.
 *
 * 🔴 **풀이 1개면 보폭을 계산하지 않고 바로 낸다** — 안 그러면 `% (pool.length - 1)`이 `% 0`이라
 *    `step`이 `NaN`이 되고, 아래 `gcd(NaN, 1)`이 base case에 영영 안 닿아 **무한 재귀로 죽는다**
 *    (`RangeError: Maximum call stack size exceeded`). 예전엔 풀이 늘 고정 크기라 이 입력이
 *    올 수 없었는데, `prose` 필터를 넣으면서 **풀 크기가 내용에 따라 줄게 되어** 처음으로
 *    도달 가능해졌다(검수 2026-09-01 — 영어 `family/포근한 침대` 분기 B에서 실제 재현).
 *    호출부마다 막지 않고 여기서 막는다. 공유 유틸이 안전해야 다음 호출부도 안전하다.
 */
function pick(pool: WordEntry[], n: number, seed: string): WordEntry[] {
  if (pool.length === 0 || n <= 0) return [];
  if (pool.length === 1) return n >= 1 ? [pool[0]] : [];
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
  /**
   * 🔴 **그 책의 본문 전문**(있으면). 주면 «그 책에 실제로 나오는 낱말»만 남긴다.
   *
   * 왜 필요한가: 런타임은 **분기를 모른다** — `stories` row에 분기가 없어서 호출부가
   * `branch: 0`으로 고정한다. 그런데 분기 A·B는 같은 배경을 쓰면서 산문이 갈라지므로,
   * B 책에 A 낱말이 실린다. 실측(2026-09-01): **B 책 24권 전부**가 어긋났고 낱말의 50%가
   * 그 책에 없었다. 부록은 화면에서 «네 책에서 나온 낱말»이라고 말한다 — 절반이 거짓이었다.
   *
   * 분기를 역판정하는 대신 **책을 직접 읽는다.** 물어야 할 것이 「어느 분기인가」가 아니라
   * 「이 낱말이 이 책에 있는가」이기 때문이다. 분기가 스키마에 생기더라도 이쪽이 더 정확하다.
   *
   * 본문이 없거나(로딩 중·무료 구간) 걸러서 필요한 수가 안 되면 **거르지 않는다** —
   * 낱말이 조금 어긋나는 것보다 부록이 통째로 사라지는 쪽이 나쁘다.
   */
  prose?: string;
}): AppendixWordSet | null {
  const { theme, background, branch } = input;
  const useEn = isEnglishSet(theme, background, branch as 0 | 1, input.language);
  const universalCount = useEn ? EN_UNIVERSAL_COUNT : 0;
  const distinctiveCount = WORD_COUNT - universalCount;

  /** 그 책에 실제로 나오는 것만. 남는 게 모자라면 원래 풀을 그대로 쓴다(위 주석). */
  const inThisBook = (pool: WordEntry[], need: number): WordEntry[] => {
    if (!input.prose) return pool;
    const kept = pool.filter((w) => input.prose!.includes(w.word));
    return kept.length >= need ? kept : pool;
  };

  /**
   * 🔴 **본문을 받으면 «분기»로 좁히지 않는다.** 좁히면 그 책에 있는 낱말이 다섯을 못 채워
   * 필터가 통째로 폴백하고, 결국 그 책에 없는 낱말이 다시 실린다(실측: `adventure/초록 언덕` B).
   * 분기 꼬리표는 «분기를 알 때» 쓰는 근사치이고, 본문이 있으면 **책이 더 정확한 판정자**다.
   */
  const branchPool = (b: 0 | 1) => (useEn
    ? enDistinctiveWordsFor(theme, background, b)
    : distinctiveWordsFor(theme, background, b));
  const bothBranches = [...new Map([...branchPool(0), ...branchPool(1)].map((w) => [w.id, w] as const)).values()];
  const distinctivePool = inThisBook(
    input.prose ? bothBranches : branchPool(branch as 0 | 1),
    distinctiveCount,
  );
  const universalPool = inThisBook(useEn ? EN_UNIVERSAL : [], universalCount);
  if (distinctivePool.length < distinctiveCount) return null;
  if (universalPool.length < universalCount) return null;

  const key = `${theme}/${background}/${branch}`;
  let distinctive = pick(distinctivePool, distinctiveCount, key);
  let universal = pick(universalPool, universalCount, `${key}#u`);

  /**
   * 🔴 **영어 책은 다섯 중 하나가 반드시 운을 가져야 한다** — 3장이 운 놀이이기 때문이다.
   *
   * 선택기는 해시로 뽑을 뿐 운을 모른다. 한국어는 데이터가 보장한다(U9 — 경로당 3음절+ 낱말
   * 3개, 48경로 전부). 영어는 운 있는 낱말이 절반쯤이라 **운 없는 다섯이 실제로 나왔다**
   * (포근한 침대 분기 B: eye·soft·special·count·excited → 3장이 통째로 사라진다).
   *
   * 🔴 **[ADR-0054] 이제 «범용 하나»를 바꾸지 않는다 — 그 칸이 없어졌다.**
   *    종전엔 범용 풀에서 운 있는 것을 끌어왔는데, 그 풀은 «어느 책에나 있겠지»라는 가정이라
   *    **그 책에 없는 낱말이 3장의 재료를 대주고 있었다**(실측: 26경로가 운을 범용어에만
   *    의존했고 그중 10경로는 그 범용어가 그 책에 없었다). 즉 3장이 서 있던 것이
   *    **거짓 재료 위에서였다.**
   *    지금은 `distinctivePool`에서 바꾼다 — 그 풀은 이미 `inThisBook`으로 걸러졌으므로
   *    **바꿔 넣는 낱말도 그 책의 낱말이다.** 못 찾으면 **바꾸지 않는다**(없는 낱말을
   *    지어내느니 3장이 안 서는 편이 정직하다 — 그 자리는 데이터로 닫는다).
   * 교체 대상도 해시로 고르므로 결정론은 그대로다(불변식 5).
   */
  if (useEn && !distinctive.some((w) => isPlayableRime(w.rime))) {
    const playable = distinctivePool.filter(
      (w) => isPlayableRime(w.rime) && !distinctive.some((d) => d.id === w.id),
    );
    if (playable.length) {
      const swap = pick(playable, 1, `${key}#rime`)[0];
      /* 마지막 자리를 내준다 — 앞자리(주인공)는 다른 장들이 이미 가리키고 있다. */
      distinctive = [...distinctive.slice(0, -1), swap];
    }
  }
  /**
   * 🔴 **한국어 3장(조각 게임)은 3음절 이상 낱말 3개가 있어야 성립한다**(U9).
   *
   * 풀에는 충분히 있어도 해시가 짧은 것만 집을 수 있다 — 실측으로 잡혔다(`adventure/시냇가`
   * 분기 B에서 3음절+ 2개). 데이터 쪽에서 «긴 낱말을 더 넣어» 막으려 하면 산문에 없는 말을
   * 지어내게 되므로, 고칠 자리는 사전이 아니라 여기다. 위 운(rime) 보정과 같은 규율이다.
   *
   * 영어는 `syllables`가 비어 있어(한글 음절 단위가 없다) 이 보정을 걸지 않는다 — 영어의
   * 3장은 운 놀이고, 그건 바로 위에서 따로 지킨다.
   */
  const all = useEn
    ? [...distinctive, ...universal]
    : ensureSyllablePlayable([...distinctive, ...universal], distinctivePool, key);
  return { distinctive, universal, all };
}

/** 조각 게임이 요구하는 3음절 이상 낱말 수. */
const SYLLABLE_PLAYABLE_NEED = 3;

/**
 * 3음절+ 가 모자라면 **짧은 낱말을 긴 낱말로 바꾼다.** 바꿔 넣을 후보도 해시로 고르므로
 * 같은 입력이면 영원히 같은 결과다(스펙 불변식 5). 풀에 긴 낱말이 모자라면 있는 만큼만
 * 채우고 조용히 끝낸다 — 그 경우는 사전 쪽 결함이고 `wordDictionary.test.ts`가 잡는다.
 */
function ensureSyllablePlayable(picked: WordEntry[], pool: WordEntry[], key: string): WordEntry[] {
  const isLong = (w: WordEntry) => w.syllables.length >= SYLLABLE_PLAYABLE_NEED;
  if (picked.filter(isLong).length >= SYLLABLE_PLAYABLE_NEED) return picked;

  const out = [...picked];
  const chosen = new Set(out.map((w) => w.id));
  const spare = pick(pool.filter((w) => isLong(w) && !chosen.has(w.id)), pool.length, `${key}#long`);
  let si = 0;
  for (let i = 0; i < out.length && out.filter(isLong).length < SYLLABLE_PLAYABLE_NEED; i++) {
    if (isLong(out[i])) continue;
    const rep = spare[si++];
    if (!rep) break;
    chosen.delete(out[i].id);
    chosen.add(rep.id);
    out[i] = rep;
  }
  return out;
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
  return enDistinctiveWordsFor(theme, background, branch).length >= WORD_COUNT - EN_UNIVERSAL_COUNT
    && EN_UNIVERSAL.length >= EN_UNIVERSAL_COUNT;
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
