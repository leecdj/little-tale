-- =============================================================================
-- 레이트리밋 카운터를 **마지막 활동 7일 뒤** 자동 회수한다 — "영구 429" 해소 (2026-08-15)
-- =============================================================================
-- 확장성 감사(`docs/audits/2026-07-31-scalability.md`) 병목 순위표 **5위 CLIFF**:
--     | story 버킷 | 60장, 만료 없음 | 재시도 2회분 소진 시 | 영구 429(수동 복구뿐) |
--
-- 원인은 스토리지가 아니라 **이 테이블의 행이 영원히 남는 것**이다.
-- `tts_usage.bucket`의 주체 축 키(`subj:img:<storyId>`·`story:<id>`·`att:…`)에는 **날짜가 없고**,
-- `increment_tts_counters`가 `ON CONFLICT DO UPDATE SET count = count + 1`로 더하기만 한다.
-- 즉 한 이야기가 상한(기본 60)에 닿으면 **영원히** 이미지를 못 만든다 — 복구가 수동 DELETE뿐이었다.
--
-- ⚠️ `purge-storage` Edge는 이 문제를 **고치지 못한다.** 그건 Storage 객체(음성·이미지)의
--    고아를 회수하는 함수이고 이 카운터 테이블을 건드리지 않는다. 두 문제를 한동안
--    하나로 묶어 적어 뒀었는데(안정성 로드맵 A-3), 2026-08-15에 분리했다.
--
-- ## 🔴 왜 `created_at`이 아니라 `updated_at`인가 (검수가 뒤집은 지점)
-- 초판은 `created_at < now() - 7일`로 지웠다. 그런데 `created_at`은 그 키가 **처음 만들어진**
-- 시각이고 `ON CONFLICT DO UPDATE`가 갱신하지 않는다 — 즉 **7일 넘게 계속 쓰이고 있는,
-- 아직 상한에 한참 못 미친 활성 카운터도 지워진다.**
--
-- 그러면 표적(상한 도달 후 방치된 카운터)만 지우는 게 아니라, 권당 비용 상한이
-- 사실상 **"7일 롤링 윈도우당 상한"으로 약화**된다 — 한 가족이 2주에 걸쳐 그림을 조금씩
-- 다시 뽑으면 7일마다 60장이 새로 열린다. 비용 가드를 고치러 와서 비용 가드를 푸는 셈이다.
--
-- 그래서 `updated_at`을 더하고 **매 증가마다 갱신**한다. 그러면 삭제의 뜻이 정확히
-- **"7일간 아무 활동이 없던 카운터"**가 되어, 활성 카운터는 나이와 무관하게 살아남고
-- 방치된 것만 회수된다. RPC **시그니처는 그대로**라 호출부 **5곳**은 손댈 필요가 없다
-- (`generate-tts` ×1 · `shared-story` ×1 · `_shared/rateLimit.ts` **×3** — 호출 단위 전수 grep.
--  ⚠️ 처음에 "4곳"으로 셌다 — 파일 수를 호출 수로 착각한 것이다. 절대룰 #2가 경계하는 패턴).
--
-- ⚠️ **배포 즉시 풀리지는 않는다.** 기존 행의 `updated_at`이 백필로 `now()`가 되므로,
--    지금 이미 상한에 고착된 이야기도 **배포 후 7일이 지나야** 회수된다. 과거 행의 진짜
--    마지막 활동 시각이 어디에도 없어 불가피하다 — 즉시 해소를 원하면 그 row만 수동 DELETE.
--
-- ## 보관 기간 = 7일 (편집장 판정 2026-08-15)
-- 원 마이그레이션 주석(`20260701000000:45`)이 남긴 수동 처방은 2일이었다. 7일인 이유는
-- 영구 429 해소에는 2일이면 충분하지만 **장애 조사 창**이 너무 좁기 때문이다.
--
-- ## 무엇이 지워지고 무엇이 안전한가 (버킷 종류 전수 — 실측 기준)
--   subj:·story:·att:   주체 축. **이것이 표적**이다. 이제 마지막 활동 기준이라 활성분은 안전.
--   ip:·usr:            10분 창 축. 창이 이미 지난 과거분이라 판정 영향 0.
--   ipday:·usrday:·global:·okday:   키에 날짜가 박혀 매일 새 행으로 롤오버 — 어제 키에는
--                       오늘 다시 쓰지 않으므로 이 축은 애초에 이 문제와 무관하다.
--   oksink:             누적 싱크 한 행("무해한 누적 정수"라고 원 코드가 자인). 읽는 곳 0건.
-- 🔴 소비처 전수(독립 검수 확인): `admin_dashboard.sql:134` · `admin_dimension_rpcs.sql:79` ·
--    `docs/DASHBOARD.md:96` — **셋 다 오늘자 `global:img:` 단일 버킷만** 읽는다.
--    7일 보관은 그보다 훨씬 넉넉하다.
--
-- ## 왜 pg_cron인가 (외부 스케줄러가 아니라)
-- 이 작업은 **순수 SQL**이라 HTTP가 필요 없다. 외부 경로는 이미 검토·기각돼 있다
-- (`docs/audits/patches/OBS-P0-002.md`): GitHub Actions cron은 리포가 private이라 무료분
-- (월 2,000분)을 넘기고 이미 Actions 한도로 CI가 죽은 이력이 있으며, cron-job.org는
-- 외부 의존을 하나 더 만든다. DB 안에서 끝나는 일은 DB 안에서 끝낸다.
--
-- 되돌리기: `select cron.unschedule('tts-usage-retention');` 한 줄
--           (컬럼·확장은 남겨도 무해하다).
-- =============================================================================

-- ── 1. 마지막 활동 시각 ────────────────────────────────────────────────────────
-- 기본값 `now()`라 기존 행은 전부 "방금 활동"으로 시작한다. 의도적이다 —
-- 과거 행의 진짜 마지막 활동 시각은 어디에도 없으므로, 모르는 것을 오래된 것으로
-- 간주해 지우는 것보다 한 주기 늦게 회수되는 쪽이 안전하다(fail-safe 방향).
alter table public.tts_usage
  add column if not exists updated_at timestamptz not null default now();

-- 회수 잡이 매일 훑는 컬럼이라 인덱스를 둔다. 지금은 수백 행이라 없어도 되지만,
-- 이 테이블은 방문자 수에 비례해 자라므로(축 = ip·유저·이야기) 미리 깔아 둔다.
create index if not exists idx_tts_usage_updated_at
  on public.tts_usage (updated_at);

-- ── 2. 증가할 때마다 활동 시각을 갱신한다 ─────────────────────────────────────
-- 🔴 시그니처·반환형·권한은 그대로다. 바뀌는 것은 `DO UPDATE` 절에 한 줄 더하는 것뿐이라
--    호출부 5곳은 무영향이다(호출 단위 전수 grep — 위 §"왜 updated_at인가" 참조).
create or replace function public.increment_tts_counters(
  p_global text, p_ip text, p_story text
) returns table(global_count int, ip_count int, story_count int)
language plpgsql
security definer
set search_path = public
as $$
DECLARE g INT; i INT; s INT;
BEGIN
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_global, 1)
    ON CONFLICT (bucket) DO UPDATE
      SET count = public.tts_usage.count + 1, updated_at = now()
    RETURNING count INTO g;
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_ip, 1)
    ON CONFLICT (bucket) DO UPDATE
      SET count = public.tts_usage.count + 1, updated_at = now()
    RETURNING count INTO i;
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_story, 1)
    ON CONFLICT (bucket) DO UPDATE
      SET count = public.tts_usage.count + 1, updated_at = now()
    RETURNING count INTO s;
  RETURN QUERY SELECT g, i, s;
