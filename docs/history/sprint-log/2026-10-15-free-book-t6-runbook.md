# T6 — 「계정당 한 권은 끝까지 무료」 머지 후 절차 (ADR-0068)

> **이 문서는 「쓴 것」이고 「한 것」이 아니다.** 머지 전에 미리 적어 둔 실행 계획이다.
> 실행은 편집장이 PR#1897 머지 버튼을 누른 **뒤**다(절대룰 #9 — 브랜치에서 `supabase functions deploy` 금지).
> 작성 시점 HEAD = `3a3d6ac1` · `origin/main` = `f6574816`(미머지). 라이브에 이 기능은 **없다**.

실행 주체 = **AI**(WORKFLOW §8.0). 편집장 몫은 **머지 버튼 하나 + 콘솔 SQL 둘**(권한이 필요한 것만).

---

## 0. 왜 이 순서인가 — 빠뜨리면 무엇이 조용히 깨지나

이 변경은 **프런트·Edge·DB 셋이 같이 가야** 성립한다. 셋의 배포 시점이 어긋나는 구간에서
깨지는 것이 전부 **조용한 실패**(400을 삼키거나 0을 그린다)라서, 순서가 곧 안전장치다.

| 어긋남 | 증상 | 소리가 나나 |
|---|---|---|
| 프런트만 나감(Edge 옛것) | 설문 4번째 문항이 `unexpected field` **400** → **설문 전량 0** | ❌ `trackFunnel`·설문 둘 다 실패를 삼킨다 |
| 프런트만 나감(Edge 옛것) | 새 단계 셋이 `unknown stage` **400** → 무료 칸 계측 0 | ❌ |
| Edge만 나감(DB 옛것) | `claim-free-book` 이 `free_book_eligibility` RPC 없음 → **500** | ⭕ 500 은 보인다 (그러나 결제 화면에서 난다) |
| DB 마이그레이션 ②를 빠뜨림 | 관리자 「손님 여정」의 무료 갈래가 **전부 0** | ❌ 0 은 「아무도 안 했다」로 읽힌다 |

그래서 **SQL(①②) → Edge → 프런트 확인** 순이다. 프런트(Vercel)는 머지 즉시 자동으로 나가므로
**머지와 Edge 배포 사이가 위험 구간**이다. 이 구간을 짧게 가져가는 것이 이 runbook 의 목적.

> ⚠️ 위험 구간을 0으로 만들 수는 없다(Vercel 이 먼저 굽는다). 다만 깨지는 것이 **계측과 설문**이고
> **책을 만드는 본 흐름은 안 깨진다** — 새 Edge 를 못 만난 `claim-free-book` 호출은 404/500 이 되고
> 화면은 기존 결제 경로를 그대로 쓴다. 구간이 몇 분이면 수용 가능하다는 판단.

---

## 1. 편집장 몫 — 콘솔 SQL 둘 (약 5분)

**머지 직후, Edge 배포 전에** 실행한다. 절차 본문은 [`PLAYTEST-QUEUE.md`](../../PLAYTEST-QUEUE.md) 두 항목:

- 「🔑 외부 콘솔 — 무료 권한 마이그레이션」 → `supabase/migrations/20261014090000_free_book_grants.sql`
- 「🔑 외부 콘솔 — 관리자 여정이 무료 칸을 보게」 → `supabase/migrations/20261015090000_admin_funnel_free_book.sql`

둘 다 **멱등**이다(`create table if not exists` · `create or replace function`). 두 번 돌려도 안전.

---

## 2. AI 몫 — pull · 배포 대상 재실측

```bash
git checkout main && git pull --ff-only origin main
git log --oneline -1                     # HEAD 가 PR#1897 머지 커밋인지 눈으로 확인
node scripts/edge_deps.ts \
  supabase/functions/_shared/clientFunnelStages.ts \
  supabase/functions/_shared/surveyStages.ts \
  supabase/functions/claim-free-book/index.ts \
  supabase/functions/confirm-payment/index.ts \
  supabase/functions/submit-survey/index.ts \
  supabase/functions/toss-webhook/index.ts
```

작성 시점 실측 결과 = **여섯**:

```
claim-free-book      ← 🔴 신규 함수. edge_deps 가 _shared 변경만 셌을 때 빠졌던 자리다
confirm-payment
create-payment-order
submit-survey        ← 🔴 빠뜨리면 설문 전량 조용히 0 (검수 발견)
toss-webhook
track-funnel
```

