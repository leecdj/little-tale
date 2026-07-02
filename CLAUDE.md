# Little Tale (wonder-words-ai)

AI 기반 어린이 맞춤 동화책 서비스. 4-8세 아이가 AI와 대화하며 자기만의 20페이지 동화책을 공동 창작 (디지털 플립북 + PDF). 무료 미리보기 → 결제 → 완성 흐름.

**현재 단계:** Pre-launch. Sprint 1+2 + Phase 0~3C **완료(main 머지)**. **2026-06-29~30: 대화 품질(창작질문·CROWD 감각발견·힌트·R2 산문) + 전환(미리보기 텍스트·페이월·이미지복구) + Voice 읽어주기 V1(Typecast, 전환레버) 라이브 배포·실측** (아래 Sprint 현황). 다음: 3B-2(카카오, 비즈심사 대기)·3D(Toss, 사업자 등록 후)·법정페이지. 우선=**전환율**(메모리 `conversion-priority-decision`). MVP = 디지털 only.

> 🛠️ **로컬 dev 사고 방지**: AI 작업 중 반복된 환경 실수 + 방지 룰은 [`docs/DEV-LESSONS.md`](docs/DEV-LESSONS.md) 참조 (npm install+git reset 혼용 금지 → 꼬이면 `npm ci`, 좀비 vite 8080, curl 큰 .tsx 거짓 hang 등).

---

## 🧭 작업 계약 (Operating Contract) — 매 작업 이 계약을 따른다

> 이 계약은 아래 "작업 원칙 12개"·DoD·디버깅 규율의 **압축 상위 규칙**이다. 충돌 시 이 계약이 우선.

**역할**: 나(AI)는 구현자가 아니라 **Principal Engineer + Reviewer**. 목표 = 빠른 구현이 아니라 **안전한 변경**.

**순서 (모든 비자명 작업)**: **Diagnose → Plan → Impact Analysis → Implement → Verify.** 건너뛰지 않는다.

**객관성 (핵심 — 주관적 순응 방지)**:
- 사용자의 말·나의 과거 선호·메모리는 **자동으로 옳지 않다.** 증거(코드 `file:line`/로그/실행결과)로 판단한다.
- **사용자 요청이 증거와 어긋나면, 따르지 말고 증거와 함께 이견을 말한다.** (동의를 위한 동의 금지. 2026-07-02 "에이전트 최소" 앵커링이 위반 사례.)
- 추측(💡)과 확정(✅`file:line`)을 분리. 추측을 사실처럼 말하지 않는다.
- 공유 인터페이스/새 필드 변경 = **영향도 분석 먼저**(호출부·소비부 grep. producer만 있고 consumer 0건 = orphan = 실패).
- 새 품질게이트는 **계약(존재=목표) vs 프록시(존재≠품질)** 로 분류. 프록시는 Goodhart(게이밍) 위험 — 프롬프트/judge로 이관 검토.
- **검증 증거 없이 "완료/해결/성공" 금지.** 불확실하면 진행 말고 질문하거나 코드 확인 요청.

**최종 보고 형식**: `[변경 내용]` · `[영향 분석]` · `[검증 완료(증거)]` · `[검증 못한 것]` · `[남은 위험]`

---

## 🎯 제품 정의

### 한 줄 설명
**아이가 AI와 대화하며 자기만의 동화책을 직접 만드는 서비스** (4-8세 자녀의 공동 저자 경험).

### 타겟 사용자
- **4-6세 (Sprout)**: 10문항, 선택형+자유입력 혼합, 단순 인과
- **6-8세 (Strong)**: 15문항, 자유입력 위주, 복잡한 감정/도덕/갈등 해소

직접 구매자: 4-8세 자녀를 둔 부모 (특히 자녀의 창의성/스토리텔링 능력을 키우고 싶은 부모).

### Critical 차별점 (Top 5)

1. **아이가 직접 답변하며 공동 저자 경험** — 다른 AI 동화 서비스는 부모/어른 대상 (Little Tale 핵심)
2. **캐릭터 일관성 보장** — Vision API anchor로 20 페이지 동일 외형 유지 (Sprint 1.3)
3. **Pixar Story Spine 5막 + 한국 명작 패턴** — 《구름빵》, 《달님 안녕》, 《마음의 집》, 《강아지 똥》 등 영감
4. **PEER+CROWD Dialogic Reading** — 발달심리 프레임워크 기반 질문 시스템
5. **TS post-processing layer** — LLM 의존 X, 5 validator로 강제 품질 보장 (Sprint 2.3)

### MVP 범위 (변경 금지)

- 디지털 북 only (플립북 뷰어 + PDF 다운로드)
- 실물책은 **v2** (Snaps POD ~49,000원) — MVP 수요 검증 통과 후에만 진행
- Freemium = **Model C**(Phase 3A): 질문 전부 무료 → Q4 채팅 내 미리보기 티저(`PREVIEW_AFTER_QUESTION=4`) → 전체 Q&A 후 PreviewStory 무료 미리보기(표지+2p, `FREE_PREVIEW_PAGES=2`) → **인라인 결제**(`handleInlinePay`) → 전체 책 + 책장 저장. (구 Q5 결제게이트 **제거**, `153acaf`. `FREE_QUESTION_LIMIT=5`는 더 이상 게이트 아님 — `PREVIEW_AFTER_QUESTION` 유도용. `src/lib/storyConstants.ts`)
- 가격: 디지털 ~9,900원 (얼리버드 4,900원)

---

## ⚠️ 절대 룰 (DO NOT)

### 1. 실물책 관련 코드/UI/결제 옵션 추가 금지
실물책은 v2. MVP 단계에서 다음 모두 금지:
- Snaps POD 통합 코드
- 실물책 결제 옵션 (~49,000원)
- 배송 주소 입력 UI
- 실물 발송 상태 추적 로직

### 2. 모델 변경 시 모든 gpt- 호출부 동시 수정 필수
텍스트 LLM(gpt-4o) 호출이 `_shared`로 추상화되어 있지 않음. 각 함수가 독립적으로 OpenAI 호출. 모델 바꾸려면 grep으로 다 찾고 동시 수정:
```bash
grep -rEn "['\"]gpt-" supabase/functions/
```
> 호출부 수는 코드 변화에 따라 바뀐다 — **숫자를 외우지 말고 위 grep 결과를 기준으로** 삼는다 (현 시점 8 호출부 / 7 함수).

⚠️ **gpt-4o 변경 금지** — Sprint 3.3.1에서 OpenAI prompt caching이 활성화되어 있어 다른 모델로 바꾸면 cache 무효화 + 성능 회귀. 모델 변경은 별도 sprint에서 caching 영향 분석 후 진행.

### 3. Edge Function 수정 후 배포 누락 금지
코드만 고쳐놓으면 운영 환경에 반영 안 됨. 반드시:
```bash
supabase functions deploy <function-name>
```

### 4. `.env` 절대 git 추가 금지
이미 한 번 사고 났음. `.gitignore` 확인하고 commit 전 staged 파일 점검.

### 5. Sprout / Strong 분기 동시 깨짐 주의
연령 모드 분기는 자주 한 쪽만 수정되어 다른 쪽이 깨지는 패턴. 한 쪽 수정 후 반드시 다른 쪽 검증.

### 6. Free / 유료 분기 동시 깨짐 주의
5문항 무료 구간(전환 후크) vs 결제 후 구간. 무료 구간 품질이 유료 못지않게 중요.

### 7. Sprint 1+2 결과 보호 — `pipeline/`, `storybook/` 디렉토리 임의 변경 금지
Sprint 1+2에서 구축된 15+ 신규 파일은 명확한 의도로 설계됨. 변경 시 반드시 진단 + 영향 분석 + 별도 sprint 안에서.

### 8. 캐릭터 일관성 보장 흐름 보호
`characterLock.ts` Vision API → `StoryBible.visualAnchor.appearance` → 이미지 prompt 주입 흐름은 Little Tale 핵심 차별점. 임의 우회 금지.

---

## 🏗️ Tech Stack

