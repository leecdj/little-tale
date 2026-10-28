# 계기판 — 매일 3분이면 됩니다

> **이 문서 하나만 알면 됩니다.** 개발 지식 없이 복사·붙여넣기만 하면 숫자가 나옵니다.
> 계측 설계 근거 = `docs/audits/2026-07-31-ai-quality.md` · `2026-07-31-scalability.md`

---

> 🟢 **더 쉬운 길이 생겼습니다 — `littletale.co.kr/admin`.**
> 폰으로 열면 아래 숫자가 전부 그려져 있고 60초마다 저절로 갱신됩니다.
> 이 문서는 그 화면이 안 뜰 때의 **비상 경로**이자, 각 숫자를 어떻게 읽는지의 설명서입니다.
>
> ⚠️ **[2026-08-04 차원화]** 계측 표에 `hour`(UTC) · `source` · `variant` · `market` 컬럼이
> 생겼습니다. 같은 단계가 시간·유입·시장별로 **여러 행**이 되므로, 아래 쿼리들은 전부
> `SUM(count)` + `GROUP BY`로 합칩니다. 옛 `landing_view__insta` 접미사 방식은
> 끝났습니다(파서가 `__`를 하나만 읽어 유입경로와 실험군을 동시에 볼 수 없었습니다).

## 어떻게 보나 — 3단계

1. **Supabase 대시보드** 접속 → 프로젝트 `your-project-ref`
2. 왼쪽 메뉴 **SQL Editor** 클릭 → **New query**
3. 아래 쿼리를 **복사해서 붙여넣고 RUN**

끝입니다. 매일 아침 3분.

> 💡 자주 쓸 쿼리는 SQL Editor에서 **Save**해 두면 다음부터 클릭 한 번입니다.

---

## ① 오늘 한눈에 보기 — 이거 하나면 충분합니다

```sql
-- 오늘의 계기판. 위에서 아래로 = 사람이 지나가는 순서.
-- 🔴 `└`로 들여쓴 줄은 **단계가 아니라 곁가지**다 — 모두가 거치지 않으므로 이탈률 분모로 쓰지 않는다.
--    `account_created`를 2026-10-07에 여기로 내렸다: `Login.tsx` 한 곳에서 **신규 가입 때만** 쏘는데
--    번호가 붙어 있어 「결제창 → 계정 만듦 80% 이탈」 같은 가짜 구멍을 만든다.
--    화면 쪽 정본은 `src/lib/funnelChain.ts`의 `FUNNEL_CHAIN`·`FUNNEL_SIDE_BRANCHES`다.
SELECT
  CASE stage
    WHEN 'landing_view'          THEN '1. 홈페이지 봄'
    WHEN 'landing_cta_clicked'   THEN '  └ 랜딩 시작 버튼 누름'  -- [2026-10-08] 곁가지(폼이 히어로라 안 누르고 바로 적는 사람이 많다)
    WHEN 'creation_form_started' THEN '1b. 주인공 만들기 시작'  -- [2026-10-08] 폼 첫 손대기
    WHEN 'story_start_clicked'   THEN '2. 시작 눌렀다'
    WHEN 'chat_gate_blocked'     THEN '  └ 로그인 벽에 막힘'
    WHEN 'chat_gate_returned'    THEN '  └ 로그인하고 돌아옴'
    WHEN 'chat_q1'               THEN '3. 첫 질문 답함'
    WHEN 'reveal_offered'        THEN '   [사건] 편지가 도착함 ✉️'
    WHEN 'reveal_opened'         THEN '   [사건]  └ 주인공을 봄'
    WHEN 'reveal_failed'         THEN '   [사건]  └ 끝내 못 만듦 ⚠️'
    WHEN 'teaser_offered'        THEN '   [은퇴] (구) 티저 편지 도착'
    WHEN 'teaser_opened'         THEN '   [은퇴] (구) 티저 그림 봄'
    WHEN 'teaser_failed'         THEN '   [은퇴] (구) 티저 실패'
    WHEN 'teaser_skipped'        THEN '   [은퇴] (구) 나중에 볼래'
    WHEN 'chat_q10'              THEN '4. 마지막 질문까지 감'
    WHEN 'chat_paywall_shown'    THEN '5a. 챗 페이월 열림'
    WHEN 'chat_paywall_gate_passed' THEN '5b. 결제하기 탭'  -- [2026-09-16] 뜻이 바뀌었다: 덧셈이 결제 시트로 옮겨가 이 단계는 «CTA를 눌렀다»를 센다(이름은 유지 — 바꾸면 track-funnel 재배포)
    WHEN 'chat_paywall_dismissed'   THEN '  └ 나중에 할게요'
    WHEN 'preview_reached'       THEN '5. 책 화면 열림'
    WHEN 'paywall_shown'         THEN '6. 결제창 열림'
    WHEN 'account_created'       THEN '  └ 계정 만듦 (신규 가입만 — 단계 아님)'
    WHEN 'payment_started'       THEN '7. 결제 시작'
    WHEN 'payment_confirmed'     THEN '8. 결제 완료 💰'
    WHEN 'book_completed'        THEN '9. 책 완성됨 📖'
    WHEN 'book_authored'         THEN '   [품질] 좋은 방법으로 만듦 ✅'
    WHEN 'book_llm_fallback_checksum' THEN '   [품질] 덜 좋은 방법 (데이터 어긋남) ⚠️'
    WHEN 'book_llm_fallback_nodata'   THEN '   [품질] 덜 좋은 방법 (재료 없음) ⚠️'
    WHEN 'image_retry_clicked'   THEN '   [불만] 그림 다시 만들기 누름 😕'
    ELSE stage
  END AS 단계,
  SUM(count) AS 명수
FROM funnel_events
WHERE day = CURRENT_DATE
GROUP BY stage
ORDER BY
  CASE stage
    WHEN 'landing_view' THEN 1 WHEN 'landing_cta_clicked' THEN 1.3 WHEN 'creation_form_started' THEN 1.6 WHEN 'story_start_clicked' THEN 2
    WHEN 'chat_gate_blocked' THEN 3 WHEN 'chat_gate_returned' THEN 4
    WHEN 'chat_q1' THEN 5
    WHEN 'reveal_offered' THEN 6 WHEN 'reveal_opened' THEN 7
    WHEN 'reveal_failed' THEN 8
    WHEN 'teaser_offered' THEN 8.1 WHEN 'teaser_opened' THEN 8.2
    WHEN 'teaser_failed' THEN 8.3 WHEN 'teaser_skipped' THEN 8.4
    WHEN 'chat_q10' THEN 9
    -- 🔴 [Fix round 1] chat_q10과 같은 9를 쓰면 ORDER BY가 동률을 stage 알파벳순으로 갈라
    -- 'chat_paywall_shown'이 'chat_q10'보다 **먼저**(p < q) 나온다 — "4. 마지막 질문까지
    -- 감"보다 위에 "챗 페이월 열림"이 찍히는 순서 역전. 9.1/9.2로 확실히 뒤에 둔다.
    WHEN 'chat_paywall_shown' THEN 9.1 WHEN 'chat_paywall_gate_passed' THEN 9.2
    -- [Fix round 2] dismissed에 라벨·서수가 없어 ELSE stage / ELSE 99로 떨어져 표 맨 아래,
    -- 형제 둘과 뚝 떨어진 자리에 찍히고 있었다. gate_passed 바로 뒤에 붙인다.
    WHEN 'chat_paywall_dismissed' THEN 9.3
    WHEN 'preview_reached' THEN 10 WHEN 'paywall_shown' THEN 11
    WHEN 'account_created' THEN 12 WHEN 'payment_started' THEN 13
    WHEN 'payment_confirmed' THEN 14 WHEN 'book_completed' THEN 15
    ELSE 99
  END, stage;
```

**읽는 법**: 위에서 아래로 숫자가 **뚝 떨어지는 곳**이 문제 지점입니다.

🔴 **그런데 이 차례는 지금 제품이 아닙니다**(2026-10-07 발견). ADR-0049로 페이월이 챗 안으로
들어온 뒤(2026-09-05 라이브) **결제 없이는 책 화면에 못 갑니다** — 즉 `5. 책 화면 열림`은
**결제 뒤**에 오고, 그걸 분모로 쓴 비율은 100%에 수렴합니다. 차례를 다시 세우는 일은
`docs/BACKLOG.md` NOW의 「퍼널 차례가 «지금 제품»이 아니다」 항목입니다 — 그 전까지 아래
④ 쿼리의 분모도 믿지 마세요.

**[사건] 읽는 법** (**2026-08-29 개정 ADR-0045**): Q1(늦어도 Q2)에 답하면 편지가 도착해 **아이가 만든 주인공**이 열립니다. `도착함`이 분모, `주인공을 봄`이 분자예요.

편지는 탭 없이 도착해 스스로 열리므로 **분모와 분자의 차이는 곧 생성 실패**입니다 — 그 몫을 `끝내 못 만듦`이 직접 셉니다. 즉 `도착함 − 주인공을 봄 ≈ 끝내 못 만듦`이 정상이고, **여기서 크게 벌어지면 계측이 새고 있다는 뜻**(이탈이 아니라 버그)입니다.

⚠️ **`teaser_*` 4종은 은퇴했습니다**(ADR-0045). 2026-08-29 이전 구간에서만 값이 있고, 그때의 뜻은 **다른 사건**입니다 — Q4에 뜨던 이야기 티저(그림 1장 + 산문 2문장)예요. `reveal_*`와 이어 붙여 한 줄로 읽지 마세요. 목록에 남긴 이유는 캐시된 옛 번들이 아직 쏘기 때문입니다(빼면 400).

**[챗 페이월 5a·5b] 읽는 법** (플래그를 켠 뒤에만 값이 생깁니다): `5a. 챗 페이월 열림`이 분모,
`5b. 결제하기 탭`이 분자입니다 — 이 비율이 **«가격을 보고 사려고 했는가»**이고,
`└ 나중에 할게요`가 그 낙차 중 "봤지만 안 하기로 한" 몫입니다.

🔴 **2026-09-16에 5b의 «뜻»이 바뀌었습니다 — 그 앞뒤 구간을 한 줄로 읽지 마세요.**
종전엔 «부모가 받아올림 덧셈을 풀었다»였습니다. 편집장 지시로 화면 순서가 «가격 먼저 →
결제하기를 누르면 그때 어른 확인»으로 바뀌면서, 이 단계가 재는 것이 **«CTA를 눌렀다»**가 됐습니다.
단계 **이름은 일부러 그대로** 뒀습니다 — 바꾸면 `track-funnel` 재배포가 필요하고(화이트리스트),
그걸 빠뜨리면 새 이름이 **조용히 0**이 됩니다.

