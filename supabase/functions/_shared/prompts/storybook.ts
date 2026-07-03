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
import { buildSceneExamplesBlock } from "./storybook/sceneExamplesBlock.ts";
import { buildKoreanBlock } from "./storybook/koreanBlock.ts";
import { buildImageFormatBlock } from "./storybook/imageFormatBlock.ts";
import { buildValidationBlock } from "./storybook/validationBlock.ts";
import { buildPriorPagesBlock, type PriorPage } from "./storybook/priorPagesBlock.ts";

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
  /** STORY_GEN_V2 flag. true면 문체·구조 강화 블록 주입. 기본 false=byte-동일. */
  storyGenV2?: boolean;
  /**
   * 미리보기 async 2+18 split: 이번 호출에서 생성할 페이지 범위(pageNumber 양끝 포함).
   * 미지정=전체 20장(현 동작, byte-동일). 지정 시 그 범위만 생성.
   */
  pageRange?: { start: number; end: number };
  /**
   * 앞서 확정된 원고(문체 앵커). 18장 배치가 첫2장과 같은 문체로 이어가게 함.
   * 미지정=문체 앵커 없음(현 동작).
   */
  priorPages?: PriorPage[];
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
    storyGenV2,
    pageRange,
    priorPages,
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
      v2: storyGenV2,
    }),
    buildAbilityArcRulesBlock({ character }),
    buildStoryBibleSection({ storyBible, character }),
    buildStyleKitBlock(),
    buildOutlineSection({ outline20, v2: storyGenV2 }),
    buildOutlineUsageGuide({ outline20 }),
    // 미리보기 async split: 범위 제한 + 앞부분 문체 앵커 (미지정 시 빈 문자열 = byte-동일)
    buildPriorPagesBlock({ pageRange, priorPages }),
    buildDialogueBlock({ level, characterName: character.name, nameJosa }),
    buildMustIncludeSection({ factPack }),
    buildFactPackSection({ factPack, v2: storyGenV2 }),
    buildLevelGuideBlock({ level }),
    buildWritingRulesBlock({ level, bookLanguage: language, v2: storyGenV2 }),
    buildSceneExamplesBlock({ v2: storyGenV2 }),
    buildImageFormatBlock({ effectiveCharacterAnchor }),
    buildKoreanBlock({ characterName: character.name, nameJosa }),
    buildValidationBlock({ langName: langInfo.name }),
  ].join('\n\n');
}

// ====================================================================
// 📚 RE-EXPORTS FOR BACKWARD COMPATIBILITY (storybook.ts L789-846 보존)
// ====================================================================

export { LEVEL_SPECS } from "./core.ts";

// (Sprint 2.5 잔류 legacy 5심볼 제거: CharacterInfo·StoryContext·getLevelSpec·
//  buildCharacterBlock·buildStorybookPrompt — import 0건 확인 후 cleanup. chore/dead-code-cleanup)
