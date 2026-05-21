/**
 * koreanMasterworkPatterns.ts
 * ─────────
 * 한국 명작 동화책 패턴 라이브러리
 * Sprint 2.4
 *
 * 명작 출처:
 * - 《달님 안녕》 (하야시 아키코)
 * - 《구름빵》 (백희나)
 * - 《강아지 똥》 (권정생)
 * - 《마음의 집》 (김희경)
 * - 《나는 강물처럼 말해요》 (조던 스콧)
 * - 《지각대장 존》 (존 버닝햄)
 *
 * 사용: storybook prompt 참고 + lessonValidator 비교
 */

// ─── 명작 동화책 인용 ──────────

export interface Masterpiece {
  title: string;
  author: string;
  description: string;
  signature: string;
  bestForLevel: 'sprout' | 'strong' | 'both';
}

export const KOREAN_MASTERPIECES: Masterpiece[] = [
  {
    title: '달님 안녕',
    author: '하야시 아키코',
    description: '간결한 반복 리듬, 직접 대화체',
    signature: '동물 친구들에게 인사하는 반복 구조',
    bestForLevel: 'sprout',
  },
  {
    title: '구름빵',
    author: '백희나',
    description: '의성어 풍부 + 상상력 폭발',
    signature: '"구름이 살살, 비가 보슬보슬" 같은 의성어 리듬',
    bestForLevel: 'sprout',
  },
  {
    title: '강아지 똥',
    author: '권정생',
    description: '작고 보잘것없는 존재의 가치',
    signature: '작은 것에 의미 부여 + 따뜻한 결말',
    bestForLevel: 'both',
  },
  {
    title: '마음의 집',
    author: '김희경',
    description: '내면 묘사 + 은유',
    signature: '마음을 집으로 비유, 사색적 호흡',
    bestForLevel: 'strong',
  },
  {
    title: '나는 강물처럼 말해요',
    author: '조던 스콧',
    description: '말 더듬는 아이의 시점',
    signature: '시적 비유, 강물에 자신을 비유',
    bestForLevel: 'strong',
  },
  {
    title: '지각대장 존',
    author: '존 버닝햄',
    description: '반복 + 위트',
    signature: '같은 구조 반복으로 리듬 + 마지막 반전',
    bestForLevel: 'strong',
  },
];

// ─── Opening/Closing 패턴 ─────

/**
 * 한국어 동화책 시작 패턴
 * 6 테마 + 명작 패턴 종합
 */
export const KOREAN_OPENING_PATTERNS = {
  classic: [
    '옛날 옛날 아주 먼 옛날',
    '옛날 옛날 한 옛날에',
    '아주 오래전 어느 날',
  ],
  contemporary: [
    '어느 햇살 좋은 날',
    '그날도 평소처럼',
    '늘 그렇듯이',
  ],
  poetic: [
    '햇살이 따스한 어느 아침',
    '바람이 부드럽게 불던 그날',
    '구름이 하얗게 떠 있던 오후',
  ],
} as const;

/**
 * 한국어 동화책 마무리 패턴
 */
export const KOREAN_CLOSING_PATTERNS = {
  classic: [
    '그래서 ~ 살았답니다',
    '그 후로도 오래오래',
    '오래오래 행복하게',
  ],
  growth: [
    '그날 이후 ~ 알게 되었어요',
    '그날 이후 ~ 더 ~한 사람이 되었어요',
    '~ 이라는 걸 깨달았어요',
  ],
  warmth: [
    '~ 마음 속에 따뜻하게 남았어요',
    '~ 가장 행복한 순간이었어요',
    '~ 영원히 잊을 수 없는 추억',
  ],
  hopeful: [
    '~ 또 다른 모험을 꿈꾸며',
    '내일이 더 기대돼요',
    '~ 새로운 이야기가 시작될 거예요',
  ],
} as const;

// ─── 6 테마 × 명작 패턴 ─────────

/**
 * 테마별 명작 패턴 매핑
 */
