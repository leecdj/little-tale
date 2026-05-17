/**
 * Little Tale Question System v1.0
 * 
 * 다양성 + 적응성 + 자연스러움을 갖춘 질문 시스템
 * - 10가지 이상 시작 패턴
 * - Phase별 15개 이상 질문 후보
 * - 30가지 이상 칭찬 변형
 * - 적응형 질문 선택
 */

import type { WriterLevel, ChatPhase } from "./types.ts";

// Re-export QuestionIntent for external use
export type QuestionIntent =
  | 'WORLD'        // 배경/장소
  | 'CHARACTER'    // 성격/소품/능력
  | 'RELATION'     // 누구와 함께?
  | 'ACTION'       // 무엇을 할까?
  | 'EMOTION'      // 기분/두려움/용기
  | 'CHOICE'       // 선택/갈림길 (strong 레벨)
  | 'MAGIC_RULE'   // 마법 규칙
  | 'CONFLICT_SEED' // 작은 문제의 씨앗
  | 'DISCOVERY'    // 새 발견, 신비
  | 'CHALLENGE';   // 성장 도전, 시련

// ====================================================================
// 📐 TYPES & INTERFACES
// ====================================================================

export interface QuestionContext {
  characterName: string;
  level: WriterLevel;
  phase: ChatPhase;
  questionNumber: number;
  previousAnswers: Array<{ question: string; answer: string }>;
  detectedInterests: string[];
  lastAnswerLength: number;
}

export interface QuestionTemplate {
  template: string;
  intent: QuestionIntent;
  minAge: number; // 4 = sprout only, 6 = both, 7 = strong only
  requiresContext?: boolean; // 이전 답변 필요 여부
  followUp?: boolean; // 후속 질문용
}

export interface StartPattern {
  id: string;
  description: string;
  template: string;
  weight: number; // 선택 확률 가중치
}

// ====================================================================
// 🎯 INTEREST DETECTION (관심사 감지)
// ====================================================================

const INTEREST_KEYWORDS: Record<string, string[]> = {
  magic: ['마법', '마녀', '마법사', '요정', '주문', '지팡이', '날다', '날개', '투명', '변신'],
  adventure: ['탐험', '모험', '여행', '발견', '숲', '산', '바다', '동굴', '보물', '지도', '나침반'],
  animals: ['동물', '강아지', '고양이', '토끼', '새', '물고기', '곰', '사자', '용', '공룡', '유니콘'],
  space: ['별', '달', '우주', '로켓', '행성', '은하', '외계인', '하늘'],
  nature: ['꽃', '나무', '숲', '바다', '강', '산', '구름', '비', '무지개', '눈'],
  friends: ['친구', '같이', '함께', '놀다', '사이좋게'],
  family: ['엄마', '아빠', '할머니', '할아버지', '동생', '언니', '오빠', '누나', '형'],
  food: ['과자', '사탕', '케이크', '아이스크림', '과일', '먹다', '맛있는'],
  play: ['놀이터', '그네', '미끄럼틀', '공', '장난감', '인형', '블록', '게임'],
  creative: ['그리다', '만들다', '색칠', '그림', '노래', '춤', '음악'],
};

export function detectInterests(answer: string): string[] {
  const interests: string[] = [];
  for (const [interest, keywords] of Object.entries(INTEREST_KEYWORDS)) {
    if (keywords.some(kw => answer.includes(kw))) {
      interests.push(interest);
    }
  }
  return interests;
}

// ====================================================================
// 🎬 START PATTERNS (10가지 이상 시작 패턴)
// ====================================================================

