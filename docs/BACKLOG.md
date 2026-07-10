# BACKLOG — 남은 작업 (단일 소스)

> **이 파일 = "남은 일"의 유일 소스.** 완료된 것은 여기서 삭제하고 git/`history/SPRINT-LOG.md`로 보낸다. finishing 단계에서 수동 갱신(자동 아님).
> 각 항목의 **`[확인법]`** = 비개발자도 10초에 대조(믿지 말고 확인).
> **마지막 전수검증: 2026-07-09** (코드 grep·파일 read 4-way 병렬 대조). 우선순위 렌즈 = **전환율**.
> **영속 문서는 untracked 파일(`.superpowers/sdd/`)을 참조하지 않는다 — 새 클론에 없다.**

---

## 🧭 현재 이니셔티브 — sprout 신뢰성 로드맵 (Phase 0→3)

> 이 세션 진단(2026-07-09) 기반 우선순위. 상세·근거·성공기준 = `docs/superpowers/specs/2026-07-09-sprout-reliability-layered-roadmap.md`. **컨텍스트가 날아가도 이 표 → 스펙으로 복원.**

| Phase | 목표 | 성공기준(요약) | 상태 |
|---|---|---|---|
| **0 거버넌스** | 목표+성공기준 룰·교훈·문서 정합 | docs-lint 통과·룰 반영 | 진행 |
| **1 · Layer0 — sprout 책 신뢰성+결정론** 🔴 | 완주 시 항상 표지+미리보기2+CTA+(결제)18장, book-md대로, freeze 0 | 완주 20장 100%·CTA 3장째·결제후 전달 | 1b 측정✅(개인화=0)→1a 착수 |
| **2 · Layer1 — 일관성** | 20p 화풍 동일·글자 0·주인공+주요조연 외형 일관 | 글자≤1/20·화풍불일치≤2/20 | 대기(아래 🟣가 이 일부) |
| **3 · Layer2 — strong 확장** | 6-8세 질문+책을 안정화 sprout 미러로 | 구조 동형·책 신뢰성 sprout 기준 통과 | 대기(sprout 견고 후) |

> ⚠️ 순서 근거: strong(P3)은 sprout를 미러 → sprout(P1)가 견고해야 시작. **P1이 진짜 1번.**

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **법정 페이지 + Footer 전역 배선** — 개인정보처리방침·이용약관 페이지 없으면 판매 불가. Footer(사업자정보)도 `HomePage`에만 배선 — StoryStudio·PreviewStory·Login 등엔 없음. **두 작업 한 덩어리·무의존·반나절**. `[확인법]` `ls src/pages/ | grep -iE "privacy|terms"` → 없음 · `grep -rln "<Footer" src/pages/` → HomePage만.
- [ ] **Toss 실결제** (Phase 3D) — 현재 **mock**(`handleInlinePay` 4곳 전부 `PreviewStory.tsx`, Toss SDK 0). `[대기]` 사업자 등록증 발급. `[확인법]` `grep -in toss package.json` → 없음.
- [ ] **TTS Phase3D 하드닝** — 책읽기(유료) TTS `verify_jwt=false` + 결제검증 0 → 유료 음성 무단호출 가능. `[확인법]` `grep -A1 generate-tts supabase/config.toml` → verify_jwt=false. (질문TTS 비용가드는 완료.)
- [ ] **sprout 책 2장 freeze — 매출차단 (로드맵 Phase 1a)** — 프리뷰 async 플로우: 백그라운드 18장 생성이 프론트 150s 타임아웃(`PreviewStory.tsx:906`)인데 생성은 ~260s 필요 → 타임아웃 → catch(`:965-971`)가 `storyPagesRef.current.length===0`일 때만 에러 표시 → 이미 2장이라 **침묵 삼킴** → 3페이지 row 없어 CTA 카드 렌더 자체가 안 됨 → "다 읽었어요" BackCover → 결제해도 텍스트 복구 X(`handleInlinePay`는 이미지만). **Supabase 플랜과 무관**(프론트 150s가 백엔드 260s보다 먼저 끊음). `[확인법]` `PreviewStory.tsx:906,951-955,965-971`. **→ 코드상 해소(2026-07-10 감사)**: 프론트가 이미 `authoredPagesInRange`로 GPT-4o를 우회하며, freeze는 미저작 테마(friendship)만 GPT-4o로 빠져 발생했다. 6테마 전수 저작 완료로 48경로×20p storyText 항상 존재 → 단락 항상 성립 → GPT-4o 미도달. Phase 1b ⭐에서 실증·게이트화. 실런타임 확인은 배포후 실플레이.