⚠️ **그래서 «부모 게이트 난이도»를 재는 지표는 지금 없습니다.** 덧셈은 결제 시트 안으로
들어갔고 거기엔 계측이 없습니다. 그 난이도가 궁금해지면 시트 쪽에 새 단계를 심어야 하고,
그때는 **Edge 재배포가 한 쌍**입니다.

⚠️ **세 값의 단위는 「한 브라우저 세션의 한 이야기」 1회입니다.** 같은 이야기를 새로고침·이어하기로
다시 열어도 한 번만 세지만(dedup 스코프에 이야기 id가 들어갑니다), **탭을 닫았다가 다시 들어오면
같은 이야기라도 다시 셉니다** — 잠금이 sessionStorage에 있기 때문입니다. 그래서 `5a`는 **하한이 아니라
상한 쪽으로 새는 값**이고(재방문이 분모를 키웁니다), `5b/5a`는 **실제 탭률의 하한**으로 읽어야
합니다. `new_chat_after_preview`와 같은 규율입니다.

⚠️ **`5. 미리보기 봄`의 발화 시점도 바뀌었습니다**(ADR-0045). 전에는 "챗에서 구운 표지가 화면에 세팅된 순간"이었고, 지금은 "책이 그려질 수 있게 된 순간"(본문 페이지 배열 확보)입니다. 표지가 본문 1쪽 그림이 되면서 옛 신호는 **삽화 생성이 끝나야** 왔고, 그대로 두면 그림 전에 나간 아이가 분모에서 빠져 전환율이 실제보다 좋아 보입니다.

---

## ② 오늘 돈이 얼마나 나갔나

```sql
-- 이미지 생성 장수 × 50원. 이미지가 전체 비용의 85%입니다 — 나머지 15%(소리)는 ②-0-b가 봅니다.
-- (2026-08-30 모델 교체로 58→50원. gemini-3.1-flash-lite-image $0.0336/장 기준,
--  옛 58원과 같은 «실사 방식»(부대 토큰 포함)으로 환산한 값입니다.)
SELECT
  count AS 오늘_그림장수,
  count * 50 AS 오늘_대략비용_원,
  ROUND(count * 50 * 30 / 10000.0) AS 이_속도면_월_만원,
  ROUND(count * 100.0 / 3000, 1) AS 서버한도_소진율_퍼센트
FROM tts_usage
WHERE bucket = 'global:img:' || TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD');
```

**경보 기준**
| 오늘 비용 | 뜻 |
|---|---|
| 3만원 미만 | 정상 (월 100만원 예산 안) |
| 3~6만원 | 주의 — 월 200만원 페이스 |
| 6만원 초과 | 🔴 예산 초과 페이스. 원인 확인 필요 |
| 서버한도 소진율 80% 초과 | 🔴 곧 그림 생성이 실패합니다 |

### ②-0. 위 «50원»이 맞는 값인가 — 폴백률과 무료 원가

위 쿼리의 50원은 **모든 그림이 PRIMARY(lite)로 나왔다**는 가정입니다. 폴백(flash)은 **97원**이라,
폴백이 돌기 시작하면 실단가가 위로 어긋납니다. 그리고 **초상**은 위 버킷과 별개로 세집니다 —
새 설계에서 무료 구간(챗 Q3까지)에 아이가 보는 그림이 초상 1장이므로, **이게 곧 무료 구간 원가**입니다.

그림을 그리는 자리는 셋입니다(`_shared/imageModels.ts` · `_shared/imageCrossProvider.ts`).

| 단 | 무엇 | 장당 | 이 숫자가 오르면 |
|---|---|---|---|
| 1단 PRIMARY | `gemini-3.1-flash-lite-image` | 50원 | 정상 |
| 2단 FALLBACK | `gemini-3.1-flash-image` | 97원 | 1단 모델이 흔들린다 |
| 3단 교차 제공자 | `gpt-image-1-mini` (**다른 지갑**) | 본편 29원 · 초상 19원 | 🔴 **Gemini 지갑 자체가 죽었다** |

3단은 **원가가 아니라 장애 신호로 읽습니다.** 값이 더 싼데도 그렇습니다 — 여기 숫자가 0이 아니면
그날 Gemini 키·잔액·프로젝트에 문제가 있었다는 뜻입니다(실사고 이력: 선불 지갑 고갈 → 전면 429).

> 3단 단가 근거(2026-08-30 실측 `usage`, 환율 1,450원/$): 본편은 참조 3장 최악값
> (text 14 + image-in 4,608 + image-out 1,056 토큰 = $0.0200)이고, 참조 1장이면 18원입니다.
> **일부러 위로 잡았습니다** — 이 절 자체가 «50원»을 낮게 잡았다가 생긴 것이라, 같은 실수를
> 반대 방향으로 되풀이하지 않습니다. 초상은 참조가 없어 $0.0127입니다.
> 요율 = text in $2.00 · image in $2.50 · image out $8.00 / 1M (OpenAI 공시).

```sql
-- 오늘의 실단가 보정 + 무료 구간 원가.
-- 스테이지는 «역할» 이름입니다(모델명 아님) — 모델을 또 바꿔도 이 쿼리는 그대로 삽니다.
-- ⚠️ 반드시 SUM + GROUP BY. funnel_events PK는 (day, hour, stage, source, variant, market)라
--    같은 stage가 시간·유입·시장별로 **여러 행**입니다. 안 합치면 스칼라 서브쿼리가
--    "more than one row returned" 에러를 냅니다(이 문서 상단 관례와 같습니다).
WITH f AS (
  SELECT stage, SUM(count) AS count FROM funnel_events
  WHERE day = (NOW() AT TIME ZONE 'UTC')::date
  GROUP BY stage
)
SELECT
  COALESCE((SELECT count FROM f WHERE stage = 'image_generated'), 0)      AS 본편_총장수,
  COALESCE((SELECT count FROM f WHERE stage = 'img_ok_fallback'), 0)      AS 본편_폴백장수,
  COALESCE((SELECT count FROM f WHERE stage = 'img_ok_xprov'), 0)         AS 본편_교차제공자_장수,
  ROUND(
    COALESCE((SELECT count FROM f WHERE stage = 'img_ok_fallback'), 0) * 100.0
    / NULLIF((SELECT count FROM f WHERE stage = 'image_generated'), 0), 1)  AS 폴백률_퍼센트,
  -- 실단가 = (총 − 폴백 − 교차) × 50 + 폴백 × 97 + 교차 × 29
  (COALESCE((SELECT count FROM f WHERE stage = 'image_generated'), 0)
   - COALESCE((SELECT count FROM f WHERE stage = 'img_ok_fallback'), 0)
   - COALESCE((SELECT count FROM f WHERE stage = 'img_ok_xprov'), 0)) * 50
  + COALESCE((SELECT count FROM f WHERE stage = 'img_ok_fallback'), 0) * 97
  + COALESCE((SELECT count FROM f WHERE stage = 'img_ok_xprov'), 0) * 29
                                                                          AS 본편_실비용_원,
  COALESCE((SELECT count FROM f WHERE stage = 'img_ok_portrait'), 0)      AS 초상_장수,
  COALESCE((SELECT count FROM f WHERE stage = 'img_ok_portrait_xp'), 0)   AS 초상_교차제공자_장수,
  -- 초상도 3단으로 나온 것은 19원 — 그 차이보다 **0이 아니라는 사실**이 먼저 읽혀야 한다.
  (COALESCE((SELECT count FROM f WHERE stage = 'img_ok_portrait'), 0)
   - COALESCE((SELECT count FROM f WHERE stage = 'img_ok_portrait_xp'), 0)) * 50
  + COALESCE((SELECT count FROM f WHERE stage = 'img_ok_portrait_xp'), 0) * 19
                                                                          AS 무료구간_원가_원;
```

**읽는 법**
| 보이는 것 | 뜻 |
|---|---|
| 폴백률 0% | 정상. 위 ② 쿼리의 50원이 그대로 맞습니다 |
| 폴백률 1~10% | 실단가가 50→55원 쪽으로 올라갑니다. ②의 한도(666/1,333장)를 그만큼 내려 잡으세요 |
| 폴백률 10% 초과 | 🔴 PRIMARY 모델이 자주 실패하고 있습니다. 원인 확인 필요 |
| 초상 0인데 본편 > 0 | 🔴 초상 계측이 죽었습니다 — 초상 없이 본편이 나올 수는 없습니다 |
| **교차제공자 장수 > 0** | 🔴 **Gemini 두 모델이 다 실패했습니다.** 모델 문제가 아니라 **지갑·키·프로젝트** 쪽입니다 — 먼저 Gemini 콘솔의 잔액/자동충전과 키 유효성을 봅니다(실사고: 선불 지갑 고갈 → 전면 429). 값이 커도 비용은 오히려 내려가니 **금액이 아니라 이 열의 존재 자체**를 경보로 읽으세요. **이 쿼리를 기억해서 돌릴 필요는 없습니다** — 3장째에 Slack이 오고 `/admin` 에러 피드에도 warning으로 뜹니다(2026-08-30). ⚠️ **예외 하나**: `2026-08-29`(UTC) 5건은 3단 폴백을 검증하며 일부러 낸 것이라 장애가 아닙니다 |

⚠️ **두 카운터의 대소를 불변식으로 쓰지 마세요.** 초상 쪽에는 이탈자·다시 그리기·조연·조력자가
전부 들어가고, 본편 쪽에도 **무료 미리보기 `FREE_PREVIEW_PAGES`장이 포함**됩니다
(`storyConstants.ts` — 결제 전에 굽습니다). 어느 쪽이 큰지는 이탈률에 달려 있어
&ldquo;초상 < 본편이면 계측이 죽었다&rdquo; 같은 판정은 **틀립니다.**
계측이 죽었는지는 **둘 중 하나가 0인데 다른 하나가 있는가**로 보세요 —
초상 없이 본편이 나올 수는 없고, 그 반대도 정상 트래픽에선 오래 지속되지 않습니다.

### ②-0-b. 나머지 15% — **낭독 값은 여기 없었습니다** (2026-09-03 신설)

위 두 쿼리는 `tts_usage`의 **이미지 버킷만** 읽습니다. 그런데 원가의 15%는 **소리**입니다 —
유료 한 권에서 **책 낭독이 106원**(페르소나 1종)이고, 그 값이 여태 계기판에 **0원으로 보였습니다.**
카운터는 이미 쌓이고 있었는데 아무도 읽지 않았습니다(`generate-tts`의 `increment_tts_counters`).

