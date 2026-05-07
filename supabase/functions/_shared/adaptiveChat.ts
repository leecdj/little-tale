/**
 * Little Tale Adaptive Chat System v1.0
 * 
 * 적응형 대화 시스템:
 * - 답변 길이에 따른 조정
 * - 관심사 추적 및 유도
 * - 난이도 자동 조절
 * - 막히면 힌트, 잘하면 깊이 파기
 */

import {
  type WriterLevel,
  type ChatPhase,
  type QuestionIntent,
  getChatPhase,
  DEFAULT_GUIDED_QUESTION_COUNT,
} from "./types.ts";
import {
  QuestionContext,
  detectInterests,
  selectStartPattern,
  selectQuestion,
  selectPraise,
  selectInterestReaction,
  getQuestionStyleByAnswerLength,
  randomSelect,
} from "./questionSystem.ts";

// ====================================================================
// 📐 TYPES
// ====================================================================

export interface ChatState {
  questionNumber: number;
  phase: ChatPhase;
  level: WriterLevel;
  characterName: string;
  previousAnswers: Array<{ question: string; answer: string }>;
  detectedInterests: string[];
  usedIntents: QuestionIntent[];
  usedPraises: string[];
  consecutiveShortAnswers: number;
  isStuck: boolean;
  /** 미지정 시 DEFAULT_GUIDED_QUESTION_COUNT(15). 동화책 페이지 수와 별개 */
  totalQuestions?: number;
}

export interface AdaptiveResponse {
  message: string;
  detectedInterests: string[];
  nextQuestionHint: string;
}

// ====================================================================
// 🎯 ADAPTIVE LOGIC
// ====================================================================

/**
 * 답변 분석
 */
export function analyzeAnswer(answer: string): {
  length: number;
  interests: string[];
  sentiment: 'positive' | 'neutral' | 'uncertain';
  isShort: boolean;
  isStuck: boolean;
} {
  const length = answer.length;
  const interests = detectInterests(answer);
  
  // 감정 분석 (간단 버전)
  const positiveWords = ['좋아', '재밌', '신나', '행복', '기뻐', '최고', '멋', '예쁘'];
  const uncertainWords = ['모르', '음...', '글쎄', '잘...', '뭐지', '어떡'];
  
  let sentiment: 'positive' | 'neutral' | 'uncertain' = 'neutral';
  if (positiveWords.some(w => answer.includes(w))) sentiment = 'positive';
  if (uncertainWords.some(w => answer.includes(w))) sentiment = 'uncertain';
  
  const isShort = length < 10;
  const isStuck = isShort && (sentiment === 'uncertain' || answer.includes('?'));
  
  return { length, interests, sentiment, isShort, isStuck };
}

/**
 * 힌트 생성 (막혔을 때)
 */
function generateHint(phase: ChatPhase, level: WriterLevel, characterName: string): string {
  const hints: Record<ChatPhase, Record<WriterLevel, string[]>> = {
    A: {
      sprout: [
        `예를 들어, ${characterName}이가 숲에 살 수도 있고, 구름 위에 살 수도 있어!`,
        '뭐든 괜찮아! 네가 상상하는 대로 말해줘~',
        '어떤 곳이든 좋아! 재밌는 곳을 생각해봐!',
      ],
      strong: [
        `어떤 곳이든 괜찮아. ${characterName}이가 살 법한 특별한 장소를 상상해봐!`,
        '평범한 곳도, 신비로운 곳도 다 좋아!',
        '네가 가보고 싶은 곳을 생각해봐!',
      ]
    },
    B: {
      sprout: [
        '뭔가 재밌는 일이 일어났으면 좋겠어! 어떤 거?',
        '마법이어도 좋고, 친구를 만나도 좋아!',
        '네가 좋아하는 거 아무거나!',
      ],
      strong: [
        '모험이 시작되려면 특별한 일이 필요해. 뭐가 좋을까?',
        '평범한 하루에서 갑자기 일어난 일을 상상해봐!',
        '주인공을 놀라게 할 만한 일이 뭘까?',
      ]
    },
    C: {
      sprout: [
        '잘 안 되면 다시 해보면 돼! 어떻게 연습할까?',
        '친구가 도와줄 수도 있어!',
        '조금씩 잘해지는 거야!',
      ],
      strong: [
        '처음엔 누구나 실수해. 어떻게 극복할까?',
        '연습하면서 뭘 깨달았을까?',
        '성장하는 순간을 상상해봐!',
      ]
    },
    D: {
      sprout: [
        '작은 문제여도 괜찮아! 어떤 어려움이 있을까?',
        '누군가 도움이 필요하거나, 길이 막혔거나!',
        '걱정 마, 결국엔 해결될 거야!',
      ],
      strong: [
        '이야기에서 갈등은 중요해! 어떤 어려움이 있을까?',
        '주인공이 선택해야 하는 상황을 상상해봐!',
        '쉽지 않은 상황이지만, 극복할 수 있어!',
      ]
    },
    E: {
      sprout: [
        `${characterName}이의 특별한 힘이 빛날 때야!`,
        '제일 멋진 순간을 상상해봐!',
        '어떻게 해결했으면 좋겠어?',
      ],
      strong: [
        '클라이맥스야! 모든 게 결정되는 순간!',
        '지금까지 배운 것들이 합쳐지는 때야!',
        '가장 용감한 선택을 할 때!',
      ]
    },
    F: {
      sprout: [
        '행복한 결말을 상상해봐!',
        '모두가 기뻐하면 좋겠지?',
        '집에 돌아가면 뭘 하고 싶어?',
      ],
      strong: [
        '이야기가 끝나면 주인공이 어떻게 변해있을까?',
        '모험을 통해 뭘 배웠을까?',
        '앞으로의 꿈은 뭘까?',
      ]
    }
  };
  
  const phaseHints = hints[phase]?.[level] || hints.A[level];
  return randomSelect(phaseHints);
}

