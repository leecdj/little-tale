/**
 * 요약 및 제목 생성 프롬프트 모듈
 * 
 * chat-summary-titles Edge Function에서 사용하는 프롬프트 템플릿
 */

import { LANGUAGE_CONFIG, THEME_CONFIG } from "../constants.ts";
import { getPageDistribution, bandLabel, moodBands, actBands } from "../pipeline/outlineComposer.ts";
import { PAGE_ANCHORS } from "../pipeline/storyStructure.ts";
import { tensionFor } from "../pipeline/tensionCurve.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import type {
  MainCharacter,
  WriterLevel,
  StoryTheme,
  BookLanguage
} from "../types.ts";
import { LEVEL_SPECS, buildStoryBible, FOUR_AXIS_RULES } from "./core.ts";
import { KOREAN_JOSA_GUIDE } from "../koreanGrammar.ts";

// ====================================================================
// 📊 LEVEL-SPECIFIC GUIDES
// ====================================================================

export function getTitleGuide(level: WriterLevel): string {
  // [작법 재정렬 2026-08-05 2차] 규칙 원본은 ./titleRules.ts다 — 여기 숫자를 손으로 베끼면
  // 한쪽만 낡는다(실제로 그렇게 됐다: 편집장이 144개를 다시 쓰며 6~11음절·이름 1~2개·첫 어절
  // 비중복을 폐기했는데 이 프롬프트만 옛 규칙을 계속 지시하고 있었다).
  // 이 경로는 companion 플래그 OFF 롤백에서 살아 있으므로 계약을 맞춰 둔다.
  const shared = `
- 세 후보는 **서로 다른 작법**으로 짓는다 — ①질문형 ②일반형 ③오브젝트·모험형.
- **①질문형은 반드시 하나 넣는다**(물음표로 끝낸다). 목표·위치·장소를 묻되 **결말은 숨긴다** —
  아이가 넘겨보고 싶어지는 자리다. 예: "반짝돌은 어디에 있을까?"
- ②일반형: "~를 찾아서" 계열, 또는 사물·장소 명사구. 예: "나무 구멍 속 도토리 왕관"
- ③오브젝트·모험형: 인물과 오브젝트를 잇거나, 장소에 "모험"을 붙인다. 예: "아기 토끼의 반짝돌" · "깜깜한 동굴 모험"
- **결과형("~한 날", "~을 완성한")은 스포일러다** — 되도록 피한다.
- 각 6~16음절. 대시(—) 금지. **중괄호 { } 를 쓰지 말 것** — 치환 토큰 문법이라 그대로 새어 나간다.
- **주인공(아이가 만든 캐릭터) 이름은 제목에 넣지 않는다.** 이름 자리에는 이야기 속 인물
  (도와준 상대 — 아기 토끼·꼬마 요정 등)이 온다.`;

  if (level === 'sprout') {
    return `
### 🌱 새싹 작가용 제목 가이드${shared}
- 예: "첫 소절을 부를 수 있을까?" / "눈부신 무대 조명" / "작은 무대의 첫 노래"`;
  }

  return `
### 🌟 튼튼 작가용 제목 가이드${shared}
- 동사형 종결 가능("~을 찾아냈다")
- 예: "이 문은 누가 잠갔을까?" / "이끼 낀 커다란 문" / "반짝 연못의 문지기"`;
}

