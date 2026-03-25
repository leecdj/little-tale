/**
 * useStoryState Hook
 * Custom hook for managing story state with React
 * TODO: Replace with proper state management (Zustand/Redux)
 */

import { useState, useCallback, useEffect } from 'react';
import {
  StoryState,
  createInitialStoryState,
  storyStateHelpers,
  storyStorage,
} from '@/lib/storyState';
import { mock_save_response, mock_get_hint } from '@/lib/mockApi';

export const useStoryState = (storyId: string) => {
  const [state, setState] = useState<StoryState>(() => {
    // Try to load from storage first
    const saved = storyStorage.load(storyId);
    return saved || createInitialStoryState(storyId);
  });

  // Auto-save to local storage on state changes
  useEffect(() => {
    storyStorage.save(storyId, state);
  }, [storyId, state]);

  const addUserMessage = useCallback((text: string) => {
    setState((prev) => storyStateHelpers.addMessage(prev, { text, isAI: false }));
  }, []);

  const addAIMessage = useCallback((text: string) => {
    setState((prev) => storyStateHelpers.addMessage(prev, { text, isAI: true }));
  }, []);

  const sendMessage = useCallback(
    async (userMessage: string) => {
      // Add user message
      addUserMessage(userMessage);

      // Set AI responding state
      setState((prev) => storyStateHelpers.setAIResponding(prev, true));

      try {
        // TODO: Replace with real API call to Xano
        const response = await mock_save_response(
          state.storyId,
          userMessage,
          state.currentChapter
        );

        // Add AI response
        addAIMessage(response.aiResponse);

        // Complete chapter if needed
        if (response.chapterComplete) {
          setState((prev) =>
            storyStateHelpers.completeChapter(prev, state.currentChapter)
          );
        }
      } catch (error) {
        console.error('Failed to send message:', error);
        addAIMessage('죄송해요, 문제가 발생했어요. 다시 시도해주세요.');
      } finally {
        setState((prev) => storyStateHelpers.setAIResponding(prev, false));
      }
    },
    [state.storyId, state.currentChapter, addUserMessage, addAIMessage]
  );

  const getHint = useCallback(async () => {
    try {
      // TODO: Replace with real API call
      const hint = await mock_get_hint(
        state.messages.slice(-3).map((m) => m.text).join(' ')
      );
      return hint;
    } catch (error) {
      console.error('Failed to get hint:', error);
      return '주인공은 무엇을 보나요? 어떤 기분인가요?';
    }
  }, [state.messages]);

  return {
    state,
    sendMessage,
    getHint,
    isAIResponding: state.isAIResponding,
  };
};
