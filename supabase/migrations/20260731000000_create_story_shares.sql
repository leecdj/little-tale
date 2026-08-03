-- story_shares: 완성·결제된 책의 읽기 전용 공개 링크 원장 (F9, 2026-07-31)
--
-- 설계: docs/superpowers/specs/2026-07-31-f9-share-link-design.md
-- 핵심 결정: stories RLS는 **건드리지 않는다**. 공개 조회는 service_role Edge(shared-story)가
-- 컬럼 화이트리스트로 수행한다 — RLS로 행을 열면 아동 챗 원문·story_bible 등이 함께 나가고
-- 컬럼 제한을 정책으로 강제할 수 없기 때문(설계 §1).
create table if not exists public.story_shares (
  id uuid primary key default gen_random_uuid(),
  -- ⚠️ ON DELETE CASCADE **필수** (설계 §9-1, design-reviewer 치명 지적):
  -- ADR-0012가 완성책 삭제의 안전 근거로 "참조 FK 0건"을 명시했는데 이 테이블이 그 전제를
  -- 처음 깬다. CASCADE가 없으면 클라이언트 삭제(deleteStoryEverywhere)가 FK 위반으로 영구
  -- 실패하고, ADR-0012 §3 정직성 계약대로 사용자는 "삭제 실패"만 계속 보게 된다(PIPA 직격).
  story_id uuid not null references public.stories(id) on delete cascade,
  -- 256비트 CSPRNG base64url (Edge가 생성). unique = 충돌 시 조용한 덮어쓰기 방지.
  -- ⚠️ 평문 저장은 의식적 선택 — 부모가 "링크 복사"를 여러 번 눌러야 하는데 해시면 재발급밖에
  -- 방법이 없다. DB 유출 위험은 service_role 키 유출과 동급으로 본다(설계 §3).
  token text not null unique,
  created_at timestamptz not null default now(),
  -- 취소 = 시각 기록(행 삭제 아님 — 취소 이력이 남아야 조회수와 대조 가능)
  revoked_at timestamptz,
  -- 탐지 프리미티브 (설계 §9-6): 차단이 아니라 "한 링크가 몇 번 열렸나"를 알기 위한 것.
  -- funnel_events로는 링크별 분해가 불가능하다.
  view_count bigint not null default 0,
  first_viewed_at timestamptz
);

alter table public.story_shares enable row level security;

-- 소유자만 자기 링크를 **읽는다**(링크 복사·취소 UI가 필요로 함).
-- ⚠️ `TO authenticated` 명시 — stories 정책의 TO 절 부재(감사 P2-4)를 이 테이블로 확대하지 않는다.
--
-- [2026-08-04] `drop ... if exists` 선행 — 이 파일에서 **유일하게 멱등하지 않던 문장**이다.
-- Postgres는 `create policy`에 `if not exists`를 지원하지 않아, 이 표가 이미 있는 환경에서
-- 재실행하면 "policy already exists"로 마이그레이션 전체가 실패했다(이 리포가 SQL Editor
-- 복붙으로 운영돼 온 탓에 원격 이력이 비어 있고, `db push`는 이 파일부터 다시 민다).
-- drop→create는 같은 트랜잭션 안이라 정책이 비는 순간이 없다. 정의는 아래 그대로 유지한다.
drop policy if exists "Owners can view own share links" on public.story_shares;
create policy "Owners can view own share links"
  on public.story_shares for select to authenticated
  using (
    story_id in (
      select s.id from public.stories s
      join public.child_profiles c on c.id = s.child_profile_id
      where c.parent_id = auth.uid()
    )
  );

-- 쓰기 정책 0개 = 발급·취소·조회수 증가는 **service_role(Edge) 전용**.
-- 클라가 토큰을 직접 만들거나 revoked_at을 되돌리는 경로 자체를 없앤다.
revoke insert, update, delete on public.story_shares from anon, authenticated;

create index if not exists story_shares_story_id_idx on public.story_shares (story_id);
-- 조회 경로(shared-story)는 살아있는 링크만 찾는다 — 취소분은 인덱스에서 제외.
create index if not exists story_shares_active_token_idx
  on public.story_shares (token) where revoked_at is null;
