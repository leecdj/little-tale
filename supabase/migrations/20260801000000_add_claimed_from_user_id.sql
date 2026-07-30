-- stories.claimed_from_user_id — 익명→계정 승계 시 **옛 소유자**를 남긴다 (감사 §B P0-1, 설계검토 위험 6)
--
-- 왜 필요한가: 승계는 child_profile_id만 옮기는데, storage 파일 경로는
-- `{옛 uid}/{storyId}/…`에 그대로 남는다. 이 컬럼이 없으면 옛 uid가 **어디에도 기록되지 않아**
--   ① 삭제 계획이 프리픽스를 하나만 계산해 그 파일들이 영구 고아가 되고
--      (`deleteStoryEverywhere`는 계획에 없는 대상을 에러로도 보고하지 않는다 →
--       "삭제됐다"고 말하면서 남는다 = ADR-0012가 금지한 거짓말)
--   ② CS·역이전·감사의 흔적이 0이 된다.
--
-- 파일을 실제로 옮기지 않는 이유: 결제 직전 `backupPagesBeforeCheckout`이 클라 인메모리의
-- 옛 URL을 다시 써넣으므로(merge_story_pages는 incoming이 이긴다), 옛 파일을 지우면
-- **유료 책의 앞 4장과 표지가 404가 된다.** 그래서 이번 릴리스는 "기록만" 한다.
--
-- 권한: service role 전용이다. 클라이언트가 쓸 이유가 없으므로 20260711000000의
-- 컬럼 GRANT 화이트리스트에 **추가하지 않는다**(추가하면 소유 이력을 클라가 위조할 수 있다).

alter table public.stories
  add column if not exists claimed_from_user_id uuid;

comment on column public.stories.claimed_from_user_id is
  '익명→계정 승계 전의 소유 user id. storage 경로가 그 uid 아래 남아 있어 삭제 계획이 두 번째 프리픽스를 계산하는 데 쓴다. service role만 기록한다.';

-- 삭제 계획이 "이 유저의 승계받은 책들"을 훑을 때 쓴다. 승계는 드문 이벤트라 부분 인덱스로 충분.
create index if not exists stories_claimed_from_user_id_idx
  on public.stories (claimed_from_user_id)
  where claimed_from_user_id is not null;
