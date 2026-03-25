/**
 * Little Tale 공통 프롬프트 규칙
 * 
 * 모든 프롬프트에서 재사용하는 핵심 규칙들:
 * - 캐릭터 일관성 규칙
 * - 이미지 프롬프트 규칙
 * - 안전 가이드라인
 * - 레벨별 가이드
 */

import { STYLE_KIT, EMOTION_GUIDE, THEME_CONFIG } from "../constants.ts";
import type { 
  MainCharacter, 
  WriterLevel, 
  StoryBible, 
  ChatPhase,
  StoryTheme 
} from "../types.ts";

// ====================================================================
// 🎭 CHARACTER CONSISTENCY RULES
// ====================================================================

export function buildCharacterConsistencyRules(character: MainCharacter): string {
  const name = character.name || '주인공';
  
  return `
## 🎭 캐릭터 일관성 규칙 (CRITICAL)

### 기본 정보
- 이름: ${name}
- 성격: ${character.personality || '미정'}
- 특성: ${character.traits?.join(', ') || '미정'}
${character.ability ? `- ⚡ 특별한 능력: ${character.ability}` : ''}
${character.dream ? `- 꿈: ${character.dream}` : ''}

### 일관성 규칙 (MUST)
1. **이름 사용**: ${name}의 이름을 자주 사용하여 주인공임을 명확히
2. **성격 반영**: 모든 대화/행동에서 성격 특성 일관되게 유지
3. **말투 유지**: 성격에 맞는 어투 유지 (수줍은 성격 = 조용히, 활발한 성격 = 신나게)
${character.ability ? `4. **능력 활용**: ${character.ability}이 클라이맥스에서 문제 해결의 핵심이 되어야 함` : ''}

### ❌ 금지 사항
- 성격과 맞지 않는 대화/행동
- 갑자기 다른 성격으로 변함
- 캐릭터 이름을 잊거나 다르게 부름
`.trim();
}

// ====================================================================
// 📷 IMAGE PROMPT RULES
// ====================================================================

export function buildImagePromptRules(character: MainCharacter, level: WriterLevel): string {
  const appearance = character.appearance || {
    age: level === 'sprout' ? '5-6 years old' : '8-9 years old',
    hair: 'soft medium-length dark hair',
    eyes: 'bright curious brown eyes',
    clothing: 'comfortable casual clothes in warm colors',
    height: 'average height for age, cute build'
  };

  const characterAnchor = [
    `A child named ${character.name}`,
    appearance.age,
    appearance.hair,
    appearance.eyes,
    appearance.clothing,
    appearance.height,
    appearance.specialFeature,
    appearance.accessories?.join(', ')
  ].filter(Boolean).join(', ');

  return `
## 🎨 이미지 프롬프트 규칙

### CHARACTER ANCHOR (모든 이미지에 복사)
\`\`\`
${characterAnchor}
\`\`\`

### STYLE KIT (모든 이미지에 복사)
\`\`\`
${STYLE_KIT.base}

Palette: ${STYLE_KIT.palette}
Lighting: ${STYLE_KIT.lighting}
Composition: ${STYLE_KIT.composition}
\`\`\`

### NEGATIVE PROMPT (모든 이미지에 추가)
\`\`\`
${STYLE_KIT.negative}
\`\`\`

### 이미지 프롬프트 구조
\`\`\`
[CHARACTER] - Copy from anchor above
[EMOTION] - ${Object.keys(EMOTION_GUIDE).slice(0, 5).join('/')}...
[SCENE] - 캐릭터 행동, 위치
[BACKGROUND] - 2-3 배경 요소
[STYLE] - Copy from Style Kit
[NEGATIVE] - Copy negative prompt
\`\`\`
`.trim();
}

// ====================================================================
// 🛡️ SAFETY GUIDELINES
// ====================================================================

