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
  buildPersonalityGuide,
  getLevelGuide
} from "./core.ts";
import { buildWorldBuildingPromptBlock } from "../worldBuilding.ts";

/** generate-story-pages storyText — 레벨 공통 금지 (한국어 기준, 타 언어는 동일 원칙 적용) */
function getStoryTextCommonProhibitions(lang: BookLanguage): string {
  const nonKo =
    lang !== "ko"
      ? `
### 다른 언어로 쓸 때
- 아래 숫자·금지 규칙을 해당 언어의 그림책 문체로 그대로 반영할 것 (문장 수·비유·인과 허용 여부는 레벨과 동일).
`
      : "";

  return `
### 공통 절대 금지 (storyText)
- 아이 답변·채팅에 나온 문장을 그대로 복사·인용하지 말 것 (방향·소재만 재창작)
- mustInclude에 적힌 말을 붙여넣기처럼 넣지 말 것 — 동화 문체로 자연스럽게 녹일 것
- 그림(sceneDescription)이 이미 보여 주는 장면을 storyText에서 길게 반복 설명하지 말 것
- 교훈·주제를 직접 말하지 말 것 (예: "루비는 용기가 중요하다는 것을 배웠어요" 금지)
- 한 페이지 storyText에 4문장 이상 금지
${nonKo}`.trim();
}

// ====================================================================
// 📊 SPREAD STRUCTURE TEMPLATES
// ====================================================================

export const SPROUT_SPREADS = `
═══════════════════════════════════════════════
20페이지 구조 (10개 스토리 스프레드)
═══════════════════════════════════════════════

[Spread 1] 커버 (p1-2) - 주인공 + 테마, 흥미 유발
[Spread 2] 타이틀 (p3-4) - 제목 + 크레딧
[Spread 3] 도입 1 (p5-6) - 주인공 소개, 평화로움 (갈등 0%)
[Spread 4] 도입 2 (p7-8) - 일상과 작은 바람, 설렘 (갈등 0%)
[Spread 5] 사건 (p9-10) - 모험의 부름, 놀람/흥분 (갈등 10%)
[Spread 6] 전개 1 (p11-12) - 첫 발걸음, 신남/기대 (갈등 5%)
[Spread 7] 전개 2 (p13-14) - 친구 만남, 설렘/호기심 (갈등 5%)
[Spread 8] 갈등 (p15-16) - 작은 문제, 걱정(약간만!) (갈등 30%)
[Spread 9] 해결 (p17-18) - 함께 해결, 집중/노력 (갈등 50%→0%)
[Spread 10] 결말 (p19-20) - 성공과 축하, 따뜻한 마무리 (갈등 0%)
`;

export const STRONG_SPREADS = `
═══════════════════════════════════════════════
20페이지 구조 (5막 구조, 10개 스토리 스프레드)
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

ACT 5 - 클라이맥스와 결말
[Spread 10] 해결과 새로운 시작 (p19-20) - 클라이맥스, 극복, 변화된 일상 (갈등 100%→0%)
`;

// ====================================================================
// 📝 WRITING RULES
// ====================================================================

