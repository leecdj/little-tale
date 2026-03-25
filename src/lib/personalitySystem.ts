/**
 * Little Tale - 아이 친화적 성격 시스템
 * 
 * 설계 원칙:
 * 1. 4-6세: 구체적 행동 + 이모지로 표현
 * 2. 7-10세: 감정/성향 + 구체적 예시
 * 3. 스토리 연결: 각 성격이 이야기에 어떻게 반영되는지 명시
 */

export interface PersonalityTrait {
  id: string;
  // UI 표시용
  label: string;
  emoji: string;
  color: string; // Tailwind color class
  
  // 아이가 이해하기 쉬운 설명
  childFriendlyDesc: string;
  
  // 선택 시 보여줄 예시 행동
  exampleBehavior: string;
  
  // AI 프롬프트용 - 스토리에서 어떻게 행동하는지
  storyBehavior: {
    actionStyle: string;
    dialogueStyle: string;
    problemSolving: string;
    growthArc: string;
  };
  
  // 관련 이모티콘 (선택 시 애니메이션)
  relatedEmojis: string[];
  
  // 추천 조합
  pairsWith: string[];
  
  // 반대 성격 (하나만 선택하게 권장)
  oppositeOf?: string;
}

export interface PersonalityCategory {
  id: string;
  name: string;
  description: string;
  traits: PersonalityTrait[];
}

// ====================================================================
// 🎭 아이 친화적 성격 정의
// ====================================================================

