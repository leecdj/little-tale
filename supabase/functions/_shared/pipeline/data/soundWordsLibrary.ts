/**
 * 한국어 의성어/의태어 라이브러리
 * Sprint 2.3 — soundWordEnricher.ts에서 활용
 *
 * 카테고리:
 *   - movement: 움직임 (살랑살랑, 폴짝, 두근두근)
 *   - nature: 자연 (보슬보슬, 솨아, 휘잉)
 *   - emotion: 감정 (벅찬, 뭉클, 따뜻한)
 *   - objects: 사물 (뽀송뽀송, 반짝, 톡톡)
 */

export const SOUND_WORDS = {
  movement: {
    soft: ['살금살금', '살랑살랑', '폴짝', '깡총', '톡톡', '서서히'],
    excited: ['두근두근', '쿵쿵', '신나게', '깡충깡충', '뛰뛰'],
    careful: ['조심조심', '천천히', '한 발씩', '가만히'],
  },
  nature: {
    wind: ['솨아', '휘이잉', '살랑', '쏴아', '바스락'],
    water: ['졸졸', '쫄쫄', '찰랑', '주룩주룩', '똑똑'],
    bird: ['짹짹', '쪼롱쪼롱', '구구', '재잘재잘'],
    leaves: ['바스락', '사각사각', '서걱서걱'],
  },
  emotion: {
    happy: ['벅찬', '뭉클', '두근두근', '환한', '활짝'],
    cozy: ['따뜻한', '포근한', '훈훈한', '아늑한'],
    scared: ['덜덜', '두근두근', '오싹', '쿵'],
    surprise: ['깜짝', '와아', '어머나'],
  },
  objects: {
    sparkle: ['반짝', '반짝반짝', '빛나는', '눈부신'],
    soft: ['뽀송뽀송', '폭신', '말랑말랑', '보드라운'],
    sweet: ['달콤', '향긋한', '톡톡', '쫀득쫀득'],
  },
} as const;

export type SoundCategory = 'movement' | 'nature' | 'emotion' | 'objects';

/**
 * 카테고리에서 의성어 랜덤 추출
 */
export function getSoundWord(
  category: SoundCategory,
  subCategory?: string,
): string {
  const categoryWords = SOUND_WORDS[category] as Record<string, readonly string[]>;
  if (!categoryWords) return '';

  if (subCategory && categoryWords[subCategory]) {
    const words = categoryWords[subCategory];
    return words[Math.floor(Math.random() * words.length)];
  }

  const allWords = Object.values(categoryWords).flat();
  return allWords[Math.floor(Math.random() * allWords.length)];
}
