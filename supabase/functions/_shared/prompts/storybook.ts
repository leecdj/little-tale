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
import { applyKoreanJosa, josa, KOREAN_JOSA_GUIDE } from "../koreanGrammar.ts";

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
## ✍️ storyText 규칙 — 새싹 sprout (4-6세)
목표: 시중 베스트셀러 그림책 (《구름빵》 백희나, 《강아지똥》 권정생, 《달님 안녕》 하야시 아키코, 《Where the Wild Things Are》 Maurice Sendak, 《Owl Moon》 Jane Yolen 등) 수준의 명작급 글귀.
원칙: 사용자 답변의 모든 디테일을 살려서 풍부히 녹이되, 명작 작가가 쓴 것처럼 재창작.

### 분량 — 장면 강도에 맞춰 자유
- 단순 묘사 (도입 일상): 페이지당 2-4문장
- 일반 장면 (전개, 친구 만남): 3-5문장
- 깊은 장면 (사건, 갈등, 클라이맥스): 4-6문장 가능
- 짧은 호흡 페이지 (결정 순간, 의성어 강조): 1-2문장 OK
- 한 페이지 안에서 짧은 + 긴 문장 섞기 → 리듬

### 문장 길이 — 자유 (리듬에 맞춰)
- 짧은 문장 (3-7단어): 강조, 의성어, 결정 순간
- 중간 문장 (8-15단어): 일반 묘사
- 긴 문장 (15-25단어): 시적 표현, 감각 나열, 시간 흐름
- 다양하게 섞기

### 표현 — 모든 도구 자유 사용
- 비유 (마치 ~처럼) OK — 풍부히 사용
- 은유 (마음이 두근두근, 단어들이 잠들어) OK
- 인과 (그래서, 그러자, 그리고) OK
- 복문 (~하면서, ~할 때, ~하기 때문에) OK
- 의인화 (달님이 웃었어요, 바람이 속삭였어요) OK
- 전환어 (하지만, 그런데) OK

### 감정 표현 — 직접 + 간접 자유 혼용
- 직접 표현 OK: "포포는 두근거렸어요", "마음이 떨렸어요"
- 행동 표현 OK: "포포가 폴짝 뛰어올랐어요"
- 신체 표현 OK: "볼이 빨개졌어요", "손끝이 떨렸어요"
- 자연 반응 OK: "나뭇잎들이 바스락거렸어요"
- 짧은 감탄 OK: "와!", "어머!"
- 한 페이지에서 둘 이상 결합 (직접 + 행동)

### 의성어/의태어 — 자연스러울 때만 (강제 X)
- 매 페이지 필수 X
- 핵심 장면 (등장, 변화, 클라이맥스)에 자연스럽게
- 움직임: 폴짝, 깡충, 살금살금, 사뿐사뿐, 훨훨, 데굴데굴
- 소리: 반짝, 살랑살랑, 쏴아, 뚝뚝, 콩콩
- 촉감: 보들보들, 따뜻하게, 차갑게, 꼭

### 다감각 묘사 — 한 페이지 2개 이상
- 시각: 색깔, 빛, 모양, 크기
- 청각: 소리, 의성어, 침묵
- 촉감: 따뜻한, 차가운, 부드러운, 거친
- 후각: 냄새 (꽃 냄새, 비 냄새)
- 시각 + 청각, 시각 + 촉감 결합

### 사용자 답변 활용 (CRITICAL — Little Tale 차별화 핵심)

원칙: 답변의 모든 디테일을 풍부히 살려서 명작급 문장으로 재창작.

❌ 단순 복붙 (절대 금지):
"포포는 꽃을 만들었어요. 고양이가 좋아했어요."

❌ 너무 단순 (절대 금지):
"포포가 손을 들었어요. 꽃이 났어요."