export const START_PATTERNS: StartPattern[] = [
  // 패턴 1: 직접 질문 (Direct)
  {
    id: 'direct_place',
    description: '바로 장소 질문',
    template: '{name}이는 어디에 살아?',
    weight: 15
  },
  {
    id: 'direct_like',
    description: '바로 좋아하는 것 질문',
    template: '{name}이가 제일 좋아하는 게 뭐야?',
    weight: 15
  },
  
  // 패턴 2: 감각 질문 (Sensory)
  {
    id: 'sensory_see',
    description: '눈을 뜨면 뭐가 보여?',
    template: '{name}이가 아침에 눈을 떴어. 뭐가 보여?',
    weight: 12
  },
  {
    id: 'sensory_hear',
    description: '귀 기울이면 뭐가 들려?',
    template: '{name}이가 귀를 기울였어. 무슨 소리가 들려?',
    weight: 10
  },
  
  // 패턴 3: 특별한 날 (Special Day)
  {
    id: 'special_day',
    description: '오늘은 특별한 날',
    template: '오늘은 {name}이한테 특별한 날이야. 무슨 날일까?',
    weight: 12
  },
  
  // 패턴 4: 소중한 물건 (Object)
  {
    id: 'favorite_object',
    description: '소중한 물건 질문',
    template: '{name}이가 제일 아끼는 물건이 뭐야?',
    weight: 12
  },
  {
    id: 'special_object',
    description: '특별한 물건 발견',
    template: '{name}이가 특별한 걸 발견했어! 뭘까?',
    weight: 10
  },
  
  // 패턴 5: 꿈/소원 (Dream)
  {
    id: 'wish',
    description: '소원 질문',
    template: '{name}이의 소원이 뭐야?',
    weight: 10
  },
  {
    id: 'dream',
    description: '꿈 질문',
    template: '{name}이가 꿈에서 뭘 봤어?',
    weight: 8
  },
  
  // 패턴 6: 친구/동반자 (Companion)
  {
    id: 'best_friend',
    description: '가장 친한 친구',
    template: '{name}이의 가장 친한 친구는 누구야?',
    weight: 10
  },
  
  // 패턴 7: 능력/잘하는 것 (Ability)
  {
    id: 'good_at',
    description: '잘하는 것 질문',
    template: '{name}이가 제일 잘하는 게 뭐야?',
    weight: 10
  },
  
  // 패턴 8: 오늘의 기분 (Emotion)
  {
    id: 'feeling_today',
    description: '오늘 기분',
    template: '{name}이 오늘 기분이 어때?',
    weight: 8
  },
  
  // 패턴 9: 하고 싶은 것 (Desire)
  {
    id: 'want_to_do',
    description: '하고 싶은 것',
    template: '{name}이가 오늘 제일 하고 싶은 건 뭐야?',
    weight: 10
  },
  
  // 패턴 10: 갑자기 일어난 일 (Sudden Event) - strong 레벨용
  {
    id: 'sudden_event',
    description: '갑자기 일어난 일',
    template: '어느 날, {name}이에게 신기한 일이 일어났어. 무슨 일일까?',
    weight: 8
  },
];

// ====================================================================
// 💬 PHASE-SPECIFIC QUESTION POOLS (Phase별 질문 풀)
// ====================================================================

