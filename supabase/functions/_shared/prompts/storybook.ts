/**
 * 스토리북 생성 프롬프트 모듈
 * 
 * generate-story-pages Edge Function에서 사용하는 프롬프트 템플릿
 */

import { LANGUAGE_CONFIG, THEME_CONFIG, STYLE_KIT } from "../constants.ts";
import type { 
  MainCharacter, 
  WriterLevel, 
  StoryTheme, 
  BookLanguage,
  PageOutline,
  FactPack,
  StoryBible
} from "../types.ts";
import { 
  LEVEL_SPECS, 
  buildImagePromptRules, 
  buildSafetyRules,
  buildPersonalityGuide 
} from "./core.ts";

// ====================================================================
// 📊 SPREAD STRUCTURE TEMPLATES
// ====================================================================

export const SPROUT_SPREADS = `
═══════════════════════════════════════════════
24페이지 구조 (10개 스토리 스프레드)
═══════════════════════════════════════════════

[Spread 1] 커버 (p1-2) - 주인공 + 테마, 흥미 유발
[Spread 2] 타이틀 (p3-4) - 제목 + 크레딧
[Spread 3] 도입 1 (p5-6) - 주인공 소개, 평화로움 (갈등 0%)
[Spread 4] 도입 2 (p7-8) - 일상과 작은 바람, 설렘 (갈등 0%)
[Spread 5] 사건 (p9-10) - 모험의 부름, 놀람/흥분 (갈등 10%)
[Spread 6] 전개 1 (p11-12) - 첫 발걸음, 신남/기대 (갈등 5%)
[Spread 7] 전개 2 (p13-14) - 친구 만남, 설렘/호기심 (갈등 5%)
[Spread 8] 전개 3 (p15-16) - 함께 탐험, 기쁨/즐거움 (갈등 0%)
[Spread 9] 갈등 (p17-18) - 작은 문제, 걱정(약간만!) (갈등 30%)
[Spread 10] 해결 (p19-20) - 함께 해결, 집중/노력 (갈등 50%→0%)
[Spread 11] 기쁨 (p21-22) - 성공과 축하, 기쁨/자랑스러움 (갈등 0%)
[Spread 12] 결말 (p23-24) - 따뜻한 마무리, 평화/만족 (갈등 0%)
`;

export const STRONG_SPREADS = `
═══════════════════════════════════════════════
24페이지 구조 (5막 구조, 10개 스토리 스프레드)
═══════════════════════════════════════════════

[Spread 1] 커버 (p1-2) - 주인공 + 테마 + 복선
[Spread 2] 타이틀 (p3-4) - 제목 + 크레딧 + 분위기 설정

ACT 1 - 도입부: 평범한 세계
[Spread 3] 평범한 하루 (p5-6) - 일상과 내면, 복선 암시 (갈등 0%)
[Spread 4] 특징과 꿈 (p7-8) - 캐릭터 깊이, 내적 갈등 암시 (갈등 5%)

ACT 2 - 상승: 모험의 시작
[Spread 5] 모험의 부름 (p9-10) - 선택의 순간, 망설임 (갈등 20%)
[Spread 6] 새로운 세계 (p11-12) - 용기와 변화 시작 (갈등 10%)

ACT 3 - 중간점: 발견과 도전
[Spread 7] 조력자 만남 (p13-14) - 관계 형성, 새로운 가능성 (갈등 5%)
[Spread 8] 작은 시험들 (p15-16) - 실패와 재시도, 성장 과정 (갈등 30%)

ACT 4 - 갈등: 진짜 도전
[Spread 9] 큰 문제 (p17-18) - 도덕적 딜레마, 선택 (갈등 70%)
[Spread 10] 내적 갈등과 결심 (p19-20) - 깨달음과 결단 (갈등 80%→50%)

ACT 5 - 클라이맥스와 결말
[Spread 11] 클라이맥스 (p21-22) - 최대 노력, 극복 (갈등 100%→0%)
[Spread 12] 새로운 시작 (p23-24) - 변화된 일상, 성장 확인 (갈등 0%)
`;

// ====================================================================
// 📝 WRITING RULES
// ====================================================================

