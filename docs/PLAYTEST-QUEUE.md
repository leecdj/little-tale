# 실플레이 대기줄 — 사람만 할 수 있는 확인

> **이 파일의 성격**: 추적이 아니라 **실행 시트**다. "뭘 해야 하지"는 [`BACKLOG.md`](BACKLOG.md)가 계속
> 추적하고, 여기엔 **지금 이대로 따라 하면 되는 절차**만 있다. 생각할 거리를 0으로 만드는 것이 목적이다.
>
> **하는 법**: 시간 나는 만큼 위에서부터 고른다. 끝나면 —
> - **통과** → 체크박스만 켠다(`- [ ]` → `- [x]`). 그게 전부다.
> - **실패·이상** → 체크박스 켜고 그 아래 `> ` 한 줄로 본 것을 적는다.
>
> AI가 세션 시작 때 이 파일을 수거해 BACKLOG를 닫고 항목을 뺀다. 따로 알릴 필요 없다.
>
> **항목 추가는 AI가 한다.** 사람 확인이 필요한 작업을 하면 그때 절차까지 써서 여기 넣는다.
> 절차 없이 "확인 필요"만 적힌 항목은 이 파일에 들어올 수 없다 — 그러면 실행 시트가 아니라 또 하나의 할일 목록이다.

---

## ⚡ 5분 이하

### 🔴 ① 남아 있는 익명 계정 수 재기 · 2분 · [계정]
**준비물**: Supabase 대시보드 → SQL Editor
1. 아래를 붙여넣고 실행
2. 나온 숫자 두 개를 그대로 알려주세요

```sql
select
  (select count(*) from auth.users where is_anonymous) as 익명계정,
  (select count(*) from auth.refresh_tokens r
     join auth.users u on u.id::text = r.user_id
    where u.is_anonymous and not r.revoked
      and r.updated_at > now() - interval '30 days') as 살아있는세션;
```

✅ **통과**: 숫자 두 개를 봤다(0이든 아니든 통과).
❌ **실패면**: 에러 메시지를 그대로 알려주세요.

> ⚠️ `u.id::text` 캐스팅이 필요하다 — `auth.users.id`는 `uuid`인데 `auth.refresh_tokens.user_id`는
> `varchar`다(GoTrue 스키마). 캐스팅 없이 조인하면 `42883 operator does not exist: uuid = character varying`.

- [x] 완료

> **결과(2026-08-03)**: 익명계정 **73** · 살아있는세션 **73**. 예상(0)과 다르다 — 그래서 ①-b가 생겼다.
> ⚠️ "살아있는세션 73"은 73명이 지금 쓴다는 뜻이 아니다. `refresh_tokens`는 **폐기되지 않았고
> 30일 안에 갱신된 행**을 센다 — 계정 생성 시점에 한 번 만들어지므로, 최근 한 달 새 만들어진
> 익명 계정이면 그 뒤 아무도 안 왔어도 세어진다.

---

### 🔴 ①-b 그 73개가 무엇을 들고 있는지 본다 (DB + 스토리지) · 2분 · [계정] — ②보다 먼저
**준비물**: Supabase 대시보드 → SQL Editor
1. 아래를 붙여넣고 실행
2. 나온 한 줄을 그대로 알려주세요

```sql
with anon as (
  select id as uid from auth.users where is_anonymous
),
anon_stories as (
  select s.id as sid, s.status, s.payment_status, s.last_saved_at, a.uid
  from anon a
  join public.child_profiles cp on cp.parent_id = a.uid
  join public.stories s on s.child_profile_id = cp.id
)
select
  (select count(*) from anon)                                           as 익명계정,
  (select count(distinct uid) from anon_stories)                        as 책있는계정,
  (select count(*) from anon_stories where payment_status = 'paid')     as 유료책,
  (select count(*) from anon_stories where status = 'completed')        as 완성책,
  (select count(*) from anon_stories where status = 'in-progress')      as 진행중책,
  (select max(last_saved_at) from anon_stories)                         as 최근저장,
  (select count(*) from auth.refresh_tokens r join anon a on a.uid::text = r.user_id
     where not r.revoked and r.updated_at > now() - interval '7 days')  as 최근7일세션,
  (select count(*) from storage.objects o where o.bucket_id = 'story-images'
     and split_part(o.name,'/',1) in (select uid::text from anon))      as 이미지객체,
  (select count(*) from storage.objects o where o.bucket_id = 'story-tts'
     and split_part(o.name,'/',1) in (select sid::text from anon_stories)) as 낭독객체,
  (select count(*) from storage.objects o where o.bucket_id = 'character-portraits'
     and split_part(o.name,'/',1) in (select uid::text from anon))      as 초상객체;
```