```sql
-- 소리값 — 어제/오늘. 세 갈래가 성격이 완전히 다르니 한 줄씩 뜻이 다릅니다.
-- ⚠️ 이 카운터는 **캐시 미스만** 셉니다. 캐시 히트는 비용도 0이고 여기 안 잡힙니다.
--    즉 "몇 번 들었나"가 아니라 **"몇 번 새로 구웠나"** = 그날의 소리 비용입니다.
WITH d AS (SELECT TO_CHAR(NOW() AT TIME ZONE 'UTC','YYYY-MM-DD') AS today,
                  TO_CHAR((NOW() - INTERVAL '1 day') AT TIME ZONE 'UTC','YYYY-MM-DD') AS yday)
SELECT
  b.bucket,
  b.count AS 합성건수,
  CASE
    WHEN b.bucket LIKE 'global:page:%' THEN b.count * 11   -- 책 낭독: 쪽당 약 111자 × 0.095원
    WHEN b.bucket LIKE 'global:turn:%' THEN b.count * 18   -- 챗 턴(Gemini): ADR-0043 기준 상한
    ELSE b.count * 2                                        -- 질문·부록 낱말: 짧은 문장
  END AS 대략비용_원,
  b.updated_at
FROM tts_usage b, d
WHERE b.bucket IN ('global:page:'||d.today,  'global:turn:'||d.today,  'global:'||d.today,
                   'global:page:'||d.yday,   'global:turn:'||d.yday,   'global:'||d.yday)
ORDER BY b.bucket;
```

**세 갈래를 이렇게 읽습니다**

| 버킷 | 무엇 | 정상값 | 값이 크면 |
|---|---|---|---|
| `global:page:` | **책 낭독**(Typecast) | 결제 수 × 10쪽 이내 | 10쪽을 넘으면 **페르소나를 갈아가며 듣고 있다**(쪽당 약 11원씩 더 붙습니다) |
| `global:turn:` | **챗 턴 낭독**(Gemini) | **세션당 2~3건**(실측 바닥값) | 아래 |
| `global:` (스코프 없음) | 질문·부록 낱말 | 0에 가까워야 합니다 | 같은 뜻 |

**`global:turn:`은 0이 아니라 «세션당 2~3»이 정상입니다.** ADR-0048(밀리 승격)로 이름 종속 턴이 0이 되어
챗 대사는 전부 미리 구워 둔 것(`t2/` 1,439건)을 나눠 쓰지만, `optionId` 없이 부르는 **폴백 문구**는
씨딩 대상이 아니라 매번 새로 굽습니다 — 그게 바닥값입니다.
*(2026-09-03 실측 바닥값: 7일 창 39세션 · 124건 · 세션 중앙 **2~3건**.)*

🔴 **판정은 총합이 아니라 «한 세션이 몇 건인가»로 합니다.** 아래 쿼리에서 **두 자리 세션**이 나오면
그 세션은 **캐시를 거의 못 맞힌 것**이고, 원인은 둘입니다: ① **영어 세션인데 영어 코퍼스가 아직 안 구워짐**
② 목소리 버전을 범프해 놓고 **재씨딩을 안 함**(`ttsHelpers.ts`의 `TURN_VER`) — ②면 전 사용자가 콜드
8~10초를 맞고 비용은 **이미지와 같은 Gemini 지갑**을 긁습니다.
*(2026-09-03 실측: 31·17·16·9건짜리 세션 넷이 있었고 전부 **08-31~09-02**, 즉 영어 챗을 켜고 영어 코퍼스를
굽던 창과 겹칩니다 → ①로 설명됩니다. 그 뒤로 두 자리 세션은 없습니다. **다시 나오면 그때는 ②를 의심하세요.**)*

```sql
-- 누가 얼마나 구웠나 — 지난 7일(보관 한도) 안의 세션·책 단위.
SELECT bucket, count AS 합성건수, updated_at
FROM tts_usage
WHERE bucket LIKE 'story:page:%' OR bucket LIKE 'story:turn:%'
ORDER BY count DESC, updated_at DESC
LIMIT 30;
```

**`story:page:` 행 하나 = 낭독을 실제로 쓴 책 한 권**입니다. 여기서 두 가지가 한 번에 나옵니다 —
**낭독 사용률**(행 수 ÷ 그 기간 결제 수)과 **페르소나 전환**(`count`가 10을 넘는 만큼 다른 목소리로 다시 들은 것).

> ⚠️ **보관은 7일입니다.** `tts_usage`는 마지막 활동 7일 뒤 자동 회수됩니다
> (`20260815120000_tts_usage_retention.sql` — 영구 429를 막는 장치). 그래서 이 표는 **최근 7일 창**이고
> 장기 추세는 여기서 못 봅니다. 길게 보려면 값을 주기적으로 어딘가에 옮겨 적어야 합니다.

**2026-09-03 첫 실측** (이 절을 만들며 실제로 돌린 값)

| | 값 |
|---|---|
| 지난 7일 `global:page:` | 08-31에 3건, 09-03에 2건(감사 측정분) — **그게 전부** |
| `story:page:` 행 | **2개**(실사용 1권 + 감사 1건) |
| 지난 7일 `story:turn:` | 39세션 · 124건 |
| **어제(09-02) AI 비용 전체** | **512원** = 본편 이미지 5장 250 + 초상 2장 100 + 챗 턴 9건 162 |

**낭독은 아직 거의 안 쓰이고 있습니다** — 런칭 전이라 정상이고, 동시에 «낭독 최적화가 지금 순위가 아니다»의 근거입니다.
그리고 어제 비용의 **32%가 챗 턴 낭독**이었습니다 — 이 절이 생기기 전까지 **계기판에 0원으로 보이던 값**입니다.

### ②-0-c. 이 표의 숫자가 서로 안 맞을 때 — 버킷마다 «세는 대상»이 다릅니다

같은 날인데 값이 어긋나 보이는 일이 실제로 있었습니다. 어긋남 자체가 정보이므로 규칙을 적어 둡니다.

| 이름 | 무엇을 세나 | 주의 |
|---|---|---|
| `global:img:` · `global:img-char:` | 그림 **시도** | 실패도 셉니다 |
| `image_generated` · `img_ok_portrait` (funnel) | 그림 **성공** | 위와 대조하면 실패율이 나옵니다 |
| `att:img:` / `subj:img:` / `okday:img:` | 책별 시도 / 책별 **성공** / 일일 성공 | **`generate-images`가 성공-축 가드로 바뀐 뒤에만** 찹니다 |
| `global:llm-chat:` · `global:llm-book:` | **요청 수 — LLM 호출 수가 아닙니다** | 🔴 아래 |

🔴 **`llm-chat`·`llm-book`을 비용으로 읽지 마세요.** 이 가드는 검증 직후·LLM 호출 **전**에 도는데
(`story-questions/index.ts:105`), companion 경로는 그 뒤에서 **LLM을 한 번도 안 부르고 조기 반환**합니다
(`:203`). 즉 이 숫자는 «챗을 몇 번 했나»이지 «돈을 얼마나 썼나»가 아닙니다.
2026-09-02 실측: `llm-chat` 35 · `llm-book` 11 — **실제 텍스트 LLM 비용은 0원**입니다.

🔴 **버킷의 뜻이 배포 시점에 바뀔 수 있습니다.** 2026-09-02에 `global:img:`는 5인데 `att:`/`subj:`/`okday:`가
그날 하나도 안 움직인 구간이 있었습니다. 결함이 아니라 **배포 경계**입니다 — `generate-images`가
그날 **05:09 UTC에 v199로 배포**됐고 그 5건은 **05:03**, 즉 배포 6분 **전**에 일어났습니다(옛 가드는
`att:`를 안 씁니다). 어긋나 보이면 **먼저 `supabase functions list`의 `updated_at`과 시각을 대조**하세요.

### ②-1. 자동 경보 — 매일 이것만 봐도 됩니다

한도의 **70% · 90% · 100%**에 닿는 순간이 자동으로 기록됩니다. 아래에 행이 뜨면 그날 그 선을 넘은 겁니다.

```sql
SELECT day, stage AS 경보, SUM(count) AS 횟수,
  CASE stage
    WHEN 'budget_img_70'  THEN '⚠️ 그림 예산 70% — 지켜볼 것'
    WHEN 'budget_img_90'  THEN '🔴 90% — 오늘 안에 막힐 수 있음'
    WHEN 'budget_img_100' THEN '🚨 100% — 지금 그림 생성이 실패 중'
    ELSE stage
  END AS 뜻
FROM funnel_events
WHERE stage LIKE 'budget_%' AND day >= CURRENT_DATE - 7
GROUP BY day, stage
ORDER BY day DESC, stage;
```

**행이 하나도 없으면 정상입니다.** 70% 행이 뜨기 시작하면 아래 "한도 조정"을 검토하세요.

### ②-2. 예산이 걱정될 때 — **입구를 조절하지, 출구를 막지 않는다**

> 🔴 **한도(`IMG_RL_GLOBAL_DAILY_MAX`)를 예산에 맞춰 내리지 마세요.** 2026-07-31에 그렇게 권고했다가 철회했습니다. 아래가 이유입니다.

**한도에 닿으면 무슨 일이 일어나나** (코드 실측):

```
generate-images → 429 RATE_LIMITED
→ errorInWorld.ts:44 가 "혼잡" 문구로 감쌈
→ 대기열 없음 · 자동 재시도 없음 · 순번 안내 없음
→ 아이 화면: "그림을 못 만들었어요"
```

즉 **한도 도달 = 새 사용자가 깨진 제품을 봄**입니다. 그리고 다시 오지 않습니다.

| | 결과 |
|---|---|
| 예산 초과 | 돈이 더 나감. 사용자 경험은 **정상**. **회수 가능** |
| 한도 도달 | 돈은 멈춤. 사용자는 **깨진 첫인상**. **회수 불가** |

런칭 초기엔 후자가 훨씬 비쌉니다. 그리고 이건 scalability 감사가 이미 P0로 지적한 구멍입니다(`SCL-P0-002` — 큐·대기열·429 처리 전부 0건).

> **규칙: 대기열이 생기기 전엔 한도를 내리지 않는다.**

**그럼 예산은 어떻게 지키나 — 광고비로 조절합니다.**

트래픽 유입은 우리가 통제합니다(광고비를 우리가 내니까). 서버 한도로 막는 건 **이미 온 사람을 쫓아내는 것**이고, 광고를 끄는 건 **애초에 안 오게 하는 것**입니다.

