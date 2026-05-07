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

export const LANGUAGE_CONFIG = {
  ko: { 
    name: '한국어', 
    instruction: '한국어로 작성하세요',
    userMessage: '20페이지 동화책을 작성해줘.'
  },
  en: { 
    name: 'English', 
    instruction: 'Write in English. Use simple, child-friendly language.',
    userMessage: 'Please write a 20-page storybook.'
  },
  ja: { 
    name: '日本語', 
    instruction: '日本語で書いてください。子供向けの易しい表現を使用してください。',
    userMessage: '20ページの絵本を書いてください。'
  },
  zh: { 
    name: '中文', 
    instruction: '用简体中文写作。使用适合儿童的简单语言。',
    userMessage: '请写一本20页的故事书。'
  },
  es: { 
    name: 'Español', 
    instruction: 'Escribe en español. Usa lenguaje simple y apropiado para niños.',
    userMessage: 'Por favor, escribe un libro de cuentos de 20 páginas.'
  }
} as const;

export type BookLanguage = keyof typeof LANGUAGE_CONFIG;

// ====================================================================
// 🎨 THEME CONFIGURATION
// ====================================================================

export const THEME_CONFIG = {
  adventure: { 
    ko: '모험', 
    en: 'adventure',
    arc: ['새 장소 탐험', '용감한 선택', '장애물 극복', '집으로 귀환'],
    mood: 'exciting yet safe, wide landscapes'
  },
  friendship: { 
    ko: '우정', 
    en: 'friendship',
    arc: ['새 친구 만남', '함께하는 활동', '작은 갈등', '더 깊은 유대'],
    mood: 'warm and cozy, characters together'
  },
  family: { 
    ko: '가족', 
    en: 'family love',
    arc: ['가족과의 시간', '서로 돌봐주기', '화해', '사랑 표현'],
    mood: 'soft golden lighting, safe and loving'
  },
  courage: { 
    ko: '용기', 
    en: 'courage',
    arc: ['두려움 직면', '작은 용기', '자신감 획득', '자신을 믿기'],
    mood: 'inspiring, triumphant but not intimidating'
  },
  growth: { 
    ko: '성장', 
    en: 'growth',
    arc: ['새 도전', '실수와 배움', '연습과 노력', '성장의 순간'],
    mood: 'bright encouraging colors, hopeful'
  },
  kindness: { 
    ko: '친절', 
    en: 'kindness',
    arc: ['다른이 돕기', '공감하기', '나눔의 기쁨', '따뜻한 관계'],
    mood: 'gentle pastels, heartwarming'
  },
  magic: { 
    ko: '마법', 
    en: 'magic',
    arc: ['마법 발견', '신비로운 변화', '마법의 책임', '특별한 깨달음'],
    mood: 'sparkles and glows, dreamy pastels'
  },
  nature: { 
    ko: '자연', 
    en: 'nature',
    arc: ['자연 탐험', '동물 친구', '자연 보호', '자연의 지혜'],
    mood: 'lush organic colors, serene'
  },
  lesson: { 
    ko: '교훈', 
    en: 'wisdom',
    arc: ['현명한 선택', '실수에서 배움', '결과 이해', '성장한 모습'],
    mood: 'thoughtful, wise and gentle'
  }
} as const;

export type StoryTheme = keyof typeof THEME_CONFIG;

// ====================================================================
// 🎨 GLOBAL STYLE KIT (이미지 프롬프트용)
// ====================================================================

const CORE_STYLE = `Children's book illustration, soft watercolor, hand-drawn quality, rounded edges, warm pastels (lilac, mint, peach, sky blue), gentle lighting, safe and whimsical mood, age-appropriate for 4-10 years.`;

const NEGATIVE_PROMPT = `no blood, no weapons, no horror, no scary elements, no violence, no realistic photo, no text overlay, no watermark, no adult content, no dark shadows, no threatening poses, no crying, no injury`;

/** 단일 삽화 내 캐릭터·배경·소품 화풍 통일 (generate-images 등) */
export const IMAGE_SCENE_STYLE_UNITY = `Art style must be consistent throughout ALL elements:
- If the main character is 3D animation style → the entire scene must be 3D animation style
- If the main character is another style among the three defined for this book → the entire scene must be that same style
- Background, secondary characters, and props must ALL match the main character's art style
- No mixing of styles within a single image`;

export const STYLE_KIT = {
  base: CORE_STYLE,
  palette: 'pastel palette: lilac #E6E6FA, mint #98FF98, peach #FFCBA4, sky blue #87CEEB, soft yellow #FFFACD',
  lighting: 'soft natural lighting, golden hour warmth',
  composition: 'centered composition, clear focus on character, uncluttered background',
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
  lesson: "지혜와 교훈",
  courage: "용기와 도전",
  kindness: "친절과 나눔",
};

export const THEME_GUIDANCE: Record<string, string> = {
  adventure: "새로운 장소 탐험, 용감한 도전, 신비로운 발견에 초점을 맞춰",
  magic: "마법의 힘, 신비로운 생명체, 변신이나 마법 아이템에 초점을 맞춰",
  friendship: "친구와의 만남, 함께 문제 해결, 서로 돕는 모습에 초점을 맞춰",
  family: "가족의 사랑, 함께하는 시간, 서로 아끼는 마음에 초점을 맞춰",
  growth: "새로운 것 배우기, 실수하고 성장하기, 용기 내는 순간에 초점을 맞춰",
  nature: "동물 친구들, 자연의 아름다움, 계절과 날씨에 초점을 맞춰",
  lesson: "현명한 선택, 좋은 행동, 배우는 교훈에 초점을 맞춰",
  courage: "두려움 극복, 용감한 선택, 자신감 획득에 초점을 맞춰",
  kindness: "다른 사람 돕기, 나눔의 기쁨, 따뜻한 마음에 초점을 맞춰",
};