export const QUESTION_POOLS: Record<ChatPhase, Record<WriterLevel, QuestionTemplate[]>> = {
  // ============ PHASE A: 도입 (Q1-4) ============
  A: {
    sprout: [
      // WORLD - 장소/배경
      { template: '{name}이는 어디에 살아?', intent: 'WORLD', minAge: 4 },
      { template: '{name}이 집 근처에 뭐가 있어?', intent: 'WORLD', minAge: 4 },
      { template: '{name}이가 제일 좋아하는 장소는 어디야?', intent: 'WORLD', minAge: 4 },
      { template: '창밖에 뭐가 보여?', intent: 'WORLD', minAge: 4, requiresContext: true },
      { template: '{name}이 방에는 뭐가 있어?', intent: 'WORLD', minAge: 4 },
      
      // CHARACTER - 성격/특징
      { template: '{name}이는 어떤 성격이야?', intent: 'CHARACTER', minAge: 4 },
      { template: '{name}이가 제일 좋아하는 건 뭐야?', intent: 'CHARACTER', minAge: 4 },
      { template: '{name}이는 뭘 잘해?', intent: 'CHARACTER', minAge: 4 },
      { template: '{name}이가 싫어하는 건 뭐야?', intent: 'CHARACTER', minAge: 4 },
      { template: '{name}이는 무슨 색을 좋아해?', intent: 'CHARACTER', minAge: 4 },
      
      // RELATION - 관계
      { template: '{name}이의 친한 친구는 누구야?', intent: 'RELATION', minAge: 4 },
      { template: '{name}이랑 같이 사는 사람은 누구야?', intent: 'RELATION', minAge: 4 },
      { template: '{name}이가 좋아하는 동물 친구가 있어?', intent: 'RELATION', minAge: 4 },
      
      // EMOTION - 감정
      { template: '{name}이 오늘 기분이 어때?', intent: 'EMOTION', minAge: 4 },
      { template: '{name}이가 기쁠 때 뭘 해?', intent: 'EMOTION', minAge: 4 },
    ],
    strong: [
      // WORLD
      { template: '{name}이가 사는 곳은 어떻게 생겼어?', intent: 'WORLD', minAge: 6 },
      { template: '{name}이 마을에서 제일 특별한 장소는 어디야?', intent: 'WORLD', minAge: 6 },
      { template: '창문을 열면 어떤 풍경이 보여?', intent: 'WORLD', minAge: 6 },
      { template: '{name}이가 자주 가는 비밀 장소가 있어?', intent: 'WORLD', minAge: 7 },
      { template: '이 세상에서 가장 신비로운 곳은 어디일까?', intent: 'WORLD', minAge: 7 },
      
      // CHARACTER
      { template: '{name}이만의 특별한 점이 뭐야?', intent: 'CHARACTER', minAge: 6 },
      { template: '{name}이가 다른 애들과 다른 점은 뭐야?', intent: 'CHARACTER', minAge: 7 },
      { template: '{name}이가 비밀로 하고 있는 게 있어?', intent: 'CHARACTER', minAge: 7 },
      { template: '{name}이만 알고 있는 비밀이 뭐야?', intent: 'CHARACTER', minAge: 7 },
      { template: '{name}이가 제일 자신 있는 건 뭐야?', intent: 'CHARACTER', minAge: 6 },
      
      // RELATION
      { template: '{name}이가 가장 믿는 친구는 누구야?', intent: 'RELATION', minAge: 6 },
      { template: '{name}이와 친구가 처음 만난 날 얘기해줘', intent: 'RELATION', minAge: 7 },
      { template: '누가 {name}이를 도와줄 수 있을까?', intent: 'RELATION', minAge: 6 },
      
      // EMOTION
      { template: '{name}이가 요즘 고민하는 게 있어?', intent: 'EMOTION', minAge: 7 },
      { template: '{name}이가 제일 행복할 때는 언제야?', intent: 'EMOTION', minAge: 6 },
    ]
  },

  // ============ PHASE B: 변화 시작 (Q5-8) ============
  B: {
    sprout: [
      // ACTION - 행동
      { template: '{name}이가 오늘 뭘 하고 싶어?', intent: 'ACTION', minAge: 4 },
      { template: '그래서 {name}이가 어떻게 했어?', intent: 'ACTION', minAge: 4, requiresContext: true },
      { template: '{name}이가 다음에 뭘 할까?', intent: 'ACTION', minAge: 4, followUp: true },
      { template: '{name}이가 달려갔어! 어디로?', intent: 'ACTION', minAge: 4 },
      { template: '{name}이가 뭔가를 발견했어! 뭘까?', intent: 'ACTION', minAge: 4 },
      
      // MAGIC_RULE - 신비로운 요소
      { template: '갑자기 신기한 일이 일어났어! 무슨 일이야?', intent: 'MAGIC_RULE', minAge: 4 },
      { template: '반짝반짝 빛나는 게 나타났어. 뭘까?', intent: 'MAGIC_RULE', minAge: 4 },
      { template: '{name}이가 특별한 힘을 얻었어! 어떤 힘이야?', intent: 'MAGIC_RULE', minAge: 4 },
      { template: '마법 같은 일이 일어났어. 어떤 거야?', intent: 'MAGIC_RULE', minAge: 4 },
      
      // WORLD (확장)
      { template: '{name}이가 새로운 곳에 도착했어! 어떤 곳이야?', intent: 'WORLD', minAge: 4 },
      { template: '여기는 어떻게 생겼어?', intent: 'WORLD', minAge: 4, requiresContext: true },
      { template: '뭐가 보여?', intent: 'WORLD', minAge: 4, requiresContext: true },
      
      // RELATION (새로운 만남)
      { template: '누군가 나타났어! 누구야?', intent: 'RELATION', minAge: 4 },
      { template: '새로운 친구를 만났어. 어떻게 생겼어?', intent: 'RELATION', minAge: 4 },
      { template: '그 친구 이름이 뭐야?', intent: 'RELATION', minAge: 4, followUp: true },
    ],
    strong: [
      // ACTION
      { template: '{name}이가 결심했어. 뭘 하기로 했어?', intent: 'ACTION', minAge: 6 },
      { template: '용기를 내서 {name}이가 뭘 했어?', intent: 'ACTION', minAge: 7 },
      { template: '그 순간 {name}이는 어떤 선택을 했어?', intent: 'ACTION', minAge: 7, requiresContext: true },
      { template: '{name}이가 모험을 시작했어! 어디로 갔어?', intent: 'ACTION', minAge: 6 },
      { template: '다음엔 뭘 해볼까?', intent: 'ACTION', minAge: 6, followUp: true },
      
      // MAGIC_RULE
      { template: '이 세상에는 특별한 규칙이 있어. 어떤 규칙일까?', intent: 'MAGIC_RULE', minAge: 7 },
      { template: '{name}이가 신비로운 힘을 느꼈어. 어떤 느낌이야?', intent: 'MAGIC_RULE', minAge: 6 },
      { template: '이 마법의 비밀은 뭘까?', intent: 'MAGIC_RULE', minAge: 7 },
      { template: '특별한 물건을 발견했어! 어떤 힘이 있을까?', intent: 'MAGIC_RULE', minAge: 6 },
      
      // WORLD
      { template: '처음 보는 세계야! 어떤 곳이야?', intent: 'WORLD', minAge: 6 },
      { template: '이곳의 분위기가 어때?', intent: 'WORLD', minAge: 7, requiresContext: true },
      
      // RELATION
      { template: '신비로운 존재를 만났어. 누구야?', intent: 'RELATION', minAge: 7 },
      { template: '그 친구는 어떤 성격이야?', intent: 'RELATION', minAge: 6, followUp: true },
      { template: '왜 그 친구가 {name}이를 도와주려고 해?', intent: 'RELATION', minAge: 7 },
      { template: '함께 가기로 한 친구가 있어?', intent: 'RELATION', minAge: 6 },
    ]
  },

  // ============ PHASE C: 발견과 성장 (Q9-12) ============
  C: {
    sprout: [
      // ACTION (발전)
      { template: '{name}이가 연습했어! 뭘 연습했어?', intent: 'ACTION', minAge: 4 },
      { template: '처음엔 잘 안 됐어. 그다음엔?', intent: 'ACTION', minAge: 4, followUp: true },
      { template: '드디어 성공했어! 기분이 어때?', intent: 'EMOTION', minAge: 4 },
      { template: '{name}이가 더 잘하게 됐어! 어떻게?', intent: 'ACTION', minAge: 4 },
      
      // EMOTION
      { template: '지금 {name}이 기분이 어때?', intent: 'EMOTION', minAge: 4 },
      { template: '신나는 일이 있어! 뭔데?', intent: 'EMOTION', minAge: 4 },
      { template: '뿌듯해! 왜?', intent: 'EMOTION', minAge: 4, requiresContext: true },
      { template: '{name}이가 웃고 있어. 왜 웃어?', intent: 'EMOTION', minAge: 4 },
      
      // WORLD (심화)
      { template: '더 깊이 들어갔어. 뭐가 보여?', intent: 'WORLD', minAge: 4, requiresContext: true },
      { template: '새로운 걸 발견했어! 뭘까?', intent: 'WORLD', minAge: 4 },
      { template: '예쁜 곳이 나타났어. 어떻게 생겼어?', intent: 'WORLD', minAge: 4 },
      
      // RELATION (심화)
      { template: '친구랑 뭘 했어?', intent: 'RELATION', minAge: 4 },
      { template: '같이 해서 더 재밌었어! 뭘 했어?', intent: 'RELATION', minAge: 4 },
      { template: '친구가 뭐라고 했어?', intent: 'RELATION', minAge: 4, followUp: true },
      { template: '둘이 함께 뭘 만들었어?', intent: 'RELATION', minAge: 4 },
    ],
    strong: [
      // ACTION
      { template: '{name}이의 능력이 점점 강해지고 있어! 어떻게 느껴?', intent: 'ACTION', minAge: 6 },
      { template: '실패했지만 다시 도전했어. 이번엔 뭘 다르게 했어?', intent: 'ACTION', minAge: 7, requiresContext: true },
      { template: '{name}이가 깨달은 게 있어. 뭘 깨달았어?', intent: 'ACTION', minAge: 7 },
      { template: '한 단계 성장했어! 어떤 변화가 있어?', intent: 'ACTION', minAge: 7 },
      
      // EMOTION
      { template: '마음속에서 용기가 자라고 있어. 어떤 느낌이야?', intent: 'EMOTION', minAge: 7 },
      { template: '자신감이 생겼어! 왜 그럴까?', intent: 'EMOTION', minAge: 6 },
      { template: '{name}이 안에서 뭔가 변하고 있어. 뭘까?', intent: 'EMOTION', minAge: 7 },
      { template: '가슴이 두근두근해. 왜?', intent: 'EMOTION', minAge: 6 },
      
      // WORLD
      { template: '이 장소에 숨겨진 비밀이 있어. 뭘까?', intent: 'WORLD', minAge: 7 },
      { template: '더 깊은 곳으로 갔어. 분위기가 어떻게 달라졌어?', intent: 'WORLD', minAge: 7, requiresContext: true },
      { template: '놀라운 풍경이 펼쳐졌어! 어떤 모습이야?', intent: 'WORLD', minAge: 6 },
      
      // RELATION
      { template: '친구와 마음이 더 가까워졌어. 어떻게?', intent: 'RELATION', minAge: 7 },
      { template: '서로를 더 이해하게 됐어. 어떤 대화를 나눴어?', intent: 'RELATION', minAge: 7 },
      { template: '함께라서 더 강해졌어! 어떻게?', intent: 'RELATION', minAge: 6 },
      { template: '친구가 비밀을 알려줬어. 뭐야?', intent: 'RELATION', minAge: 7 },
    ]
  },

  // ============ PHASE D: 갈등과 선택 (Q13-16) ============
  D: {
    sprout: [
      // CONFLICT_SEED
      { template: '어? 뭔가 이상해! 무슨 일이야?', intent: 'CONFLICT_SEED', minAge: 4 },
      { template: '앗, 문제가 생겼어! 어떤 문제야?', intent: 'CONFLICT_SEED', minAge: 4 },
      { template: '어려운 일이 생겼어. 뭔데?', intent: 'CONFLICT_SEED', minAge: 4 },
      { template: '길이 막혔어! 어떻게 할까?', intent: 'CONFLICT_SEED', minAge: 4 },
      { template: '누가 도움이 필요해! 누구야?', intent: 'CONFLICT_SEED', minAge: 4 },
      
      // CHOICE
      { template: '두 갈래 길이 있어! 어디로 갈까?', intent: 'CHOICE', minAge: 4 },
      { template: '{name}이가 어떻게 할까?', intent: 'CHOICE', minAge: 4, requiresContext: true },
      { template: '도와줄까, 그냥 갈까?', intent: 'CHOICE', minAge: 4 },
      
      // EMOTION (용기)
      { template: '무서워? 괜찮아?', intent: 'EMOTION', minAge: 4, requiresContext: true },
      { template: '{name}이가 용기를 냈어! 어떻게?', intent: 'EMOTION', minAge: 4 },
      { template: '할 수 있을까? {name}이는 뭐라고 생각해?', intent: 'EMOTION', minAge: 4 },
      
      // ACTION (해결 시도)
      { template: '뭘 해볼까?', intent: 'ACTION', minAge: 4 },
      { template: '{name}이가 시도했어! 뭘?', intent: 'ACTION', minAge: 4 },
      { template: '다시 해볼까?', intent: 'ACTION', minAge: 4, followUp: true },
      { template: '방법을 찾았어! 뭐야?', intent: 'ACTION', minAge: 4 },
    ],
    strong: [
      // CONFLICT_SEED
      { template: '가장 큰 어려움이 나타났어. 뭘까?', intent: 'CONFLICT_SEED', minAge: 6 },
      { template: '예상하지 못한 문제가 생겼어! 무슨 일이야?', intent: 'CONFLICT_SEED', minAge: 7 },
      { template: '모든 게 위험해졌어. 어떤 상황이야?', intent: 'CONFLICT_SEED', minAge: 7 },
      { template: '이대로는 안 돼! 왜?', intent: 'CONFLICT_SEED', minAge: 6, requiresContext: true },
      { template: '시간이 얼마 없어! 무슨 일이 일어나고 있어?', intent: 'CONFLICT_SEED', minAge: 7 },
      
      // CHOICE
      { template: '중요한 선택을 해야 해. 어떤 선택지가 있어?', intent: 'CHOICE', minAge: 7 },
      { template: '쉬운 길과 어려운 길, {name}이는 어떤 걸 선택해?', intent: 'CHOICE', minAge: 6 },
      { template: '포기할까, 끝까지 할까?', intent: 'CHOICE', minAge: 6 },
      { template: '혼자 갈까, 친구를 기다릴까?', intent: 'CHOICE', minAge: 7 },
      
      // EMOTION
      { template: '두려움이 밀려와. {name}이는 어떻게 느껴?', intent: 'EMOTION', minAge: 7 },
      { template: '포기하고 싶은 마음도 들어. 어떻게 이겨낼까?', intent: 'EMOTION', minAge: 7 },
      { template: '마음속에서 뭔가가 속삭여. 뭐라고 해?', intent: 'EMOTION', minAge: 7 },
      
      // ACTION
      { template: '이 상황을 바꾸려면 뭘 해야 할까?', intent: 'ACTION', minAge: 7 },
      { template: '마지막 방법이 있어. 뭘까?', intent: 'ACTION', minAge: 7 },
      { template: '{name}이가 결심했어! 뭘 하기로 했어?', intent: 'ACTION', minAge: 6, requiresContext: true },
    ]
  },

  // ============ PHASE E: 클라이맥스 (Q17-18) ============
  E: {
    sprout: [
      // MAGIC_RULE (능력 발휘)
      { template: '{name}이가 특별한 힘을 썼어! 어떻게?', intent: 'MAGIC_RULE', minAge: 4 },
      { template: '마법 같은 일이 일어났어! 뭐야?', intent: 'MAGIC_RULE', minAge: 4 },
      { template: '{name}이의 능력이 빛났어! 어떻게 됐어?', intent: 'MAGIC_RULE', minAge: 4 },
      
      // ACTION (해결)
      { template: '드디어 해냈어! 어떻게?', intent: 'ACTION', minAge: 4 },
      { template: '문제가 해결됐어! 뭐가 달라졌어?', intent: 'ACTION', minAge: 4 },
      { template: '{name}이가 성공했어! 기분이 어때?', intent: 'EMOTION', minAge: 4 },
      
      // EMOTION (승리)
      { template: '와! 잘했어! 기분이 어때?', intent: 'EMOTION', minAge: 4 },
      { template: '모두가 기뻐했어! 뭐라고 했어?', intent: 'EMOTION', minAge: 4 },
    ],
    strong: [
      // MAGIC_RULE
      { template: '마침내 {name}이의 진짜 힘이 깨어났어! 어떻게 발휘했어?', intent: 'MAGIC_RULE', minAge: 6 },
      { template: '모든 걸 바꿀 순간이야! {name}이가 뭘 했어?', intent: 'MAGIC_RULE', minAge: 7 },
      { template: '능력이 가장 강해지는 순간! 어떤 느낌이야?', intent: 'MAGIC_RULE', minAge: 7 },
      
      // ACTION
      { template: '결정적인 순간에 {name}이가 선택을 했어. 어떤 선택?', intent: 'ACTION', minAge: 7 },
      { template: '모든 노력이 하나로 모였어! 어떤 결과가 나왔어?', intent: 'ACTION', minAge: 7 },
      { template: '기적 같은 일이 일어났어! 뭐야?', intent: 'ACTION', minAge: 6 },
      
      // EMOTION
      { template: '가장 큰 용기를 낸 순간! 어떤 기분이야?', intent: 'EMOTION', minAge: 7 },
      { template: '해냈다는 걸 깨달았을 때, 어떤 감정이 밀려왔어?', intent: 'EMOTION', minAge: 7 },
    ]
  },

  // ============ PHASE F: 마무리 (Q19-20) ============
  F: {
    sprout: [
      // EMOTION (기쁨)
      { template: '모두가 축하해줬어! 누가 뭐라고 했어?', intent: 'EMOTION', minAge: 4 },
      { template: '{name}이가 행복해! 왜?', intent: 'EMOTION', minAge: 4 },
      { template: '오늘 하루 어땠어?', intent: 'EMOTION', minAge: 4 },
      
      // RELATION (감사)
      { template: '친구에게 고마워! 뭐라고 말할까?', intent: 'RELATION', minAge: 4 },
      { template: '집에 돌아왔어! 누가 기다리고 있었어?', intent: 'RELATION', minAge: 4 },
      { template: '가족에게 오늘 일을 얘기했어. 뭐라고 했어?', intent: 'RELATION', minAge: 4 },
      
      // ACTION (마무리)
      { template: '다음에 또 모험하고 싶어?', intent: 'ACTION', minAge: 4 },
      { template: '{name}이의 이야기 어떻게 끝날까?', intent: 'ACTION', minAge: 4 },
    ],
    strong: [
      // EMOTION
      { template: '모험을 돌아보며 {name}이가 깨달은 게 있어. 뭘까?', intent: 'EMOTION', minAge: 7 },
      { template: '성장한 자신을 보며 어떤 생각이 들어?', intent: 'EMOTION', minAge: 7 },
      { template: '이 경험이 {name}이를 어떻게 변화시켰어?', intent: 'EMOTION', minAge: 7 },
      
      // RELATION
      { template: '함께한 친구에게 하고 싶은 말이 있어?', intent: 'RELATION', minAge: 6 },
      { template: '앞으로 친구와 어떻게 지내고 싶어?', intent: 'RELATION', minAge: 7 },
      { template: '돌아와서 가족에게 뭘 보여주고 싶어?', intent: 'RELATION', minAge: 6 },
      
      // ACTION
      { template: '{name}이의 다음 꿈은 뭘까?', intent: 'ACTION', minAge: 6 },
      { template: '이 이야기가 끝나면 {name}이는 뭘 할까?', intent: 'ACTION', minAge: 7 },
    ]
  }
};

