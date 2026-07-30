# 텍스트 페이월 C안 구현 스펙 v2 (ADR-0019 실행)

> **상태**: v1 설계검토 반영 → 재검토 → 구현
> **결정 근거**: `docs/decisions/0019-text-paywall-server-authority.md` (C안 accepted 2026-07-30)
> **v1→v2**: design-reviewer 위험 13건 반영. vault 테이블 폐기 → **variationSeed 저장 + 순수함수 재유도** (리뷰어 열린 질문 2 채택). 라인 좌표는 origin/main(`2442c444`) 기준으로 갱신.

## 0. 목표·성공기준 (불변)

**목표**: 결제 전 20장 전문이 브라우저로 배달되는 것을 서버에서 막되 **결제 후 대기는 0으로 유지**.
성공기준: ①무료 4장+표지 무검증 그대로 ②미결제 세션 sessionStorage·응답 본문에 5장 이상 텍스트 0건 ③무인증 획득 불가 ④결제 직후 대기 체감 증가 0.

## 1. v2 핵심 통찰 (v1과 달라진 이유)

저작 경로(현행 주 경로)는 **LLM 0콜 순수함수**다: `buildAuthoredBookOutputs({theme, variationSeed, allAnswers, heroName})` (`companionBook.ts:120`). 이 입력 중 DB에 없는 것은 `variationSeed` **하나뿐** (`dbResume.ts:20-33`, ADR-0020 명시). 씨앗 한 컬럼을 저장하면:

- **보관할 본문 자체가 없다** — 결제 시점에 서버가 같은 함수로 재유도(즉시, 0콜). vault·전용 RLS·배달 테이블 전부 불필요.
- **v1 위험 1(무인증 summary fail-open 우회)이 소멸** — summary는 저장할 곳이 필요 없으므로 storyId도 auth도 안 받고 **무조건 strip**. "storyId 빼고 호출" 우회로가 없다.
- **v1 위험 4·5(빈 책·부분 영속)의 근본 봉쇄** — 배달 엣지가 재유도 결과를 service role로 `stories.pages`에 직접 병합-기록. 클라 쓰기에 의존하지 않는다(R4 서버측 종결).
- 저작 경로는 repair를 타지 않음을 확인 — `chat-summary-titles:97-122`가 `buildAuthoredBookOutputs` 후 **조기 반환**(S6 repair는 :199+ 레거시 전용) → 재유도 결과 = 요약 시점 결과 (결정론 divergence 0).

## 2. 설계 v2

### 2.1 마이그레이션 1개 (사용자 대시보드 복붙)

```sql
-- 재유도 결손 입력 1개: variationSeed (ADR-0020이 지목한 바로 그 컬럼)
ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS variation_seed integer;
-- 클라 저장 허용 (20260711000000의 컬럼 화이트리스트 GRANT 관례를 따라 명시)
GRANT UPDATE (variation_seed) ON public.stories TO authenticated;
```
(INSERT는 기존 전체-컬럼 GRANT 확인 후 필요 시 동일 추가 — 구현 시 `20260711000000` 실물 대조.)

### 2.2 서버

**A. `chat-summary-titles` (저작 분기만, S2 봉쇄)**
- 응답 outline20에서 `page > FREE_PREVIEW_PAGES`인 행의 `storyText`를 **무조건 제거** (auth·storyId 불요 — 재유도가 있으므로 fail-open 딜레마 자체가 없다. v1 위험 1 해소).
- `beat`·`sceneSpec`·`pageRole` 유지 (본문 아님 — fg 이미지·연출용).
- 응답에 `paidTextAuthored: true` 추가 — 클라 bg 단계 no-op 신호. **소비 계약**: `PreviewStory`가 이 값으로 `previewTextGen='done'` 전이 (v1 리뷰 "orphan 위험" 지적 반영 — 소비부를 같은 PR에서 배선).
- 레거시 LLM 분기(:125+): outline에 storyText가 원래 없음 — 변경 0.

**B. `generate-story-pages` (S1 봉쇄 + 배달 단일화)**
- `pageRange.end <= FREE_PREVIEW_PAGES`: 현행 그대로 무검증 (성공기준 ①).
- 그 외(유료 범위·range 없음): **LLM/재유도 전에** JWT(`auth.getUser`) + `resolveOwnedStoryId(admin, user.id, body.storyId)` + `payment_status='paid'` — 아니면 401/402 (generate-images :102-167 게이트와 동일 모델). **미결제 선생성 경로는 아예 없다** (성공기준 ③: 무인증 curl → 401).
- paid 통과 시:
  1. **재유도 시도**: stories row의 `answers`·`theme`·`character_data.name`·`variation_seed`(+ companion flag && sprout)로 `buildAuthoredBookOutputs` → 범위 페이지 `{pageNumber, storyText(content), imagePrompt(sceneFromBeat 서버 포트), sceneSpec}` — 0콜·즉시 (성공기준 ④).
  2. 재유도 불가(레거시·seed 없음·비저작)면 현행 LLM 파이프라인 그대로.
  3. **service role로 `stories.pages`에 pageNumber 병합-기록** (기존 행 보존·status 불변) — 클라 쓰기 실패와 무관하게 결제된 책의 본문이 DB에 존재하게 된다 (R4 서버측 종결. v1 위험 4·5 근본 대응).
  4. 응답 = 텍스트 + sceneSpec (paid이므로 반환 정당. 구클라 결제 경로 호환).
