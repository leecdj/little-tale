# BKL 종료·정리 실행 목록 — 사람이 훑고 트리거한다

> 백로그 감사(2026-07-30) 산출물. **전부 되돌리기 어려운 작업이라 자동 실행하지 않았다** — 한 블록씩 읽고 실행할 것. GitHub Issues는 미사용이라 이슈 종료 명령은 없다(항목 종료는 BACKLOG.md 재구성 PR 자체가 수행).

## 1. 프로덕션 QA 부작용 정리 (NOW 5) — Supabase 대시보드 SQL Editor

```sql
-- ① 대상 확인 (실행 전 반드시 — 이 email이 맞는지, 스토리가 1권인지)
select id, email, created_at from auth.users
 where email = 'qa-playthrough-20260730@littletale-test.invalid';
select id, user_id, title, payment_status, created_at from stories
 where user_id = (select id from auth.users where email = 'qa-playthrough-20260730@littletale-test.invalid');

-- ② storage 삭제 (story-images/{userId}/... — ①의 userId로 치환)
select storage.delete_objects('story-images',
  array(select name from storage.objects
         where bucket_id = 'story-images' and name like '<userId>/%'));
-- character-portraits도 동일 패턴으로 1회
-- ⚠️ story-tts/q9/ 는 전역 공유 캐시 — 절대 건드리지 않는다

-- ③ DB row + 계정 삭제 (② 완료 후)
delete from stories where user_id = '<userId>';
delete from auth.users where id = '<userId>';
```

검증: ① 쿼리 재실행 → 0행.

### 1-b. 2026-07-31 F9·Toss 실측 잔여 (같은 SQL Editor에서 이어서)

오늘 F9 공유·Toss 결제 검증하며 만든 더미. **`stories.user_id`가 아니라 `child_profile_id` 경유**라 위 ①과 조인 경로가 다르다.

```sql
-- ① 대상 확인 (지우기 전에 눈으로 본다 — 실사용 책이 섞이면 안 된다)
select s.id, s.final_title, s.payment_status, s.created_at
  from stories s
 where s.created_at >= '2026-07-31'
   and (s.pages::text like '%/story-images/demo/%'      -- 더미 이미지 URL = 표식
        or s.final_title in ('F9 공유 실측','취소UI 검증','공유버튼 검증',
                             '재열람 바이라인 검증','결제복구확인','결제 E2E 검증',
                             '결제 승인 검증','에러번역 검증','토스 선배선 실측'))
 order by s.created_at;

-- ② 공유 링크 원장 (stories 삭제 시 CASCADE로 함께 지워지므로 확인용)
select ss.id, ss.story_id, ss.view_count, ss.revoked_at from story_shares ss
  join stories s on s.id = ss.story_id
 where s.created_at >= '2026-07-31';

-- ③ 삭제 — ①에서 본 목록이 맞을 때만 실행
delete from stories s
 where s.created_at >= '2026-07-31'
   and (s.pages::text like '%/story-images/demo/%'
        or s.final_title in ('F9 공유 실측','취소UI 검증','공유버튼 검증',
                             '재열람 바이라인 검증','결제복구확인','결제 E2E 검증',
                             '결제 승인 검증','에러번역 검증','토스 선배선 실측'));

-- ④ 테스트 계정 + 그날 만든 익명 계정 (익명은 email이 null)
select id, email, created_at from auth.users
 where email like 'qa-toss-%@littletale-test.invalid'
    or (email is null and created_at >= '2026-07-31');
-- 위 목록 확인 후:
-- delete from auth.users where email like 'qa-toss-%@littletale-test.invalid';

-- ⑤ 서베이 카운터에 섞인 테스트 2건 (F10 실측분 — 실사용 집계 전이라 지금 지우면 깨끗하다)
select * from funnel_events where stage like 'survey_%';
-- delete from funnel_events where stage like 'survey_%';

-- ⑥ 주문 원장 (테스트 결제분) — 결제 증빙이라 FK 없이 남는다. 지울지는 판단.
select id, story_id, amount, status, created_at from payment_orders
 where created_at >= '2026-07-31' order by created_at;
```

⚠️ **storage 삭제는 불필요**하다 — 이번 더미는 실제 이미지를 업로드하지 않고 `/story-images/demo/` 가짜 URL만 넣었다(그 경로에 파일 없음).
검증: ①·④ 쿼리 재실행 → 0행. `funnel_events`에 `survey_%` 0행.

## 2. 머지-미삭제 원격 브랜치 453개 정리 (NEXT 12)

```bash
# ① 목록 눈으로 확인 (main·현재 배포 관련 제외 확인)
git fetch --prune origin
git branch -r --merged origin/main | grep -vE "origin/(main|HEAD)" | wc -l

# ② 삭제 실행 (되돌리기 어려움 — 머지된 브랜치만이라 커밋은 main에 안전)
git branch -r --merged origin/main | grep -vE "origin/(main|HEAD)" \
  | sed 's#origin/##' | xargs -n 20 git push origin --delete

# ③ 미머지 79개는 일괄 삭제 금지 — 목록을 뽑아 사람이 판정(살릴 것 0건 예상되나 확인 필요)
git branch -r --no-merged origin/main --format="%(refname:short) %(committerdate:short)" | sort -k2
# 판정 후 개별: git push origin --delete <branch>
# 참고: f17cbcbb "WIP(창작질문) ⚠️배포 금지" 커밋이 이 무리 안에 있다 — 폐기 대상인지 확인
```

## 3. 에셋 로드맵 문서 종결 마커 (DONE #19 후속 1줄)

```bash
# docs/superpowers/specs/2026-07-12-content-asset-replacement-roadmap.md 상단에 추가:
#   > ✅ 2026-07-30 종결 — Phase A·B·C 전량 배치(카드 823장·씬 66종 실측). 이력 문서로만 유지.
```

## 4. docs-lint에 BACKLOG 규칙 추가 (자동화 제안 J1 — 별도 브랜치로)

`scripts/docs_lint.ts`에 추가할 검사 3건(기존 CI `npm run docs-lint` 게이트에 자동 편입):
1. `docs/BACKLOG.md`에 `- [x]` 존재 시 FAIL — "닫으면 즉시 삭제" 규칙 강제
2. `## 🔥 NOW` 섹션의 `- [ ]` 6개 이상 시 FAIL — NOW 상한 강제
3. NEXT 16개+ / LATER 31개+ 시 FAIL — 상한 강제

## 5. 다음 전수 판정 (분기 리듬)

2026-10 말. 절차 = 각 항목 `[확인법]` 전수 실행 → 판정표 갱신. 이번 리포트(`2026-07-30-backlog.md`) §B가 템플릿.
