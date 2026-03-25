import { SelStoryChapter, SelStorybook, EmotionType } from '@/lib/emotionTypes';

// Mock API - Replace with Xano endpoints later
export async function generateSelStoryStarter(params: {
  emotion: EmotionType;
  childText: string;
}): Promise<{
  storyId: string;
  title: string;
  firstChapter: SelStoryChapter;
}> {
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  const emotionTitles: Record<EmotionType, string> = {
    happy: '행복한 하루의 모험',
    excited: '신나는 일의 시작',
    loved: '사랑이 가득한 하루',
    proud: '뿌듯한 마음의 보물',
    sad: '슬픔을 이겨낸 용감한 친구',
    angry: '화를 다스리는 방법',
    tired: '피곤함을 날려버린 방법',
    surprised: '놀라운 일의 시작',
  };
  
  return {
    storyId: `story-${Date.now()}`,
    title: emotionTitles[params.emotion],
    firstChapter: {
      chapterNumber: 1,
      title: '이야기의 시작',
      text: `오늘 ${params.childText}. 그 순간, 작은 마법이 시작되었어요...`,
      imageUrl: undefined,
    },
  };
}

export async function generateNextSelChapter(params: {
  storyId: string;
  currentChapters: SelStoryChapter[];
  childInput: string;
}): Promise<{
  nextChapter: SelStoryChapter;
  nextPrompt: string;
}> {
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  const nextChapterNum = params.currentChapters.length + 1;
  
  return {
    nextChapter: {
      chapterNumber: nextChapterNum,
      title: `${nextChapterNum}장`,
      text: `그래서 ${params.childInput}하기로 결심했어요. 그러자 놀라운 일이 일어났답니다...`,
      imageUrl: undefined,
    },
    nextPrompt: '이제 어떻게 할까요?',
  };
}

export async function saveSelStorybook(story: SelStorybook): Promise<SelStorybook> {
  await new Promise(resolve => setTimeout(resolve, 500));
  
  return {
    ...story,
    id: story.id || `story-${Date.now()}`,
  };
}

export async function fetchSelStories(): Promise<SelStorybook[]> {
  await new Promise(resolve => setTimeout(resolve, 300));
  
  return [
    {
      id: 'story-1',
      createdFromEmotionLogId: 'log-1',
      mainEmotion: 'happy',
      title: '기쁨의 마법 정원',
      avatarName: '루비',
      chapters: [
        {
          chapterNumber: 1,
          title: '이야기의 시작',
          text: '오늘 친구랑 재미있게 놀았어요. 그 순간, 작은 마법이 시작되었어요...',
        },
      ],
      createdAt: new Date().toISOString(),
    },
  ];
}
