/**
 * 테마별 무대 넷 — **배경 번호(= variationSeed) 순서**다. 출처 = `supabase/functions/_shared/prompts/companionPalette.ts`의
 * `backgrounds`(서버가 `backgrounds[seed % 4]`로 책 배경을 고른다). 순서가 어긋나면 고른 곳과 다른 책이 나온다 —
 * `questBackgrounds.test.ts`가 두 목록이 같은지 지킨다.
 */
export const QUEST_BACKGROUNDS: Record<string, readonly string[]> = {
  adventure: ['숲속 산책길', '시냇가', '초록 언덕', '깜깜 동굴'],
  magic: ['마법 숲', '마법사 탑', '반짝 연못', '하늘 사탕성'],
  family: ['거실 소파', '고소한 부엌', '마당 그네', '포근한 침대'],
  friendship: ['놀이터', '나무 아지트', '잔디 운동장', '소풍 언덕'],
  growth: ['도서관', '작은 무대', '미술 교실', '자전거 동산'],
  nature: ['시냇가', '꽃밭', '큰 나무', '단풍 언덕'],
};
