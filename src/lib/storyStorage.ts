import { Character } from './bookTypes';

export interface SavedStory {
  id: string;
  character: any; // BuiltInCharacter or converted Character
  customCharacter?: Character;
  storyTitle?: string;
  storyTheme?: string;
  storyLanguage?: string;
  messages: Array<{ text: string; isAI: boolean; showPraise?: boolean }>;
  currentQuestion: number;
  answers: Array<{ question: string; answer: string }>;
  savedAt: number;
}

const STORAGE_KEY = 'magicmo_saved_stories';
const MAX_SAVED_STORIES = 10;

export const saveStory = (story: Omit<SavedStory, 'id' | 'savedAt'>): string => {
  const stories = getSavedStories();
  const id = `story_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const newStory: SavedStory = {
    ...story,
    id,
    savedAt: Date.now(),
  };

  stories.unshift(newStory);
  
  // Keep only the most recent MAX_SAVED_STORIES
  const limitedStories = stories.slice(0, MAX_SAVED_STORIES);
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(limitedStories));
    return id;
  } catch (error) {
    console.error('Failed to save story:', error);
    throw new Error('스토리 저장에 실패했습니다.');
  }
};

export const getSavedStories = (): SavedStory[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error('Failed to load saved stories:', error);
    return [];
  }
};

export const getSavedStory = (id: string): SavedStory | null => {
  const stories = getSavedStories();
  return stories.find(s => s.id === id) || null;
};

export const deleteSavedStory = (id: string): void => {
  const stories = getSavedStories();
  const filtered = stories.filter(s => s.id !== id);
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Failed to delete story:', error);
    throw new Error('스토리 삭제에 실패했습니다.');
  }
};

export const updateSavedStory = (id: string, updates: Partial<Omit<SavedStory, 'id'>>): void => {
  const stories = getSavedStories();
  const index = stories.findIndex(s => s.id === id);
  
  if (index === -1) {
    throw new Error('저장된 스토리를 찾을 수 없습니다.');
  }

  stories[index] = {
    ...stories[index],
    ...updates,
    savedAt: Date.now(),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
  } catch (error) {
    console.error('Failed to update story:', error);
    throw new Error('스토리 업데이트에 실패했습니다.');
  }
};

export const clearAllSavedStories = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear saved stories:', error);
    throw new Error('저장된 스토리 삭제에 실패했습니다.');
  }
};