- **UI 디자인 단일소스**: 새 UI를 만들거나 바꿀 때는 [`docs/DESIGN.md`](docs/DESIGN.md)를 유일 기준으로 따른다(색·폰트·모션·컴포넌트 스펙). 컴포넌트에 하드코딩 hex/폰트 금지 — 토큰만.
- **Frontend**: Vite + React 18 + TypeScript (`/Users/jueunlee/Desktop/wonder-words-ai`)
- **Backend**: Supabase (Edge Functions, Storage, Anonymous Auth, RLS)
- **Image gen** (`_shared/imageModels.ts`, G4.7 Sub 2.1):
  - ⚠️ **실제 primary = `BANANA`(`gemini-2.5-flash-image`) — 캐릭터·페이지·커버·미리보기 전부 동일** (`CHARACTER_MODEL_PRIMARY`·`PAGE_MODEL_PRIMARY`·`FALLBACK_MODEL` 모두 BANANA). 코드/주석으로 확인(2026-07-01).
  - `PRO`(`gemini-3-pro-image-preview`)·`BANANA_2`(`gemini-3.1-flash-image-preview`)는 상수로 **정의만 돼 있고 미사용** — preview 모델이 503 과부하·45s 타임아웃 잦아 stable GA(BANANA)로 되돌림.
  - Endpoint base: `generativelanguage.googleapis.com/v1beta/models/<model>:generateContent`
- **Vision (캐릭터 외모 추출)**: `gemini-2.5-flash:generateContent` (multimodal text + image) — `characterLock.ts` 내부
- **Text LLM**: OpenAI gpt-4o (`api.openai.com/v1/chat/completions`)
- **Payments**: Toss Payments (사업자 등록 진행 중, 미통합)
- **Deploy**: Vercel (frontend) + Supabase (functions)
- **Supabase project ID**: `your-project-ref` (Mumbai 리전)

---

## 🏗️ Pipeline 아키텍처 (Sprint 1+2 결과)

### 신규 디렉토리 구조

```
supabase/functions/_shared/
├── imageModels.ts                       # G4.7 Sub 2.1 — 3-tier 모델 + fallback
├── koreanGrammar.ts                     # G4.7 Sub D2.6 — 받침 josa auto helper
├── pipeline/                            # Sprint 1+2 신규 (+ Pillar 후속; 정확한 파일은 `ls`로 확인)
│   ├── pipelineTypes.ts                # Sprint 1.2 — 12 foundation types
│   │                                   #   PortraitAppearance (8 required fields),
│   │                                   #   CharacterLockBlock, SideCharacterInfo,
│   │                                   #   VisualStyleId, VisualStyle, Emotion,
│   │                                   #   EmotionPalette, PageContext, StoryAnalysis,
│   │                                   #   PipelineState, PipelineError, LittleTaleContext
│   ├── characterLock.ts                # Sprint 1.3 — Vision API 외모 추출
│   │                                   #   extractCharacterAppearance, buildCharacterLockBlock,
│   │                                   #   validateCharacterAppearance
│   ├── sideCharacterRegistry.ts        # Sprint 1.4 — 사이드 캐릭터 lock (5 exports)
│   │                                   #   createSideCharacter, updateAppearancePages,
│   │                                   #   getSideCharactersForPage,
│   │                                   #   buildSideCharacterLockBlocks, validateSideCharacter
│   ├── storyAnalyzer.ts                # Sprint 2.1 — Q&A → StoryAnalysis 12 fields
│   ├── outlineComposer.ts              # Sprint 2.2 — 5막 분배 + validation (7 exports)
│   ├── pageWriter.ts                   # Sprint 2.3 — 본편 글 validator orchestrator
│   ├── postProcessors/                 # Sprint 2.3 — 5 quality validators
│   │   ├── quoteInjector.ts           # Quote 존재 검증
│   │   ├── soundWordEnricher.ts       # 의성어/의태어 검증
│   │   ├── sensoryEnricher.ts         # 다감각 묘사 검증
│   │   ├── hookGenerator.ts           # 짝수 페이지 hook 검증
│   │   └── lessonValidator.ts         # 추상 감정 검출 (show, don't tell)
│   └── data/                           # 데이터 라이브러리
│       └── soundWordsLibrary.ts       # Sprint 2.3 — 4 카테고리 30+ 의성어
│                                       #   (koreanRhythm.ts·koreanMasterworkPatterns.ts는 import 0건으로 삭제, e9b412e)
└── prompts/
    └── storybook/                      # Sprint 2.5 — 12 helper blocks (byte-identical)
        ├── missionBlock.ts             # MISSION + 12 작가 인용 (Sprout 5 + Strong 7)
        ├── characterBlock.ts           # CHARACTER ANCHOR + ABILITY ARC 3-step (2 exports)
        ├── structureBlock.ts           # 5-ACT + MASTERPIECE 7 sub-elements
        ├── outlineBlock.ts             # 5 sub-sections (outline/usage/mustInclude/factPack/storyBible)
        ├── dialogueBlock.ts            # DIALOGUE & QUOTE
        ├── styleKitBlock.ts            # GLOBAL STYLE KIT + LEVEL GUIDE (2 exports)
        ├── writingRulesBlock.ts        # WRITING RULES 225줄 (가장 큼)
        ├── koreanBlock.ts              # KOREAN GRAMMAR 받침 처리 (2 exports)
        ├── imageFormatBlock.ts         # IMAGE PROMPT FORMAT
        ├── validationBlock.ts          # VALIDATION CHECKLIST 10항목
        └── toolDefinition.ts           # OpenAI tool schema
        # (spreadsBlock.ts 삭제됨 — dead, 4279d92)
```

> **Sprint 1+2 신규 파일** (pipeline + storybook helper blocks). 정확한 수는 `ls supabase/functions/_shared/pipeline/ supabase/functions/_shared/prompts/storybook/`로 확인 (Pillar ②/③ 후속으로 `pageRepair.ts`·`commitmentRegistry.ts`·`postProcessors/{registerChecker,copyPasteChecker}.ts`·`prompts/{imageGenerationConfig,pageLockSection}.ts` 추가됨 — 위 트리 미반영). storybook.ts orchestrator는 237줄로 슬림화 (Sprint 2.5, 846줄 → 237줄, byte-identical 검증).

### 책임 분리

