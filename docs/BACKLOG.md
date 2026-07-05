# BACKLOG — 남은 작업 (단일 소스)

> **이 파일 = "남은 일"의 유일 소스.** 완료된 것은 여기서 삭제하고 git/`history/SPRINT-LOG.md`로 보낸다. finishing 단계에서 수동 갱신(자동 아님).
> 각 항목의 **`[확인법]`** = 비개발자도 10초에 대조(믿지 말고 확인).
> **마지막 전수검증: 2026-07-04** (코드 grep 대조로 done/not-done 분리). 우선순위 렌즈 = **전환율**.

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **법정 페이지** (개인정보처리방침·이용약관) — 없으면 판매 불가. **무의존·반나절**. `[확인법]` `ls src/pages/ | grep -iE "privacy|terms"` → 없음(2026-07-04).
- [ ] **Toss 실결제** (Phase 3D) — 현재 **mock**(`handleInlinePay` 4곳, Toss SDK 0)을 실결제로. `[대기]` 사업자 등록증 발급.
- [ ] **TTS Phase3D 하드닝** (책읽기=유료 경로 verify_jwt + 결제검증) — 유료 음성 무단호출 방지. `[확인법]` `grep -A1 generate-tts supabase/config.toml` → verify_jwt=false(2026-07-04). (질문TTS 비용가드는 완료.)

## 🟡 전환율 레버 (최우선 직결)