| 경보 | 할 일 |
|---|---|
| `budget_img_70` | 광고비 줄이기 검토. 이미 온 사람은 그대로 씀 |
| `budget_img_90` | 광고 끄기 |
| `budget_img_100` | ⚠️ **버그 의심** — 정상 트래픽으론 여기 오기 어렵습니다(DAU 1,340 완주 필요). 재시도 루프 등을 확인하세요 |

**현재 한도 3000은 그대로 둡니다.** 이건 예산 통제 장치가 아니라 **버그 폭주 방어용 백스톱**입니다 — 사고가 나도 하루 17만원에서 끊깁니다. 정상 사용자는 여기 안 닿습니다.

<details>
<summary>그래도 하드 캡이 필요해지면 (대기열 도입 후)</summary>

Supabase → Edge Functions → Secrets에 `IMG_RL_GLOBAL_DAILY_MAX`를 넣으면 그날부터 적용됩니다(재배포 불필요). 값 = `월예산 ÷ 30일 ÷ 50원` — 100만원이면 `666`, 200만원이면 `1333`.

⚠️ **대기열(`SCL-P0-002`)이 생긴 뒤에만** 하세요. 그전엔 429가 곧 이탈입니다.
</details>

---

## ③ 책 품질이 흔들리나 — 가장 중요한 한 줄

```sql
-- 좋은 방법 vs 덜 좋은 방법 비율. 편집장이 "책마다 수준이 다르다"고 느낀 것의 정체.
SELECT
  SUM(CASE WHEN stage = 'book_authored' THEN count ELSE 0 END) AS 좋은방법,
  SUM(CASE WHEN stage LIKE 'book_llm_fallback%' THEN count ELSE 0 END) AS 덜좋은방법,
  ROUND(
    SUM(CASE WHEN stage LIKE 'book_llm_fallback%' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage LIKE 'book_%' AND stage <> 'book_completed' THEN count ELSE 0 END), 0)
  , 1) AS 덜좋은비율_퍼센트
FROM funnel_events
WHERE day >= CURRENT_DATE - 7;
```

**판정**
- **5% 미만** → 무시해도 됩니다
- **5~20%** → 원인을 봐야 합니다
- **20% 초과** → 🔴 "책마다 수준이 다르다"의 정체가 이것입니다. 최우선 수정

---

## ④ 전환율 — 살아남는지 죽는지

```sql
-- 최근 7일. ⚠️ 이 숫자의 한계를 아래 주의사항에서 꼭 읽으세요.
SELECT
  SUM(CASE WHEN stage = 'preview_reached'   THEN count ELSE 0 END) AS 책화면_열린수,
  SUM(CASE WHEN stage = 'payment_confirmed' THEN count ELSE 0 END) AS 결제한사람,
  ROUND(
    SUM(CASE WHEN stage = 'payment_confirmed' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'preview_reached' THEN count ELSE 0 END), 0)
  , 2) AS 전환율_퍼센트
FROM funnel_events
WHERE day >= CURRENT_DATE - 7;
```

**생사선 = 4.66%**

| 전환율 | 뜻 |
|---|---|
| 4.66% 미만 | 🔴 **팔수록 손해.** 사람이 늘수록 손실이 커집니다 |
| 4.66% | 본전 |
| 7% 이상 | ✅ 돈을 법니다 |
| 10% 이상 | ✅✅ 가격을 올릴 여지도 있습니다 |

### ④-0. 🔴 **한 권 무료 — 여섯 칸** (2026-10-15 신설 · ADR-0068)

> 🪦 **[2026-10-26] 무료 한 권 은퇴(ADR-0072)** — 이 칸들은 이제 새로 쌓이지 않는다(`free_book_offered`·`free_book_blocked`·`second_book_paywall`·`free_book_claimed` = 0이 정상). 0을 «계측 고장»으로 읽지 말 것. 판정 대상이 사라졌다.

> **위 ④ 전환율이 이 축을 답하지 못합니다.** `payment_confirmed` 에는 첫 결제·묶음·두 번째 책이
> 전부 섞여 있어, 「**공짜로 한 권 끝까지 겪은 부모가 다시 사는가**」를 가려내지 못합니다.
> 그게 ADR-0068 의 질문이고, 낯선 부모가 결제 화면 너머를 본 적이 **0명**이라 지금까지 분모가
> 아예 없었습니다.

```sql
-- 최근 7일. 여섯 칸을 한 번에.
SELECT
  SUM(CASE WHEN stage IN ('quick_lock_shown','paywall_shown') THEN count ELSE 0 END) AS 결제창_봄,
  SUM(CASE WHEN stage = 'free_book_offered'   THEN count ELSE 0 END) AS 무료칸_뜸,
  SUM(CASE WHEN stage = 'free_book_claimed'   THEN count ELSE 0 END) AS 무료로_받음,
  SUM(CASE WHEN stage = 'free_book_blocked'   THEN count ELSE 0 END) AS 약속_깨짐,
  SUM(CASE WHEN stage = 'second_book_paywall' THEN count ELSE 0 END) AS 두번째책_값만남,
  SUM(CASE WHEN stage = 'second_book_paid'    THEN count ELSE 0 END) AS 두번째책_삼
FROM funnel_events
WHERE day >= CURRENT_DATE - 7;
```

**판정의 숫자 = `두번째책_삼 / 두번째책_값만남`**

| 재구매율 | 뜻 |
|---|---|
| 표본 10 미만 | ⏳ **아직 모릅니다.** 숫자를 읽지 마세요 |
| 10% 미만 | 🔴 한 권을 공짜로 겪어도 다시 안 삽니다 — **책이 아니라 제품을 의심**할 때 |
| 10~30% | 가치는 전달됐습니다. 두 번째 책으로 가는 **길**을 의심하세요(T5) |
| 30% 이상 | ✅ 무료 한 권이 제 값을 했습니다 |

**같이 봐야 하는 둘**

- `무료로_받음 / 무료칸_뜸` — 떠 있는데 **안 누르면** 문구나 자리가 문제입니다(책 화면 안이라
  부모가 못 봤을 수도 있습니다).
- 🔴 `약속_깨짐` — 비로그인에게는 자격을 알 수 없어 「끝까지 무료로 보기」를 **낙관적으로**
  약속합니다(A1). 이 수가 크면 **그 문구를 되돌려야 합니다**. 이 사람들은 이탈이 아니라
  결제 갈래로 갑니다 — 「이탈」로 읽지 마세요.

🔴 **세는 단위가 둘입니다 — 비율을 읽을 때 주의하세요.**

| 칸 | 단위 | 뜻 |
|---|---|---|
| 무료칸_뜸 · 약속_깨짐 · 두번째책_값만남 | **탭 세션** 1회 | 같은 부모가 다른 탭·다음 날 오면 **또 셉니다** |
| 무료로_받음 | **계정** 1회(서버) | 한 사람은 평생 한 번(스키마 기본키가 강제) |
| 두번째책_삼 | **결제 1건** 1회(서버) | 🔴 **계정당 1회가 아닙니다** — 무료를 쓴 부모가 묶음을 사고 또 단품을 사면 **2회** 세어집니다(검수 지적으로 정정) |

🔴 **분자와 분모의 단위가 다릅니다** — `두번째책_삼`(결제 건) ÷ `두번째책_값만남`(탭 세션).
둘 다 「무료를 쓴 부모」지만 **세는 단위가 달라** 비율을 정밀한 재구매율로 읽으면 안 됩니다.
**방향**(0인가 / 몇 건이라도 있는가)을 보세요 — 10명 규모에서는 그게 판정입니다.

⇒ `무료로_받음 / 무료칸_뜸` 은 **낮게** 읽힙니다(분모가 세션이라 부풉니다). 방향만 보세요.
⇒ `약속_깨짐` 은 **하한**입니다 — 한 세션에서 두 번 막혀도 1회입니다.
⇒ `약속_깨짐` 은 `두번째책_값만남` 에 **포함**됩니다(402 뒤 자격을 다시 세면 그 부모는 값을
   만난 사람이 됩니다). 두 칸을 더하지 마세요.
⇒ 🔴 `두번째책_값만남` 은 **이용권을 가진** 부모도 셉니다(2026-10-15 검수 [경고]). 그 사람의
   시트에는 값이 아니라 이용권 칸이 뜨므로 엄밀히는 「값을 만나지 않았다」입니다.
   **일부러 뺴지 않았습니다** — 무료를 쓴 뒤에야 묶음을 살 수 있으므로(`has_paid_book` 이 그 반대
   순서를 막는다) 그 부모는 **분자에 이미 들어 있는 두 번째 책 구매자**입니다. 분모에서만 빼면
   비율이 100%를 넘깁니다. 즉 지금 편향은 **비율을 낮추는 쪽**이고, 그쪽이 안전합니다.

⚠️ **두 칸은 서버가 찍습니다** — `free_book_claimed`(`claim-free-book`) 와
**`second_book_paid`(`confirm-payment`)**. 발급이 한 트랜잭션이라
클라가 보고하면 「열렸다고 말했는데 안 열린」 수를 세게 됩니다. 나머지 셋은 클라가
보고하고 **`track-funnel` 화이트리스트에 있어야 합니다** — 빠지면 **조용히 400** 이고 0건이
쌓입니다(`src/lib/freeBookMeasureWiring.test.ts` 가 그 정합을 잠급니다).

🔴 **판정 숫자를 서버가 세는 이유**: 처음엔 결제 시트에서 셌는데 그 자리는 **mock 결제에서만
닿습니다** — 실결제는 토스로 리다이렉트되고 승인은 `confirm-payment` 가 합니다. 즉 그 계측은
**실결제에서 한 번도 안 쏘이는 죽은 숫자**였습니다(검수 발견). 그리고 서버는
`free_book_grants` 행으로 「**무료를 실제로 받은** 부모」를 정확히 가릅니다 — 클라의
「자격 없음」은 처음부터 돈 내고 산 부모까지 포함해 **너무 넓습니다**.

🔴 **관리자 「손님 여정」은 RPC(`admin_funnel_stages`)를 거칩니다** — 그 함수의 허용 목록에
여섯 칸이 없으면 **전부 걸러져 0** 이고, 0은 「아무도 안 했다」로 읽힙니다(사실은 「안 보여
준다」입니다). 위 SQL 은 RPC 를 안 거치므로 영향받지 않습니다.

### 설문 — 「**사고 싶나**」 (2026-10-15 · T4)

위 `두번째책_삼` 은 「**샀나**」를 셉니다. 10명 규모에서 실제 재구매는 0~1건이라 그 숫자만으로는
판정할 수 없어, 설문이 **의향**을 함께 묻습니다(「다음 책도 만들까요?」 1~5점).

