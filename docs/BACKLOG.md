# BACKLOG — 남은 작업 (단일 소스)

> **이 파일 = "남은 일"의 유일 소스.** 완료된 것은 여기서 삭제하고 git/`history/SPRINT-LOG.md`로 보낸다. finishing 단계에서 수동 갱신(자동 아님).
> 각 항목의 **`[확인법]`** = 비개발자도 10초에 대조(믿지 말고 확인).
> **마지막 전수검증: 2026-07-05** (코드 grep·파일 read 대조). 우선순위 렌즈 = **전환율**.
> **영속 문서는 untracked 파일(`.superpowers/sdd/`)을 참조하지 않는다 — 새 클론에 없다.**

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **법정 페이지** (개인정보처리방침·이용약관) — 없으면 판매 불가. **무의존·반나절**. `[확인법]` `ls src/pages/ | grep -iE "privacy|terms"` → 없음(2026-07-05). App route도 없음.
- [ ] **Toss 실결제** (Phase 3D) — 현재 **mock**(`handleInlinePay` 4곳, Toss SDK 0)을 실결제로. `[대기]` 사업자 등록증 발급.
- [ ] **TTS Phase3D 하드닝** (책읽기=유료 경로 verify_jwt + 결제검증) — 유료 음성 무단호출 방지. `[확인법]` `grep -A1 generate-tts supabase/config.toml` → verify_jwt=false(2026-07-05). (질문TTS 비용가드는 완료.)

## 🟡 전환율 레버 (최우선 직결)

- [~] **미리보기 이동 차단(세션 quota) 수정** ⭐ — Q4 티저 base64(~2.4M자, 측정) 이중 저장이 sessionStorage 5MB 초과 → 제목 클릭 핸들러 setItem throw → navigate 미도달(2026-07-08 진단·재현). **수정 완료(브랜치 `fix/preview-session-quota`)**: ① 티저 storage 업로드→https URL(`uploadPreviewCover`) ② 핸드오프 안전쓰기(`sessionHandoff.ts` — 단계 축소·실패 키 removeItem·never-throw) ③ 리뷰 반영(Q4 표지 setItem 가드·레거시 분기 navigate 보장·DB/localStorage 자동저장 messages sanitize·업로드 20s 타임아웃). 테스트 13종. **머지 완료(main). 잔여 = 프로덕션 E2E · Vercel env 정리(VITE_SUPABASE_* 누락, .env.local 빈값 pull 사고)**. 후속(cleanup행): visualAnchor strip 3중복 통합(''/undefined 발산), 업로드 재시도 코어 uploadPortrait와 공용화, 티저 업로드 백그라운드화(표시 1~3초 단축), generate-images가 URL 직접 반환(edge 배포 필요). `[확인법]` `node --test src/lib/sessionHandoff.test.ts`.

