import { EmotionType, StoryChapter } from '@/lib/bookTypes';

export interface SelStarterScene {
  intro: string;
  imageUrl: string;
  suggestedChapters: StoryChapter[];
}

export async function generateSelStarterScene(
  emotion: EmotionType
): Promise<SelStarterScene> {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const emotionScenes: Record<EmotionType, SelStarterScene> = {
    joy: {
      intro:
        '오늘은 정말 신나는 날이에요! 햇살이 반짝반짝 빛나고, 새들이 노래를 불러요. 우리 주인공에게 어떤 즐거운 일이 일어날까요?',
      imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&h=600',
      suggestedChapters: [
        {
          chapterNumber: 1,
          title: '기쁨이 가득한 아침',
          text: '주인공이 아침에 일어나서 창문을 열자, 따뜻한 햇살이 방 안으로 쏟아져 들어왔어요.',
          imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&h=600',
        },
      ],
    },
    worry: {
      intro:
        '조금 걱정되는 일이 생겼어요. 하지만 괜찮아요, 우리 주인공은 용감하게 해결할 수 있을 거예요. 어떤 걱정일까요?',
      imageUrl: 'https://images.unsplash.com/photo-1516540811014-71c092e7d1aa?w=800&h=600',
      suggestedChapters: [
        {
          chapterNumber: 1,
          title: '조금 걱정되는 하루',
          text: '오늘은 처음 가는 곳이 있어요. 주인공은 조금 떨렸지만, 용기를 내기로 했어요.',
          imageUrl: 'https://images.unsplash.com/photo-1516540811014-71c092e7d1aa?w=800&h=600',
        },
      ],
    },
    anger: {
      intro:
        '화가 나는 일이 있었어요. 하지만 우리 주인공은 화를 잘 다스릴 줄 알아요. 무엇이 화나게 했을까요?',
      imageUrl: 'https://images.unsplash.com/photo-1518709594023-6eab9bab7b23?w=800&h=600',
      suggestedChapters: [
        {
          chapterNumber: 1,
          title: '화가 나는 순간',
          text: '주인공의 소중한 것이 망가졌어요. 처음엔 화가 났지만, 곧 해결 방법을 찾기 시작했어요.',
          imageUrl: 'https://images.unsplash.com/photo-1518709594023-6eab9bab7b23?w=800&h=600',
        },
      ],
    },
    excitement: {
      intro:
        '와! 정말 설레는 일이 생길 것 같아요! 주인공의 눈이 반짝반짝 빛나요. 무슨 일이 일어날까요?',
      imageUrl: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?w=800&h=600',
      suggestedChapters: [
        {
          chapterNumber: 1,
          title: '설레는 시작',
          text: '오늘은 특별한 날이에요. 주인공은 새로운 모험을 시작하려고 해요!',
          imageUrl: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?w=800&h=600',
        },
      ],
    },
  };

  return emotionScenes[emotion];
}
