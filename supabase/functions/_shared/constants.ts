/**
 * Little Tale 공통 상수
 * 
 * 모든 Edge Function에서 사용하는 상수를 중앙 관리합니다.
 * - CORS 헤더
 * - 언어 설정
 * - 테마 설정
 * - 스타일 키트
 */

// ====================================================================
// 🌐 CORS HEADERS
// ====================================================================

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
} as const;

// ====================================================================
// 🌍 LANGUAGE CONFIGURATION
// ====================================================================

/**
 * ⚠️ **`userMessage` 필드를 되살리지 마라** (삭제 2026-08-14 · production 2회차 감사 PRD-P1-001).
 *
 * 5개 언어 전부 "스물 쪽짜리 책을 쓰라"는 문장을 들고 있었다. 본문이 **15장으로 바뀐 뒤에도**
 * 그대로 남았고, 소비처는 **0건**이었다(실측: 이 상수를 읽는 4곳 — `summary.ts:100,339` ·
 * `storybook.ts:108` · `storybook/toolDefinition.ts:17` — 전부 `langInfo.name`만 쓴다.
 * 코드베이스의 다른 `userMessage`는 동명이인 지역 변수다).
 *
 * 위험은 값이 틀린 것이 아니라 **"이미 있네"로 보여 배선되는 것**이었다. 다국어 작업자가
 * 연결하는 순간 책이 20장으로 돌아가 `pageMap15`·검증기·부록 4장과 전부 어긋난다.
 * 남겨두면 쓰라고 있는 값으로 읽히므로 보간이 아니라 삭제를 택했다.
 *
 * 장수가 필요하면 `src/lib/storyConstants.ts`의 `STORYBOOK_PAGE_COUNT`가 단일 진실이다.
 */
export const LANGUAGE_CONFIG = {
  ko: {
    name: '한국어',
    instruction: '한국어로 작성하세요',
  },
  en: {
    name: 'English',
    instruction: 'Write in English. Use simple, child-friendly language.',
  },
  /*
   * 🔴 **ja·zh·es는 뺐다**(편집장 확정 2026-08-24). 값이 틀려서가 아니라 **«이미 있네»로 보여
   * 배선되기 때문**이다 — 이 파일이 위에서 장수(pageCount)를 지운 것과 같은 이유다.
   * 책 본문은 결정론 저작이라 언어마다 사람이 옮겨야 하고(`book-prose-candidates/<lang>/`),
   * 부록은 그 언어의 사전과 놀이가 따로 필요하다. 그게 없으면 골라도 한국어 책이 나온다.
   * 되살리는 절차 = `docs/content/theme-pipeline.md`(그때 프런트 `StoryLanguage`·`LANGUAGES`도 함께).
   */
} as const;

export type BookLanguage = keyof typeof LANGUAGE_CONFIG;

// ====================================================================
// 🎨 THEME CONFIGURATION
// ====================================================================

export interface ArcAct {
  act: 1 | 2 | 3 | 4 | 5;
  pages: string;
  beat: string;
  tension: number[];
}

export interface ThemeConfig {
  ko: string;
  en: string;
  /** legacy (4단계 요약) — 기존 코드 호환 */
  arc: string[];
  /** legacy 한 줄 mood — 기존 코드 호환 */
  mood: string;
  /** 5막 구조 (20p 분배 + tension curve) */
  arc5: ArcAct[];
  /** 명작 시작 패턴 — {name}{이가} 토큰: koreanGrammar.ts helper 처리 */
  openingPatterns: string[];
  /** 명작 마무리 패턴 */
  closingPatterns: string[];
  /** 이미지 mood (페이지 구간별) */
  visualMood: {
    setup: string;
    rising: string;
    climax: string;
    resolution: string;
  };
  /** 의성어/의태어 매트릭스 (한국어 리듬) */
  soundWords: {
    movement: string[];
    nature: string[];
    emotion: string[];
    objects: string[];
  };
  /** 오감 키워드 */
  senseKeywords: {
    sight: string[];
    sound: string[];
    smell: string[];
    touch: string[];
    taste: string[];
  };
  /** Phase D climax twist 패턴 */
  twistPatterns: string[];
  /** 페이지 끝 hook 패턴 */
  hookPatterns: string[];
  /** 교훈 — 행동으로 표현 */
  lessonByAction: string;
}