```sql
-- 최근 7일. 점수별 응답 수 + 평균.
SELECT stage, SUM(count) AS 응답수
FROM funnel_events
WHERE day >= CURRENT_DATE - 7 AND stage LIKE 'survey_again_%'
GROUP BY stage ORDER BY stage;
```

**둘이 갈리면 그 간극이 T5 의 과제입니다** — 「사고 싶다」가 높은데 `두번째책_삼` 이 0이면
제품이 아니라 **길**이 문제입니다(책 끝에서 다음 책까지 가는 경로).

⚠️ `survey_again_*` 은 **설문을 제출한 사람**만입니다 — 완주자 전체가 아닙니다.

⚠️ 이 단계 이름을 바꾸면 **`track-funnel` 을 재배포**해야 합니다. 빠뜨리면 새 이름이 조용히
0이 됩니다 — 이 리포가 「가장 놓치기 쉬운 항목」으로 기록한 자리입니다.

### ④-1. A/B 실험은 어느 숫자로 판정하나 (2026-09-17 신설)

`/admin`의 «실험» 절이 판정합니다 — 분모·분자는 **실험이 스스로 선언**합니다(`src/lib/experiments.ts`의 `metric`).
페이월 문구 실험은 위 ④와 같은 «미리보기 → 결제»이고, **랜딩 가격 실험(`landing_price`)은
«홈페이지 봄 → 시작 눌렀다»**입니다 — 랜딩 문구가 움직이는 첫 지표가 시작률이고, 미리보기까지 온
사람은 이미 그 문구를 지나온 뒤라 차이가 희석되기 때문입니다. 결제는 표에 언제나 같이 뜹니다
(시작률을 올리고 결제를 깎는 경우를 놓치지 않기 위해).

```sql
-- 군별 시작률·결제율. 구간은 레지스트리의 startsOn부터 — 그 전 'control'은 다른 실험의 것일 수 있습니다.
SELECT variant,
  SUM(count) FILTER (WHERE stage = 'landing_view')        AS 방문,
  SUM(count) FILTER (WHERE stage = 'story_start_clicked') AS 시작,
  SUM(count) FILTER (WHERE stage = 'payment_confirmed')   AS 결제
FROM funnel_events
WHERE day >= DATE '2026-09-18' AND variant <> 'none'   -- startsOn을 런칭일로 바꾸면 여기도
GROUP BY variant ORDER BY variant;
```

**읽는 법**: 군당 «시작» 30건 전에는 어떤 차이도 우연입니다 — 관리자 화면이 «아직 판단할 수 없습니다»로
막습니다. 실험이 켜지기 전(`active: false`)에는 `variant`가 전부 `none`이라 이 표가 비는 것이 **정상**입니다.

---

## ⑤ 어느 광고가 돈을 버나 — 광고 켜기 전 필수

**먼저 광고 링크를 이렇게 만드세요:**
- 인스타 → `littletale.co.kr/?src=insta`
- 카카오 → `littletale.co.kr/?src=kakao`
- 블로그 → `littletale.co.kr/?src=blog`

이름은 **영문 소문자·숫자 12자 이내**면 아무거나 됩니다. 정하신 뒤엔 바꾸지 마세요(바꾸면 이전 데이터와 안 이어집니다).

```sql
-- 광고별 성과. src를 안 붙인 직접 유입은 'direct'로 묶인다.
-- [2026-08-04] 출처가 단계 이름의 접미사가 아니라 **`source` 컬럼**이 됐다.
SELECT
  source AS 유입경로,
  SUM(CASE WHEN stage = 'landing_view'     THEN count ELSE 0 END) AS 방문,
  SUM(CASE WHEN stage = 'preview_reached'  THEN count ELSE 0 END) AS 책화면_열림,
  SUM(CASE WHEN stage = 'payment_confirmed' THEN count ELSE 0 END) AS 결제,
  ROUND(
    SUM(CASE WHEN stage = 'payment_confirmed' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'landing_view' THEN count ELSE 0 END), 0)
  , 2) AS 방문대비_결제율_퍼센트
FROM funnel_events
WHERE day >= CURRENT_DATE - 14
GROUP BY 1
ORDER BY 결제 DESC;
```

**읽는 법**: `방문대비_결제율`이 높은 광고에 예산을 몰면 됩니다. 방문은 많은데 결제가 0이면 **트래픽은 사는데 고객은 못 사는 광고**입니다 — 끄세요.

> 💡 광고비를 나눠서 넣어야 비교가 됩니다. 한 곳에만 쓰면 비교 대상이 없습니다.

### ⑤-1. 양육 습관 테스트(리드 마그넷) — 광고 → 테스트 → 리포트 → 체험 (2026-10-18 신설)

광고 링크는 `littletale.co.kr/parenting-test?src=<꼬리표>` 로 만듭니다. 테스트 화면이 꼬리표를 세션에 담아
랜딩까지 가져가므로, 아래 다섯 칸과 랜딩 퍼널(①)이 **같은 `source`** 로 이어집니다.
이 테스트의 성패는 참여자 수가 아니라 **리포트를 본 사람이 체험까지 넘어오는지**입니다(편집장 2026-10-18).

```sql
-- 리드 마그넷 퍼널 — 다섯 지표가 각각 자기 칸. 통과선은 docs/DEMAND-TESTS.md M1 이 쥔다.
SELECT
  source AS 유입경로,
  SUM(CASE WHEN stage = 'ptest_view'        THEN count ELSE 0 END) AS 테스트_봄,
  SUM(CASE WHEN stage = 'ptest_started'     THEN count ELSE 0 END) AS 첫문항_답함,
  SUM(CASE WHEN stage = 'ptest_done'        THEN count ELSE 0 END) AS 리포트_봄,
  SUM(CASE WHEN stage = 'ptest_cta_clicked' THEN count ELSE 0 END) AS 체험버튼_누름,
  SUM(CASE WHEN stage = 'landing_view'      THEN count ELSE 0 END) AS 랜딩_도착,
  SUM(CASE WHEN stage = 'story_start_clicked' THEN count ELSE 0 END) AS 만들기_시작,
  ROUND(SUM(CASE WHEN stage = 'ptest_done' THEN count ELSE 0 END) * 100.0
      / NULLIF(SUM(CASE WHEN stage = 'ptest_started' THEN count ELSE 0 END), 0), 1) AS 완주율_퍼센트,
  ROUND(SUM(CASE WHEN stage = 'ptest_cta_clicked' THEN count ELSE 0 END) * 100.0
      / NULLIF(SUM(CASE WHEN stage = 'ptest_done' THEN count ELSE 0 END), 0), 1) AS 리포트_전환율_퍼센트
FROM funnel_events
WHERE day >= CURRENT_DATE - 14
GROUP BY 1
ORDER BY 테스트_봄 DESC;

-- 유형 분포 — 한 유형에 몰리면 테스트가 변별을 못 하는 것이라 문항을 고친다(결과 문안이 아니라).
SELECT stage AS 유형, SUM(count) AS 명수
FROM funnel_events
WHERE day >= CURRENT_DATE - 14 AND stage LIKE 'ptest_type_%'
GROUP BY 1 ORDER BY 2 DESC;

-- 총점 분포(전 기간) — 리포트의 「지금까지 참여한 엄마 N명 중 상위 X%」가 읽는 바로 그 숫자(`parenting-test-stats`).
-- v2(2026-10-19)부터 총점 = 열두 장면 중 오른쪽 극을 고른 수(0~12). 🔴 v1(16~80)·v1.1 행이 남아 있으면 섞이지 않는다 — 범위가 겹치지 않아 v1 행은 `parenting-test-stats`가 버린다.
-- 30명 미만이면 화면은 백분위를 미룬다. 한 점수에 몰리면 장면 변별력이 없는 것.
SELECT SUBSTRING(stage FROM 13)::int AS 총점, SUM(count) AS 명수
FROM funnel_events
WHERE stage LIKE 'ptest_score_%' AND SUBSTRING(stage FROM 13)::int BETWEEN 0 AND 12  -- v1.1 실측 행(16~80)이 남아 있어도 섞이지 않게
GROUP BY 1 ORDER BY 1;

-- [설계 §5 품질 게이트] ① 수용도 — 「맞아요」가 70% 미만이면 문안·컷을 고친다.
SELECT
  SUM(CASE WHEN stage = 'ptest_fit_yes' THEN count ELSE 0 END) AS 맞아요,
  SUM(CASE WHEN stage = 'ptest_fit_no'  THEN count ELSE 0 END) AS 아니에요,
  ROUND(SUM(CASE WHEN stage = 'ptest_fit_yes' THEN count ELSE 0 END) * 100.0
      / NULLIF(SUM(CASE WHEN stage IN ('ptest_fit_yes','ptest_fit_no') THEN count ELSE 0 END), 0), 1) AS 맞아요_퍼센트
FROM funnel_events WHERE day >= CURRENT_DATE - 14;

-- ② 장면 변별 — 한 보기가 70%를 넘는 장면은 죽은 장면(교체). 행 = 장면 × 보기(v2: 1 = 왼쪽 극 · 5 = 오른쪽 극, 둘뿐).
SELECT SPLIT_PART(stage, '_', 3) AS 장면, SPLIT_PART(stage, '_', 4)::int AS 보기, SUM(count) AS 명수
FROM funnel_events
WHERE stage LIKE 'ptest_item_%'
GROUP BY 1, 2 ORDER BY 1, 2;

-- ③ 축 분포 — 값 = 다섯 장면 중 오른쪽 극(아이가 먼저 · 충분)을 고른 수(0~5). 컷 = 3 이상이 오른쪽, 경계 = 2·3(3:2로 갈림).
--    N ≥ 200 이면 컷을 실측 중앙값으로 옮긴다. 한쪽 극에 몰리면(0·5 가 절반 넘음) 장면이 정답을 보여 주는 것.
SELECT SPLIT_PART(stage, '_', 2) AS 축, SPLIT_PART(stage, '_', 3)::int AS 오른쪽_수, SUM(count) AS 명수
FROM funnel_events
WHERE stage LIKE 'ptest_lead_%' OR stage LIKE 'ptest_talk_%'
GROUP BY 1, 2 ORDER BY 1, 2;
```

🔴 **이 테스트에는 전용 꼬리표를 씁니다**(예 `?src=t12p`). 같은 꼬리표를 랜딩 직행 광고에도 쓰면 위 `랜딩_도착`·`만들기_시작` 열에
직행분이 섞여 「테스트 경유가 더 낫나」(M1 통과선 4번)를 영영 못 가릅니다.