function getWritingRules(level: WriterLevel): string {
  const spec = LEVEL_SPECS[level];
  
  if (level === 'sprout') {
    return `
## ✍️ 작문 규칙 (4-6세 특화)

### 문장 구조
- 문장당: ${spec.sentence.len}
- 페이지당: ${spec.sentence.count} (총 ${spec.sentence.words})
- 절대 3문장 이상 금지
- 단순 문장: "주어 + 동사 + 목적어"
- 복문 금지, 연결어미 최소화

### 예시
✅ "토리는 숲으로 갔어요."
✅ "나무가 반짝반짝 빛났어요."
❌ "토리는 반짝이는 나무를 보고 신기해하면서 숲으로 갔어요." (너무 김!)

### 어휘 수준
사용 가능:
- 동사: 가다, 오다, 보다, 듣다, 먹다, 자다, 웃다, 뛰다, 놀다, 찾다
- 형용사: 예쁘다, 크다, 작다, 빠르다, 느리다, 맛있다, 재미있다
- 명사: 친구, 엄마, 아빠, 집, 나무, 꽃, 하늘, 별

### 의성어/의태어 (필수!)
- 반짝반짝, 통통, 깡충깡충, 두근두근
- 바스락바스락, 폭신폭신, 말랑말랑
- 매 2-3페이지마다 1개 이상 사용

### 반복 패턴 (매우 중요!)
- "○○는 ~했어요" 구조 3-4번 반복
- "그리고", "그런데" 연결
- 리듬감 부여
`;
  }

  return `
## ✍️ 작문 규칙 (6-8세 특화)

### 문장 구조
- 문장당: ${spec.sentence.len}
- 페이지당: ${spec.sentence.count} (총 ${spec.sentence.words})
- 단순문 + 복문 혼합
- 연결어미: "~하면서", "~했기 때문에", "~했지만"
- 인과관계 명확히

### 예시
✅ "토리는 숲속을 걷다가 반짝이는 빛을 발견했어요."
✅ "나뭇잎이 바스락거리는 소리가 마치 누군가 속삭이는 것 같았어요."
✅ "토리는 무섭기도 했지만, 용기를 내어 계속 걸었어요."

### 어휘 수준
- 동사: 탐험하다, 발견하다, 결심하다, 도전하다, 극복하다, 깨닫다
- 형용사: 신비로운, 마법 같은, 용감한, 특별한, 소중한, 당당한
- 명사: 모험, 용기, 우정, 꿈, 비밀, 마법, 도전, 경험, 성장

### 심리 묘사
- 내적 독백: "토리는 생각했어요. '~'"
- 감정 인과: "~했기 때문에 ~했어요"
- 복합 감정: "기쁘면서도 슬펐어요"

### 비유와 상징 (허용)
✅ "토리의 마음이 따뜻한 햇살 같았어요"
✅ "시간이 거북이처럼 천천히 갔어요"
❌ "인생은 여행과 같아요" (추상적 비유 금지)
`;
}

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
    factPack
  } = context;
  
  const spec = LEVEL_SPECS[level];
  const themeInfo = THEME_CONFIG[theme] || THEME_CONFIG.adventure;
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;
  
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

  // Build outline section
  const outlineSection = outline20 ? `
## 📝 OUTLINE20 [MUST FOLLOW EXACTLY]

You MUST follow this outline. Do NOT deviate.

${outline20.map(p => 
  `| Page ${p.page} | Phase ${p.phase} | ${p.beat} | ${p.emotion} |${p.abilityMoment ? ` ⚡${p.abilityMoment}` : ''}`
).join('\n')}
` : '';

  // Build mustInclude section
  const mustIncludeSection = factPack?.mustInclude ? `
## 🎯 MUST INCLUDE [CRITICAL - From Child's Answers]

These specific details from the child's imagination MUST appear in the story:
${factPack.mustInclude.map((item, i) => `${i + 1}. "${item}"`).join('\n')}

⚠️ If any of these are missing, the story fails quality check.
` : '';

  // Build factPack context
  const factPackSection = factPack ? `
## 📦 FACT PACK [Story Context]

- Goal: ${factPack.protagonistGoal}
- Dream: ${factPack.dream}
- Key Locations: ${factPack.keyLocations?.join(', ') || 'N/A'}
- Conflict: ${factPack.conflictSeed}
${factPack.magicalRule ? `- Magic Rule: ${factPack.magicalRule}` : ''}
` : '';

  const writingRules = getWritingRules(level);
  const safetyRules = buildSafetyRules(level);
  const personalityGuide = buildPersonalityGuide(character);

  return `# Little Tale Story Generator v4.0

${'═'.repeat(60)}
## MISSION
${'═'.repeat(60)}

Generate a 20-page children's storybook that EXACTLY follows the provided outline.

| Requirement | Value |
|-------------|-------|
| Pages | EXACTLY 20 |
| Language | ${langInfo.name} |
| Level | ${spec.label} (${spec.age}) |
| Title | "${finalTitle}" |
| Theme | ${themeInfo.ko} |

${'═'.repeat(60)}
## CHARACTER ANCHOR [COPY TO ALL IMAGE PROMPTS]
${'═'.repeat(60)}

\`\`\`
${characterAnchor}
\`\`\`

Character Details:
- Name: ${character.name}
- Personality: ${character.personality}
- Dream: ${character.dream}
${character.ability ? `- ⭐ Special Ability: ${character.ability} (MUST be key to solving climax on pp.15-17)` : ''}

${personalityGuide}

${'═'.repeat(60)}
## GLOBAL STYLE KIT [COPY TO ALL IMAGE PROMPTS]
${'═'.repeat(60)}

\`\`\`
${STYLE_KIT.base}

Palette: ${STYLE_KIT.palette}
Lighting: ${STYLE_KIT.lighting}
Composition: ${STYLE_KIT.composition}

NEGATIVE: ${STYLE_KIT.negative}
\`\`\`

${outlineSection}

${mustIncludeSection}

${factPackSection}

${'═'.repeat(60)}
## WRITING RULES
${'═'.repeat(60)}

${writingRules}

${safetyRules}

${'═'.repeat(60)}
## IMAGE PROMPT FORMAT [STRICT]
${'═'.repeat(60)}

Every sceneDescription MUST follow this EXACT structure:

\`\`\`
[CHARACTER - COPY EXACTLY FROM ANCHOR]
${characterAnchor}

[EMOTION]
{emotion from outline: peaceful/curious/excited/etc}

[SCENE]  
{what character is doing, location}

[BACKGROUND]
{2-3 background elements}

[STYLE - COPY EXACTLY]
${STYLE_KIT.base}

[NEGATIVE - COPY EXACTLY]
${STYLE_KIT.negative}
\`\`\`

${'═'.repeat(60)}
## VALIDATION CHECKLIST
${'═'.repeat(60)}

Before output, verify:
✅ Exactly 20 pages?
✅ All mustInclude items appear in story?
✅ Outline beats followed exactly?
✅ Character visual IDENTICAL in all sceneDescriptions?
✅ Ability used in climax (pp.15-17)?
✅ All content child-safe?
✅ sceneDescriptions in English, storyText in ${langInfo.name}?`;
}

