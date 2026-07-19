-- 동의 이력 저장 (설계 §3-4 / 성공기준 S5)
--
-- 왜 profiles인가: 동의는 스토리 단위가 아니라 **이용자 단위** 사실이다.
-- 유저가 책을 여러 권 사도 약관 동의는 한 번, 버전이 오르면 다시 한 번이다.
--
-- ⚠️ 이 컬럼은 분쟁 시 "누가·언제·어느 버전에 동의했는가"의 유일한 증거다.
--    현재 코드는 동의 사실을 어디에도 남기지 않아 입증이 불가능하다(설계 §1-5 결함 1).
--
-- 롤백:
--   ALTER TABLE public.profiles
--     DROP COLUMN IF EXISTS terms_agreed_at,
--     DROP COLUMN IF EXISTS terms_version;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_agreed_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_version text;

COMMENT ON COLUMN public.profiles.terms_agreed_at IS
  '이용약관·개인정보 처리방침 동의 시각. 계정이 실제로 생성된 직후(또는 로그인 유저가 동의한 직후)에만 기록한다.';
COMMENT ON COLUMN public.profiles.terms_version IS
  '동의한 문서 버전 = src/lib/legalVersion.ts LEGAL_VERSION. 이 값이 현재 버전과 다르면 재동의 대상.';

-- profiles 행은 handle_new_user 트리거(20251116134823)가 auth.users INSERT 시 만든다.
-- 다만 이 테이블은 지금까지 애플리케이션에서 읽거나 쓴 적이 **0건**이라 그 경로가 실측된 바 없다.
-- 그래서 클라이언트는 update가 아니라 **upsert**로 기록한다(행이 없으면 만든다).
-- upsert의 INSERT 경로에는 기존 "Users can insert own profile" 정책(WITH CHECK auth.uid() = id)이
-- 이미 존재하므로 신규 정책은 필요 없다.
