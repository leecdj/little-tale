-- 이용권 잔량을 **본인만** 읽는다 (묶음 Task 9 · ADR-0064).
--
-- ## 왜 필요한가
--
-- `20261006170000` 이 `story_credit_lots` 에 RLS 를 켰지만 **정책을 하나도 안 달았다.**
-- RLS 가 켜지고 정책이 없으면 그 표는 `anon`·`authenticated` 에게 **행이 0개**다 —
-- 적립은 service_role(Edge)이 하므로 쓰기는 멀쩡히 돌았고, 그래서 결함이 안 보였다.
-- 그런데 화면이 잔량을 읽어야 하는 순간(페이월 우회·책장 머리 줄) 모두가 0권이 된다.
--
-- ## 왜 Edge 함수가 아니라 정책인가
--
-- 이 리포는 본인 소유 데이터를 **프런트가 RLS 로 직접 읽는 것이 관례**다(`stories`·
-- `child_profiles` 가 그렇다). Edge 를 거친 선례(F9 공유 링크)는 **남의 책**을 읽혀야 해서
-- 화이트리스트가 필요했던 경우고, 여기는 `auth.uid()` 본인 행뿐이라 그 이유가 없다.
-- Edge 를 하나 더 두면 배포 대상이 늘고(절대룰 #3) 왕복이 하나 더 생긴다.
--
-- ## 🔴 읽기만 연다
--
-- `insert`·`update`·`delete` 정책은 **만들지 않는다.** 클라이언트가 이 표에 쓸 수 있으면
-- **이용권을 스스로 발행**할 수 있고, 그건 페이월을 0원으로 여는 길이다 —
-- 2026-07-28 보안 감사가 `stories` INSERT 로 `paid` 를 자가발급하던 바로 그 결함이다.
-- 적립은 `confirm-payment`·`toss-webhook`(service_role), 차감은 `spend_story_credit`
-- (security definer) 만 한다. 그 둘은 RLS 를 우회하므로 이 정책이 그들을 막지 않는다.
--
-- ⚠️ `remaining` 을 클라이언트가 못 고치는 것이 이 설계의 전부다. 나중에 「화면에서 바로
--    쓰게 하자」며 update 정책을 열고 싶어지면, 그건 RPC 를 하나 더 만들 일이지
--    이 표를 쓰기 가능하게 할 일이 아니다.

do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename  = 'story_credit_lots'
       and policyname = 'story_credit_lots_select_own'
  ) then
    create policy story_credit_lots_select_own
      on public.story_credit_lots
      for select
      to authenticated
      using (user_id = auth.uid());
  end if;
end $$;
