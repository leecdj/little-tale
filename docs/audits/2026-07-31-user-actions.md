# 사람이 실행하는 것 — 감사 P0 체크리스트

> **성격**: `2026-07-31-audit-p0-plan.md`의 실행 지침 중 **AI가 대신할 수 없는 것만** 뽑은 작업지시서.
> **왜 분리했나**: Supabase MCP 연결이 안 돼(2026-07-31) AI가 SQL을 못 돌린다. `.env`에 service role 키도 DB 접속 문자열도 없고, `supabase db push`는 `cli_login_postgres` 권한 오류로 막혀 있다.
> **끝나면**: 결과를 AI에게 붙여넣으면 그다음 배치(계측 축 → 데이터 생애주기)가 진행된다.

---

## 한눈에

| # | 무엇 | 어디서 | 시간 | 막고 있는 것 |
|---|---|---|---|---|
| 1 | 변호사 문의 | 외부 | 5분(발송) | P0-001 → P0-002 |
| 2 | Q4 쿼리 | SQL Editor | 1분 | **없음 — 사고 탐지** |
| 3 | KST 마이그레이션 | SQL Editor | 2분 | ANL-P0-002 |
| 4 | 쿼리 5개 | SQL Editor | 5분 | 배치 4·5 입력값 |
| 5 | 409 가드 | 브라우저 콘솔 | 3분 | MON-P0-002 |
| 6 | OpenAI 학습 옵트아웃 | OpenAI 대시보드 | 3분 | PRV-P0-005 |

**순서 권장**: 2 → 1 → 3 → 4 → 5 → 6.
2를 맨 앞에 두는 이유는 **유일하게 "지금 사고가 났는지"를 묻는 것**이라서다. 1은 리드타임이 길어 그다음.

---

## 1. 변호사 문의 (외부)

그대로 복사해 보내면 된다.

> **질문**: 만 14세 미만 아동에게서 **이름 1개만** 수집하는 경우, 그 최소성이 개인정보보호법 제22조의2의 **법정대리인 동의 및 동의 확인 의무**를 면제하는지 판단 부탁드립니다.
>
> **사실관계**
> - 4~8세 대상 웹서비스(앱 아님). 국내 사업자, 통신판매업 신고 완료.
> - 아동에게서 수집하는 것은 **이름 1개뿐**입니다. 사진·음성·나이·생년월일·연락처는 **입력 화면 자체가 없습니다**(나이 컬럼은 DB에서 삭제 완료).
> - 이름의 용도: 이야기 속 호칭, 음성 낭독 합성.
> - 국외이전: OpenAI(미국)·Typecast(국내)에 이름이 전달되며 처리방침에 수신자·항목·목적을 표로 공개하고 있습니다.
> - 현재 **법정대리인 동의 절차도, 동의 확인 절차도 없습니다.** 처리방침에는 "계정 개설·결제는 보호자가 수행하는 것을 전제로 합니다"로만 기술돼 있습니다.
> - 결제 단계에는 성인 확인 관문(길게 누르기 또는 4필드 입력)이 있으나, **아동 이름 입력은 그보다 앞**에서 일어납니다.
>
> **함께 봐주실 것**: ① PIPA 시행령상 동의 **확인** 방법의 열거 중 저희가 채택 가능한 것 ② 정보통신망법 제42조·42조의2, 청소년보호법 심의대상 해당 여부

**성공 기준**: 답변을 받으면 `docs/decisions/`에 ADR 1건으로 기록.
**답이 "무효"면**: 무료 구간 구조(미인증 아동이 이름 입력 후 챗 10턴)를 재설계한다. 그때 다시 상의.

---

## 2. Q4 — 결제받고 책 못 준 건 (SQL Editor) 🔴 **가장 먼저**

> ⚠️ **2026-07-31 정정**: 초판 쿼리는 `paid + pages<20`을 전부 사고로 봤는데 **틀렸다.**
> `storyPersistence.ts:39-40`이 명시한다 — **`paid + in-progress`는 정상 상태다**(결제 후 본문
> 배달 중이거나, 배달 실패로 `canMarkCompleted(4,20)=false`라 in-progress로 고착된 책).
> 초판대로 두면 **배달 중인 정상 건이 매번 사고로 잡힌다.** 아래가 정정본이다.

Supabase 대시보드 → **SQL Editor** → 붙여넣기 → Run.