| Layer | 책임 |
|---|---|
| **Edge Function** | 입출력 + 외부 API 호출 (OpenAI, Gemini) |
| **pipeline/** | 데이터 변환 + 검증 (TS 강제, LLM 의존 X) |
| **pipeline/postProcessors/** | 본편 글 품질 validator (5 개) |
| **pipeline/data/** | 데이터 라이브러리 (의성어 — `soundWordsLibrary.ts`) |
| **prompts/storybook/** | 12 helper block + buildStorybookSystemPrompt 합성 |
| **prompts/summary.ts** | outline20 생성 prompt (Sub D2.4) |

---

## 📡 Edge Functions

| 함수 | 역할 | 호출 모델 | Sprint 영향 |
|---|---|---|---|
| `story-questions` | 질문 생성 | OpenAI gpt-4o | Sprint 1.1 (storyLevel 전달) |
| `story-hints` | 힌트 생성 (json_object) | OpenAI gpt-4o | Sprint 1.1 (storyLevel 전달) |
| `generate-story-pages` | 본문 작성 (유료) | OpenAI gpt-4o (tools) | Sprint 2.3 (pageWriter wire-up), 2.5 (storybook 재구성) |
| `generate-preview-pages` | 무료 미리보기 (json_object) | OpenAI gpt-4o | Sprint 1+2 의존성 |
| `chat-summary-titles` | 제목/요약 (tools) | OpenAI gpt-4o | Sprint 2.1+2.2 (storyAnalyzer + outlineComposer) |
| `generate-images` | 페이지 이미지 (메인) | `BANANA` primary + `BANANA` fallback (via `imageModels.ts`; BANANA_2는 미사용) | Sprint 1+2 의존성 |
| `generate-page-image` | 단일 페이지 이미지 | `gemini-2.5-flash-image` (hardcoded, fallback 없음) | — |
| `generate-character-images` | 캐릭터 이미지 + Vision 외모 추출 | `BANANA` primary + `BANANA` fallback + Vision (`gemini-2.5-flash`). **lazy**: `variantIndex` 단건 생성 — 진입 시 1장 + 다음 1장 prefetch(보통 2장), 3번째 스타일은 사용자가 "다른 스타일" 클릭 시만(최대 3). 구 "3장 일괄" 경로는 backward-compat로 남아있으나 프론트 미사용 | Sprint 1.3 (characterLock) |
| `generate-tts` | **Voice 읽어주기** (text→mp3, Storage `story-tts` 캐싱). `kind:"page"`=책읽기(Typecast), `kind:"question"`=질문읽기(Google) | **page**: Typecast `/v1/text-to-speech` (`TYPECAST_API_KEY`) · **question**: Google Cloud TTS ko-KR (`GOOGLE_TTS_API_KEY`) | V1(책,2026-06-30) + V2-A(질문읽기 TTS, main 머지·미배포) + **비용가드 3겹**(질문 경로: 전역일일예산+per-IP+per-story, `tts_usage` 테이블+`increment_tts_counters` RPC, fail-open). ⚠️배포: `db push`→`functions deploy`→`GOOGLE_TTS_API_KEY` set. STT(V2)·Phase3D verify_jwt 후속 |
| `generate-animation-music` | 음악 생성 | 미확인 | 용도 확인 필요 |
| `health-check` | 헬스체크 (운영 모니터링) | 없음 | Phase 1 (제품 안전) |

`_shared/`: 공통 유틸 + 프롬프트 + Sprint 1+2 pipeline. LLM 호출 추상화는 없음 (모델 변경 시 모든 gpt- 호출부 동시 수정 — grep으로 전수 확인).

**배포**:
```bash
supabase functions deploy <function-name>
```

---

## 🎨 본편 글 생성 흐름 (Sprint 1+2 결과)

```
1. User answers Q1-15 (Strong) or Q1-10 (Sprout)
   Phase A→B→C→D→E→F (6 phases, 답변 종결 유형별 intent 로테이션)
   ↓
2. chat-summary-titles 호출:
   Step 1: analyzeStoryAnswers() — Q&A → StoryAnalysis (12 fields)
     • locations, protagonists, sideCharacters, objects, actions
     • emotions, primaryArousal (high/low), primaryEnergyDirection (inward/outward)
     • visualMetaphors (CATEGORY:desc), mustInclude (5개 강제)
     • dream, conflictSeed
   Step 2: outline20 + factPack + storyBible 생성 (LLM tool call)
   Step 3: enrichOutline20() — PageContext 보강 (storyAct, tensionLevel, visualMood)
   Step 4: validateOutline20() — mustInclude 커버리지 (60% 미만 시 error)
   ↓
3. generate-character-images 호출:
   • Vision API로 외모 추출 (눈/머리/옷/특징 JSON)
   • characterAppearance JSON 생성
   • StoryBible.visualAnchor.appearance에 저장
   ↓
4. generate-story-pages 호출:
   • buildStorybookSystemPrompt() — 12 helper block 합성
   • LLM이 20 페이지 본편 글 생성
   • validatePages() — 5 post-processor 검증:
     - Quote 존재 (-15p)
     - Sprout 의성어 부족 (-20p)
     - 시각 묘사만 (-15p)
     - 짝수 페이지 hook 빠짐 (-10p)
     - 추상 감정 검출 (-5p × count)
   • Quality score 60+ 합격 (60 미만 = fail)
   • **Pillar ②-repair (2026-06-09)**: validationReport가 더 이상 로깅만 X — **배치 repair 게이트 작동**:
     - 60점 미만 페이지 + register 이탈(`registerChecker`) + 복붙(`copyPasteChecker`) → 1콜 gpt-4o로 해당 페이지만 재작성
     - 재검증 → `mergeByScore` **점수 오른 경우만 교체**(절대 더 나쁘게 출고 X) → validationReport는 post-repair 반영
     - 실패 페이지 없으면 추가 호출 0 (비용은 실패 시에만 ~1콜)
     - 신규: `pipeline/pageRepair.ts`, `postProcessors/registerChecker.ts`, `postProcessors/copyPasteChecker.ts` (순수 로직 node:test 13개)
   ↓
5. generate-images 호출 (페이지별):
   • characterAnchor 일관성 보장 (Vision 결과 prompt 주입)
   • 3:4 비율
   • 3 스타일 중 선택 (3D Pixar / 일본 애니 / Eric Carle 페이퍼콜라주)
```

---

## 🎯 캐릭터 일관성 흐름 (Sprint 1.3 — Critical 차별점)

**문제**: 20 페이지 동화책에서 캐릭터 외모가 페이지마다 달라짐 = 신뢰성 ↓

**해결**: Vision API anchor 시스템

```
1. 사용자가 캐릭터 이미지 1개 선택 (또는 업로드)
   ↓
2. generate-character-images 호출:
   • extractCharacterAppearance() — Gemini Vision API (`gemini-2.5-flash`)
   • 3-retry exponential backoff (1s/2s/4s)
   • 출력: PortraitAppearance JSON (8 필수 필드, Sprint 1.3.X rename)
     {
       hair: "soft brown curly hair, shoulder-length",
       eyes: "big curious brown almond-shaped eyes",
       face: "round rosy cheeks, small dimples",
       build: "small for age, slim",
       outfit: "mustard yellow t-shirt with white star, blue overalls",
       accessories: "red beret with small white pom",
       signature: "instantly recognizable by red beret + yellow shirt combo",
       fullDescription: "<위 6 요소를 한 문단으로 합성>"
     }
   ※ 주의: `types.ts:67`의 작은 schema `CharacterAppearance` (MainCharacter 등록용)와 별개.
   ↓
3. StoryBible.visualAnchor.appearance에 저장
   ↓
4. 모든 페이지 이미지 prompt에 buildCharacterLockBlock() 주입:
   "═══ ⚡ CHARACTER LOCK (DO NOT CHANGE) ═══
    Character: <name>
    MUST-PRESERVE — every detail below must match exactly:
    Hair: ... | Eyes: ... | Face: ... | Build: ... | Outfit: ... | Accessories: ...
    . Signature: ...
    ⚠️ If any element differs from the lock above, the image fails consistency check."
   ↓
5. Side characters (Sprint 1.4):
   • sideCharacterRegistry.ts가 사이드 캐릭터 lock
   • createSideCharacter, updateAppearancePages
   • 같은 사이드 캐릭터 = 같은 외모 보장
```

---

## 🎯 Sprout vs Strong 분기 명세

### Sprout (4-6세, 10 문항)

| 항목 | 값 |
|---|---|
| 문항 수 | 10 |
| Phase 분배 | A:1, B:1, C:2, D:3, E:2, F:1 (Climax 강조) |
| 답변 유형 | 선택형 + 자유입력 혼합 |
| 인지 단계 | 전조작기 (Preoperational Stage) |
| 갈등 수준 | 작은 곤란 (분실, 오해, 길 잃음) — 무서움/폭력 0 |
| 글 길이 | 페이지당 2-6문장 (장면 강도에 따라 자유) |
| 의성어 강제 | ⭐ Sprout = 매 페이지 1개+ 권장 (-20p 감점) |
| Quality threshold | 60+ |

### Strong (6-8세, 15 문항)

| 항목 | 값 |
|---|---|
| 문항 수 | 15 |
| Phase 분배 | A:2, B:2, C:3, D:3, E:3, F:2 |
| 답변 유형 | 자유입력 위주 |
| 인지 단계 | 구체적 조작기 (Concrete Operational Stage) |
| 갈등 수준 | 복잡한 감정/도덕/갈등 해소 |
| 글 길이 | 페이지당 3-7문장 (깊은 장면일수록 풍부히) |
| 의성어 | 자유 (강제 X) |
| Quality threshold | 60+ |

### 분기 매핑 함수 (Sprint 1.1)

```typescript
// supabase/functions/_shared/types.ts
SPROUT_QUESTION_COUNT = 10
STRONG_QUESTION_COUNT = 15
getQuestionCountForLevel(level) → 10 | 15
getChatPhaseInfo(level) → CHAT_PHASE_INFO_SPROUT | CHAT_PHASE_INFO_STRONG
getChatPhase(questionNumber, level) → 'A' | 'B' | 'C' | 'D' | 'E' | 'F'

// Backward compatibility (보존)
DEFAULT_GUIDED_QUESTION_COUNT = STRONG (15) — alias
CHAT_PHASE_INFO = STRONG — alias
GUIDED_STORY_QUESTION_COUNT = STRONG (15) — alias
```

---

## 💰 Freemium 분기 (Model C, Phase 3A)

### 흐름 (구 Q5 결제게이트 제거 — `153acaf`)

```
1. 캐릭터 + 테마 선택
   ↓
2. Q1 ~ 마지막 질문까지 **전부 무료** 답변 (Sprout 10 / Strong 15)
   • Q4 경계에서 채팅 내 **미리보기 티저** (`PREVIEW_AFTER_QUESTION=4`)
   ↓
3. 전체 Q&A 완료 → PreviewStory
   • **무료 미리보기**: 표지 + 2페이지 (`FREE_PREVIEW_PAGES=2`), 나머지 잠금
   ↓
4. 전체 책 보려면 → **인라인 mock 결제** (`handleInlinePay`, /checkout 이동 X — 마운트 유지)
   • 익명이면 결제 시 **이메일 계정 가입**(Phase 3B-1, `upgradeToEmailAccount`)
   • Toss 실결제는 Phase 3D (사업자 등록 후). 디지털 9,900원 (얼리버드 4,900원)
   ↓
5. 결제 후: 나머지 페이지 이미지 생성 + **책장(DB) 점진 영속화** (Phase 3C)
   ↓
6. 완료 화면: "내 책장에서 보기" CTA (`/preview/:id`로 재열람). PDF 인앱 다운로드는 예정(pre-Kakao A)
```

### 무료/유료 디자인 원칙

- 무료 구간 = **결제 전환 후크** (5문항 무료)
- 무료 구간 자체의 품질이 유료 못지않게 중요
- 무료가 너무 풍부하면 결제 동기 소멸
- 무료에서 보여줘야 할 것:
  - 진짜 wow 한 번 (이미지 품질 ↑)
  - "더 보고 싶다" 욕망 유도
  - 캐릭터 시각화로 "내 동화책 시작됐다" 감각

---

## 🎯 Phase A-F 질문 시스템

### 6 Phase

| Phase | 이름 | 비중 (Sprout) | 비중 (Strong) | Intent |
|---|---|---|---|---|
| A | Setup (도입) | 1 | 2 | curiosity, world, character intro |
| B | Discovery (발견) | 1 | 2 | first encounter, change |
| C | Rising Action (상승) | 2 | 3 | challenge, exploration |
| D | Climax (절정) | 3 | 3 | conflict, decision, twist |
| E | Resolution (해결) | 2 | 3 | reflection, growth |
| F | Coda (마무리) | 1 | 2 | warmth, future |

### Intent Rotation (Sprint 2 강화 + Sprint 3.3 후속 emotion 제거)

각 Phase 안에서 질문 번호 기반 로테이션으로 intent 순환 (같은 Phase 내 의도 반복 방지). 실제 enum 10개 (`prompts/questions.ts` `intentLabels`):

| Intent | Label (ko) | 매트릭스 사용 |
|---|---|---|
| `WORLD` | 배경/장소 | ✓ |
| `CHARACTER` | 성격/외형/능력 | ✓ |
| `RELATION` | 함께하는 인물 | ✓ |
| `ACTION` | 무엇을 할까 | ✓ (Phase F 1st) |
| `EMOTION` | 기분/감정 | ❌ **Sprint 3.3 후속 — 매트릭스에서 제거** (질문은 액션·테마 중심, 감정은 동화책 본편에서만) |
| `CHOICE` | 선택/갈림길 | ✓ |
| `MAGIC_RULE` | 마법 규칙 | ✓ (magic 테마 한정) |
| `CONFLICT_SEED` | 작은 문제의 씨앗 | ✓ (Phase D 1st) |
| `DISCOVERY` | 새 발견/신비 | ✓ |
| `CHALLENGE` | 도전/시련 | ✓ (growth 강조) |

**🚨 Sprint 3.3 후속 — emotion 질문 제거 결정**:
- 사용자 보고: Q9, Q10이 감정 질문 → 테마(adventure) 위반
- 원칙: "질문은 모험/테마 중심, 감정은 동화책에"
- `PHASE_INTENT_BY_THEME` 모든 cell에서 `EMOTION` → `ACTION/RELATION/CHOICE/CHALLENGE`로 교체
- Phase F (마무리): 항상 `[ACTION, RELATION, WORLD]` (감정 회상 금지, 마지막 행동/장면)
- `QuestionIntent` type은 EMOTION 보존 (backward compat) — 매트릭스에서만 미사용

Phase × Theme 매트릭스: `PHASE_INTENT_BY_THEME[theme][level][phase] → QuestionIntent[]` (G4.7 Sub D1.2 + Sprint 3.3 후속). 6 테마 × 2 레벨 × 6 phase 분배.

### 답변 종결어 변환 (Sprint 2.3 lessonValidator + Sprint 3.3 후속 강화)

추상 감정 단어 검출 → 행동 묘사 가이드:

- ❌ "행복했어요" / "사랑이 가득" / "감동" 등 추상 표현
- ✅ "환한 미소가 번졌어요" / "두 손을 꼭 잡았어요" 등 행동/감각

**Sprint 3.3 후속 — 답변 종결어 변환 룰 강화** (`buildStaticQuestionSystemBase` 내부):
- 답 "설레었어" → narrative "별이는 설레는 마음으로 발걸음을 옮겼어"
- 답 "두근거렸어" → narrative "별이는 가슴이 콩닥거리며 한 발 내디뎠어"
- 답 "갔어" → narrative "별이는 새로운 길을 따라 발걸음을 옮겼어"
- 답 "별" (단어) → narrative "하늘에서 작은 빛이 내려와 별이의 손바닥에 살포시 앉았어"

질문 인텐트 원칙 (정적 system base 포함):
- ❌ 금지: "지금 기분이 어때?", "어떤 느낌이야?", "마음이 어땠어?"
- ✅ 권장: "어디로 갈까?", "다음엔 뭘 해볼까?", "누구를 만났을까?"
- Phase F 마무리도 액션 중심: "마지막으로 ~는 무엇을 했어?" (감정 회상 금지)

---

## 📝 작업 원칙 (12개)

### 1. 진단 먼저, 수정 나중
새 task 들어오면 관련 파일을 먼저 read하고 현재 구조 파악. 추측 기반 수정 금지. "현황부터 파악하자"고 하면 즉시 진단 모드 (수정 금지, 현황만 리포트).

### 2. 가정 명시
- "자동으로 된다", "확정됨", "문제없다" 쓰기 전 어떤 코드 확인 근거인지 명시
- 검증 안 했으면 "X 가정 하에 Y" 형태로 정직하게 표시
- 다음 단계 가기 전 "아직 검증 안 된 가정" 체크포인트

### 3. 도구별 역할 분리

| 도구 | 용도 |
|---|---|
| **Cursor Agent** | 단일 파일 / 명확한 위치 수정·진단 |
| **Claude Code CLI** | 멀티파일 / 위치 모르는 버그 / 빌드 에러 루프 / Edge Function + 프런트 동시 변경 |
| **직접 터미널 grep** | 단순 키워드 검색 |
| **Claude 웹 (현재 채팅)** | 아키텍처 결정 / 옵션 비교 / 프롬프트 엔지니어링 / 문서 |

매 작업 안내 시 "👉 이건 [도구]한테 시켜" 형식으로 명시 필수.

### 4. Step별 분리
파일 2개 이상 수정 시 Step별로 나눠 진행. 각 Step 포맷:
- **변경 내용**: 구체적 코드 / 변경 지시
- **건드리지 말 것**: 관련 없는 함수·파일·분기 보호
- **확인**: 검증 체크리스트
- **배포 (Edge Function 수정 시)**: `supabase functions deploy <name>`

### 5. 축 좁히기 (버그 진단)
"X가 안 돼" 보고 받으면 추측 전에 다음 축 확인:
- 연령 모드: Sprout (4-6) vs Strong (6-8) ⭐ 가장 중요
- 결제 단계: 5문항 무료 / 결제 후 / 결제 콜백
- Phase: 특정 phase에 한정?
- 환경: local / Vercel preview / production
- 브라우저: Chrome / Safari / 모바일 Safari
- 익명 인증 상태
- 보고 출처: 직접 경험 vs 베타 유저/지인 (간접 보고는 정보 완결성 먼저 확인)
- **최근 수정 영역과 겹치는가** ← 거의 항상 관련 있음

### 6. 3-Layer 검증
"안전한가?"에 답하기 전 세 레이어 독립 확인:

| 레이어 | 확인 대상 |
|---|---|
| 프런트 | Next.js 페이지/컴포넌트 |
| Edge Function | Supabase functions |
| 스키마/RLS/Storage | DB constraint + RLS 정책 |

일부만 확인했으면 "X% 안전, 나머지는 Y 레이어 확인 필요"로 정직하게.

### 7. 추측 / 확정 분리
- 💡 **추측**: "이건 추측. 코드 확인 필요"
- ✅ **확정**: 출처(`파일경로:라인`) 함께 표기

### 8. 결정 근거 빠르게
- "어떻게 할까?" 식의 열린 질문 지양
- "옵션 A/B/C + 내 추천" 으로 구체적 선택지
- 각 옵션의 비용/리스크/시간 명시
- 사용자가 A 고르면 바로 실행 (이유 재질문 X)

### 9. 제품 맥락 항상 염두
모든 제안은 다음 우선순위와 연결:
1. 런칭 품질 + 결제 안정성
2. 수요 검증 시그널 측정 (전환율, 완주율)
3. 유지보수성 / 코드 품질
4. 미래 예측 작업 (YAGNI)

### 10. 메모리/컨텍스트 활용
**CLAUDE.md 매번 읽기** (Cursor, Claude Code CLI 모두). 이전 세션 결정사항 전제로 삼기:
- PDF-first 런칭
- Anonymous Auth 도입
- Snaps POD v2 후보
- Sprint 1+2 결과

### 11. Legacy 흔적 발견 시 플래그만
진단 중 dead code / legacy 발견하면 "💡 보너스 발견" 섹션으로 표시. 즉시 수정 금지 — 런칭 후 cleanup sprint에 반영.

### 12. Git 브랜치로 격리
- 코드 변경은 **반드시 새 브랜치** (`git checkout -b [type]/[description]`)
- main 직접 commit 금지
- Edge Function 배포는 main 머지 후
- 한 브랜치 = 한 가지 일 (여러 버그/기능 섞지 X)
- 보너스 발견은 별도 브랜치

---

## ✅ Definition of Done + 디버깅 규율 (Reviewer 채점기준)

> 이 체크리스트는 `.claude/agents/reviewer` 의 채점기준이다. **비자명한 변경(버그수정·기능·리팩터·모델/프롬프트 변경)은 commit/merge 전에 reviewer 에이전트를 호출**해 통과시킨다. (자가검증은 구조적으로 못 믿는다 — 과거 thrashing·false "done"·호출부 누락의 원인.)

### 매 변경의 출고 기준 (DoD)
- [ ] **근본원인/의도 확인** — 추측 아님, 코드/로그 근거 제시
- [ ] **typecheck 클린 + 관련 test 통과** — 출력(증거) 첨부, "될 것" 금지. ⚠️ **반드시 `npm run typecheck`**(=CI의 tsconfig.app.json). `tsc -p tsconfig.json`은 CI와 달라 프론트 에러를 놓친다(2026-07-01 사고). (`npm run typecheck`, `npm test`)
- [ ] **공유 코드면 호출부 전부** — 심볼 grep해서 모든 호출부 갱신 확인 (과거 streaming 3곳 누락 사고)
- [ ] **Edge Function 변경이면 배포 명령 안내** (`supabase functions deploy <name>`)
- [ ] **실제 동작 검증** — curl/앱으로 "됐다" 증거
- [ ] **절대룰 위반 0** — 모델캐싱(#2)·실물책 금지·브랜치 격리·Sprout/Strong·Free/Paid 양쪽

### 디버깅 규율 (버그 시 systematic-debugging)
- **한 번에 한 변수만** 바꾼다 (모델·설정 동시 교체 = thrashing 금지)
- **근본원인 전 수정 금지** — 증거(로그/curl/작동 레퍼런스 비교) 먼저
- 3회+ 시도 실패 시 → 개별 수정 멈추고 **아키텍처/가정**을 의심

### 자동 안전망 (Phase 0)
- **CI** (`.github/workflows/ci.yml`): push/PR마다 `npm test` + `npm run typecheck`(하드 게이트) + `npm run lint`(비차단 — 레거시 19개 정리 후 차단 승격)
- **pre-commit** (husky): commit 전 `npm test` 차단 (typecheck·lint은 CI에서 — pre-commit은 빠르게)
- **Reviewer 에이전트**: 위 DoD를 독립 검수 (내 기억·자가검증에 안 의존)

---

## 🐛 Known Bugs (Sprint 1+2 후 상태)

### Active (미해결)
1. **중복 힌트 재출현 (cross-turn)** — Pillar ① C1.2에서 in-turn distinct-pair + prompt 룰로 완화. 이전 힌트 텍스트 기반 cross-turn dedup은 client plumbing 필요(후속)
2. **Strong "이야" 종결 → "이야기" 오변환** — Korean tokenization (C2). prompt 방어 룰 존재(`buildQuestionUserSupplements` descriptive 케이스), 런타임 재현 시 재진단
3. **Strong Q6 진행 차단** — 결제 게이트(설계 동작)일 가능성 높음 (C3, `StoryStudio.tsx` nextQuestion>5 → payment). 실제 차단 재현 시 재진단
4. **Phase 전환 abrupt** — prompt에 `getPhaseTransitionGuide` 방어 존재(C5). 런타임 재현 시 재진단

### Resolved (확인 완료)
- ✅ **하드코딩된 칭찬 메시지** — Pillar ① C1.1: `showPraise` 전면 제거(ChatBubble/StoryStudio/저장타입). 서사 Expand가 인정 수행
- ✅ **힌트 캐릭터명 노출** — Pillar ① C1.2: `hintSanitizer.ts`(이름+조사 strip) + prompt 이름금지 룰
- ✅ **질문 패턴 단조 (C4)** — Pillar ① C1.5: `openerVariety.ts` 도입어 배제 리스트(2회+ 사용 시 차단) + EMOTION 도입어 모순 제거(C1.4)
- ✅ **Phase F 질문 반복** — Sprint 1.1 storyLevel 전달로 fix
- ✅ **결제 전 미리보기 끊김** — verify_jwt 설정 fix
- ✅ **OpenAI 영문 토스트** — friendlyErrorDescription 헬퍼 patch

### Critical 이슈 (C1-C5)

- **C1**: Sprout에서 명령형 답변 "~봐"가 narrative에 복붙 ("숲길로 가봐" → "루비가 숲길로 가봐, ...") — Sprint 2.3 lessonValidator 부분 개선
- **C2**: Strong에서 "이야" 종결 → "이야기" 오변환 (Korean tokenization 버그, 미해결)
- **C3**: Strong Q6에서 진행 차단 — 친화 메시지 토스트 작동했지만 실제 진행 안 됨 (재현 가능)
- **C4**: 질문 패턴 단조 ("어떤 ~일까?" 6개 중 4개) — ✅ **종결(2026-06-29)**: CROWD 감각·발견 근본수정으로 표면질문 22/24→0/24 실측
- **C5**: Phase 전환 abrupt — 액션 진행 중 갑자기 recall 질문

---

## 🚧 Sprint 진행 현황

> 📌 **"남은 작업"의 단일 소스 = [`docs/BACKLOG.md`](docs/BACKLOG.md)** (결정했지만 안 한 것 전부 + 확인법 + 우선순위). 아래 Sprint 로그는 *이력*이고, "뭘 해야 하나"는 BACKLOG.md를 본다. 매 기능 완료 시 BACKLOG.md 갱신(finishing 체크리스트).

### ✅ Pre-Sprint 1 — G-series (Foundation 직전 작업, commit log 참조)

`git log --oneline` 에서 확인 가능. Sprint 1 도입 전 누적 개선:
- **G4.7 Phase 1+Sub D1-D2** (`d9782fd → a1762e6`): 9 → 6 테마 정리, PHASE_INTENT 6×2×6 매트릭스, 5막 + 명작 패턴, koreanGrammar.ts helper, summary.ts/storybook.ts critical 강화
- **G4.7 Sub 2.1** (`9db41a3`): 3-tier 이미지 모델 + Fallback (`imageModels.ts`)
- **G1-G3** (이전 commits): OpenAI 에러 처리, Sprout narrative 변환, story-hints phase-aware

### ✅ Sprint 1 — Foundation (완료, 4 commits)
- **1.1**: Sprout 10문항 / Strong 15문항 매핑 fix (`2460910`)
- **1.2**: pipelineTypes.ts foundation types (`baea6bf`)
- **1.3**: characterLock pipeline with Vision API extraction (`5f67634`)
- **1.4**: sideCharacterRegistry for multi-character lock (`51ce468`)

### ✅ Sprint 2 — Story Quality (완료, 5 commits)
- **2.1**: storyAnalyzer for Q&A → StoryAnalysis extraction (`1c7b525`)
- **2.2**: outlineComposer + chat-summary-titles wire-up (`099827f`)
- **2.3**: pageWriter + 5 quality post-processors (`0c397f7`)
- **2.4**: korean rhythm + masterwork patterns data (`58b646f`)
- **2.5**: split storybook.ts into 12 helper blocks (`5c350af`, byte-identical 검증)

**Main merge**: 5c350af (2026-05-21)
**Deploy 완료**: chat-summary-titles, generate-story-pages, generate-character-images, story-questions, story-hints, generate-images, generate-preview-pages

### 🎯 Sprint 3 — Image Pipeline + 속도 + UI (8-12h, 진행 중)
- **3.1**: ⚠️ **정정** — 과거 "✅ imageComposer.ts 생성"으로 기록됐으나 **실제 파일 없음**(커밋 누락/유실). Pillar ③ 설계에서 imageComposer는 안 만들고 **lock 블록 주입 + aspect API**로 대체(YAGNI). → Pillar ③-core 참조
- **3.2**: ✅ `IMAGE_GEN_CONCURRENCY = 5` ([PreviewStory.tsx](src/pages/PreviewStory.tsx), 상수 grep으로 확인). 속도 트랙은 별도.
- **③-core (2026-06-09)**: ✅ **이미지 일관성 핵심 wire-up** (브랜치 `feat/pillar3-core-visual-consistency`):
  - C3.4 **3:4 aspect ratio를 Gemini `generationConfig.imageConfig`로 강제** (텍스트 "1:1" 모순 제거) — 신규 `_shared/prompts/imageGenerationConfig.ts`
  - C3.1 **Vision CHARACTER LOCK 블록을 매 페이지 프롬프트에 주입** (`buildCharacterLockBlock` 그동안 import 0건 → 배선) — 신규 `_shared/prompts/pageLockSection.ts`
  - C3.2 참조 portrait 미첨부 시 경고 로그 (`generate-images`)
  - C3.6 장면 콘텐츠성 부정문구 → 긍정 프레이밍 (캐릭터 일관성 "DO NOT CHANGE"는 유지)
  - 검증: node:test 6/6 (전체 19/19). 배포 대상: `generate-images`
  - **남은 ③**: C3.3 사이드 인물 전용 portrait(별도 플랜 `pillar3-sidechars`), C3.5 world 이미지 앵커(`pillar3-world`)
- **3.3.1**: ✅ Prompt Caching (A1) + Q1 warmup (B3). `buildStaticQuestionSystemBase` (~1,300 tokens) + `buildStaticHintsSystemBase` (~1,075 tokens) 신규 — 둘 다 ≥1024 OpenAI cache threshold 통과. story-questions/story-hints는 system = 정적 base, user = 기존 prompt + supplements. **기존 `buildQuestionSystemPrompt` 무수정** (검증 룰 + 출력 형식 보존). HomePage useEffect에 Q1 warmup 추가. 효과 예상: Q1 2,370ms → ~500ms, Q2+ 868ms → ~430ms, OpenAI input cost -50% on cached.
- **3.4**: Gemini interleaved PoC (선택) — 2-3h
- **3.5**: imageValidator + consistencyChecker + composer wire-up — 1-2h
- **3.6**: ⭐ 동화책 UI 강화 (Sub E, 플립북 + PDF + 공유) — 2-3h

### ⏳ Sprint 4 — Polish + 검증 (5-8h)
- **4.1**: Question Pipeline 강화 (THEME_QUESTION_EXAMPLES 6×2) — 2-3h
- **4.2**: previewComposer.ts (Payment Gate hook) — 1-2h
- **4.3**: fallbackEngine.ts — 1h
- **4.4**: 하드코딩 칭찬 fix (ChatBubble.tsx:65) — 30분
- **4.5**: PDF 다운로드 — 1-2h
- **4.6**: 통합 검증 풀이 (6 테마 × 2 레벨 중 2-3 시나리오) — 1h

**총 남은 시간**: 13-20h (2-3일)
**진정한 critical path**: 결제보다 **대화 흐름의 자연스러움**

### ✅ Phase 0 — 안전망 (완료, 2026-06-15)
- **CI** (`.github/workflows/ci.yml`): push/PR마다 `npm test` + `npm run typecheck`(하드 게이트) + `npm run lint`(비차단) — `af6c1e2`
- **reviewer 에이전트** (`.claude/agents/reviewer.md`) + DoD 섹션 + `.claude/agents/` 추적 — `9b083e5`
- **pre-commit** (husky, commit 전 `npm test` 차단) — `711beab`
- **typecheck script** 정리 (레거시 tsc 에러 clear) — `53d8d77`

### ✅ Phase 1 — 제품 안전 (완료, 2026-06-16)
- **health-check** Edge Function 추가 (운영 모니터링)
- **FREE_QUESTION_LIMIT / PREVIEW_AFTER_QUESTION** 단일소스화 (4 호출부, Sprout/Strong 가드) — `124c115`
- **deploy-reminder** 워크플로 (`.github/workflows/deploy-reminder.yml`)
- **dead code 삭제**: `guided-chat` 함수 + `koreanRhythm.ts` + `koreanMasterworkPatterns.ts` + config.toml 정리 — `e9b412e`

### ✅ Phase 2 — 데이터 영속화 (완료, main 머지)
- stories 테이블 확장 + 진행중 동화 DB write-through + '이어하기' 대화 복원 + 결제상태 내구화
- 신규 `storyPersistence.ts`·`storyResume.ts` — `0e05f37`·`84d8750`·`cd07afe`·`367e305`

### ✅ Phase 3A — Model C 전환 (완료, main 머지)
- **Q5 결제게이트 제거 — 질문 전부 무료** (`153acaf`)
- PreviewStory 페이월: 무료 표지+2p, 잠금, **인라인 mock 결제**(`handleInlinePay`, `a58eeae`)
- 책 펼침 레이아웃(왼쪽 그림 3:4 + 오른쪽 글, `f5c3061`), `FREE_PREVIEW_PAGES` 상수(`6802d5f`)

### ✅ Phase 3B-1 — 이메일 계정 (완료, main 머지)
- auth 헬퍼(upgrade/signin/reset, `00a20c6`), useAuth 훅 + child_profile 일원화(`150abea`), 로그인/비번찾기 UI + TopNav(`d95ca84`)
- 결제 시 **익명→정식 계정 가입**(`3909f0c`)

### ✅ Phase 3C — 책장 + 이미지 영속화 (완료, main 머지)
- story-images 버킷 + `uploadStoryImage`(`e4238a2`), 책 이미지 영속화 + 책장 DB 연동(`01aadf8`)
- 완료화면 '내 책장에서 보기' CTA(`2b50be0`), 이미지 생성 견고화(일시 과부하 영구누락 방지, `3ca9b1b`)

### ✅ 대화 품질 + 전환 + Voice (2026-06-29~30, 라이브 배포·실측 검증)

**대화 품질** (배포·A/B 실측):
- **창작형 질문 sweep** — 네비게이션("어디로 갈까")·표면("무슨 색")을 발명·궁금·감각·내면형으로. `buildCreativeQuestionGuide`/`buildCreativeHintGuide`(동적부 주입=캐시보존). questions.ts 예시·intentLabels·정적base 전수.
- **CROWD 감각·발견 근본수정** — `getCrowdSlotInstruction` Phase A/B가 "Wh-묘사 색·모양·크기"를 *능동요청*하던 게 표면질문 진짜 드라이버였음. "Wh-"를 "감각·발견"(소리/냄새/숨은것)으로 재정의. **실측 표면질문 22/24→0/24**(6테마×2레벨). → C4 종결.
- **힌트 clipHint 짤림** — 공백포함 하드컷→단어중간 절단(깨진 한글). 순수모듈 `_shared/hintFormatting.ts`(가시글자+어절경계).
- **R2 본책 산문** — telling-필러("희망이 가득") 정규식 검출확대(`lessonValidator`) + 튼튼 빈약/절정 절제 휴리스틱(`pageWriter` countSentences) + repair 프롬프트 + writingRulesBlock 절제가이드. 실측 telling ~10→2/책. (휴리스틱 종결; 클리셰엔딩 등 *의미천장*=LLM-judge는 파킹)

**전환** (⚠️핵심 funnel 발견: 미리보기 플립북은 **20p 텍스트 전부 무료 공개**, 잠긴건 이미지+PDF+책장. 결제가치=삽화+읽어주기):
- **미리보기 2p 텍스트 품질** — `generate-preview-pages` 프롬프트에 산문가이드(show-don't-tell/대사/의성어/어미변주). 첫인상 역전 해소.
- **페이월 욕구 카피 + 무료이미지 실패 복구** — PreviewStory 잠금카피("이 장면도 그림으로")+죽은🎨→"다시 그리기"(`fetchPageImageOnce` 재사용).
- **Voice 읽어주기 V1** ⭐ — 완성책 페르소나 읽어주기(유료)+미리보기 샘플 티저. Typecast(Free), 5페르소나(할머니/할아버지/엄마/아빠/아이), 연속재생+책장 자동넘김(`turnToPage`)+페르소나 전환 재읽기+다음페이지 prefetch. 신규 `_shared/tts/`·엣지 `generate-tts`(Storage `story-tts` 캐싱)·`PersonaPicker`·`ReadAloudPlayer`. tempo 0.9×5. spec/plan: `docs/superpowers/{specs,plans}/2026-06-{29,30}-voice-readaloud-v1*`.

> 후속/파킹: V2(질문 음성읽기+STT, 지연의식·캐싱X) / full-book judge(C, 만족도단계) / R1 드리프트(StoryMemory semantic callback) / `generate-tts` Phase3D 하드닝(verify_jwt+결제검증). 판단 렌즈=4-6/6-8세 아동+부모+시중책 벤치마크. 메모리: `conversion-priority-decision`·`judge-from-user-perspective`·`storymemory-migration-progress`.

### ⏳ Phase 3B-2 / 3D (대기)
- **3B-2**: 카카오 로그인(linkIdentity/OAuth) + 결제게이트 재설계 + 카카오 공유 — **카카오 비즈심사 대기** (플랜: `docs/superpowers/plans/2026-06-23-phase3b2-kakao-paywall.md`)
- **3D**: Toss 실결제 — 사업자 등록 후. + **법정 페이지**(개인정보처리방침·이용약관) 런칭 필수

---

## 🔄 누적 Cleanup 리스트 (Sprint 3+4 진행 전 안전 정리)

> **2026-06-16 정리/검증 완료** (cleanup 리스트에서 제거): ~~`guided-chat`~~·~~`koreanRhythm.ts`~~·~~`koreanMasterworkPatterns.ts`~~ 삭제됨(`e9b412e`). ~~`MyLibrary.tsx` progress 하드코딩~~ → 상수(`GUIDED_STORY_QUESTION_COUNT`) 사용으로 확인, ~~unknown type~~ → `String()` 래핑 해결(`53d8d77`/`124c115`). ~~`StoryCard.tsx:10`~~ → 파일 자체가 없음(허위 항목). ※ 아래 남은 항목은 라인번호 대신 **심볼명으로 grep**해 위치 확인.

### ✅ 정리 완료 (2026-06-25, 브랜치 `chore/dead-code-cleanup`)
1. ~~**storybook.ts 레거시 5심볼**~~ — `buildCharacterBlock`·`buildStorybookPrompt`·`StoryContext`·`CharacterInfo`·`getLevelSpec` 삭제 (`cce92b0`, Explore 전수조사 0 consumer)
2. ~~**`SPROUT_SPREADS`/`STRONG_SPREADS`**~~ — spreadsBlock.ts 파일째 삭제 (`4279d92`, 라이브 합성=structureBlock arc5+outline20, SPREADS 미참여 확인)
3. ~~**PreviewStory save-to-library 클러스터**~~ — showSaveModal·handleSaveToDatabase·handleSaveClick·Save다이얼로그 삭제 (`88f80ee`, handleSaveClick 호출 0건). ※ Edit 다이얼로그(제목/작가)는 LIVE라 보존
4. ~~**StoryStudio showPaymentPrompt 죽은 결제모달**~~ — Model C로 도달불가(setShowPaymentPrompt(true) 0건), 삭제 (`27ab651`)

### 남은 항목 / 정정
- **`.backups/`** — `CLAUDE 2.md` 백업 보관 (필요 시 복원 가능)
- ⚠️ **`UploadPortraitResult`** — cleanup 후보 **아님**. **LIVE 확인**(CharacterImageSelection이 `uploadPortraitToStorage` 실사용). 기존 리스트 오류였음 → 제외
- **edge function `any` 4곳** (`generate-images`·`generate-page-image`·`generate-preview-pages`·`generate-character-images`) — Gemini 응답 파싱. 재배포+외부API 리타이핑 위험으로 **보류**
- **stray `src/pages/StoryStudio 2.tsx`** — 에디터 중복본(untracked, import 0건). 삭제 권장 (미결정)

### Cleanup 안전 룰
- 별도 브랜치 (`chore/cleanup-after-sprint2`)
- 한 항목씩 commit
- 빌드 + 풀이 검증 후 main 머지
- 망쳐도 브랜치 버리면 됨 (격리)

---

## 🚀 Pre-flight Checklist

### Sprint 시작 전
- [ ] CLAUDE.md 최신 상태 확인 (이 파일)
- [ ] `git status` 확인 (working tree clean)
- [ ] `git pull origin main` (최신 반영)
- [ ] 새 브랜치 따기 (`feat/`, `fix/`, `chore/`, `refactor/`)
- [ ] 관련 코드 read + 진단 (수정 전)

### Sprint 작업 중
- [ ] Step별 분리 (한 commit = 한 논리적 단위)
- [ ] 보너스 발견은 별도 브랜치 (같이 안 고침)
- [ ] `npm run build` 통과 (각 step 후)
- [ ] 보호 영역 무수정 확인

### Sprint 완료 시
- [ ] **`docs/BACKLOG.md` 갱신** ⭐ (완료 항목 줄 삭제/상태 갱신, 새 결정 추가 — 안 하면 stale). "남은 작업"의 단일 소스.
- [ ] **CLAUDE.md 업데이트** ⭐ (Living Document 룰)
  - Sprint 진행 현황 ✅ 추가
  - 신규 파일/디렉토리 명시
  - Known Bugs (새로 발견/해결)
  - 누적 Cleanup 리스트 추가
- [ ] commit 메시지 짧고 명확 (Conventional Commits)
- [ ] 사용자에게 보고 (변경 파일, diff 요약, 테스트 결과, 배포 명령)
- [ ] 사용자 검수 → main 머지 → deploy

### Sprint 완료 후 (Post-deploy)
- [ ] 풀이 검증 (실제 동화 1권 만들기)
- [ ] validationReport / outlineValidation 로그 확인
- [ ] 사용자 피드백 수집
- [ ] 다음 sprint plan 조정

---

## 📝 CLAUDE.md 자체 업데이트 룰 (Living Document)

**Critical**: 이 파일은 살아있는 문서. 매 sprint 종료 시 반드시 업데이트.

### 업데이트 필요한 섹션

| 섹션 | 업데이트 트리거 |
|---|---|
| **Sprint 진행 현황** | Sprint X.Y 완료 후 ✅ 추가 |
| **Pipeline 아키텍처 / 신규 디렉토리** | 신규 파일/디렉토리 생성 시 |
| **Edge Functions 표** | 함수 추가/변경 시 |
| **Known Bugs** | 새로 발견 / 해결 시 |
| **Critical 이슈 (C1-CN)** | 발견/해결 상태 변경 |
| **누적 Cleanup 리스트** | 보너스 발견 추가 |
| **Sprint 3+4 plan** | 변경/조정 시 |

### 업데이트 흐름

```
Sprint X.Y 작업 완료
  ↓
"Sprint X.Y commit 전 CLAUDE.md 업데이트도 함께" 명시
  ↓
Claude Code CLI에 작업 프롬프트:
"Sprint X.Y 결과를 CLAUDE.md에 반영해줘.
 - 진행 현황 ✅ 추가
 - 신규 파일 명시
 - 새로 발견된 버그/이슈
 - cleanup 항목"
  ↓
사용자 검수
  ↓
같은 commit 또는 별도 commit:
"docs: update CLAUDE.md for Sprint X.Y"
```

### 이 룰을 지키지 않으면

- CLAUDE.md outdated → 다음 작업에 옛 가정
- Claude/Cursor가 잘못된 디렉토리 구조로 작업
- 누적 cleanup 항목 누락 → 기술 부채 증가
- Sprint 결정 사항 잃어버림

---

## 📐 Git Workflow

### 작업 시작
```bash
git checkout main
git pull                                # 최신 상태 확인
git checkout -b [type]/[description]    # 새 브랜치
```

### 브랜치 네이밍

| Prefix | 용도 |
|---|---|
| `fix/` | 버그 수정 |
| `feat/` | 새 기능 |
| `chore/` | 사소한 정리, 문서, 설정 |
| `refactor/` | 동작 변경 없는 리팩터 |
| `docs/` | 문서 (CLAUDE.md 업데이트 등) |

### 커밋 메시지

Conventional Commits 형식 (짧게):
- `fix: phase F 질문 반복 차단`
- `feat: storyAnalyzer for Q&A extraction (Sprint 2.1)`
- `chore: gitignore .backups and supabase/.temp`
- `refactor: split storybook.ts into 12 helper blocks (Sprint 2.5)`
- `docs: update CLAUDE.md for Sprint 3.1`

**메시지 길이**: title 한 줄 (50-72 chars). body 생략 OK (git log로 변경 파일 확인 가능).

### 작업 끝나면 사용자에게 보고

다음 형태로 보고:
1. 변경된 파일 리스트
2. `git diff main` 요약 (주요 변경점)
3. `npm run dev` 또는 함수 호출 테스트 결과
4. (Edge Function 수정 시) 배포 명령 안내 — **본인이 배포 실행 금지**
5. main 머지 명령 안내 — **본인이 머지 금지**

### 절대 금지

- ❌ main 브랜치에 직접 커밋 (단 .gitignore 같은 트리비얼 fix 예외)
- ❌ 본인이 main에 머지 (사용자 검수 후 직접)
- ❌ 브랜치에서 `supabase functions deploy` 실행 (배포는 main 머지 후)
- ❌ 한 브랜치에 여러 버그/기능 섞기

### 진행 중 다른 이슈 발견 시
브랜치 범위 외 이슈는 **"💡 보너스 발견"으로 보고만**. 같은 브랜치에서 같이 고치지 말 것.

---

## 💻 자주 쓰는 명령

```bash
# 개발 서버
npm run dev

# 타입 게이트 — ⚠️ 반드시 `npm run typecheck` (= tsc -p **tsconfig.app.json** = CI와 동일).
#   `npx tsc -p tsconfig.json`은 CI와 다른 설정이라 에러를 놓친다(2026-07-01 사고: 프론트 타입에러가 tsconfig.json을 통과하고 CI만 잡음).
npm run typecheck

# 빌드 (Edge Function 영향 검증) — ⚠️ 이 환경에선 매우 느림(25분+). 타입 게이트는 위 npm run typecheck로.
npm run build

# 순수 로직 유닛 테스트 (Pillar ①~ 도입). vitest는 이 환경에서 hang → node 빌트인 러너 사용
npm test                  # = node --test (모든 *.test.ts, node_modules 제외)
node --test <file>.test.ts # 단일 파일

# Edge Function 배포 (코드 수정 후 필수)
supabase functions deploy <function-name>

# 함수 로그 확인 (실시간)
supabase functions logs <function-name>

# 텍스트 LLM 호출부 일괄 검색 (모델 변경 시 전부 — 수치 말고 grep 결과 기준)
grep -rEn "['\"]gpt-" supabase/functions/

# 이미지 모델 호출부 일괄 검색
grep -rEn "gemini-2\.5-flash-image" supabase/functions/

# 모든 OpenAI 엔드포인트 찾기
grep -rEn "api\.openai\.com" supabase/functions/

# 모든 Gemini 엔드포인트 찾기
grep -rEn "generativelanguage" supabase/functions/

# Pipeline 파일 전체 보기 (Sprint 1+2 결과)
ls -la supabase/functions/_shared/pipeline/

# Storybook helper blocks (Sprint 2.5)
ls -la supabase/functions/_shared/prompts/storybook/

# git status 확인
git status

# 최근 commit history
git log --oneline -10
```

---

## 🎯 제품 결정 우선순위

1. **런칭 품질 + 결제 안정성** (돈 받는 순간 신뢰가 깨지면 끝)
2. **수요 검증 시그널 측정** (전환율, 완주율) — v2 결정 근거
3. **유지보수성 / 코드 품질** (Sprint 2.5 storybook.ts 분리 같은 작업)
4. **미래 예측 작업** — YAGNI, 실제 필요 시점까지 보류

---

## 🎨 이미지 / 스토리 품질 원칙

- **스토리 품질 > 분량**: 아이 답변을 그대로 베끼지 말고 그림책 산문으로 rewrite
- **아이는 "선택자"가 아닌 "공동 저자"**: 힌트는 답변 유형이 아니라 이야기 방향 선택지
- **캐릭터 세계관 일관성**: 동물 캐릭터 → 동물 세계, 사람 캐릭터 → 사람 세계
- **연령별 인지 수준**:
  - 4-6세 (Sprout, 전조작기): 단순 인과, 구체적 사물
  - 6-8세 (Strong, 구체적 조작기): 복잡한 감정 / 도덕 / 갈등 해소
- **이미지**: 병렬 생성 + 점진적 로딩, 3:4 비율, 3 스타일 (3D Pixar / 일본 애니 / Eric Carle 페이퍼콜라주)
- **캐릭터 일관성**: Vision API anchor → 모든 페이지 동일 외형 (Sprint 1.3 핵심)

---

## 📣 마케팅 + 사업

### 마케팅 plan
- **Meta Ads 중심** + 3 페르소나 가설 동시 테스트
- **완전 익명 1회성 플로우** (사주 웹사이트 모델 — 로그인 없음)
- **사용자 데이터 수집**: 결제 후 PDF 페이지의 3문항 인앱 만족도 서베이만

### 사업자 등록
- 신청 완료 (2026-05)
- 다음: 등록증 발급 → Toss Payments 신청 → 통신판매업 신고

---

## 🚫 v2 (검증 후 진행) — MVP 단계에서 작업 금지

- Snaps 실물책 풀필먼트 (210×270mm 세로)
- ~~TTS 내레이션~~ — **V1 읽어주기는 전환 위해 앞당겨 라이브**(2026-06-30, Typecast). v2 잔여 = **질문 음성읽기 + STT**(V2)
- 인스타그램 릴스 마케팅 자동화
- 베타 유저 UGC 시스템

이 항목들과 관련된 코드 변경 요청 들어와도, 본인이 알아서 거부하지 말고 **"v2 작업이라 MVP 단계에서 진행 안 한다고 알고 있는데, 맞나요?"** 형태로 사용자에게 확인 요청.

---

**마지막 업데이트**: 2026-07-01 (ⓐ **이미지 모델 정정** — 코드 확인: 캐릭터·페이지·커버·미리보기 primary가 전부 `BANANA`(gemini-2.5-flash-image), PRO/BANANA_2는 정의만·미사용[preview 503/타임아웃으로 제거]. 구 문서가 PRO=캐릭터·BANANA_2=페이지로 잘못 기재. ⓑ **generate-character-images lazy** 정정(진입 1장+prefetch 1, 3번째는 사용자 클릭 시; 구 "3장 일괄"은 미사용). ⓒ **Voice V2-A 질문읽기 TTS + 비용가드 3겹** main 머지(PR#2·#3, 미배포) — Edge표 generate-tts 갱신. 근거: 코드 직접 확인. ⚠️ V2-A 본격 Sprint 섹션 추가는 후속 동기화 필요.)

> **이전**: 2026-06-30 (세션 대량 변경 동기화 — 라이브 배포·실측 검증된 것: ⓐ **대화 품질**(창작질문 sweep·CROWD 감각발견[표면질문 22/24→0, C4 종결]·힌트 clipHint·R2 본책 산문), ⓑ **전환**(미리보기 텍스트·페이월 카피·이미지 복구 — funnel 발견: 텍스트 전부 무료라 결제가치=삽화), ⓒ **Voice 읽어주기 V1**(Typecast, generate-tts/`_shared/tts/`/story-tts 버킷/PersonaPicker/ReadAloudPlayer, 전환레버). 현재 단계·Edge표·새 Sprint 섹션·v2 섹션 갱신. 우선=전환율. 근거: 코드+git+실측+메모리.)

> **이전**: 2026-06-25 (Model C 흐름 + dead code 정리 동기화)

> **이전**: 2026-06-16 (문서 동기화, 코드 변경 0 — Edge Functions 표 정정(`guided-chat` 삭제·`health-check` 추가), Freemium Q4 미리보기, `IMAGE_GEN_CONCURRENCY=5`, Phase 0·1 현황, cleanup 리스트 정리, falsifiable 수치·라인참조 축소. 근거: 코드 전수 대조 audit.)

> **이전**: 2026-06-09 (Pillar ① 몰입 + ③-core 이미지 일관성 + ②-repair 품질게이트 구현.

> **②-repair**: 품질 게이트 "측정만 하던 극장" → **실제 작동**. 신규 `pageRepair.ts`·`registerChecker.ts`·`copyPasteChecker.ts`. `generate-story-pages` 배포됨. 테스트 32/32.
> **②-prompt**: few-shot 동질화 fix — 단일 "빛+회색고양이" 플롯 → 기법별·다른소재 견본 + "플롯 베끼지 마라" 경고 (`writingRulesBlock.ts`). 모든 책이 같은 플롯으로 수렴하던 문제 해결. 배포됨. (참고: 스펙의 C2.0 outline 모순은 재검증 결과 허위 경보 — 죽은 코드만 cleanup 리스트에 플래그)
> **②-deep**: commitment registry(체호프의 총) — 아이가 만든 요소(mustInclude·인물·장소) 도입 + 갈등씨앗이 절정/해결(마지막 1/3)에서 회수 검사 → 미회수 시 repair 게이트 합류. 신규 `pipeline/commitmentRegistry.ts`. `generate-story-pages` 재배포 필요. 테스트 38/38.

이전 기록:
- 2026-06-09 (Pillar ① 몰입 + Pillar ③-core 이미지 일관성 구현. ① = 칭찬 제거·감정도입어 제거·`hintSanitizer.ts`·`openerVariety.ts` (배포 완료). ③-core = `imageGenerationConfig.ts`(3:4 API 강제)·`pageLockSection.ts`(캐릭터 lock 주입)·참조 경고·긍정 프레이밍 (`generate-images` 배포 대기). 신규 모듈 4 + `node:test` 러너(vitest는 이 환경 hang). 설계: `docs/superpowers/specs/2026-06-08-three-pillar-enforcement-design.md`. 플랜: `docs/superpowers/plans/`)

> **이전**: 2026-05-23 (전체 코드베이스 검증 + Tech Stack / Edge Functions / Pipeline / Intent / PortraitAppearance schema 정정)
**다음 업데이트 예정**: Sprint 3.3 후속 검증 후 (감정 질문 0건 + 답변 narrative 변환 + 힌트 일치)