- zod: `storyId` 필드를 **스키마에 명시** (v1 위험 3 — `.strip()`이 조용히 삼킴).
- `sceneFromBeat` 서버 포트: `_shared`에 이식 + 프런트와 **동일 케이스 스냅샷 테스트 양쪽 유지** (v1 위험 7 — drift를 테스트로 고정).

### 2.3 클라이언트

**C. 요청 배선 (v1 위험 2)**
- `callGenerateStoryPages`가 `buildEdgeHeaders()`(세션 JWT — generate-images가 쓰는 그것)와 `storyId`(dbStoryId)를 싣는다. summary 호출은 변경 불요(무인증 유지).
- StoryStudio: `saveProgress`에 `variation_seed` 포함 (재유도 전제).

**D. 단계 재정의**
- 미결제 bg 선생성 **제거** — fg(무료 4장) 후 `paidTextAuthored`(또는 저작 outline 확인)로 `previewTextGen='done'`. `runBackgroundText`의 미결제 호출 경로 소멸.
- **배달 함수 `deliverPaidText()` 단일화**: (a) confirm 직후(`completePaidBookInBackground`) (b) Toss 복귀 DB-load에서 `paid && pages<20` (c) 재열람 동일 조건 — 셋 다 이 함수: generate-story-pages(범위=빠진 페이지, JWT) → 텍스트+sceneSpec 병합 → `sceneSpecsRef` 재적재 (v1 위험 6) → 이미지 생성 → `dbCompleteStory`(전량 시 completed — 현행 게이트 유지).
- `syncPagesToDb`가 `status:'completed'`를 **`canMarkCompleted` 조건부로만** 포함 (v1 위험 5 — error 창에서 4장+completed 영구 확정 봉쇄).
- sessionStorage(`generatedStorybook`·`storyGenRequestBase`)는 미결제 구간에서 무료 4장 텍스트만 보유 (성공기준 ②). PR#614의 백업·세션 폴백·복구 카드는 **그대로 유지** (서버 기록의 여벌).
- DB-load `select('*')` → 명시 컬럼 목록으로 (v1 위험 12 — `outline_20`·`messages` 제외; `story_bible`은 self-heal 앵커라 유지).

### 2.4 배포 순서 (⚠️ Vercel 쿼터 상황 반영)

1. 마이그레이션(사용자 SQL 복붙) → AI가 적용 확인(variation_seed select 프로브)
2. **Edge 2종 + 프런트를 같은 창에서** — 현재 Vercel 배포 쿼터가 막혀 있으므로 **프런트 배포가 가능해질 때까지 Edge도 배포 보류** (Edge만 먼저 나가면 구클라 미결제 bg가 402 배너를 봄 — 신클라는 bg 호출 자체가 없어 무해).
3. flag 없음 — pre-launch·실사용자 0 (previewAsync flag 제거와 같은 근거). v1 리뷰 질문 4의 데이터 판정: 실서비스 미공개 + QA 정리 직후라 유저 코호트 없음.

