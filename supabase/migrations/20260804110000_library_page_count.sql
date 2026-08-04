-- =============================================================================
-- 책장이 "페이지 수"를 알려고 책 본문 전체를 내려받던 것을 끊는다 (2026-08-04)
-- =============================================================================
-- 실측(프로덕션, SQL로 PostgREST 응답을 그대로 조립해 잰 값):
--     현재 select (id, final_title, title, pages, cover_image_url, last_saved_at)
--                                      → 25,674 B   (완성책 1권 기준)
--     pages를 개수로 대체                 →     435 B   (59배)
--     `pages` 컬럼 자체                   →  25,246 B/권
--
-- 소비처는 딱 두 곳이고 둘 다 **길이 하나**만 쓴다:
--     MyLibrary.tsx  "{n}페이지 · 완성됨"  /  aria-label "…{n}페이지 완성됨"
-- 즉 20장 본문 JSONB를 통째로 받아 개수만 세고 버리고 있었다.
--
-- ## 왜 컬럼이 아니라 함수인가
-- PostgREST는 "테이블 row를 유일한 인자로 받는 함수"를 **계산 필드**로 노출한다.
-- 그래서 `select=…,page_count` 한 줄이면 되고, 테이블은 건드리지 않는다:
--     · 테이블 재작성 0 · 데이터 이관 0 · 되돌리기 = `drop function` 한 줄
--     · RLS는 그대로 — 함수는 이미 통과한 row에 대해서만 계산된다(security invoker)
-- generated column 안이 더 강력하지만(인덱스·정렬) 되돌리기가 무겁고 소비처가
-- 이 한 곳뿐이라, 지금 필요한 최소한만 만든다. 인덱스가 필요해지면 그때 승격한다.
--
-- ## jsonb_array_length를 그냥 쓰지 않는 이유
-- 이 함수는 배열이 아닌 jsonb를 만나면 **에러를 던진다**. 그러면 한 row의 pages가
-- 깨진 것 때문에 책장 쿼리 **전체**가 실패한다 — 책이 한 권도 안 보이게 된다.
-- 프런트가 지금 쓰는 `Array.isArray(pages) ? pages.length : 0`과 의미를 정확히
-- 맞춰서, 배열이 아니면 0을 돌려준다(fail-soft). null·object·미생성 전부 0.
-- =============================================================================

create or replace function public.page_count(s public.stories)
returns int
language sql
immutable
-- 입력 row에만 의존하는 순수 계산이라 immutable이 맞다(PostgREST 계산 필드 요건).
as $$
  select case
    when jsonb_typeof(s.pages) = 'array' then jsonb_array_length(s.pages)
    else 0
  end;
$$;

comment on function public.page_count(public.stories) is
  '책장 완성 목록용 계산 필드. pages(20장 본문 JSONB, 약 25KB/권)를 내려받지 않고 '
  '길이만 얻으려고 존재한다. 배열이 아니면 0(프런트 Array.isArray 분기와 동일 의미).';

-- PostgREST가 anon/authenticated 롤로 실행하므로 명시적으로 준다
-- (기본 PUBLIC 권한에 기대면 향후 default privileges 조정 때 조용히 깨진다).
grant execute on function public.page_count(public.stories) to anon, authenticated;

-- 스키마 캐시를 즉시 갱신한다 — 안 하면 계산 필드가 노출되기까지
-- `select=…,page_count`가 42703(column does not exist)으로 떨어진다.
notify pgrst, 'reload schema';
