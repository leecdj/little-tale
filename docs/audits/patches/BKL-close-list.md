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
