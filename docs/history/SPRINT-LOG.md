# Sprint 이력 — 2026-07까지 (동결)

> 🔒 **이 파일에는 더 이상 추가하지 않는다.** 새 완료 기록은 한 항목 = 한 파일로
> [`sprint-log/`](sprint-log/README.md)에 만든다 — 맨 위에 끼워 넣는 형식이라 두 브랜치가
> 동시에 항목을 추가하면 **100% 충돌**했기 때문이다(2026-07-31 측정: 최근 11커밋 중 7개가 4번째 줄).

> **성격:** CLAUDE.md kernel에서 옮긴 **완료 이력**이다. "무엇을 언제 했나"의 기록일 뿐 **현재 명세가 아니다.** 현행 상태·남은 일은 [../BACKLOG.md](../BACKLOG.md), 작업 방식은 [../WORKFLOW.md](../WORKFLOW.md)를 본다.

---
## ✅ 2026-07-30 — 사람 게이트 일괄 통과 (QA — 실기기·청음·아이 판정, 편집장)

편집장 실판정으로 **전축 통과**(19:08 보고): companion 산문↔팔레트 대조 · Q10 피날레 순서·낭독 청음 · 모바일 실기기(BGM 볼륨·뮤트 복구·읽어주기 재생 — iOS 무음 수정의 최종 게이트) · iOS 가로모드 스프레드 · 게임 클리어 연타 안전 · **게임 아이 판정(24종·rhythm 첫5초)** · Phase4 파문 청취 2건. 축별 세부는 일괄 판정으로 갈음 — 추후 개별 축 이슈 발견 시 그 축만 BACKLOG로 재유입한다. 이로써 sprout 신뢰성 P1과 게임 24슬롯의 사람 게이트 잔여가 닫혔다(이니셔티브 표 갱신).

---
## ✅ 2026-07-30 — 텍스트 페이월 C안 라이브 + Toss 테스트 결제 완주 E2E (결제 — NOW 1·2 종결)

