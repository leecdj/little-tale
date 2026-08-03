-- 결제 후 서베이 **선택 자유서술** 저장소 (2026-07-31 편집장 요청)
--
-- [2026-08-04] 파일명 버전 20260801000000 → 20260801010000. 같은 날 만든
-- `add_claimed_from_user_id`와 타임스탬프가 **완전히 겹쳤다**. 이력 테이블
-- `supabase_migrations.schema_migrations`의 PK가 version이라, 첫 마이그레이션이 기록된
-- 뒤 두 번째가 duplicate key(23505)로 실패하고 그 뒤 마이그레이션이 전부 멈춘다.
-- SQL Editor 복붙으로만 운영할 땐 이력을 안 쓰니 드러나지 않던 결함이다.
--
-- 설계 계약 — 이 표는 "누가 썼는지 모르는 의견 더미"다.
--  1. user_id·story_id 컬럼을 **두지 않는다**. 있으면 언젠가 채워진다.
--  2. 시각이 아니라 **날짜만** 남긴다 — 초 단위 타임스탬프는 payment_orders 등 다른 표와
--     대조해 작성자를 역추적할 실마리가 된다.
--  3. 연락처 제거·길이 검증은 Edge(`_shared/surveyComment.ts`)가 하고, 여기서는
--     길이 상한만 최후 방어선으로 건다(Edge를 우회한 직접 INSERT는 아래 RLS가 막는다).
--  4. RLS = **전면 차단**. anon·authenticated 어느 쪽도 읽기/쓰기 불가.
--     쓰기는 service_role(Edge)만, 읽기는 대시보드(service_role)로만.

create table if not exists public.survey_comments (
  id uuid primary key default gen_random_uuid(),
  comment text not null,
  -- date 고정: now() 대신 current_date. 시분초를 남기지 않는 것이 이 표의 핵심 방어다.
  created_on date not null default current_date,
  constraint survey_comments_len check (char_length(comment) between 1 and 300)
);

comment on table public.survey_comments is
  '결제 후 서베이 선택 자유서술. 작성자 식별 컬럼 없음(의도) · 날짜 단위만 기록 · Edge가 연락처 제거 후 저장.';

-- 편집장이 최근 것부터 읽는다.
create index if not exists survey_comments_created_on_idx
  on public.survey_comments (created_on desc);

alter table public.survey_comments enable row level security;

-- 정책을 하나도 만들지 않는다 = RLS 켜진 표에 대해 anon/authenticated는 전부 거부된다.
-- service_role은 RLS를 우회하므로 Edge의 INSERT와 대시보드 조회는 정상 동작한다.
-- 아래 REVOKE는 "정책이 실수로 추가돼도" 권한 자체가 없게 하는 두 번째 자물쇠다.
revoke all on public.survey_comments from anon, authenticated;