export type StoryTheme = 'adventure' | 'magic' | 'friendship' | 'family' | 'growth' | 'nature';

export const THEME_CONFIG: Record<StoryTheme, ThemeConfig> = {
  adventure: {
    ko: '모험',
    en: 'adventure',
    arc: ['새 장소 탐험', '용감한 선택', '장애물 극복', '집으로 귀환'],
    mood: 'exciting yet safe, wide landscapes',
    arc5: [
      { act: 1, pages: '1-3', beat: '평범한 일상 + 호기심의 씨앗', tension: [2, 2, 3] },
      { act: 2, pages: '4-6', beat: '모험의 부름 + 첫 발걸음', tension: [5, 5, 4] },
      { act: 3, pages: '7-10', beat: '여행 + 동반자 + 첫 시련', tension: [3, 5, 8, 6] },
      { act: 4, pages: '11-12', beat: '가장 큰 시련 + 진정한 용기', tension: [10, 5] },
      { act: 5, pages: '13-15', beat: '귀환 + 변화된 자신 + 새 일상', tension: [4, 3, 2] },
    ],
    openingPatterns: [
      '옛날 아주 먼 옛날, 호기심 많은 {name}{이가} 살고 있었어요',
      '아주 먼 옛날, 작은 마을에 {name}이라는 아이가 살았어요',
      '오래오래 전, {name}{이가} 매일 같은 길을 걷고 있었어요',
    ],
    closingPatterns: [
      '그래서 {name}{은는} 매일매일 새로운 모험을 꿈꾸며 행복하게 살았답니다',
      '그날 이후 {name}{은는} 더 용감해진 마음으로 살아갔어요',
      '그렇게 {name}의 작은 모험은 끝났지만, 마음속 모험은 계속되었답니다',
    ],
    visualMood: {
      setup: 'warm soft morning light, golden hour, wide gentle landscapes',
      rising: 'vibrant daylight, vivid colors, dynamic movement',
      climax: 'dramatic golden light, intense shadows, focal moment',
      resolution: 'soft sunset glow, warm peaceful tones, calming hues',
    },
    soundWords: {
      movement: ['폴짝', '데굴데굴', '터벅터벅', '쪼르르', '쿵쿵', '살금살금'],
      nature: ['솨아', '쏴아', '바스락', '훅', '쏘옥'],
      emotion: ['두근두근', '콩닥콩닥', '와아', '깜짝'],
      objects: ['덜컹', '톡톡', '째깍'],
    },
    senseKeywords: {
      sight: ['반짝이는', '눈부신', '깊은', '푸르른', '아른거리는'],
      sound: ['바스락거리는', '울려퍼지는', '속삭이는', '잠잠한'],
      smell: ['상큼한', '풋풋한', '나무 향', '들꽃 향'],
      touch: ['따뜻한', '부드러운', '시원한', '폭신한'],
      taste: ['달콤한', '시원한', '바삭한'],
    },
    twistPatterns: [
      '알고 보니 진짜 보물은 {discovery}였어요',
      '그런데 {character}{이가} 정말 원했던 건 {realization}이었어요',
      '뜻밖에도 {unexpected_thing}{이가} 길을 알려주었어요',
    ],
    hookPatterns: [
      '그때, 무언가 반짝...',
      '그건 무엇이었을까요?',
      '바로 그 순간, 길 끝에서...',
      '하지만 {character}{은는} 아직 몰랐어요',
    ],
    lessonByAction: '용기 = 한 발 더 내딛는 행동으로 보여주기 (말로 설명 X)',
  },
  magic: {
    ko: '마법',
    en: 'magic',
    arc: ['마법 발견', '신비로운 변화', '마법의 책임', '특별한 깨달음'],
    mood: 'sparkles and glows, dreamy pastels',
    arc5: [
      { act: 1, pages: '1-3', beat: '평범한 일상 + 마법의 작은 신호', tension: [2, 2, 3] },
      { act: 2, pages: '4-6', beat: '마법 발견 + 첫 시도 + 작은 성공', tension: [5, 5, 4] },
      { act: 3, pages: '7-10', beat: '마법의 규칙 배움 + 더 큰 시도', tension: [3, 5, 8, 6] },
      { act: 4, pages: '11-12', beat: '마법이 통제 불가 + 진정한 의미 발견', tension: [10, 5] },
      { act: 5, pages: '13-15', beat: '균형 회복 + 마법은 마음에 있다는 깨달음', tension: [4, 3, 2] },
    ],
    openingPatterns: [
      '옛날 아주 먼 옛날, 작은 마법을 품은 {name}{이가} 살고 있었어요',
      '아주 먼 옛날, 별빛이 머무는 마을에 {name}이라는 아이가 살았어요',
      '오래오래 전, {name}{이가} 우연히 신비한 빛 한 줄기를 만났어요',
    ],
    closingPatterns: [
      '그래서 {name}{은는} 마음속 마법을 소중히 간직하며 살았답니다',
      '그날 이후 {name}{은는} 매일 작은 마법을 발견하며 살아갔어요',
      '그렇게 {name}의 마법은 끝났지만, 진짜 마법은 마음에 남았답니다',
    ],
    visualMood: {
      setup: 'soft dawn glow, hint of sparkles in air, gentle pastel hues',
      rising: 'vibrant magical sparkles, glowing colors, swirling light',
      climax: 'intense magical radiance, dramatic glow, focal energy',
      resolution: 'serene starlight, soft lilac and mint glow, peaceful shimmer',
    },
    soundWords: {
      movement: ['스르륵', '훨훨', '폴짝', '살랑살랑'],
      nature: ['솨아', '쏘옥', '바스락'],
      emotion: ['반짝', '두근두근', '활짝', '와아', '깜짝'],
      objects: ['딸랑', '쨍그랑', '째깍'],
    },
    senseKeywords: {
      sight: ['반짝이는', '아른거리는', '은은한', '눈부신', '신비로운'],
      sound: ['속삭이는', '울려퍼지는', '잠잠한', '맑은'],
      smell: ['달콤한', '향긋한', '꽃 향', '오묘한'],
      touch: ['따뜻한', '간지러운', '폭신한', '부드러운'],
      taste: ['달콤한', '쫄깃한', '시원한'],
    },
    twistPatterns: [
      '마법은 실은 {discovery}에 있었어요',
      '그런데 진짜 힘은 {character}의 {realization}에서 나왔어요',
      '뜻밖에도 {unexpected_thing}{이가} 마법의 열쇠였어요',
    ],
    hookPatterns: [
      '그때, 손끝에서 무언가 반짝...',
      '그 빛은 어디로 갔을까요?',
      '바로 그 순간, 공기가 살랑...',
      '하지만 {character}{은는} 아직 마법의 진짜 뜻을 몰랐어요',
    ],
    lessonByAction: '진짜 마법 = 마음의 힘 (마음을 쓰는 행동으로 보여주기)',
  },
  friendship: {
    ko: '우정',
    en: 'friendship',
    arc: ['새 친구 만남', '함께하는 활동', '작은 갈등', '더 깊은 유대'],
    mood: 'warm and cozy, characters together',
    arc5: [
      { act: 1, pages: '1-3', beat: '혼자만의 일상 + 외로움', tension: [2, 2, 3] },
      { act: 2, pages: '4-6', beat: '새 친구와의 만남 + 첫 인사', tension: [5, 5, 4] },
      { act: 3, pages: '7-10', beat: '함께하는 즐거운 시간 + 작은 비밀 공유', tension: [3, 5, 8, 6] },
      { act: 4, pages: '11-12', beat: '오해 또는 갈등 + 사과의 용기', tension: [10, 5] },
      { act: 5, pages: '13-15', beat: '화해 + 더 깊어진 우정 + 함께하는 새 일상', tension: [4, 3, 2] },
    ],
    openingPatterns: [
      '옛날 아주 먼 옛날, 친구가 그리웠던 {name}{이가} 살고 있었어요',
      '아주 먼 옛날, 조용한 마을에 {name}이라는 아이가 혼자 놀고 있었어요',
      '오래오래 전, {name}{이가} 어느 날 누군가의 작은 목소리를 들었어요',
    ],
    closingPatterns: [
      '그래서 {name}{은는} 친구와 함께 매일이 새로운 하루를 보냈답니다',
      '그날 이후 {name}{은는} 마음을 나누는 따뜻함을 알게 되었어요',
      '그렇게 {name}의 외로움은 사라지고, 마음속에 둘이 함께한 시간이 남았답니다',
    ],
    visualMood: {
      setup: 'soft morning light, quiet warm colors, gentle solitude',
      rising: 'warm afternoon glow, soft pink and peach hues, two figures together',
      climax: 'dramatic warm contrast, tender focal moment, golden hour intimacy',
      resolution: 'cozy sunset, soft amber tones, peaceful togetherness',
    },
    soundWords: {
      movement: ['폴짝', '쪼르르', '터벅터벅', '살랑살랑'],
      nature: ['솨아', '바스락', '쏘옥'],
      emotion: ['콩닥콩닥', '와아', '활짝', '두근두근'],
      objects: ['톡톡', '딸랑'],
    },
    senseKeywords: {
      sight: ['따뜻한', '환한', '반짝이는', '부드러운'],
      sound: ['속삭이는', '울려퍼지는', '잠잠한', '맑은'],
      smell: ['포근한', '향긋한', '달콤한'],
      touch: ['따뜻한', '폭신한', '간지러운', '부드러운'],
      taste: ['달콤한', '쫄깃한'],
    },
    twistPatterns: [
      '친구가 진짜 마음으로 {discovery}했어요',
      '그런데 {character}{이가} 정말 필요했던 건 {realization}이었어요',
      '뜻밖에도 {unexpected_thing}{이가} 둘을 다시 이어주었어요',
    ],
    hookPatterns: [
      '그때, 작은 손이 살며시 다가왔어요',
      '친구는 무슨 말을 하려 했을까요?',
      '바로 그 순간, 둘은 마주 보고...',
      '하지만 {character}{은는} 아직 친구의 진심을 몰랐어요',
    ],
    lessonByAction: '우정 = 함께 있어주는 행동 (말없이 옆에 있는 모습으로 보여주기)',
  },
  family: {
    ko: '가족',
    en: 'family love',
    arc: ['가족과의 시간', '서로 돌봐주기', '화해', '사랑 표현'],
    mood: 'soft golden lighting, safe and loving',
    arc5: [
      { act: 1, pages: '1-3', beat: '가족의 평범한 일상', tension: [2, 2, 3] },
      { act: 2, pages: '4-6', beat: '작은 변화 또는 갈등의 시작', tension: [5, 5, 4] },
      { act: 3, pages: '7-10', beat: '가족과의 시간 + 적응 + 작은 마음 표현', tension: [3, 5, 8, 6] },
      { act: 4, pages: '11-12', beat: '깊은 오해 + 화해의 신호 + 용기 내는 한마디', tension: [10, 5] },
      { act: 5, pages: '13-15', beat: '사랑 확인 + 더 가까워진 가족 + 따뜻한 마무리', tension: [4, 3, 2] },
    ],
    openingPatterns: [
      '옛날 아주 먼 옛날, 따뜻한 가족 곁에서 {name}{이가} 자라고 있었어요',
      '아주 먼 옛날, 작은 집에 {name}이라는 아이와 가족이 살고 있었어요',
      '오래오래 전, {name}{이가} 가족과 함께 평범한 아침을 맞이했어요',
    ],
    closingPatterns: [
      '그래서 {name}{은는} 가족의 사랑 속에서 매일 자라났답니다',
      '그날 이후 {name}의 가족은 더 따뜻한 마음으로 함께했어요',
      '그렇게 {name}{은는} 가족이라는 단어가 얼마나 큰지를 알게 되었답니다',
    ],
    visualMood: {
      setup: 'cozy morning kitchen light, warm honey gold tones, gentle home',
      rising: 'soft afternoon glow, golden window light, family closeness',
      climax: 'dramatic warm gold light, tender embrace, focal intimacy',
      resolution: 'evening lamplight, deep amber tones, peaceful family scene',
    },
    soundWords: {
      movement: ['터벅터벅', '폴짝', '살금살금', '살랑살랑'],
      nature: ['솨아', '바스락', '훅'],
      emotion: ['두근두근', '활짝', '와아', '콩닥콩닥'],
      objects: ['덜컹', '톡톡', '째깍', '딸랑'],
    },
    senseKeywords: {
      sight: ['따뜻한', '환한', '포근한', '아른거리는'],
      sound: ['속삭이는', '잠잠한', '울려퍼지는'],
      smell: ['고소한', '달콤한', '포근한', '향긋한'],
      touch: ['따뜻한', '폭신한', '부드러운', '포근한'],
      taste: ['달콤한', '고소한', '따뜻한'],
    },
    twistPatterns: [
      '사랑은 {discovery} 안에 늘 있었어요',
      '그런데 {character}{이가} 정말 듣고 싶었던 건 {realization}이었어요',
      '뜻밖에도 {unexpected_thing}{이가} 가족을 다시 이어주었어요',
    ],
    hookPatterns: [
      '그때, 익숙한 목소리가 들렸어요',
      '엄마(아빠/할머니)는 무슨 말을 하려 했을까요?',
      '바로 그 순간, 따뜻한 손이...',
      '하지만 {character}{은는} 아직 그 마음을 몰랐어요',
    ],
    lessonByAction: '가족 = 다시 손 잡는 행동 (먼저 다가가는 모습으로 보여주기)',
  },
  growth: {
    ko: '성장',
    en: 'growth',
    arc: ['새 도전', '실수와 배움', '연습과 노력', '성장의 순간'],
    mood: 'bright encouraging colors, hopeful',
    arc5: [
      { act: 1, pages: '1-3', beat: '아직 작은 자신 + 부러움 또는 동경', tension: [2, 2, 3] },
      { act: 2, pages: '4-6', beat: '도전 시작 + 첫 실패의 쓰라림', tension: [5, 5, 4] },
      { act: 3, pages: '7-10', beat: '멘토 또는 친구 + 연습 + 작은 진전 + 두 번째 실패', tension: [3, 5, 8, 6] },
      { act: 4, pages: '11-12', beat: '가장 큰 시련 + 포기 유혹 → 다시 일어남', tension: [10, 5] },
      { act: 5, pages: '13-15', beat: '성공 + 자신감 + 새 출발', tension: [4, 3, 2] },
    ],
    openingPatterns: [
      '옛날 아주 먼 옛날, 늘 다른 친구들이 부러웠던 {name}{이가} 살고 있었어요',
      '아주 먼 옛날, 작은 어깨를 가진 {name}이라는 아이가 살았어요',
      '오래오래 전, {name}{이가} 매일 같은 자리에서 망설이고 있었어요',
    ],
    closingPatterns: [
      '그래서 {name}{은는} 어제보다 조금 더 큰 마음으로 살아갔답니다',
      '그날 이후 {name}{은는} 넘어져도 다시 일어나는 법을 알게 되었어요',
      '그렇게 {name}의 작은 한 걸음은, 아주 큰 한 걸음이 되었답니다',
    ],
    visualMood: {
      setup: 'soft dawn pink, quiet hope, gentle morning hues',
      rising: 'fresh spring green, bright encouraging colors, energetic light',
      climax: 'dramatic backlit silhouette, focal effort, intense warm light',
      resolution: 'radiant sunrise, hopeful golden tones, open horizon',
    },
    soundWords: {
      movement: ['쿵쿵', '폴짝', '터벅터벅', '쪼르르', '데굴데굴'],
      nature: ['솨아', '바스락', '훅'],
      emotion: ['두근두근', '콩닥콩닥', '와아', '깜짝', '활짝'],
      objects: ['덜컹', '톡톡'],
    },
    senseKeywords: {
      sight: ['눈부신', '환한', '반짝이는', '드넓은'],
      sound: ['울려퍼지는', '맑은', '잠잠한', '바스락거리는'],
      smell: ['풋풋한', '상큼한', '들꽃 향'],
      touch: ['따뜻한', '간지러운', '폭신한'],
      taste: ['상큼한', '달콤한'],
    },
    twistPatterns: [
      '포기하려던 그 순간, {discovery}했어요',
      '그런데 {character}{이가} 정말 필요했던 건 {realization}이었어요',
      '뜻밖에도 {unexpected_thing}{이가} 다시 일어설 힘이 되었어요',
    ],
    hookPatterns: [
      '그때, 마음 깊은 곳에서 무언가...',
      '한 번 더 해볼까요?',
      '바로 그 순간, 다리에 힘이...',
      '하지만 {character}{은는} 아직 자신을 믿지 못했어요',
    ],
    lessonByAction: '성장 = 다시 일어나는 행동 (3번 반복 룰: 실패-실패-성공)',
  },
  nature: {
    ko: '자연',
    en: 'nature',
    arc: ['자연 탐험', '동물 친구', '자연 보호', '자연의 지혜'],
    mood: 'lush organic colors, serene',
    arc5: [
      { act: 1, pages: '1-3', beat: '자연 속 평범한 일상', tension: [2, 2, 3] },
      { act: 2, pages: '4-6', beat: '자연의 작은 변화 발견 + 호기심', tension: [5, 5, 4] },
      { act: 3, pages: '7-10', beat: '동물·식물 친구와 교감 + 자연의 비밀 배움', tension: [3, 5, 8, 6] },
      { act: 4, pages: '11-12', beat: '자연의 위기 + 도움의 손길', tension: [10, 5] },
      { act: 5, pages: '13-15', beat: '자연 회복 + 함께 사는 법 + 평온', tension: [4, 3, 2] },
    ],
    openingPatterns: [
      '옛날 아주 먼 옛날, 푸른 숲 곁에서 {name}{이가} 자라고 있었어요',
      '아주 먼 옛날, 시냇물 흐르는 마을에 {name}이라는 아이가 살았어요',
      '오래오래 전, {name}{이가} 어느 날 작은 바람의 속삭임을 들었어요',
    ],
    closingPatterns: [
      '그래서 {name}{은는} 자연의 친구가 되어 함께 살아갔답니다',
      '그날 이후 {name}{은는} 작은 풀잎 하나에도 마음을 기울이게 되었어요',
      '그렇게 {name}{은는} 자연이 늘 곁에 있다는 걸 알게 되었답니다',
    ],
    visualMood: {
      setup: 'morning forest light, dewy fresh greens, gentle organic tones',
      rising: 'bright sunlit canopy, vivid leaf greens, dappled light',
      climax: 'dramatic storm light or golden meadow, focal natural moment',
      resolution: 'serene twilight, soft earth tones, peaceful forest stillness',
    },
    soundWords: {
      movement: ['살랑살랑', '훨훨', '쪼르르', '폴짝', '살금살금'],
      nature: ['솨아', '쏴아', '바스락', '훅', '쏘옥', '졸졸'],
      emotion: ['반짝', '와아', '활짝'],
      objects: ['똑똑', '톡톡'],
    },
    senseKeywords: {
      sight: ['푸르른', '드넓은', '깊은', '아른거리는', '눈부신'],
      sound: ['바스락거리는', '졸졸 흐르는', '속삭이는', '울려퍼지는'],
      smell: ['풋풋한', '나무 향', '들꽃 향', '비 내음', '흙 내음'],
      touch: ['시원한', '폭신한', '간지러운', '부드러운'],
      taste: ['상큼한', '시원한', '달콤한'],
    },
    twistPatterns: [
      '자연이 {discovery}하고 있었어요',
      '그런데 {character}{이가} 진짜 들어야 했던 건 {realization}이었어요',
      '뜻밖에도 {unexpected_thing}{이가} 자연을 다시 살려냈어요',
    ],
    hookPatterns: [
      '그때, 풀잎이 살랑...',
      '숲은 무슨 말을 하고 있었을까요?',
      '바로 그 순간, 새 한 마리가...',
      '하지만 {character}{은는} 아직 자연의 목소리를 몰랐어요',
    ],
    lessonByAction: '자연 = 같이 보살피는 행동 (작은 행동 하나로 보여주기)',
  },
};

