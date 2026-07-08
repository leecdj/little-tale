# 카카오 심사 전 작업 Plan (Pre-Kakao)

> **For agentic workers:** 각 Task 후 **reviewer** → 통과 시 commit. 카카오 무관 작업만(심사 대기 동안). 비자명 변경은 reviewer.

**Goal:** 카카오 비즈심사 통과 전까지 할 수 있는 모든 걸 — PDF 다운로드(신규 기능), dead code/lint 정리, CLAUDE.md 동기화, Quote 콘텐츠 품질 — 순서대로.

**검증 근거:** 2026-06-23 3-에이전트 코드 감사(dead code/lint, bugs/quote, 기능완성도/CLAUDE.md stale).

**순서 원칙:** 눈에 보이는 기능(PDF) 먼저 → 안전한 정리(dead code/lint) → 문서 동기화(CLAUDE.md) → 콘텐츠 품질(Quote, edge 배포 필요) → 테스트 인프라.

---

## A. PDF 인앱 다운로드 (신규 기능 — 유저 1순위)

**현황:** placeholder만(Download 아이콘+문구), 라이브러리 0, 생성코드 0. 재료(storyPages: content+imageUrl, title, author)는 충분.
**방식:** 클라이언트 jsPDF (서버 비용 0, 즉시 다운로드). 이미지는 Storage URL(public) 또는 data URL → jsPDF addImage.
**Files:** Modify `package.json`(jspdf), Create `src/lib/generateStoryPdf.ts`, Modify `src/pages/PreviewStory.tsx`(다운로드 버튼).

### A1. jsPDF 설치
- [ ] `npm install jspdf` (+ 필요시 이미지 fetch 유틸)
- [ ] Commit — `chore: add jspdf for PDF download`

### A2. PDF 생성 헬퍼 `src/lib/generateStoryPdf.ts`
- [ ] 페이지별: 이미지(있으면) + 본문 텍스트 + 페이지번호. 표지(title/author). A4 또는 정사각 레이아웃.
- [ ] 이미지 처리: data URL이면 직접, http URL이면 fetch→dataURL(스토리지 public이라 CORS OK 확인). 실패 시 그 페이지 이미지 생략(graceful).
- [ ] 한글 폰트: jsPDF 기본은 한글 미지원 → **이미지 렌더 방식**(html2canvas) 또는 한글 폰트 임베드 필요. **결정:** MVP는 페이지를 캔버스로 렌더(이미지+텍스트 한 장씩 html2canvas) → jsPDF addImage. (한글 폰트 임베드는 용량 큼.)
  - [ ] → `npm install html2canvas`도 필요할 수 있음. 실행 시 한글 표시 검증 후 방식 확정.
- [ ] typecheck → Commit — `feat: generateStoryPdf 헬퍼`

### A3. PreviewStory 다운로드 버튼
- [ ] `hasPaidDigital && imageGenStats.status==='done'`(또는 재방문 완성책)일 때 **"PDF 다운로드"** 버튼 → generateStoryPdf → 브라우저 다운로드.
- [ ] "이메일로 PDF 발송" 문구(PreviewStory:955-964) → "PDF 다운로드 / 내 책장에서 언제든"으로 교체.
- [ ] typecheck → reviewer → Commit — `feat: PreviewStory PDF 다운로드 버튼`

### A4. 검증(유저)
- [ ] 결제 후 완성책 → PDF 다운로드 → **한글·이미지 정상**인지, 20p 다 나오는지.

---

## B. Dead code 정리 (감사 검증 — 0 import)

**Files:** Modify PreviewStory.tsx, StoryStudio.tsx, storybook.ts, spreadsBlock.ts. 각 한 항목씩 commit.

### B1. PreviewStory 수동저장 dead code 제거
- [ ] `handleSaveToDatabase`·`handleSaveClick`·`showSaveModal`/`setShowSaveModal`·`isSaving`/`setIsSaving`·저장 다이얼로그 JSX 삭제. (Save 버튼은 이미 제거됨)
- [ ] typecheck → Commit

### B2. StoryStudio 죽은 결제모달 제거
- [ ] `showPaymentPrompt` state + 관련 useEffect + Dialog JSX(~131줄) 삭제. **navigate("/checkout")가 이 모달 안에만 있으면 같이 제거** (Cart의 /checkout은 유지).
- [ ] typecheck → reviewer(Checkout 경로 안 깨지는지) → Commit

### B3. storybook.ts 레거시 제거
- [ ] `buildCharacterBlock`·`buildStorybookPrompt`·`StoryContext`·`CharacterInfo`·`getLevelSpec` 삭제(0 import 확인됨). `LEVEL_SPECS`는 내부 사용이라 유지.
- [ ] `SPROUT_SPREADS`/`STRONG_SPREADS` re-export(storybook.ts:61) 삭제.
- [ ] typecheck → Commit

---

## C. Lint 정리 (18 에러 → 0 목표, 그 후 CI 차단 승격 검토)

**Files:** 여러. 쉬운 것부터.

### C1. 무위험 lint (즉시)
- [ ] `@ts-ignore`→`@ts-expect-error` (PreviewStory)
- [ ] escape chars (commitmentRegistry.ts, questions.ts)
- [ ] control-regex (generate-character-images:159) — 의도 확인 후 eslint-disable 주석 또는 수정
- [ ] require import (tailwind.config.ts:136) → import로
- [ ] typecheck → Commit

