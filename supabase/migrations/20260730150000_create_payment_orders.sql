-- payment_orders: 서버측 주문 원장 (보안 10단계 선배선, 2026-07-30)
--
-- 왜: 결제 금액·대상의 진실을 서버가 소유해야 클라 금액 위조와 paymentKey 재사용을
-- 대조로 거부할 수 있다(계획서 §10 성공기준 ②③). create-payment-order가 쓰고
-- confirm-payment·toss-webhook이 대조한다.
--
-- 클라이언트 접근 0 — service role 전용. RLS enable + 정책 0개 = anon/authenticated 전면 차단
-- (스토리지 열거 사고와 같은 패턴 예방: 기본 공개를 신뢰하지 않는다).
create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  -- ⚠️ 의도적으로 FK 없음(검수 반영 2026-07-30): 결제 원장은 상품(스토리) 생명주기와
  -- 독립적으로 보존돼야 한다 — cascade면 유저의 정상 스토리 삭제(deleteStoryEverywhere)가
  -- 결제 증빙을 지우고, restrict면 결제한 책을 삭제할 수 없게 된다(ADR-0012 삭제 정직성 충돌).
  -- 전자상거래법상 대금결제 기록은 5년 보존 대상이라 원장 잔존이 법적으로도 맞다.
  story_id uuid not null,
  user_id uuid not null,
  amount integer not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'failed')),
  -- 승인에 사용된 Toss paymentKey. unique = 같은 키로 두 주문 승인 불가(재사용 거부의 DB 층 방어)
  payment_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payment_orders enable row level security;

create index if not exists payment_orders_story_id_idx on public.payment_orders (story_id);
create index if not exists payment_orders_user_id_idx on public.payment_orders (user_id);