```sql
SELECT s.id,
       (s.created_at AT TIME ZONE 'Asia/Seoul') AS created_kst,
       jsonb_array_length(coalesce(s.pages, '[]'::jsonb)) AS page_count,
       s.status,
       o.status        AS order_status,   -- NULL = Toss 주문 원장에 없음(mock 시대 or 자가발급)
       o.payment_key IS NOT NULL AS has_toss_key
FROM stories s
LEFT JOIN payment_orders o ON o.story_id = s.id
WHERE s.payment_status = 'paid'
  AND jsonb_array_length(coalesce(s.pages, '[]'::jsonb)) < 20
  AND s.updated_at < now() - interval '1 hour'   -- 배달 중인 정상 건 제외
ORDER BY s.created_at DESC;
```

**두 열이 판정을 가른다:**

| `order_status` | `has_toss_key` | 뜻 | 할 일 |
|---|---|---|---|
| `confirmed` | `true` | 🔴 **진짜 사고** — 돈이 실제로 들어왔는데 책이 없다 | 즉시 환불 또는 재생성 |
| `NULL` | — | Toss 주문 원장에 없음 = **mock 결제 시대**(2026-07-30 이전) 또는 자가발급 | 정리 대상이지 사고 아님 |
| `pending`/`failed` | — | 결제가 완료된 적 없는데 `paid`로 찍혀 있다 | 🔴 자가발급 경로 조사 |

> **기준선**: `create-payment-order`(Toss 실배선)는 **2026-07-30**에 들어왔다. 그 이전 `created_kst`는 실결제가 존재할 수 없다.

## 3. KST 마이그레이션 (SQL Editor)

⚠️ **트래픽 적은 시간에.** `REVOKE`와 `GRANT` 사이 잠깐 권한이 비고, 그 사이 계측 호출은 조용히 버려진다(본 흐름엔 영향 없음).

```sql
CREATE OR REPLACE FUNCTION public.increment_funnel_stage(p_stage TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_stage IS NULL OR p_stage !~ '^[a-z0-9_]{1,40}$' THEN
    RETURN;
  END IF;
  -- [ANL-P0-002] CURRENT_DATE(UTC) → KST. 한국 서비스의 "하루"와 일치시킨다.
  INSERT INTO public.funnel_events(day, stage, count)
    VALUES ((now() AT TIME ZONE 'Asia/Seoul')::date, p_stage, 1)
    ON CONFLICT (day, stage) DO UPDATE SET count = public.funnel_events.count + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_funnel_stage(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_funnel_stage(TEXT) TO service_role;

COMMENT ON COLUMN public.funnel_events.day IS
  'KST(Asia/Seoul) 기준 날짜. UTC 아님 — ANL-P0-002. 조회 시 타임존 변환 불필요.';
```

**검증** (이어서 실행):

```sql
SELECT has_function_privilege('service_role',
       'public.increment_funnel_stage(text)', 'EXECUTE') AS grant_ok;
```
→ `true`여야 한다. `false`면 `GRANT` 줄만 다시 실행.

**최종 확인**: 실행 후 littletale.co.kr을 **새 시크릿 창**으로 한 번 열고 →
```sql
SELECT day, stage, count FROM funnel_events WHERE stage='landing_view' ORDER BY day DESC;
```
→ **오늘 날짜(KST)** 행이 새로 생기면 성공.

---

## 4. 쿼리 5개 (SQL Editor) — 결과를 AI에게

### Q1. 아이가 Q10 중 몇 번째에서 멈추나 — **이 제품의 1번 질문**
```sql
SELECT current_question AS stopped_at,
       count(*) AS stories,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1) AS pct
FROM stories
WHERE status = 'in-progress'
GROUP BY 1 ORDER BY 1;
```

### Q2. 완주율
```sql
SELECT status, count(*) AS stories,
       round(100.0 * count(*) / sum(count(*)) OVER (), 1) AS pct
FROM stories GROUP BY 1;
```

### Q3. NSM — 주간 완성·소유된 책 수
```sql
SELECT date_trunc('week', (created_at AT TIME ZONE 'Asia/Seoul')) AS week_kst,
       count(*) AS owned_books
FROM stories
WHERE payment_status = 'paid'
  AND jsonb_array_length(coalesce(pages, '[]'::jsonb)) >= 20
GROUP BY 1 ORDER BY 1 DESC;
```

### Q5. 결제 전환율 (손익분기 3.2%와 대조)
```sql
SELECT date_trunc('week', (created_at AT TIME ZONE 'Asia/Seoul')) AS week_kst,
       count(*) AS started,
       count(*) FILTER (WHERE status = 'completed') AS completed,
       count(*) FILTER (WHERE payment_status = 'paid') AS paid,
       round(100.0 * count(*) FILTER (WHERE payment_status = 'paid')
             / nullif(count(*), 0), 2) AS paid_pct
FROM stories GROUP BY 1 ORDER BY 1 DESC;
```