END;
$$;

-- 원 마이그레이션과 같은 권한 계약을 유지한다(클라 롤 회수, service_role만 실행).
revoke all on function public.increment_tts_counters(text, text, text) from public, anon, authenticated;
grant execute on function public.increment_tts_counters(text, text, text) to service_role;

-- ── 3. 회수 잡 ────────────────────────────────────────────────────────────────
create extension if not exists pg_cron;

-- pg_cron은 `cron` 스키마에 잡 테이블을 만든다. 소유 롤이 그 스키마를 못 쓰면
-- 아래 `cron.schedule`이 권한 오류로 죽으므로 명시적으로 준다.
grant usage on schema cron to postgres;

-- 같은 이름으로 다시 부르면 **갱신**된다(pg_cron 1.4+, Supabase 배포판은 1.6대).
-- 그래서 이 마이그레이션은 재실행해도 잡이 중복되지 않는다.
-- 시각 = 매일 UTC 18:23 (= KST 03:23), 한국 트래픽 골짜기. 정각은 피한다(관례).
select cron.schedule(
  'tts-usage-retention',
  '23 18 * * *',
  $job$
    delete from public.tts_usage
    where updated_at < now() - interval '7 days';
  $job$
);

comment on table public.tts_usage is
  '레이트리밋 카운터. **마지막 활동(updated_at) 7일 뒤** pg_cron 잡 tts-usage-retention이 '
  '회수한다(migration 20260815120000). 회수가 멈추면 주체 축(subj:·story:) 카운터가 상한에 '
  '고착돼 그 이야기가 영구 429가 된다 — 확장성 감사 병목 5위. '
  '⚠️ created_at 기준으로 되돌리지 말 것: 그 컬럼은 최초 삽입 시각이라 활성 카운터까지 '
  '지워져 권당 비용 상한이 7일 롤링 상한으로 약화된다.';

comment on column public.tts_usage.updated_at is
  '마지막 증가 시각. increment_tts_counters가 매 증가마다 갱신한다. 회수 기준이 이 컬럼이라 '
  '갱신이 빠지면 활성 카운터가 조용히 지워진다(비용 가드 약화).';
