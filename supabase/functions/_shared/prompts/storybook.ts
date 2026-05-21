/**
 * 스토리북 생성 프롬프트 모듈
 *
 * Sprint 2.5 — 12 helper 파일로 분리 (Option B):
 *   📁 storybook/
 *   ├── missionBlock.ts          # MISSION + 작가 인용 + Requirement 표
 *   ├── characterBlock.ts        # CHARACTER ANCHOR + ABILITY ARC 3-step
 *   ├── structureBlock.ts        # 5-ACT + MASTERPIECE 7 sub-elements
 *   ├── outlineBlock.ts          # outline / mustInclude / factPack / storyBible
 *   ├── styleKitBlock.ts         # STYLE KIT + LEVEL GUIDE
 *   ├── dialogueBlock.ts         # DIALOGUE & QUOTE
 *   ├── writingRulesBlock.ts     # WRITING RULES (225줄 sprout/strong)
 *   ├── koreanBlock.ts           # KOREAN GRAMMAR
 *   ├── imageFormatBlock.ts      # IMAGE PROMPT FORMAT
 *   ├── validationBlock.ts       # VALIDATION CHECKLIST
 *   ├── spreadsBlock.ts          # SPROUT/STRONG_SPREADS
 *   └── toolDefinition.ts        # getStorybookToolDefinition
 *
 * 동작 100% 동일 (refactor only).
 */

import { LANGUAGE_CONFIG, THEME_CONFIG } from "../constants.ts";
import type {
  MainCharacter,
  WriterLevel,
  StoryTheme,
  BookLanguage,
  PageOutline,
  FactPack,
  StoryBible,
} from "../types.ts";
import {
  LEVEL_SPECS,
  buildPersonalityGuide,
  getLevelGuide,
} from "./core.ts";
import { buildWorldBuildingPromptBlock } from "../worldBuilding.ts";
import { applyKoreanJosa, josa } from "../koreanGrammar.ts";

import { buildMissionBlock } from "./storybook/missionBlock.ts";
import { buildCharacterAnchorBlock, buildAbilityArcRulesBlock } from "./storybook/characterBlock.ts";
import { buildStructureBlock } from "./storybook/structureBlock.ts";
import {
  buildOutlineSection,
  buildOutlineUsageGuide,
  buildMustIncludeSection,
  buildFactPackSection,
  buildStoryBibleSection,
} from "./storybook/outlineBlock.ts";
import { buildStyleKitBlock, buildLevelGuideBlock } from "./storybook/styleKitBlock.ts";
import { buildDialogueBlock } from "./storybook/dialogueBlock.ts";
import { buildWritingRulesBlock } from "./storybook/writingRulesBlock.ts";
import { buildKoreanBlock } from "./storybook/koreanBlock.ts";
import { buildImageFormatBlock } from "./storybook/imageFormatBlock.ts";
import { buildValidationBlock } from "./storybook/validationBlock.ts";

// ====================================================================
// 📊 SPREAD STRUCTURE TEMPLATES (re-exported from spreadsBlock)
// ====================================================================

export { SPROUT_SPREADS, STRONG_SPREADS } from "./storybook/spreadsBlock.ts";

// ====================================================================
// 📋 FUNCTION TOOL DEFINITION (re-exported from toolDefinition)
// ====================================================================

export { getStorybookToolDefinition } from "./storybook/toolDefinition.ts";

// ====================================================================
// 🏗️ MAIN PROMPT BUILDER
// ====================================================================

export interface StorybookPromptContext {
  character: MainCharacter;
  level: WriterLevel;
  theme: StoryTheme;
  language: BookLanguage;
  finalTitle: string;
  outline20?: PageOutline[];
  factPack?: FactPack;
  storyBible?: StoryBible;
}