export function getConflictGuide(level: WriterLevel, theme: StoryTheme = 'adventure'): string {
  const themeConflicts: Record<StoryTheme, { sprout: string; strong: string }> = {
    adventure: {
      sprout: '작은 길 잃음, 동굴 안 어둠, 비밀의 문 앞 망설임',
      strong: '예상 못한 험한 길, 동반자와의 갈림길, 진정한 목적지 의심',
    },
    magic: {
      sprout: '마법이 잘 안 됨, 작은 부작용, 마법 도구 잃어버림',
      strong: '마법의 책임, 마법으로 해결할 수 없는 일, 마법의 진정한 의미',
    },
    friendship: {
      sprout: '친구와 작은 오해, 같이 놀고 싶은데 부끄러움',
      strong: '깊은 오해와 화해, 친구의 비밀, 우정과 자존심',
    },
    family: {
      sprout: '가족과 작은 다툼, 이사로 인한 변화, 새 가족원과의 거리감',
      strong: '가족의 기대와 자신의 꿈, 가족원의 변화 수용, 사랑의 표현 방법',
    },
    growth: {
      sprout: '잘 안 됨, 친구는 잘 하는데, 다시 시도하기 무서움',
      strong: '실패의 반복, 멘토와의 갈등, 진정한 성장의 의미 (3번 반복 룰)',
    },
    nature: {
      sprout: '동물 친구가 다침, 꽃이 시듦, 비가 와서 못 나감',
      strong: '자연의 위기, 인간과 자연의 갈등, 책임감과 행동',
    },
  };

  const guide = themeConflicts[theme] ?? themeConflicts.adventure;
  return level === 'sprout' ? guide.sprout : guide.strong;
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
  /** STORY_GEN_V2. true면 storySpine 슬롯 배정 + outline 신규필드 지시. 기본 false=byte-동일. */
  storyGenV2?: boolean;
}

/**
 * 페이지 밴드 — 프롬프트와 tool schema **둘 다** 읽는다. 인자에 안 달렸으므로 모듈 스코프다.
 * 🔴 한 출처(`getPageDistribution`)에서만 온다 — 예전엔 이 파일·structureBlock·constants.arc5·
 *    companionBook.visualMood 넷에 같은 값이 따로 적혀 있어 장수를 바꾸면 제각각 낡았다.
 */
const DIST = getPageDistribution('strong', STORYBOOK_PAGE_COUNT);
const ACT5_PAGES = [...DIST.E, ...DIST.F].sort((a, b) => a - b);
const ACTS = actBands(STORYBOOK_PAGE_COUNT);
const TEN = tensionFor(STORYBOOK_PAGE_COUNT);
const ANCHORS = PAGE_ANCHORS[STORYBOOK_PAGE_COUNT]!;