export const THEME_MASTERWORK_PATTERNS = {
  adventure: {
    masterpieces: ['Wild Things', '구름빵'],
    keyPattern: '발견 + 모험 + 귀환',
    sampleSentence: '"가자!" {name}{이가} 외쳤어요. 그날은 평소와 달랐답니다.',
  },
  magic: {
    masterpieces: ['구름빵', '달님 안녕'],
    keyPattern: '발견 + 마법 규칙 + 깨달음',
    sampleSentence: '{name}의 손끝에서 작은 빛이 폴짝, 피어났어요.',
  },
  friendship: {
    masterpieces: ['강아지 똥', 'Last Stop on Market Street'],
    keyPattern: '만남 + 갈등 + 화해',
    sampleSentence: '{name}{이가} 친구의 손을 꼭 잡았어요. 따뜻함이 가슴까지 전해졌어요.',
  },
  family: {
    masterpieces: ['Owl Moon', '구름빵'],
    keyPattern: '일상 + 작은 사건 + 사랑 확인',
    sampleSentence: '엄마가 살짝 미소 지었어요. {name}{은는} 알았어요. 엄마의 마음을.',
  },
  growth: {
    masterpieces: ['나는 강물처럼 말해요', '지각대장 존'],
    keyPattern: '도전 + 실패 + 극복',
    sampleSentence: '{name}{이가} 깊이 숨을 쉬었어요. 한 발, 또 한 발 내디뎠어요.',
  },
  nature: {
    masterpieces: ['The Giving Tree', '강아지 똥'],
    keyPattern: '관찰 + 발견 + 공감',
    sampleSentence: '나뭇잎이 사각, 발 밑에서 노래했어요. {name}{은는} 가만히 귀 기울였어요.',
  },
} as const;

// ─── 명작 검증 ─────────────────

/**
 * storyText가 명작 패턴 활용하는지 검증
 */
export function checkMasterworkAlignment(
  storyText: string,
  theme: keyof typeof THEME_MASTERWORK_PATTERNS,
): { alignmentScore: number; missingElements: string[] } {
  // theme 식별자는 향후 테마별 패턴 매칭 강화 시 활용
  void theme;
  const missingElements: string[] = [];

  // 의성어 검증
  const hasSoundWord = /살랑|폴짝|두근|반짝|쿵쿵|살금|보슬|찰랑/.test(storyText);
  if (!hasSoundWord) missingElements.push('의성어/의태어');

  // 감각 표현 검증
  const hasSenseDescription = /따뜻|부드러|살랑|향긋|반짝/.test(storyText);
  if (!hasSenseDescription) missingElements.push('감각 표현');

  // 캐릭터 행동 검증 (단순 감정 묘사 X)
  const hasCharacterAction = /했어요|걸었어요|뛰었어요|보았어요|들었어요/.test(storyText);
  if (!hasCharacterAction) missingElements.push('캐릭터 행동');

  const alignmentScore = Math.max(0, 100 - missingElements.length * 30);

  return { alignmentScore, missingElements };
}

/**
 * Opening/Closing 패턴 매칭 검증
 */
export function checkOpeningPattern(storyText: string): boolean {
  const allPatterns = [
    ...KOREAN_OPENING_PATTERNS.classic,
    ...KOREAN_OPENING_PATTERNS.contemporary,
    ...KOREAN_OPENING_PATTERNS.poetic,
  ];

  return allPatterns.some(p => storyText.startsWith(p) || storyText.includes(p));
}

export function checkClosingPattern(storyText: string): boolean {
  const allPatterns = [
    ...KOREAN_CLOSING_PATTERNS.classic,
    ...KOREAN_CLOSING_PATTERNS.growth,
    ...KOREAN_CLOSING_PATTERNS.warmth,
    ...KOREAN_CLOSING_PATTERNS.hopeful,
  ];

  return allPatterns.some(p => {
    const stripped = p.replace(/[~{}\w\.]/g, '').trim();
    return stripped.length > 0 && storyText.includes(stripped);
  });
}
