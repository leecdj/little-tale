export type EmotionType = 
  | 'happy' 
  | 'excited'
  | 'loved'
  | 'proud'
  | 'sad' 
  | 'angry' 
  | 'tired'
  | 'surprised';

export interface EmotionLog {
  id: string;
  date: string; // ISO date
  emotion: EmotionType;
  childText: string; // raw one-line journal
  aiComment?: string;
  imageUrl?: string; // emotion illustration
}

export interface EmotionJournalBook {
  id: string;
  period: 'weekly' | 'monthly';
  startDate: string;
  endDate: string;
  logs: EmotionLog[];
  pdfUrl?: string; // when compiled
}

export interface SelStoryChapter {
  chapterNumber: number;
  title: string;
  text: string;
  imageUrl?: string;
}

export interface SelStorybook {
  id: string;
  createdFromEmotionLogId: string;
  mainEmotion: EmotionType;
  title: string;
  avatarName?: string;
  chapters: SelStoryChapter[];
  createdAt: string;
}

export interface EmotionState {
  todayLog?: EmotionLog;
  emotionLogs: EmotionLog[];
  journalBooks: EmotionJournalBook[];
  selStories: SelStorybook[];
}

export const EMOTION_CONFIG: Record<EmotionType, { emoji: string; label: string; color: string }> = {
  happy: { emoji: '😊', label: '행복', color: 'from-yellow-200 to-yellow-300' },
  excited: { emoji: '😆', label: '신남', color: 'from-orange-200 to-orange-300' },
  loved: { emoji: '🥰', label: '사랑', color: 'from-pink-200 to-pink-300' },
  proud: { emoji: '😌', label: '뿌듯', color: 'from-purple-200 to-purple-300' },
  sad: { emoji: '😢', label: '슬픔', color: 'from-blue-200 to-blue-300' },
  angry: { emoji: '😡', label: '화남', color: 'from-red-200 to-red-300' },
  tired: { emoji: '😴', label: '피곤', color: 'from-gray-200 to-gray-300' },
  surprised: { emoji: '😲', label: '놀람', color: 'from-green-200 to-green-300' },
};
