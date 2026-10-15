-- free_book_grants: 「계정당 한 권은 끝까지 무료」의 **원장**. (2026-10-13 편집장 결정 A)
--
-- ## 왜 이 표가 따로 있나 — 이용권(story_credit_lots)을 재사용하지 않는 이유
--
-- 이용권 표에 「0원 lot」을 넣는 안을 먼저 봤고, 기각했다. 그 표의 두 열이 **환불 계산의
-- 재료**이고 둘 다 양수 제약을 달고 있다(`order_total_krw > 0` · `single_price_krw > 0`).
-- 약관이 「단품 상품의 판매가격(**결제 당시** 9,900원)」으로 환불액을 약속하므로 그 제약은
-- 느슨하게 둘 수 없다. 무료 권한을 그 표에 끼우면 환불 산식이 0원 결제를 만나게 된다.
--
-- ## 「계정당 1권」을 **스키마가** 강제한다
--
-- `user_id`가 **기본키**다. 코드 규율("한 번만 주기로 했잖아")로는 세 번 실패한 리포다
-- (DEV-LESSONS C27 — 결제 플래그가 같은 이유로 세 번 샜다). 두 번째 발급은 애플리케이션이
-- 아니라 **DB가** 거절한다. 동시 요청 둘이 들어오면 하나는 PK 충돌로 떨어진다.
--
-- ## 클라이언트 접근 0
-- service role 전용(`payment_orders`·`story_credit_lots`와 같은 패턴). RLS enable + 정책 0개.
-- 이 표를 클라가 쓸 수 있으면 **무료로 책을 여는 경로**가 열린다.
--
-- ## FK 를 걸지 않는다 — 결제 원장의 입장을 따른다
-- `payment_orders`가 「원장은 상품 생명주기와 독립적으로 보존된다」며 FK 를 의도적으로 두지
-- 않았다. 이 표도 같다 — 책이 지워져도 「이 계정은 무료 권한을 썼다」는 사실은 남아야 한다
-- (안 남으면 책을 지우고 다시 받는 경로가 생긴다).

create table if not exists public.free_book_grants (
  -- 🔴 PK = 계정당 1권. 이 한 줄이 이 기능의 유일한 상한이다.
  user_id    uuid primary key,
  -- 어느 책에 썼나. 되돌리기·CS 응대의 재료이고, 멱등 판정에도 쓴다.
  story_id   uuid not null,
  granted_at timestamptz not null default now()
);

alter table public.free_book_grants enable row level security;
revoke all on table public.free_book_grants from anon, authenticated;