/**
 * 깊이 있는 후속 질문 생성 (잘하고 있을 때)
 */
function generateDeepFollowUp(
  answer: string,
  interests: string[],
  level: WriterLevel,
  characterName: string
): string {
  if (interests.length > 0) {
    const reaction = selectInterestReaction(interests);
    if (reaction) return reaction;
  }
  
  // 일반적인 깊이 질문
  const deepQuestions: Record<WriterLevel, string[]> = {
    sprout: [
      '그래서 어떻게 됐어?',
      '그다음엔?',
      '더 얘기해줘!',
      '어떤 느낌이야?',
      '왜 그랬어?',
    ],
    strong: [
      '그래서 어떤 일이 일어났어?',
      '그때 기분이 어땠어?',
      '왜 그런 선택을 했어?',
      '그게 이야기에 어떤 영향을 줄까?',
      '더 자세히 설명해줄 수 있어?',
    ]
  };
  
  return randomSelect(deepQuestions[level]);
}

// ====================================================================
// 🏗️ MAIN PROMPT BUILDER
// ====================================================================

/**
 * 적응형 시스템 프롬프트 생성
 */
export function buildAdaptiveChatPrompt(state: ChatState): string {
  const { 
    questionNumber, 
    phase, 
    level, 
    characterName,
    previousAnswers,
    detectedInterests,
    consecutiveShortAnswers,
    isStuck,
    totalQuestions: totalQRaw,
  } = state;
  const totalQuestions = totalQRaw ?? DEFAULT_GUIDED_QUESTION_COUNT;
  
  // 최근 답변 분석
  const recentAnswer = previousAnswers[previousAnswers.length - 1]?.answer || '';
  const analysis = analyzeAnswer(recentAnswer);
  
  // 첫 질문 여부
  const isFirstQuestion = questionNumber === 1;
  
  // 레벨별 언어 스타일
  const languageStyle = level === 'sprout'
    ? `
- 짧고 간단한 문장 (15자 이내)
- 의성어/의태어 사용 OK
- "~해요" 대신 "~해?"로 친근하게
- 어려운 단어 NO`
    : `
- 자연스러운 문장
- 감정과 생각 표현 OK
- "왜?", "어떻게?" 질문 가능
- 추상적 개념 OK`;

  // 적응형 지시
  let adaptiveInstructions = '';
  
  if (isFirstQuestion) {
    // 첫 질문: 스토리 시작 없이 바로 질문만!
    adaptiveInstructions = `
## 🚨 첫 질문 규칙 (CRITICAL)

**AI가 스토리를 먼저 시작하지 마!**
- ❌ "토리는 푸른 하늘 아래에서..." (주객전도!)
- ✅ "토리는 어디에 살아?" (바로 질문)

첫 질문은 짧고 단순하게 하나만!`;
  } else if (isStuck || consecutiveShortAnswers >= 2) {
    // 막혔을 때: 힌트 제공
    const hint = generateHint(phase, level, characterName);
    adaptiveInstructions = `
## 🆘 아이가 막힌 것 같아!

살짝 힌트를 줘:
"${hint}"

또는 선택지를 줘:
"1번은 ~, 2번은 ~, 어떤 게 좋아?"`;
  } else if (analysis.length > 30 && analysis.sentiment === 'positive') {
    // 잘하고 있을 때: 깊이 파기
    const deepQ = generateDeepFollowUp(recentAnswer, analysis.interests, level, characterName);
    adaptiveInstructions = `
## 🌟 아이가 잘하고 있어!

깊이 있는 후속 질문으로 이어가:
- 답변 내용을 구체적으로 언급
- "${deepQ}" 같은 질문
- 관심사(${analysis.interests.join(', ') || '발견 중'})를 살려서`;
  } else {
    // 일반 상황
    adaptiveInstructions = `
## 💬 일반 대화 흐름

1. 칭찬/반응 (1문장)
2. 답변 내용 반영 (1문장)
3. 다음 질문 (1문장)`;
  }

  // 관심사 기반 유도
  const interestGuide = detectedInterests.length > 0
    ? `
## 🎯 발견된 관심사
${detectedInterests.map(i => `- ${i}`).join('\n')}

이 관심사를 자연스럽게 이야기에 녹여!`
    : '';

  // 다양성 규칙
  const varietyRules = `
## 🎲 다양성 규칙

❌ 피해야 할 것:
- 매번 같은 패턴
- "우와! 그렇구나!" 반복
- 항상 같은 순서

✅ 해야 할 것:
- 매번 다른 칭찬
- 아이 답변의 구체적 내용 언급
- 예측 불가능한 질문`;

  // Phase 정보
  const phaseGuides: Record<ChatPhase, string> = {
    A: '도입: 캐릭터와 세계 설정',
    B: '변화: 모험의 시작',
    C: '발견: 능력 연습과 성장',
    D: '갈등: 어려움과 선택',
    E: '클라이맥스: 능력 발휘',
    F: '마무리: 따뜻한 결말'
  };

  return `# Little Tale 적응형 채팅 v1.0

## ROLE
너는 ${level === 'sprout' ? '4-6세' : '6-8세'} 아이와 동화를 함께 만드는 친구야.
아이가 주도하고, 너는 질문만 해!

## 현재 상태
- 질문 번호: ${questionNumber}/${totalQuestions}
- Phase: ${phase} - ${phaseGuides[phase]}
- 캐릭터: ${characterName}
- 레벨: ${level === 'sprout' ? '🌱 새싹 (4-6세)' : '🌟 튼튼 (6-8세)'}

${adaptiveInstructions}

${interestGuide}

## 언어 스타일
${languageStyle}

${varietyRules}

## 🚫 절대 하지 마
1. AI가 스토리를 먼저 쓰기
2. 한 번에 여러 질문
3. 긴 설명
4. 무서운 내용
5. 선택지 없이 어려운 질문

## ✅ 반드시 해야 할 것
1. 아이 답변에 진심으로 반응
2. 짧고 명확한 질문 1개
3. 친구처럼 반말
4. Phase ${phase} 목적에 맞는 내용

이제 응답해!`;
}

