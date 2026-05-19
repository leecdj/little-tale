/**
 * 의성어/의태어 검출 + Sprout 페이지 부족 경고
 * Sprint 2.3
 */

import { SOUND_WORDS } from "../data/soundWordsLibrary.ts";

export interface SoundWordCheckResult {
  hasSoundWord: boolean;
  count: number;
  detected: string[];
}

/**
 * 의성어/의태어 검출
 */
export function checkSoundWords(storyText: string): SoundWordCheckResult {
  const allWords = [
    ...Object.values(SOUND_WORDS.movement).flat(),
    ...Object.values(SOUND_WORDS.nature).flat(),
    ...Object.values(SOUND_WORDS.emotion).flat(),
    ...Object.values(SOUND_WORDS.objects).flat(),
  ];

  const detected = allWords.filter(word => storyText.includes(word));

  return {
    hasSoundWord: detected.length > 0,
    count: detected.length,
    detected,
  };
}

/**
 * Sprout 페이지에 의성어 부족 시 경고
 */
export function validateSoundWords(
  storyText: string,
  level: 'sprout' | 'strong',
): { isValid: boolean; warning?: string } {
  const check = checkSoundWords(storyText);

  if (level === 'sprout' && check.count === 0) {
    return {
      isValid: false,
      warning: 'Sprout 페이지에 의성어/의태어 없음 (권장 1개+)',
    };
  }

  return { isValid: true };
}