-- ── 자격 판정 — **한 곳**에만 적는다 ────────────────────────────────────────
--
-- 🔴 읽기(화면이 무엇을 그릴지)와 쓰기(실제 발급)가 **같은 식**을 써야 한다. 식이 둘로
--    갈리면 「화면은 무료로 보여 준다는데 눌러도 안 열리는」 상태가 나고, 그 모양은 결제
--    화면에서 가장 비싸다. 그래서 두 RPC 가 이 함수만 부른다.
--
-- 반환: null = 자격 있음 · 그 외 = 막힌 이유(호출부가 사람 말로 바꿀 재료).
create or replace function public.free_book_blocker(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    -- ① 이미 무료 권한을 썼다
    when exists (select 1 from public.free_book_grants g where g.user_id = p_user_id)
      then 'already_granted'
    -- ② 이미 돈을 낸 책이 있다 — 편집장 결정 A-1 「결제 완료 책이나 무료 완성 책이 이미
    --    있으면 무료 권한 없음」. 무료로 열린 책도 payment_status='paid' 가 되므로 ①과
    --    겹치지만, ①이 지워지는 날에도 이 조건이 남아야 한다(두 겹으로 둔다).
    when exists (
      select 1
        from public.stories s
        join public.child_profiles c on c.id = s.child_profile_id
       where c.parent_id = p_user_id
         and s.payment_status = 'paid'
    ) then 'has_paid_book'
    else null
  end;
$$;

-- ── 읽기: 화면이 「무료로 보기」를 띄울지 결정하는 근거 ──────────────────────
create or replace function public.free_book_eligibility(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_blocker text;
  v_story   uuid;
begin
  v_blocker := public.free_book_blocker(p_user_id);
  select g.story_id into v_story from public.free_book_grants g where g.user_id = p_user_id;
  return jsonb_build_object(
    'eligible', v_blocker is null,
    'reason',   v_blocker,
    'storyId',  v_story  -- 이미 썼다면 어느 책이었나(책장에서 그 책으로 보내는 데 쓴다)
  );
end;
$$;

-- ── 쓰기: 발급과 열기는 **한 트랜잭션**이다 ─────────────────────────────────
--
-- 잠금 순서는 `spend_story_credit`(20261006210000)을 그대로 따른다. 그 함수가 이 순서를
-- 틀렸다가 검수에서 [심각]을 받았다: 「이미 paid 면 안 쓴다」를 **잠금 없는 SELECT** 로
-- 읽어서, 더블탭·재시도 두 호출이 둘 다 커밋 전 상태를 보고 통과했다. 책 행을 **가장 먼저**
-- 잠그면 두 번째 호출이 첫 호출의 커밋을 기다렸다가 갱신된 상태를 본다.
create or replace function public.claim_free_book(
  p_user_id  uuid,
  p_story_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paid    text;
  v_blocker text;
  v_granted uuid;
begin
  -- ① 🔴 **소유권 확인과 잠금을 한 문장으로** 한다. (2026-10-14 reviewer [심각])
  --
  -- 초판은 소유권을 `exists(...)` 로 먼저 묻고, **그다음** 책 행을 잠갔다. 그 사이에
  -- 책이 지워지면 잠금 select 가 0행이라 `v_paid` 가 null 이 되고, 'paid' 분기를 건너뛰어
  -- 자격을 통과한 뒤 **권한을 발급**하고(grants 행 생성) `update stories` 는 0행이 된다.
  -- 즉 **없는 책에 무료 한 권이 타버린다** — 손님이 한 권을 잃고 열린 책은 없다.
  -- 같은 창으로 소유자가 바뀔 수도 있다(`claim-story` 가 미결제 책의 소유를 옮긴다).
  --
  -- 두 질문을 한 문장에 넣으면 창이 사라진다. `for update of s` 로 **stories 행만** 잠근다
  -- (프로필 행까지 잠그면 그 계정의 다른 흐름이 막힌다).
  select s.payment_status into v_paid
    from public.stories s
    join public.child_profiles c on c.id = s.child_profile_id
   where s.id = p_story_id
     and c.parent_id = p_user_id
   for update of s;

  if not found then
    -- 존재 여부를 드러내지 않는다(`spend_story_credit`·confirm-payment 와 같은 은닉).
    -- 「내 것이 아니다」와 「없다」가 같은 응답이다.
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_paid = 'paid' then
    -- 이미 열려 있다(경쟁 호출이 먼저 열었거나, 돈을 낸 책이다).
    -- 🔴 **권한을 소모하지 않는다** — 이미 열린 책에 무료 한 권을 태우면 손님이 한 권을 잃는다.
    select g.story_id into v_granted
      from public.free_book_grants g
     where g.user_id = p_user_id and g.story_id = p_story_id;
    return jsonb_build_object(
      'ok', true, 'already', true, 'granted', v_granted is not null
    );
  end if;

  -- ② 자격 — 읽기 RPC 와 **같은 함수**로 판정한다
  v_blocker := public.free_book_blocker(p_user_id);
  if v_blocker is not null then
    return jsonb_build_object('ok', false, 'reason', v_blocker);
  end if;

  -- ③ 발급 — 동시 요청은 PK 가 거절한다. 0행이면 그 사이 다른 책에 썼다는 뜻이다.
  insert into public.free_book_grants (user_id, story_id)
  values (p_user_id, p_story_id)
  on conflict (user_id) do nothing;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'already_granted');
  end if;

  -- ④ 열기 — ③과 같은 트랜잭션이다. 나뉘면 「권한은 썼는데 책은 안 열린」 상태가 남는다.
  update public.stories
     set payment_status = 'paid',
         last_saved_at  = now()
   where id = p_story_id;

  return jsonb_build_object('ok', true, 'already', false, 'granted', true);
end;
$$;

-- ── 경계 ────────────────────────────────────────────────────────────────────
-- 세 함수 전부 service role 전용. 클라가 직접 부를 수 있으면 자격 판정을 우회할 수 있다.
revoke all on function public.free_book_blocker(uuid) from public, anon, authenticated;
revoke all on function public.free_book_eligibility(uuid) from public, anon, authenticated;
revoke all on function public.claim_free_book(uuid, uuid) from public, anon, authenticated;
grant execute on function public.free_book_blocker(uuid) to service_role;
grant execute on function public.free_book_eligibility(uuid) to service_role;
grant execute on function public.claim_free_book(uuid, uuid) to service_role;
