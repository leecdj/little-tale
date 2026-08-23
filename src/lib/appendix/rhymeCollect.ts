import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";
import { isPlayableRime, rimeFamily, RIME_BANK } from "./rimeBank.ts";

/**
 * rhymeCollect.ts — 영어 부록 **3장(운 맞는 낱말 모으기)** 의 규칙.
 *
 * ## 아이가 하는 일
 * 그 책의 낱말 하나가 «오늘의 소리»로 선다(`hop`). 판에 낱말들이 흩어져 있고,
 * 그중 **끝소리가 같은 것만** 모은다(`top` `pop` `stop` `shop`). 다 모으면 판이 끝난다.
 * 조각을 맞추는 놀이가 아니라 **수집**이다 — 편집장이 그 점을 보고 골랐다.
 *
 * ## 왜 «맞히기»가 아니라 «모으기»인가
 * 한국어 3장(글자 쌓기)은 순서를 틀리면 조각이 튕긴다 — 정답이 하나뿐인 놀이다.
 * 4~8세 마지막 장을 «지는 판»으로 만들지 않는다는 규율이 이 부록에 이미 있고
 * (슬롯 4가 인출 시험에서 심부름으로 바뀐 이유, `appendixJourney.ts`),
 * 모으기는 **틀려도 잃는 것이 없다** — 아닌 것을 누르면 제자리로 돌아갈 뿐이다.
 *
 * ## 결정론 (불변식 5)
 * 같은 책이면 늘 같은 판이다. `Math.random`을 쓰지 않는다 — 아이가 다시 열었을 때
 * 판이 달라지면 «어제 모은 것»이 사라진 것처럼 느낀다.
 */

/** 판 하나. `answer`를 다 모으면 끝난다. */
export interface RhymeRound {
  /** 오늘의 소리 — 그 책의 낱말 중 운 가족이 있는 것. */
  anchor: WordEntry;
  /** 운 어미(`"op"`). 화면이 `— op`로 보여 준다. */
  rime: string;
  /** 판에 흩어 놓을 낱말 전부(정답 + 미끼), 결정론으로 섞인 순서. */
  board: readonly string[];
  /** 모아야 하는 것. board의 부분집합이다. */
  answer: readonly string[];
}

/** 문자열 → 안정 해시. 선택기와 같은 것을 쓴다(불변식 5). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** 결정론 섞기 — 같은 씨앗이면 늘 같은 순서. */
function shuffle<T>(arr: readonly T[], seed: string): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = hash(`${seed}#${i}`) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 그 책의 낱말 중 **운 놀이가 되는 것**. 순서는 세트 순서를 따른다(고유어 먼저). */
export function playableWords(set: AppendixWordSet): WordEntry[] {
  return set.all.filter((w) => isPlayableRime(w.rime));
}

/**
 * 판을 만든다. 놀 수 있는 낱말이 하나도 없으면 **null** — 화면이 3장을 건너뛴다.
 *
 * ⚠️ 조용히 빈 판을 내면 아이가 «아무것도 못 모으는 장»을 만난다.
 *    범용 낱말 여섯 중 여섯이 운을 가지므로(`wordDictionaryEn.ts`) 실제로는 늘 선다 —
 *    null은 사전을 잘못 늘렸을 때를 위한 안전망이다.
 */
export function buildRhymeRound(set: AppendixWordSet, seed: string, index = 0): RhymeRound | null {
  const playable = playableWords(set);
  if (playable.length === 0) return null;
  const anchor = playable[index % playable.length];
  const rime = anchor.rime!;

  // 정답 = 그 가족에서 anchor를 뺀 것. 넷 이상 보장은 isPlayableRime이 한다.
  const family = rimeFamily(rime).filter((w) => w.toLowerCase() !== anchor.word.toLowerCase());
  const answer = family.slice(0, 4);

  /**
   * 미끼는 **다른 가족에서** 가져온다. 아이가 «끝소리»를 보게 하려면 미끼도 진짜 낱말이어야
   * 한다 — 아무 낱말이나 섞으면 «못 보던 것 = 오답»이라는 다른 규칙을 배운다.
   * 그 책의 다른 낱말을 먼저 쓰고(아는 낱말이라 읽는 부담이 없다), 모자라면 은행에서 채운다.
   */
  const others = set.all
    .filter((w) => w.id !== anchor.id && w.rime !== rime)
    .map((w) => w.word);
  const bankLures = Object.entries(RIME_BANK)
    .filter(([r]) => r !== rime)
    .flatMap(([, ws]) => ws.slice(0, 1));
  const lures: string[] = [];
  for (const w of [...others, ...shuffle(bankLures, `${seed}#lure`)]) {
    if (lures.length >= 3) break;
    const lw = w.toLowerCase();
    if (lw === anchor.word.toLowerCase()) continue;
    if (answer.some((a) => a.toLowerCase() === lw)) continue;   // 정답을 미끼로 두면 판이 거짓말한다
    if (lw.endsWith(rime)) continue;                            // 다른 가족인데 어미가 같은 것
    if (lures.some((x) => x.toLowerCase() === lw)) continue;
    lures.push(w);
  }

  return { anchor, rime, answer, board: shuffle([...answer, ...lures], `${seed}#board`) };
}

/** 이 낱말이 오늘의 가족인가. 대소문자를 안 가린다(화면이 대문자로 그릴 수 있다). */
export function isRhymeMatch(word: string, rime: string): boolean {
  return word.toLowerCase().endsWith(rime.toLowerCase());
}

/** 다 모았는가. */
export function isRoundDone(round: RhymeRound, collected: readonly string[]): boolean {
  return round.answer.every((a) => collected.some((c) => c.toLowerCase() === a.toLowerCase()));
}
