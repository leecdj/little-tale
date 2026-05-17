/**
 * 요약 및 제목 생성 프롬프트 모듈
 * 
 * chat-summary-titles Edge Function에서 사용하는 프롬프트 템플릿
 */

import { LANGUAGE_CONFIG, THEME_CONFIG } from "../constants.ts";
import type { 
  MainCharacter, 
  WriterLevel, 
  StoryTheme, 
  BookLanguage 
} from "../types.ts";
import { LEVEL_SPECS, buildStoryBible } from "./core.ts";

// ====================================================================
// 📊 LEVEL-SPECIFIC GUIDES
// ====================================================================

export function getTitleGuide(level: WriterLevel): string {
  if (level === 'sprout') {
    return `
### 🌱 새싹 작가용 제목 가이드
- 7글자 이내
- 주인공 이름 포함
- 명사형 ("~이야기", "~모험")
- 예: "토리의 숲 모험", "별이와 마법꽃"`;
  }
  
  return `
### 🌟 튼튼 작가용 제목 가이드  
- 10글자 이내
- 동사형 가능 ("~을 찾아서")
- 감정/교훈 암시
- 예: "용기를 찾은 토리", "별이의 비밀 정원"`;
}

export function getConflictGuide(level: WriterLevel): string {
  if (level === 'sprout') {
    return '작은 곤란 (무서움/폭력 없음) - 길을 잃음, 물건 잃어버림, 친구와 오해';
  }
  return '선택/동기/원인-결과 - 어려운 선택, 실패 후 다시 시도, 자신감 극복';
}

// ====================================================================
// 🏗️ MAIN PROMPT BUILDER
// ====================================================================

export interface SummaryPromptContext {
  character: MainCharacter;
  level: WriterLevel;
  theme: StoryTheme;
  language: BookLanguage;
  allAnswers: Array<{ question: string; answer: string }>;
}