// ====================================================================
// 🌟 PRAISE POOL (30가지 이상 칭찬 변형)
// ====================================================================

export const PRAISE_POOLS: Record<WriterLevel, string[]> = {
  sprout: [
    // 기본 칭찬 (10개)
    '우와! 정말?',
    '오! 대단해!',
    '와! 멋지다!',
    '진짜? 신기해!',
    '좋아좋아!',
    '그렇구나!',
    '아하! 그렇구나!',
    '오호! 재밌다!',
    '우와! 그랬어?',
    '헤헤, 재밌겠다!',
    
    // 구체적 반응 (10개)
    '그거 진짜 좋은 생각이야!',
    '그거 듣고 나도 신났어!',
    '정말 특별한데?',
    '너무 귀엽다!',
    '완전 멋있어!',
    '나도 그거 좋아!',
    '어머! 그랬구나!',
    '와! 상상력 최고!',
    '오! 그건 처음 들어봐!',
    '우와, 진짜 신기해!',
    
    // 격려형 (10개)
    '잘 생각했어!',
    '너 정말 대단해!',
    '역시 최고야!',
    '기발한데?',
    '창의력 짱!',
    '센스 있어!',
    '그 생각 좋아!',
    '완전 기대돼!',
    '두근두근해!',
    '나도 해보고 싶다!',
  ],
  strong: [
    // 기본 (10개)
    '오! 정말 좋은 생각이야!',
    '와! 그거 진짜 멋지다!',
    '흥미롭네! 더 들려줘!',
    '그렇구나! 이해했어!',
    '오호! 창의적인데?',
    '대박! 그 생각 좋아!',
    '아! 그래서 그랬구나!',
    '우와! 상상력 대단해!',
    '그거 정말 특별한 아이디어야!',
    '멋진 생각이야! 계속해봐!',
    
    // 구체적 (10개)
    '그 부분이 이야기를 더 흥미롭게 만들어!',
    '정말 깊이 생각했구나!',
    '그 연결이 멋있어!',
    '아이디어가 반짝반짝해!',
    '스토리가 더 재밌어지고 있어!',
    '그 디테일이 살아있어!',
    '상상력이 풍부하구나!',
    '논리적이면서도 창의적이야!',
    '그 갈등이 이야기를 살려!',
    '캐릭터가 점점 매력적으로 변하고 있어!',
    
    // 격려형 (12개)
    '이야기 작가처럼 생각하네!',
    '작가의 자질이 보여!',
    '진짜 프로 같아!',
    '그 감각 좋아!',
    '깊이가 있어!',
    '이야기 센스가 있어!',
    '캐릭터를 잘 이해하고 있어!',
    '세계관이 살아나고 있어!',
    '그 생각의 흐름이 좋아!',
    '플롯이 탄탄해지고 있어!',
    '갈등 설정이 찰떡이야!',
    '결말이 기대돼!',
  ]
};

