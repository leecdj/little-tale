-- spend_story_credit: 이용권 1장을 써서 책 한 권을 연다. **한 트랜잭션 안에서.** (2026-10-06)
--
-- ## 왜 RPC 인가 — 둘로 나누면 돈이 사라진다
--
-- 「차감」과 「책 열기」를 애플리케이션에서 두 번의 UPDATE 로 하면 그 사이에서 실패했을 때
-- **이용권만 없어지고 책은 안 열린다.** 환불 근거도 애매해진다(결제는 오래전이고 이번 건은
-- 결제 기록이 없다). 그래서 둘을 DB 트랜잭션 하나로 묶는다.
--
-- ## 왜 소유권을 여기서 또 보나
-- 호출부(Edge)가 이미 보지만, 이 함수는 service role 로 돌아 **RLS 를 우회**한다.
-- 호출부를 믿으면 그 한 곳이 뚫릴 때 남의 책이 열린다. 경계는 스스로 지킨다.
--
-- ## 차감 순서 — 먼저 만료될 것부터
-- `expires_at` 오름차순. 늦게 산 것을 먼저 쓰면 **먼저 산 것이 만료돼 사라진다**(손님 손해).
-- `storyCredits.ts` 의 `pickLotToSpend` 와 **같은 규칙**이다 — 두 곳이 다른 순서를 쓰면
-- 화면이 보여주는 잔량과 실제로 빠지는 것이 어긋난다.
--
-- ## 동시성
-- `FOR UPDATE` 로 그 행을 잠근다. 같은 유저가 두 탭에서 동시에 눌러도 한 장만 빠진다.
create or replace function public.spend_story_credit(
  p_user_id uuid,
  p_story_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lot   public.story_credit_lots%rowtype;
  v_owned boolean;
  v_paid  text;
begin
  -- ① 소유권 — stories.child_profile_id → child_profiles.parent_id
  select exists (
    select 1
      from public.stories s
      join public.child_profiles c on c.id = s.child_profile_id
     where s.id = p_story_id
       and c.parent_id = p_user_id
  ) into v_owned;
  if not v_owned then
    -- 존재 여부를 노출하지 않는다 — 소유가 아니면 「없음」과 같은 답(storyOwnership 과 같은 입장).
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  -- ② 이미 열린 책이면 **이용권을 쓰지 않는다.** 쓰면 한 책에 두 장이 나간다.
  select payment_status into v_paid from public.stories where id = p_story_id;
  if v_paid = 'paid' then
    return jsonb_build_object('ok', true, 'already', true, 'spent', 0);
  end if;

  -- ③ 쓸 수 있는 lot 중 **먼저 만료될 것**을 잠그고 고른다
  select * into v_lot
    from public.story_credit_lots
   where user_id = p_user_id
     and remaining > 0
     and expires_at > now()
   order by expires_at asc, created_at asc, id asc
   for update
   limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_credit');
  end if;

  -- ④ 차감 + 열기 — 둘이 같은 트랜잭션이다
  update public.story_credit_lots
     set remaining = remaining - 1
   where id = v_lot.id;

  update public.stories
     set payment_status = 'paid',
         last_saved_at  = now()
   where id = p_story_id;

  return jsonb_build_object(
    'ok', true,
    'spent', 1,
    'lot_id', v_lot.id,
    'remaining_in_lot', v_lot.remaining - 1
  );
end;
$$;

-- 🔴 호출은 **service role 만**. anon/authenticated 가 직접 부르면 자기 책을 공짜로 열 수 있다
--    (p_user_id 를 자기 것으로 넣으면 소유권 검사는 통과한다 — 막는 것은 「이용권 없이」가 아니라
--    「이 함수 자체」다). Edge 함수가 JWT 로 유저를 확인한 뒤 service role 로 부른다.
revoke all on function public.spend_story_credit(uuid, uuid) from public;
revoke all on function public.spend_story_credit(uuid, uuid) from anon;
revoke all on function public.spend_story_credit(uuid, uuid) from authenticated;
grant execute on function public.spend_story_credit(uuid, uuid) to service_role;
