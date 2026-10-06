-- story_credit_lots: 이용권(「남은 이야기」)을 **구매 건 단위**로 보관한다. (2026-10-06)
--
-- ## 왜 합계 열 하나가 아닌가
--
-- 초안은 `story_credits(user_id, balance)` — 정수 하나였다. 편집장 확정 둘이 그걸로는 계산 불가다:
--   · 유효기간이 **결제일로부터 180일**이고 결제 건마다 따로 센다 → 건별 만료일이 필요
--   · 환불이 **결제 총액 − (쓴 권수 × 단품가)** 인데 묶음마다 총액이 다르다 → 건별 금액이 필요
-- 그래서 잔량을 lot 들의 합으로 **계산**한다. 합계를 따로 저장하지 않는다 —
-- 진실이 둘이 되면 어긋나는 날이 오고, 그날 어느 쪽이 맞는지 아무도 모른다.
--
-- ## 클라이언트 접근 0
-- service role 전용(payment_orders 와 같은 패턴). RLS enable + 정책 0개 = anon/authenticated 전면 차단.
-- 잔량을 클라가 쓸 수 있으면 **무료로 책을 여는 경로**가 열린다.
--
-- ## FK 를 걸지 않는 이유 — 원장의 입장을 그대로 따른다
-- `payment_orders` 는 "결제 원장은 상품 생명주기와 독립적으로 보존돼야 한다"며 FK 를 **의도적으로**
-- 두지 않았다(5년 보존). 그 표를 참조하는 이 표도 같은 입장을 취한다 — 참조 무결성이 필요한 지점은
-- «한 주문이 두 번 적립되지 않는 것» 하나뿐이고, 그건 아래 unique 인덱스가 직접 막는다.
create table if not exists public.story_credit_lots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  -- 이 lot 을 만든 결제. payment_orders.id 를 가리키지만 FK 는 걸지 않는다(위 주석).
  order_id uuid not null,
  -- 'bundle3' | 'bundle5'. 단품('single')은 적립이 0이라 lot 이 생기지 않는다.
  product_key text not null,
  -- 적립 당시 권수. 이 결제로 «이용권에 쌓인» 수이지 산 권수가 아니다
  -- (3권을 사면 그 자리에서 1권이 열리므로 granted = 2).
  granted integer not null check (granted > 0),
  remaining integer not null check (remaining >= 0),
  -- 🔴 환불 재료 둘을 결제 시점에 **박아 둔다.** 라이브 카탈로그를 다시 보면 안 된다 —
  --    약관이 「단품 상품의 판매가격(**결제 당시** 9,900원)」이라고 약속하므로, 나중에 가격을
  --    올리면 옛 구매자의 환불액이 계약 문구와 달라진다(2026-10-06 검수 [심각]).
  order_total_krw integer not null check (order_total_krw > 0),
  single_price_krw integer not null check (single_price_krw > 0),
  -- 결제일 + CREDIT_VALID_DAYS(180). 서버가 계산해 넣는다(DB default 로 두지 않는다 —
  -- 유효기간 상수의 단일 진실은 `_shared/pricing.ts` 이고, 두 곳에 두면 갈라진다).
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (remaining <= granted)
);

alter table public.story_credit_lots enable row level security;

-- 🔴 한 주문이 두 번 적립되면 **공짜 책이 생긴다.** 승인 재시도와 웹훅 중복은 실재하는 경로다
--    (toss-webhook 이 confirm-payment 가 놓친 결제를 되살리므로 둘이 같은 주문을 볼 수 있다).
create unique index if not exists story_credit_lots_order_uniq
  on public.story_credit_lots (order_id);

-- 잔량 조회는 «안 만료되고 남은 것»만 본다. 쓰는 쪽이 매번 그 조건을 다시 쓰지 않게 부분 인덱스를 둔다.
create index if not exists story_credit_lots_user_live
  on public.story_credit_lots (user_id, expires_at)
  where remaining > 0;

-- ── payment_orders 확장 ────────────────────────────────────────────────────
-- 🔴 **파괴적 변경 금지.** 이 표는 전자상거래법상 5년 보존 대상이다(원본 마이그레이션 주석).
--    열 추가와 제약 «완화»만 한다 — 삭제·타입 변경은 하지 않는다.

-- 무엇을 샀는가. 기존 행은 null(단품만 팔던 시절) — 소비부는 null 을 'single' 로 읽어야 한다.
alter table public.payment_orders add column if not exists product_key text;
-- 이 결제로 이용권에 쌓인 권수. 기존 행은 null(= 0 과 같게 읽는다).
alter table public.payment_orders add column if not exists credits_granted integer;

-- 책장에서 묶음만 사는 경로에서는 대상 story 가 없다. **제약 완화만** 하므로 기존 행은 영향 없다.
-- ⚠️ 열을 지우지 않는다 — 기존 주문의 대상 식별이 사라지면 환불 응대가 불가능해진다.
alter table public.payment_orders alter column story_id drop not null;
