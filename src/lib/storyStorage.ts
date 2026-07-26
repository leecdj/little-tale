import { Character } from './bookTypes';
import type { BuiltInCharacter } from './characterModels';
import { stripDataUrlPreviews } from './sessionHandoff';

export interface SavedStory {
  id: string;
  character: BuiltInCharacter | Record<string, unknown>;
  customCharacter?: Character;
  storyTitle?: string;
  storyTheme?: string;
  storyLanguage?: string;
  messages: Array<{ text: string; isAI: boolean }>;
  currentQuestion: number;
  answers: Array<{ question: string; answer: string }>;
  savedAt: number;
  /** 시각앵커 storyBible (selectedImageUrl 포함) — 이어하기 복원 시 초상 재생성 방지용 */
  storyBible?: Record<string, unknown>;
  /** [변주시드] 0-3 — companion 재플레이 변주 (배경·goal/helper 후보 로테이션). 이어하기 복원용. */
  variationSeed?: number;
  /**
   * 작성 레벨. 현재 런타임은 sprout 단일(ADR-0013 — 레벨 선택 UI 없음)이라 대부분 비어 있다.
   * 책장 진행률은 이 값 기준으로 계산한다 — 없으면 sprout(10문항).
   * ⚠️ 없다고 strong(15)으로 보면 10문항 완주가 "10/15 · 67%"로 보인다(2026-07-26 실사고).
   */
  storyLevel?: 'sprout' | 'strong';
  /**
   * 대응하는 DB `stories.id`(UUID).
   *
   * `SavedStory.id`는 `story_<ts>_<rand>` 로컬 전용 문자열이라 DB row를 찾아갈 수
   * 없었고, 그래서 진행중 항목을 삭제해도 **아이 이름이 담긴 `messages` JSONB가
   * DB에 남았다**(2026-07-18 발견). 이 필드가 그 매핑을 만든다.
   *
   * 이 필드가 없는 기존 기록은 로컬 기록만 삭제된다(fail-closed — 매핑이 불확실한
   * 상태로 DB row를 추측 삭제하지 않는다).
   */
  dbStoryId?: string;
}

const STORAGE_KEY = 'magicmo_saved_stories';
const MAX_SAVED_STORIES = 10;

/** base64 data URL은 localStorage 용량을 빠르게 채워 QuotaExceededError를 유발함 — 저장 시 제거 */
function sanitizeCharacterForStorage(character: SavedStory['character']): SavedStory['character'] {
  if (!character || typeof character !== 'object') return character;
  const c = { ...character } as Record<string, unknown>;
  if (typeof c.imageUrl === 'string' && c.imageUrl.startsWith('data:')) {
    delete c.imageUrl;
  }
  return c as SavedStory['character'];
}

function sanitizeCustomCharacterForStorage(cc: Character | undefined): Character | undefined {
  if (!cc) return cc;
  const out = { ...cc };
  if (typeof out.avatarImageUrl === 'string' && out.avatarImageUrl.startsWith('data:')) {
    delete out.avatarImageUrl;
  }
  return out;
}

function sanitizeStoryBibleForStorage(
  bible: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!bible) return bible;
  const va = bible.visualAnchor as Record<string, unknown> | undefined;
  if (!va) return bible;
  // data URL은 localStorage 용량을 빠르게 채워 QuotaExceededError를 유발 — 저장 시 제거
  if (typeof va.selectedImageUrl === 'string' && va.selectedImageUrl.startsWith('data:')) {
    return { ...bible, visualAnchor: { ...va, selectedImageUrl: undefined } };
  }
  return bible;
}

function sanitizeSavedStory(story: SavedStory): SavedStory {
  return {
    ...story,
    character: sanitizeCharacterForStorage(story.character),
    customCharacter: sanitizeCustomCharacterForStorage(story.customCharacter),
    storyBible: sanitizeStoryBibleForStorage(story.storyBible),
    // (2026-07-08 리뷰) Q4 티저 업로드 실패 폴백 시 messages[].previewImageUrl에 base64(~2.4M자)가
    // 남아 매 답변 자동저장마다 localStorage 5MB quota를 위협 — dataURL만 제거(https URL 보존).
    messages: stripDataUrlPreviews(
      (story.messages ?? []) as Array<{ text: string; isAI: boolean; previewImageUrl?: string }>,
    ),
  };
}

export const saveStory = (story: Omit<SavedStory, 'id' | 'savedAt'>): string => {
  const stories = getSavedStories();
  const id = `story_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const newStory = sanitizeSavedStory({
    ...story,
    id,
    savedAt: Date.now(),
  });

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

  stories[index] = sanitizeSavedStory({
    ...stories[index],
    ...updates,
    savedAt: Date.now(),
  });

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