### C2. `any` 6개 → 구체 타입
- [ ] BookShop/GoodsShop/MyLibrary/PreviewStory/StoryStudio + generate-* edge. 각 any를 적절 타입으로(unknown+가드 또는 명시 타입).
- [ ] typecheck → Commit

### C3. (선택) exhaustive-deps 경고 — stale closure 리뷰 후 수정 또는 의도적 disable 주석. 위험 있으니 신중. **이번 범위 밖 가능**(플래그).

### C4. lint 0 되면 CI lint 차단 승격 검토 (`.github/workflows/ci.yml` continue-on-error 제거) — 별도 commit.

---

## D. npm test 스크립트 검증/수정

**현황:** 에이전트가 `node --test --passWithNoTests` "bad option" 봄. 근데 세션 중 `npm test`는 50 pass였음 → 불일치. 검증 필요.
### D1. 검증
- [ ] `cat package.json | grep '"test"'` 확인 + `npm test` 직접 실행. `--passWithNoTests`가 node 버전 미지원이면 제거.
- [ ] husky pre-commit이 실제 동작하는지(test 차단) 확인.
- [ ] 깨졌으면 스크립트 수정 → Commit — `fix: npm test 스크립트`

### D2. (선택) 신규 순수로직 테스트 추가
- [ ] storyResume는 있음. auth/storyPersistence/uploadStoryImage는 supabase import라 node:test 불가 → 순수 부분만 추출해 테스트(여유 시). 우선순위 낮음.

---

## E. CLAUDE.md 동기화 (Living Document — continuity)

**현황:** Phase 2/3A/3B-1/3C 미반영, 신규 파일 미기재, Sprint 현황 stale, 마지막 6/16.
### E1. 업데이트 (위 A~D 끝난 뒤 — 최종 상태 반영)
- [ ] **Sprint/Phase 진행 현황**: Phase 2(영속화)·3A(Model C)·3B-1(이메일계정)·3C(책장/이미지영속화) ✅ 추가, 3B-2(카카오) 진행중, 3D(Toss) 대기.
- [ ] **Pipeline/신규 파일**: storyPersistence.ts, auth.ts, useAuth.ts, uploadStoryImage.ts, storyResume.ts, Login.tsx, ResetPassword.tsx, generateStoryPdf.ts, 마이그레이션 2개(stories확장, story-images버킷).
- [ ] **Edge Functions 표 / 결제 흐름**: Model C(질문 무료→미리보기 후 결제), 인라인 결제, 이미지 Storage 영속화.
- [ ] **Known Bugs**: C3·C4 → Resolved 이동. 신규: "Quote 밀도(대사) 부족" 추가. Quote fix 결과 반영.
- [ ] **Cleanup 리스트**: B에서 제거한 것 제거 표시.
- [ ] **마지막 업데이트** 날짜 갱신.
- [ ] Commit — `docs: CLAUDE.md Phase 2~3C 동기화`

---

## F. 콘텐츠 품질 — Quote(대사) 밀도 (edge 배포 필요)

**근본원인(감사):** dialogueBlock "대사 권장 X 강제" → LLM 보수적, 매 페이지 대사 거의 0. validator는 -15p 감점만, repair는 Quote 부재 페이지 특정 안 함.
**⚠️ 먼저 검증:** 1회 생성 variance인지 체계적인지 — 같은 Q&A로 2-3회 생성해 Quote 밀도 샘플링(유저 도움 또는 로그).

### F1. dialogueBlock 강화
- [ ] `_shared/prompts/storybook/dialogueBlock.ts`: "권장" → "**매 페이지 1-2개 대사는 그림책 표준**(캐릭터 등장·상호작용·감정전환 장면)". 대사 견본 2-3개 추가(대사가 문장에 자연스럽게 섞인 예시).
### F2. repair 프롬프트 특화
- [ ] `generate-story-pages/index.ts` repair: Quote 부재 페이지를 명시적으로 list로 전달 + "각 페이지에 분위기 맞는 대사 1-2개 삽입" 지시.
### F3. 배포 + 검증(유저)
- [ ] `supabase functions deploy generate-story-pages` → 책 생성 → Quote 밀도 개선 확인(로그 globalIssues에 Quote 경고 줄어드는지).
- [ ] node:test (pure 로직 변경 시) + Commit — `feat: 대사 밀도 강화 (dialogueBlock + repair 특화)`

> ⚠️ 절대룰: gpt-4o 모델 유지(캐싱). edge 변경이라 배포 필요. 한 번에 한 변수(F1·F2 같이 배포 후 효과 측정).

---

## 권장 실행 순서
**A(PDF) → B(dead code) → C(lint) → D(test 검증) → E(CLAUDE.md) → F(Quote 품질).**
- A는 유저 1순위 + 눈에 보이는 기능.
- B·C·D는 안전한 정리(카카오 구현 전 깨끗이).
- E는 정리 끝난 상태를 문서화.
- F는 콘텐츠 품질(별도 — edge 배포·검증 필요).

각 항목은 독립이라 순서 조정 가능. 카카오 심사 통과되면 이 플랜 멈추고 3B-2로.

## Self-Review
- 감사로 검증된 항목만(dead code 0-import 확인, lint 실측, Quote 근본원인). 추측 0.
- 절대룰: A~E는 Edge 변경 0(F만 edge). gpt 모델 무관, 실물책 무관, 브랜치 격리(`chore/pre-kakao-cleanup` 또는 항목별).
- 미해결/주의: PDF 한글 폰트(html2canvas 방식으로 우회), Quote는 "체계적 vs variance" 먼저 검증, exhaustive-deps는 신중(범위 밖 가능).