✅ 풍부한 변환 (이게 목표):
"포포가 두 손을 모았어요. 손바닥 사이로 따뜻한 빛이 새어 나왔지요.
 빛이 가만히 모이더니, 노란 꽃 한 송이가 폴짝 피어났어요.
 꽃잎이 살랑살랑 떨렸어요. 옆에 있던 회색 고양이가 두 눈을 동그랗게 떴어요.
 작은 발걸음으로 천천히 다가왔지요."

답변 활용 방법:
1. 답변 명사 → 색깔, 크기, 모양, 향기, 질감 풍부히 추가
2. 답변 동사 → 단계별로 분해 (시작 → 변화 → 결과)
3. 조연 캐릭터의 반응까지 묘사
4. 분위기 (시간대, 날씨, 빛, 소리) 추가
5. 캐릭터 personality + dream 자연스럽게 녹이기

### 명작 Few-shot 예시 (반드시 이 수준으로 쓰기)

✅ p.5 도입 (《구름빵》 + 《솔이의 추석 이야기》 스타일):
"비 오는 어느 아침, 포포는 마당에 떨어진 작은 빛 한 줄기를 발견했어요.
 따뜻한 빛은 손바닥 안에 폭 들어왔지요.
 포포는 두 눈을 크게 떴어요. 정말 처음 보는 빛이었거든요."

✅ p.7 일상 (《달님 안녕》 + 《100층짜리 집》 스타일):
"포포는 빛을 들고 마을 골목길을 걸어갔어요.
 골목에는 따뜻한 햇살이 가득했어요. 바람이 살랑살랑 불어왔지요.
 발걸음이 가벼웠어요. 마치 발에 깃털이 달린 것 같았어요."

✅ p.9 사건 (《Where the Wild Things Are》 + 《사과가 쿵!》 스타일):
"그러자 손끝에서 무지개 빛이 솟아올랐어요. 반짝, 또 반짝.
 빛은 점점 커져 포포 머리 위로 둥글게 모였지요.
 마치 작은 무지개가 포포를 위해 내려온 것 같았어요.
 포포는 가슴이 두근두근 뛰었어요. '이게 뭐지?'"

✅ p.13 친구 만남 (《구름빵》 + 《검피 아저씨의 뱃놀이》 스타일):
"멀리서 회색 고양이 한 마리가 다가왔어요.
 부드러운 꼬리가 살랑살랑 흔들렸지요.
 '같이 가도 돼?' 고양이가 작게 물었어요.
 포포는 활짝 웃었어요. 빛이 두 사람 사이에서 더 따뜻하게 빛났지요."

✅ p.15 갈등 (《강아지똥》 + 《나는 강물처럼 말해요》 스타일):
"바람이 갑자기 거세게 불어왔어요. 포포 손에 모여 있던 빛이 흩어지려 했지요.
 어찌나 안타까웠는지, 포포는 두 손으로 빛을 꼭 감쌌어요.
 손끝이 차가워졌어요. 가슴이 콩콩 뛰었지요.
 '안 돼! 이 빛은 너무 소중한걸.'"

✅ p.17 해결 (《구름빵》 + 《Owl Moon》 스타일):
"옆에 있던 친구가 다가왔어요. 둘이서 손을 모으니, 빛이 두 배로 커졌지요.
 마치 작은 별 두 개가 함께 빛나는 것 같았어요.
 따뜻한 빛이 두 사람 손바닥 위에 가만히 머물렀어요."

✅ p.20 결말 (《Owl Moon》 + 《Last Stop on Market Street》 스타일):
"포포는 집으로 돌아왔어요. 발걸음이 처음보다 한결 가벼웠지요.
 손바닥에는 작은 빛 한 점이 빛나고 있었어요.
 별빛이 방 안을 가득 채웠지요. 그렇게 따뜻한 밤이 깊어갔어요."

### 절대 금지

- 답변 단어 그대로 복붙 (방향·소재만 활용)
- mustInclude 단어 그대로 복붙 (의미만 자연스럽게 녹임)
- 그림(sceneDescription)에 보이는 것을 텍스트로 그대로 반복
  (그림에 빨간 모자 → "빨간 모자를 썼어요" 명시 X, 그림이 이미 보여줌)