// ====================================================================
// 🔄 FOLLOW-UP REACTIONS (답변 내용에 따른 반응)
// ====================================================================

export const INTEREST_REACTIONS: Record<string, string[]> = {
  magic: [
    '마법이라니! 어떤 마법이야?',
    '우와! 마법을 쓸 수 있어?',
    '마법의 힘이 어디서 나와?',
    '그 마법으로 뭘 할 수 있어?',
  ],
  adventure: [
    '탐험이라니 멋지다! 어디로 가고 싶어?',
    '모험! 뭘 발견하고 싶어?',
    '탐험가구나! 어떤 장비가 있어?',
    '그래서 어떤 모험을 할 거야?',
  ],
  animals: [
    '동물 친구구나! 어떻게 생겼어?',
    '그 동물이랑 얘기할 수 있어?',
    '동물 친구 이름이 뭐야?',
    '같이 뭘 하고 싶어?',
  ],
  space: [
    '우주라니! 어떤 별로 가고 싶어?',
    '하늘을 날 수 있어?',
    '별에서 뭘 발견했어?',
    '우주는 어떤 느낌이야?',
  ],
  nature: [
    '자연이 좋구나! 어떤 곳이 제일 좋아?',
    '거기서 뭘 봤어?',
    '그 숲에는 뭐가 살아?',
    '자연이 주는 힘이 있어?',
  ],
  friends: [
    '친구랑 같이! 그 친구 이름이 뭐야?',
    '둘이 뭘 제일 좋아해?',
    '친구랑 어떻게 만났어?',
    '그 친구는 어떤 성격이야?',
  ],
  family: [
    '가족이랑! 누구랑 제일 가까워?',
    '가족이 도와줘?',
    '집에서 뭘 해?',
    '가족이랑 같이 하고 싶은 거 있어?',
  ],
  food: [
    '맛있겠다! 어디서 먹어?',
    '그게 제일 좋아?',
    '누구랑 같이 먹어?',
    '어떤 맛이야?',
  ],
  play: [
    '놀이! 뭐가 제일 재밌어?',
    '어디서 놀아?',
    '누구랑 놀아?',
    '또 뭘 하고 싶어?',
  ],
  creative: [
    '멋지다! 뭘 만들었어?',
    '그림 그리는 거 좋아해?',
    '어떤 색을 좋아해?',
    '뭘 만들고 싶어?',
  ],
};

