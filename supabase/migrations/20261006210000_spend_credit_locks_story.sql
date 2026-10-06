-- spend_story_credit 수정: **책 행을 먼저 잠근다.** (2026-10-06 검수 [심각])
--
-- ## 무엇이 틀렸나
--
-- 앞선 판(20261006190000)은 「이미 paid 면 이용권을 안 쓴다」를 **잠금 없는 SELECT** 로 읽었다:
--
--     select payment_status into v_paid from public.stories where id = p_story_id;  -- ← 락 없음
--     if v_paid = 'paid' then return ...;
--
-- 그래서 더블탭·네트워크 재시도로 **동시에 두 호출**이 들어오면 둘 다 커밋 전 상태를 읽어
-- 똑같이 「아직 안 샀다」를 본다. 뒤의 `FOR UPDATE` 는 **이용권 lot 행만** 잠그므로:
--
--   · 살아 있는 이용권이 2장 이상이면 → 둘 다 통과해 **한 책에 2장이 빠진다**
--   · 정확히 1장이면 → 두 번째는 `remaining > 0` 을 더는 만족 못 해 `no_credit`(402)을 받는다.
--     이미 열린 책인데 「이용권 없음」이라고 답한다 — 둘 다 돈이 걸린 오답이다.
--
-- 🔴 그리고 앞 판의 주석이 **「두 탭에서 동시에 눌러도 한 장만 빠진다」고 단언**하고 있었다.
--    코드가 보장하지 않는 것을 주석이 보장했다.
--
-- ## 고침 — 리포에 이미 있던 패턴
-- `merge_story_pages`(20260731100000)가 같은 문제를
-- `SELECT … FROM public.stories WHERE id = p_story_id FOR UPDATE` 로 막는다. 그대로 따른다.
-- 책 행을 **가장 먼저**(소유권 확인 직후, lot 조회 **전**) 잠그면 두 번째 호출은 첫 호출의
-- 커밋을 기다렸다가 갱신된 `payment_status='paid'` 를 보고 올바르게 조기 반환한다.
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
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  -- ② 🔴 **책 행을 잠근다. 읽기 전에.** 여기가 이 수정의 전부다 —
  --    잠그지 않으면 아래 「이미 paid 면 안 쓴다」가 check-then-act 레이스에 그대로 노출된다.
  select payment_status into v_paid
    from public.stories
   where id = p_story_id
   for update;

  if v_paid = 'paid' then
    -- 경쟁 호출이 먼저 열었다 — 이용권을 쓰지 않고 멱등하게 끝낸다.
    return jsonb_build_object('ok', true, 'already', true, 'spent', 0);
  end if;

  -- ③ 쓸 수 있는 lot 중 먼저 만료될 것을 잠그고 고른다.
  --    ⚠️ 정렬 키가 `storyCredits.ts` 의 `pickLotToSpend` 와 **완전히 같지는 않다**
  --       (여기는 expires_at → created_at → id, 저쪽은 expires_at → id).
  --       `expires_at` 이 정확히 같은 두 lot 은 서로 다른 결제에서 파생되므로 실무상 거의 없지만,
  --       UI 가 그 함수를 쓰기 전에 둘을 맞출 것(검수 지적 2026-10-06).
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

-- 권한은 앞 판에서 이미 설정됐지만, `create or replace` 가 소유자/권한을 유지하므로
-- 명시적으로 다시 못박아 둔다(이 파일만 봐도 경계가 보이게).
revoke all on function public.spend_story_credit(uuid, uuid) from public;
revoke all on function public.spend_story_credit(uuid, uuid) from anon;
revoke all on function public.spend_story_credit(uuid, uuid) from authenticated;
grant execute on function public.spend_story_credit(uuid, uuid) to service_role;
