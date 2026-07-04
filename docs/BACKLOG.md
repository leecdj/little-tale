# BACKLOG — 결정했지만 안 한 것 (단일 소스)

> **이 파일이 "남은 작업"의 유일 소스다.** CLAUDE.md·메모리·specs에 흩어진 "파킹/후속/deferred/다음"을 여기로 모은다. 매번 전수조사 대신 이 파일을 본다.
>
> ⚠️ **자동 갱신 아님.** 각 기능의 **finishing 단계에서 수동으로** 완료 줄을 삭제하거나 상태를 갱신한다. 안 하면 stale(오늘 "M2 다음"이 실은 done이던 것처럼). 새로 결정된 작업도 여기 한 줄 추가.
>
> 각 항목엔 **`[확인법]`** — 비개발자도 10초에 대조(믿지 말고 확인, `non-dev-tech-lead` 원칙).
>
> **마지막 전수검증: 2026-07-01** (코드 grep 기준). 우선순위 렌즈 = **전환율**(`conversion-priority-decision`).

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **법정 페이지** (개인정보처리방침·이용약관) — 런칭 법적 요건, 없으면 판매 불가. **무의존·반나절**. `[확인법]` `ls src/pages/ | grep -iE "privacy|terms"` → 없음(2026-07-01).
- [ ] **Toss 실결제** (Phase 3D) — 현재 mock 결제(`handleInlinePay`)를 실결제로. `[대기]` 사업자 등록증 발급. `[확인법]` `grep -rn "toss\|Toss" src/` .
- [ ] **TTS Phase3D 하드닝** (책읽기=유료 경로 verify_jwt + 결제검증) — 유료 음성 무단호출 방지. (질문TTS 비용가드는 2026-07-01 완료). `[확인법]` `grep -rn "verify_jwt" supabase/config.toml`(generate-tts=현재 없음/false).

## 🟡 전환율 레버 (지금 최우선순위 직결)

- [ ] **로딩 속도 (3~4분 대기 단축)** — 완주 직전 이탈 방지, funnel 마지막 약한 레버. `[문서]` 미착수.
- [ ] **STT (음성 답변)** — 4-6세가 혼자 완주(음성 질문+답변). Voice V2 다음 라운드, **유아 발음 인식률 검증 후**. 질문 읽어주기(TTS)는 2026-07-01 라이브.

## 🟢 대화·이야기 품질 (제품 본질=몰입)