**읽는 법**: `완주율`이 낮으면 문항이 지루한 것이고, `리포트_전환율`이 낮으면 맞춤 조언이 리틀테일의 필요를
납득시키지 못한 것입니다 — 고칠 곳이 다릅니다. ⚠️ 테스트에서 **연락처를 받지 않습니다**(처리방침·재동의 비용). 답도 저장하지 않습니다 — 단계 이름만 셉니다.

---

### ⑤-2. 우리 아이 기질 리포트 — 광고 → 열두 장면 → 리포트(무료) → 동화 만들기 (2026-10-21 · ADR-0071)

> **[2026-10-21 ADR-0071] 결제벽을 걷었다** — 리포트는 이제 무료 리드 마그넷이고 판정 숫자는 «동화 만들기 누름 ÷ 열두 장면 끝»이다
> (통과선은 `docs/DEMAND-TESTS.md` P1′). 아래 첫 쿼리가 그 숫자다. 그 밑(결제 다섯 칸)은 P1 스모크 기간(10-20~21)의 기록을 읽는 쿼리로 남긴다.

```sql
-- 무료 리드 마그넷 → 책. 큰 %는 «열두 장면 끝 대비».
SELECT
  source AS 유입경로,
  SUM(CASE WHEN stage = 'creport_view'        THEN count ELSE 0 END) AS 봄,
  SUM(CASE WHEN stage = 'creport_done'        THEN count ELSE 0 END) AS 열두장면_끝,
  SUM(CASE WHEN stage = 'creport_gate_shown'    THEN count ELSE 0 END) AS 잠금_보임,
  SUM(CASE WHEN stage = 'creport_login_clicked' THEN count ELSE 0 END) AS 카카오_누름,
  SUM(CASE WHEN stage = 'creport_unlocked'      THEN count ELSE 0 END) AS 로그인_뒤_열림,
  SUM(CASE WHEN stage = 'creport_cta_clicked' THEN count ELSE 0 END) AS 동화_만들기_누름,
  SUM(CASE WHEN stage = 'creport_cta_quick'   THEN count ELSE 0 END) AS 일분_맛보기_누름,
  ROUND(SUM(CASE WHEN stage = 'creport_cta_clicked' THEN count ELSE 0 END) * 100.0
      / NULLIF(SUM(CASE WHEN stage = 'creport_done' THEN count ELSE 0 END), 0), 1) AS 책으로_간_비율_판정
FROM funnel_events
WHERE day >= DATE '2026-10-21'
GROUP BY 1
ORDER BY 봄 DESC;
```

**리드 마그넷 → 1분 책 (패널 D4-A · 일주일 보고 허락 장치를 정한다).** 테스트 결과의 «1분 만에 동화 만들기»는 랜딩을 건너
퀘스트 시트로 간다(`questHandoff`). 카운터는 세션을 잇지 않으므로 **테스트 전용 꼬리표**(`?src=`)로 묶어 읽는다 —
같은 꼬리표를 랜딩 직행 광고에 쓰면 섞인다.

```sql
-- 테스트 꼬리표별: 결과 → 책 버튼 → 1분 책 완성 → 결제. 판정 = 1분책_완성 ÷ 결과_끝.
SELECT
  source AS 유입경로,
  SUM(CASE WHEN stage IN ('creport_done','ptest_done')               THEN count ELSE 0 END) AS 결과_끝,
  SUM(CASE WHEN stage IN ('creport_cta_clicked','creport_cta_quick','ptest_cta_clicked') THEN count ELSE 0 END) AS 책_버튼,
  SUM(CASE WHEN stage = 'quick_book_ready'  THEN count ELSE 0 END) AS 일분책_완성,
  SUM(CASE WHEN stage = 'payment_confirmed' THEN count ELSE 0 END) AS 결제,
  ROUND(SUM(CASE WHEN stage = 'quick_book_ready' THEN count ELSE 0 END) * 100.0
      / NULLIF(SUM(CASE WHEN stage IN ('creport_done','ptest_done') THEN count ELSE 0 END), 0), 1) AS 결과대비_책완성_퍼센트
FROM funnel_events
WHERE day >= DATE '2026-10-21'
  AND source IN (SELECT DISTINCT source FROM funnel_events WHERE stage IN ('creport_view','ptest_view') AND day >= DATE '2026-10-21')
GROUP BY 1
ORDER BY 결과_끝 DESC;
```

#### (기록) P1 스모크 — 광고 → 열두 장면 → 결제벽 → 결제 (2026-10-20 · ADR-0070)

광고 링크는 `littletale.co.kr/child-report?src=<꼬리표>` 로 만듭니다. **판정 숫자는 하나** — 유니크 300명 이상에서
결제 ÷ 봄 **≥3% 그린 · <2% kill**(통과선은 `docs/DEMAND-TESTS.md` P1 이 쥔다 — 결과를 보고 고치지 않는다).
`creport_paid` 는 승인 착지(`/payment/success`)가 세션 1회 쏘고, 결제 원장은 `product_key = 'report'` 로 따로 센다.

```sql
-- 스모크 퍼널 — 다섯 칸. 큰 %는 늘 «봄 대비».
SELECT
  source AS 유입경로,
  SUM(CASE WHEN stage = 'creport_view'    THEN count ELSE 0 END) AS 봄,
  SUM(CASE WHEN stage = 'creport_started' THEN count ELSE 0 END) AS 첫장면_답함,
  SUM(CASE WHEN stage = 'creport_done'    THEN count ELSE 0 END) AS 열두장면_끝,
  SUM(CASE WHEN stage = 'creport_paywall' THEN count ELSE 0 END) AS 결제시트_열림,
  SUM(CASE WHEN stage = 'creport_paid'    THEN count ELSE 0 END) AS 결제,
  ROUND(SUM(CASE WHEN stage = 'creport_started' THEN count ELSE 0 END) * 100.0
      / NULLIF(SUM(CASE WHEN stage = 'creport_view' THEN count ELSE 0 END), 0), 1) AS 시작률_퍼센트,
  ROUND(SUM(CASE WHEN stage = 'creport_paid' THEN count ELSE 0 END) * 100.0
      / NULLIF(SUM(CASE WHEN stage = 'creport_view' THEN count ELSE 0 END), 0), 1) AS 결제율_퍼센트_판정
FROM funnel_events
WHERE day >= CURRENT_DATE - 14
GROUP BY 1
ORDER BY 봄 DESC;

-- 결제 원장 쪽 같은 숫자 — 퍼널 카운터와 어긋나면 착지가 못 쏜 것(세션 소실).
SELECT funnel_source, COUNT(*) AS 리포트_결제
FROM payment_orders
WHERE product_key = 'report' AND status = 'confirmed' AND created_at >= CURRENT_DATE - 14
GROUP BY 1 ORDER BY 2 DESC;

-- 유형 분포 — 한 유형에 몰리면 장면이 변별을 못 하는 것. 화면의 「참여한 아이 N명 중 같은 유형 X%」가 읽는 바로 그 숫자(`parenting-test-stats` kind=creport).
SELECT stage AS 유형, SUM(count) AS 명수
FROM funnel_events
WHERE stage LIKE 'creport_type_%'
GROUP BY 1 ORDER BY 2 DESC;

-- 수용도 — 「맞아요」 70% 미만이면 문안·컷을 고친다(손 납품 품질의 자[尺]이기도 하다).
SELECT
  SUM(CASE WHEN stage = 'creport_fit_yes' THEN count ELSE 0 END) AS 맞아요,
  SUM(CASE WHEN stage = 'creport_fit_no'  THEN count ELSE 0 END) AS 아니에요
FROM funnel_events WHERE day >= CURRENT_DATE - 14;
```

### ⑤-3. 두 테스트 → 랜딩 도착 → 책 완성 — 관리자 «두 테스트» 탭 (2026-10-22 · 계기판 회신 B)

관리자 화면 `/admin` → 성과 → **두 테스트** 탭이 이 쿼리를 그린다(RPC `admin_tests_funnel`, 계산 `src/lib/testsFunnel.ts`).

- **새 단계**: `creport_landed` · `ptest_landed` — 결과의 동화 버튼을 눌러 랜딩(퀘스트 시트)에 **실제로 도착**했다(`QuestHome` 이 `questHandoff` 를 꺼낼 때 세션 1회). 누름(`*_cta_*`)과 도착 사이의 손실을 본다.
- **새 시스템 출처**: `creport` · `ptest` — 꼬리표 없이 테스트로 들어온 방문에 테스트 화면이 붙인다(광고 꼬리표가 있으면 그게 먼저). 출처는 세션 끝까지 따라가 책 완성(`quick_book_ready`)·결제(주문 원장 `funnel_source`)까지 같은 줄로 이어진다.
- ⚠️ 책 완성은 `book_completed` 가 아니라 `quick_book_ready`/`together_book_ready` 로 센다 — 서버 단계는 출처를 싣지 않는다(늘 `direct`).
- ⚠️ 2026-10-22 배포 전 숫자에는 `*_landed` 와 시스템 출처가 없다 — 그 전 꼬리표 없는 테스트 손님은 `direct` 에 섞여 있다.
- ⚠️ 그래서 배포 뒤 «손님 흐름» 출처표의 **직접(direct) 줄이 줄어드는 건 정상**이다 — 꼬리표 없이 테스트로 온 손님이 «두 테스트» 갈래(`creport`·`ptest`)로 옮겨 간다. 한 세션에서 랜딩을 먼저 보고 테스트로 가면 랜딩 방문은 direct, 그 뒤는 그대로 direct(첫 출처가 이긴다).
- **공유**: `creport_shared` · `ptest_shared` — 결과 끝 «다른 엄마에게도 알려 주기»(카카오톡·인스타 카드·링크)를 누름(세션 1회). 받은 엄마는 `?src=share` 로 와서 출처 «공유 링크»에 잡힌다 — `SELECT stage, SUM(count) FROM funnel_events WHERE stage IN ('creport_shared','ptest_shared') GROUP BY 1;` 와 `source='share'` 의 `creport_view`·`ptest_view` 를 나란히 본다.
- ⚠️ [2026-10-26] 리포트에서 1분/15분을 눌러 온 손님은 «어떻게 만들까요?» 단계를 건너뛴다 — 그래서 `quest_pick_*` 2×2 에서 늘 `qq`/`tt` 칸에만 들어가고 `quest_mode_switched` 는 0이다. 이 손님들이 늘면 «바꿔 고른 비율»이 줄어드는 건 정상(전환율이 오른 게 아니다).

