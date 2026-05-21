/**
 * koreanRhythm.ts
 * ─────────
 * 한국어 동화책 리듬 패턴 라이브러리
 * Sprint 2.4
 *
 * 영감: 한국 베스트셀러 그림책의 자연스러운 운율
 * - 《달님 안녕》 (하야시 아키코) — 짧은 반복 리듬
 * - 《구름빵》 (백희나) — 짝수 반복 + 의성어
 * - 《강아지 똥》 (권정생) — 부드러운 4-4 운율
 * - 《마음의 집》 (김희경) — 사색적 호흡
 */

// ─── 한국어 운율 패턴 ────────────

/**
 * 음절 리듬 패턴 (4-6세 Sprout가 더 적극 활용)
 * 한국어는 3-3, 4-4, 5-5 같은 짝수 음절 반복이 자연스러움
 */
export const SYLLABLE_RHYTHM = {
  // 3-3 패턴 (가장 단순, Sprout 최적)
  threeThree: [
    '살랑살랑',
    '톡톡 톡톡',
    '하늘 하늘',
    '두근 두근',
  ],

  // 4-4 패턴 (가장 흔한 동화 리듬)
  fourFour: [
    '반짝반짝 빛났어요',
    '폴짝폴짝 뛰었어요',
    '두근두근 떨렸어요',
    '살랑살랑 흔들렸어요',
  ],

  // 5-5 패턴 (Strong, 더 깊은 리듬)
  fiveFive: [
    '바람이 살랑살랑',
    '햇살이 따사로워',
    '마음이 따뜻해져',
  ],
} as const;

// ─── 문장 종결 패턴 ──────────────

/**
 * 한국어 동화책 종결 표현
 * 톤별로 분류
 */
export const SENTENCE_ENDINGS = {
  // 평온/일상 (Phase A, F)
  calm: [
    '~었어요',
    '~았어요',
    '~예요',
    '~이에요',
    '~지요',
  ],

  // 의문/탐색 (Phase B, C)
  question: [
    '~까요?',
    '~지요?',
    '~을까?',
    '~일까요?',
  ],

  // 감탄/놀람 (Phase D)
  exclamation: [
    '~었답니다!',
    '~예요!',
    '~지요!',
    '~군요!',
  ],

  // 마무리 (Phase F, Page 20)
  conclusion: [
    '~ 살았답니다',
    '~ 알게 되었어요',
    '~ 그 후로도',
    '~ 그날 이후',
  ],
} as const;

// ─── 전환어/연결어 ──────────────

/**
 * 페이지 간 흐름 연결어
 * Strong 레벨에서 더 적극 활용
 */
export const TRANSITION_WORDS = {
  // 시간 전환
  time: [
    '어느 날',
    '그날 밤',
    '다음 날 아침',
    '한참 시간이 흘러',
    '잠시 후',
  ],

  // 인과 연결
  causal: [
    '왜냐하면',
    '그래서',
    '그러자',
    '바로 그때',
  ],

  // 대조/반전
  contrast: [
    '하지만',
    '그런데',
    '그러나',
    '그럼에도',
  ],

  // 추가
  addition: [
    '그리고',
    '또한',
    '게다가',
    '심지어',
  ],
} as const;

// ─── 음절 카운트 헬퍼 ────────────

/**
 * 한국어 텍스트의 음절 수 계산
 * (대략적 — 띄어쓰기 무시)
 */
export function countSyllables(text: string): number {
  const koreanOnly = text.replace(/[^가-힣]/g, '');
  return koreanOnly.length;
}

/**
 * 문장이 리듬감 있는지 검증
 * (음절 수가 짝수 + 적당한 길이)
 */
export function hasRhythm(sentence: string): boolean {
  const syllables = countSyllables(sentence);
  return syllables >= 5 && syllables <= 15 && syllables % 2 === 0;
}

// ─── 리듬 검증 ────────────────

export interface RhythmCheckResult {
  syllableCount: number;
  hasRhythm: boolean;
  detectedPattern?: string;
}

/**
 * 페이지 storyText의 리듬 분석
 */
export function analyzeRhythm(storyText: string): RhythmCheckResult {
  const sentences = storyText.split(/[.!?]/).filter(s => s.trim().length > 0);
  const totalSyllables = sentences.reduce((sum, s) => sum + countSyllables(s), 0);
  const avgSyllables = sentences.length > 0 ? totalSyllables / sentences.length : 0;

  let detectedPattern: string | undefined;
  if (Math.abs(avgSyllables - 6) < 1) detectedPattern = '3-3';
  else if (Math.abs(avgSyllables - 8) < 1) detectedPattern = '4-4';
  else if (Math.abs(avgSyllables - 10) < 1) detectedPattern = '5-5';

  return {
    syllableCount: totalSyllables,
    hasRhythm: detectedPattern !== undefined,
    detectedPattern,
  };
}
