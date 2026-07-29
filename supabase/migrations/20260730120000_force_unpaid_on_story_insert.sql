-- [보안 감사 2026-07-28 P0-1] stories INSERT로 payment_status='paid' 자가 발급 차단
--
-- 무엇이 열려 있었나
--   20260711000000이 `REVOKE UPDATE`만 했다. INSERT는 회수도 컬럼 제한도 없었고,
--   RLS INSERT 정책(20251116143812:46-53)은 child_profile_id 소유만 검사하고
--   payment_status 값은 보지 않는다. 그래서 익명 사용자가 브라우저 콘솔 한 줄로
--     supabase.from('stories').insert({ child_profile_id: <내것>, payment_status: 'paid', ... })
--   를 실행해 결제 없이 'paid' row를 만들 수 있었다. 그 storyId 하나면
--   generate-images의 402 게이트(index.ts:104-116)가 통과한다 — 게이트는 결제 상태만 보고
--   호출자 소유권도, 페이지 내용의 출처도 대조하지 않기 때문에 **범용 게이트 토큰**이 된다.
--
-- 왜 컬럼 GRANT 화이트리스트가 아니라 트리거인가
--   20260711000000이 UPDATE에 쓴 방식(REVOKE 후 19개 컬럼만 재GRANT)은 그 파일 자신이
--   경고했듯 **컬럼이 추가될 때마다 조용히 깨지는 지뢰**다(새 컬럼이 GRANT 목록에 없으면
--   그 컬럼을 쓰는 INSERT가 전부 실패). 트리거는 목록 유지보수가 없고, "권한을 뺏는" 게 아니라
--   "값을 강제"하므로 우회 표면이 더 좁다.
--
-- service_role도 이 트리거를 탄다 — 의도된 것이다.
--   결제 승인은 confirm-payment가 **UPDATE**로 하고(index.ts), INSERT로 'paid'를 만드는
--   정상 흐름은 코드 전체에 0건이다(전수 grep 확인).
--   ⚠️ 다만 이 트리거는 **조용히** 덮어쓴다(RAISE 없음). 훗날 정당한 이유로 INSERT에 'paid'를
--   넣는 흐름이 생기면 에러 없이 'unpaid'로 뒤집혀 디버깅이 어렵다 — 그때는 이 트리거를
--   먼저 확인할 것. 지금 RAISE를 넣지 않는 이유는 정상 흐름(클라가 'unpaid' 명시)에서
--   경고가 매 INSERT마다 쏟아지기 때문이다.
--
-- ⚠️ 검증 방법 주의: 이 방식은 **테이블 레벨 INSERT 권한을 건드리지 않는다.**
--   따라서 `information_schema.column_privileges`로 payment_status INSERT 권한을 조회하면
--   `authenticated` 행이 **계속 보인다** — 그건 취약하다는 뜻이 아니다.
--   올바른 검증은 아래 둘이다:
--     select tgname from pg_trigger
--      where tgrelid='public.stories'::regclass and tgname='trg_force_unpaid_on_story_insert';
--     -- 그리고 실제로 payment_status:'paid'를 INSERT 해보고 저장된 값이 'unpaid'인지 확인
--
-- 되돌리기: DROP TRIGGER trg_force_unpaid_on_story_insert ON public.stories;
--           DROP FUNCTION public.force_unpaid_on_story_insert();

-- SECURITY DEFINER를 쓰지 않는다 — NEW 필드만 대입하고 다른 테이블을 건드리지 않으므로
-- 상위 권한이 불필요하다(최소권한). 저장소 컨벤션도 동일: update_updated_at_column은 미사용,
-- 다른 테이블에 쓰는 handle_new_user만 DEFINER를 쓴다.
create or replace function public.force_unpaid_on_story_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- 컬럼 DEFAULT('unpaid', 20260616000000)만으로는 부족하다 — 클라이언트가 값을 **명시**하면
  -- DEFAULT는 적용되지 않는다. 여기서 무조건 덮어써야 실제로 막힌다.
  new.payment_status := 'unpaid';
  return new;
end;
$$;

drop trigger if exists trg_force_unpaid_on_story_insert on public.stories;

create trigger trg_force_unpaid_on_story_insert
  before insert on public.stories
  for each row
  execute function public.force_unpaid_on_story_insert();

-- 심층방어: anon은 stories에 접근할 이유가 없다(정책상 0행이지만 권한 자체를 남기지 않는다).
revoke insert, update, delete on public.stories from anon;
