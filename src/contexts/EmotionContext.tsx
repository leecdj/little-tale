import React, { createContext, useContext, useState, ReactNode } from 'react';
import { EmotionState, EmotionLog, EmotionJournalBook, SelStorybook } from '@/lib/emotionTypes';
import * as emotionApi from '@/api/emotion';
import * as selStoryApi from '@/api/selStory';

interface EmotionContextType {
  emotionState: EmotionState;
  setEmotionState: React.Dispatch<React.SetStateAction<EmotionState>>;
  saveTodayLog: (log: EmotionLog) => void;
  refreshJournalBooks: () => Promise<void>;
  refreshSelStories: () => Promise<void>;
  refreshEmotionLogs: () => Promise<void>;
}

const EmotionContext = createContext<EmotionContextType | undefined>(undefined);

export const EmotionProvider = ({ children }: { children: ReactNode }) => {
  const [emotionState, setEmotionState] = useState<EmotionState>({
    emotionLogs: [],
    journalBooks: [],
    selStories: [],
  });

  const saveTodayLog = (log: EmotionLog) => {
    setEmotionState(prev => ({
      ...prev,
      todayLog: log,
      emotionLogs: [log, ...prev.emotionLogs],
    }));
  };

  const refreshJournalBooks = async () => {
    const books = await emotionApi.fetchEmotionJournalBooks();
    setEmotionState(prev => ({ ...prev, journalBooks: books }));
  };

  const refreshSelStories = async () => {
    const stories = await selStoryApi.fetchSelStories();
    setEmotionState(prev => ({ ...prev, selStories: stories }));
  };

  const refreshEmotionLogs = async () => {
    const logs = await emotionApi.fetchEmotionLogs();
    setEmotionState(prev => ({ ...prev, emotionLogs: logs }));
  };

  return (
    <EmotionContext.Provider
      value={{
        emotionState,
        setEmotionState,
        saveTodayLog,
        refreshJournalBooks,
        refreshSelStories,
        refreshEmotionLogs,
      }}
    >
      {children}
    </EmotionContext.Provider>
  );
};

export const useEmotion = () => {
  const context = useContext(EmotionContext);
  if (!context) {
    throw new Error('useEmotion must be used within EmotionProvider');
  }
  return context;
};
