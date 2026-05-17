/**
 * Korean Grammar Helper — 한국어 받침 자동 처리
 *
 * 한국어 조사는 받침 유무에 따라 달라짐:
 * - 받침 있음 (라온, 별, 봄): 이/은/을/과/아/으로
 * - 받침 없음 (루비, 미카, 나무): 가/는/를/와/야/로
 *
 * 잘못된 예: "루비이 살았어요" (X) → "루비가 살았어요" (O)
 *           "라온가 걸었어요" (X) → "라온이 걸었어요" (O)
 */

/**
 * 한글 음절의 받침(종성) 여부 검사.
 *
 * 한글 음절 유니코드 범위: 0xAC00 (가) ~ 0xD7A3 (힣).
 * 음절 코드 = 0xAC00 + (초성 × 21 × 28) + (중성 × 28) + 종성.
 * (음절 - 0xAC00) % 28 = 종성 인덱스 (0이면 받침 없음).
 */
function hasJongseong(text: string): boolean {
  if (!text || text.length === 0) return false;

  const lastChar = text[text.length - 1];
  const code = lastChar.charCodeAt(0);

  // 한글 음절 범위 외 (영문/숫자/한자 등): 받침 없음으로 처리
  if (code < 0xAC00 || code > 0xD7A3) {
    return false;
  }

  return (code - 0xAC00) % 28 !== 0;
}

/**
 * 이름 + 조사 자동 결합 (저수준 helper).
 *
 * @example
 * withJosa("루비", "이", "가")  // "루비가"
 * withJosa("라온", "이", "가")  // "라온이"
 */
export function withJosa(name: string, ifFinal: string, ifNoFinal: string): string {
  return name + (hasJongseong(name) ? ifFinal : ifNoFinal);
}

/** 자주 쓰는 조사 helper 모음 (사용 편의) */
export const josa = {
  /** 주격: 이/가 ("루비가 갔어요") */
  iGa: (name: string) => withJosa(name, '이', '가'),
  /** 보조사: 은/는 ("루비는 행복했어요") */
  eunNeun: (name: string) => withJosa(name, '은', '는'),
  /** 목적격: 을/를 ("루비를 만났어요") */
  eulReul: (name: string) => withJosa(name, '을', '를'),
  /** 함께: 과/와 ("루비와 함께") */
  gwaWa: (name: string) => withJosa(name, '과', '와'),
  /** 호격: 아/야 ("루비야!") */
  aYa: (name: string) => withJosa(name, '아', '야'),
  /** 도구/방향: 으로/로 ("루비로 변했어요") */
  euroRo: (name: string) => withJosa(name, '으로', '로'),
};

/**
 * 토큰 기반 자동 치환.
 *
 * THEME_CONFIG.openingPatterns 등에 사용된 토큰을 한국어 받침에 맞게 치환:
 * - {name}{이가} → "루비가" / "라온이"
 * - {name}{은는} → "루비는" / "라온은"
 * - {name}{을를} → "루비를" / "라온을"
 * - {name}{과와} → "루비와" / "라온과"
 * - {name}{아야} → "루비야!" / "라온아!"
 * - {name}{으로로} → "루비로" / "라온으로"
 * - {name} (단독)도 치환
 *
 * @example
 * applyKoreanJosa(
 *   "옛날 옛날, 호기심 많은 {name}{이가} 살고 있었어요",
 *   "루비"
 * )  // "옛날 옛날, 호기심 많은 루비가 살고 있었어요"
 */
export function applyKoreanJosa(template: string, name: string): string {
  if (!template || !name) return template;

  return template
    .replace(/\{name\}\{이가\}/g, josa.iGa(name))
    .replace(/\{name\}\{은는\}/g, josa.eunNeun(name))
    .replace(/\{name\}\{을를\}/g, josa.eulReul(name))
    .replace(/\{name\}\{과와\}/g, josa.gwaWa(name))
    .replace(/\{name\}\{아야\}/g, josa.aYa(name))
    .replace(/\{name\}\{으로로\}/g, josa.euroRo(name))
    .replace(/\{name\}/g, name);
}

/**
 * LLM prompt용 한국어 받침 가이드 텍스트 (재사용).
 *
 * storybook.ts, summary.ts 등의 system prompt에 삽입하여
 * LLM이 한국어 조사를 정확히 사용하도록 유도.
 */
export const KOREAN_JOSA_GUIDE = `
**한국어 받침 규칙 (CRITICAL — 절대 어기지 마):**
한국어 조사는 앞 글자 받침 유무에 따라 달라진다.

받침 있는 이름 (마지막 글자에 자음 받침: 라온, 별, 봄, 햇님):
- 주격: 이 ("라온이 걸었어요")
- 보조: 은 ("라온은 행복했어요")
- 목적: 을 ("라온을 만났어요")
- 함께: 과 ("라온과 함께")
- 호격: 아 ("라온아!")
- 도구: 으로 ("라온으로")

받침 없는 이름 (마지막 글자에 받침 없음: 루비, 미카, 나무):
- 주격: 가 ("루비가 걸었어요")
- 보조: 는 ("루비는 행복했어요")
- 목적: 를 ("루비를 만났어요")
- 함께: 와 ("루비와 함께")
- 호격: 야 ("루비야!")
- 도구: 로 ("루비로")

❌ 금지: "루비이", "라온가", "루비은", "라온는" — 절대 사용 X
✅ 매번 캐릭터 이름의 마지막 글자 받침을 확인하여 정확한 조사 사용
`.trim();
