/**
 * romanizeKorean.ts — 아이가 지은 이름을 **소리 그대로** 로마자로 옮긴다.
 *
 * ## 왜 번역이 아니라 음역인가 (편집장 확정 2026-08-22)
 * 주인공 이름은 **아이가 직접 지은 것**이다. 「별이」를 「Star」로 옮기면 아이가 만든 캐릭터가
 * 다른 캐릭터가 된다 — 그건 번역이 아니라 교체다. 그래서 뜻이 아니라 **소리**를 옮긴다.
 *
 * 그런데 한글을 그대로 두면 영어 책에서 두 가지가 깨진다:
 *   ① 영어권 독자가 못 읽는다(부모가 소리 내어 읽어 주는 책이다)
 *   ② **영어 TTS가 못 읽는다** — 낭독이 그 자리에서 끊기거나 엉뚱하게 발음한다. 이게 결정적이다.
 *
 * ## 규칙
 * 국어의 로마자 표기법(개정)을 **이름에 필요한 만큼** 구현한다. 음운 변동(자음동화·구개음화)은
 * 넣지 않는다 — 이름은 표기대로 읽어 주는 편이 아이·부모에게 예측 가능하고, 규칙을 늘리면
 * 「별이」가 「Byeori」가 되는 식으로 **아이가 쓴 글자에서 멀어진다**.
 * 한글이 아닌 이름(영문·숫자)은 손대지 않는다.
 */

/** 초성 19 — 표기법 기준. */
const LEAD = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
/** 중성 21. */
const VOWEL = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo",
  "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
/** 종성 28(첫 칸은 받침 없음). 받침은 대표음으로 적는다. */
const TAIL = ["", "k", "k", "k", "n", "n", "n", "t", "l", "l", "l", "l", "l", "l", "l", "l",
  "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];

const BASE = 0xac00;
const LAST = 0xd7a3;

/**
 * 한글 이름 → 로마자. 음절 단위로 초성·중성·종성을 풀어 옮기고 첫 글자만 대문자로 만든다.
 * 한글이 하나도 없으면 원문 그대로 돌려준다(이미 영문 이름인 경우).
 */
export function romanizeKorean(name: string): string {
  const src = (name ?? "").trim();
  if (!src || !/[가-힣]/.test(src)) return src;

  let out = "";
  for (const ch of src) {
    const code = ch.charCodeAt(0);
    if (code < BASE || code > LAST) { out += ch; continue; }
    const i = code - BASE;
    out += LEAD[Math.floor(i / 588)] + VOWEL[Math.floor((i % 588) / 28)] + TAIL[i % 28];
  }
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** 책 언어에 맞는 이름 표기. 한국어 책은 아이가 쓴 글자를 **그대로** 쓴다. */
export function nameForBookLanguage(name: string, language: string | undefined): string {
  if (!language || language === "ko") return name;
  // ja·zh는 로마자가 자연스럽지 않다 — 그 언어 저작을 열 때 표기법을 따로 정한다.
  // 지금 열려 있는 것은 en뿐이므로 그때까지는 로마자로 둔다(한글보다는 읽힌다).
  return romanizeKorean(name);
}