export const PERSONALITY_TRAITS: PersonalityTrait[] = [
  // === 행동 스타일 ===
  {
    id: 'brave',
    label: '용감해요',
    emoji: '🦸',
    color: 'bg-orange-100 text-orange-700 border-orange-300',
    childFriendlyDesc: '무서워도 앞으로 나가요!',
    exampleBehavior: '"내가 먼저 해볼게!" 하고 나서요',
    storyBehavior: {
      actionStyle: '두려움을 느껴도 먼저 앞으로 나아가고, 친구들을 보호하려 함',
      dialogueStyle: '"내가 먼저 해볼게!", "걱정 마, 잘 될 거야!"',
      problemSolving: '직접 부딪혀서 해결하려고 함',
      growthArc: '무모함을 조절하고 신중함도 배움'
    },
    relatedEmojis: ['💪', '⚔️', '🛡️'],
    pairsWith: ['curious', 'active'],
    oppositeOf: 'shy'
  },
  {
    id: 'shy',
    label: '수줍어요',
    emoji: '🙈',
    color: 'bg-pink-100 text-pink-700 border-pink-300',
    childFriendlyDesc: '처음엔 조용하지만 마음은 따뜻해요',
    exampleBehavior: '새 친구 앞에서 살짝 숨어요',
    storyBehavior: {
      actionStyle: '조용히 관찰하다가 천천히 다가감, 혼자만의 해결책을 찾음',
      dialogueStyle: '작은 목소리로 말함, "저기... 혹시..." 라고 조심스럽게',
      problemSolving: '조용히 생각하고 천천히 행동함',
      growthArc: '용기를 내어 목소리를 높이는 순간이 클라이맥스'
    },
    relatedEmojis: ['💕', '🌸', '🐚'],
    pairsWith: ['kind', 'thoughtful'],
    oppositeOf: 'brave'
  },
  {
    id: 'curious',
    label: '궁금해요',
    emoji: '🔍',
    color: 'bg-purple-100 text-purple-700 border-purple-300',
    childFriendlyDesc: '"이건 뭐야?" 질문을 많이 해요',
    exampleBehavior: '새로운 것을 보면 꼭 만져보고 싶어요',
    storyBehavior: {
      actionStyle: '모든 것을 살펴보고 질문하며, 새로운 발견에 눈이 반짝임',
      dialogueStyle: '"이건 뭐야?", "왜 그래?", "어떻게 된 거야?"',
      problemSolving: '질문하고 탐색하다가 우연히 해답을 발견',
      growthArc: '호기심이 문제를 해결하는 열쇠가 됨'
    },
    relatedEmojis: ['❓', '💡', '🌟'],
    pairsWith: ['brave', 'creative']
  },
  {
    id: 'kind',
    label: '친절해요',
    emoji: '💝',
    color: 'bg-rose-100 text-rose-700 border-rose-300',
    childFriendlyDesc: '친구가 슬프면 같이 있어줘요',
    exampleBehavior: '넘어진 친구를 일으켜 줘요',
    storyBehavior: {
      actionStyle: '다른 사람/동물의 어려움을 먼저 알아차리고 도움',
      dialogueStyle: '"괜찮아?", "내가 도와줄게", "함께 하자"',
      problemSolving: '다른 사람을 도우다가 문제가 해결됨',
      growthArc: '친절함이 예상치 못한 도움을 불러옴'
    },
    relatedEmojis: ['❤️', '🤗', '🌷'],
    pairsWith: ['shy', 'careful']
  },
  {
    id: 'active',
    label: '활발해요',
    emoji: '🏃',
    color: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    childFriendlyDesc: '뛰어다니는 게 제일 좋아요!',
    exampleBehavior: '가만히 있지 못하고 이리저리 뛰어다녀요',
    storyBehavior: {
      actionStyle: '뛰어다니며 에너지 넘침, 가만히 있지 못함',
      dialogueStyle: '"빨리 가자!", "와! 신난다!", "또 하고 싶어!"',
      problemSolving: '빠르게 움직여서 해결하려 함',
      growthArc: '잠시 멈추고 생각하는 것을 배움'
    },
    relatedEmojis: ['⚡', '🎉', '🌈'],
    pairsWith: ['brave', 'playful'],
    oppositeOf: 'calm'
  },
  {
    id: 'calm',
    label: '차분해요',
    emoji: '🧘',
    color: 'bg-sky-100 text-sky-700 border-sky-300',
    childFriendlyDesc: '천천히 생각하고 행동해요',
    exampleBehavior: '급하지 않고 천천히 해요',
    storyBehavior: {
      actionStyle: '서두르지 않고 천천히, 신중하게 행동함',
      dialogueStyle: '"천천히 해도 괜찮아", "잠깐, 생각해보자"',
      problemSolving: '차분하게 상황을 파악하고 계획을 세움',
      growthArc: '때로는 빠르게 결정해야 할 때도 있음을 배움'
    },
    relatedEmojis: ['☁️', '🍃', '🌙'],
    pairsWith: ['thoughtful', 'kind'],
    oppositeOf: 'active'
  },
  {
    id: 'playful',
    label: '장난꾸러기',
    emoji: '😜',
    color: 'bg-lime-100 text-lime-700 border-lime-300',
    childFriendlyDesc: '웃기고 재밌는 것을 좋아해요',
    exampleBehavior: '친구들을 웃기려고 재미있는 행동을 해요',
    storyBehavior: {
      actionStyle: '재미있는 방법으로 문제 해결, 유머로 분위기 전환',
      dialogueStyle: '"히히", "이거 재밌겠다!", 장난스러운 아이디어 제안',
      problemSolving: '예상치 못한 재미있는 방법으로 해결',
      growthArc: '장난이 진심이 되는 순간'
    },
    relatedEmojis: ['🎭', '🤪', '🎈'],
    pairsWith: ['active', 'creative']
  },
  {
    id: 'creative',
    label: '상상력 짱',
    emoji: '🎨',
    color: 'bg-indigo-100 text-indigo-700 border-indigo-300',
    childFriendlyDesc: '머릿속에 멋진 아이디어가 많아요',
    exampleBehavior: '구름을 보고 다양한 모양을 상상해요',
    storyBehavior: {
      actionStyle: '상상력으로 새로운 방법을 만들어냄',
      dialogueStyle: '"이렇게 하면 어떨까?", "상상해봐!"',
      problemSolving: '아무도 생각 못한 창의적인 방법 제안',
      growthArc: '상상이 현실이 되는 순간'
    },
    relatedEmojis: ['✨', '🌈', '🦋'],
    pairsWith: ['curious', 'playful']
  },
  {
    id: 'thoughtful',
    label: '생각이 많아요',
    emoji: '🤔',
    color: 'bg-teal-100 text-teal-700 border-teal-300',
    childFriendlyDesc: '먼저 생각하고 행동해요',
    exampleBehavior: '"왜 그럴까?" 하고 혼자 생각에 빠져요',
    storyBehavior: {
      actionStyle: '문제를 분석하고 계획을 세움, 패턴을 발견함',
      dialogueStyle: '"생각해보니까...", "아! 알았어!", "이렇게 하면 될 것 같아"',
      problemSolving: '논리적으로 분석해서 해결책 찾음',
      growthArc: '생각만으로 안 되는 것도 있음을 깨달음'
    },
    relatedEmojis: ['💭', '📚', '🔮'],
    pairsWith: ['calm', 'curious']
  },
  {
    id: 'persistent',
    label: '포기 안 해요',
    emoji: '💪',
    color: 'bg-amber-100 text-amber-700 border-amber-300',
    childFriendlyDesc: '어려워도 끝까지 해봐요',
    exampleBehavior: '넘어져도 다시 일어나서 도전해요',
    storyBehavior: {
      actionStyle: '실패해도 포기하지 않고 계속 시도함',
      dialogueStyle: '"한 번 더!", "다시 해볼게", "포기 안 할 거야"',
      problemSolving: '여러 번 시도 끝에 성공',
      growthArc: '끈기가 기적을 만들어냄'
    },
    relatedEmojis: ['🏆', '⭐', '🎯'],
    pairsWith: ['brave', 'thoughtful']
  }
];