### 2.5 범위 밖·의도적 수용
- `generate-tts` 게이트 (NEXT — 같은 경계 재사용)
- 기존 row의 `outline_20`·**미결제 `stories.pages`**(PR#614 백업이 이미 쓴 20장 — v1 위험 11 지적) 소급 정리: 이미 배달된 텍스트, 별도 정리 배치로
- `scripts/probe_book_gen.mjs` 무인증 full-range 호출 → 401로 깨짐 (v1 위험 10). full-book judge 파킹 중(전환 우선 결정)이라 수용 — 스크립트 상단에 안내 주석 + 후속 항목
- in-progress row 공유(NEXT 4): 유료 경계가 "소유+paid"라 잘못된 row 리스크는 **자기 소유 paid row로 한정**됨 — v1(vault upsert 오염)보다 축소됐지만 근본은 NEXT 4
- LLM 폴백 코호트(저작 불가·seed 없는 레거시)의 결제 후 텍스트 대기(수십초): B안 국소 수용 — 무료 4장을 읽는 동안 진행(이미지도 같은 패턴). 성공기준 ④는 주 경로(저작) 기준

## 3. 회귀 시나리오

| # | 시나리오 | 기대 |
|---|---|---|
| R1 | 무료 미리보기(미결제) | 표지+4장 현행 동일, 5장~ 잠금 placeholder |
| R2 | 미결제 sessionStorage 덤프 | 5장 이상 본문 0건 |
| R3 | 미결제 summary curl(무인증, storyId 없이) | outline20 p5~20 storyText 0건 — **v1 위험 1 재검** |
| R4 | 무인증 generate-story-pages range 5-20 curl | 401, LLM 미호출 |
| R5 | mock 결제 완주 | confirm → 재유도 배달(즉시) → 20장 + stories.pages=20 (서버 기록) |
| R6 | Toss 결제 완주(NOW 1 겸용) | 복귀 후 20장 — 클라 백업 실패해도 서버 기록으로 성립 |
| R7 | 재열람(paid·완전) | 현행 동일 |
| R8 | 재열람(paid·pages<20) | deliverPaidText 채움 (기존 고아 needsTextSelfHeal의 실배선 대체) |
| R9 | 레거시 LLM 폴백 결제 | 결제 후 LLM 생성(수십초, 진행 표시) → 20장 |
| R10 | seed 재유도 = 요약 출력 동일성 | 같은 입력 재유도 결과가 strip 전 outline20과 일치 (계약 테스트) |
| R11 | error 창에서 결제·탭 닫기 | `status='completed'` 미확정 (syncPagesToDb 조건부) |

## 4. 재검토 결과 반영 (v2 재검토 → 최종 구현 확정)

v2 재검토가 지목한 위험과 채택한 처방 — **구현은 아래가 진실**(§2와 다르면 여기가 우선):

| 재검토 위험 | 처방 (구현) |
|---|---|
| 1-A 요약 입력 ≠ DB 저장 배열 (filter 불일치 → 조용히 다른 책) | `src/lib/companionAnswers.ts` `bookAnswers()` 단일 소스 — 요약 호출·`setAnswers` 양쪽 사용. 발산 고정 테스트(paywallText.test.ts "빈 답 1개") |
| 1-B 저장이 1000ms 디바운스뿐 (navigate 취소 레이스) | 요약 완료 시점 `persistRederiveInputs()` **명시 await** (StoryStudio) |
| 1-D R10만으론 배선을 못 잡음 | 위 발산 테스트 + 결제 1회 실측 시 DB answers/seed 덤프 대조(§5 검증계획) |
| 1-E·3-D 재유도 오답이 조용함 ("빈 책"→"다른 책") | **무료구간 체크섬** `freePagesMatch()` — 재유도한 p1~4가 DB의 p1~4와 문자 불일치면 저장·반환 거부 → LLM 폴백(fg 문체 연속). LLM fg 코호트도 자동으로 LLM bg 라우팅 |
| 2-A pages 쓰기 4주체 lost update | **원자 병합 RPC `merge_story_pages`**(마이그레이션 동봉, FOR UPDATE + 소유권 검증 + incoming-비어있지-않은-필드 우선 병합). 클라 3경로(backup·sync·complete) + 서버 배달 전부 이 RPC 경유 — 전체 치환 UPDATE 소멸 |
| 2-B error 창의 부분 sync가 completed 확정 | `syncPagesToDb`: status는 `canMarkCompleted`일 때만 |
| 2-C cover null 덮어쓰기 | cover는 non-null일 때만 update |
| 3-C 마이그레이션↔프런트 창 | `saveProgress`는 seed가 숫자일 때만 `variation_seed` 키를 실음 + 배포 순서(§2.4) 준수 + GRANT 실측 후 프런트 배포 |
| 3-E `outline_20` 소급 정리는 허상 (생산자 0) | §2.5에서 제외 — 잔존 소급 대상은 `stories.pages`(PR#614 백업분)만 |
| 3-F `paidTextAuthored` 소비 미정의 | **플래그 자체를 제거**(orphan 방지) — bg 단계는 코호트 무관 무조건 no-op(`done`), 배달은 결제 후 단일 함수 `deliverPaidText()` |
| (v2 열린 질문 1) 배달 위치 | confirm-payment가 아니라 **generate-story-pages paid 경로** — 결제 크리티컬 경로 무변경, 배달·재생성·self-heal이 한 뇌 |

추가 구현 확정: `deliverPaidText`는 `storyGenRequestBase` 없이도 동작(서버가 stories row에서 재료 백필 — Toss 복귀 새 탭), 배달 응답에 sceneSpec 동봉 + DB pages에도 영속(재열람 이미지 일관성 — v1 위험 6), 재열람 `paid && pages<20` 자동 배달(고아였던 needsTextSelfHeal의 실배선 대체), `probe_book_gen.mjs`는 401로 깨짐을 주석 명시(full-book judge 파킹 중 수용).
