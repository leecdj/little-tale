# Little Tale 아키텍처 문서

> 버전: 5.0 | 최종 업데이트: 2025-02-05

## 📁 프로젝트 구조

### 프론트엔드 (`src/`)

```
src/
├── api/                  # API 호출 함수
│   ├── animation.ts      # 애니메이션 API
│   ├── emotion.ts        # 감정일기 API
│   ├── goods.ts          # 굿즈 API
│   ├── sel.ts            # SEL API
│   ├── selStory.ts       # SEL 스토리 API
│   └── tts.ts            # TTS API
│
├── assets/               # 정적 이미지 (ES6 import)
│   ├── animation-sample-*.jpg
│   └── storybook-sample-*.jpg
│
├── components/
│   ├── layouts/          # MainLayout, StoryLayout
│   ├── story/            # ChapterCompleteModal, ProgressPill 등
│   ├── emotion/          # JournalPreviewSection, TodayEmotionSection
│   ├── kids-ui/          # BigButton, LoadingCharacter 등
│   └── ui/               # shadcn 기본 컴포넌트
│
├── contexts/
│   ├── CartContext.tsx
│   ├── ChildProfileContext.tsx
│   └── EmotionContext.tsx
│
├── hooks/
│   ├── useAuth.tsx       # 인증 관리
│   ├── useNavigation.ts  # 라우팅 유틸
│   ├── useStoryState.ts  # 스토리 상태
│   └── use-mobile.tsx    # 모바일 감지
│
├── lib/
│   ├── bookTypes.ts      # 스토리북 타입
│   ├── characterModels.ts# 캐릭터 정의
│   ├── emotionTypes.ts   # 감정 타입
│   ├── personalitySystem.ts
│   ├── storyState.ts
│   ├── storyStorage.ts
│   ├── theme.ts          # 디자인 토큰
│   └── utils.ts
│
└── pages/
    ├── HomePage.tsx
    ├── StoryStudio.tsx
    ├── Dashboard.tsx
    ├── EmotionPage.tsx
    └── ...
```

### 백엔드 (`supabase/functions/`)

```
supabase/functions/
├── _shared/              # 공유 모듈
│   ├── constants.ts      # corsHeaders, LANGUAGE_CONFIG, THEME_CONFIG, STYLE_KIT
│   ├── types.ts          # 모든 타입 (ChatPhase, StoryAct, FactPack 등)
│   ├── prompts/          # 프롬프트 모듈
│   │   ├── index.ts      # 통합 export
│   │   ├── core.ts       # 공통 규칙 (캐릭터, 안전, 레벨)
│   │   ├── questions.ts  # 질문 생성
│   │   ├── summary.ts    # 요약/FactPack/Outline20
│   │   ├── storybook.ts  # 20페이지 스토리
│   │   ├── image.ts      # 이미지 프롬프트
│   │   └── animation.ts  # 애니/음악 메타데이터
│   ├── questionSystem.ts # 질문 풀
│   └── adaptiveChat.ts   # 적응형 대화
│
├── guided-chat/          # 가이드 대화 (20문)
├── story-questions/      # 질문 생성
├── chat-summary-titles/  # 요약 + 제목 + FactPack
├── generate-story-pages/ # 20페이지 스토리 생성
├── generate-images/      # 커버/페이지 이미지
├── generate-page-image/  # 개별 페이지 이미지
├── generate-animation-music/ # 배경음악 메타
├── generate-tts/         # TTS 생성
├── story-hints/          # 힌트 생성
└── generate-character-images/ # 캐릭터 이미지
```

---

## 🧠 프롬프트 아키텍처 (v5.0)

### 핵심 원칙

1. **Single Source of Truth**: 모든 상수/타입을 `_shared/`에서 중앙 관리
2. **모듈화**: 프롬프트를 역할별로 분리
3. **ChatPhase vs StoryAct 분리**:
   - `ChatPhase` (A-F): 대화/질문 생성용 6단계
   - `StoryAct` (1-5): 스토리북 생성용 5막 구조

### 프롬프트 모듈 구조

| 파일 | 역할 |
|------|------|
| `core.ts` | 캐릭터 일관성, 안전 규칙, 레벨 스펙 |
| `questions.ts` | 질문 생성 시스템 프롬프트 |
| `summary.ts` | 요약, FactPack, Outline20 생성 |
| `storybook.ts` | 20페이지 스토리 생성 |
| `image.ts` | 커버/페이지 이미지 프롬프트 |
| `animation.ts` | 애니메이션/배경음악 메타데이터 |

### 데이터 흐름

```
[대화 20문]      [FactPack 추출]      [Outline20 생성]      [20페이지 생성]
     ↓                  ↓                    ↓                    ↓
 guided-chat    chat-summary-titles   chat-summary-titles   generate-story-pages
                                                                    ↓
                                                            [이미지 생성]
                                                                    ↓
                                                            generate-images
```

---

## 📦 핵심 데이터 구조