- [~] **companion 완전 저작(full-authored) 라운드** ⭐ — 챗 턴 LLM 0콜 전환(ADR-0006). **구조 라운드 완료**(브랜치 `feat/companion-full-authored`: 팔레트 저작 필드·renderAuthoredTurn·플래너/폴백 스택 소멸·`COMPANION_LLM` 양념 플래그·전수 스냅샷 테스트·마법 파일럿 저작+시트). **6테마 저작 완료(2026-07-08, 시드 에피소드·테마 목소리·29규칙)**. **북 연동 구조 라운드 완료(2026-07-08)**: 완주 산출물(요약·제목·아웃라인20·factPack·storyAnalysis)도 결정론 조립 전환 — `chat-summary-titles` companionNative 분기, 완주 후 LLM 3콜→0콜(산문만 LLM 유지), 요약 팝업 즉시. 마법 테마 북 콘텐츠 저작(요약8·제목24·도입8·결말8)+루브릭 가드, 북 시트 6종(`docs/content/companion-book-{theme}.md`)+byte-diff 가드+생성 스크립트, 48경로 전수 스냅샷+챗-북 위기 패리티 테스트, josa-aware 이름 토큰. **편집장 정정 반영(2026-07-08 2차)**: 책=주인공 단독 세계(아이는 표지 작가명만) — 요약 4문장·제목 시중문법 재저작·비트 시점 변환·챗 장치(호명/우리/네 덕분/작별) 유입 차단 `bookSafe`+가드(spec §0). 점검 4 완료: ② 미리보기 결말 노출 버그 수정(잠금 상시화+재열람 payment_status 판정+setPaid 결제기록) ① childName zod 편입+async 플로우 누락 수정 ③ 제목 체인 감사 클린(+삭제 id 재열람 UX 수정) ④ 구 LLM 경로 companion 우회(분석·요약 tool call·beat-enrich). **진행: 마법 북 시트 편집장 승인 · adventure/family 북 저작 완료 · 산문 검수 루프 완료(로컬 하네스 `scripts/gen_book_preview.ts`로 실제 gpt-4o 산문 11회전 — 마법·모험·가족 3테마 편집장 승인, 비트 인과 연결·발견 아크·대사 빈도 규칙·4-6세 어휘·beatOverrides 채널 확립, 65→80점)**. **2026-07-08 세션3 완료(편집장 일괄 승인): ① 카드 이모지 전수검사 19건 반영(교체 11+검토 8, 유니코드14 denylist·카드쌍 이모지 변별 가드 승격) ② 챗 시트 3종(friendship/growth/nature) 승인 종결 ③ 북 콘텐츠 6테마 저작 완료 — 3테마 추가(요약8·제목24·도입8·결말8), bookSafe "네가 " substring 오탐 수정(family s3 도입 폴백 복원)+저작 도입/결말 p1/p20 실반영 가드 신설 ④ 신규 3테마 산문 스팟체크(gpt-4o 실생성 75~77점, p1 결핍 전사 비트 지시 승격 — 예시 문구 앵커링 역효과 확인 후 무예시 재작성) ⑤ 연동 전수 검수(48경로 스냅샷·위기 패리티·북 세계 규칙·mustInclude 1.0·시트 12종 동기·523/523·typecheck 0·gpt- 14 불변)**. **머지 완료(main, merge `abb281f`). 잔여 = 실플레이 · Edge 배포(`chat-summary-titles`+`generate-story-pages`)**. `[확인법]` `node --test supabase/functions/_shared/prompts/companionAuthoredRun.test.ts`.
- [ ] **미결제 완주 책 재개→결제 경로** ⭐ — 완주 후 미결제 이탈 유저가 돌아왔을 때 미리보기→결제로 직행할 명확한 경로가 없음(2026-07-08 확인). DB in-progress row(one-way door)는 존재하나 책장 "진행 중" 탭은 localStorage 질문복원 전용. 전환율 직결 — 재방문 결제 회수 기회 상실. `[확인법]` MyLibrary.tsx 진행중 탭 = getSavedStories()만 소비.
- [ ] **로그인 유저 진행 중 탭 DB 소스화 (다른 기기 이어하기)** — 자동저장이 DB stories.messages/answers/currentQuestion에 이미 기록되므로 데이터는 있음. UI만 localStorage 한정. 결제 시 계정가입(3B-1) 도입으로 "로그인했는데 다른 기기에서 진행 중이 안 보임" 기대 불일치. 완성 탭은 이미 크로스 기기 OK(Login.tsx:38 프로필 복원). `[확인법]` MyLibrary.tsx:38-46.
- [ ] **로딩 속도 (3~4분 대기 단축)** — 완주 직전 이탈 방지. `[문서]` 미착수.
- [ ] **STT (음성 답변)** — 4-6세 혼자 완주. Voice V2 다음 라운드, 유아 발음 인식률 검증 후. (질문 읽어주기 TTS는 라이브.)

## 🟢 대화·이야기 품질

- [~] **동화책 생성(질문+답→20p) v2** ⭐⭐ — flag `STORY_GEN_V2` **ON**, Phase A/B/C 머지·라이브. judge ~4.2→4.3. **진행 중 병목**: ① 측정 신뢰도 ② Writer 순응도 ③ conflict 구체성 검증기 갭. 상세: `docs/superpowers/plans/2026-07-03-*`.
  - v2 ON 후속(defer): B7·B8·tool schema v2 분기.
- [ ] **대화엔진 P1 (companion-native 실측 후 재평가)** — form 표면 수렴·coveredIntents·themePalette. companion 롤아웃 실측 후 재평가.
- [ ] **R1 구조화 엔티티 태깅 (조건부 파킹)** — redesign A/B 실측 게이트.
- [ ] **M4** client previousQuestions 일관화. `[문서]` 파킹.
- [ ] **M5 잔여** 본편 글(인접중복·중간사건·절정펀치·6차원·Caldecott). R2 telling done, 나머지 파킹.
- [ ] **M6** 12칸 감정 팔레트. `[문서]` 파킹.
- [ ] **full-book LLM-judge (품질 C)** — `[문서]` 파킹.

## 🟣 이미지 일관성 (Pillar ③ 남은)

- [ ] **C3.3 사이드 인물 전용 portrait** — `[코드확인]` 미배선.
- [ ] **C3.5 world 이미지 앵커** — `[코드확인]` 미배선.
- [ ] **appearance CHARACTER LOCK 재배선** — `[확인법]` `grep -rn "appearance:" src/`(주입 0건).

## ⚪ 후속 (character portrait)

- [ ] **character-portrait 후속 3건**: ① spec "초상=커버" 문구 정정 ② 죽은 `hasPaid` 경로 ③ `getPreviewReferenceImageUrl` ref-우선.

