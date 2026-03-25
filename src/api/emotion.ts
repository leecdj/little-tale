import { EmotionLog, EmotionJournalBook, EmotionType } from '@/lib/emotionTypes';

// Mock API - Replace with Xano endpoints later
export async function saveEmotionLog(params: {
  date: string;
  emotion: EmotionType;
  childText: string;
}): Promise<EmotionLog> {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  return {
    id: `log-${Date.now()}`,
    date: params.date,
    emotion: params.emotion,
    childText: params.childText,
    aiComment: `오늘 ${params.childText}한 것 같구나. 네 감정을 이야기해줘서 고마워!`,
    imageUrl: undefined, // Will be generated later
  };
}

export async function fetchEmotionLogs(): Promise<EmotionLog[]> {
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Return mock data
  return [
    {
      id: 'log-1',
      date: new Date().toISOString(),
      emotion: 'happy',
      childText: '친구랑 재미있게 놀았어요',
      aiComment: '친구랑 재미있게 놀아서 정말 좋았겠구나!',
    },
  ];
}

export async function fetchEmotionJournalBooks(): Promise<EmotionJournalBook[]> {
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - 7);
  
  return [
    {
      id: 'book-1',
      period: 'weekly',
      startDate: weekStart.toISOString(),
      endDate: today.toISOString(),
      logs: [],
      pdfUrl: undefined,
    },
  ];
}

export async function generateEmotionJournalPdf(bookId: string): Promise<EmotionJournalBook> {
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Mock PDF generation
  return {
    id: bookId,
    period: 'weekly',
    startDate: new Date().toISOString(),
    endDate: new Date().toISOString(),
    logs: [],
    pdfUrl: '/mock-emotion-journal.pdf',
  };
}