## 🟡 전환율 레버 (최우선 직결)

- [ ] **미결제 완주 재개→결제 + 로그인 진행중 탭 DB 소스화** ⭐ — 한 덩어리. `MyLibrary.tsx` 진행중 탭이 localStorage(`getSavedStories`)만 소비 → ① 미결제 완주 이탈자가 재방문해도 미리보기→결제 직행 경로 없음(재방문 결제 회수 상실) ② 로그인 유저가 다른 기기 진행분 못 봄. **DB엔 이미 데이터 있음**(`storyPersistence.ts` `loadInProgress()` status='in-progress' — MyLibrary 미사용). 전환율 직결. `[확인법]` `MyLibrary.tsx:38-48` — DB 쿼리가 status='completed'만.
- [ ] **로딩 속도 (3~4분 대기 단축)** — 완주 직전 이탈 방지. 미착수.
- [ ] **STT (음성 답변)** — 4-6세 혼자 완주. Voice V2 다음 라운드, 유아 발음 인식률 검증 후(defer). (질문 읽어주기 TTS는 라이브.)

### 머지 후속 (코어 완료 — 배포·검증만 잔여)
- [ ] **companion 저작 잔여** — 코어 머지 완료(`abb281f`). Edge 배포 **완료(2026-07-09, 편집장이 전 함수 deploy)**. 잔여 = 실플레이 QA — ⚠️ 실측 결과 ① 책 2장 freeze(위 🔴 Phase 1a) ② 산문이 `companion-book-*.md`와 다름 = 설계상 LLM 재창작(`generate-story-pages` GPT-4o) → 결정론화 대상(Phase 1b, 아래 항목). `[확인법]` `node --test supabase/functions/_shared/prompts/companionAuthoredRun.test.ts`.
- [ ] **sprout 결정론 북 배선 + 최종 검수 (Phase 1b 실배선)** ⭐ — **콘텐츠 완료**: 6테마 48권(4배경×A/B) 결정론 프로즈 전수 저작 + 아이 선택(목표·조력자·아이템·**해결 방법**) 반영 정합(불변식 D 조력자-중립·**E 아이템-행동 `%SOL_ACT%` 슬롯**)·friendship 신규 저작·계절/곰인형·magic시드3「별가루」 아이템충돌 정정 = **PR #107**(미머지, `feat/sprout-deterministic-prose`). **① 진단 정정(중요)**: "generate-story-pages를 결정론 배선" 처방은 **불필요(redundant)** — 프론트 `authoredPagesInRange`(previewAsync.ts:83)가 `storyText` 있으면 이미 GPT-4o 우회(fg/bg/StoryStudio 3곳). 48경로×20p storyText 실행검증 + `writeStoryHandoff` storyText 보존 + 테마선택지=저작6테마 → **freeze 코드상 해소**(friendship 미저작이 유일 원인, 저작으로 소멸). freeze 불변식 게이트로 잠금(`1555f8b`). ⚠️ 실런타임 최종확인 = 머지·배포 후 실플레이 QA. **② 5축 종단 감사 완료**: 배선·선택반영·결정론·이미지·무료유료 — 대시보드 https://claude.ai/code/artifact/79214cec-2bfc-4cf3-be40-39b47f46021b (6테마48권 https://claude.ai/code/artifact/1e0d4b04-52eb-4842-aa1e-d128a5b70966 · friendship https://claude.ai/code/artifact/d6218406-4b31-449d-9554-1e8d8f6150e8). **③ 최종검수용 플래그**: P1 서버측 결제강제(Toss/Phase 3D 전 필수) · P2 이미지 대사스트립(22.5%)·legacy테마 경계검증 · P3 자가치유 이미지 결제게이팅·%SOL_ACT% 존댓말 가드 · P4 폴리시(친구/아이 호칭·magic premise·p17 축하디테일·growth 상상안경·검수시트 beat렌더). `[확인법]` 대시보드 아티팩트.
- [ ] **companion 저작 잔여** — 코어 머지 완료(`abb281f`). Edge 배포 **완료(2026-07-09, 편집장이 전 함수 deploy)**. 잔여 = 실플레이 QA — ⚠️ 실측 결과 ① 책 2장 freeze(위 🔴 Phase 1a) ② 산문이 `companion-book-*.md`와 다름 = 설계상 LLM 재창작(`generate-story-pages` GPT-4o) → 결정론화 대상(Phase 1b). **[측정 2026-07-09] LLM 재창작 개인화 기여 = 0/60p(7권 실측) → Phase 1b 결정론화 정당화·근거는 스펙 §측정 결과.** `[확인법]` `node --test supabase/functions/_shared/prompts/companionAuthoredRun.test.ts` · 실측 하네스 `scripts/gen_book_preview.ts`.
- [ ] **미리보기 세션 quota 잔여** — 코어 머지 완료. 잔여 = 프로덕션 E2E · Vercel env 정리(VITE_SUPABASE_* 누락 주의). (후속 cleanup 4건은 🧹 참조.)