// ====================================================================
// 📋 FUNCTION TOOL DEFINITION
// ====================================================================

export function getStorybookToolDefinition(language: BookLanguage) {
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;
  
  return {
    type: "function" as const,
    function: {
      name: "create_storybook",
      description: "Create cover metadata and 20-page storybook following outline exactly",
      parameters: {
        type: "object",
        properties: {
          coverMetadata: {
            type: "object",
            properties: {
              sceneDescription: {
                type: "string",
                description: "English cover illustration scene with full character anchor + style kit"
              },
              styleNotes: {
                type: "string",
                description: "Style notes (copy from Style Kit)"
              }
            },
            required: ["sceneDescription", "styleNotes"]
          },
          pages: {
            type: "array",
            items: {
              type: "object",
              properties: {
                pageNumber: {
                  type: "number",
                  description: "Page number (1-20)"
                },
                phase: {
                  type: "string",
                  description: "Story phase from outline (A-F)"
                },
                sceneLabel: {
                  type: "string",
                  description: "Korean scene label from outline beat"
                },
                storyText: {
                  type: "string",
                  description: `Story text in ${langInfo.name}, following level rules`
                },
                sceneDescription: {
                  type: "string",
                  description: "English image prompt: Character Anchor + Emotion + Scene + Background + Style Kit + Negative"
                },
                consistencyTags: {
                  type: "array",
                  items: { type: "string" },
                  description: "Tags for which mustInclude items appear on this page"
                }
              },
              required: ["pageNumber", "phase", "sceneLabel", "storyText", "sceneDescription"]
            },
            minItems: 20,
            maxItems: 20
          }
        },
        required: ["coverMetadata", "pages"],
        additionalProperties: false
      }
    }
  };
}

// ====================================================================
// 📚 RE-EXPORTS FOR BACKWARD COMPATIBILITY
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