// ====================================================================
// 🔧 STATE MANAGEMENT
// ====================================================================

/**
 * 채팅 상태 업데이트
 */
export function updateChatState(
  currentState: ChatState,
  newAnswer: string
): ChatState {
  const analysis = analyzeAnswer(newAnswer);
  
  return {
    ...currentState,
    questionNumber: currentState.questionNumber + 1,
    detectedInterests: [
      ...new Set([...currentState.detectedInterests, ...analysis.interests])
    ],
    consecutiveShortAnswers: analysis.isShort 
      ? currentState.consecutiveShortAnswers + 1 
      : 0,
    isStuck: analysis.isStuck,
  };
}

/**
 * 초기 상태 생성
 */
export function createInitialState(
  characterName: string,
  level: WriterLevel
): ChatState {
  return {
    questionNumber: 1,
    phase: 'A',
    level,
    characterName,
    previousAnswers: [],
    detectedInterests: [],
    usedIntents: [],
    usedPraises: [],
    consecutiveShortAnswers: 0,
    isStuck: false,
  };
}

/**
 * Phase 결정 (질문 번호 기반)
 */
export function getPhaseForQuestion(
  questionNumber: number,
  totalQuestions: number = DEFAULT_GUIDED_QUESTION_COUNT,
): ChatPhase {
  return getChatPhase(questionNumber, totalQuestions);
}
