/**
 * Story State Management Helpers
 * Provides type-safe state management for story creation flow
 * TODO: Replace with Zustand or React Context for production
 */

export interface Message {
  id: string;
  text: string;
  isAI: boolean;
  timestamp: Date;
}

export interface Chapter {
  number: number;
  title?: string;
  content?: string;
  imageUrl?: string;
  isCompleted: boolean;
  isCurrent: boolean;
}

export interface StoryState {
  storyId: string;
  title: string;
  currentChapter: number;
  totalChapters: number;
  messages: Message[];
  chapters: Chapter[];
  isAIResponding: boolean;
  selectedChoice: string | null;
  showHint: boolean;
}

export const createInitialStoryState = (storyId: string = 'new'): StoryState => ({
  storyId,
  title: '',
  currentChapter: 1,
  totalChapters: 20,
  messages: [],
  chapters: Array.from({ length: 20 }, (_, i) => ({
    number: i + 1,
    isCompleted: false,
    isCurrent: i === 0,
  })),
  isAIResponding: false,
  selectedChoice: null,
  showHint: false,
});

export const storyStateHelpers = {
  addMessage: (state: StoryState, message: Omit<Message, 'id' | 'timestamp'>): StoryState => ({
    ...state,
    messages: [
      ...state.messages,
      {
        ...message,
        id: `msg-${Date.now()}-${Math.random()}`,
        timestamp: new Date(),
      },
    ],
  }),

  completeChapter: (state: StoryState, chapterNumber: number): StoryState => ({
    ...state,
    chapters: state.chapters.map((ch) =>
      ch.number === chapterNumber
        ? { ...ch, isCompleted: true, isCurrent: false }
        : ch.number === chapterNumber + 1
        ? { ...ch, isCurrent: true }
        : ch
    ),
    currentChapter: Math.min(chapterNumber + 1, state.totalChapters),
  }),

  setAIResponding: (state: StoryState, isResponding: boolean): StoryState => ({
    ...state,
    isAIResponding: isResponding,
  }),

  updateChapter: (
    state: StoryState,
    chapterNumber: number,
    updates: Partial<Chapter>
  ): StoryState => ({
    ...state,
    chapters: state.chapters.map((ch) =>
      ch.number === chapterNumber ? { ...ch, ...updates } : ch
    ),
  }),
};

// Local storage helpers for persisting story state
// TODO: Replace with proper backend storage via Xano
export const storyStorage = {
  save: (storyId: string, state: StoryState) => {
    try {
      localStorage.setItem(`story-${storyId}`, JSON.stringify(state));
    } catch (error) {
      console.error('Failed to save story state:', error);
    }
  },

  load: (storyId: string): StoryState | null => {
    try {
      const saved = localStorage.getItem(`story-${storyId}`);
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.error('Failed to load story state:', error);
      return null;
    }
  },

  delete: (storyId: string) => {
    try {
      localStorage.removeItem(`story-${storyId}`);
    } catch (error) {
      console.error('Failed to delete story state:', error);
    }
  },

  getAllStories: (): StoryState[] => {
    try {
      const stories: StoryState[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith('story-')) {
          const saved = localStorage.getItem(key);
          if (saved) {
            const story = JSON.parse(saved);
            if (story.title) { // Only include stories with titles
              stories.push(story);
            }
          }
        }
      }
      return stories.reverse(); // Most recent first
    } catch (error) {
      console.error('Failed to get all stories:', error);
      return [];
    }
  },
};