> 🔴 **목록을 이 문서에서 베끼지 말고 위 명령으로 다시 뽑는다.** 머지 사이에 `_shared/` 를
> 건드린 다른 PR 이 들어왔으면 대상이 늘어난다. 이 문서의 여섯은 **작성 시점의 실측**이지 계약이 아니다.
>
> ⚠️ 그리고 `edge_deps.ts` 는 **import 그래프**만 센다 — `claim-free-book` 처럼 **새로 생긴 함수**는
> 아무도 import 하지 않으므로 `_shared` 변경만 넣으면 안 나온다. 신규 함수 디렉토리는
> `git log origin/main..HEAD --diff-filter=A --name-only -- supabase/functions/` 로 따로 센다.

---

## 3. AI 몫 — 배포 (여섯)

```bash
for fn in claim-free-book confirm-payment create-payment-order submit-survey toss-webhook track-funnel; do
  supabase functions deploy "$fn" --project-ref your-project-ref
done
```

**업로드 목록 육안 확인**(절대룰 #3 — CLI "Deployed" 는 증거가 아니다). 각 배포 출력에 아래가 보여야 신코드다:

| 함수 | 목록에 **반드시** 보여야 할 파일 |
|---|---|
| `claim-free-book` | `claim-free-book/index.ts` (신규) |
| `confirm-payment` | `confirm-payment/index.ts` |
| `submit-survey` | `_shared/surveyStages.ts` |
| `toss-webhook` | `toss-webhook/index.ts` |
| `track-funnel` | `_shared/clientFunnelStages.ts` |
| `create-payment-order` | `_shared/clientFunnelStages.ts` |

안 보이면 pull 전 옛 코드가 올라간 것이다 — 2번으로 돌아간다.

> `config.toml` 에 `[functions.claim-free-book] verify_jwt = true` 를 추가했다. CLI 가 config 를 읽어
> 적용한다. 배포 뒤 4-③ 의 「토큰 없이 401」로 **적용됐는지 실측**한다(기본값도 true 라 조용히 맞을 수 있으나,
> 맞는 것과 「맞는 줄 아는 것」은 다르다).

---

## 4. AI 몫 — 라이브 실측 (curl)

`$PK` = publishable(anon) key. 공개 값이라 라이브 번들에서 꺼내도 되고 콘솔에서 복사해도 된다.

### ④-① 새 클라 단계 셋이 400 이 아닌가 (track-funnel ↔ 클라 목록 한 쌍)

```bash
for s in free_book_offered free_book_blocked second_book_paywall; do
  echo -n "$s -> "
  curl -s -o /dev/null -w '%{http_code}\n' \
    -A 'littletale-deploy-crawler' \
    -H "apikey: $PK" -H "Authorization: Bearer $PK" -H 'Content-Type: application/json' \
    -d "{\"stage\":\"$s\"}" \
    https://your-project-ref.supabase.co/functions/v1/track-funnel
done
# 기대: 셋 다 200. 하나라도 400 이면 옛 track-funnel 이다(= 그 칸이 영원히 0).
```

🔴 **UA 에 `crawler` 를 넣는 이유** — `isAutomatedUserAgent` 가 걸러서 **카운터를 올리지 않는다**
(`automatedVisitor.ts`). 확인만 하고 운영 숫자를 더럽히지 않는다. 판정은 상태코드로 한다.

**음성 대조**(이 curl 이 진짜 판별기인지):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -A 'littletale-deploy-crawler' \
  -H "apikey: $PK" -H "Authorization: Bearer $PK" -H 'Content-Type: application/json' \
  -d '{"stage":"free_book_offered_xx"}' \
  https://your-project-ref.supabase.co/functions/v1/track-funnel
# 기대: 400. 200 이 나오면 위 셋의 200 은 아무것도 증명하지 않는다.
```

### ④-② claim-free-book 이 떠 있는가

```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  -H "apikey: $PK" -H "Authorization: Bearer $PK" -H 'Content-Type: application/json' \
  -d '{}' https://your-project-ref.supabase.co/functions/v1/claim-free-book
# 기대: 401 (publishable key 는 유저가 아니다 → 함수 안 getUser 가 거부).
# 404 면 배포가 안 됐다. 500 이면 DB 마이그레이션 ①이 안 돌았다(RPC 없음).
```

### ④-③ verify_jwt 가 섰는가

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  https://your-project-ref.supabase.co/functions/v1/claim-free-book
# 기대: 401 (게이트웨이가 Authorization 헤더 없음으로 먼저 막는다).
```

### ④-④ submit-survey 의 4번째 문항 — **curl 로 증명할 수 없다**

`verify_jwt=true` + 함수 안 `getUser` 라 유효한 **사람 JWT** 없이는 401 에서 멈춘다. 즉 위 셋처럼
「400 이냐 200 이냐」로 가를 수 없다. 정직하게 적는다 — 이 칸의 증거는 둘로 나뉜다:

- **배포 증거**: 3번의 업로드 목록에 `_shared/surveyStages.ts` 가 보였다.
- **동작 증거**: 5번 SQL 에서 `survey_again_*` 행이 실제로 쌓이는지 본다(실사용 필요 — PLAYTEST).

> 토큰을 만들어 찔러 보는 길(서비스 키로 유저 생성)은 **쓰지 않는다**. 운영 DB 에 가짜 계정과
> 가짜 설문 행을 남기는 비용이, 「업로드 목록 + 첫 실사용 SQL」로 얻는 확신보다 크지 않다.

---

## 5. AI 몫 — 숫자가 도착하는지 (SQL · 실사용 뒤)

```sql
-- ⓐ 새 단계가 funnel_events 에 쌓이기 시작했나 (실사용 뒤)
select stage, sum(count) as total, max(day) as last_day
  from funnel_events
 where stage in ('free_book_offered','free_book_claimed','free_book_blocked',
                 'second_book_paywall','second_book_paid')
 group by stage order by stage;

-- ⓑ 관리자 여정 RPC 가 그 다섯을 **돌려주나** (마이그레이션 ②의 유일한 판정)
--    🔴 코드에 심는 것과 RPC 가 돌려주는 것은 다르다 — 허용 목록에서 걸리면 화면은 0을 그린다.
select stage, total, rank from admin_funnel_stages(30)
 where stage in ('free_book_offered','free_book_claimed','free_book_blocked',
                 'second_book_paywall','second_book_paid')
 order by rank, stage;
-- 기대: 숫자가 0이어도 **다섯 행이 나와야** 한다... 가 아니다.
-- ⚠️ 이 RPC 는 funnel_events 를 group by 하므로 **행이 없는 단계는 안 나온다.** 그래서
--    ⓑ 는 ⓐ 가 0 이 아닌 단계에 대해서만 판정력이 있다. ⓐ 에 있는데 ⓑ 에 없으면 = 허용 목록 누락.

-- ⓒ 설문 4번째 문항이 도착하나 (④-④ 의 동작 증거)
select stage, sum(count) from funnel_events
 where stage like 'survey_again_%' group by stage order by stage;

-- ⓓ 판정 — 「끝까지 겪은 부모가 두 번째 책을 사는가」 (ADR-0068 의 존재 이유)
--    분모·분자 정본은 docs/DASHBOARD.md ④-0.
```

🔴 **`admin_funnel_stages` 는 `assert_admin()` 을 부른다** — 관리자 계정 세션에서 실행해야 한다.
콘솔 SQL 에디터(서비스 역할)에서 그냥 돌리면 거기서 막힐 수 있다. 막히면 관리자로 로그인한 앱의
「손님 여정」 화면에서 **눈으로** 확인하는 것이 같은 판정이다.

---

## 6. 사람 몫으로 남는 것 (실기기 — curl 로 대체 불가)

[`PLAYTEST-QUEUE.md`](../../PLAYTEST-QUEUE.md) 네 항목. 요지만:

- 🎁 무료 한 권을 **끝까지** 받아 본다 — 그림이 반쪽이면 결함이다(ADR-0068 의 전부가 「끝까지」다)
- 🔴 **두 번째 책에 무료 칸이 없는가** — 있으면 상한이 샌다
- 결제 시트 **밝기 점프** · 「결제 처리 중」 버튼이 크림 바탕 위에서 읽히는가(T2 3/3)
- 로그인 왕복 뒤 402(이미 쓴 계정)가 **사람 말로** 받아지는가

---

## 7. 마무리 (WORKFLOW §8.0 7번)

```bash
git branch -d claude/eager-babbage-xa9lhg      # 머지된 브랜치는 죽은 브랜치다
```

그리고 [`BACKLOG.md`](../../BACKLOG.md) 의 ADR-0068 항목을 **종결 분류**(merge)로 닫는다.

---

## 되돌리기 — 무료가 새면

상한이 새는 것(한 계정이 두 권 무료)이 가장 비싼 실패다. 되돌리는 길은 **DB 한 줄**이다:

```sql
-- 발급을 전면 중단한다(화면은 결제 경로로 돌아간다 — eligible=false 를 사람 말로 받는 자리가 이미 있다)
create or replace function public.free_book_blocker(p_user_id uuid)
returns text language sql stable security definer set search_path = public
as $$ select 'already_granted'::text $$;
```

코드 배포 없이 즉시 멈춘다. 원복은 마이그레이션 `20261014090000` 의 원래 함수를 다시 적용.
🔴 이미 발급된 권한은 **되돌리지 않는다** — 약속한 책을 뺏는 것이 더 비싸다.