// ====================================================================
// 📦 카테고리로 묶기 (UI용)
// ====================================================================

export const PERSONALITY_CATEGORIES: PersonalityCategory[] = [
  {
    id: 'action',
    name: '행동 스타일',
    description: '친구들과 어떻게 지내나요?',
    traits: PERSONALITY_TRAITS.filter(t => 
      ['brave', 'shy', 'active', 'calm'].includes(t.id)
    )
  },
  {
    id: 'mind',
    name: '생각 스타일',
    description: '어떻게 생각하나요?',
    traits: PERSONALITY_TRAITS.filter(t => 
      ['curious', 'creative', 'thoughtful'].includes(t.id)
    )
  },
  {
    id: 'heart',
    name: '마음 스타일',
    description: '마음이 어떤가요?',
    traits: PERSONALITY_TRAITS.filter(t => 
      ['kind', 'playful', 'persistent'].includes(t.id)
    )
  }
];

// ====================================================================
// 🔧 헬퍼 함수
// ====================================================================

export function getTraitById(id: string): PersonalityTrait | undefined {
  return PERSONALITY_TRAITS.find(t => t.id === id);
}

export function getTraitsForStoryPrompt(traitIds: string[]): string {
  const traits = traitIds.map(id => getTraitById(id)).filter(Boolean) as PersonalityTrait[];
  
  if (traits.length === 0) return '';
  
  const behaviors = traits.map(t => `
**${t.label} (${t.emoji})**
- 행동: ${t.storyBehavior.actionStyle}
- 말투: ${t.storyBehavior.dialogueStyle}
- 문제해결: ${t.storyBehavior.problemSolving}
- 성장: ${t.storyBehavior.growthArc}
`).join('\n');

  return `
## 🎭 성격 기반 스토리 가이드

선택된 성격: ${traits.map(t => `${t.emoji} ${t.label}`).join(', ')}

${behaviors}

**성격 일관성 규칙:**
- 모든 대화에서 위 말투 스타일 반영
- 문제 상황에서 성격에 맞는 반응
- 클라이맥스에서 성격의 긍정적 측면이 빛남
`;
}

export function getChildFriendlyDescription(traitIds: string[]): string {
  const traits = traitIds.map(id => getTraitById(id)).filter(Boolean) as PersonalityTrait[];
  return traits.map(t => t.childFriendlyDesc).join(' 그리고 ');
}

// 성격 조합 추천
export function getRecommendedPairs(traitId: string): string[] {
  const trait = getTraitById(traitId);
  return trait?.pairsWith || [];
}

// 반대 성격 체크 (경고용)
export function hasConflictingTraits(traitIds: string[]): { hasConflict: boolean; conflicts: string[][] } {
  const conflicts: string[][] = [];
  
  for (const id of traitIds) {
    const trait = getTraitById(id);
    if (trait?.oppositeOf && traitIds.includes(trait.oppositeOf)) {
      conflicts.push([id, trait.oppositeOf]);
    }
  }
  
  return {
    hasConflict: conflicts.length > 0,
    conflicts
  };
}