export function buildSafetyRules(level: WriterLevel): string {
  if (level === 'sprout') {
    return `
## ⚠️ 안전 가이드라인 (4-6세)

### 절대 금지
- 혼자 남겨지는 상황 (분리 불안 유발)
- 무서운 괴물, 어두운 장면
- 부모 이별, 죽음
- 진짜 위험 (높은 곳, 날카로운 것)
- 폭력, 다침

### 항상 포함
- 안전한 결말
- 보호자 존재 암시
- 빠른 문제 해결 (1-2페이지 내)
- 긍정적 메시지

### 허용되는 갈등
- 작은 언덕 (높지 않음)
- 친구가 잠깐 안 보임 (1페이지 내 해결)
- 열쇠를 잃음 (찾을 수 있음)
`.trim();
  }

  return `
## ⚠️ 안전 가이드라인 (6-8세)

### 허용 (4-6세보다 확장)
- 자기 의심, 실패 경험
- 친구와의 갈등 (배신은 작게)
- 도덕적 딜레마 (단순)
- 약간의 긴장감 (2-3페이지)

### 여전히 금지
- 진짜 위험 (생명 위협)
- 절망적 상황
- 폭력, 잔인함
- 트라우마 유발 요소

### 항상 포함
- 해결 가능한 도전
- 성장의 기회
- 희망의 메시지
- 긍정적 결말
`.trim();
}

// ====================================================================
// 📊 LEVEL SPECIFICATIONS
// ====================================================================

export const LEVEL_SPECS: Record<WriterLevel, {
  label: string;
  age: string;
  piagetStage: string;
  sentence: { len: string; count: string; words: string };
  vocab: { level: string; use: string[]; avoid: string[] };
  patterns: string[];
  questionTypes: string[];
  conflictLevel: string;
  example: { p1: string; p10: string; p20: string };
}> = {
  sprout: {
    label: '🌱 새싹 작가',
    age: '4-6세',
    piagetStage: '전조작기 (Preoperational Stage)',
    sentence: { len: '15-20자', count: '1-2문장', words: '30-50자' },
    vocab: {
      level: '기초 어휘 500단어',
      use: ['의성어/의태어', '반복 표현', '구체적 감각 단어'],
      avoid: ['추상적 개념', '복잡한 복합어', '긴 문장']
    },
    patterns: ['○○는 ~했어요.', '○○가 ~해요.', '~이 있어요.'],
    questionTypes: ['무엇', '어디', '누구'],
    conflictLevel: '작은 곤란 (무서움/폭력 없음) - 길을 잃음, 물건 잃어버림, 친구와 오해',
    example: {
      p1: '토리는 아침에 일어났어요.\n창밖에 해가 반짝반짝 빛났어요.',
      p10: '토리가 꽃을 발견했어요.\n꽃이 예쁘게 빛났어요.',
      p20: '토리는 집으로 돌아왔어요.\n엄마가 반갑게 안아주셨어요.'
    }
  },
  strong: {
    label: '🌟 튼튼 작가',
    age: '6-8세',
    piagetStage: '구체적 조작기 초기 (Concrete Operational Stage)',
    sentence: { len: '20-35자', count: '2-4문장', words: '60-100자' },
    vocab: {
      level: '확장 어휘 2000단어',
      use: ['추상적 개념(용기, 우정)', '감정 묘사', '비유와 상징', '인과관계'],
      avoid: ['어려운 한자어', '성인 관용구', '폭력적 표현']
    },
    patterns: ['○○는 ~했어요. 그래서 ~했어요.', '○○가 ~하면서 ~했어요.'],
    questionTypes: ['왜', '어떻게', '만약에'],
    conflictLevel: '선택/동기/원인-결과 - 어려운 선택, 실패 후 다시 시도, 자신감 극복',
    example: {
      p1: '토리는 아침에 일어나 창밖을 바라보았어요.\n햇살이 반짝이며 새로운 하루를 맞이하는 것 같았어요.\n토리는 오늘 무슨 일이 일어날지 궁금했어요.',
      p10: '토리는 숲속 깊은 곳에서 신비로운 꽃을 발견했어요.\n꽃은 부드럽게 빛나며 마치 작은 별처럼 아름다웠어요.\n토리의 가슴이 두근두근 뛰었어요.',
      p20: '토리는 여행을 마치고 집으로 돌아왔어요.\n엄마가 따뜻하게 안아주실 때, 토리는 오늘 하루가 정말 특별했다는 것을 깨달았어요.\n이제 토리는 더 큰 꿈을 꾸게 되었어요.'
    }
  }
};

export function getLevelGuide(level: WriterLevel): string {
  const spec = LEVEL_SPECS[level];
  
  return `
## 📚 ${spec.label} (${spec.age}) 가이드

### 인지 발달 단계
${spec.piagetStage}

### 문장 규칙
- 문장 길이: ${spec.sentence.len}
- 페이지당: ${spec.sentence.count}
- 총 글자수: ${spec.sentence.words}

### 어휘 수준
- 수준: ${spec.vocab.level}
- 사용: ${spec.vocab.use.join(', ')}
- 피하기: ${spec.vocab.avoid.join(', ')}

### 질문 유형
${spec.questionTypes.map(t => `- "${t}" 질문`).join('\n')}

### 갈등 수준
${spec.conflictLevel}

### 예시
**페이지 1:**
${spec.example.p1}

**페이지 10:**
${spec.example.p10}

**페이지 20:**
${spec.example.p20}
`.trim();
}