- [ ] **companion-native 롤아웃 결정** ⭐ — 선택형 스토리 게임 대화(PR#52 머지, **flag-gated `COMPANION_CHAT` Sprout-first**). 배선 완료(`companionFlag.ts`·`featureFlags.ts`·StoryStudio). 품질 하드닝 1(PR#61 머지): 차트 10/10 + verbatim 계약 + D9 비트별 폴백. 하드닝 2(PR#62 머지): 첫버블 인과+감정 · 질문↔카드 결합 · 탈취조 · 위기 테마적응 등 — **judge 재실측 7.4/10 Gate B PASS**(직전 4.9, 취조탈출 3.7→9.0). 하드닝 3(judge 잔존+웹 실측 후속, `fix/companion-round3`): say 직전답 반영 검증 · value 완결 행동구(명사단독 "손전등" 차단) · 위기해소 명시 강제 · themeAnchor 주입(보물상자 누출) · 개그 다양화 · 채팅버블=display/API=value 분리(apiText). 하드닝 4(웹 실측 스크린샷 후속, `fix/companion-round4`): 물음표 단일성 검증 · display 완결구 계약(4~6글자 리밋 폐지 — 끊긴 힌트 원인) · helper 카드 선반영 검증 · 버블 서사 규칙 · 예시 복붙 전역 금지 · 장난=위기 인과. 변주 시드 구현(`feat/companion-variation-seed`, ADR-0003): 재플레이마다 배경·목표·조력자 조합 변주 + Q1 역파생 계약. 팔레트 4-6세 개편(어휘·위기 인과·목표 스키마, `chore/companion-palette-4to6`). judge 3차 **7.64/10 — flag ON 타당 판정**(choice→consequence 6.83→8.73, magic 격차 소멸, 시드·팔레트 결정론 검증). Round 5 마감(`fix/companion-round5-final`, ADR-0004): 동료(단짝) 대등 톤 · 거짓 인과 방지 · display 질문 호응 · 완주 멘트 아이 호명 · 반짝 앵무새 5곳 제거 · JOKE_HINT 시드 로테이션 · 의성어 다양화. **남은 것 = PR #65·#66·round5 머지 + 재배포 → flag ON.** 다음 트랙: Strong 설계(확정: 3택-only·Q4 미리보기·동료 톤·15비트). 보류: B안(위기 소품 선반영)은 위기1 구조 제약으로 실측 부족 시 위기2 한정 파일럿만(ADR-0003). ⚠️ flag ON 이후 팔레트 문자열 변경 = 진행형 세션 마이그레이션 이슈(구 goal 매칭 실패 → 시드 0 폴백, fail-safe지만 세트가 중간에 바뀜) — ON 전에만 자유 변경. 잔여 리스크: D6 정렬 멱등 테스트 일부(에러 경로 한정 — pairs 빌더는 lib 추출+테스트 완료) · choices 음성 미지원(Voice V2 전 중간단계로 choices TTS 검토) · R4 행동어미 검사는 휴리스틱 1차 방어(잔여: 동사 없는 2어절+어미우연일치). `[확인법]` `grep -rln companionFlag src/`.
- [ ] **로딩 속도 (3~4분 대기 단축)** — 완주 직전 이탈 방지. `[문서]` 미착수.
- [ ] **STT (음성 답변)** — 4-6세 혼자 완주. Voice V2 다음 라운드, 유아 발음 인식률 검증 후. (질문 읽어주기 TTS는 라이브.)

## 🟢 대화·이야기 품질

- [~] **동화책 생성(질문+답→20p) v2** ⭐⭐ — flag `STORY_GEN_V2` **ON**, Phase A/B/C 머지·라이브. judge ~4.2→4.3. **진행 중 병목**: ① 측정 신뢰도 확정(judge σ·루브릭 표류) ② Writer 순응도(outline 안 따름) ③ conflict 구체성 강제 검증기 갭. **다음** = 측정 신뢰 확정 → 데이터가 지목하는 것. 상세: `docs/superpowers/plans/2026-07-03-*`.
  - v2 ON 후속(defer, regression 무): B7(commitment→storySpine 권위)·B8(홀수 hook)·tool schema v2 분기. 프로브 실측 후 판단.
- [ ] **대화엔진 P1 (companion-native 실측 후 재평가)** — ① 질문 표면 반복 잔존(form 로테이션이 formId는 돌리나 "choice/want" 표면 문장 수렴). ② coveredIntents 결정론 신호 재설계. ③ 세계관 규칙(부분 themePalette). **companion-native가 이 중 일부를 대체할 수 있어, 롤아웃 실측 후 재평가.**
- [ ] **R1 구조화 엔티티 태깅 (조건부 파킹)** — 아이 답을 장소/사물/인물 타입 분류해 주입. 지금 안 함 = LLM 추출 리스크·지연·한국어 휴리스틱 취약. **게이트 = redesign A/B 실측**: 원문 주입만으로 답 활용·인과가 안 풀리면 추가.
- [ ] **M4** client previousQuestions 일관화 (hints strip vs questions raw 비대칭). `[문서]` 파킹.
- [ ] **M5 잔여** 본편 글(인접중복·중간사건·절정펀치·6차원·Caldecott). `[코드확인]` R2 telling은 done, 나머지 파킹.
- [ ] **M6** 12칸 감정 팔레트(장면 감정·색 일관성). `[문서]` 파킹.
- [ ] **full-book LLM-judge (품질 C)** — 완성 20p 적대 평가. `[문서]` 파킹(결제 후 영역 = 전환 우선순위와 안 맞음).

## 🟣 이미지 일관성 (Pillar ③ 남은)

- [ ] **C3.3 사이드 인물 전용 portrait** — 조연도 페이지마다 일관. `[코드확인]` 미배선. 플랜: `plans/2026-06-09-pillar3-sidechars-prompt.md`.
- [ ] **C3.5 world 이미지 앵커** — 배경·세계 일관. `[코드확인]` 미배선.
- [ ] **appearance CHARACTER LOCK 재배선** — 주인공 텍스트 잠금 활성화(현재 참조이미지만). 메모리 `appearance-lock-inactive`. `[확인법]` `grep -rn "appearance:" src/`(주입 0건).

## ⚪ 후속 (character portrait)

- [ ] **character-portrait 후속 3건** (메모리 `character-portrait-followups`): ① spec "초상=커버" 문구 정정(실제 커버=첫 페이지) ② 죽은 `hasPaid` 경로 정리 ③ 미리보기 `getPreviewReferenceImageUrl` ref-우선(mutation 취약 제거).

## ⏸️ 외부 승인 대기 (손 못 댐)

- [ ] **카카오 3B-2** (로그인 linkIdentity/OAuth + 결제게이트 재설계 + 공유) — 로그인 마찰↓ + 바이럴. `[대기]` 비즈심사. 플랜: `plans/2026-06-23-phase3b2-kakao-paywall.md`.

## 🔵 포스트-카카오 대형 (지금 착수 금지)

- [ ] **프롬프트 몰입도 최적화** — 대화·서사 몰입(critical path). 메모리 `post-kakao-roadmap`.
- [ ] **UI 전면 개편** (디자인 시스템 + 에이전트). 메모리 `design-overhaul-planned`. **지금 폴리시 과투자 금지.**

## 🧹 cleanup / Known Bugs (런칭 후)

- [ ] **cross-turn 중복 힌트 dedup** — in-turn만 해결됨(distinct-pair). 이전 힌트 텍스트 기반 cross-turn dedup은 client plumbing 필요.
- [ ] **책장 in-progress 중복 생성 레이스 (R8)** — `getOrCreateInProgressStory`(`storyPersistence.ts:23`)가 SELECT→INSERT check-then-act(TOCTOU)인데 DB엔 일반 인덱스만(`idx_stories_profile_status`, UNIQUE 아님) → 동시호출(StrictMode·더블탭·빠른 재렌더) 시 in-progress row **중복 생성 가능**. 영향=DB 찌꺼기 + `markInProgressPaid`가 limit 없이 전 in-progress를 paid 표시(단 `completeStory`는 id 타겟이라 완성책 자체는 정상). 나머지 쓰기 5개는 전부 `update().eq('id')`라 멱등. 수정안=부분 유니크 인덱스(`... WHERE status='in-progress'`)+insert 실패 graceful, 또는 atomic upsert/클라 단일비행. `[확인법]` `grep -rn UNIQUE supabase/migrations/` → in-progress 유니크 없음(2026-07-04). pre-existing·전환 우선순위 밖·companion 작업과 무관.
- [ ] **Strong "이야"→"이야기" 오변환** (Korean tokenization, C2) — prompt 방어만 있음(`buildQuestionUserSupplements`). 런타임 재현 시 재진단.
- [ ] **Strong Q6 진행 차단** (C3) — 결제 게이트(설계 동작)일 가능성 높음(`StoryStudio.tsx` nextQuestion>5 → payment). 실제 차단 재현 시 재진단.
- [ ] **Phase 전환 abrupt** (C5) — `getPhaseTransitionGuide` 방어 존재. 런타임 재현 시 재진단.
- [ ] **Sprout 명령형 답변 복붙** (C1) — "~봐"가 narrative에 복붙. Sprint 2.3 lessonValidator 부분 개선, 잔존.
- [ ] **hint 후속** — `guessHintTypeFromTarget` regex 창작질문 미스, 가정형 hintType 분류, maxChars 상향(UI 버튼폭 확인 후).
- [ ] **hint-theme-v2 후속(경미)** — `formToBinaryHintType` 미사용 export 제거 판단 / `reason` sprout 폴백이 strong 문장(6테마 프로브 후).
- [ ] **`/_design` 임시 페이지 제거** — `src/pages/DesignPreview.tsx` + App.tsx route. 폰트 최종 락 후. 현재 `import.meta.env.DEV` 가드로 프로덕션 미노출(안전). `[확인법]` 파일 아직 존재(2026-07-04).
- [ ] **edge function `any` 4곳** (`generate-images`·`generate-page-image`·`generate-preview-pages`·`generate-character-images`) — Gemini 파싱. 재배포+외부API 리타이핑 위험으로 **보류**.
- [ ] **미머지 브랜치 정리** — `docs/sync-claude-md`·`feat/sprint-3-image-pipeline` 등 stale 브랜치. (design-reviewer는 머지됨.)

### UI 파운데이션 후속 (화면 spec 때)
- [ ] **화면별 UI 개편 spec** — 프리미티브는 됐고 배선/레이아웃 남음: ① StoryStudio 인라인 preview 버블(`:1651-1666`)을 ChatBubble/Mascot로 통일 ② 캐릭터 3단계 ③ PreviewStory 플립북(flip). mobile-first + design-reviewer. DESIGN.md §8.
- [ ] **ChoiceButtons `hoveredIndex` dead state** — set만 되고 read 0. 배선 시 살리거나 제거.
- [ ] **IllustrationPlaceholder "라디얼 키"** — DESIGN.md §7.7 미구현(hatch+장면색만). placeholder라 영향 0.

---

## ✅ 완료 확인 (2026-07-04 정리에서 코드 대조 — 다음 정리 때 이 섹션 삭제)

- **PDF 다운로드** — 배선 완비(`PreviewStory.tsx:781` 호출 + `:1159` 버튼). ✅
- **design-reviewer 에이전트 머지** — `.claude/agents/design-reviewer.md` 존재. ✅
- **stray `StoryStudio 2.tsx` 정리** — 파일 없음. ✅
- **R1 v2 "콜백 예외"** — origin/main story-hints에 "콜백은 예외" 1건 존재(구 경고=stale). ✅
- **조사(generate-animation-music)** — 애니/음악 프롬프트 생성 함수(`buildAnimationMusicSystemPrompt`). **v2 애니메이션 기능용, 현재 메인 플로우 미사용(dormant).** 삭제/유지는 v2 결정 시.
- **문서 운영체계 v1** — PRINCIPLES/WORKFLOW/decisions/kernel 슬림 (PR#53·#54). ✅
- **이전 done**(참고): 질문 TTS+비용가드, 캐릭터 초상 백그라운드화, StoryMemory M1~M3, 창작질문 sweep, CROWD 근본수정, 힌트 clipHint, R2 telling, C4(표면질문 22/24→0), companion-native 배선(PR#52), 하드코딩 칭찬/힌트 이름노출/Phase F 반복/미리보기 끊김/영문 토스트 — 모두 done+머지.
