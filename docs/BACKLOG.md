# BACKLOG — 남은 작업 (단일 소스)

> **이 파일 = "남은 일"의 유일 소스.** 완료된 것은 여기서 삭제하고 git/`history/SPRINT-LOG.md`로 보낸다. finishing 단계에서 수동 갱신(자동 아님).
> 각 항목의 **`[확인법]`** = 비개발자도 10초에 대조(믿지 말고 확인).
> **마지막 전수검증: 2026-07-05** (코드 grep·파일 read 대조). 우선순위 렌즈 = **전환율**.

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **법정 페이지** (개인정보처리방침·이용약관) — 없으면 판매 불가. **무의존·반나절**. `[확인법]` `ls src/pages/ | grep -iE "privacy|terms"` → 없음(2026-07-05). App route도 없음.
- [ ] **Toss 실결제** (Phase 3D) — 현재 **mock**(`handleInlinePay` 4곳, Toss SDK 0)을 실결제로. `[대기]` 사업자 등록증 발급.
- [ ] **TTS Phase3D 하드닝** (책읽기=유료 경로 verify_jwt + 결제검증) — 유료 음성 무단호출 방지. `[확인법]` `grep -A1 generate-tts supabase/config.toml` → verify_jwt=false(2026-07-05). (질문TTS 비용가드는 완료.)

## 🟡 전환율 레버 (최우선 직결)

- [ ] **companion-native 롤아웃 결정** ⭐ — 선택형 스토리 게임 대화(PR#52 머지, **flag-gated `COMPANION_CHAT` Sprout-first**). 배선 완료(`companionFlag.ts`·`featureFlags.ts`·StoryStudio). 품질 하드닝 1~5 + 팔레트 + judge 7.64/10. **남은 것 = round5 머지 + 재배포 → flag ON.** Strong 설계(3택-only·Q4 미리보기·15비트) 후속. `[확인법]` `grep -rln companionFlag src/`.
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
- [ ] **아이콘 §9·raw button 잔여** — HomePage 가치 SVG 4개, MyLibrary 탭 raw button, PreviewStory retry raw button, Login `#FEE500` 카카오 등. (`docs/UI-CONSISTENCY-AUDIT.md` 상세)
- [ ] **Strong+companion OFF 자유입력** — StoryStudio Input **제거됨** (`:2004`). 제품 결정 이슈(UI 폴리시와 별도).

---

## ✅ 완료 확인 (2026-07-05 코드 검증)

### UI · 프런트 (2026-07-05)
- **UI 파운데이션** — Fonts·`--paper`/`--ink`·모션·Button hero/cute·ProgressStars·Mascot·ChatBubble·ChoiceButtons(프리미티브)·IllustrationPlaceholder(hatch)·`/_design` DEV route. ✅
- **랜딩 개편+리파인** — hero=카드·초록밴드·WaveDivider·SampleSpreadStagger·TestimonialsMarquee(mint별)·히어로 font-display·하단 hero CTA·Footer 진녹. ✅ (`HomePage.tsx`, `Footer.tsx`, `WaveDivider.tsx` 등)
- **캐릭터 퍼널(1·3단계)** — SelectableTile 6곳·ProgressStars·Mascot (`BookCreationCard`, `StoryDetailsCard`). ✅
- **StoryStudio polish(부분)** — preview Mascot+"이야기 친구"·peach 힌트·SelectableTile 제목·companion display/value·버블 reveal. ✅
- **Footer 사업자정보+주소** — `Footer.tsx` (`[비공개 주소]`, `feat/ui-improvements` 브랜치). main 머지 전.
- **v2 shop 숨김** — `ENABLE_PHYSICAL_GOODS=false` (`storyConstants.ts:42`), PreviewStory·MyLibrary CTA·App route 게이트. ✅
- **showPraise(기계적 칭찬) 제거** — grep 0건. ✅

### 기타 (이전 검증 유지)
- **PDF 다운로드** — `PreviewStory.tsx` 배선. ✅
- **design-reviewer 에이전트** — `.claude/agents/design-reviewer.md`. ✅
- **stray `StoryStudio 2.tsx` 정리** — 없음. ✅
- **문서 운영체계 v1** — PR#53·#54. ✅
- **이전 done**(참고): 질문 TTS+비용가드, 캐릭터 초상 백그라운드화, StoryMemory M1~M3, 창작질문 sweep, CROWD, clipHint, R2 telling, C4, companion-native 배선, 하드코딩 칭찬/힌트 이름노출/Phase F 반복/미리보기 끊김/영문 토스트.