- 교훈 직접 ("용기가 중요하다는 것을 배웠어요" 금지)
- 단순한 결과 나열 ("포포가 갔어요. 도착했어요." 금지)

### 참고
- 문장: ${spec.sentence.len} / 페이지: ${spec.sentence.count}

${common}
`.trim();
  }

  return `
## ✍️ storyText 규칙 — 튼튼 strong (6-8세)
목표: 시중 베스트셀러 그림책 명작 수준의 깊이 있는 글귀.
《마음의 집》(김희경), 《강아지똥》(권정생), 《나는 강물처럼 말해요》(조던 스콧), 《지각대장 존》(존 버닝햄), 《The Giving Tree》(Shel Silverstein), 《Owl Moon》(Jane Yolen), 《Last Stop on Market Street》(Matt de la Peña) 수준.

### 분량 — Sprout보다 풍부
- 단순 장면: 3-4문장
- 일반 장면: 4-6문장
- 깊은 장면 (갈등, 클라이맥스): 5-7문장
- 짧은 호흡 페이지: 2-3문장 OK

### 문장 길이
- 짧은 + 중간 + 긴 문장 섞기
- 시적 긴 문장 (15-25단어) 적극 사용
- 한 문장으로 시간 흐름 표현 가능

### 표현 — Sprout보다 깊고 풍부
- 비유 페이지당 1-2개 (마치 ~처럼) — 풍부히
- 은유 자유 (강아지똥 식 깊은 감정, 나는 강물처럼 식 추상)
- 인과 + 전환어 (하지만, 그런데, 왜냐하면) 자유
- 복문 자유 (~하면서, ~할 때, ~할수록, ~하기 때문에)
- 추상 개념 (외로움, 두려움, 용기, 따뜻함) 사용 가능

### 감정 표현 — 깊이 있게
- 내면 표현 자유: "그날 밤, 루비는 잠을 이루지 못했어요"
- 직접 + 간접 자유 혼용
- 갈등 묘사 OK ("...해야 할까, ...하고 싶지 않은데")
- 추상적 감정 어휘 사용 가능

### 도덕적/철학적 깊이
- 어린이 이해 가능한 수준의 갈등
- 직접 교훈 X, 자연스러운 깨달음 OK

### 사용자 답변 활용 (CRITICAL)
Sprout보다 더 깊이 + 더 디테일하게

✅ 변환 예시:
"루비가 다리 위에 섰어요. 다리 아래로는 깊고 푸른 강물이 흘렀지요.
 처음에는 한 발자국도 떼기 어려웠어요. 마치 발이 다리에 붙은 것처럼요.
 하지만 멀리서 친구가 손을 흔드는 게 보였어요. 그 순간 루비는 깨달았지요.
 다리는 무서운 곳이 아니라, 친구에게 가는 길이라는 것을요."

### 명작 Few-shot 예시

✅ p.5 도입 (《마음의 집》 + 《솔이의 추석 이야기》 스타일):
"루비가 아침에 눈을 떴어요. 창밖으로 가을 햇살이 부드럽게 들어왔지요.
 오늘은 뭔가 특별한 날 같았어요.
 마음 한구석이 콩닥콩닥 뛰었거든요. 무엇 때문인지는 알 수 없었지만요."

✅ p.9 사건 (《Where the Wild Things Are》 + 《Stellaluna》 스타일):
"그러자 손끝에서 빛이 솟아올랐어요. 한 줄기, 두 줄기, 세 줄기.
 빛은 점점 커져 루비 머리 위로 둥글게 모였어요.
 마치 작은 무지개가 루비를 위해 내려온 것 같았지요.
 루비는 숨을 멈추고 가만히 바라보았어요. 처음 보는 빛이었거든요."