```sql
-- 출처별 두 테스트 깔때기 + 이어진 책·결제 (탭과 같은 원본)
SELECT source, stage, SUM(count) AS n
FROM funnel_events
WHERE day >= '2026-10-22'
  AND stage IN ('creport_view','creport_started','creport_done','creport_cta_quick','creport_cta_clicked','creport_landed',
                'ptest_view','ptest_started','ptest_done','ptest_cta_clicked','ptest_landed',
                'quick_book_ready','together_book_ready','payment_confirmed')
GROUP BY 1, 2 ORDER BY 1, 2;
```

## ⑥ 게임이 몰입인가 방해물인가

```sql
SELECT
  SUM(CASE WHEN stage = 'game_offered'  THEN count ELSE 0 END) AS 제안,
  SUM(CASE WHEN stage = 'game_started'  THEN count ELSE 0 END) AS 게임시작,
  SUM(CASE WHEN stage = 'game_declined' THEN count ELSE 0 END) AS 사전거절,
  SUM(CASE WHEN stage = 'game_skipped'  THEN count ELSE 0 END) AS 중도건너뜀,
  SUM(CASE WHEN stage = 'game_cleared'  THEN count ELSE 0 END) AS 완주,
  SUM(CASE WHEN stage = 'game_error_skipped' THEN count ELSE 0 END) AS 오류스킵,
  ROUND(
    SUM(CASE WHEN stage = 'game_declined' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'game_offered' THEN count ELSE 0 END), 0)
  , 1) AS 사전거절률_퍼센트,
  ROUND(
    SUM(CASE WHEN stage = 'game_skipped' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'game_started' THEN count ELSE 0 END), 0)
  , 1) AS 중도건너뜀비율_퍼센트
FROM funnel_events WHERE day >= CURRENT_DATE - 14;
```

**제안 → 게임시작 이 수락률입니다**(2026-08-28 ADR-0042 — 게임 앞에 [게임하기][건너뛰기]가 생겨 처음으로 "안 하겠다"를 시작 전에 셀 수 있게 됐습니다). 사전거절이 30%를 넘으면 게임이 이야기의 방해물이라는 뜻이고, 중도건너뜀이 높으면 게임 자체(조작·길이)가 문제입니다 — 고칠 곳이 다릅니다.

**30% 초과** → 게임이 방해물일 수 있습니다. 24슬롯 재검토 신호.

**오류스킵은 축이 다릅니다** — 건너뜀은 아이의 선택이지만, 오류스킵은 **우리 잘못**(게임
코드 조각 로드 실패·렌더 예외)으로 게임이 소리 없이 사라진 세션입니다(2026-08-06 신설 —
그 전에는 이 일이 일어나도 아무 데도 안 찍혔습니다). 일시 실패는 자동 재시도가 살려내므로
여기 찍히는 것은 재시도로도 못 살린 몫입니다. **게임시작 대비 몇 %라도 꾸준히 찍히면**
배포 직후 구버전 탭 문제(청크 404)가 실사용자에게도 닿고 있다는 뜻 — 자동 새로고침 등
다음 단계를 결정할 신호입니다. ⚠️ `source = 'aitest'` 행은 배포 검증용 AI 테스트 발화이니
셀 때 빼세요.

---

## ⑥-1 아이가 **조작을 시작하는가** (진입 시연이 통했나)

편집장 피드백(2026-08-13): *"게임에 진입할 때 어떤 식으로 게임을 해야 할지 설명이 없어서
당황스럽다."* 이에 온보딩 큐를 고치고(3.4초 컷 제거) 진입 시연을 붙였는데, **효과를 판정할
수단이 하나도 없었습니다.** 위 ⑥의 셋은 "손을 댔는가"를 못 봅니다 — 아무것도 안 하고 있다가
시간 상한으로 끝난 판이 조용히 완주로 들어오기 때문입니다.

```sql
SELECT
  SUM(CASE WHEN stage = 'game_started'     THEN count ELSE 0 END) AS 게임시작,
  SUM(CASE WHEN stage = 'game_first_input' THEN count ELSE 0 END) AS 조작시작,
  SUM(CASE WHEN stage = 'game_input_late'  THEN count ELSE 0 END) AS 늦게시작,
  ROUND(
    SUM(CASE WHEN stage = 'game_first_input' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'game_started' THEN count ELSE 0 END), 0)
  , 1) AS 조작개시율_퍼센트,
  ROUND(
    SUM(CASE WHEN stage = 'game_input_late' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'game_first_input' THEN count ELSE 0 END), 0)
  , 1) AS 늦은시작비율_퍼센트
FROM funnel_events WHERE day >= CURRENT_DATE - 14;
```

**읽는 법 — 두 숫자를 같이 봐야 처방이 갈립니다.**

| 조작개시율 | 늦은시작비율 | 뜻 | 할 일 |
|---|---|---|---|
| 낮다 | — | **시연이 안 통한다** | 시연 장면 자체를 다시 만든다 |
| 높다 | 높다 | 시연은 통하나 **느리다** | 시연 길이·속도를 조정한다 |
| 높다 | 낮다 | 통했다 | 나머지 제스처로 확대한다 |

- `늦게시작` 문턱은 **5초**입니다(`GameStage.FIRST_INPUT_LATE_MS`). 근거는 무언 튜토리얼
  관행의 "5~10초 안 안 움직이면 이해하지 못한 것" 중 하한 — 4~8세는 성인보다 느리므로
  상한을 쓰면 진짜 당황한 아이가 정상으로 집계됩니다.
- **세지 않는 탭 둘**: 시연을 걷어내는 탭(그건 시연 종료지 조작이 아님)과 건너뛰기
  (그건 "안 하겠다"는 선택). 세면 개시율이 부풀어 지표가 거짓말을 합니다.
- ⚠️ 시연은 현재 **dodge 슬롯 8개에서만** 켜져 있습니다(24슬롯 중). 전체 평균으로 읽으면
  희석됩니다 — 시연 효과를 보려면 시연 확대 **전후 구간**을 비교하세요.

---

## ⑥-2 낱말놀이(부록)를 여는가, 끝내는가, 「속마음 질문」까지 가는가

부록은 **유료 전용 가치이자 무료 1장 = 전환 후크**입니다. 2026-08-06 감사 전까지 계측이
한 줄도 없어서, 몇 명이 열고 몇 명이 끝내는지 아무도 몰랐습니다.

🔴 **[ADR-0061 · 2026-10-01] 플래그 `VITE_BOOK_TALK`가 ON이 되면 아래 세 단계의 "뜻"이
바뀝니다.** 뒤 4장이 「속마음 질문 2장 + 낱말놀이 2장」으로 접히면서(스펙 §13.1 — 속마음 질문이
**앞**입니다. 책 길이·장수는 그대로),
`appendix_opened`는 이제 **"뒤장(back matter)에 도달"**을 세고(낱말놀이만이 아니라 속마음
질문까지 포함한 뒤 4장 전체의 입구), `appendix_slot_cleared`·`appendix_finished`의 **분모가
4장에서 2장(낱말놀이만)으로 줄어듭니다** — `markSlotSolved`가 그 책에 실제로 선 장수
(`slotCount`)를 받기 때문입니다(`src/lib/appendix/appendixBus.ts` `markSlotSolved` ·
`src/pages/PreviewStory.tsx`의 `appendixSlotCount: 2 | 4`). 즉 **ON 전/후 구간을 같은
숫자로 이어 읽으면 "완주율이 갑자기 올랐다"로 오독합니다** — 실제로는 완주에 필요한 장수가
줄었을 뿐입니다. 플래그 OFF(영어 책 포함)에서는 종전과 완전히 같습니다.