export function buildSummarySystemPrompt(context: SummaryPromptContext): string {
  const { character, level, theme, language, allAnswers, storyGenV2 } = context;
  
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
  const conflictGuide = getConflictGuide(level, theme);

  // 🔴 페이지 밴드는 **한 출처**에서 온다(`getPageDistribution`). 예전엔 이 표·structureBlock·
  //    constants.arc5·companionBook.visualMood 넷에 같은 값이 따로 적혀 있었다.
  const MOOD_B = moodBands(STORYBOOK_PAGE_COUNT);
  const moodOfPhase = (pages: number[]) =>
    pages.length === 0 ? 'resolution'
      : MOOD_B.setup.includes(pages[0]) ? 'setup'
        : MOOD_B.rising.includes(pages[0]) ? 'rising'
          : MOOD_B.climax.includes(pages[0]) ? 'climax' : 'resolution';
  const PHASE_ROWS = ([
    ['A', DIST.A, '1 (Setup)', '주인공과 세계 설정'],
    ['B', DIST.B, '2 (Inciting)', `소망과 변화의 시작${character.ability ? ', 능력 발견' : ''}`],
    ['C', DIST.C, '3 (Rising)', `새로운 발견${character.ability ? ', 능력 연습' : ''} + 시련`],
    ['D', DIST.D, '4 (Climax)', `⭐ 클라이맥스 + 의외성 + 선택${character.ability ? ` - ${character.ability}로 문제 해결` : ''}`],
    ['E', DIST.E, '5 (Resolution)', '해결 + 변화된 자신'],
    ['F', DIST.F, '5 (Coda)', '따뜻한 마무리 + 새 일상'],
  ] as const).map(([phase, pages, act, role]) => ({
    phase, act, role,
    pages: bandLabel([...pages]),
    mood: moodOfPhase([...pages]),
    tension: pages.map((pg) => TEN[pg - 1]).join(','),
  }));
  
  return `# Little Tale Enhanced Summary Generator v4.0

## ROLE
당신은 한국 그림책 전문 작가이자 스토리 설계자입니다.
아이의 Q&A 대화에서 이야기 재료를 추출하고, 베스트셀러 그림책 수준의 ${STORYBOOK_PAGE_COUNT}페이지 스토리 설계도(Outline20)를 만드는 것이 목표입니다.

역할:
1. Q&A 대화에서 구조화된 사실(FactPack) 추출
2. 장면 분위기·감각 힌트가 살아있는 ${STORYBOOK_PAGE_COUNT}페이지 스토리 설계도(Outline20) 설계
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
- Legacy Arc (4-step reference): ${themeInfo.arc.join(' → ')}
- Level: ${spec.label} (${spec.age})
- Language: ${langInfo.name}

### 🎬 5-Act Pixar Story Spine (MUST FOLLOW)
${themeInfo.arc5.map((act, i) => {
  // pages·tension은 장수에서 파생한다(6테마 전부 같은 값임을 실측). beat만 테마 저작이다.
  // 🔴 아래 «Phase + Act Mapping» 표와 **같은 출처**여야 한다 — 예전엔 이 블록만 constants의
  //    15장 리터럴을 읽어, 컷오버 후 한 프롬프트가 서로 다른 대역을 동시에 지시할 자리였다.
  const band = ACTS[i];
  return `- Act ${act.act} (pp.${bandLabel(band.pages)}): ${act.beat} | tension: ${band.pages.map((pg) => TEN[pg - 1]).join(',')}`;
}).join('\n')}

### 🎨 Visual Mood by Act
- Setup (Act 1): ${themeInfo.visualMood.setup}
- Rising (Act 2-3): ${themeInfo.visualMood.rising}
- Climax (Act 4): ${themeInfo.visualMood.climax}
- Resolution (Act 5): ${themeInfo.visualMood.resolution}

### Child's Q&A Conversation
${qaSummary}

## EXTRACTION RULES

### 1. FactPack (MUST extract from conversation)
- protagonistGoal: What is ${character.name}'s main goal? (from answers)
- dream: The deeper wish (from character + answers)
- keyLocations: Up to 3 important places mentioned by child (Korean)
- keyCharacters: Friends/helpers mentioned (name, role, trait, relationship, appearance)
  - 각 사이드 캐릭터마다 외형 description도 작성해줘 (이미지 lock 용도).
  - hair: 머리 (색상, 길이, 스타일)
  - eyes: 눈 (색상, 표정)
  - outfit: 옷차림 (정확한 색상)
  - accessories: 액세서리/소품 (있으면)
  - signature: 한 번에 알아볼 수 있는 1-2 문장 특징
  - relationship: 주인공과의 관계 (예: "주인공의 단짝", "동네 할머니")
  - 예시:
    {
      "name": "릴리",
      "role": "friend",
      "trait": "용감한 친구",
      "relationship": "주인공의 단짝",
      "appearance": {
        "hair": "검은 단발, 부드러운 머리",
        "eyes": "큰 갈색 눈, 호기심 가득",
        "outfit": "분홍 원피스, 흰 양말",
        "signature": "분홍 원피스의 단짝 친구"
      }
    }
  - ⚠ 외형이 답변에 명시 안 됐으면 합리적으로 자동 추론 (성격·역할에 어울리게).
  - ⚠ 최대 5명, 핵심 등장 인물만.
- magicalRule: If magic was discussed, what's the rule? (optional)
- conflictSeed: The main challenge (${conflictGuide})
- childPreferences: likes/dislikes extracted from tone and content
- mustInclude: 5 SPECIFIC details from child's answers that MUST appear in story
  - These are exact words/ideas the child mentioned
  - NOT generic concepts, but their actual creative input

### 2. Outline20 (${STORYBOOK_PAGE_COUNT}-page structure)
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

**Phase + Act Mapping (페이지 구조):**

| Phase | Pages | StoryAct | visualMood | Tension | 역할 |
|---|---|---|---|---|---|
${PHASE_ROWS.map((r) => `| ${r.phase} | ${r.pages} | ${r.act} | ${r.mood} | ${r.tension} | ${r.role} |`).join('\n')}

⚠ 각 페이지 outline20 항목에 다음 필드도 채워줘 (optional이지만 채울수록 본편 글 품질 ↑):
- storyAct: 1-5
- tensionLevel: 1-10 (위 곡선 권장)
- visualMood: 'setup' | 'rising' | 'climax' | 'resolution'
- nextPageHook: boolean (다음 페이지로 욕망 유도 시 true, 짝수 페이지 권장)

**Tension 곡선 권장 (${STORYBOOK_PAGE_COUNT} 페이지 전체 — companionBook TENSION과 동일 규격):**
\`${TEN.join(' → ')}\`
(위기 page ${ANCHORS.darkest} = ${TEN[ANCHORS.darkest - 1]} / 정점 page ${ANCHORS.climax} = climax tension ${TEN[ANCHORS.climax - 1]} / 작별 page ${STORYBOOK_PAGE_COUNT} = coda tension ${TEN[STORYBOOK_PAGE_COUNT - 1]})

### 🎭 Masterpiece Picturebook Elements (CRITICAL)

명작 동화책 (《구름빵》, 《Where the Wild Things Are》, Pixar 영화)처럼 만들기 위해 outline20 beat 작성 시 다음을 반드시 반영해:

**1. 명작 시작 패턴 (Page 1 beat에 자연스럽게 녹여):**
${themeInfo.openingPatterns.map(p => `   - "${p}"`).join('\n')}
※ 위 패턴의 {name}{이가}, {name}{은는} 등 토큰은 한국어 받침 규칙에 따라 후처리됨.
※ outline20 beat에 작성할 때는 토큰 그대로 두지 말고, ${character.name}의 받침에 맞춰 자연스러운 문장으로 작성.

**2. 명작 마무리 패턴 (Page ${STORYBOOK_PAGE_COUNT} beat):**
${themeInfo.closingPatterns.map(p => `   - "${p}"`).join('\n')}

**3. 음악적 리듬 (의성어/의태어):**
${level === 'sprout' ? '⭐ Sprout(4-6세) — 의성어/의태어 적극 활용 (《구름빵》 스타일):' : 'Strong(6-8세) — 의성어/의태어 적당히, 비유와 조화:'}
- 움직임: ${themeInfo.soundWords.movement.join(', ')}
- 자연: ${themeInfo.soundWords.nature.join(', ')}
- 감정: ${themeInfo.soundWords.emotion.join(', ')}
- 사물: ${themeInfo.soundWords.objects.join(', ')}

**4. 오감 묘사 (5-sense) — 단순 시각 X:**
- 시각: ${themeInfo.senseKeywords.sight.join(', ')}
- 청각: ${themeInfo.senseKeywords.sound.join(', ')}
- 후각: ${themeInfo.senseKeywords.smell.join(', ')}
- 촉각: ${themeInfo.senseKeywords.touch.join(', ')}
- 미각: ${themeInfo.senseKeywords.taste.join(', ')}

**5. Climax Twist (Phase D, Act 4, pp.${bandLabel(DIST.D)}) — 의외성/반전 필수:**
${themeInfo.twistPatterns.map(p => `   - "${p}"`).join('\n')}
※ {discovery}, {realization}, {unexpected_thing}은 outline beat에서 ${character.name}의 상황에 맞는 구체적 내용으로 채워.

**6. 페이지 끝 Hook (짝수 페이지 권장):**
${themeInfo.hookPatterns.map(p => `   - "${p}"`).join('\n')}
※ beat 끝에 hook 표현이 있으면 outline20 항목의 nextPageHook: true로 표시.

**7. 교훈 = 행동으로 (CRITICAL — show, don't tell):**
${themeInfo.lessonByAction}
- ❌ 절대 금지: "용기가 중요하다는 것을 배웠어요" (직접 서술/설교)
- ✅ 권장: "${character.name}이 떨리는 손으로 한 발 내디뎠어요" (행동으로 보여주기)

### 📦 STORY ANALYSIS 활용 가이드 (Sprint 2.1 — 사용자 답변 분석 결과)

본 함수 호출 전에 별도 분석기(storyAnalyzer.ts)가 사용자 Q&A를 구조화 데이터로 추출합니다.
outline20 beat 작성 시 다음 원칙을 따라주세요:

- **mustInclude (5개 핵심 디테일)**: Act 1-5 페이지에 골고루 분배
  - 1번째 디테일 → Phase A (pp.${bandLabel(DIST.A)}, setup)
  - 2번째 디테일 → Phase B (pp.${bandLabel(DIST.B)}, rising)
  - 3번째 디테일 → Phase C (pp.${bandLabel(DIST.C)}, complication)
  - 4번째 디테일 → Phase D (pp.${bandLabel(DIST.D)}, climax) ⭐
  - 5번째 디테일 → Phase E+F (pp.${bandLabel(ACT5_PAGES)}, resolution + coda)
- **visualMetaphors**: "CATEGORY:description" 형식. 페이지별 visualMood 결정에 활용
  - LIGHT / WARMTH / COLOR / SHAPE / TEXTURE / MOVEMENT
- **primaryArousal**: 전체 감정 강도 (high/low) → tension curve 진폭 조정
- **primaryEnergyDirection**: 감정 방향 (outward/inward) → 액션 vs 내면 비중 결정
- **dream**: 주인공의 욕망 → Act 1 setup에서 명시적으로 깔아두기
- **conflictSeed**: 갈등의 씨앗 → Act 3-4 climax에서 표현

⚠ beat에 mustInclude 디테일을 명시적으로 녹여주세요 — 디테일이 빠진 beat는 아이의 답이 책에서 사라진 것입니다.

### 3. Title Suggestions (3 titles in ${langInfo.name})
${titleGuide}
- Must reflect "${themeInfo.ko}" theme
- Must feel magical and warm

${FOUR_AXIS_RULES}

⚠ 위 4축 금칙은 **제목·beat·conflictSeed 전부에 적용된다.** 아이 답변에 위험행동이 들어와도
설계도로 옮기지 말고, 같은 감정을 내는 안전한 장면으로 바꿔 적는다 (예: "지붕에서 뛰어내림" →
"낮은 돌담 위에서 폴짝 뛰어내림", "이상한 열매를 먹음" → "이상한 열매를 손에 쥐고 들여다봄").

### 4. Consistency Checks
- hasGoal: Is there a clear protagonist goal?
- hasConflictSeed: Is there a defined challenge?
- hasMagicalRule: If magic theme, is rule defined?
- hasAbilityArc: If ability exists, is it in climax?
- allPhaseCovered: All 6 phases have content?

### 🇰🇷 Korean Grammar Rules (한국어 받침)

${KOREAN_JOSA_GUIDE}

## OUTPUT FORMAT
Use the create_enhanced_summary function to return structured JSON.

## CRITICAL RULES
- mustInclude items MUST be specific child responses, not generic ideas
- conflictSeed must match age level (${level})
- If ability exists, pp.${DIST.D[DIST.D.length - 1]} MUST show ability solving the problem
- All content must be child-safe (no scary/violent)${storyGenV2 ? `

## STORY_GEN_V2 — 아이입력=씨앗, 너=이야기 작가 (반드시)
아이 답은 이야기의 **씨앗(재료)**이다. 너는 이 씨앗으로 **구체적인 이야기를 지어내는 작가**다 — 답을 순서대로 나열/배열하지 마라.
- **먼저 factPack.storySpine을 구체 사건으로 발명하라(outline20보다 먼저)**:
  - goal: 주인공이 **능동적으로 원하고 쫓는** 것 (받는 게 아니라 추구). 예: "엄마를 다시 웃게 하고 싶다".
  - conflict: **구체적 사건**이어야 한다 — 누가/무엇 때문에/왜 문제가 됐는지. 추상어("거리감"·"오해") 금지. 예: "포도 노래를 들으러 나갔다 늦게 와서 엄마가 걱정했고, 별이는 이유를 말하지 못했다".
  - climax: 주인공이 **직접·능동적으로** 해결하는 구체 장면. 씨앗 중 하나가 **해결의 열쇠(복선 회수)**가 되게 하라 (예: 노래하는 포도가 마지막에 가족을 잇는 열쇠).
  - attempts: 주인공이 시도→실패→다시 시도 (수동적으로 받기만 X).
- **테마별 드라마 엔진(${theme})**: family=구체적 오해·거리감이 사건으로 생기고 재연결 / friendship=갈등→화해 / adventure=미지→시련→용기 / growth=실패→재도전 / magic=규칙·대가 / nature=발견→돌봄. 이 테마에 맞는 **구체 갈등**을 발명하라.
- **childElements**에 아이 요소 전부(장소/사물/인물/행동) — 씨앗 registry.
- **outline20**: 위 구체 스파인을 ${STORYBOOK_PAGE_COUNT}페이지로 펼쳐라. 각 페이지 pageRole·causalLink("앞 페이지의 결과로")·thematicElement. **generic 접착제("모험을 떠났어요"·"어려움을 만났어요"·"소중함을 깨달았어요") 금지 — 구체 사건·행동으로.**
- 아크 앵커: 클라이맥스=p${ANCHORS.climax}, 가장 어두운 순간=p${ANCHORS.darkest}, 인사이팅=p${ANCHORS.inciting - 1}-${ANCHORS.inciting}${ANCHORS.circleBack ? `, circle-back 결말=p${ANCHORS.circleBack}` : ''}. 사건은 우연이 아니라 **인과(because-of-that)**로.` : ''}`;
}