// ====================================================================
// 🎨 GLOBAL STYLE KIT (이미지 프롬프트용)
// ====================================================================

const CORE_STYLE = `Children's book illustration, soft watercolor, hand-drawn quality, rounded edges, warm pastels (lilac, mint, peach, sky blue), gentle lighting, safe and whimsical mood, age-appropriate for 4-10 years.`;

// medium(재질) 제거판 — gpt-4o가 sceneDescription에 복사할 스타일.
// 렌더 artStyle(선택 3-스타일)이 medium 단일소스가 되도록 "soft watercolor, hand-drawn quality"를 뺀다
// (2026-07-10 화풍 마감 측정: sceneDescription medium ↔ artStyle 충돌이 페이지별 마감 드리프트 근본).
const CORE_STYLE_NEUTRAL = `Children's book illustration, rounded edges, warm pastels (lilac, mint, peach, sky blue), gentle lighting, safe and whimsical mood, age-appropriate for 4-10 years.`;

const NEGATIVE_PROMPT = `no blood, no weapons, no horror, no scary elements, no violence, no realistic photo, no text overlay, no watermark, no adult content, no dark shadows, no threatening poses, no crying, no injury, no vignette, no feathered white border, no empty white margins, no polaroid frame, no sticker on white background, no rounded corner border, no inner frame, no matte border`;