### Q6. 이탈 후 며칠에 안 돌아오나 — **보유 기간 정책의 입력값**
```sql
SELECT date_trunc('day', (updated_at AT TIME ZONE 'Asia/Seoul')) AS last_seen_kst,
       count(*) AS abandoned,
       round(avg(current_question), 1) AS avg_stopped_at
FROM stories
WHERE status = 'in-progress'
  AND updated_at < now() - interval '3 days'
GROUP BY 1 ORDER BY 1 DESC;
```

**Q6이 배치 5(삭제·보유기간)를 여는 열쇠다** — 이 답이 있어야 "며칠 뒤 지울까"를 취향이 아니라 데이터로 정한다.

---

## 5. 409 이중과금 가드 (브라우저 콘솔)

터미널 대신 **콘솔**로 한다 — 토큰을 옮겨 적을 필요가 없다.

1. **결제를 완료한 계정으로** littletale.co.kr 로그인
2. 산 책을 연다 → 주소창이 `.../preview/XXXX-XXXX-...` → 뒤의 **XXXX 부분이 storyId**
3. `F12`(Mac은 `⌥⌘I`) → **Console** 탭
4. 아래를 붙여넣고 `storyId`만 2번에서 복사한 값으로 바꾼 뒤 Enter

```js
const storyId = '여기에_붙여넣기';

const k = Object.keys(localStorage).find(x => x.startsWith('sb-') && x.endsWith('-auth-token'));
const tok = JSON.parse(localStorage.getItem(k)).access_token;
const r = await fetch('https://your-project-ref.supabase.co/functions/v1/create-payment-order', {
  method: 'POST',
  headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ storyId }),
});
console.log('HTTP', r.status, await r.json());
```

| 결과 | 판정 |
|---|---|
| `HTTP 409 {error: "already_paid", storyId: "..."}` | ✅ **가드 작동** — MON-P0-002 닫힘 |
| `HTTP 200 {orderId, amount: 9900}` | 🔴 **가드 실패** — 이미 산 책에 새 주문이 열렸다. 라이브 키 전환 **중단** |
| `HTTP 403 {"error":"no owned profile"}` | 로그인 계정이 그 책 주인이 아니다. 계정 확인 |
| `HTTP 404` | storyId가 그 계정 소유가 아니다. 주소창 값 재확인 |

⚠️ **테스트 키 상태에서 해야 한다.** 라이브 키로 바꾼 뒤 200이 나오면 그건 실제 이중 청구다.

---

## 6. OpenAI 학습 옵트아웃 확인 (OpenAI 대시보드)

아이 이름이 실제로 OpenAI로 전송되는데(처리방침 국외이전 표에 고지됨), **학습에 안 쓰인다는 근거가 확인되지 않았다**(refs §8-7).

1. platform.openai.com → 우상단 조직 → **Settings** → **Data controls**
2. "Improve the model for everyone" / "Share data with OpenAI" 류가 **꺼져 있는지** 확인
   - API 데이터는 기본적으로 학습에 미사용이지만, **명시적으로 확인한 근거**가 필요하다
3. 화면 캡처 → `docs/` 에 보관

**함께**: Typecast(네오사피엔스) 계약서에 학습 미사용 조항이 있는지 확인. 없으면 문의.

**끝나면**: 처리방침 국외이전 표(`src/pages/PrivacyPolicy.tsx:123`)에 "학습 미사용" 열 추가 — 그건 AI가 한다.

---

## 결과 전달 방법

각각 끝나는 대로 AI에게 붙여넣으면 된다. 전부 모을 필요 없다.

- **2번(Q4)**: 0행이면 "Q4 0행"만 써도 충분
- **3번**: `grant_ok` 값 + 새 `landing_view` 행
- **4번**: 표 그대로 붙여넣기
- **5번**: `HTTP` 줄만
- **6번**: 켜짐/꺼짐만

---

## AI가 이어서 할 것 (네 결과를 받으면)

| 받으면 | AI가 |
|---|---|
| Q6 결과 | 보유 기간 정책안 + GC Edge 설계(배치 5) |
| Q1·Q5 결과 | 이탈 지점 판정 + 계측 축 설계(배치 4) |
| 409 = 409 | MON-P0-002 닫고 계획서 갱신 |
| OpenAI 캡처 | 처리방침 국외이전 표에 "학습 미사용" 열 추가 |
| 변호사 답변 | ADR 작성 + PRV-P0-002 아동용 처리방침 문구 확정 |