## 🟢 이야기 품질

- [ ] **동화책 생성 v2 (`STORY_GEN_V2`) 잔여 병목** — 머지·라이브(judge ~4.2→4.3). 남은 병목 3: ① 측정 신뢰도 ② Writer 순응도 ③ conflict 구체성 검증기 갭. 상세 `docs/superpowers/plans/2026-07-03-*`. (v2 defer: B7·B8·tool schema v2 분기.)
- [ ] **TTS 문장 타임스탬프 → ReadAloud 하이라이트 실동기 (Voice V2)** — `generate-tts`가 `audioUrl`만 반환(타임스탬프 필드 없음). Decision C defer.

## 🟣 이미지 일관성 (진행 중 — `feat/image-char-lock-revival`, 절대룰 #8)

> **진단(2026-07-09): 주인공 일관성 두 구멍.** ① 초상(1024×1792)이 4.5MB 상한(인라인·원격 fetch 양쪽)에 걸려 참조 null → 상시 실패 가능. ② 프론트 글루가 Vision `appearance`를 버려 텍스트 LOCK 사멸. spec `docs/superpowers/specs/2026-07-09-main-character-lock-revival-design.md`.
- [x] **텍스트 LOCK 관통 (구멍②) 완료** — `generatePortrait`가 appearance 반환 → `visualAnchor.appearance` 병합 → 프리뷰 slim 보존 → 배포된 `buildPageLockSection` 방출. 양경로(프리뷰·본책) 배선·테스트. **(PR `feat/image-char-lock-revival`)**
- [x] **참조 다운스케일 (구멍①) — 조사 결과 non-issue** — 초상 실측 9장 max 1.24MB(4.5MB 초과 0/9) → https 참조 정상 첨부. 4장면 실생성으로 일관성 유지 확인(풀 참조 + prong-2 LOCK). "크기 초과→참조 드롭" 전제 거짓 → 다운스케일 미구현(revert). 진짜 비효율(엣지가 페이지마다 초상 재fetch+char-by-char base64)은 다운스케일 아닌 캐싱/효율 base64로 별도. 상세: `docs/superpowers/specs/2026-07-09-prong1-reference-downscale-before-upload-design.md`.
- [ ] **사이드 인물 일관성 — B+(참조초상) 채택 [PoC 결정 2026-07-09]** — 실생성 육안 비교(friendship·helper=강아지·3패스): 순수 텍스트(B)는 페이지마다 **견종/얼굴 드리프트**(반다나 등 액세서리만 유지), 참조초상(B+, 주인공+사이드 2장 참조)은 **같은 개 유지** → **C(인터리브) 불필요**(병렬·stateless 구조 그대로 다중 참조 작동 실증). ⚠️ Vision judge는 액세서리만 보고 오판("B로 충분")했고 **육안이 뒤집음**(spec의 육안-1차 규칙이 잡음). 구현 잔여 = ① 사이드 외형 **추출**(정정: strong 경로는 이미 추출 `summary.ts:349-378`; sprout companion 경로는 미추출 `companionBook.ts` — 경로별 갭. sprout 가족책은 저작상 동생·엄마·할머니 다중조연 등장) ② 사이드 초상 1회 생성 ③ 페이지에 사이드 초상 첨부(요청 다중 파트 이미 지원) ④ orphan 텍스트블록·등장추적 배선. **출고 게이트: 손저작 아닌 실제 추출 입력으로 Tier-2 재검증 후 배선.** 하네스 `scripts/poc_side_char_consistency.ts`, 상세 `docs/superpowers/specs/2026-07-09-side-character-consistency-poc-design.md`.
- [ ] **C3.3 사이드 orphan → B+ 배선(삭제 아님)** — `sideCharacterRegistry.ts`(호출부 0건)의 `buildSideCharacterLockBlocks`·등장추적은 위 B+의 일부로 **배선**. 신규 코드 = 사이드 초상 생성/첨부.
- [ ] **C3.5 world 이미지 앵커** — 미배선(텍스트 world-building 블록만 존재).