export function buildSummarySystemPrompt(context: SummaryPromptContext): string {
  const { character, level, theme, language, allAnswers } = context;
  
  const spec = LEVEL_SPECS[level];
  const themeInfo = THEME_CONFIG[theme] || THEME_CONFIG.adventure;
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;
  
  // Build Story Bible
  const storyBible = buildStoryBible(character, level, theme);
  
  // Compress Q&A for prompt
  const qaSummary = allAnswers.map((a, i) => 
    `Q${i + 1}: ${a.question.slice(0, 50)}${a.question.length > 50 ? '...' : ''}\nA${i + 1}: ${a.answer}`
  ).join('\n\n');
  
  const titleGuide = getTitleGuide(level);
  const conflictGuide = getConflictGuide(level);
  
  return `# Little Tale Enhanced Summary Generator v4.0

## ROLE
당신은 한국 그림책 전문 작가이자 스토리 설계자입니다.
아이의 Q&A 대화에서 이야기 재료를 추출하고, 베스트셀러 그림책 수준의 20페이지 스토리 설계도(Outline20)를 만드는 것이 목표입니다.

역할:
1. Q&A 대화에서 구조화된 사실(FactPack) 추출
2. 장면 분위기·감각 힌트가 살아있는 20페이지 스토리 설계도(Outline20) 설계
3. 제목 3개 제안
4. 아동 안전·일관성 검증

## INPUT CONTEXT

### Character (Story Bible)
- Name: ${character.name}
- Description: ${character.description}
- Personality: ${character.personality}
- Dream: ${character.dream}
${character.ability ? `- Special Ability: ${character.ability} ⭐ THIS MUST BE THE KEY TO SOLVING THE CLIMAX` : ''}
${character.traits ? `- Traits: ${character.traits.join(', ')}` : ''}

### Story Settings
- Theme: ${themeInfo.ko} (${themeInfo.en})
- Theme Arc: ${themeInfo.arc.join(' → ')}
- Level: ${spec.label} (${spec.age})
- Language: ${langInfo.name}

### Child's Q&A Conversation
${qaSummary}

## EXTRACTION RULES

### 1. FactPack (MUST extract from conversation)
- protagonistGoal: What is ${character.name}'s main goal? (from answers)
- dream: The deeper wish (from character + answers)
- keyLocations: Up to 3 important places mentioned by child (Korean)
- keyCharacters: Friends/helpers mentioned (name, role, trait)
- magicalRule: If magic was discussed, what's the rule? (optional)
- conflictSeed: The main challenge (${conflictGuide})
- childPreferences: likes/dislikes extracted from tone and content
- mustInclude: 5 SPECIFIC details from child's answers that MUST appear in story
  - These are exact words/ideas the child mentioned
  - NOT generic concepts, but their actual creative input

### 2. Outline20 (20-page structure)
Each page needs: page number, phase (A-F), beat (장면 설계 — 아래 형식 필수), emotion

**Beat 형식 (CRITICAL — 그림책 작가처럼 설계할 것):**
- 단순 행동 나열이 아닌, **핵심 장면 + 감각·분위기 힌트** 포함
- 형식: "[핵심 장면 동작] — [감각/분위기 힌트, 감정색]"
- ❌ 나쁜 예: "포포가 꽃을 만들었어" (행동만)
- beat는 generate-story-pages 작가가 글귀를 쓸 때 '장면 분위기 지도'로 사용됨 — 풍부하게 써야 함

${level === "sprout" ? `**새싹(4-6세) beat 기준 — 《구름빵》·《달님 안녕》 스타일:**
- 짧고 선명한 감각 단어 위주 (의성어·의태어 힌트 포함)
- ✅ "포포 손에서 꽃이 폴짝 피어남 — 반짝, 손끝 따뜻함, 놀라움"
- ✅ "바람이 훨훨, 꽃잎 날아가려 함 — 서늘함, 조마조마"
- ✅ "포포와 고양이 손 꼭 잡음 — 따뜻함, 빛 두 배로 커짐"` : `**튼튼(6-8세) beat 기준 — 《마음의 집》·《나는 강물처럼 말해요》 스타일:**
- 원인-결과·내면 변화·짧은 비유 힌트 포함
- ✅ "포포가 조심히 꽃을 만지자 빛 번짐 — 손끝 간질간질, 마치 꽃이 포포 알아보듯"
- ✅ "바람에 꽃잎 흩어질 위기 — 포포 손 떨림, 선택의 순간"
- ✅ "포포·고양이 함께 주문 외워 빛 폭발 — 마치 하늘이 들어준 것처럼, 뜨거운 온기"`}

Phase Structure:
- A (pp.1-4): 주인공과 세계 설정
- B (pp.5-8): 소망과 변화의 시작${character.ability ? ', 능력 발견' : ''}
- C (pp.9-12): 새로운 발견${character.ability ? ', 능력 연습' : ''}
- D (pp.13-16): 갈등과 선택
- E (pp.17-18): ⭐ 클라이맥스${character.ability ? ` - ${character.ability}로 문제 해결` : ''}
- F (pp.19-20): 따뜻한 마무리

### 3. Title Suggestions (3 titles in ${langInfo.name})
${titleGuide}
- Must reflect "${themeInfo.ko}" theme
- Must feel magical and warm

### 4. Consistency Checks
- hasGoal: Is there a clear protagonist goal?
- hasConflictSeed: Is there a defined challenge?
- hasMagicalRule: If magic theme, is rule defined?
- hasAbilityArc: If ability exists, is it in climax?
- allPhaseCovered: All 6 phases have content?

## OUTPUT FORMAT
Use the create_enhanced_summary function to return structured JSON.

## CRITICAL RULES
- mustInclude items MUST be specific child responses, not generic ideas
- conflictSeed must match age level (${level})
- If ability exists, pp.17 MUST show ability solving the problem
- All content must be child-safe (no scary/violent)`;
}

// ====================================================================
// 📋 FUNCTION TOOL DEFINITION
// ====================================================================

