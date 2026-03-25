/**
 * Mock API Functions
 * These simulate backend calls and will be replaced with real API calls
 * TODO: Connect to Xano for production
 * TODO: Connect to Make.com for automation workflows
 */

import { StoryState } from './storyState';

// Simulated delay for API calls
const MOCK_DELAY = 1500;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Get story by ID
 * TODO: Replace with Xano GET /stories/:id
 */
export const mock_get_story = async (storyId: string): Promise<StoryState | null> => {
  await delay(MOCK_DELAY);
  
  // Simulate fetching from backend
  const mockStory: StoryState = {
    storyId,
    title: '용의 비밀 정원',
    currentChapter: 3,
    totalChapters: 20,
    messages: [
      {
        id: '1',
        text: '안녕! 너의 이야기를 만드는 걸 도와줄 수 있어서 정말 기뻐!',
        isAI: true,
        timestamp: new Date(),
      },
    ],
    chapters: [],
    isAIResponding: false,
    selectedChoice: null,
    showHint: false,
  };

  return mockStory;
};

/**
 * Save user response and get next AI question
 * TODO: Replace with Xano POST /stories/next
 */
export const mock_save_response = async (
  storyId: string,
  userResponse: string,
  chapterNumber: number
): Promise<{ aiResponse: string; chapterComplete: boolean }> => {
  await delay(MOCK_DELAY);

  // Simulate AI processing
  const responses = [
    '정말 멋진데! 이야기에 추가할게. 모험에서 다음에는 무슨 일이 일어날까?',
    '와, 흥미진진한데! 그 다음에는 어떻게 되었을까?',
    '대단해! 주인공은 어떤 기분이었을까?',
    '재미있는 선택이야! 다음 장면을 상상해볼까?',
  ];

  return {
    aiResponse: responses[Math.floor(Math.random() * responses.length)],
    chapterComplete: Math.random() > 0.7, // 30% chance to complete chapter
  };
};

/**
 * Generate image prompt for chapter illustration
 * TODO: Connect to Make.com automation for image generation
 */
export const mock_generate_image_prompt = async (
  chapterNumber: number,
  chapterContent: string
): Promise<string> => {
  await delay(500);

  // Simulate prompt generation based on chapter content
  return `A whimsical children's book illustration for chapter ${chapterNumber}, showing ${chapterContent.slice(0, 50)}...`;
};

/**
 * Complete story and prepare for preview
 * TODO: Replace with Xano POST /stories/complete
 */
export const mock_finish_story = async (storyId: string): Promise<{ success: boolean }> => {
  await delay(MOCK_DELAY);

  // Simulate finalizing story
  console.log(`Story ${storyId} completed and ready for preview`);
  
  return { success: true };
};

/**
 * Create new story
 * TODO: Replace with Xano POST /stories/create
 */
export const mock_create_story = async (title?: string): Promise<{ storyId: string }> => {
  await delay(MOCK_DELAY);

  const storyId = `story-${Date.now()}`;
  console.log(`Created new story: ${storyId}`);

  return { storyId };
};

/**
 * Get list of user's stories
 * TODO: Replace with Xano GET /stories/list
 */
export const mock_get_stories = async (): Promise<any[]> => {
  await delay(MOCK_DELAY);

  return [
    {
      id: 1,
      title: '용의 비밀 정원',
      progress: 12,
      totalChapters: 20,
      lastUpdated: '2일 전',
      status: 'in_progress',
    },
    {
      id: 2,
      title: '루나와 함께하는 우주 모험',
      progress: 5,
      totalChapters: 20,
      lastUpdated: '1주일 전',
      status: 'in_progress',
    },
  ];
};

/**
 * Get hint for current story context
 * TODO: Connect to AI service via Xano
 */
export const mock_get_hint = async (context: string): Promise<string> => {
  await delay(800);

  const hints = [
    '주인공은 무엇을 보나요? 어떤 기분인가요?',
    '다음에 무슨 일이 일어날까요?',
    '주인공이 만난 새로운 친구를 생각해보세요!',
    '주인공이 발견한 특별한 물건은 무엇일까요?',
  ];

  return hints[Math.floor(Math.random() * hints.length)];
};
