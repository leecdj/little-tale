/**
 * bubbleSplit — 버블 텍스트를 문장 단위로 분할 (순수, node:test)
 *
 * 배경(2026-07-11 청음): 한 버블에 여러 문장이 들어가면 TTS가 쉼 없이 이어 말해
 * 듣기 나쁨 → "버블당 1문장" 구조로. 저작 문구를 고치지 않고 서버가 조립 시점에
 * 쪼갠다 — 문구를 나중에 수정해도 자동 적용, TTS 캐시도 문장 단위라 공유율 ↑.
 *
 * 규칙: 문장 종결(. ! ? …, 닫는 따옴표 포함) 뒤 공백에서 분할(lookbehind).
 * 인용 연결어(하고/라고…)는 앞 문장에 병합, 글자 없는 기호 파편도 이웃에 병합.
 */

const SENTENCE_BOUNDARY = /(?<=[.!?…]["”’』」]?)\s+/;
const HAS_LETTER = /[가-힣a-zA-Z]/;
const QUOTE_TAIL = /^(하고|라고|하며|라며|하니|물으니|부르니)/; // 인용 뒤 연결어 — 앞 문장과 한 호흡

export function splitBubbleSentences(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  const parts = t
    .split(SENTENCE_BOUNDARY)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const out: string[] = [];
  for (const s of parts) {
    if (out.length > 0 && QUOTE_TAIL.test(s)) {
      out[out.length - 1] = `${out[out.length - 1]} ${s}`;
    } else if (!HAS_LETTER.test(s) && out.length > 0) {
      out[out.length - 1] = `${out[out.length - 1]} ${s}`; // 기호-만 파편은 앞 문장에
    } else if (out.length > 0 && !HAS_LETTER.test(out[out.length - 1])) {
      out[out.length - 1] = `${out[out.length - 1]} ${s}`; // 앞이 기호-만이면 흡수
    } else {
      out.push(s);
    }
  }
  return out.length > 0 ? out : [t];
}

/**
 * 문장 분할 후 정확히 2묶음으로 합친다 — 3문장이면 2+1(앞쪽에 더 배분).
 * 1~2문장은 그대로 통과. 사용자 확정(2026-07-13): 균형은 앞쪽 우선.
 */
export function splitIntoBalancedPair(text: string): string[] {
  const sentences = splitBubbleSentences(text);
  if (sentences.length <= 2) return sentences;
  const mid = Math.ceil(sentences.length / 2);
  return [sentences.slice(0, mid).join(" "), sentences.slice(mid).join(" ")];
}