✅ **통과**: 한 줄이 나왔다.
❌ **실패면**: 에러 메시지를 그대로 알려주세요.

> 💡 **대조용 참고값(미검증)**: 다른 세션이 같은 질문을 admin users API 전수 페이징으로 먼저
> 재 본 적이 있다(2026-08-03, PR#853 — 그 PR은 구조가 낡아 닫혔다). 그때 값은 **익명 소유 책 3권 ·
> 유료 0건**(셋 다 `in-progress`·제목 미확정 중간 초안)이었다. **이 SQL이 진실이다** — 참고값은
> 방법이 다르고(REST vs SQL) 스토리지 고아를 못 본다. 결과가 크게 어긋나면 그때 방법 차이를
> 먼저 의심하라는 용도로만 남긴다.

> ⚠️ **별칭은 숫자로 시작하면 안 된다** — `as 7일내`는 `42601 trailing junk after numeric literal`로
> 죽는다(Postgres 식별자 규칙). 그래서 `최근7일세션`처럼 글자로 시작하게 썼다.
>
> 🔴 **왜 삭제 전에 반드시 보는가 ①**: `child_profiles`·`stories`가 `ON DELETE CASCADE`다
> (`20251116143812_*.sql:4,21`). 익명 `auth.users`를 지우면 **그 계정의 책이 같이 사라진다.**
> 런칭 전이라 소실 자체는 수용됐지만(편집장 확정 2026-08-03), `유료책`이 0이 아니면
> 결제 원장과 어긋나므로 그때는 멈추고 보고한다.
>
> 🔴 **왜 반드시 보는가 ② — 스토리지는 CASCADE가 아니다**: DB row만 지우면 이미지·낭독·초상
> 파일이 **영구 고아**로 남는다(누구도 열거할 수 없고 용량만 먹는다). 경로 규약은
> `story-images/{uid}/{storyId}/` · `story-tts/{storyId}/` · `character-portraits/{uid}/`
> (`src/lib/storyDeletionPlan.ts`). 그래서 삭제 순서는 **스토리지 → DB**다(ADR-0024 §3).
> 🚫 `story-tts/q9/`는 **전 유저 공유 캐시(1,372건)**라 절대 삭제 금지 — 위 쿼리는
> 첫 경로 조각이 storyId인 것만 세므로 `q9/`가 걸리지 않는다.

- [x] 완료

> **결과(2026-08-03 14:05)**: 전부 **0** — 익명계정 0 · 책있는계정 0 · 유료책 0 · 완성책 0 ·
> 진행중책 0 · 최근저장 null · 최근7일세션 0 · 이미지객체 0 · 낭독객체 0 · 초상객체 0.
>
> **73 → 0의 원인 = 병행 세션이 그 사이 익명 73개를 삭제했다**(2026-08-03 오전, 편집장 승인).
> 그 세션은 dry-run으로 대상을 확인하고 정식 계정 4개를 보호한 뒤 실행했고, 결제본
> "번져도 괜찮아"(9,900원 confirmed)와 결제 원장이 무사함을 확인했다.
>
> 🔴 **그 세션이 남긴 것 2가지**:
> ⑴ **스위치가 아직 켜져 있어 프로브 호출 한 번에 익명 계정이 새로 생겼다**(그 계정은 즉시 삭제).
>    즉 ②는 "언젠가"가 아니라 **지금 닫아야 하는 구멍**이다 — 지우는 동안에도 새로 생긴다.
> ⑵ **정식 계정 4개는 삭제 금지** — 결제본 1권 + 결제 원장이 붙어 있어 결제 실플레이(승계 왕복·
>    Toss 취소·완성 화면)의 준비물이다. 그 QA가 끝난 뒤 테스트 계정과 함께 정리한다.
>
> ⚠️ **이 0을 "고아 없음"으로 읽으면 안 된다.** 스토리지 3개 열은 *익명 계정의 uid와 일치하는
> 파일*을 세는데 대조 목록이 비었으므로 **무조건 0이 나온다**. 73개가 DB에서 삭제될 때
> 스토리지를 먼저 치웠다는 기록은 없다(ADR-0024 §3의 순서는 storage→DB) → ①-c가 그걸 본다.

---

### ①-c 주인 없는 스토리지 파일을 센다 · 2분 · [계정]
**준비물**: Supabase 대시보드 → SQL Editor
1. 아래를 붙여넣고 실행
2. 나온 한 줄을 그대로 알려주세요

```sql
select
  (select count(*) from storage.objects o where o.bucket_id = 'story-images')     as 이미지전체,
  (select count(*) from storage.objects o where o.bucket_id = 'story-images'
     and split_part(o.name,'/',1) not in (select id::text from auth.users))       as 이미지고아,
  (select count(*) from storage.objects o where o.bucket_id = 'character-portraits') as 초상전체,
  (select count(*) from storage.objects o where o.bucket_id = 'character-portraits'
     and split_part(o.name,'/',1) not in (select id::text from auth.users))       as 초상고아,
  (select count(*) from storage.objects o where o.bucket_id = 'story-tts'
     and split_part(o.name,'/',1) <> 'q9')                                        as 낭독전체,
  (select count(*) from storage.objects o where o.bucket_id = 'story-tts'
     and split_part(o.name,'/',1) <> 'q9'
     and split_part(o.name,'/',1) not in (select id::text from public.stories))   as 낭독고아,
  (select count(*) from storage.objects o where o.bucket_id = 'story-tts'
     and split_part(o.name,'/',1) = 'q9')                                         as q9공유캐시;
```

✅ **통과**: 한 줄이 나왔다.
❌ **실패면**: 에러 메시지를 그대로 알려주세요.

> 이건 **소유자 목록에 기대지 않는다** — "첫 경로 조각이 현존하는 uid/storyId가 아닌 파일"을
> 직접 센다. 그래서 계정이 이미 지워진 뒤에도 남은 것을 볼 수 있다.
> `q9공유캐시`는 **비교용 참고값**이다(전 유저 공유, 🚫 절대 삭제 금지). 고아 수치에 안 섞이게
> 따로 뽑았다.

- [x] 완료

> **결과(2026-08-03 14:14)** — ①-b의 0과 정반대다. 고아는 **실재한다**:
>
> | 버킷 | 전체 | 고아 |
> |---|---|---|
> | story-images | 44 | **6** |
> | character-portraits | 90 | **76** |
> | story-tts (q9 제외) | 125 | **125** (100%) |
> | story-tts `q9/` 공유캐시 | 2,743 | — (🚫 삭제 금지) |
>
> **낭독 100%는 오류가 아니다** — 경로 규약(`story-tts/{storyId}/`)을 코드로 재확인했고
> (`_shared/tts/ttsHelpers.ts:14`, `_shared/purgePlan.ts` `isPurgeableTtsPrefix`), 2026-07-31
> 내용주소화 키 변경이 *"기존 페이지 mp3는 전부 orphan이 되고, GC 엣지가 없어 회수가 스토리
> 삭제 시점까지 미뤄진다"*고 이미 예고해 뒀다(`ttsHelpers.ts:40`). 익명 73 삭제가 그 위에 겹쳤다.
>
> **회수 도구**: `purge-storage` 엣지가 ACTIVE(v2)이고 `PURGE_TOKEN`도 설정돼 있다(2026-07-31).
> 기본 dry-run + `q9/` fail-closed 가드 + UUID 모양만 통과 — 손으로 SQL 지우는 것보다 안전하다.
> ⚠️ 다만 **story-tts 전담**이라 `story-images`(6)·`character-portraits`(76)는 범위 밖이다.
> ⚠️ `storage.objects`를 SQL로 지우면 **DB 레코드만 지워지고 실제 파일은 남는다**(더 나쁜 고아)
> — 반드시 스토리지 API/엣지로 지울 것.

---

### 🔴 ② 익명 로그인 스위치 끄기 · 1분 · [계정] — ①-b 완료로 **해제됨**
**준비물**: Supabase 대시보드
1. 왼쪽 **Authentication**(자물쇠 아이콘) → 사이드바 **CONFIGURATION** 그룹 → **Sign In / Providers**
2. Providers 목록에서 **Email 카드를 클릭해 펼친다** — `Anonymous`라는 별도 항목이 없어서 헷갈리는 자리다
3. 그 안의 **Allow anonymous sign-ins** 토글을 끄고 **Save**

✅ **통과**: 껐다. 그 뒤 `littletale.co.kr`을 새 시크릿 창으로 열어 랜딩이 정상이면 끝.
❌ **실패면**: 랜딩이 깨지거나 로그인이 안 되면 즉시 다시 켜고 알려주세요.

> 왜 지금인가: 코드에서 익명 세션 호출이 0건이 됐고 프로덕션 배포도 확인했다(2026-08-03).
> 설정이 켜져 있는 한 API로 우회 생성이 가능하다.
>
> ✅ **막고 있던 위험이 사라졌다**: ①-b에서 익명 계정 **0** 확인(2026-08-03 14:05).
> "토글이 기존 익명 세션의 토큰 갱신까지 막을지 모른다"가 유일한 보류 사유였는데,
> **로그아웃될 사람이 존재하지 않는다.** 이제 끄면 신규 유입 경로만 닫힌다.
>
> 🔴 **그리고 이건 지금 열려 있는 구멍이다** — 병행 세션이 프로브 호출 한 번으로 익명 계정을
> **새로 만들어냈다**(즉시 삭제함, 2026-08-03). 코드가 안 만들어도 **API로는 여전히 만들어진다.**
> 지우고 또 지워도 스위치가 켜져 있는 한 다시 생긴다.

- [ ] 완료

---

### 결제 후 "만드는 중" 카드가 뜨는가 · 2분 · [결제]
**준비물**: 이미 결제한 책이 있는 계정(없으면 아래 20분+ 항목을 먼저)
1. 책장 → **완성됨** 탭
2. 결제는 됐는데 그림이 아직인 책이 있는지 본다

✅ **통과**: "결제 완료 · 그림을 만들고 있어요" 카드가 보인다
❌ **실패면**: 카드가 없으면 돈 낸 책이 책장 어디에도 없는 상태다 — 알려주세요.

> 하네스·유닛으로만 확인됐고 라이브 노출은 미검증(#681).

- [ ] 완료

---

## 🕐 10~20분

### 🔴 이야기 두 권이 각자 살아남는가 · 10분 · [데이터]
**준비물**: 로그인한 계정
1. 이야기 A를 시작해 질문 **3개쯤** 답한다
2. 나가서 **새 이야기** B를 시작해 질문 2개쯤 답한다
3. 책장 → **진행 중** 탭

✅ **통과**: A와 B가 **각각** 카드로 보인다
❌ **실패면**: 한 권만 보이거나 A의 내용이 B로 바뀌어 있으면 덮어쓰기가 살아 있는 것 — 알려주세요.

> 새 이야기가 이전 이야기의 DB 자리를 재사용해 덮어쓰던 결함을 고쳤다(#835, 감사 P0-2).
> 유닛 테스트로는 소스 계약만 잠갔고 **실제 두 권 왕복은 미검증**이다.

- [ ] 완료

---

### 🔴 승계 왕복 — 이미 가입한 이메일로 결제 · 15분 · [결제]
**준비물**: 시크릿 창, 이미 가입돼 있는 이메일 하나
1. 시크릿 창에서 이야기를 만들어 **결제 화면까지** 간다
2. 결제 시트에서 **이미 가입한 이메일**을 입력한다
3. 비밀번호 넣고 **"이야기 옮기고 결제하기"**
4. 결제 완료까지 진행

✅ **통과**: 만들던 그 이야기가 그대로 결제된다
❌ **실패면**: 404나 "주문을 만들지 못했어요"가 나오면 승계가 깨진 것 — 알려주세요.

> API 왕복과 화면 렌더는 각각 실측했지만 **둘을 이은 실사용은 미검증**이고 **실제 돈이 걸린 구간**이다(#678).
> 끝나면 테스트 계정 정리: Authentication → Users에서 `lt-duptest-`·`lt-claim-target-` 검색해 삭제.

- [ ] 완료

---

### Q1 실패 재시도 버튼에서 음성이 나는가 · 10분 · [XP]
**준비물**: **실기기 iPhone (Safari)** — 에뮬레이션 불가(신뢰된 제스처가 없다)
1. 비행기모드 켜기
2. 이야기 시작 → 첫 질문이 실패할 때까지 둔다
3. 비행기모드 해제
4. **"응, 다시!"** 버튼 탭

✅ **통과**: 질문이 뜨고 **음성이 들린다**
❌ **실패면**: 무음이면 아이에겐 "눌렀는데 아무 일도 안 났다"가 된다 — 알려주세요.

> 버튼 본체는 라이브(#809). 미검증은 **탭 이후의 음성 재생**뿐이다.

- [ ] 완료

---

### Toss 취소하고 돌아오면 그림이 그대로인가 · 10분 · [결제]
**준비물**: 결제 화면까지 간 이야기, 브라우저 DevTools
1. DevTools → Network 탭 열고 `generate-images` 로 필터
2. 결제 버튼 → Toss 창에서 **취소**
3. 돌아온 화면을 본다

✅ **통과**: 삽화가 **아까 그 그림 그대로**고 Network에 `generate-images` **0건**
❌ **실패면**: 그림이 다시 그려지면 취소 한 번에 이미지 비용이 다시 나간다 — 알려주세요.

> 클라 키 없이는 그 코드 경로 자체가 안 돌아 AI가 대행할 수 없다(#671).

- [ ] 완료

---

### 폰에서 완성 화면을 끝까지 내릴 수 있는가 · 10분 · [XP]
**준비물**: **실기기** iOS Safari + Android Chrome (둘 다)
1. 결제 완료 후 완성된 책 화면
2. 아래로 쓸어내린다

✅ **통과**: "내 책장에서 보기 / PDF / 공유"가 보이고 눌린다 · 스크롤 중 책이 안 흔들린다
❌ **실패면**: 버튼에 못 닿으면 결제 직후 갈 곳이 없다 — 알려주세요.

> 에뮬레이션은 주소창 **높이 변화**까지만 재현한다(#677).

- [ ] 완료

---

## 🐢 20분+ · 아이 관찰

### 아이가 초상을 스스로 눌러 여는가 · 아이 필요 · [XP]
**준비물**: 4~8세 아이, 실기기
1. 아이에게 이야기를 만들게 한다
2. 캐릭터 초상이 나오는 순간부터 **아무 안내도 하지 않는다**
3. 아이가 초상을 탭하는지 본다

✅ **통과**: 안내 없이 아이가 탭한다
❌ **실패면**: 안 누르면 어포던스(링 펄스 + 도착 후광 6초)가 안 읽히는 것 — **조용한 실패**라 로그에 안 남는다. 알려주시면 폴백 A(다음 장면 경계에서 무대 등장)로 전환한다.

> ADR-0022 "시스템이 알리지 않고 아이가 연다". 어른 판정은 통과했고 **아이 인지만 미검증**이다.

- [ ] 완료

---

## 📋 대기 (절차 미작성 — AI가 채운다)

절차가 없어 아직 실행 시트가 아닌 것들. 여기 있는 동안은 **하지 않아도 된다.**

- **이중과금 409 가드** — 정상 UI로는 도달 불가라 결제 완료 계정 JWT로 `create-payment-order`를 직접 호출해야 한다. AI가 명령을 만들어 위로 올린다.
- **OpenAI·Typecast 학습 미사용 계약 캡처** — 콘솔에서 캡처해 `docs/`에 보관. 어느 화면인지 AI가 확인해 절차로 적는다.
- **이미지 품질 3건**(helpee 초상 폴백 · 포즈 드리프트 · 하얀 엣지 · 그림 속 글자) — 측정 하네스가 먼저다(`scripts/poc_side_char_consistency.ts`). 측정 리포트가 나온 뒤 육안 판정 항목으로 내려온다.