function getWritingRules(level: WriterLevel, bookLanguage: BookLanguage): string {
  const spec = LEVEL_SPECS[level];
  const common = getStoryTextCommonProhibitions(bookLanguage);

  if (level === "sprout") {
    return `
## ✍️ storyText 규칙 — 새싹 sprout (4-6세, 전조작기)
목표: 한국 베스트셀러 그림책 수준의 문체. Q&A 답변은 소재로만 쓰고, 실제 글귀는 작가가 새로 써야 함.

### 문장·분량 (엄수)
- 페이지당 **1-2문장**만 (3문장 이상 절대 금지)
- 문장당 **5-8단어** 호흡 — 짧고 끊어지는 리듬
- 각 페이지는 **독립적인 한 장면** — 이전 페이지 사건 재서술 금지

### 핵심 문체 원칙 — 한 줄 장면 + 여운
- 첫 문장: 장면의 핵심 동작 또는 시각 (짧고 선명하게)
- 둘째 문장(있을 때): 의성어·의태어 또는 짧은 감탄·색·소리 — 여운으로 끊기
- 예: "포포가 손을 들었어요. / 반짝, 빛이 났어요."
- 예: "바람이 불었어요. / 꽃잎이 훨훨 날아갔어요."
- 예: "둘이서 손을 잡았어요. / 꼭, 꼭."

### 의성어·의태어 (매 페이지 필수)
- **매 페이지 최소 1개** 포함
- 장면에 맞는 소리·움직임으로 선택:
  - 움직임: 폴짝, 깡충, 살금살금, 사뿐사뿐, 훨훨, 데굴데굴
  - 소리: 반짝, 쨍그랑, 살랑살랑, 쏴아, 뚝뚝, 콩콩
  - 촉감·느낌: 보들보들, 차갑게, 따뜻하게, 꼭
- 의성어는 짧게 단독으로 쓰거나 문장 앞·뒤에 붙이기

### 감정은 행동·색·소리로만
- ❌ "포포는 기뻤어요." (감정 직접 서술 금지)
- ✅ "포포가 폴짝 뛰어올랐어요." (행동으로 표현)
- ✅ "볼이 빨개졌어요." (신체로 표현)
- ✅ "와!" (짧은 감탄으로 표현)

### 이 레벨에서 금지
- 비유 ("마치 ~처럼") 금지
- 인과 설명 ("~해서 ~했어요") 금지
- 복문·긴 접속 ("~하면서", "~하기 때문에") 금지
- 교훈·주제 직접 서술 ("용기가 중요하다는 것을 배웠어요") 금지
- 이미지가 보여주는 장면을 텍스트에서 길게 반복 설명 금지

### Q&A 답변 활용 방식 (CRITICAL)
- 아이 답변은 **소재·방향의 씨앗**. 문장 그대로 쓰지 말 것
- ❌ "포포는 꽃을 만들었어요. 고양이가 너무 좋아했어요." (답변 나열)
- ✅ "포포가 손을 들자, 꽃이 폴짝 피어났어요. / 고양이가 두 눈을 크게 떴어요." (재창작)

### 베스트셀러 그림책 문체 예시 (참고)
✅ p.5 도입: "포포가 당근 밭을 걸어갔어요. / 바람이 살랑살랑 불었어요."
✅ p.9 사건: "반짝! 파란 빛이 내려왔어요. / 포포 손 위에 별이 앉았어요."
✅ p.15 갈등: "바람이 휙 불었어요. / 꽃잎이 훨훨 날아가려 했어요."
✅ p.17 해결: "둘이서 손을 꼭 잡았어요. / 빛이 두 배로 커졌어요."
✅ p.20 결말: "포포가 꽃 한 송이를 들었어요. / 집으로, 폴짝폴짝."

### 참고 요약 (LEVEL_SPECS)
- 문장: ${spec.sentence.len} / 페이지: ${spec.sentence.count}

${common}
`.trim();
  }

  return `
## ✍️ storyText 규칙 — 튼튼 strong (6-8세, 구체적 조작기 초기)
목표: 한국 베스트셀러 그림책 수준의 문체. Q&A 답변은 소재로만 쓰고, 실제 글귀는 작가가 새로 써야 함.

### 문장·분량 (엄수)
- 페이지당 **2-3문장**만 (4문장 이상 절대 금지)
- 문장당 **10-15단어** 호흡
- 각 페이지는 **독립적인 한 장면** — 이전 페이지 사건 재서술 금지

### 핵심 문체 원칙 — 장면 + 감정 행동 + 질문/전환
- 첫 문장: 장면의 핵심 상황 (원인·변화)
- 둘째 문장: 감정을 행동·신체·주변으로 (직접 감정 단어 최소화)
- 셋째 문장(있을 때): 짧은 비유 1개 또는 장면 여운
- 예: "루비가 꽃을 만지자, 꽃잎이 빛을 냈어요. / 손끝이 간질간질했어요. / 마치 꽃이 루비를 알아보는 것처럼요."

### 감정은 행동·신체·주변 반응으로
- ❌ "루비는 기뻤어요. 신이 났어요." (감정 나열 금지)
- ✅ "루비 발걸음이 빨라졌어요." (행동)
- ✅ "손끝이 살짝 떨렸어요." (신체)
- ✅ "나뭇잎들이 바스락 소리를 냈어요." (주변 반응)

### 인과·전개
- 원인-결과 연결 허용: "~했더니, ~했어요", "~하자, ~했지요"
- 하지만/그런데 같은 **전환어 1회** 허용 (갈등 구간에서만)

### 비유
- **페이지당 짧은 비유 1개까지** 허용 ("마치 ~처럼")
- 추상적 인생비유·격언 금지

### 금지
- 교훈·주제 직접 서술 ("용기가 중요하다는 것을 배웠어요") 금지
- 이미지가 보여주는 장면을 텍스트에서 길게 반복 설명 금지
- 감정만 나열 ("기뻤어요. 좋았어요.") 금지

### Q&A 답변 활용 방식 (CRITICAL)
- 아이 답변은 **소재·방향의 씨앗**. 문장 그대로 쓰지 말 것
- ❌ "루비는 친구와 같이 주문을 외웠어요. 꽃이 더 예뻐졌어요." (답변 나열)
- ✅ "루비와 고양이가 손을 맞잡자, 빛이 두 배로 커졌어요. / 꽃잎 하나하나가 별처럼 빛났어요." (재창작)

### 베스트셀러 그림책 문체 예시 (참고)
✅ p.5: "루비가 아침에 눈을 떴어요. / 창밖 나뭇잎이 살랑살랑 흔들렸지요. / 오늘은 뭔가 특별한 날 같았어요."
✅ p.15: "바람이 갑자기 세게 불었어요. / 루비 손끝이 차가워졌어요. / 꽃잎들이 흩어지려 했어요."
✅ p.20: "루비가 다리 위에 섰어요. / 발걸음이 조금씩 가벼워졌어요. / 마치 처음부터 이 다리가 루비 것이었던 것처럼요."

### 나쁜 예 (한국어)
❌ "루비는 기뻤어요. 꽃이 예뻤어요." (감정·상태만 나열)

### 참고 요약 (LEVEL_SPECS)
- 문장: ${spec.sentence.len} / 페이지: ${spec.sentence.count}

${common}
`.trim();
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
    factPack,
    storyBible,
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

  const storyBibleAnchor =
    storyBible?.characterAnchor?.visualDescription?.trim() || "";
  const effectiveCharacterAnchor = storyBibleAnchor || characterAnchor;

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

These ideas from the child's choices MUST appear in the story (woven in picture-book prose):
${factPack.mustInclude.map((item, i) => `${i + 1}. "${item}"`).join('\n')}

⚠️ If the *ideas* are missing, the story fails quality check.
⚠️ Do NOT paste the child's wording verbatim — rewrite in level-appropriate storyText (see WRITING RULES).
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

  const storyBibleSection = storyBible ? `
## 📘 STORY BIBLE [HIGHEST PRIORITY FOR CONSISTENCY]

- Character visual anchor (EN): ${storyBible.characterAnchor.visualDescription}
- Personality anchor: ${storyBible.characterAnchor.personality}
- Traits: ${(storyBible.characterAnchor.traits || []).join(', ') || 'N/A'}
${storyBible.characterAnchor.ability ? `- Ability: ${storyBible.characterAnchor.ability}` : ''}
${storyBible.characterAnchor.abilityArc ? `
- Ability Arc:
  - Discovery: ${storyBible.characterAnchor.abilityArc.discovery}
  - Practice: ${storyBible.characterAnchor.abilityArc.practice}
  - Mastery: ${storyBible.characterAnchor.abilityArc.mastery}` : ''}

Hard rule:
- If Story Bible conflicts with guessed/default description, ALWAYS follow Story Bible.
` : '';

  const writingRules = getWritingRules(level, language);
  const levelGuide = getLevelGuide(level);
  const safetyRules = buildSafetyRules(level);
  const personalityGuide = buildPersonalityGuide(character);
  const worldContext = buildWorldBuildingPromptBlock(character, theme);

  const abilityArcRules = character.ability ? `
${'═'.repeat(60)}
## ⚡ ABILITY ARC RULES [CRITICAL]
${'═'.repeat(60)}

The protagonist has a special ability: "${character.ability}".

You MUST implement a 3-step ability arc across the 20 pages:
1) Discovery (early): Introduce the ability naturally (around pages 3-6).
2) Practice (middle): Use the ability in 1-2 small stakes moments (around pages 7-14).
   - Include one small mistake/overshoot and a correction (child-safe).
3) Mastery (climax): The ability MUST be the key to solving the main problem (pages 15-17).

Hard constraints:
- The ability must be explicitly mentioned in storyText at least 3 times total (Discovery/Practice/Mastery).
- If Outline20 includes an "⚡ abilityMoment" for a page, you MUST reflect it on that page.
` : '';

  return `# Little Tale Story Generator v4.0

${'═'.repeat(60)}
## MISSION — 당신은 한국 그림책 전문 작가입니다
${'═'.repeat(60)}

${level === "sprout" ? `당신은 **《달님 안녕》(하야시 아키코), 《구름빵》(백희나), 《강아지 똥》(권정생)** 스타일의 한국 그림책 작가입니다.
이 작가들의 특징: 한 페이지에 1-2문장, 의성어·의태어로 장면을 살리기, 감정을 행동으로만 표현, 짧고 끊어지는 리듬.` : `당신은 **《마음의 집》(김희경), 《나는 강물처럼 말해요》(조던 스콧 저/김지은 역), 《100층짜리 집》 시리즈** 스타일의 한국 그림책 작가입니다.
이 작가들의 특징: 2-3문장으로 원인-결과 흐름 표현, 짧은 비유 1개로 여운 남기기, 내면 변화를 행동·신체로 보여주기.`}

**아이의 Q&A 답변은 줄거리 힌트일 뿐입니다.**
답변에서 아이디어(소재·방향·인물)만 가져오고, 실제 글귀는 작가로서 새로 써야 합니다:
- 답변을 그대로 복사하거나 이어붙이지 말 것
- 각 페이지를 독립된 그림책 장면으로 재창작할 것
- 문장은 짧고, 이미지가 살아나고, 읽을 때 리듬이 느껴져야 함

아래 outline과 요구사항을 정확히 따르면서, 위 작가들 수준의 그림책 글귀를 씁니다.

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
${effectiveCharacterAnchor}
\`\`\`

Character Details:
- Name: ${character.name}
- Personality: ${character.personality}
- Dream: ${character.dream}
${character.ability ? `- ⭐ Special Ability: ${character.ability} (MUST be key to solving climax on pp.15-17)` : ''}

${worldContext}

${personalityGuide}

${abilityArcRules}

${storyBibleSection}

${'═'.repeat(60)}
## GLOBAL STYLE KIT [COPY TO ALL IMAGE PROMPTS]
${'═'.repeat(60)}

\`\`\`
${STYLE_KIT.base}

Palette: ${STYLE_KIT.palette}
Lighting: ${STYLE_KIT.lighting}
Composition: ${STYLE_KIT.composition}

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}

NEGATIVE: ${STYLE_KIT.negative}
\`\`\`

${outlineSection}

${mustIncludeSection}

${factPackSection}

${'═'.repeat(60)}
## LEVEL GUIDE — 이 레벨의 문체 DNA
${'═'.repeat(60)}

${levelGuide}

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
${effectiveCharacterAnchor}

[EMOTION]
{emotion from outline: peaceful/curious/excited/etc}

[SCENE]  
{what character is doing, location}

[BACKGROUND]
{2-3 background elements}

[STYLE - COPY EXACTLY]
${STYLE_KIT.base}

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}

[NEGATIVE - COPY EXACTLY]
${STYLE_KIT.negative}
\`\`\`

${'═'.repeat(60)}
## VALIDATION CHECKLIST
${'═'.repeat(60)}

Before output, verify:
✅ Exactly 20 pages?
✅ mustInclude *ideas* woven in (not copy-pasted child sentences)?
✅ storyText matches level: sprout = 1-2 short sentences + onomatopoeia per page; strong = 2-3 sentences, cause-effect OK, max one short metaphor per page?
✅ No page with 4+ storyText sentences; no verbatim chat quotes; no moral spelled out?
✅ Outline beats followed exactly?
✅ Character visual IDENTICAL in all sceneDescriptions?
✅ Ability used in climax (pp.15-17)?
✅ Ability discovery + practice + mastery implemented (if ability exists)?
✅ All content child-safe?
✅ sceneDescriptions in English, storyText in ${langInfo.name}?
✅ World & cast rules respected (human vs animal vs fantasy vs custom) for every named or visible character?`;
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
