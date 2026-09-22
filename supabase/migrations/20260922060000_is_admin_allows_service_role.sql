-- is_admin() 이 서버 키(service_role)도 통과시킨다.
--
-- 왜 (2026-09-22): 마케팅 레포의 «운영실»이 admin 집계 RPC 를 읽어야 하는데,
-- service_role 키로 부르면 42501 forbidden 이 났다. 원인은 is_admin() 이 JWT 의
-- **email 클레임**만 보는데 service_role 토큰에는 그 클레임이 아예 없기 때문이다.
--
-- 🔴 이것이 방벽을 약하게 하지 않는 이유:
--    service_role 키는 이미 RLS 를 우회해 모든 테이블을 직접 읽고 쓴다. 집계 함수를
--    막아도 원본 테이블은 그대로 열려 있으므로, 이 통과는 «새 권한»을 주지 않는다.
--    이메일 허용 목록의 목적은 **로그인한 일반 사용자**를 막는 것이고 그 기능은 그대로다.
--    그리고 role='service_role' 클레임은 프로젝트 JWT 시크릿으로 서명된 토큰에만 들어가므로
--    위조할 수 없다(anon 은 'anon', 로그인 사용자는 'authenticated').
--
-- 🔴 이 통과가 안전한 **전제**: `assert_admin()` 뒤에 있는 `admin_*` RPC 34개가
--    **전부 STABLE(읽기 전용 집계)** 이다 (2026-09-22 전수 확인). 쓰기 함수는 0개다.
--    👉 앞으로 `assert_admin()` 을 부르는 **VOLATILE 함수를 추가하지 마라.** 추가해야 하면
--       이 통과를 쓰지 말고 두 번째 관문을 따로 세워라 — 서버 키만으로 쓰기가 열린다.
--
-- 🔴 집계를 한 곳에 두려고 이 길을 골랐다: 운영실이 원본 테이블을 따로 집계하면
--    같은 숫자가 두 곳에서 계산돼 «화면과 AI 답변이 다른 구간을 본다»(admin_range 주석의 그 금기).
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(
      NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
      ''
    ) = 'service_role'
    OR COALESCE(
      LOWER(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email'),
      ''
    ) IN (
      '[비공개 메일]',
      'person4@example.com'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