export function buildStorybookSystemPrompt(context: StorybookPromptContext): string {
  const {
    character,
    level,
    theme,
    language,
    finalTitle,
    outline20,
    factPack,
    storyBible,
  } = context;

  const spec = LEVEL_SPECS[level];
  const themeInfo = THEME_CONFIG[theme] || THEME_CONFIG.adventure;
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;

  // 한국어 받침 처리: character.name에 맞는 조사 사전 계산
  const nameJosa = {
    iGa: josa.iGa(character.name),
    eunNeun: josa.eunNeun(character.name),
    eulReul: josa.eulReul(character.name),
    gwaWa: josa.gwaWa(character.name),
    aYa: josa.aYa(character.name),
  };

  // 명작 시작/마무리 패턴 — 받침 처리된 실제 예시
  const openingPatternsResolved = themeInfo.openingPatterns.map(p => applyKoreanJosa(p, character.name));
  const closingPatternsResolved = themeInfo.closingPatterns.map(p => applyKoreanJosa(p, character.name));

  // Build character visual anchor
  const appearance = character.appearance || {
    age: level === 'sprout' ? '5-6 years old' : '8-9 years old',
    hair: 'soft medium-length dark hair',
    eyes: 'bright curious brown eyes',
    clothing: 'comfortable casual clothes in warm colors',
    height: 'average height for age, cute build'
  };

  const characterAnchor = [
    `A child named ${character.name}`,
    appearance.age,
    appearance.hair,
    appearance.eyes,
    appearance.clothing,
    appearance.height,
    appearance.specialFeature,
    appearance.accessories?.join(', ')
  ].filter(Boolean).join(', ');

  const storyBibleAnchor =
    storyBible?.characterAnchor?.visualDescription?.trim() || "";
  const effectiveCharacterAnchor = storyBibleAnchor || characterAnchor;

  const personalityGuide = buildPersonalityGuide(character);
  const worldContext = buildWorldBuildingPromptBlock(character, theme);

  // Build all blocks in order matching original L478-713 output
  // 빈 문자열도 그대로 join — 원본의 `${empty}` 보간과 동일한 공백 패턴 유지
  return [
    buildMissionBlock({
      level,
      themeKo: themeInfo.ko,
      finalTitle,
      langName: langInfo.name,
      specLabel: spec.label,
      specAge: spec.age,
    }),
    buildCharacterAnchorBlock({
      character,
      effectiveCharacterAnchor,
      worldContext,
      personalityGuide,
    }),
    buildStructureBlock({
      level,
      theme,
      openingPatternsResolved,
      closingPatternsResolved,
      characterNameSubjective: nameJosa.iGa,
    }),
    buildAbilityArcRulesBlock({ character }),
    buildStoryBibleSection({ storyBible, character }),
    buildStyleKitBlock(),
    buildOutlineSection({ outline20 }),
    buildOutlineUsageGuide({ outline20 }),
    buildDialogueBlock({ level, characterName: character.name, nameJosa }),
    buildMustIncludeSection({ factPack }),
    buildFactPackSection({ factPack }),
    buildLevelGuideBlock({ level }),
    buildWritingRulesBlock({ level, bookLanguage: language }),
    buildImageFormatBlock({ effectiveCharacterAnchor }),
    buildKoreanBlock({ characterName: character.name, nameJosa }),
    buildValidationBlock({ langName: langInfo.name }),
  ].join('\n\n');
}

// ====================================================================
// 📚 RE-EXPORTS FOR BACKWARD COMPATIBILITY (storybook.ts L789-846 보존)
// ====================================================================

export { LEVEL_SPECS } from "./core.ts";

// CharacterInfo is an alias for MainCharacter
export type CharacterInfo = MainCharacter;

// StoryContext for backward compatibility
export interface StoryContext {
  character: MainCharacter;
  conversations: string;
  chatSummary: string;
  finalTitle: string;
  theme: string;
  language: string;
  factPack?: {
    mustInclude?: string[];
    conflictSeed?: string;
    magicRule?: string;
  };
  storyBible?: {
    visualAnchor?: string;
    characterBlock?: string;
    consistencyRules?: string;
  };
}

// Alias for backward compatibility
export function getLevelSpec(level: 'sprout' | 'strong') {
  return LEVEL_SPECS[level];
}

export function buildCharacterBlock(character: MainCharacter): string {
  const appearance = character.appearance || {};
  return `
[캐릭터 정보]
이름: ${character.name}
종류: ${character.type || '어린이'}
성격: ${character.traits?.join(', ') || character.personality || ''}
특별한 능력: ${character.ability || '없음'}
꿈/목표: ${character.dream || ''}

[외형 - 모든 이미지에서 일관되게]
나이: ${appearance.age || '6-8세'}
머리: ${appearance.hair || ''}
눈: ${appearance.eyes || ''}
옷: ${appearance.clothing || ''}
체형: ${appearance.height || ''}
특징: ${appearance.specialFeature || ''}
`.trim();
}

// Build prompt function (backward compatibility)
export function buildStorybookPrompt(context: StorybookPromptContext): string {
  return buildStorybookSystemPrompt(context);
}