⚠️ **이 절의 숫자는 플래그가 ON이고 `track-funnel`이 재배포된 뒤에만 의미가 있습니다.**
`talk_opened`는 `supabase/functions/_shared/clientFunnelStages.ts`의 서버 화이트리스트에
새로 추가된 단계라 **Edge를 다시 배포하기 전에는 400으로 거부되고 `trackFunnel`이 그 실패를
조용히 삼켜 "0건"으로 쌓입니다**(절대룰 #3 — `_shared/` 변경은 배포가 반영).

```sql
SELECT
  SUM(CASE WHEN stage = 'appendix_opened'       THEN count ELSE 0 END) AS 뒤장도달,
  SUM(CASE WHEN stage = 'talk_opened'           THEN count ELSE 0 END) AS 속마음질문도달,
  SUM(CASE WHEN stage = 'appendix_slot_cleared' THEN count ELSE 0 END) AS 한장이라도완주,
  SUM(CASE WHEN stage = 'appendix_finished'     THEN count ELSE 0 END) AS 낱말놀이전부완주,
  ROUND(
    SUM(CASE WHEN stage = 'appendix_slot_cleared' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'appendix_opened' THEN count ELSE 0 END), 0)
  , 1) AS 첫장완주율_퍼센트,
  ROUND(
    SUM(CASE WHEN stage = 'talk_opened' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'appendix_opened' THEN count ELSE 0 END), 0)
  , 1) AS 속마음질문도달율_퍼센트
FROM funnel_events WHERE day >= CURRENT_DATE - 14;
```

읽는 법 — **네 숫자가 서로 다른 것을 말합니다**:

- **뒤장도달이 낮다** → 뒤 4장까지 오는 길이 문제입니다(책을 끝까지 안 넘기거나, 읽기 위치 바의
  낱말놀이 칸을 아무도 안 누른다). 고칠 곳은 **진입**이지 뒤장 안이 아닙니다.
- **속마음질문도달율** → 🔴 **[스펙 §13.1 · 2026-10-01] 뜻이 바뀌었습니다.** 뒤 4장의 순서가
  뒤집혀 **속마음 질문이 뒤장 첫 장**이 되면서, `talk_opened`의 문턱이 `appendix_opened`와
  **같은 쪽**이 됐습니다. 그래서 이 비율은 더 이상 「아이가 낱말놀이를 지나 속마음 질문까지
  갔나」가 아니라 **「뒤장에 도달한 책 중 속마음 질문이 실제로 선 책의 비율」**(= 저작 커버리지)
  입니다 — 플래그 OFF·영어 책·권 판정 실패면 분자를 안 쏩니다. 100%에 가까우면 정상이고,
  낮으면 **저작이나 권 판정(`resolveTalkBook`)이 빈 것**이지 아이가 멈춘 것이 아닙니다.
  ⚠️ **속마음 질문 안의 이탈은 이 넷으로 못 읽습니다** — 재려면 새 단계가 필요합니다.
- **첫장완주율이 낮다** → 열긴 여는데 활동이 재미없거나 어렵습니다. 고칠 곳은 **활동**입니다.
- **낱말놀이전부완주가 첫장 대비 급락** → ON이면 **낱말놀이 2장**이 하나의 여정으로 안 읽힌다는
  뜻입니다(OFF라면 여전히 4장 기준). 완주(`appendix_finished`)와 속마음질문도달(`talk_opened`)을
  섞지 않습니다 — 전자는 낱말놀이를 **푼** 것이고 후자는 속마음 질문 쪽에 **선** 것입니다.

⚠️ 세션당 1회만 세므로 **어느 장이 어려운지는 이 넷으로 알 수 없습니다.** 분모가 먼저 서고
나서 볼 문제입니다. 속마음 질문 2문항(소원·내 마음) 사이의 차이도 이 계측으로는 안 갈립니다
(세션 1회 가드라 문항별로 안 나뉩니다).

---

## ⑦ 산 사람이 실제로 쓰나 (가치 실현)

```sql
SELECT
  SUM(CASE WHEN stage = 'payment_confirmed' THEN count ELSE 0 END) AS 결제,
  SUM(CASE WHEN stage = 'share_created'     THEN count ELSE 0 END) AS 공유,
  SUM(CASE WHEN stage = 'pdf_downloaded'    THEN count ELSE 0 END) AS PDF저장,
  SUM(CASE WHEN stage = 'error_shown'       THEN count ELSE 0 END) AS 오류겪음
FROM funnel_events WHERE day >= CURRENT_DATE - 14;
```

**공유·PDF가 둘 다 0에 가까우면** 🔴 — 결제는 했는데 아무도 안 쓴다는 뜻이고, 환불·불만의 선행 신호입니다.
**공유**는 유일한 무료 유입 채널이기도 합니다.

---

## 저장은 어디까지 되나 (개인정보)

**숫자만 저장됩니다. 누가 무엇을 했는지는 저장하지 않습니다.**

저장되는 것은 이 두 줄이 전부입니다:

```
2026-07-31 | landing_view | 142
2026-07-31 | payment_confirmed | 3
```

**저장되지 않는 것**: 아이 이름 · 부모 이메일 · IP 주소 · 어떤 기기인지 · 누가 어느 단계에 있는지 · 개인별 이동 경로.

이건 실수가 아니라 **설계**입니다(`funnelCounter.ts` 원칙 1 — "PII 0"). 4~8세 아동 서비스라 개인정보를 최소로 받는 것이 법적 근거이고, 개인정보 처리방침의 "추적 도구 미사용" 조항과 충돌하지 않아야 합니다.

### 그래서 못 하는 것 (알고 계셔야 합니다)

| 못 하는 질문 | 왜 |
|---|---|
| "오늘 들어온 사람 중 몇 %가 샀나" (정확히) | 개인을 추적하지 않으니 **같은 사람인지 모릅니다** |
| "아이폰 쓰는 사람이 더 잘 사나" | 기기를 저장하지 않습니다 |
| "이 사람이 3일 뒤 돌아왔나" (리텐션) | 개인 식별자가 없습니다 |

> ✅ **"광고 A가 더 잘 파나"는 됩니다** — ⑤번. 개인을 추적하는 게 아니라 **카운터를 광고별로 쪼개는** 방식이라 개인정보가 늘지 않습니다.

④번 전환율은 **"오늘 미리보기 본 사람"과 "오늘 결제한 사람"을 나눈 값**입니다. 어제 미리보기 보고 오늘 결제한 사람은 분모와 분자가 어긋납니다.

💡 **다만 이 문제는 이 제품에선 작습니다** — 우리 여정은 20분이면 끝나서 미리보기와 결제가 대부분 같은 자리에서 일어납니다. **방향 판단에는 충분하고, 소수점만 믿지 마세요.**

---

## ⑤ 느려졌나 — 체감 지연 (SLI)

**"몇 %의 세션이 빨랐나"** 하나만 봅니다. 평균이 아니라 비율인 이유는 평균이 거짓말을 하기 때문입니다 — 아홉 명이 빠르고 한 명이 30초 기다려도 평균은 괜찮아 보입니다.

```sql
SELECT
  SPLIT_PART(stage, '_', 2) AS 구간,
  SUM(CASE WHEN stage LIKE 'lat_%_fast' THEN count ELSE 0 END) AS 빨랐던세션,
  SUM(count) AS 전체세션,
  ROUND(
    SUM(CASE WHEN stage LIKE 'lat_%_fast' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(count), 0), 1
  ) AS 빠른비율_퍼센트
FROM funnel_events
WHERE stage LIKE 'lat_%' AND day >= CURRENT_DATE - 7
GROUP BY 1
ORDER BY 1;
```

| 구간 | 무엇을 재나 | "빠르다"의 기준 |
|---|---|---|
| `library` | 내 책장에 들어가 목록이 뜨기까지 | 1초 이하 |
| `preview` | 미리보기 화면에서 **표지를 기다린 시간** | 2초 이하 |

> ⚠️ `preview`는 그림 생성에 걸린 시간(18~23초)이 **아닙니다.** 티저는 Q3 답변 직후 미리 만들기 시작해 아이가 Q4~제목을 고르는 동안 완성됩니다. 그래서 이 숫자는 **"미리 만들기가 제때 끝났나"**를 답합니다 — 제때 끝났으면 표지가 즉시 뜨고(fast), 못 끝났으면 아이가 이 화면에서 기다립니다(slow·vslow).

**읽는 법**

| 빠른비율 | 뜻 |
|---|---|
| 95% 이상 | 정상 |
| 90~95% | 지켜볼 것 — 열 명 중 한 명이 기다리고 있습니다 |
| 90% 미만 | 🔴 느려졌습니다. 배포 시각과 대조해 보세요 |

> **기준선(2026-08-15 도입 시점) — 첫 주 숫자는 "고치기 전의 우리 모습"이지 회귀가 아닙니다.**
> - `library`: 코드상 콜드 p90 ≈ 904ms라 **90% 안팎에서 시작**할 것으로 예상합니다. 목록 쿼리 축소·캐시 배선이 들어가면 이 숫자가 올라가는 것으로 효과를 판정합니다.
> - `preview`: **예상치 없음.** 미리 만들기가 몇 %나 제때 끝나는지는 지금까지 잰 적이 없어서, 첫 주 숫자가 곧 최초 기준선입니다. 90% 아래로 나오면 그건 회귀가 아니라 **원래 그랬던 것**이고, 티저 선생성 시점을 앞당기는 근거가 됩니다.
>
> ⚠️ **한 세션은 한 번만 셉니다.** 같은 사람이 책장을 다섯 번 열어도 첫 번째만 기록됩니다 — 그래서 이 비율은 "요청 중 몇 %"가 아니라 **"사람 중 몇 %"** 입니다.

---

## ⑥ 무엇이 깨졌나 — 예상 밖 실패의 종류

`error_shown`은 **"실패를 봤다"**만 셉니다. 이 쿼리는 **"무엇이 깨졌나"**를 답합니다.

```sql
SELECT
  CASE stage
    WHEN 'crash_render'     THEN '화면이 통째로 죽음 (우리 코드 버그)'
    WHEN 'crash_chunk'      THEN '배포 직후 옛 탭이 깨짐 (배포 타이밍)'
    WHEN 'crash_network'    THEN '사용자 인터넷이 끊김 (우리 잘못 아님)'
    WHEN 'crash_timeout'    THEN '너무 오래 걸려 끊김'
    WHEN 'crash_congestion' THEN '혼잡 — 한도에 닿음'
    WHEN 'crash_server'     THEN '서버가 5xx (우리 잘못)'
    WHEN 'crash_unknown'    THEN '🔴 정체 불명 — 조사 대상'
    ELSE stage
  END AS 무엇이,
  SUM(count) AS 세션수
FROM funnel_events
WHERE stage LIKE 'crash_%' AND day >= CURRENT_DATE - 7
GROUP BY stage
ORDER BY SUM(count) DESC;
```

**읽는 법**

| 무엇이 많은가 | 뜻 · 할 일 |
|---|---|
| `crash_chunk` | **배포가 사용 중인 세션을 깨고 있다.** 배포 시각을 사용자 적은 시간대로 |
| `crash_render` | **우리 코드 버그.** 그날 배포한 것부터 의심 |
| `crash_server` | **우리 서버가 5xx.** Edge 로그 확인 |
| `crash_network` | 사용자 회선. 우리가 고칠 것 없음(단, 급증하면 CDN 의심) |
| `crash_unknown` | 🔴 **분류가 못 따라간 것.** 이게 많으면 판정 규칙을 넓혀야 한다 |

> **왜 이 축이 따로 있나**: `err_login`·`err_payment`·`err_image`·`err_book`은 **우리가 예상한 실패**가 **어디서** 났는지를 셉니다. `crash_*`는 **예상 밖 실패**가 **왜** 났는지를 셉니다. 도입 시점 실측에서 실패를 본 세션 13건 중 **10건이 정체 불명**이었고, 이 축이 그 10건에 이름을 붙입니다.
>
> ⚠️ **한 세션은 종류당 한 번만 셉니다.** 같은 세션이 같은 종류로 100번 죽어도 1입니다 — 사람 수를 세는 지표이지 사고 횟수가 아닙니다.

---

## 매일 볼 것 vs 가끔 볼 것

| 주기 | 볼 것 |
|---|---|
| **매일 아침 3분** | ① 오늘 한눈에 · ② 오늘 비용 (+ 소리값이 궁금하면 ②-0-b) |
| **주 1회** | ③ 품질 흔들림 · ④ 전환율 · ⑤ 체감 지연 · ⑥ 깨진 것 |
| **이상할 때** | ②의 소진율이 80% 넘거나, ③이 20% 넘거나, ⑤가 90% 아래거나, ⑥에 `crash_render`·`crash_server`가 늘 때 |

---

## 숫자가 하나도 안 나온다면

계측이 죽어도 **제품은 멀쩡히 돌아가도록** 설계돼 있습니다(계약: "계측은 절대 본 흐름을 죽이지 않는다"). 그래서 **화면이 멀쩡한데 숫자가 0일 수 있습니다.**

확인 순서:
1. 오늘 실제로 방문자가 있었나 (없으면 0이 정상)
2. `SELECT * FROM funnel_events ORDER BY day DESC LIMIT 20;` — 아무 날짜든 데이터가 있나
3. 전부 비어 있으면 → AI에게 "퍼널 카운터가 0이다" 라고 알려주세요. Edge Function 배포 누락일 가능성이 큽니다.
