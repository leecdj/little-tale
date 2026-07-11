-- 클라이언트(authenticated / 익명 포함)의 stories.payment_status 직접 마킹 봉쇄.
-- 결제 승인은 confirm-payment Edge(service role)만 가능 — 서버측 결제 강제(P1).
--
-- ⚠️ Postgres 주의: 테이블 레벨 UPDATE 권한이 있으면 컬럼 레벨 `REVOKE UPDATE (payment_status)`는
--    무효(테이블 권한이 모든 컬럼을 계속 커버). 따라서 테이블 UPDATE를 회수하고, payment_status를
--    제외한 컬럼만 다시 GRANT 해야 실제로 막힌다. service_role은 RLS/권한을 우회하므로 영향 없음.
--
-- RLS(child_profile_id → parent_id = auth.uid()) 정책은 그대로 유지 — 이 마이그레이션은 컬럼 권한만 조정.

REVOKE UPDATE ON public.stories FROM authenticated;

-- payment_status를 제외한 전 컬럼 UPDATE 재부여(클라 write-through 보존).
-- 새 컬럼 추가 시 이 목록도 갱신해야 클라가 그 컬럼을 쓸 수 있다(누락 시 update 실패로 즉시 노출됨).
GRANT UPDATE (
  child_profile_id,
  title,
  theme,
  language,
  character_data,
  messages,
  answers,
  current_question,
  status,
  cover_image_url,
  final_title,
  cover_metadata,
  pages,
  chat_phase,
  chat_summary,
  story_bible,
  fact_pack,
  outline_20,
  last_saved_at
) ON public.stories TO authenticated;
