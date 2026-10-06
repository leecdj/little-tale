-- payment_orders.funnel_source: 이 결제를 데려온 유입 출처 꼬리표
--
-- ## 왜 (2026-10-06)
-- 관리자 「유입경로」 표의 **결제·결제율 열이 구조적으로 전부 `direct`** 였다.
-- 원인: `confirm-payment`·`toss-webhook`이 `bumpFunnel("payment_confirmed")`를 차원 없이
-- 불렀고 `funnelCounter.ts`가 `p_source`를 `'direct'`로 접었다. 서버는 브라우저의
-- `sessionStorage`(출처가 사는 곳)를 모르기 때문이다.
-- 그래서 「인스타가 방문 몇 명을 데려왔나」는 보이는데 **「결제 몇 건을 데려왔나」는 영영
-- 안 보였다.** 집계 행(`funnel_events`)만 남는 구조라 소급 복원도 불가다.
--
-- ## 왜 결제 성공 화면의 클라 이벤트가 아니라 원장인가
-- 출처는 `sessionStorage`에 산다. 인스타 인앱 브라우저에서 외부 브라우저로 튕기면 세션이
-- 갈려 출처가 소실되고, **결제는 대개 그 튕긴 뒤에 일어난다.** 즉 가장 중요한 단계가 가장
-- 잘 소실되는 자리다. 결제창을 열기 **전**(주문 발급 시점)에 박아 두면 그 구간을 건넌다.
--
-- ## 계약
-- 🔴 꼬리표는 **닫힌 허용 목록**(`_shared/clientFunnelStages.ts` `CLIENT_FUNNEL_SOURCES`)을
--    통과한 짧은 라벨뿐이다. 서버가 `normalizeFunnelSource`로 접어서 넣으므로 임의 문자열이
--    이 열에 들어올 수 없고, 그래서 **PII가 될 수 없다**(개인이 아니라 채널을 가리킨다).
-- 🔴 `payment_orders`는 전자상거래법상 5년 보존 대상이다 — **열 추가만** 한다
--    (`20260730150000_create_payment_orders.sql:9-14`). 삭제·타입 변경·제약 강화 금지.
-- 기존 행은 `null`이다(이 열이 없던 시절의 주문). 귀속은 결제의 조건이 아니라 부가 정보라
-- `not null`을 걸지 않는다 — 걸면 귀속 실패가 결제를 막는다.
alter table public.payment_orders add column if not exists funnel_source text;

-- 출처별 결제를 세는 질의가 이 열로 들어온다(관리자 표는 funnel_events를 보지만,
-- 원장 쪽 교차 확인·환불 응대에서 이 열로 찾는다).
create index if not exists payment_orders_funnel_source_idx
  on public.payment_orders (funnel_source);