- [~] **R1 enrichment (semantic callback)** ⭐ = StoryMemory 진짜 "다음". 질문이 앞서 나온 **장소·약속을 실제 회수·콜백** → "AI가 내 이야기를 기억한다" 몰입. **착수됨(`feat/dialogue-engine`, 2026-07-02)** — design-reviewer가 (c) json_object 무너뜨림 → **입력 강화 메커니즘**으로 선회(edge가 previousAnswers[아이 답 원문]로 StoryMemory 결정론 빌드 → 질문·힌트 동적부 주입, 출력 무변경). 이게 R1의 **결정론 부분**을 전달. `[확인법]` `ls docs/superpowers/specs/2026-07-02-dialogue-engine-redesign-design.md`. (StoryMemory M1~M3 토대 done+머지.)
- [ ] **구조화 엔티티 태깅 (R1 후속, 조건부)** — 아이 답을 장소/사물/인물로 **타입 분류**해 주입(현 redesign v3는 답 원문 문장만 주입, 타입 미분류). 지금 안 하는 이유 = LLM 추출(design-reviewer가 무너뜨린 json 리스크)·별도 콜(무료구간 지연)·취약 한국어 휴리스틱(2차 재패스: `extractKeywordsFromAnswer`는 엔티티 추출기 아님=길이정렬 잡음). **판단 게이트 = redesign A/B 실측**: 원문 주입만으로 문제 4·5(답 활용·인과)가 안 풀리면 경량 결정론 태깅 추가. `[문서]` 조건부 파킹(2026-07-02).
- [ ] **대화엔진 P1 (redesign 후속)** — ① **질문 표면 반복(문제1) 잔존** — hint-theme-v2 §C 형식 로테이션 배포·실측: 테마드리프트/이름깨짐/C4는 해결됐으나 **표면 반복은 잔존**(가족/튼튼 실측: "~하고 싶었을까/만들고 싶었을까"가 15개 중 ~7, Q8≈Q9, "무슨 생각" 재출현). form 로테이션이 formId는 돌리나 "choice/want" **표면 문장이 수렴**. openerVariety→B→form로테이션 3번 시도 후 잔존 = **표면 다양성 검증(#1-v2)** 별도 필요(수확체감, 우선순위 낮음). ② **coveredIntents 결정론 신호** — 2차 재패스: 라이브 로테이션은 "권장 intent"지 "실제 소진" 아님·phase 오프셋 → 재설계 필요. ③ **#15 세계관 규칙** → 부분적으로 themePalette가 다룸. `[문서]` book-gen 후.
- [~] **동화책 생성(질문+답→20p) 전면 개선** ⭐⭐ — flag `STORY_GEN_V2` = **ON 확정**(2026-07-03, chat-summary 응답에 storySpine·childElements·pageRole 존재로 검증. `[확인법]` scratchpad flagcheck 또는 응답 factPack). **Phase A/B/C 전부 머지·배포·라이브**: 뼈대배선(C1)·구체 storySpine 발명(C2)·few-shot 장면교육(C3a) + Phase B 구조(pageRole 결정론·검증기 7종·repair 게이트). judge 측정 ~4.2→4.3. ⚠️ **측정 신뢰도 검증 중**(judge σ·루브릭 9→12 표류 — "3.7→4.3"이 진짜인지 미확정). **진짜 병목(독립 검증 2에이전트 2026-07-03)**: ① Writer가 outline 안 따름(순응도) ② conflict 추상인데 강제 검증기 없음(갭) ③ 측정 불신. **계층형 파이프라인=오답**(이미 Planner(summary 설계도)/Writer 2단, 구조 다 켜짐). **다음**: 측정 신뢰 확정(σ·best-of-N 천장) → 데이터가 지목하는 것(압축=순응도 / best-of-N 선택 / conflict 구체성 검증기). 상세: 이 세션.
  - **v2 ON 품질 후속(defer, regression 무)**: B7(commitment conflictResolved→storySpine 권위 — 현재 상보적이라 스킵)·B8(홀수 hook 전환 — 라이브 validator 건드림)·create_storybook tool schema v2 분기(pages.items에 additionalProperties:false 없어 런타임 무해, 시스템프롬프트 outline 렌더가 이미 전달). 프로브 실측 후 필요성 판단.
- [ ] **M4** client previousQuestions 일관화 (hints strip vs questions raw 비대칭). 질문↔힌트 미세 정합성. `[문서]` 파킹.
- [ ] **M5 잔여** 본편 글 (인접중복·중간사건·절정펀치·6차원 일관성·Caldecott). 20p 서사 품질. `[코드확인]` R2 telling은 done(`lessonValidator.ts`), 나머지 파킹.
- [ ] **M6** 12칸 감정 팔레트 — 장면 감정·색 일관성. `[문서]` 파킹.
- [ ] **full-book LLM-judge (품질 C)** — 완성 20p를 아이 독자 경험으로 적대 평가 → 만족도·환불방지·재구매. `[문서]` 파킹(결제 후 영역 = 전환 우선순위와 안 맞음).

## 🟣 이미지 일관성 (Pillar ③ 남은 + 보너스)

- [ ] **C3.3 사이드 인물 전용 portrait** — 조연도 페이지마다 일관. `[코드확인]` 미배선(2026-07-01). 플랜: `docs/superpowers/plans/2026-06-09-pillar3-sidechars-prompt.md`.
- [ ] **C3.5 world 이미지 앵커** — 배경·세계 일관. `[코드확인]` 미배선.
- [ ] **appearance CHARACTER LOCK 재배선** — 주인공 텍스트 잠금 활성화(현재 참조이미지만). 메모리 `appearance-lock-inactive`. `[확인법]` `grep -rn "appearance:" src/`(주입 0건).

## ⚪ 이번 세션 후속 (character portrait / voice)

- [ ] **character-portrait 후속 3건** (메모리 `character-portrait-followups`): ① spec의 "초상=커버" 문구 정정(실제 커버=첫 페이지) ② 죽은 `hasPaid` 경로 정리 ③ 미리보기 `getPreviewReferenceImageUrl`을 ref-우선으로(mutation 취약 제거).
- [ ] **PDF 다운로드 UI 배선 확인** — `[코드확인]` 모듈 있음(`src/lib/generateStoryPdf.ts`), 완료화면 버튼 연결 재확인.

## ⏸️ 외부 승인 대기 (손 못 댐)

- [ ] **카카오 3B-2** (로그인 linkIdentity/OAuth + 결제게이트 재설계 + 카카오 공유) — 로그인 마찰↓ + 바이럴. `[대기]` 비즈심사. `[확인법]` `grep -rln "kakao" src/`(없음). 플랜: `2026-06-23-phase3b2-kakao-paywall.md`.

## 🔵 포스트-카카오 대형 (지금 착수 금지)

- [ ] **프롬프트 몰입도 최적화** — 대화·서사 몰입(critical path). 카카오 후. 메모리 `post-kakao-roadmap`.
- [ ] **UI 전면 개편** (디자인 시스템 + 디자인 에이전트 + md). 카카오 후. 메모리 `design-overhaul-planned`. **지금 디자인 폴리시 과투자 금지.**

## 🧹 cleanup / Known Bugs (런칭 후)

- [ ] **cross-turn 중복 힌트 dedup** (in-turn만 해결됨). 힌트 반복 방지.
- [ ] **Strong "이야"→"이야기" 오변환** (Korean tokenization). prompt 방어만 있음, 재현 시 재진단.
- [ ] **hint 후속**: `guessHintTypeFromTarget` regex가 창작질문 미스(answer 폴백), 가정형 hintType 분류, maxChars 상향(UI 버튼폭 확인 후).
- [ ] **cleanup**: `.backups/`, edge function `any` 4곳(Gemini 파싱, 재배포 위험으로 보류), `docs/sync-claude-md`·`feat/sprint-3-image-pipeline` 미머지 브랜치 정리.
- [ ] **hint-theme-v2 후속(경미)**: ① `questionForms.ts` `formToBinaryHintType` 미사용 export(향후 브릿지용, 테스트만) — 필요없으면 제거 ② `reason` 형식 sprout 폴백이 strong 문장 사용(경계선) — 6테마 프로브 실측 후 sprout 전용 폴백 추가 판단. `[코드확인]` `2026-07-02-hint-theme-v2.md`.
- [ ] **design-reviewer 브랜치 머지** (`chore/design-reviewer-agent`, `.claude/` 파일이라 배포영향 0).

### UI 파운데이션 후속 (2026-07-01, reviewer PASS 시 기록)
- [ ] **`/_design` 임시 페이지 제거** — 폰트 최종 락 후 `src/pages/DesignPreview.tsx` + App.tsx route 삭제. 지금은 `import.meta.env.DEV` 가드로 프로덕션 미노출(안전). [확인법] 프로덕션 빌드에서 `/_design`이 NotFound.
- [ ] **화면별 UI 개편 spec (파운데이션 위)** — 프리미티브는 됐고 *배선/레이아웃*이 남음: ① StoryStudio 대화(ChatBubble 라이브지만 인라인 preview 버블 `:1651-1666`은 여전히 "Little Tale"+MessageCircle → ChatBubble/Mascot로 통일, ChoiceButtons 배선), ② 캐릭터 3단계, ③ PreviewStory 플립북(flip 전환). 각 mobile-first + design-reviewer + 시각확인. DESIGN.md §8.
- [ ] **ChoiceButtons `hoveredIndex` dead state 정리** — set만 되고 read 0(pre-existing). 배선 시 hover 효과로 살리거나 제거.
- [ ] **IllustrationPlaceholder "라디얼 키"** — DESIGN.md §7.7의 radial 키 미구현(hatch+장면색만). placeholder라 영향 0, 화면 spec 때.
- [ ] ⚠️ **R1 v2 "콜백 예외"(`9431605`)가 origin/main에 없음** — 메모리엔 "머지·라이브"지만 실제 origin/main 미반영. `feat/r1-enrichment` 브랜치/PR#9 상태 확인해 재머지 필요. [확인법] `git show origin/main:supabase/functions/story-hints/index.ts | grep "콜백은 예외"`.

---

## ✅ 최근 완료 (참고 — 다음 전수검증 때 정리)

- 질문 읽어주기(TTS) Chirp3-HD-Leda + 비용가드 3겹 (2026-07-01, 라이브)
- 캐릭터 초상 백그라운드화 (온보딩 대기 제거, PR#7, 라이브)
- CLAUDE.md 이미지 모델 정정 (전부 BANANA)
- StoryMemory M1~M3, 창작질문 sweep, CROWD 근본수정, 힌트 clipHint, R2 telling — 모두 done+머지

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


## 🔍 조사 TODO (kernel 이관)

- **generate-animation-music 용도 확인 필요** — 음악 생성 Edge Function, 현재 용도·사용처 미확인.
