-- =============================================================================
-- 진행중 책장이 "카드 그림 한 장"을 얻으려고 본문 전체를 내려받던 것을 끊는다 (2026-08-15)
-- =============================================================================
-- 완성 탭은 2026-08-04에 같은 수술을 받았다(`20260804110000_library_page_count.sql` —
-- pages를 개수로 대체해 25,674 B → 435 B, 59배). **진행중 탭만 안 받았다.**
--
-- 진행중 목록(`loadAllInProgress`)은 `select('*')`이라 `pages`를 통째로 받는데,
-- 소비처는 그 컬럼에서 **딱 두 가지**만 뽑는다(전수 grep — MyLibrary inProgressTask):
--     · `pagesLengthOf(pages)`        → 길이   (libraryCardKind 판정)
--     · `firstPageImageUrlOf(pages)`  → URL 한 개 (카드 그림 1순위)
-- 길이는 이미 있는 `page_count`가 답하므로, 남은 URL 하나를 위해 이 함수를 만든다.
-- 그러면 목록 쿼리에서 `pages`를 통째로 뺄 수 있다.
--
-- ⚠️ `messages`는 **빼지 않는다.** 이어하기 복원(`dbRowToSavedStory`)이 그걸 쓰고,
--    복원 가능 여부가 곧 **카드 표시 조건**이다(fail-closed — 복원 못 만들면 카드를
--    아예 안 띄운다). 탭 시점으로 미루려면 새 조회 경로와 새 실패 화면이 필요한데,
--    그건 이 변경보다 큰 수술이라 분리했다. 필요 여부는 지연 SLI(`lat_library_*`)가
--    말해 줄 것이다 — 지금은 되돌리기 쉬운 것부터 한다.
--
-- ## 왜 컬럼이 아니라 함수인가
-- `page_count`와 같은 이유다(그 파일의 주석이 원본): PostgREST는 "테이블 row를 유일한
-- 인자로 받는 함수"를 계산 필드로 노출한다. 테이블 재작성 0 · 이관 0 ·
-- 되돌리기 = `drop function` 한 줄. RLS는 그대로(통과한 row에 대해서만 계산).
--
-- ## 프런트 함수와 의미를 맞춘다
-- `firstPageImageUrlOf`(src/lib/libraryCardArt.ts:28-37)의 규칙을 옮겼다:
--     ① pages가 배열이 아니면 null
--     ② imageUrl이 **공백 아닌 문자열**인 원소만 후보 (trim 후 길이>0)
--     ③ 그중 `pageNumber = 1`을 우선, 없으면 후보의 **첫 원소**
-- ②의 trim·빈문자 처리를 빠뜨리면 빈 URL이 카드 그림으로 뽑혀 초상 폴백이 죽는다.
-- ③의 "첫 원소"는 `pages` 배열의 **저장 순서**를 뜻한다 — `jsonb` 배열은 순서를
-- 보존하므로 `with ordinality`로 그 순서를 그대로 쓴다(정렬하지 않는다).
--
-- 배열이 아닌 jsonb에 `jsonb_array_elements`를 쓰면 **에러가 나서 책장 쿼리 전체가
-- 실패한다**(책이 한 권도 안 보인다). `page_count`가 같은 이유로 fail-soft를 택했으므로
-- 여기서도 타입을 먼저 확인한다.
--
-- ### ⚠️ "그대로"가 아닌 지점 두 개 (검수 지적 2026-08-15 — 알고 두는 차이)
-- ⒜ **pageNumber 비교**: 여기는 텍스트(`->>'pageNumber' = '1'`), TS는 엄격 숫자
--    (`p.pageNumber === 1`)다. 즉 `"1"`(문자열)이 저장되면 SQL만 매치한다.
--    **지금 안전한 근거**(writer 전수 확인): 클라 쓰기 경로가 `pageNumber: p.number`로
--    숫자를 넣고, zod 스키마가 `z.number().int()`로 막고, `merge_story_pages` RPC도
--    `(x->>'pageNumber')::int`로 캐스팅해 재조립한다 — pages에 쓰는 모든 경로가
--    항상 JSON number다. 문자열을 쓰는 writer가 생기면 이 차이가 살아난다.
-- ⒝ **공백 정의**: `btrim()`은 ASCII 스페이스만, JS `.trim()`은 유니코드 공백 전체를
--    지운다. imageUrl이 탭·개행만으로 채워진 극단 케이스에서만 갈린다(실무 영향 없음).
--
-- ## 🔴 롤백 순서 — 이 함수를 먼저 지우면 책장이 빈다
-- PostgREST는 select 목록의 컬럼이 **하나라도 없으면 요청 전체를 400(42703)**으로 떨군다.
-- `loadAllInProgress`는 그 에러를 `[]`로 삼키므로(fail-soft가 아니라 fail-empty),
-- 이 함수를 드롭하면 진행중 탭 카드가 **종류를 가리지 않고 전부 사라진다.**
-- 되돌릴 때는 **프런트를 먼저 되돌리고**(select에서 이 필드 제거) 그다음 drop function.
-- (같은 성질이 `page_count`에도 있다 — 그 파일 주석의 "fail-soft" 서술은 값 처리에
--  대한 것이고, 스키마 부재 시 동작은 여기 적힌 대로다.)
-- =============================================================================

create or replace function public.first_page_image_url(s public.stories)
returns text
language sql
immutable
-- 입력 row에만 의존하는 순수 계산 — PostgREST 계산 필드 요건.
as $$
  select url
  from (
    select
      nullif(btrim(elem->>'imageUrl'), '') as url,
      (elem->>'pageNumber') = '1'          as is_first,
      ord
    from jsonb_array_elements(
           case when jsonb_typeof(s.pages) = 'array' then s.pages else '[]'::jsonb end
         ) with ordinality as t(elem, ord)
    where jsonb_typeof(elem) = 'object'
  ) c
  where c.url is not null
  -- pageNumber=1 우선, 그다음 저장 순서. 프런트의 `find(p => p.pageNumber === 1) ?? withUrl[0]`.
  order by c.is_first desc, c.ord
  limit 1;
$$;

comment on function public.first_page_image_url(public.stories) is
  '책장 진행중 목록용 계산 필드. pages(본문 JSONB, 완성본 기준 약 25KB/권)를 내려받지 않고 '
  '카드 그림 URL 하나만 얻으려고 존재한다. 규칙은 src/lib/libraryCardArt.ts의 '
  'firstPageImageUrlOf와 같아야 한다(pageNumber=1 우선, 없으면 저장 순서 첫 삽화).';

-- PostgREST가 anon/authenticated 롤로 실행하므로 명시적으로 준다
-- (기본 PUBLIC 권한에 기대면 향후 default privileges 조정 때 조용히 깨진다).
grant execute on function public.first_page_image_url(public.stories) to anon, authenticated;

-- 스키마 캐시를 즉시 갱신한다 — 안 하면 계산 필드가 노출되기까지
-- `select=…,first_page_image_url`이 42703(column does not exist)으로 떨어진다.
notify pgrst, 'reload schema';