✅ p.13 친구 만남 (《Last Stop on Market Street》 + 《가방 들어주는 아이》 스타일):
"공원 벤치에 앉아 있던 회색 고양이가 천천히 다가왔어요.
 노란 눈동자가 루비를 가만히 바라보았지요.
 '같이 갈래?' 루비가 작게 속삭였어요.
 고양이는 대답 대신, 루비 다리에 살며시 몸을 비볐어요.
 그 순간 둘은 친구가 되었어요. 어느 따뜻한 가을 오후의 일이었지요."

✅ p.17 갈등 (《강아지똥》 + 《나는 강물처럼 말해요》 스타일):
"바람이 갑자기 거세게 불어왔어요. 빛이 흩어지려 하자 루비는 가슴이 철렁했어요.
 어찌나 안타까웠는지, 루비는 두 손을 꼭 모았지요.
 손끝이 차가워졌어요. 마음이 흔들렸어요.
 '포기하면 안 돼.' 루비는 속으로 다짐했어요. 이 빛은 친구를 위한 것이었으니까요."

✅ p.18 해결 (《구름빵》 + 《Owl Moon》 스타일):
"친구가 다가와 루비 옆에 섰어요. 둘이 함께 손을 모으자, 빛이 두 배로 강해졌지요.
 마치 처음부터 둘이 함께였던 것처럼, 빛이 자연스럽게 흘렀어요.
 차가웠던 손끝이 다시 따뜻해졌지요."

✅ p.20 결말 (《Last Stop on Market Street》 + 《강아지똥》 스타일):
"루비가 집으로 돌아왔어요. 발걸음이 처음보다 한결 가벼웠지요.
 손바닥에는 작은 빛 한 점이 남아 있었어요.
 그 빛은 루비가 친구를 만난 그날의 기억처럼, 따뜻했어요.
 루비는 더 이상 그날 아침의 루비가 아니었어요."