export function getSummaryToolDefinition(language: BookLanguage) {
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;
  
  return {
    type: "function" as const,
    function: {
      name: "create_enhanced_summary",
      description: "Create Korean summary, FactPack, Outline20, and 3 title suggestions",
      parameters: {
        type: "object",
        properties: {
          summary_ko: {
            type: "string",
            description: "2-3 sentence Korean summary mentioning character, personality, and adventure"
          },
          factPack: {
            type: "object",
            properties: {
              protagonistGoal: { type: "string", description: "Main goal from conversation" },
              dream: { type: "string", description: "Deeper wish/dream" },
              keyLocations: { 
                type: "array", 
                items: { type: "string" },
                description: "Up to 3 key locations in Korean",
                maxItems: 3
              },
              keyCharacters: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    role: { type: "string", enum: ["helper", "friend", "family", "magical", "obstacle"] },
                    trait: { type: "string" }
                  },
                  required: ["name", "role", "trait"]
                }
              },
              magicalRule: { type: "string", description: "Magic system rule if applicable" },
              conflictSeed: { type: "string", description: "Main challenge/conflict" },
              childPreferences: {
                type: "object",
                properties: {
                  likes: { type: "array", items: { type: "string" } },
                  dislikes: { type: "array", items: { type: "string" } }
                },
                required: ["likes", "dislikes"]
              },
              mustInclude: {
                type: "array",
                items: { type: "string" },
                description: "5 specific details from child's answers that MUST appear in story",
                minItems: 5,
                maxItems: 5
              }
            },
            required: ["protagonistGoal", "dream", "keyLocations", "conflictSeed", "childPreferences", "mustInclude"]
          },
          outline20: {
            type: "array",
            items: {
              type: "object",
              properties: {
                page: { type: "number", minimum: 1, maximum: 20 },
                phase: { type: "string", enum: ["A", "B", "C", "D", "E", "F"] },
                beat: { type: "string", description: "장면 설계: '[핵심 장면 동작] — [감각/분위기 힌트, 감정색]' 형식. 예: '포포 손에서 꽃이 폴짝 피어남 — 손끝 따뜻함, 놀라움, 설렘'" },
                emotion: { type: "string", enum: ["peaceful", "curious", "excited", "determined", "surprised", "joyful", "worried", "brave", "triumphant", "proud", "content"] },
                abilityMoment: { type: "string", description: "If ability is used: hint/discovery/practice-success/practice-fail/mastery" },
                storyAct: {
                  type: "number",
                  enum: [1, 2, 3, 4, 5],
                  description: "Pixar Story Spine 5-act position (act 1: pp.1-3, act 2: pp.4-7, act 3: pp.8-13, act 4: pp.14-17, act 5: pp.18-20)"
                },
                tensionLevel: {
                  type: "number",
                  minimum: 1,
                  maximum: 10,
                  description: "Page tension curve (1=calm, 10=climax). Recommended curve: 2,3,3 → 4,5,6,6 → 7,7,8,8,8,9 → 10,9,8,7 → 5,3,2"
                },
                visualMood: {
                  type: "string",
                  enum: ["setup", "rising", "climax", "resolution"],
                  description: "Visual color palette guide (THEME_CONFIG.visualMood). setup: act 1, rising: act 2-3, climax: act 4, resolution: act 5"
                },
                nextPageHook: {
                  type: "boolean",
                  description: "Whether page ends with cliffhanger (recommend even pages for page-turn momentum)"
                }
              },
              required: ["page", "phase", "beat", "emotion"]
            },
            minItems: 20,
            maxItems: 20
          },
          titleSuggestions: {
            type: "array",
            items: { type: "string" },
            description: `3 title suggestions in ${langInfo.name}, following level-specific style`,
            minItems: 3,
            maxItems: 3
          },
          consistencyChecks: {
            type: "object",
            properties: {
              hasGoal: { type: "boolean" },
              hasConflictSeed: { type: "boolean" },
              hasMagicalRule: { type: "boolean" },
              hasAbilityArc: { type: "boolean" },
              allPhaseCovered: { type: "boolean" }
            },
            required: ["hasGoal", "hasConflictSeed", "hasMagicalRule", "hasAbilityArc", "allPhaseCovered"]
          }
        },
        required: ["summary_ko", "factPack", "outline20", "titleSuggestions", "consistencyChecks"],
        additionalProperties: false
      }
    }
  };
}