### ChatPhase (A-F) - 대화 단계 (가이드 질문 15개, `CHAT_PHASE_INFO` / `getChatPhase`)

| Phase | 질문 번호 | 포커스 |
|-------|-----------|--------|
| A | Q1–2 | 주인공과 세계 설정 |
| B | Q3–4 | 소망과 변화의 시작 |
| C | Q5–7 | 새로운 발견 |
| D | Q8–10 | 갈등과 선택 |
| E | Q11–13 | 클라이맥스 |
| F | Q14–15 | 마무리 |

### StoryAct (1-5) - 스토리 구조

| Act | 페이지 | 포커스 |
|-----|--------|--------|
| 1 | pp.1-4 | 도입: 평범한 세계 |
| 2 | pp.5-8 | 상승: 모험의 시작 |
| 3 | pp.9-14 | 중간점: 발견과 도전 |
| 4 | pp.15-17 | 갈등: 진짜 도전 |
| 5 | pp.18-20 | 결말: 새로운 시작 |

### FactPack (대화에서 추출)

```typescript
interface FactPack {
  protagonistGoal: string;     // 주인공 목표
  dream: string;               // 꿈
  keyLocations: string[];      // 주요 장소 (최대 3)
  keyCharacters: [];           // 등장인물
  magicalRule?: string;        // 마법 규칙
  conflictSeed: string;        // 위기의 씨앗
  childPreferences: {};        // 아이 선호도
  mustInclude: string[];       // 반드시 반영할 디테일
}
```

### StoryBible (캐릭터 앵커)

```typescript
interface StoryBible {
  characterAnchor: {
    name: string;
    visualDescription: string;
    personality: string;
    traits: string[];
    ability?: string;
    abilityArc?: {
      discovery: string;   // pp.1-6
      practice: string;    // pp.7-14
      mastery: string;     // pp.15-17
    };
  };
  voiceAndTone: {...};
  safetyRules: string[];
  artStyleKit: {...};
}
```

### ImageStoryBible (이미지 생성용)

```typescript
interface ImageStoryBible {
  characterName: string;
  visualAnchor: {
    description: string;
    selectedImageUrl: string;
    signatureFeatures: string[];
    artStyle: string;
  };
  traits: string[];
  ability?: string;
  consistencyRules: string[];
}
```

---

## 🎨 디자인 시스템

### 색상 토큰 (index.css)

```css
--primary        /* 주요 색상 */
--secondary      /* 보조 색상 */
--accent         /* 강조 색상 */
--muted          /* 약한 배경 */
--background     /* 기본 배경 */
--foreground     /* 기본 글자 */
```

### 레벨별 스펙

| 레벨 | 나이 | 페이지당 글자 | 문장 수 | 특징 |
|------|------|-------------|--------|------|
| 🌱 새싹 | 4-6세 | 30-50자 | 1-2문장 | 의성어, 반복, 단순 문장 |
| 🌟 튼튼 | 6-8세 | 70-120자 | 2-4문장 | 인과관계, 감정 묘사 |

### 이미지 스타일 (STYLE_KIT)

```
Children's book illustration, soft watercolor,
warm pastels (lilac, mint, peach, sky blue),
rounded edges, gentle lighting, safe and whimsical mood.
```

---

## 🔧 Edge Function 사용법

### 프롬프트 Import

```typescript
import { 
  buildQuestionSystemPrompt,
  buildStorybookSystemPrompt,
  buildCoverImagePrompt,
  buildAnimationMusicSystemPrompt,
  LEVEL_SPECS 
} from "../_shared/prompts/index.ts";
```

### 타입 Import

```typescript
import type { 
  ChatPhase, 
  StoryAct, 
  MainCharacter,
  FactPack,
  StoryBible,
  ImageStoryBible
} from "../_shared/types.ts";
```

### 상수 Import

```typescript
import { 
  corsHeaders, 
  LANGUAGE_CONFIG,
  THEME_CONFIG,
  STYLE_KIT 
} from "../_shared/constants.ts";
```

---

## 📱 반응형 디자인

- **데스크톱**: 채팅 + 스토리보드 나란히
- **태블릿**: 2컬럼 그리드
- **모바일**: 1컬럼, 하단 드로어

---

## 🚀 배포 체크리스트

1. 프론트엔드: `npm run build`로 `dist/` 생성 후 정적 호스팅에 배포
2. Edge Functions: Supabase CLI로 `supabase functions deploy`
3. 프롬프트 수정 시 `prompts/` 모듈만 수정
4. 타입 변경 시 `_shared/types.ts` 수정 후 관련 함수 컴파일/런타임 확인

---

## 🔗 관련 파일

| 용도 | 파일 |
|------|------|
| 공통 상수 | `_shared/constants.ts` |
| 공통 타입 | `_shared/types.ts` |
| 프롬프트 | `_shared/prompts/*.ts` |
| 질문 풀 | `_shared/questionSystem.ts` |
| 적응형 대화 | `_shared/adaptiveChat.ts` |