## ⏸️ 외부 승인 대기 (손 못 댐)

- [ ] **카카오 3B-2** — `[대기]` 비즈심사.

## 🔵 포스트-카카오 대형 (지금 착수 금지)

- [ ] **프롬프트 몰입도 최적화** — 메모리 `post-kakao-roadmap`.
- [ ] **UI 전면 개편** (디자인 시스템 + 에이전트). **지금 폴리시 과투자 금지.** 아래 세부 UI 폴리시 잔여는 이 개편에서 일괄 처리 — 개별 착수 금지.
  - 세부 잔여(참고): PreviewStory 모바일 스프레드 1장 개편 · 아이콘/raw button(HomePage SVG·MyLibrary 탭·Login 카카오) · IllustrationPlaceholder 라디얼 · ImageGenLoader halftone · StoryStudio preview-offer ChatBubble 미통일·로딩 UI·stageBackgrounds orange 잔존(2026-07-05 기준, 재확인 필요) · PreviewStory 쪽수/공유 CTA/작가귀속.

## 🧹 cleanup / Known Bugs (런칭 후)

- [ ] **미머지 브랜치 정리** — merged-but-undeleted 110+개, 미머지 stale ~20개. `[확인법]` `git branch --merged main | wc -l`.
- [ ] **책장 in-progress 중복 생성 레이스 (R8)** — in-progress UNIQUE 제약 없음(TOCTOU). `[확인법]` `grep -rin UNIQUE supabase/migrations/` → 0건.
- [ ] **세션 quota 후속 cleanup 4건** — visualAnchor strip 3중복 통합(`sessionHandoff.stripVisualAnchorDataUrl` 공용화, `StoryStudio.tsx` 수제 `startsWith("data:")` 3곳) · uploadPortrait 재시도 `uploadStoryImage` 코어와 공용화 · 티저 업로드 백그라운드화(`StoryStudio.tsx:783` 동기 blocking) · generate-images가 URL 직접 반환(현재 base64 data URL, edge 배포 필요).
- [ ] **edge function `any` 14곳** (6파일). **보류**. `[확인법]` `grep -rn ": any\|as any" supabase/functions/`.
- [ ] **companion 북 연동 잔여 Minor** — StoryStudio 레거시 dbCompleteStory 결제 전 호출(의미론) · 잠금 클라이언트-only(Phase3 서버강제) · authorName Input maxLength 무제한(`maxLength={100}`) · 22P02(불량 UUID)가 transient 문구+재시도 버튼 없음 · optionId 죽은 페이로드 제거.
- [ ] **Strong+companion OFF 자유입력 제거됨** — `StoryStudio.tsx` chat Input 제거(선택지 카드가 유일 입력). **제품 결정 이슈**(UI 폴리시와 별도).
- [ ] **잔버그** — cross-turn 중복 힌트 dedup(client plumbing) · hint 후속(regex·hintType·maxChars, UI 버튼폭 확인 후) · hint-theme-v2 dead export·sprout 폴백 문장.
