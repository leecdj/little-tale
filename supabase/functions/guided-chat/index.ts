// DEPRECATED: 현재 프론트엔드에서 호출하지 않음 (2026-03)
// 삭제 전 다른 클라이언트 호출 여부 확인 필요

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { 
  DEFAULT_GUIDED_QUESTION_COUNT,
  type ChatPhase,
  type StoryTheme,
  type BookLanguage,
  type MainCharacter,
  type WriterLevel
} from "../_shared/types.ts";
import {
  selectStartPattern,
  selectQuestion,
  selectPraise,
  detectInterests,
  selectInterestReaction,
  type QuestionContext,
  type QuestionIntent
} from "../_shared/questionSystem.ts";
import {
  buildAdaptiveChatPrompt,
  analyzeAnswer,
  getPhaseForQuestion,
  type ChatState
} from "../_shared/adaptiveChat.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const { 
      questionNumber,
      userMessage,
      theme,
      bookLanguage,
      character,
      previousAnswers = [],
      storyLevel = 'sprout',
      totalQuestions: totalQuestionsRaw,
    } = await req.json();
    
    const level = storyLevel as WriterLevel;
    const characterName = character?.name || '주인공';
    const totalQ =
      typeof totalQuestionsRaw === "number" && totalQuestionsRaw > 0
        ? totalQuestionsRaw
        : DEFAULT_GUIDED_QUESTION_COUNT;
    
    console.log(`[Guided Chat v2.0] Q${questionNumber}, Level: ${level}, Character: ${characterName}`);
    
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    // Phase 결정 (총 질문 수와 비례 — 동화책 페이지 수와 별개)
    const phase: ChatPhase = getPhaseForQuestion(questionNumber, totalQ);
    
    // 이전 답변에서 관심사 추출
    const allAnswers = previousAnswers.map((a: { answer: string }) => a.answer).join(' ');
    const detectedInterests = detectInterests(allAnswers);
    
    // 사용된 intent 추적
    const usedIntents: QuestionIntent[] = [];
    
    // 연속 짧은 답변 체크
    let consecutiveShortAnswers = 0;
    for (let i = previousAnswers.length - 1; i >= 0; i--) {
      if (previousAnswers[i].answer.length < 10) {
        consecutiveShortAnswers++;
      } else {
        break;
      }
    }
    
    // 마지막 답변 분석
    const lastAnswer = previousAnswers[previousAnswers.length - 1]?.answer || '';
    const analysis = analyzeAnswer(lastAnswer);
    
    // ChatState 구성
    const chatState: ChatState = {
      questionNumber,
      phase,
      level,
      characterName,
      previousAnswers,
      detectedInterests,
      usedIntents,
      usedPraises: [],
      consecutiveShortAnswers,
      isStuck: analysis.isStuck,
      totalQuestions: totalQ,
    };
    
    // 적응형 시스템 프롬프트 생성
    const systemPrompt = buildAdaptiveChatPrompt(chatState);
    
    // 메시지 구성
    const messages: Array<{ role: string; content: string }> = [
      { role: "system", content: systemPrompt }
    ];
    
    // 첫 질문인 경우 특별 처리
    if (questionNumber === 1) {
      // 첫 질문은 시작 패턴에서 선택
      const startQuestion = selectStartPattern(characterName);
      
      messages.push({
        role: "user",
        content: `첫 질문을 해줘. "${startQuestion}" 같은 짧고 단순한 질문으로 시작해. 
스토리를 먼저 쓰지 마! 질문만 해!`
      });
    } else {
      // 이전 대화 컨텍스트 추가 (최근 5개)
      const recentAnswers = previousAnswers.slice(-5);
      for (const qa of recentAnswers) {
        messages.push({ role: "assistant", content: qa.question });
        messages.push({ role: "user", content: qa.answer });
      }
      
      // 현재 사용자 메시지
      if (userMessage) {
        messages.push({ role: "user", content: userMessage });
      }
      
      // 다음 질문 힌트 제공
      const questionContext: QuestionContext = {
        characterName,
        level,
        phase,
        questionNumber,
        previousAnswers,
        detectedInterests,
        lastAnswerLength: lastAnswer.length
      };
      
      const nextQ = selectQuestion(questionContext, usedIntents);
      
      // 칭찬 선택
      const praise = selectPraise(level);
      
      // 관심사 반응
      const interestReaction = analysis.interests.length > 0 
        ? selectInterestReaction(analysis.interests)
        : null;
      
      // 가이드 메시지 추가
      let guideMessage = `
아이의 답변에 반응하고 다음 질문을 해줘.

참고할 칭찬 예시: "${praise}"
참고할 질문 예시: "${nextQ.question}"
${interestReaction ? `관심사(${analysis.interests.join(', ')}) 반응 예시: "${interestReaction}"` : ''}

하지만 예시를 그대로 쓰지 말고, 아이의 답변 내용을 구체적으로 반영해서 자연스럽게 변형해!
`;
      
      // 적응형 조정
      if (analysis.isShort || consecutiveShortAnswers >= 2) {
        guideMessage += `
🆘 아이가 막힌 것 같아! 힌트나 선택지를 줘:
- "예를 들어 ~도 좋고, ~도 좋아!"
- "1번은 ~, 2번은 ~, 어떤 게 좋아?"
`;
      } else if (analysis.length > 30) {
        guideMessage += `
🌟 아이가 잘하고 있어! 답변 내용을 구체적으로 언급하며 깊이 있는 질문을 해!
`;
      }
      
      messages.push({ role: "system", content: guideMessage });
    }

    // OpenAI API 호출
    const response = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeoutMs: 25_000,
      body: JSON.stringify({
        model: "gpt-4o",
        messages,
        temperature: 0.95, // 더 높은 다양성
        max_completion_tokens: 300, // 짧은 응답 유도
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0].message.content;
    
    // 새로 감지된 관심사
    const newInterests = detectInterests(userMessage || '');
    
    console.log(`[Guided Chat v2.0] Response generated. Phase: ${phase}, Interests: ${[...detectedInterests, ...newInterests].join(', ')}`);

    return successResponse({
      aiResponse,
      phase,
      questionNumber,
      detectedInterests: [...new Set([...detectedInterests, ...newInterests])],
      adaptiveInfo: {
        isStuck: analysis.isStuck,
        consecutiveShortAnswers,
        lastAnswerLength: lastAnswer.length,
      },
    });
  } catch (error) {
    console.error("Error in guided-chat function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate chat response",
      500,
    );
  }
});