// ====================================================================
// 📋 FUNCTION TOOL DEFINITION
// ====================================================================

export function getSummaryToolDefinition(language: BookLanguage, v2 = false) {
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;

  const def = {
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
                    role: { type: "string", enum: ["helper", "friend", "family", "magical", "obstacle", "mentor", "animal", "magic", "other"] },
                    trait: { type: "string" },
                    relationship: {
                      type: "string",
                      description: "주인공과의 관계 (예: '주인공의 단짝', '동네 할머니'). 외형 lock 시 식별용."
                    },
                    appearance: {
                      type: "object",
                      description: "이 사이드 캐릭터 외형 — 매 페이지 이미지에서 동일하게 유지됨. 답변에 명시 없으면 합리적으로 자동 추론.",
                      properties: {
                        hair: { type: "string", description: "머리 (색상, 길이, 스타일)" },
                        eyes: { type: "string", description: "눈 (색상, 표정)" },
                        face: { type: "string", description: "얼굴 형태/특징" },
                        build: { type: "string", description: "체형/키 인상" },
                        outfit: { type: "string", description: "옷차림 (정확한 색상)" },
                        accessories: { type: "string", description: "액세서리/소품" },
                        signature: { type: "string", description: "한 번에 알아볼 수 있는 1-2 문장 특징" },
                        fullDescription: { type: "string", description: "위 요소들을 한 문장으로 합친 설명" }
                      }
                    }
                  },
                  required: ["name", "role", "trait"]
                },
                maxItems: 5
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
                page: { type: "number", minimum: 1, maximum: STORYBOOK_PAGE_COUNT },
                phase: { type: "string", enum: ["A", "B", "C", "D", "E", "F"] },
                beat: { type: "string", description: "장면 설계: '[핵심 장면 동작] — [감각/분위기 힌트, 감정색]' 형식. 예: '포포 손에서 꽃이 폴짝 피어남 — 손끝 따뜻함, 놀라움, 설렘'" },
                emotion: { type: "string", enum: ["peaceful", "curious", "excited", "determined", "surprised", "joyful", "worried", "brave", "triumphant", "proud", "content"] },
                abilityMoment: { type: "string", description: "If ability is used: hint/discovery/practice-success/practice-fail/mastery" },
                storyAct: {
                  type: "number",
                  enum: [1, 2, 3, 4, 5],
                  description: `Pixar Story Spine 5-act position (act 1: pp.${bandLabel(DIST.A)}, act 2: pp.${bandLabel(DIST.B)}, act 3: pp.${bandLabel(DIST.C)}, act 4: pp.${bandLabel(DIST.D)}, act 5: pp.${bandLabel(ACT5_PAGES)})`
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
            minItems: STORYBOOK_PAGE_COUNT,
            maxItems: STORYBOOK_PAGE_COUNT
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

  // STORY_GEN_V2: 아이입력=뼈대 필드를 스키마에 주입(additionalProperties:false라 명시 필수).
  // v2=false면 위 리터럴 그대로 반환 → OFF byte-동일.
  if (v2) {
    const fp = def.function.parameters.properties.factPack.properties as Record<string, unknown>;
    fp.storySpine = {
      type: "object",
      description: "아이 답(씨앗)으로 발명한 구체 이야기 뼈대. outline20보다 먼저 채워라. 추상어 금지, 구체 사건으로.",
      properties: {
        goal: { type: "string", description: "주인공이 능동적으로 원하고 쫓는 것 (받는 게 아니라 추구)" },
        setup: { type: "string" },
        incitingIncident: { type: "string" },
        conflict: { type: "string", description: "구체적 사건 — 누가/무엇 때문에/왜 문제가 됐나. 추상어('거리감'·'오해') 금지" },
        attempts: { type: "array", items: { type: "string" }, description: "시도→실패→재시도 (Rule of Three 튼튼3/새싹2)" },
        climax: { type: "string", description: "주인공이 직접·능동적으로 해결하는 구체 장면. 씨앗 하나가 해결 열쇠(복선 회수)" },
        payoff: { type: "string", description: "goal 회수" },
        coda: { type: "string" },
      },
      required: ["goal", "conflict", "climax", "payoff"],
    };
    fp.protagonistPersonality = { type: "string", description: "주인공 성격 — 페이지마다 행동으로 드러냄" };
    fp.childElements = { type: "array", items: { type: "string" }, description: "아이가 만든 전체 요소(장소/사물/인물/행동) — 활용률용" };

    const oi = def.function.parameters.properties.outline20.items.properties as Record<string, unknown>;
    oi.pageRole = {
      type: "string",
      enum: ["exposition", "inciting", "rising", "attempt", "setback", "darkest", "climax", "falling", "resolution", "coda"],
      description: "이 페이지의 dramatic 역할",
    };
    oi.causalLink = { type: "string", description: "앞 페이지의 결과로 이 페이지가 벌어짐 (because-of-that)" };
    oi.foreshadowing = {
      type: "object",
      description: "복선: 이 페이지에서 심고, payoffPage에서 회수 (튼튼)",
      properties: { hint: { type: "string" }, payoffPage: { type: "number" } },
      required: ["hint", "payoffPage"], // S6: 있으면 둘 다 — 반쪽 {hint:'',payoffPage:0} 방지
    };
    oi.thematicElement = { type: "string", description: "이 페이지의 테마 발현 (배경 아니라 사건으로)" };

    // S6 레이어1: 구조 필드 required 승격 (v2 전용 — if(v2) 안이라 OFF byte-동일 유지).
    // storySpine이 factPack.required에 없어 모델이 spine을 통째 생략 가능했음(A 복선 0의 뿌리 중 하나).
    (def.function.parameters.properties.factPack.required as string[]).push("storySpine");
    (def.function.parameters.properties.outline20.items.required as string[]).push("causalLink");
  }

  return def;
}
