# Sprint 이력 (읽기전용 archive)

> **성격:** CLAUDE.md kernel에서 옮긴 **완료 이력**이다. "무엇을 언제 했나"의 기록일 뿐 **현재 명세가 아니다.** 현행 상태·남은 일은 [../BACKLOG.md](../BACKLOG.md), 작업 방식은 [../WORKFLOW.md](../WORKFLOW.md)를 본다.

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
- **Voice 읽어주기 V1** ⭐ — 완성책 페르소나 읽어주기(유료)+미리보기 샘플 티저. Typecast(Free), 5페르소나(할머니/할아버지/엄마/아빠/아이), 연속재생+책장 자동넘김(`turnToPage`)+페르소나 전환 재읽기+다음페이지 prefetch. 신규 `_shared/tts/`·엣지 `generate-tts`(Storage `story-tts` 캐싱)·`PersonaPicker`·`ReadAloudPlayer`. tempo 0.9×5. spec/plan: `docs/superpowers/archive/{specs,plans}/2026-06-{29,30}-voice-readaloud-v1*`.

> 후속/파킹: V2(질문 음성읽기+STT, 지연의식·캐싱X) / full-book judge(C, 만족도단계) / R1 드리프트(StoryMemory semantic callback) / `generate-tts` Phase3D 하드닝(verify_jwt+결제검증). 판단 렌즈=4-6/6-8세 아동+부모+시중책 벤치마크. 메모리: `conversion-priority-decision`·`judge-from-user-perspective`·`storymemory-migration-progress`.

### ⏳ Phase 3B-2 / 3D (대기)
- **3B-2**: 카카오 로그인(linkIdentity/OAuth) + 결제게이트 재설계 + 카카오 공유 — **카카오 비즈심사 대기** (플랜: `docs/superpowers/archive/plans/2026-06-23-phase3b2-kakao-paywall.md`)
- **3D**: Toss 실결제 — 사업자 등록 후. + **법정 페이지**(개인정보처리방침·이용약관) 런칭 필수

---


---

## 📝 kernel 변경 이력 (구 CLAUDE.md 트레일러)

**마지막 업데이트**: 2026-07-01 (ⓐ **이미지 모델 정정** — 코드 확인: 캐릭터·페이지·커버·미리보기 primary가 전부 `BANANA`(gemini-2.5-flash-image), PRO/BANANA_2는 정의만·미사용[preview 503/타임아웃으로 제거]. 구 문서가 PRO=캐릭터·BANANA_2=페이지로 잘못 기재. ⓑ **generate-character-images lazy** 정정(진입 1장+prefetch 1, 3번째는 사용자 클릭 시; 구 "3장 일괄"은 미사용). ⓒ **Voice V2-A 질문읽기 TTS + 비용가드 3겹** main 머지(PR#2·#3, 미배포) — Edge표 generate-tts 갱신. 근거: 코드 직접 확인. ⚠️ V2-A 본격 Sprint 섹션 추가는 후속 동기화 필요.)

> **이전**: 2026-06-30 (세션 대량 변경 동기화 — 라이브 배포·실측 검증된 것: ⓐ **대화 품질**(창작질문 sweep·CROWD 감각발견[표면질문 22/24→0, C4 종결]·힌트 clipHint·R2 본책 산문), ⓑ **전환**(미리보기 텍스트·페이월 카피·이미지 복구 — funnel 발견: 텍스트 전부 무료라 결제가치=삽화), ⓒ **Voice 읽어주기 V1**(Typecast, generate-tts/`_shared/tts/`/story-tts 버킷/PersonaPicker/ReadAloudPlayer, 전환레버). 현재 단계·Edge표·새 Sprint 섹션·v2 섹션 갱신. 우선=전환율. 근거: 코드+git+실측+메모리.)

> **이전**: 2026-06-25 (Model C 흐름 + dead code 정리 동기화)

> **이전**: 2026-06-16 (문서 동기화, 코드 변경 0 — Edge Functions 표 정정(`guided-chat` 삭제·`health-check` 추가), Freemium Q4 미리보기, `IMAGE_GEN_CONCURRENCY=5`, Phase 0·1 현황, cleanup 리스트 정리, falsifiable 수치·라인참조 축소. 근거: 코드 전수 대조 audit.)

> **이전**: 2026-06-09 (Pillar ① 몰입 + ③-core 이미지 일관성 + ②-repair 품질게이트 구현.

> **②-repair**: 품질 게이트 "측정만 하던 극장" → **실제 작동**. 신규 `pageRepair.ts`·`registerChecker.ts`·`copyPasteChecker.ts`. `generate-story-pages` 배포됨. 테스트 32/32.
> **②-prompt**: few-shot 동질화 fix — 단일 "빛+회색고양이" 플롯 → 기법별·다른소재 견본 + "플롯 베끼지 마라" 경고 (`writingRulesBlock.ts`). 모든 책이 같은 플롯으로 수렴하던 문제 해결. 배포됨. (참고: 스펙의 C2.0 outline 모순은 재검증 결과 허위 경보 — 죽은 코드만 cleanup 리스트에 플래그)
> **②-deep**: commitment registry(체호프의 총) — 아이가 만든 요소(mustInclude·인물·장소) 도입 + 갈등씨앗이 절정/해결(마지막 1/3)에서 회수 검사 → 미회수 시 repair 게이트 합류. 신규 `pipeline/commitmentRegistry.ts`. `generate-story-pages` 재배포 필요. 테스트 38/38.

이전 기록:
- 2026-06-09 (Pillar ① 몰입 + Pillar ③-core 이미지 일관성 구현. ① = 칭찬 제거·감정도입어 제거·`hintSanitizer.ts`·`openerVariety.ts` (배포 완료). ③-core = `imageGenerationConfig.ts`(3:4 API 강제)·`pageLockSection.ts`(캐릭터 lock 주입)·참조 경고·긍정 프레이밍 (`generate-images` 배포 대기). 신규 모듈 4 + `node:test` 러너(vitest는 이 환경 hang). 설계: `docs/superpowers/archive/specs/2026-06-08-three-pillar-enforcement-design.md`. 플랜: `docs/superpowers/archive/plans/`)

> **이전**: 2026-05-23 (전체 코드베이스 검증 + Tech Stack / Edge Functions / Pipeline / Intent / PortraitAppearance schema 정정)
**다음 업데이트 예정**: Sprint 3.3 후속 검증 후 (감정 질문 0건 + 답변 narrative 변환 + 힌트 일치)