/** 단일 삽화 내 캐릭터·배경·소품 화풍 통일 (generate-images 등) */
export const IMAGE_SCENE_STYLE_UNITY = `Art style must be consistent throughout ALL elements:
- If the main character is 3D animation style → the entire scene must be 3D animation style
- If the main character is another style among the three defined for this book → the entire scene must be that same style
- Background, secondary characters, and props must ALL match the main character's art style
- No mixing of styles within a single image`;

export const STYLE_KIT = {
  base: CORE_STYLE,
  baseNeutral: CORE_STYLE_NEUTRAL,
  palette: 'pastel palette: lilac #E6E6FA, mint #98FF98, peach #FFCBA4, sky blue #87CEEB, soft yellow #FFFACD',
  lighting: 'soft natural lighting, golden hour warmth',
  composition: 'full-bleed 1:1 square composition, character as clear focal point, environmental background reaches all four edges',
  negative: NEGATIVE_PROMPT,
  sceneStyleUnity: IMAGE_SCENE_STYLE_UNITY,
} as const;

// ====================================================================
// 🎭 EMOTION GUIDE (이미지 표정용)
// ====================================================================

export const EMOTION_GUIDE: Record<string, string> = {
  peaceful: 'gentle smile, relaxed eyes, calm posture',
  curious: 'wide eyes, raised eyebrows, leaning forward, slight smile',
  excited: 'big bright smile, sparkling eyes, arms spread or jumping',
  determined: 'focused eyes, small confident smile, standing tall',
  surprised: 'very wide eyes, O-shaped mouth, hands up',
  joyful: 'bright smile, crinkled eyes, open body language',
  worried: 'slightly furrowed brow, pressed lips, cautious posture (NOT scared)',
  brave: 'determined eyes, firm expression, shoulders back',
  triumphant: 'huge smile, radiant eyes, arms raised in victory',
  proud: 'warm satisfied smile, chest slightly out',
  content: 'peaceful smile, soft eyes, relaxed',
  grateful: 'warm gentle smile, hands together'
} as const;

// ====================================================================
// 📊 THEME DESCRIPTIONS (질문 생성용)
// ====================================================================

export const THEME_DESCRIPTIONS: Record<string, string> = {
  adventure: "모험과 탐험",
  magic: "마법과 신비로움",
  friendship: "우정과 협력",
  family: "가족의 사랑",
  growth: "성장과 배움",
  nature: "자연과의 교감",
};

export const THEME_GUIDANCE: Record<string, string> = {
  adventure: "새로운 장소 탐험, 용감한 도전, 신비로운 발견에 초점을 맞춰",
  magic: "마법의 힘, 신비로운 생명체, 변신이나 마법 아이템에 초점을 맞춰",
  friendship: "친구와의 만남, 함께 문제 해결, 서로 돕는 모습에 초점을 맞춰",
  family: "가족의 사랑, 함께하는 시간, 서로 아끼는 마음에 초점을 맞춰",
  growth: "새로운 것 배우기, 실수하고 성장하기, 용기 내는 순간에 초점을 맞춰",
  nature: "동물 친구들, 자연의 아름다움, 계절과 날씨에 초점을 맞춰",
};