// ====================================================================
// 🎲 RANDOM SELECTION UTILITIES
// ====================================================================

/**
 * 가중치 기반 랜덤 선택
 */
export function weightedRandomSelect<T extends { weight: number }>(items: T[]): T {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  let random = Math.random() * totalWeight;
  
  for (const item of items) {
    random -= item.weight;
    if (random <= 0) return item;
  }
  
  return items[items.length - 1];
}

/**
 * 배열에서 랜덤 선택 (중복 방지 가능)
 */
export function randomSelect<T>(items: T[], exclude?: T[]): T {
  let available = items;
  if (exclude && exclude.length > 0) {
    available = items.filter(item => !exclude.includes(item));
    if (available.length === 0) available = items; // 폴백
  }
  return available[Math.floor(Math.random() * available.length)];
}

/**
 * 시작 패턴 선택
 */
export function selectStartPattern(characterName: string): string {
  const pattern = weightedRandomSelect(START_PATTERNS);
  return pattern.template.replace(/{name}/g, characterName);
}

/**
 * Phase별 질문 선택
 */
export function selectQuestion(
  context: QuestionContext,
  usedIntents: QuestionIntent[] = []
): { question: string; intent: QuestionIntent } {
  const pool = QUESTION_POOLS[context.phase]?.[context.level];
  if (!pool || pool.length === 0) {
    return { question: `${context.characterName}이는 어떻게 했어?`, intent: 'ACTION' };
  }
  
  // 필터: 연령 적합 + 사용되지 않은 intent 우선
  const minAge = context.level === 'sprout' ? 4 : 6;
  let candidates = pool.filter(q => q.minAge <= (context.level === 'sprout' ? 6 : 10));
  
  // intent 중복 방지 (가능하면)
  const unusedIntentCandidates = candidates.filter(q => !usedIntents.includes(q.intent));
  if (unusedIntentCandidates.length > 0) {
    candidates = unusedIntentCandidates;
  }
  
  // 후속 질문 필터 (이전 답변 필요한 경우)
  if (context.previousAnswers.length === 0) {
    candidates = candidates.filter(q => !q.requiresContext && !q.followUp);
  }
  
  if (candidates.length === 0) candidates = pool;
  
  const selected = randomSelect(candidates);
  const question = selected.template.replace(/{name}/g, context.characterName);
  
  return { question, intent: selected.intent };
}

/**
 * 칭찬 선택
 */
export function selectPraise(level: WriterLevel, lastPraises: string[] = []): string {
  const pool = PRAISE_POOLS[level];
  return randomSelect(pool, lastPraises.slice(-5)); // 최근 5개 중복 방지
}

/**
 * 관심사 기반 후속 반응 선택
 */
export function selectInterestReaction(interests: string[]): string | null {
  if (interests.length === 0) return null;
  
  const mainInterest = interests[0];
  const reactions = INTEREST_REACTIONS[mainInterest];
  if (!reactions) return null;
  
  return randomSelect(reactions);
}

/**
 * 답변 길이에 따른 질문 타입 결정
 */
export function getQuestionStyleByAnswerLength(answerLength: number): 'open' | 'guided' | 'choice' {
  if (answerLength > 30) return 'open';      // 긴 답변 -> 열린 질문
  if (answerLength > 10) return 'guided';    // 중간 -> 가이드 질문
  return 'choice';                            // 짧은 답변 -> 선택지
}