// ====================================================================
// 📚 STORY BIBLE BUILDER
// ====================================================================

export function buildStoryBible(
  character: MainCharacter,
  level: WriterLevel,
  theme: StoryTheme
): StoryBible {
  const appearance = character.appearance || {
    age: level === 'sprout' ? '5-6 years old' : '8-9 years old',
    hair: 'soft medium-length dark hair',
    eyes: 'bright curious brown eyes',
    clothing: 'comfortable casual clothes in warm colors',
    height: 'average height for age, cute build'
  };
  
  const charVisual = [
    `A child named ${character.name}`,
    appearance.age,
    appearance.hair,
    appearance.eyes,
    appearance.clothing,
    appearance.height,
    appearance.specialFeature,
    appearance.accessories?.join(', ')
  ].filter(Boolean).join(', ');
  
  const themeInfo = THEME_CONFIG[theme] || THEME_CONFIG.adventure;
  
  return {
    characterAnchor: {
      name: character.name,
      visualDescription: charVisual,
      personality: character.personality || '',
      traits: character.traits || [],
      ability: character.ability,
      abilityArc: character.ability ? {
        discovery: `pp.1-6: ${character.name} notices hints of ${character.ability} in small, natural ways`,
        practice: `pp.7-14: ${character.name} tries to use ${character.ability}, experiences both success and failure`,
        mastery: `pp.15-17: ${character.ability} becomes THE KEY to solving the main conflict`
      } : undefined
    },
    voiceAndTone: {
      speechStyle: '반말, 따뜻한 톤, 칭찬 중심',
      emotionalRange: '기쁨, 호기심, 용기, 만족',
      prohibitedTones: ['무서움', '폭력', '슬픔 과다', '위협']
    },
    safetyRules: [
      'No scary or threatening content',
      'No violence or physical harm',
      'No abandonment or loss themes',
      'Always safe and warm resolution',
      'Age-appropriate language only'
    ],
    artStyleKit: {
      baseStyle: STYLE_KIT.base,
      palette: 'pastel: lilac, mint, peach, sky blue, soft yellow',
      mood: themeInfo.mood,
      negativePrompt: STYLE_KIT.negative
    }
  };
}

// ====================================================================
// 🎭 PERSONALITY BEHAVIOR GUIDE
// ====================================================================