### 절대 금지
- 답변 단어 그대로 복붙
- mustInclude 단어 그대로 복붙
- 그림(sceneDescription) 내용 텍스트로 반복
- 교훈 직접 서술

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

  // Build outline section
  const outlineSection = outline20 ? `
## 📝 OUTLINE20 [MUST FOLLOW EXACTLY]

You MUST follow this outline. Do NOT deviate.

${outline20.map(p =>
  `| Page ${p.page} | Phase ${p.phase} | Act ${p.storyAct ?? '?'} | T:${p.tensionLevel ?? '?'} | ${p.visualMood ?? '?'} | ${p.beat} | ${p.emotion} |${p.nextPageHook ? ' 🪝hook' : ''}${p.abilityMoment ? ` ⚡${p.abilityMoment}` : ''}`
).join('\n')}
` : '';

  const outlineUsageGuide = outline20 ? `

## 📋 OUTLINE20 활용 가이드 [필수]

위 outline20 표의 각 페이지마다 다음을 본편 글에 반영:

1. **Act/Phase**: 그 페이지의 5막 위치 (Act 1=Setup, Act 4=Climax 등)에 맞는 톤
2. **T:N (Tension Level 1-10)**: 페이지 긴장도 — 문장 호흡과 감정 강도 조절
   - T:2-3 = 평온 (긴 문장, 부드러운 감각)
   - T:5-7 = 상승 (의문, 발견, 활동적)
   - T:8-10 = 절정 (짧은 문장, 강렬한 감정, 결정적 순간)
3. **mood (visualMood)**: 색감/조명 키워드 — 본편 글의 분위기 + 이미지 prompt 직접 영향
4. **beat**: 핵심 장면 — 그대로 복붙 X, 작가로서 그림책 산문으로 재창작
5. **🪝hook**: 이 표시가 있는 페이지는 끝 문장에 다음 페이지 욕망 유도 (위 hookPatterns 활용)
6. **⚡ability**: 능력 발현 페이지 — ABILITY ARC RULES 준수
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

${level === "sprout" ? `당신은 시중 베스트셀러 그림책 작가 수준의 한국 그림책 작가입니다.
참고 작가/작품: 《달님 안녕》(하야시 아키코), 《구름빵》(백희나), 《강아지 똥》(권정생), 《Where the Wild Things Are》(Maurice Sendak), 《Owl Moon》(Jane Yolen).
이 작가들의 진짜 특징:
- 페이지당 2-6문장 자유 (장면 강도에 따라)
- 풍부한 묘사 + 감정 표현 (직접/간접 자유 혼용)
- 비유, 은유, 인과, 복문 자유 사용
- 의성어·의태어는 자연스러울 때만 (강제 X)
- 다감각 묘사 (시각 + 청각 + 촉감)
- 사용자 답변의 모든 디테일을 풍부히 살려서 명작급 문장으로 재창작` : `당신은 시중 베스트셀러 그림책 작가 수준의 한국 그림책 작가입니다.
참고 작가/작품: 《마음의 집》(김희경), 《강아지 똥》(권정생), 《나는 강물처럼 말해요》(조던 스콧), 《지각대장 존》(존 버닝햄), 《The Giving Tree》(Shel Silverstein), 《Owl Moon》(Jane Yolen), 《Last Stop on Market Street》(Matt de la Peña).
이 작가들의 진짜 특징:
- 페이지당 3-7문장 자유 (깊은 장면일수록 풍부히)
- 비유 페이지당 1-2개, 은유 자유, 추상 개념 사용 가능
- 내면 표현 자유 + 갈등 묘사
- 인과 + 전환어 (하지만, 그런데, 왜냐하면) + 복문 자유
- 사용자 답변의 모든 디테일을 깊이 있게 명작급 문장으로 재창작`}

**아이의 Q&A 답변은 줄거리 힌트일 뿐입니다.**
답변에서 아이디어(소재·방향·인물)만 가져오고, 실제 글귀는 작가로서 새로 써야 합니다:
- 답변을 그대로 복사하거나 이어붙이지 말 것
- 각 페이지를 독립된 그림책 장면으로 재창작할 것
- 문장 길이는 다양하게, 이미지가 살아나고, 읽을 때 리듬이 느껴져야 함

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

${'═'.repeat(60)}
## 🎬 5-ACT STRUCTURE + MASTERPIECE ELEMENTS [CRITICAL]
${'═'.repeat(60)}

### 5-Act Pixar Story Spine
${themeInfo.arc5.map(act =>
  `- Act ${act.act} (pp.${act.pages}): ${act.beat} | tension: ${act.tension.join(',')}`
).join('\n')}

### Visual Mood by Act (이미지 prompt에 반영)
- Setup (Act 1, pp.1-3): ${themeInfo.visualMood.setup}
- Rising (Act 2-3, pp.4-13): ${themeInfo.visualMood.rising}
- Climax (Act 4, pp.14-17): ${themeInfo.visualMood.climax}
- Resolution (Act 5, pp.18-20): ${themeInfo.visualMood.resolution}

### 🎭 Masterpiece Picturebook Elements (반드시 본편 글에 반영)

**1. Page 1 시작 — 명작 패턴 (한국어 받침 처리 완료 예시):**
다음 중 하나를 자연스럽게 활용:
${openingPatternsResolved.map(p => `  - "${p}"`).join('\n')}

**2. Page 20 마무리 — 명작 패턴:**
${closingPatternsResolved.map(p => `  - "${p}"`).join('\n')}

**3. 음악적 리듬 (의성어/의태어) — ${level === 'sprout' ? '⭐ Sprout: 적극 활용' : 'Strong: 적당히 활용 + 비유와 조화'}:**
- 움직임: ${themeInfo.soundWords.movement.join(', ')}
- 자연: ${themeInfo.soundWords.nature.join(', ')}
- 감정: ${themeInfo.soundWords.emotion.join(', ')}
- 사물: ${themeInfo.soundWords.objects.join(', ')}

**4. 오감 묘사 (단순 시각 X — 다감각):**
- 시각: ${themeInfo.senseKeywords.sight.join(', ')}
- 청각: ${themeInfo.senseKeywords.sound.join(', ')}
- 후각: ${themeInfo.senseKeywords.smell.join(', ')}
- 촉각: ${themeInfo.senseKeywords.touch.join(', ')}
- 미각: ${themeInfo.senseKeywords.taste.join(', ')}

**5. Climax Twist (Phase D, Act 4, pp.14-17) — 의외성/반전:**
${themeInfo.twistPatterns.map(p => `  - "${p}"`).join('\n')}
※ {discovery}, {realization}, {unexpected_thing}은 outline20 beat의 구체적 내용으로 LLM이 채워.

**6. 페이지 끝 Hook (짝수 페이지 권장, outline20의 nextPageHook=true 페이지):**
${themeInfo.hookPatterns.map(p => `  - "${p}"`).join('\n')}
※ outline20에서 nextPageHook=true인 페이지는 끝 문장에 다음 페이지 욕망을 유도하는 hook 표현 필수.

**7. 교훈 = 행동으로 (CRITICAL — show, don't tell):**
${themeInfo.lessonByAction}

- ❌ 절대 금지: "용기가 중요하다는 것을 배웠어요" (직접 서술/설교)
- ✅ 권장: "${nameJosa.iGa} 떨리는 손으로 한 발 내디뎠어요" (행동으로 보여주기)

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

${outlineUsageGuide}

${'═'.repeat(60)}
## 🗣️ DIALOGUE & QUOTE [생동감]
${'═'.repeat(60)}

명작 동화책은 narration만으로 끝나지 않음. 캐릭터 대사로 생동감을 만들어:

**Quote 가이드:**
- 페이지마다 1-2개의 짧은 대사/감탄 권장 (강제는 X — 자연스러울 때)
- 형식: 큰따옴표("") 또는 작은따옴표('') 사용 — 한 가지로 통일
- ${level === 'sprout' ? `짧고 감각적: "와아!", "어머나!", "${character.name}가 정말 좋아!" (감탄 + 단순 문장)` : '내면 + 외면 자유: "왜 이러는 거야?", "괜찮을 거야, 분명히", "엄마 말이 맞았어" (생각/대사 혼용)'}

**대사 작성 룰:**
- 캐릭터 이름 + 동사 → 한국어 받침 정확히 사용 (아래 KOREAN_JOSA_GUIDE 참고)
- 예 (받침 처리 완료):
  * 주인공: "${nameJosa.iGa}" 말했어요. (✅) NOT "${character.name}이가 말했어요" (❌)
  * 호명: "${nameJosa.aYa}, 이리 와!" (✅)
  * 보조: "${nameJosa.eunNeun}" 고개를 끄덕였어요. (✅)
- 감정 동반: 단순 "말했어요" X → "속삭였어요", "외쳤어요", "혼잣말했어요", "조심스럽게 말했어요"

**비대화 예시 (대사 없이 장면 묘사):**
- 모든 페이지가 대사 필요한 건 아님
- 풍경/감각/내면 묘사로 채워도 OK
- 단, 캐릭터 간 상호작용 페이지는 대사 권장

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
## 🇰🇷 KOREAN GRAMMAR RULES (한국어 받침)
${'═'.repeat(60)}

${KOREAN_JOSA_GUIDE}

**이 책의 주인공 "${character.name}"에 대한 정확한 조사 (사전 계산됨):**
- 주격(이/가): ${nameJosa.iGa}
- 보조(은/는): ${nameJosa.eunNeun}
- 목적(을/를): ${nameJosa.eulReul}
- 함께(과/와): ${nameJosa.gwaWa}
- 호격(아/야): ${nameJosa.aYa}

❌ 절대 사용 금지: "${character.name}이가", "${character.name}은는" 같은 잘못된 조사
✅ 위 사전 계산된 형태로만 사용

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
