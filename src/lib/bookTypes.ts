export type CharacterType = 'child' | 'rabbit' | 'cat' | 'dog' | 'fox' | 'bear' | 'lion' | 'dinosaur' | 'fairy' | 'wizard';

export interface Character {
  type: CharacterType;
  name: string;
  traits: string[];
  ability?: string;
  avatarImageUrl?: string;
  customTypeDescription?: string;
}

/**
 * Story Bible - 캐릭터 일관성을 위한 앵커 시스템
 * 모든 페이지 이미지 생성 시 동일한 Visual Anchor를 참조
 */
export interface StoryBible {
  // Core Identity
  characterName: string;
  characterType: string;
  
  // Visual Anchor (CRITICAL for consistency)
  visualAnchor: {
    description: string;           // 상세한 외형 설명
    selectedImageUrl: string;      // Step 2에서 선택한 이미지 URL
    signatureFeatures: string[];   // 매 페이지 반드시 포함될 특징
    artStyle: string;              // 일관된 화풍 설명
  };
  
  // Behavioral Rules
  behaviorRules: string[];         // 캐릭터가 절대 벗어나지 않는 규칙
  
  // Personality
  traits: string[];
  ability?: string;
  
  // Consistency Rules (STRICT)
  consistencyRules: string[];
}

/**
 * Visual Anchor 생성 헬퍼
 */
export function createVisualAnchor(
  character: Character,
  selectedImageUrl: string
): StoryBible['visualAnchor'] {
  const typeLabel = character.customTypeDescription || 
    (character.type === 'child' ? '어린이' :
    character.type === 'rabbit' ? '토끼' :
    character.type === 'cat' ? '고양이' :
    character.type === 'dog' ? '강아지' :
    character.type === 'fox' ? '여우' :
    character.type === 'bear' ? '곰' :
    character.type === 'lion' ? '사자' :
    character.type === 'dinosaur' ? '공룡' :
    character.type === 'fairy' ? '요정' : '마법사');

  const traitsText = character.traits.join(', ');
  
  return {
    description: `${character.name}은(는) ${typeLabel}입니다. 성격: ${traitsText}. ${character.ability ? `특별한 능력: ${character.ability}` : ''}`,
    selectedImageUrl,
    signatureFeatures: [
      `${typeLabel} 캐릭터`,
      ...character.traits.slice(0, 2).map(t => `${t}한 표정`),
      character.ability ? `${character.ability} 관련 시각적 요소` : '',
    ].filter(Boolean),
    artStyle: 'Cute 3D illustration, children\'s storybook art style, soft pastel colors, warm lighting, big sparkling eyes, friendly expression'
  };
}

/**
 * Story Bible 생성
 */
export function createStoryBible(
  character: Character,
  selectedImageUrl: string
): StoryBible {
  const visualAnchor = createVisualAnchor(character, selectedImageUrl);
  
  return {
    characterName: character.name,
    characterType: character.customTypeDescription || character.type,
    visualAnchor,
    behaviorRules: [
      `${character.name}은(는) 항상 친절하게 행동합니다`,
      `${character.name}은(는) 어려운 상황에서도 포기하지 않습니다`,
      character.ability ? `${character.name}은(는) ${character.ability}을 사용할 수 있습니다` : '',
    ].filter(Boolean),
    traits: character.traits,
    ability: character.ability,
    consistencyRules: [
      '캐릭터의 외형은 모든 페이지에서 동일해야 합니다',
      '옷, 색상, 특징적인 아이템은 변하지 않습니다',
      '표정과 포즈만 상황에 맞게 변합니다',
      '화풍과 색감은 전체 책에서 일관성을 유지합니다',
      '폭력적이거나 무서운 장면은 절대 포함하지 않습니다',
    ]
  };
}

export interface StoryChapter {
  chapterNumber: number;
  title: string;
  text: string;
  imageUrl: string;
}

export type StoryLanguage = 'ko' | 'en' | 'ja' | 'zh' | 'es';

export interface StoryConfig {
  character: Character;
  title: string;
  theme?: string;
  emotion?: 'joy' | 'worry' | 'anger' | 'excitement';
  language?: StoryLanguage;
  storyBible?: StoryBible;  // Story Bible 추가
}

export interface StoryState {
  storyId?: string;
  config: StoryConfig;
  chapters: StoryChapter[];
  currentPage: number;
  generatedText?: string;
}

export interface UIState {
  showStoryStudio: boolean;
}

export type EmotionType = 'joy' | 'worry' | 'anger' | 'excitement';

export type VoiceStyle = 'mother' | 'father' | 'teacher' | 'grandma' | 'animal';

export type GoodsType = 'sticker' | 'card' | 'keychain' | 'poster' | 'logo';

export interface GoodsPreview {
  type: GoodsType;
  imageUrl: string;
  title: string;
}