**페이월 C안**(PR#628, ADR-0019): 마이그레이션(variation_seed+merge_story_pages RPC) 적용 실측 → Edge 5종 배포(paywallText.ts 업로드 확인) → 프런트 76d60259 READY → 라이브 실측: 미결제 요약 p5~ storyText **0건**·무인증 유료범위 **401**(LLM 전 차단)·무료 1-2장 무인증 **200**(절대룰 #6). 미결제 브라우저 sessionStorage 덤프 = 유료 텍스트 0건(확인법 원문).
**Toss 테스트 결제 완주**(CDP 브라우저 자동화, 해외VISA 경로): 결제창→약관→카드폼→승인→`/preview/:id` 복귀 → **20/20장 전문(재유도 배달)·삽화 19/20·sceneSpec 16 영속·payment_status=paid·status=completed·제목 보존**. 위조 paymentKey+새 주문 → **402**(실검증 fail-closed — mock 우회 없음). 실측 스토리 = `E2E 페이월 실측 (삭제용)` 9715ca10(+테스트 계정 e2e-paywall-*@e2etest.littletale.co.kr) — 증빙 보존, 차기 QA 정리 대상 표식.
잔여 참고: 신한 카드사 시뮬레이터는 실카드 검증이라 자동화 불가(해외VISA로 우회) — 국내 카드 경로 육안 1회는 사용자 재량.

---
## ✅ 2026-07-30 — 워크북 잔여 테마 재확정 + Edge 3종 배포 실측 (품질 — NOW 4 AI 몫)

잔여 테마 상충(BACKLOG: friendship·growth ↔ AI 메모리: magic·friendship·nature) 실측 종결 — v5 최종 반영 커밋 `fb45ed4f`의 companionPalette diff 훅 74개를 테마 블록(줄 범위)별로 버킷: adventure·magic·family·growth만 포함, **friendship(2291~2965)·nature(4173~) 0건 = 진짜 잔여**. 검수용 워크북 2종을 현행 팔레트에서 재생성(`~/dev/wonder-words-ai/workbooks-v6/`, 각 160행·편집 ~320칸). Edge 3종(story-questions v192 · chat-summary-titles v136 · generate-preview-pages v106) 2026-07-30 14:52 배포 확인 + 라이브 실측: Q1 friendship 초대 버블이 당일 14:50 머지분(`da0785b9` 초대 질문 아이 이름 삽입)과 일치("봄이도 같이 놀면 백배 더 재밌을 거야") · 힌트 카드 `friendship.play.0` 팔레트 일치 → NOW 3 사람 게이트 선행 해소.

---
## ✅ 2026-07-30 — 미리보기 진행바 정직화 (XP)

파이프라인 실단계(45/55/95)를 소비처가 버리고 20→90 자유 크롤을 돌리던 것 교체 — 실단계=바닥·크롤=구간 천장까지(준비 40/텍스트 54/이미지 90), `PREVIEW_STAGE` 단일 소스 + 드리프트 가드. PR#605 머지. 브라우저 계측 PASS(궤적 20→40→54→90→done, 572샘플 단조) · **음성 대조**: 구 코드에 같은 게이트 → 준비 단계에서 90 주장으로 FAIL(게이트 유효성 실증). 잔여(백로그 등재) = 이미지 구간 크롤이 ~4.8s에 천장 도달 후 90에서 대기하는 "멈춘 것 같은" 체감.

---
## ✅ 2026-07-30 — QA 테스트 데이터 정리 + 브랜치 위생 (운영)

프로덕션 더미 정리: 검증 표식 스토리 **17건**(보안3단계·토스 선배선/E2E·재열람 바이라인·결제복구·에러번역·공유버튼·취소UI·F9 루비 3건 등) + 테스트 계정 1건 삭제(service_role admin API, `story_shares`는 CASCADE). 잔여 = 표식 없는 `새 이야기` 3건(실사용 구분 불가 — 보존) + 다른 세션 진행 중 1건.
브랜치: 머지-미삭제 **491→0**, 미머지 79→40(내용이 main에 이미 있는 39개만 삭제). 재발 방지 = `delete_branch_on_merge`(머지 직후 자동삭제 작동 실증) + push 차단 hook.

---
## ✅ 2026-07-31 — F9 공유 링크 개통 (마케팅 감사 P1)

완성·결제된 책을 읽기 전용 공개 링크(`/s/:token`)로 공유. **감사 원안(RLS 공개 토큰 정책) 기각** — RLS는 행 단위라 컬럼을 못 막아 아이 챗 원문·StoryBible이 함께 샌다. 대신 **읽기 전용 Edge + 서버 화이트리스트**로 필드 선별을 구조가 보장하게 하고 `stories` RLS는 무변경.

PR: 설계 #573 · 백엔드(`story_shares`·`create-share-link`·`shared-story`) #580 · 렌더러 추출 #586 · 뷰어/공유/취소 #593.
편집장 결정: 전체 20p 공개 · 아이 이름 노출 · 무기한+수동취소 · **발급 고지 다이얼로그 없음**(설계 §10에서 철회 — 다시 넣지 말 것).
**프로덕션 실측**: 발급 402/409 게이트 · 조회 200(최상위 5키/pages 3키, PII·프롬프트 유출 0) · `x-robots-tag: noindex` 라이브 확인 · 카톡·페북 스크레이퍼는 robots에서 여전히 Allow(미리보기 카드 보존) · 취소 후 404 · 책 삭제 시 공유 CASCADE.
검수에서 잡힌 것: `vercel.json` JSON 주석(스키마 위반, 배포 차단 위험) · 취소 UI 미배선(orphan) · `functions.invoke` 에러 본문이 `ReadableStream`이라 409 사유 3종이 뭉개짐 — 전부 수정 후 PASS.

---
## ✅ 2026-07-30 — dodge 클리어 피날레 홀드 (게임 축1)

dodge만 통과 프레임 즉시 종료하던 결함 → 1600ms 홀드 + 착지까지 물리 유지 + 홀드 중 FX 억제 (9슬롯 전부) — PR#594 머지 · **프로덕션 라이브 실측 1632ms**(봇 9/9 클리어·착지 상태·콘솔 0). 잔여: pop 엔진 동일 결함(슬롯 0 레거시 — 슬롯 부여 시 수정, 코드 주석 명시).

---
## ✅ 2026-07-30 — CEO 수정 로드맵 T3: 힌트 카드 그림 복원력

프로덕션 "그림 없는 힌트" 진단 — 데이터·에셋·서빙·id 배선 전부 무결 실측, 원인 = img 일회 로드 실패 시 재시도 0회로 영구 글리프 고착. `ChoiceCards`·`SummaryRecall`에 점증 재시도(+성공 전 투명 처리로 깨진 아이콘 은폐, AvatarPortrait 전례) 적용. 브랜치 `fix/choice-card-img-retry`. 실시간(비결정론) 힌트 경로는 companion에 부재 확인(전 힌트 결정론).

---
## ✅ 2026-07-30 — 책장 진행중 탭 DB 소스화 (NEXT 1 ⭐)

DB in-progress 진행분을 "다른 기기에서 만들던 이야기" 카드로 노출 → 채택(adopt) → 기존 이어하기 재사용 — PR#588 머지·라이브 번들 실측. 시드 복원 전략 = ADR-0019. E2E 8/8(시드 정확 역복원·같은 row 자동저장·잔여물 0).

---
## ✅ 2026-07-30 — 백로그 전수 판정 (BKL 감사)

61항목 전수 판정 → 좀비 DONE 14 닫음 · DROP 4 · 중복 병합 4 · BACKLOG를 NOW/NEXT/LATER/DEFER 4층으로 재구성. 판정 근거 = [`docs/audits/2026-07-30-backlog.md`](../audits/2026-07-30-backlog.md) · 닫힌 항목 원문·지식 = [`BACKLOG-ARCHIVE-2026-07-30.md`](BACKLOG-ARCHIVE-2026-07-30.md)

닫힌 것(1줄씩): 랜딩 신뢰 P0(#535) · Storage 열거(#268) · 법정 페이지(`feat/legal-pages-footer`) · 팝업 7종(#508·#509) · 무료 4장 · 실물결제 경로 제거(#282) · async flag 영구화 · spark(#403) · **마이그레이션 배포 알림(이미 구현 — deploy-reminder.yml)** · **에셋 로드맵(카드 823·씬 66 실측)** · **선택 반영 배경 ADR-0014(192파일 실측)** · 게임 P0~P4·R3·R4·셸 ADR-0016 · 게임 24슬롯 코드분 · Experience S6·S8(#563) · 스토리 파이프라인 정합 F1·F2·F3·F6(#558)+F5(#548)·F7(#544)·F8(#552)·F9(실측)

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

### ✅ 2026-07 — companion 저작 + 전환 안정화 + docs OS v2 (완료, main 머지 — BACKLOG에서 이관)

**companion 완전 저작(full-authored)** ⭐ (`abb281f`, ADR-0006) — 챗 턴 LLM 0콜 전환. 팔레트 저작 필드·`renderAuthoredTurn`(`companionTemplates.ts:81`)·플래너/폴백 스택 소멸·`COMPANION_LLM` 양념 플래그. 6테마 저작(시드 에피소드·테마 목소리·29규칙) + 북 연동(완주 산출물 결정론 조립 — 요약·제목·아웃라인·factPack·storyAnalysis, `chat-summary-titles` companionNative 분기, 완주 후 LLM 3콜→0콜, 산문만 LLM 유지, 요약 팝업 즉시). 책=주인공 단독 세계(`bookSafe` 가드) — 요약 4문장·제목 시중문법·비트 시점변환·챗 장치(호명/우리/작별) 유입 차단. 북 시트 6종(`docs/content/companion-book-{theme}.md`)+byte-diff 가드·생성 스크립트, 48경로 전수 스냅샷+챗-북 위기 패리티, 카드 이모지 전수검사(유니코드 denylist·카드쌍 변별 가드). 산문 검수 루프(로컬 하네스 `scripts/gen_book_preview.ts`로 gpt-4o 실생성 — 마법·모험·가족 편집장 승인 65→80, 신규 3테마 75~77, 비트 인과·발견 아크·대사 빈도·4-6세 어휘·beatOverrides 확립). 검증: `companionAuthoredRun.test.ts` 4/4 · 523/523 · typecheck 0 · gpt- 호출부 14 불변. **잔여**(→ BACKLOG): 실플레이 QA · Edge 배포(`chat-summary-titles`·`generate-story-pages`).

**미리보기 이동 차단(세션 quota) 수정** ⭐ (브랜치 `fix/preview-session-quota`) — Q4 티저 base64(~2.4M자) 이중저장이 sessionStorage 5MB 초과 → 제목클릭 `setItem` throw → navigate 미도달(진단·재현). 수정: ① 티저 storage 업로드→https URL(`uploadPreviewCover`) ② 핸드오프 안전쓰기(`sessionHandoff.ts` — 단계 축소·실패 키 removeItem·never-throw) ③ 리뷰 반영(Q4 표지 setItem 가드·레거시 분기 navigate 보장·messages sanitize·업로드 20s 타임아웃). 테스트 13/13. **잔여**(→ BACKLOG): 프로덕션 E2E · Vercel env 정리 · 후속 cleanup 4건.

**docs 운영체계 v2** (Phase 1 PR#93 + Phase 2 PR#94, `c515f5c`) — 커널 Orchestrator 재편(693→211줄, 라우팅 테이블·계약·절대룰만·코드복제표 삭제), `docs/PRODUCT.md` 신설, BACKLOG/WORKFLOW가 상태·절차 인수. `scripts/docs_lint.ts` = CI(`ci.yml`)+pre-commit 게이트(커널 크기·상태문구·ADR 정합·폐지참조·권위스코프·라우팅 링크 실존). Phase 2: ADR frontmatter 단일화+supersede 체인·인덱스 복구, UI-CONSISTENCY-AUDIT 폐지→BACKLOG 흡수, DESIGN as-is 주석 제거(코드가 진실), superpowers 발판 84개 archive 이동. 설계: `docs/superpowers/plans/2026-07-08-docs-os-v2.md`.

**UI·프런트 (2026-07-05 검증분)** — UI 파운데이션(Fonts·paper/ink·모션·Button hero/cute·ProgressStars·Mascot·ChatBubble·ChoiceButtons·IllustrationPlaceholder·`/_design` DEV route) · 랜딩 개편+리파인(hero 카드·초록밴드·WaveDivider·Testimonials) · 캐릭터 퍼널 1·3단계 · StoryStudio polish(부분) · Footer 사업자정보+주소(`89bd9ad`) · v2 shop 숨김(`ENABLE_PHYSICAL_GOODS=false`) · showPraise 제거. 이후 StoryStudio에 ChoiceButtons(`:2093`)·ProgressStars(`:1930`) 배선, PreviewStory paper/ink PAGE_SHELL 토큰 적용.

### ✅ 2026-07 중순 — 골든템플릿 v2 codegen 완결 + 책 조연 배선 (완료, main 머지 — BACKLOG에서 이관)

**companion 골든템플릿 v2 마이그레이션(=codegen) 완결 (2026-07-16)** — 워크북 v1.6-final → 챗(팔레트 `obstaclePlay`·`crisisSingle`·`mids`)+북(`companionBook.ts` isV2 1위기 20p 페이지맵)+프로즈(1위기 재저작)를 6테마×4시드 전량 **원자적 이관**(freeze 불변식: 20p 전부 storyText 필수), main 머지: 6테마 s0 PR#152 · 선택→책 슬롯+adventure/magic s1~3 #153 · family #159 · friendship #160 · growth #161 · nature #168(`97ed1ca` "6테마 전량 완료"). `apply_workbook.ts` 자동화 = defer(YAGNI — 워크북 재편집 라운드 생기면 팔레트→워크북 역동기화 + `*Chat` 열(ADR-0010) 반영 필수).

**책 조연(helper·helpee) B+ 프로덕션 배선 (2026-07-11 머지·배포)** — helper 2번째 참조+락블록(#122, orphan `sideCharacterRegistry.ts` 배선) · helpee 3참조(#124/#126). 초상 1회 생성(`helperPortrait.ts`, `generate-character-images` 재사용)+Vision 외형 추출+등장 페이지 판정(이름포함 OR `appearancePages`). 잔여 = BACKLOG 🟣⭐ 실플레이 QA 3건(helpee 드리프트·하얀 엣지·글자 오염).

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