## ⏸️ 외부 승인 대기 (손 못 댐)

- [ ] **카카오 3B-2** — `[대기]` 비즈심사.

## 🔵 포스트-카카오 대형 (지금 착수 금지)

- [ ] **프롬프트 몰입도 최적화** — 메모리 `post-kakao-roadmap`.
- [ ] **UI 전면 개편** (디자인 시스템 + 에이전트). **지금 폴리시 과투자 금지.**

## 📚 docs 운영체계 v2 (완료)

- [x] **Phase 1 — 커널 Orchestrator 재편 + docs-lint 게이트** (브랜치 `chore/docs-os-v2-kernel`). 커널 693→211줄(라우팅 테이블·계약·절대룰만, 코드복제표 삭제), `docs/PRODUCT.md` 신설, BACKLOG/WORKFLOW가 상태·절차 인수, `git checkout main` hang 모순 해소. `scripts/docs_lint.ts` = CI+pre-commit 게이트(커널 크기·상태문구·머지 stale·라우팅 링크 실존). 첫 실측이 stale 3건 적발. `[확인법]` `npm run docs-lint`. **머지 완료(main, PR#93).**
- [x] **Phase 2 — 지형 재편** (브랜치 `chore/docs-os-v2-terrain`). ADR frontmatter 단일화+체인/인덱스 복구 · docs-lint에 ADR 정합·폐지참조·권위스코프 체크 활성화 · UI-CONSISTENCY-AUDIT 폐지→BACKLOG 흡수 · DESIGN as-is 주석 제거 · superpowers 발판 84개 archive 이동. **완료(브랜치 `chore/docs-os-v2-terrain`, 머지 대기)**. 설계/계획: `docs/superpowers/plans/2026-07-08-docs-os-v2.md`.
  - Phase 2 carry-over(minor): checkKernelNoStatus 프록시 한계(size 상한이 실 backstop) · 제품 요지 커널/PRODUCT 병존(가격은 PRODUCT 단일화 완료) · checkDeletedDocRefs 하드코딩/substring — 권위문서가 폐지된 `UI-CONSISTENCY-AUDIT` 문서명을 확장자까지 붙여 이력으로 언급하면 오탐 가능(현재 무결함, 확장자 미표기 산문 규약으로 완화) · checkAdrIntegrity가 status↔supersede 정합 미검(예: status:superseded인데 superseded-by 빈 값) — 현재 6 ADR 정상, 검사 설계 한계.

## 🧹 cleanup / Known Bugs (런칭 후)

- [ ] **cross-turn 중복 힌트 dedup** — client plumbing 필요.
- [ ] **책장 in-progress 중복 생성 레이스 (R8)** — TOCTOU. `[확인법]` in-progress UNIQUE 없음(2026-07-05).
- [ ] **Strong "이야"→"이야기" 오변환** (C2) — 런타임 재현 시 재진단.
- [ ] **Strong Q6 진행 차단** (C3) — 재현 시 재진단.
- [ ] **Phase 전환 abrupt** (C5) — 재현 시 재진단.
- [ ] **Sprout 명령형 답변 복붙** (C1) — 잔존.
- [ ] **hint 후속** — regex·hintType·maxChars(UI 버튼폭 확인 후).
- [ ] **hint-theme-v2 후속(경미)** — dead export·sprout 폴백 문장.
- [ ] **`/_design` 임시 페이지 제거** — `DesignPreview.tsx` + App route. **DEV 가드만**(`import.meta.env.DEV`). `[확인법]` 파일 존재(2026-07-05).
- [ ] **edge function `any` 4곳** — **보류**.
- [ ] **미머지 브랜치 정리** — stale 브랜치.
- [ ] **companion 북 연동 잔여 Minor** — StoryStudio 레거시 dbCompleteStory 결제 전 호출(의미론)·잠금 클라이언트-only(Phase3 서버강제)·authorName Input maxLength 무제한(cleanup: `maxLength={100}`)·22P02(불량 UUID)가 transient 문구로 표시+재시도 버튼 없음·optionId 죽은 페이로드 제거 (2026-07-08 최종리뷰 triage)

### UI 잔여 (2026-07-05 코드 검증 — `feat/ui-improvements` 브랜치)

> **완료 항목은 아래 "✅ UI 완료" 참고.** 여기는 **코드에 아직 없는 것만**.

- [ ] **법정 페이지 + Footer 전역 배선** — Footer는 `HomePage`만. StoryStudio·PreviewStory·Login 등엔 사업자정보 없음. 법정 페이지 링크도 없음.
- [ ] **StoryStudio §8.2 잔여**
  - preview-offer → **ChatBubble** 미통일 (Mascot+raw div, `StoryStudio.tsx:1787-1854`)
  - **ChoiceButtons** 미배선 (`grep ChoiceButtons src/` → `DesignPreview`만)
  - **ProgressStars** 미배선 (헤더 `Progress` 바 `:1736`)
  - 로딩 UI = spin+점 (`:1903`), shim "마법의 시간" 아님
  - `stageBackgrounds` orange/amber 잔존 (`:1540`)
- [ ] **PreviewStory §8.3 잔여** — ProgressStars 쪽수·공유 CTA·작가귀속/부록(three-pillar). (2026-07-07 ✅: 웜 무대·하드커버·리딩 리본·게이트 스프레드·팝오버 페르소나·드롭캡·페이지 단위 TTS 하이라이트·완성 축하·paper/ink PAGE_SHELL)
- [ ] **TTS 문장 타임스탬프 → ReadAloud 문장 하이라이트 실동기 (phase 2)** — `generate-tts`가 `audioUrl`만 반환. Decision C defer. `[확인법]` `grep audioUrl supabase/functions/generate-tts` — 타임스탬프 필드 없음.
- [ ] **캐릭터 2단계 UI** — `CharacterImageSelection`(그림체 캐러셀+shim) **컴포넌트 없음**. 초상은 Q&A 중 백그라운드 생성(의도적 defer).
- [ ] **ChoiceButtons `hoveredIndex` dead state** — `ChoiceButtons.tsx:18` set만, read 0.
- [ ] **IllustrationPlaceholder 라디얼 키** — hatch+장면색만 (§7.7).
- [ ] **ImageGenLoader** — halftone pulse; shim+spin+twinkle 아님.
- [ ] **아이콘 §9·raw button 잔여** — HomePage 가치 SVG 4개, MyLibrary 탭 raw button, PreviewStory retry raw button, Login `#FEE500` 카카오 등.
- [ ] **Strong+companion OFF 자유입력** — StoryStudio Input **제거됨** (`:2004`). 제품 결정 이슈(UI 폴리시와 별도).
- [ ] **PreviewStory 모바일 스프레드 개편** — 현재 이미지·글 분리 플립 UI. 스프레드 1장(상단 그림 + 하단 글)으로 개편 권장(다음 스프린트).
- [ ] **PreviewStory 본문 `bg-paper`/`text-ink` 토큰 미적용** — `PAGE_SHELL`·표지엔 적용됐으나 본문 텍스트 요소는 토큰 미적용(하드코딩 유지). `[확인법]` `grep -n "bg-paper\|text-ink" src/pages/PreviewStory.tsx`.

---

## ✅ 완료 확인 (2026-07-05 코드 검증)

### UI · 프런트 (2026-07-05)
- **UI 파운데이션** — Fonts·`--paper`/`--ink`·모션·Button hero/cute·ProgressStars·Mascot·ChatBubble·ChoiceButtons(프리미티브)·IllustrationPlaceholder(hatch)·`/_design` DEV route. ✅
- **랜딩 개편+리파인** — hero=카드·초록밴드·WaveDivider·SampleSpreadStagger·TestimonialsMarquee(mint별)·히어로 font-display·하단 hero CTA·Footer 진녹. ✅ (`HomePage.tsx`, `Footer.tsx`, `WaveDivider.tsx` 등)
- **캐릭터 퍼널(1·3단계)** — SelectableTile 6곳·ProgressStars·Mascot (`BookCreationCard`, `StoryDetailsCard`). ✅
- **StoryStudio polish(부분)** — preview Mascot+"이야기 친구"·peach 힌트·SelectableTile 제목·companion display/value·버블 reveal. ✅
- **Footer 사업자정보+주소** — `Footer.tsx` (`[비공개 주소]`). main 머지 완료(`feat/ui-improvements`, 89bd9ad). ✅
- **v2 shop 숨김** — `ENABLE_PHYSICAL_GOODS=false` (`storyConstants.ts:42`), PreviewStory·MyLibrary CTA·App route 게이트. ✅
- **showPraise(기계적 칭찬) 제거** — grep 0건. ✅

### 기타 (이전 검증 유지)
- **PDF 다운로드** — `PreviewStory.tsx` 배선. ✅
- **design-reviewer 에이전트** — `.claude/agents/design-reviewer.md`. ✅
- **stray `StoryStudio 2.tsx` 정리** — 없음. ✅
- **문서 운영체계 v1** — PR#53·#54. ✅
- **이전 done**(참고): 질문 TTS+비용가드, 캐릭터 초상 백그라운드화, StoryMemory M1~M3, 창작질문 sweep, CROWD, clipHint, R2 telling, C4, companion-native 배선, 하드코딩 칭찬/힌트 이름노출/Phase F 반복/미리보기 끊김/영문 토스트.
