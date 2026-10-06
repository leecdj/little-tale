-- =============================================================================
-- admin_tasks — 사장님과 AI가 **같은 표**에 적는 할 일·결정 대기함
-- =============================================================================
-- 왜 (인터뷰 2026-10-07): 가장 아픈 자리가 「내가 결정해야 하는 게 남은지 모르겠다」였다.
-- 그래서 이건 할 일 앱이 아니라 **결정 대기함 + 주간 리듬**이다. 「오늘」 탭 첫 줄이
-- 숫자가 아니라 «지금 사장님이 막고 있는 것»이 되려면, AI가 쓰고 사람이 읽는 한 표가 필요하다.
-- 편집장 결정 2026-10-07: 1-A(Supabase 표) · 2-A(결정 대기가 첫 줄) · 3-A(월요일에 AI가 먼저 제안).
--
-- 🔴 **`assert_admin()`을 쓰지 않는다.** `20260922060000_is_admin_allows_service_role.sql`이
--    못박아 둔 경고 그대로다 — 「`assert_admin()`을 부르는 **VOLATILE 함수를 추가하지 마라.**
--    추가해야 하면 이 통과를 쓰지 말고 **두 번째 관문**을 따로 세워라 — 서버 키만으로 쓰기가
--    열린다.」 이 표는 **쓰기**가 본업이라 그 경고에 정면으로 걸린다.
--    그래서 ①SECURITY DEFINER 쓰기 RPC를 **하나도 만들지 않고** ②RLS 정책으로만 막는다.
--    정책이 보는 관문은 아래 `is_admin_human()` — **이메일 허용 목록만** 본다(service_role 불통과).
--    service_role이 RLS를 우회하는 것은 이 표만의 일이 아니라 모든 표에 원래 그렇고,
--    이 구조는 서버 키에 **새 권한을 주지 않는다**(DEFINER 함수가 0개이므로).
-- =============================================================================

-- ── 두 번째 관문: 사람(이메일)만 ─────────────────────────────────────────────
-- `is_admin()`과 **일부러 다르다.** 저쪽은 service_role도 통과시킨다(읽기 전용 집계라 안전).
-- 이쪽은 쓰기를 열므로 사람만 통과시킨다. 허용 목록은 `is_admin()`과 같은 값을 쓴다 —
-- 두 곳이 갈리면 「계기판은 보이는데 할 일은 안 보이는」 상태가 조용히 생긴다.
CREATE OR REPLACE FUNCTION public.is_admin_human()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    LOWER(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email'),
    ''
  ) IN (
    '[비공개 메일]',
    'person4@example.com'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin_human() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin_human() TO authenticated;

-- ── 표 ──────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.admin_tasks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 'decision' = **사장님이 막고 있는 것**(첫 줄에 뜬다) · 'todo' = 이번 주 할 일.
  -- 둘을 한 표에 두는 이유: 결정이 끝나면 대개 할 일이 되고, 그 반대도 된다.
  -- 섞어 보여 주지는 않는다 — 급한 결정이 목록에 묻히는 것이 이 화면의 실패다.
  kind        TEXT NOT NULL DEFAULT 'todo' CHECK (kind IN ('decision', 'todo')),

  title       TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  note        TEXT CHECK (note IS NULL OR char_length(note) <= 1000),

  -- 인터뷰에서 직접 꼽은 것: 「누가 하는지(나·Aside·Claude)」.
  owner       TEXT NOT NULL DEFAULT 'me' CHECK (owner IN ('me', 'aside', 'claude')),

  due         DATE,
  -- 「반복(매주 월)」 — 지금 필요한 건 이 하나뿐이다. 더 늘릴 땐 CHECK에 값을 더한다.
  repeat_rule TEXT CHECK (repeat_rule IS NULL OR repeat_rule IN ('weekly_mon')),
  -- 「관련 숫자 연결」 — 계기판 탭 id. 화면이 그 탭으로 데려간다.
  link_tab    TEXT CHECK (link_tab IS NULL OR link_tab IN ('today', 'funnel', 'money', 'mkt')),

  done_at     TIMESTAMPTZ,
  -- 「미루기」 — 지우는 것과 다르다. 이 날짜 전까지는 목록에서 접어 둔다.
  snoozed_to  DATE,

  -- 'ai'가 올린 것은 사장님이 지워도 **다시 올리지 않는다**(월요일 제안의 약속).
  source      TEXT NOT NULL DEFAULT 'human' CHECK (source IN ('human', 'ai')),

  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 화면이 늘 묻는 것: 「안 끝난 것을, 미룬 것 빼고, 마감 순으로」.
CREATE INDEX IF NOT EXISTS admin_tasks_open_idx
  ON public.admin_tasks (kind, due NULLS LAST, created_at)
  WHERE done_at IS NULL;

CREATE OR REPLACE FUNCTION public.admin_tasks_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admin_tasks_touch_trg ON public.admin_tasks;
CREATE TRIGGER admin_tasks_touch_trg
  BEFORE UPDATE ON public.admin_tasks
  FOR EACH ROW EXECUTE FUNCTION public.admin_tasks_touch();

-- ── 관문 ────────────────────────────────────────────────────────────────────
ALTER TABLE public.admin_tasks ENABLE ROW LEVEL SECURITY;

-- 🔴 네 동작 전부 같은 관문을 지난다. `WITH CHECK`를 빠뜨리면 **남의 행을 만들어 넣을 수 있다**.
DROP POLICY IF EXISTS admin_tasks_read  ON public.admin_tasks;
DROP POLICY IF EXISTS admin_tasks_write ON public.admin_tasks;

CREATE POLICY admin_tasks_read ON public.admin_tasks
  FOR SELECT TO authenticated
  USING (public.is_admin_human());

CREATE POLICY admin_tasks_write ON public.admin_tasks
  FOR ALL TO authenticated
  USING (public.is_admin_human())
  WITH CHECK (public.is_admin_human());

-- anon은 어떤 경우에도 못 닿는다(정책이 authenticated 전용이라 기본 거부).
REVOKE ALL ON public.admin_tasks FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_tasks TO authenticated;

-- 🔴 `TRUNCATE`는 **RLS를 우회한다.** 이 제품은 익명 로그인을 쓰므로 그냥 둘러본 사람도
--    role이 `authenticated`다 — 지금 PostgREST로 닿는 길은 없지만, 쓰기 관문을 세우는
--    PR에서 열어 둘 이유가 없다(검수 2026-10-07). REFERENCES·TRIGGER도 같이 걷는다.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.admin_tasks FROM authenticated;

-- PostgREST가 새 표를 바로 알아보게 한다. 없으면 「붙여넣었는데도 아직 표가 없습니다」가
-- 한동안 남을 수 있다(리포 선례: 20260804110000 · 20260815000000).
NOTIFY pgrst, 'reload schema';
