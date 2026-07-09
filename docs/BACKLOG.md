# BACKLOG — 남은 작업 (단일 소스)

> **이 파일 = "남은 일"의 유일 소스.** 완료된 것은 여기서 삭제하고 git/`history/SPRINT-LOG.md`로 보낸다. finishing 단계에서 수동 갱신(자동 아님).
> 각 항목의 **`[확인법]`** = 비개발자도 10초에 대조(믿지 말고 확인).
> **마지막 전수검증: 2026-07-09** (코드 grep·파일 read 4-way 병렬 대조). 우선순위 렌즈 = **전환율**.
> **영속 문서는 untracked 파일(`.superpowers/sdd/`)을 참조하지 않는다 — 새 클론에 없다.**

---

## 🔴 런칭 차단 (돈 받으려면 필수)

- [ ] **법정 페이지 + Footer 전역 배선** — 개인정보처리방침·이용약관 페이지 없으면 판매 불가. Footer(사업자정보)도 `HomePage`에만 배선 — StoryStudio·PreviewStory·Login 등엔 없음. **두 작업 한 덩어리·무의존·반나절**. `[확인법]` `ls src/pages/ | grep -iE "privacy|terms"` → 없음 · `grep -rln "<Footer" src/pages/` → HomePage만.
- [ ] **Toss 실결제** (Phase 3D) — 현재 **mock**(`handleInlinePay` 4곳 전부 `PreviewStory.tsx`, Toss SDK 0). `[대기]` 사업자 등록증 발급. `[확인법]` `grep -in toss package.json` → 없음.
- [ ] **TTS Phase3D 하드닝** — 책읽기(유료) TTS `verify_jwt=false` + 결제검증 0 → 유료 음성 무단호출 가능. `[확인법]` `grep -A1 generate-tts supabase/config.toml` → verify_jwt=false. (질문TTS 비용가드는 완료.)

## 🟡 전환율 레버 (최우선 직결)

- [ ] **미결제 완주 재개→결제 + 로그인 진행중 탭 DB 소스화** ⭐ — 한 덩어리. `MyLibrary.tsx` 진행중 탭이 localStorage(`getSavedStories`)만 소비 → ① 미결제 완주 이탈자가 재방문해도 미리보기→결제 직행 경로 없음(재방문 결제 회수 상실) ② 로그인 유저가 다른 기기 진행분 못 봄. **DB엔 이미 데이터 있음**(`storyPersistence.ts` `loadInProgress()` status='in-progress' — MyLibrary 미사용). 전환율 직결. `[확인법]` `MyLibrary.tsx:38-48` — DB 쿼리가 status='completed'만.
- [ ] **로딩 속도 (3~4분 대기 단축)** — 완주 직전 이탈 방지. 미착수.
- [ ] **STT (음성 답변)** — 4-6세 혼자 완주. Voice V2 다음 라운드, 유아 발음 인식률 검증 후(defer). (질문 읽어주기 TTS는 라이브.)

### 머지 후속 (코어 완료 — 배포·검증만 잔여)
- [ ] **companion 저작 잔여** — 코어 머지 완료(`abb281f`). 잔여 = ① 실플레이 QA ② **Edge 배포**(`chat-summary-titles`·`generate-story-pages`) — 배포 전엔 LLM 절감이 프로덕션 미반영. `[확인법]` `node --test supabase/functions/_shared/prompts/companionAuthoredRun.test.ts`.
- [ ] **미리보기 세션 quota 잔여** — 코어 머지 완료. 잔여 = 프로덕션 E2E · Vercel env 정리(VITE_SUPABASE_* 누락 주의). (후속 cleanup 4건은 🧹 참조.)

## 🟢 이야기 품질

- [ ] **동화책 생성 v2 (`STORY_GEN_V2`) 잔여 병목** — 머지·라이브(judge ~4.2→4.3). 남은 병목 3: ① 측정 신뢰도 ② Writer 순응도 ③ conflict 구체성 검증기 갭. 상세 `docs/superpowers/plans/2026-07-03-*`. (v2 defer: B7·B8·tool schema v2 분기.)
- [ ] **TTS 문장 타임스탬프 → ReadAloud 하이라이트 실동기 (Voice V2)** — `generate-tts`가 `audioUrl`만 반환(타임스탬프 필드 없음). Decision C defer.

## 🟣 이미지 일관성 (진행 중 — `feat/image-char-lock-revival`, 절대룰 #8)

> **진단(2026-07-09): 주인공 일관성 두 구멍.** ① 초상(1024×1792)이 4.5MB 상한(인라인·원격 fetch 양쪽)에 걸려 참조 null → 상시 실패 가능. ② 프론트 글루가 Vision `appearance`를 버려 텍스트 LOCK 사멸. spec `docs/superpowers/specs/2026-07-09-main-character-lock-revival-design.md`.
- [x] **텍스트 LOCK 관통 (구멍②) 완료** — `generatePortrait`가 appearance 반환 → `visualAnchor.appearance` 병합 → 프리뷰 slim 보존 → 배포된 `buildPageLockSection` 방출. 양경로(프리뷰·본책) 배선·테스트. **(PR `feat/image-char-lock-revival`)**
- [ ] **참조 다운스케일 실 engage (구멍① 후속)** ⭐ — 다운스케일 helper(`downscaleImage.ts`)·전송부 적용은 됐으나 **mainline no-op**(최종리뷰 적발): 업로드 후 참조가 https URL로 가면 다운스케일 스킵 → 엣지가 풀해상도 remote-fetch → 여전히 4.5MB 상한. 실제로 닫으려면 A(업로드 前 다운스케일 — 표시 화질↓) 또는 B(축소 data-URL 참조 별도 전송 — 표시 풀해상도). `[확인법]` `grep -n 'startsWith("data:")' src/pages/StoryStudio.tsx` (참조는 data URL일 때만 다운스케일).
- [ ] **사이드 인물 일관성 — B(상세텍스트) vs C(인터리브 단일세션) PoC 후 결정** — 텍스트만으론 페이지마다 드리프트. 여러장 참조/인터리브가 실제 되는지 실생성 비교 후 아키텍처 결정. (Gemini Storybook = C 방식 추정.)
- [ ] **C3.3 사이드 orphan 정리** — `sideCharacterRegistry.ts` 호출부 0건. 사이드 PoC 결정 시 배선 or 삭제.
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