export const PERSONALITY_PATTERNS: Record<string, { 
  label: string;
  emoji: string;
  action: string; 
  speech: string; 
  problem: string;
  growth: string 
}> = {
  brave: { 
    label: '용감해요', emoji: '🦸',
    action: '두려움을 느껴도 먼저 앞으로 나아가고, 친구들을 보호하려 함',
    speech: '"내가 먼저 해볼게!", "걱정 마, 잘 될 거야!"',
    problem: '직접 부딪혀서 해결하려고 함',
    growth: '무모함을 조절하고 신중함도 배움'
  },
  shy: { 
    label: '수줍어요', emoji: '🙈',
    action: '조용히 관찰하다가 천천히 다가감, 혼자만의 해결책을 찾음',
    speech: '작은 목소리로 말함, "저기... 혹시..." 라고 조심스럽게',
    problem: '조용히 생각하고 천천히 행동함',
    growth: '용기를 내어 목소리를 높이는 순간이 클라이맥스'
  },
  curious: { 
    label: '궁금해요', emoji: '🔍',
    action: '모든 것을 살펴보고 질문하며, 새로운 발견에 눈이 반짝임',
    speech: '"이건 뭐야?", "왜 그래?", "어떻게 된 거야?"',
    problem: '질문하고 탐색하다가 우연히 해답을 발견',
    growth: '호기심이 문제를 해결하는 열쇠가 됨'
  },
  kind: { 
    label: '친절해요', emoji: '💝',
    action: '다른 사람/동물의 어려움을 먼저 알아차리고 도움',
    speech: '"괜찮아?", "내가 도와줄게", "함께 하자"',
    problem: '다른 사람을 도우다가 문제가 해결됨',
    growth: '친절함이 예상치 못한 도움을 불러옴'
  },
  active: { 
    label: '활발해요', emoji: '🏃',
    action: '뛰어다니며 에너지 넘침, 가만히 있지 못함',
    speech: '"빨리 가자!", "와! 신난다!", "또 하고 싶어!"',
    problem: '빠르게 움직여서 해결하려 함',
    growth: '잠시 멈추고 생각하는 것을 배움'
  },
  calm: { 
    label: '차분해요', emoji: '🧘',
    action: '서두르지 않고 천천히, 신중하게 행동함',
    speech: '"천천히 해도 괜찮아", "잠깐, 생각해보자"',
    problem: '차분하게 상황을 파악하고 계획을 세움',
    growth: '때로는 빠르게 결정해야 할 때도 있음을 배움'
  },
  playful: { 
    label: '장난꾸러기', emoji: '😜',
    action: '재미있는 방법으로 문제 해결, 유머로 분위기 전환',
    speech: '"히히", "이거 재밌겠다!", 장난스러운 아이디어 제안',
    problem: '예상치 못한 재미있는 방법으로 해결',
    growth: '장난이 진심이 되는 순간'
  },
  creative: { 
    label: '상상력 짱', emoji: '🎨',
    action: '상상력으로 새로운 방법을 만들어냄',
    speech: '"이렇게 하면 어떨까?", "상상해봐!"',
    problem: '아무도 생각 못한 창의적인 방법 제안',
    growth: '상상이 현실이 되는 순간'
  },
  thoughtful: { 
    label: '생각이 많아요', emoji: '🤔',
    action: '문제를 분석하고 계획을 세움, 패턴을 발견함',
    speech: '"생각해보니까...", "아! 알았어!", "이렇게 하면 될 것 같아"',
    problem: '논리적으로 분석해서 해결책 찾음',
    growth: '생각만으로 안 되는 것도 있음을 깨달음'
  },
  persistent: { 
    label: '포기 안 해요', emoji: '💪',
    action: '실패해도 포기하지 않고 계속 시도함',
    speech: '"한 번 더!", "다시 해볼게", "포기 안 할 거야"',
    problem: '여러 번 시도 끝에 성공',
    growth: '끈기가 기적을 만들어냄'
  }
};

export function buildPersonalityGuide(character: MainCharacter): string {
  const traits = character.traits || [];
  const personality = character.personality || '';
  
  // 기존 한글 키워드와 새 시스템 모두 지원
  const legacyMapping: Record<string, string> = {
    '용감': 'brave', '수줍': 'shy', '호기심': 'curious', '궁금': 'curious',
    '친절': 'kind', '활발': 'active', '차분': 'calm', '장난': 'playful',
    '창의': 'creative', '상상': 'creative', '생각': 'thoughtful', '논리': 'thoughtful',
    '끈기': 'persistent', '포기': 'persistent'
  };
  
  const matchedTraits: string[] = [];
  
  // 1. 새 시스템 trait ID 체크
  for (const traitId of traits) {
    if (PERSONALITY_PATTERNS[traitId]) {
      matchedTraits.push(traitId);
    }
  }
  
  // 2. 기존 personality 문자열에서 키워드 매칭
  if (matchedTraits.length === 0 && personality) {
    for (const [keyword, traitId] of Object.entries(legacyMapping)) {
      if (personality.includes(keyword) && !matchedTraits.includes(traitId)) {
        matchedTraits.push(traitId);
      }
    }
  }
  
  if (matchedTraits.length === 0) {
    return '';
  }
  
  const traitSections = matchedTraits.map(traitId => {
    const p = PERSONALITY_PATTERNS[traitId];
    return `
### ${p.emoji} ${p.label}
- **행동 스타일**: ${p.action}
- **말투**: ${p.speech}
- **문제 해결**: ${p.problem}
- **성장 포인트**: ${p.growth}`;
  }).join('\n');

  return `
## 🎭 성격 스토리 가이드

선택된 성격: ${matchedTraits.map(id => `${PERSONALITY_PATTERNS[id].emoji} ${PERSONALITY_PATTERNS[id].label}`).join(', ')}

${traitSections}

### ⚠️ 성격 일관성 규칙 (MUST)
1. **모든 대화**에서 위 말투 스타일 반영
2. **문제 상황**에서 성격에 맞는 반응
3. **클라이맥스(pp.15-17)**에서 성격의 긍정적 측면이 빛남
4. **성장 포인트**가 이야기 결말에 자연스럽게 녹아듦
`.trim();
}
