# Toss 실결제 사전 준비 (feat/payment-prep-toss)

## 목표 (무엇을·왜)
Toss 심사 통과 시 "키만 꽂으면" 결제가 붙는 구조로 리팩터하고, **서버측 결제 강제(P1)** 를 넣는다. 지금은 mock 이지만 게이트웨이 추상화·확정 결제 플로우·서버 게이트를 미리 완성해 두어, Toss 키 발급 후 프론트/백엔드 대수술 없이 활성화만 하면 되게 한다.

## 성공기준 (측정 가능)
- `src/lib/payments.ts` 단일 진입점(`requestPayment`)만 결제를 호출한다. `PreviewStory` 인라인 `setTimeout` 결제 mock 제거.
- 익명 = 2단계(계정 모달 → 결제 시트), 로그인 = 1단계(결제 시트만, 이메일 재입력 0).
- 결제 완료 화면 = "나의 책장에서 보기"(primary) + "새 이야기 만들기"(secondary), **모바일에도** 노출.
- 클라이언트가 `payment_status`를 직접 UPDATE하는 경로 0건 — 전부 `confirm-payment` Edge(서비스롤) 경유. DB에서 `authenticated`의 `UPDATE(payment_status)` REVOKE.
- 유료 페이지 이미지(`pageNumber > FREE_PREVIEW_PAGES`)는 `stories.payment_status='paid'` 확인 없이는 402(fail-closed). cover·무료 2p·초상은 무검증(무료 퍼널).
- `npm run typecheck` + `npm test` 전체 통과.

## 변경 지점
### 커밋 1 — 게이트웨이 추상화 + 플로우 재구성 (프론트)
- `src/lib/payments.ts` (신규): `requestPayment({storyId,amount,orderName})` mock(1.5s) + Toss SDK seam(`VITE_TOSS_CLIENT_KEY`, `loadTossPayments`). `validatePaymentAccountForm()` 순수 검증 로직 추출.
- `src/lib/payments.test.ts` (신규): 익명/로그인 분기 검증 + mock 성공.
- `src/pages/PreviewStory.tsx`: `handleInlinePay` → `payStep`('account'|'checkout') 2단계로 분해. 익명=계정→결제, 로그인=결제만. 결제 호출은 `requestPayment` 경유. 결제 Dialog UI 재구성(provider 버튼 배열, 이메일만 활성 + 카카오 seam 주석, 로그인 유저 이메일 입력 제거). Completion Section을 모바일에도 렌더.

### 커밋 2 — confirm-payment Edge + 클라 전환
- `supabase/functions/confirm-payment/index.ts` (신규): 유저 JWT 확인 → 소유권 검증 → 서비스롤로 `payment_status='paid'`. Toss 검증 seam(`TOSS_SECRET_KEY` → `/v1/payments/confirm`) 스텁.
- `supabase/config.toml`: `[functions.confirm-payment] verify_jwt = true`.
- `src/lib/storyPersistence.ts`: `confirmPayment()` wrapper 추가, 기존 `setPaid`/`markInProgressPaid` deprecated 주석. `PreviewStory` 호출부 전환.

### 커밋 3 — 서버측 결제 게이트 (P1)
- `supabase/functions/_shared/constants.ts`: `FREE_PREVIEW_PAGES=2` 추가(클라 값과 일치 주석).
- `supabase/functions/generate-images/index.ts`: `type==='page' && pageNumber>FREE_PREVIEW_PAGES` → `storyId` 필수 + 서비스롤 paid 확인, 미결제 402. 순수 판정 `requiresPaidGate()` 추출 + 테스트.
- `src/pages/PreviewStory.tsx`: `fetchPageImageOnce` body에 `storyId`(sessionStorage `dbStoryId`) 추가.
- `supabase/migrations/*`: `REVOKE UPDATE (payment_status) ON public.stories FROM authenticated;`

## 영향 분석
- **payment_status 쓰기 전수**(grep): `storyPersistence.ts`의 `setPaid`/`markInProgressPaid`(UPDATE), `getOrCreateInProgressStory`(INSERT default 'unpaid' — REVOKE UPDATE 무관). `StoryStudio.tsx`는 read-only. → UPDATE 경로 2개만 confirm-payment로 전환.
- **generate-images 호출부 전수**: `PreviewStory.fetchPageImageOnce`(1곳, 페이지+재시도+재열람 self-heal 공통). cover 경로는 `type:'cover'`(별도) — 무검증 유지.
- **무료/유료 양쪽**(절대룰 #6): cover·무료 2p·초상 무검증(무료 퍼널 보존), 유료 3p~만 게이트.

## 잔여 구멍 (정직)
mock 단계에서 confirm-payment는 클라 주장(storyId 소유)만 검증하고 실결제는 검증 안 함 → **진짜 결제 강제는 `TOSS_SECRET_KEY` 넣어 Toss confirm 활성화 시 완성**. 지금은 소유자면 결제 없이도 paid 마킹 가능(구조만 완비).
