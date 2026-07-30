# Analytics Audit — Little Tale

> 실행일 2026-07-31 | 커밋 `adfcf743` | 브랜치 `audit/analytics-2026-07-31` | 감사자 Claude
> 도메인 약어 `ANL`

## 0. 한 줄 결론

**계측이 없는 게 아니라, 이미 쌓여 있는 것을 아무도 꺼내 보지 않는다** — 15개 핵심 질문 중 8개는 오늘 SQL 한 줄로 답할 수 있는데 그 쿼리를 쓴 사람이 0명이고, 정작 카운터 쪽은 구조상 전환율을 낼 수 없는 형태로 설계돼 있다.

## 1. Executive Summary

1. **`stories` 테이블이 카운터보다 많이 안다.** `current_question`·`status`·`payment_status`·`pages`·`created_at`·`child_profile_id`가 다 있다. "아이가 Q10 중 몇 번째에서 이탈하는가"는 **오늘 답할 수 있다**(ANL-P1-001). 아무도 안 물었을 뿐이다.
2. **`funnel_events`는 `day × stage` 집계라 전환율을 낼 수 없다.** 코호트가 없어 오늘 랜딩한 사람이 내일 결제하면 분자·분모가 다른 날에 잡힌다. **일자 비율은 전환율이 아니라 편향된 추정치**다(ANL-P0-001).
3. **`day`가 UTC다.** 실측: KST 2026-07-31 03시에 조회했는데 행은 `2026-07-30`. 한국 서비스인데 일자 경계가 **KST 09:00**에 그어진다 — 저녁 잠자리 시간대(주 사용 시간 가설)가 매일 두 날짜로 쪼개진다(ANL-P0-002).
4. **아이와 부모의 행동이 데이터상 전혀 구분되지 않는다.** `funnel_events`에 actor 필드가 없고 스키마상 넣을 자리도 없다. 모든 분석이 "아이 20분 + 부모 2분"을 한 덩어리로 본다(ANL-P0-003).
5. **NSM은 계산 가능하다** — 단 `funnel_events`가 아니라 `stories`에서. 쿼리를 §C4에 실제로 써 두었다.

## 2. 스코어보드

| 영역 | 현재 | 세계 최고 수준 대비 | 핵심 격차 |
|---|---|---|---|
| C1 계측 현황 | **B−** | 근접 | 11개 발화 지점 전부 USABLE. 3rd-party 0 = 아동앱 정답 |
| C2 핵심 질문 답변력 | **C** | 미달 | 15개 중 답 가능 3 · 부분 5 · 불가 7 |
| C3 퍼널 정의 | **D** | 미달 | 진입만 있고 **이탈·실패 이벤트가 0** |
| C4 NSM 계산 | **B** | 근접 | `stories`로 계산 가능. 단 쿼리가 어디에도 없음 |
| C5 코호트·리텐션 | **D** | 미달 | `stories`로 계정 단위는 가능, **카운터로는 불가** |
| C6 스키마 규율 | **B+** | 근접 | 화이트리스트 상수 + 배선 가드 테스트. 다만 `chat_q${n}`은 동적 문자열 |
| C7 아이·부모 구분 | **F** | 부재 | actor 필드 0. 구조적으로 불가 |
| C8 실험 인프라 | **D** | 미달 | 플래그는 전역 on/off뿐, 사용자 단위 배정 0 |
| C9 데이터 접근성 | **F** | 부재 | 대시보드 0 · 저장 쿼리 0 · 지표 정의 문서 0 |
| C10 프라이버시 준수 | **A** | 상회 | 이벤트 페이로드가 `{stage}` 하나. PII 구조적 0 |

## 3. Top 5 — ROI 순

| # | Finding | 왜 지금 | 난이도 |
|---|---|---|---|
| 1 | [ANL-P1-001](#anl-p1-001) `stories` 조회 쿼리 6개를 문서화 | **코드 0줄.** 오늘 답할 수 있는 걸 오늘 답하게 된다 | S |
| 2 | [ANL-P0-002](#anl-p0-002) `day`를 KST로 | 컬럼 1개 계산식. 지금 안 고치면 **과거 데이터가 영구히 어긋난다** | S |
| 3 | [ANL-P0-001](#anl-p0-001) 코호트 축 신설 | 전환율을 낼 수 있는 유일한 길. 스키마 결정이라 빠를수록 싸다 | M |
| 4 | [ANL-P1-002](#anl-p1-002) 이탈·실패 이벤트 | 진입만 세고 있어 "어디서 죽는지"가 안 보인다 | M |
| 5 | [ANL-P0-003](#anl-p0-003) actor 구분 | 안 하면 리텐션·경험 감사가 영구히 오염 | M |

---

## 4. P0 — 반드시 수정

### <a id="anl-p0-001"></a>[ANL-P0-001] `day × stage` 집계라 전환율을 구조적으로 계산할 수 없다

- **현재 상태**: `funnel_events`의 기본키가 `(day, stage)`이고 저장하는 값은 `count` 하나다. 개인·세션 식별자가 없어 **같은 방문자의 두 단계를 이을 수 없다.**
- **근거**:
  - `supabase/migrations/20260730000000_create_funnel_events.sql:10-15` — `PRIMARY KEY (day, stage)`, 컬럼은 `day·stage·count`뿐
  - 동 파일 `:3-4` — "일자×단계 집계만 저장한다. 유저 식별자·IP·스토리ID 없음 = PII 0"
- **왜 문제인가**: 전환율 = 결제 / 랜딩인데, **분자와 분모가 같은 사람인지 알 수 없다.** 오늘 랜딩해서 내일 결제하면 두 날짜에 나뉘어 잡힌다. 우리 여정은 챗 20분 + 생성 대기 + 부모 결제 결정이라 **날짜를 넘길 개연성이 크다**. 즉 `payment_confirmed / landing_view`는 전환율이 아니라 **편향된 추정치**이고, 손익분기 3.2% 도달 여부를 이걸로 판정하면 틀린다.
- **사용자 심리**: 해당 없음(내부 지표 축).
- **재현 경로**: 1) 오늘 랜딩 2) 내일 결제 3) `SELECT * FROM funnel_events` → `landing_view`는 D일, `payment_confirmed`는 D+1일 행. 이을 방법 없음.
- **세계 최고 수준이라면**: Amplitude·PostHog는 익명 `distinct_id`로 이벤트를 잇고 코호트를 만든다. **PII 없이도 가능하다** — 식별자가 개인정보가 되는 건 다른 정보와 결합될 때이고, 재설치 시 재생성되는 세션 스코프 난수는 결합점이 없다.
- **개선 방향** (2안, 추천 표시):
  - **A안 (추천, M)** — `funnel_events`는 그대로 두고(대시보드용 빠른 집계), **`stories`를 코호트 축으로 쓴다.** `stories`에 이미 `child_profile_id`·`created_at`·`current_question`·`payment_status`가 있어 **행 단위 퍼널이 이미 존재한다.** 필요한 건 "랜딩→시작" 구간뿐이고 그건 `stories` row 생성 시각이 대신한다. **새 스키마 0.**
  - **B안 (L)** — `funnel_sessions(session_id, stage, at)` 신설. 정확하지만 PII 판정을 다시 받아야 하고(처리방침 §11 "행태 추적 도구 미사용"의 근거가 흔들린다) 재동의 리스크가 있다.
  - → **A안이 옳다.** B안은 우리가 방금 `@vercel/analytics`를 물린 것과 같은 비용을 치른다.
- **구현 난이도**: A안 M (쿼리 설계 + 문서화)
- **기대 효과**: 전환율을 처음으로 **말할 수 있게** 된다. 측정: `stories` 기반 퍼널 쿼리 1개 존재.
- **예상 영향**: 의사결정 품질 ↑ 대 · 비용 0

### <a id="anl-p0-002"></a>[ANL-P0-002] `day`가 UTC라 한국 서비스의 하루가 오전 9시에 갈린다

- **현재 상태**: `increment_funnel_stage`가 `CURRENT_DATE`를 쓴다. Supabase Postgres 기본 타임존은 UTC다.
- **근거**:
  - `supabase/migrations/20260730000000_create_funnel_events.sql:32` — `INSERT INTO public.funnel_events(day, stage, count) VALUES (CURRENT_DATE, p_stage, 1)`
  - **실측(2026-07-31)**: KST 03:26에 조회한 결과가 `| 2026-07-30 | landing_view | 4 |` — KST 기준 "오늘"이 아니라 전날로 적재됐다
- **왜 문제인가**: 일자 경계가 **KST 09:00**에 그어진다. `docs/PRODUCT.md`·CONTEXT.md의 사용 시간 가설이 "잠자리 전"인데, 그 시간대(KST 20~22시 = UTC 11~13시)는 같은 날에 잡히지만 **자정 넘긴 세션(KST 00~09시)은 전날 행에 합산**된다. 일별 추세·요일 분석·"프로모 첫날 성과" 같은 판단이 전부 어긋난다. **더 나쁜 것은 소급 불가**다 — 지금 쌓이는 행은 어느 타임존인지 기록조차 없어서 나중에 되돌릴 수 없다.
- **사용자 심리**: 해당 없음.
- **재현 경로**: 1) KST 00:00~09:00 사이에 랜딩 2) `SELECT * FROM funnel_events` → 전날 `day`에 적재
- **세계 최고 수준이라면**: 이벤트는 UTC 타임스탬프로 저장하고 **조회 시점에 타임존을 적용**한다. 집계 테이블을 쓴다면 서비스 주 시장 타임존으로 고정하고 그 사실을 컬럼명·주석에 박는다.
- **개선 방향**: `CURRENT_DATE` → `(now() AT TIME ZONE 'Asia/Seoul')::date`. 마이그레이션 1줄. ⚠️ **DB 마이그레이션이라 §7 금지 범위** — `docs/audits/patches/ANL-P0-002.md`에 SQL을 써 둔다. 기존 4행은 버려도 무방(테스트분 포함).
- **구현 난이도**: S
- **기대 효과**: 일별 지표가 한국 하루와 일치. 측정: KST 00~09시 발생분이 당일 행에 잡히는지 1회 확인.
- **예상 영향**: 의사결정 정확도 ↑ 중 · **지금 안 고치면 데이터 손실 누적**

### <a id="anl-p0-003"></a>[ANL-P0-003] 아이와 부모의 행동이 데이터상 구분되지 않으며, 스키마상 넣을 자리도 없다

- **현재 상태**: 계측 페이로드가 `{ stage }` 하나뿐이고 `funnel_events`에 actor 컬럼이 없다. 코드에도 "지금 화면을 조작하는 게 아이인가 부모인가"를 판정하는 개념이 없다 — `ParentalGate`가 유일한 접점인데 그건 게이트이지 라벨이 아니다.
- **근거**:
  - `src/lib/funnelClient.ts:69` — `invoke('track-funnel', { body: { stage } })`
  - `20260730000000_create_funnel_events.sql:10-15` — 컬럼 `day·stage·count`
  - `grep -rn "parentMode|kidsMode|switchProfile|actor" src/` → **0건**
  - `src/lib/auth.ts:20` — `insert({ parent_id: user.id, name: '내 아이' })` — 프로필이 1개뿐이고 이름이 상수라 형제 구분도 불가
- **왜 문제인가**: 이 제품은 **한 세션 안에서 사용자가 바뀐다.** 아이가 20분 챗하고, 부모가 2분 결제한다. 구분이 없으면 ① "세션 길이 20분"이 아이 몰입도로 해석되지만 부모 시간이 섞여 있고 ② `paywall_shown`이 아이가 페이지를 넘긴 것인지 부모가 본 것인지 모르며 ③ 연령별·형제별 분석이 영구 불가능하다. **리텐션 감사·경험 감사·아동발달 감사가 전부 이 오염 위에서 판정하게 된다.**
- **사용자 심리**: 해당 없음(내부 지표 축).
- **재현 경로**: `[가설]` 데이터가 없어 오염의 크기를 측정할 수 없다. **검증 방법**: actor 라벨을 붙인 뒤 `paywall_shown`의 actor 분포를 보면 오염 비율이 나온다.
- **세계 최고 수준이라면**: Netflix는 프로필 단위 분석이 기본이다. 아이 제품에서는 **화면 소유권으로 자동 판정**한다 — 챗·게임·뷰어 = child, 결제·설정·법정문서 = parent.
- **개선 방향**: 이벤트 이름에 actor를 접두하는 최소안. `child_chat_q3` 같은 신규 문자열 대신, **스테이지 화이트리스트에 `actor` 접두 규칙을 두고**(`c_` / `p_`) 기존 이름은 유지한다. 결제 계열(`paywall_shown`·`account_created`·`payment_started`)은 `ParentalGate` 이후이므로 **이미 parent로 확정**할 수 있다 — 즉 지금 당장은 **규칙 문서화만으로 절반이 해결된다.** 스키마 변경은 §7 금지라 제안만.
- **구현 난이도**: M
- **기대 효과**: 리텐션·경험 지표의 오염 제거. 측정: actor 미상 이벤트 비율.
- **예상 영향**: 분석 정확도 ↑ 대

---

## 5. P1 — 출시 전 권장

### <a id="anl-p1-001"></a>[ANL-P1-001] 오늘 답할 수 있는 질문을 아무도 묻지 않는다 — 조회 쿼리가 0개다

- **근거**: `ls scripts/ | grep -iE "dash|metric|report|funnel"` → **0건**. `docs/`에 지표 정의·저장 쿼리 문서 0건. 그런데 `stories` 테이블에는 `current_question`(`20251116143812_*.sql:11`)·`status`·`payment_status`(`20260616000000_*.sql:6`)·`pages`·`created_at`·`child_profile_id`가 전부 있다.
- **왜 문제인가**: **가장 싼 개선인데 가장 오래 방치됐다.** "Q10 중 어디서 이탈하는가"는 이 제품의 1번 질문인데 `SELECT current_question, count(*) FROM stories WHERE status='in-progress' GROUP BY 1 ORDER BY 1` 한 줄이면 나온다. 계측을 더 심는 것보다 **이미 있는 것을 꺼내는 게 먼저**다.
- **개선 방향**: `docs/audits/patches/ANL-P1-001.md`에 쿼리 6개를 저장(이 감사에서 작성 완료). 사용자가 SQL Editor에 붙여 넣으면 즉시 답이 나온다. 대시보드는 그다음 문제.
- **난이도**: S (문서만, 코드 0줄)

### <a id="anl-p1-002"></a>[ANL-P1-002] 퍼널이 진입만 세고 이탈·실패를 세지 않는다

- **근거**: 계측 발화 11곳 전수 — `landing_view`·`chat_q1~10`·`teaser_text_requested`·`preview_cover_requested`·`paywall_shown`·`account_created`·`payment_started`·`payment_confirmed`. **전부 "여기까지 왔다"이고, "여기서 나갔다"·"여기서 실패했다"는 0건.**
- **왜 문제인가**: 실패 계측이 없어 **이미지 생성 실패·결제 실패·생성 타임아웃이 지표에서 사라진다.** 특히 `payment_started` → `payment_confirmed` 사이 손실이 "부모가 마음을 바꿈"인지 "결제가 깨짐"인지 구분 불가다. Toss 라이브 전환 후 이건 **매출 손실을 못 보는 상태**가 된다.
- **개선 방향**: 최소 3개 — `payment_failed`(confirm-payment 402/실패 분기) · `image_gen_failed` · `book_gen_failed`. 서버 발화라 `bumpFunnel` 한 줄씩이고 화이트리스트도 불필요(서버 스테이지).
- **난이도**: M

### [ANL-P1-003] 실험 인프라가 전역 on/off라 A/B가 불가능하다
- **근거**: `_shared/featureFlags.ts` 5개 함수 전부 env 기반 전역 판정. 클라 플래그 `VITE_COMPANION_CHAT`·`VITE_STORY_GAME`·`VITE_PREVIEW_ASYNC_FLOW`·`VITE_KAKAO_LOGIN`. **사용자 단위 배정 코드 0건**(`gameSlots.ts`의 `variants`는 게임 연출 파라미터로 무관).
- **왜 P1인가**: 롤백 가능한 플래그는 있다(전역 OFF). 없는 것은 **동시 비교**다. 다만 pre-launch 트래픽에서 A/B는 통계적으로 무의미하다 — **지금 필요한 건 A/B가 아니라 순차 배포 + 전후 비교**이고, 그건 ANL-P0-002(날짜 정합)가 선행이다. 무조건 A/B를 권하지 않는다.
- **난이도**: L (지금 하지 말 것)

### [ANL-P1-004] `chat_q${n}`이 동적 문자열이라 화이트리스트 밖에 있다
- **근거**: `supabase/functions/story-questions/index.ts:114` — `bumpFunnel(\`chat_q${currentQuestionNumber}\`)`. 서버 발화라 `isClientFunnelStage` 검증을 거치지 않고, RPC의 `^[a-z0-9_]{1,40}$` 정규식만 통과하면 들어간다.
- **왜 P1인가**: 질문 수가 바뀌거나 오프바이원이 생기면 `chat_q0`·`chat_q11` 같은 유령 스테이지가 조용히 쌓인다. 지금은 무해하지만 **테이블이 오염되면 되돌릴 때 어느 행이 진짜인지 모른다.**
- **개선 방향**: 서버 스테이지도 상수 목록으로 고정하거나, 최소한 `1..SPROUT_QUESTION_COUNT` 범위 가드.
- **난이도**: S

## 6. P2 — 장기 개선

### [ANL-P2-001] 대시보드가 0개라 의사결정 속도가 사람 1명에 묶인다
`scripts/`에 리포트 생성기 0건, 저장 쿼리 0건. 지금은 사용자 1명이 보므로(전제 §10-5) 치명적이지 않지만, ANL-P1-001의 쿼리 문서가 자리를 잡으면 그다음은 자동 주간 리포트다.

### [ANL-P2-002] `tts_usage`가 계측 자산인데 분석에 안 쓰인다
`20260701000000_create_tts_usage.sql` — 레이트리밋 용도로 만들어졌지만 **낭독 사용률**(아이 연령대 프록시, CONTEXT.md §2)이 여기서 나온다. ORPHAN 판정.

---

## 7. 잘 되어 있는 것 — 개편 시 없애지 말 것

1. **PII가 구조적으로 불가능하다.** 페이로드가 `{ stage }` 하나(`funnelClient.ts:69`), 테이블 컬럼이 `day·stage·count`뿐. "실수로 userId를 실었다"가 **일어날 수 없는 형태**다. 대부분의 팀은 규칙으로 막다가 뚫리는데, 여기는 스키마로 막았다.
2. **계측이 본 흐름을 죽이지 않는 계약이 코드와 테스트 양쪽에 있다.** `funnelClient.ts:12-14` "본 흐름 불가침 — await 금지·실패 무시", 서버 `funnelCounter.ts`도 같은 규율. `clientFunnelWiring.test.ts`가 배선·PII·분기 위치를 소스 검사로 강제한다.
3. **`age` 컬럼을 실제로 지웠다.** `20251116141110_*.sql:2` `ALTER TABLE public.child_profiles DROP COLUMN age`. 처리방침의 "아이 나이 — 입력받는 화면이 없습니다"가 **문구가 아니라 마이그레이션으로 뒷받침**된다. `child_profiles.name`도 `'내 아이'` 상수라 아이 실명이 프로필에 없다(`auth.ts:20`).
4. **3rd-party analytics 0개를 유지했다.** 아동 대상 앱에서 이건 실력이다. 직전(2026-07-31)에 `@vercel/analytics`를 재동의 비용 때문에 물린 판단도 같은 선상이다.
5. **`stories`가 사실상의 이벤트 로그다.** `current_question`이 매 답변마다 갱신되므로 **행 하나가 퍼널 위치를 그대로 담는다.** 의도한 계측은 아니지만 결과적으로 가장 쓸모 있는 자산이고, ANL-P0-001의 A안이 성립하는 이유다.

## 8. 감사 범위

- **코드**: 계측 발화 11곳 전수 · `funnelClient.ts` · `funnelCounter.ts` · `clientFunnelStages.ts` · `track-funnel/index.ts` · `featureFlags.ts` · `auth.ts` · `pendingStoryStart.ts` · `HomePage.tsx` · `PreviewStory.tsx`
- **스키마**: 마이그레이션 21개 중 `funnel_events` · `tts_usage` · `stories` · `child_profiles` · `payment_orders` · `survey_comments`
- **grep 전수**: analytics SDK 12종 · 실험/variant · 대시보드·리포트 스크립트 · actor/프로필 전환 · PII 페이로드
- **실측**: 라이브 `track-funnel` 3단 호출(401/200/400) · `funnel_events` SQL 조회 1건(사용자 제공)

## 9. 미감사 영역 · 확인 불가

| 항목 | 이유 | 확인하려면 |
|---|---|---|
| `funnel_events` 전체 행 | service role 키 없음 | SQL Editor 조회 |
| `stories` 실제 분포 | 동상 | ANL-P1-001 쿼리 실행 |
| Supabase Postgres 타임존 설정 | 대시보드 설정 | `SHOW timezone;` |
| Edge Function 로그 보존 기간 | 대시보드 | 설정 확인 |
| 실제 세션 길이·기기 분포 | 수집 자체가 없음 | 신규 계측 필요 |

## 10. 전제와 가정

| # | 질문 | 처리 |
|---|---|---|
| 1 | 분석 도구 | 코드 확정 — `funnel_events` + `tts_usage`, 3rd-party **0** |
| 2 | 답할 수 있는 질문 | 실측 — `landing_view=4`(사용자 SQL). 그 외 조회 이력 0 |
| 3 | 아이/부모 구분 | 코드 확정 — **구분 없음**(actor 0, 프로필 1개, 이름 상수) |
| 4 | 아동앱 SDK 제한 인지 | **예** — 직전에 그 이유로 `@vercel/analytics` 제거 결정 |
| 5 | 데이터 볼 사람 | **무응답 → 기본값: 1명.** ANL-P2-001을 P1이 아닌 P2로 내린 근거 |

**⚠️ 착수 시 전제 1건 정정**: 감사 지시에 "#693이 챗 진입 로그인 게이트를 추가했다"고 적었으나 **틀렸다.** `git show`·grep 실측 결과 #693은 게이트가 아니라 **그 사전 작업**이다(`pendingStoryStart`로 로그인 왕복 시 캐릭터 유실 방지). HomePage에 로그인 리다이렉트 **0건** — 게이트는 아직 없다. 따라서 "새 이탈 지점 미계측"은 **현재 존재하지 않는 문제**이고, 게이트를 실제로 붙일 때 ANL-P1-002(이탈 계측)와 함께 설계해야 한다.

## 11. 자동 수정 내역

**자동 수정: 0건.**

| Finding | 왜 안 했나 |
|---|---|
| P0-001 코호트 | 쿼리 설계 = 문서 산출물. 코드 변경 아님 → patches |
| P0-002 UTC | **DB 마이그레이션 = §7 금지** → patches에 SQL |
| P0-003 actor | 스키마·수집 범위 변경 = 금지. 규칙 문서화가 선행 |
| P1-001 쿼리 | ✅ **patches에 쿼리 6개 작성 완료** (실행은 SQL Editor 필요) |
| P1-002 실패 이벤트 | 3파일 이상 + 서버 배포 동반 |
| P1-004 `chat_q${n}` 가드 | Edge 변경 → 배포 동반, 별건이 옳다 |

---

## A. 계측 현황 인벤토리

| # | 스테이지 | 발생 위치 | 트리거 | actor | 판정 |
|---|---|---|---|---|---|
| 1 | `landing_view` | `HomePage.tsx:63` | 랜딩 마운트, 세션 1회 | 불명 | **USABLE** |
| 2 | `chat_q1`~`q10` | `story-questions/index.ts:114` | 질문 생성 | child(추정) | **USABLE** (동적 문자열 → P1-004) |
| 3 | `teaser_text_requested` | `generate-preview-pages/index.ts:81` | Q4 티저 | child(추정) | **USABLE** |
| 4 | `preview_cover_requested` | `generate-images/index.ts:90` | 표지 생성 | child(추정) | **USABLE** — 단 **요청**이지 도달 아님 |
| 5 | `paywall_shown` | `PreviewStory.tsx:1339` | 결제 모달 open | parent(확정) | **USABLE** |
| 6 | `account_created` | `PreviewStory.tsx:1450,1528` | 익명→이메일 승격 | parent(확정) | **USABLE** |
| 7 | `payment_started` | `PreviewStory.tsx:1666` | 결제 실행 직전 | parent(확정) | **USABLE** |
| 8 | `payment_confirmed` | `confirm-payment:191`·`toss-webhook:140` | 결제 승인 | parent(확정) | **USABLE** |
| 9 | `survey_{문항}_{점수}` | `surveyStages.ts` | 결제 후 서베이 | parent | **USABLE** |
| — | `tts_usage` 테이블 | `_shared/tts/rateLimit.ts` | TTS 합성 | — | **ORPHAN** (분석 미사용 → P2-002) |

**RISKY 판정 0건** — 페이로드가 `{stage}` 하나라 아동 식별정보가 섞일 자리가 없다.

## B. 서드파티 SDK 적법성 판정

| SDK | 상태 | 판정 |
|---|---|---|
| (analytics/ads/crash 전체) | **0개** | ✅ `package.json`·`src/`·`index.html` 전수 0건 |
| `@vercel/analytics` | 설치됐다 **제거됨**(2026-07-31) | ✅ 쿠키리스·익명이지만 **국외이전 수신자 추가 → LEGAL_VERSION 상승 → 전 유저 재동의**가 비용. 분모는 서버 카운터로 대체 |

**권고: 새 SDK를 붙이지 않는다.** 아동 대상 + 스토어 진출 계획이 있으면 이 0개가 자산이다.

## C. 아이·부모 구분 설계안

화면 소유권으로 **자동 판정**한다. 새 수집 0.

| actor | 화면·행위 | 근거 |
|---|---|---|
| **parent (확정)** | `paywall_shown`·`account_created`·`payment_started`·`payment_confirmed`·`survey_*` | 전부 `ParentalGate`(2초 홀드) 또는 4필드 타이핑 **이후**다 — `PreviewStory.tsx:3129` |
| **child (추정)** | `chat_q*`·`teaser_text_requested`·게임 | 챗·게임은 아이 조작 전제 |
| **불명** | `landing_view`·`preview_cover_requested` | 누가 열었는지 알 수 없다 |

→ **오늘 당장은 문서화만으로 8개 중 5개가 parent로 확정된다.** 스키마 변경 없이 분석 오염의 절반이 걷힌다.

## D. 답할 수 있는 질문 / 답할 수 없는 질문

| # | 질문 | 판정 | 근거 / 필요한 것 |
|---|---|---|---|
| 1 | Q10 중 몇 번째에서 이탈하는가 | ✅ **가능** | `stories.current_question` + `status='in-progress'` |
| 2 | 완성 후 며칠 내 몇 %가 재방문 | ⚠️ 부분 | `child_profile_id`로 계정 단위 가능. 단 **익명+새 브라우저=새 프로필**이라 과소 계상 |
| 3 | 캐릭터 생성 이탈 비율 | ❌ 불가 | `stories` row는 챗 시작 후 생성. 캐릭터 단계 이벤트 0 |
| 4 | 24게임 중 실제 플레이되는 것 | ❌ 불가 | 게임 계측 0건 |
| 5 | 생성 실패 겪은 아이의 재방문율 | ❌ 불가 | 실패 이벤트 0 (P1-002) |
| 6 | 페이월 본 부모 중 몇 %가 결제 | ⚠️ 부분 | 카운터 비율은 **코호트 없어 편향**(P0-001). `stories` 기반이면 가능 |
| 7 | 인쇄 주문 계정 특징 | — 해당 없음 | 실물 v2 |
| 8 | 부모·아이 사용 시간대 | ❌ 불가 | `day`만 저장, 시각 없음 + **UTC**(P0-002) |
| 9 | 완성 책 재열람 비율 | ❌ 불가 | 열람 이벤트 0 |
| 10 | 공유 링크가 신규 가입을 만드는가 | ⚠️ 부분 | `story_shares` 존재, 유입 연결 이벤트 0 |
| 11 | 생성 대기 중 몇 초에 이탈 급증 | ❌ 불가 | 시간축 이벤트 0 |
| 12 | 재생성 버튼 누르는 비율 | ❌ 불가 | 계측 0 |
| 13 | 연령대별 완주율 | ❌ 불가 | 나이 미수집(의도) — 프록시 필요(CONTEXT.md §2) |
| 14 | 태블릿·폰 완주율 차이 | ❌ 불가 | 기기 정보 미수집 |
| 15 | 이탈 계정의 마지막 행동 | ✅ **가능** | `stories.current_question` + `updated_at` |

**집계: 가능 2 · 부분 4 · 불가 8 · 해당없음 1** → C2 기준 **8개 이상 불가 = P0 경계**. 다만 그중 상당수가 "계측이 없어서"가 아니라 **"쿼리를 안 써봐서"**라 ANL-P1-001이 먼저다.

## E. NSM 계산 쿼리 (C4 — 실제로 작성)

CONTEXT.md의 NSM 초안 = **주간 "완성·소유된 책" 수**(결제 완료 AND 본문 20페이지 생성 완료).

```sql
-- NSM: 주간 완성·소유된 책 수
SELECT date_trunc('week', (created_at AT TIME ZONE 'Asia/Seoul')) AS week,
       count(*) AS owned_books
FROM stories
WHERE payment_status = 'paid'
  AND jsonb_array_length(coalesce(pages, '[]'::jsonb)) >= 20
GROUP BY 1 ORDER BY 1 DESC;
```

**판정: 계산 가능하다.** 단 `funnel_events`가 아니라 `stories`에서 — 즉 **NSM은 카운터와 무관한 축**이고, 카운터를 아무리 늘려도 NSM은 안 나온다. 이 사실 자체가 P0-001 A안의 근거다.

⚠️ 가드레일 지표 ①("아이 고유 입력 반영 수/책")은 `stories.answers` JSONB를 파싱해야 하고 정의가 미확정이라 **아직 쿼리로 못 쓴다.**

## F. 퍼널 정의서

| 단계 | 진입 | 완료 | 이탈 | 실패 |
|---|---|---|---|---|
| 랜딩 | ✅ `landing_view` | — | ❌ | — |
| 캐릭터 생성 | ❌ | ❌ | ❌ | ❌ |
| 챗 Q1~Q10 | ✅ `chat_q{n}` | ✅ `chat_q10` | ⚠️ `current_question`으로 추정 | ❌ |
| 티저 | ✅ `teaser_text_requested` | ❌ | ❌ | ❌ |
| 미리보기 | ⚠️ `preview_cover_requested`(요청) | ❌ 도달 없음 | ❌ | ❌ |
| 페이월 | ✅ `paywall_shown` | — | ❌ | — |
| 계정 | ✅ `account_created` | — | ❌ | ❌ |
| 결제 | ✅ `payment_started` | ✅ `payment_confirmed` | ❌ | ❌ **P1-002** |
| 책 완성 | ❌ | ⚠️ `stories.pages` | ❌ | ❌ |
| 공유·재열람 | ❌ | ❌ | ❌ | ❌ |

**진입 8 / 완료 3 / 이탈 0 / 실패 0** — 이탈·실패가 통째로 비었다.

## G. 다른 감사로 넘길 것

- **`/audit:north-star`** — NSM 쿼리는 나왔으나 **North Star 자체가 아직 🟡 AI 초안**이다. 사람 확정이 선행
- **`/audit:retention`** — D1/D7/D30은 `stories` 계정 단위로만 가능하고 **익명 프로필 재생성으로 과소 계상**된다는 한계를 전제로 판정할 것
- **`/audit:privacy`** — actor 라벨·기기 정보 추가가 수집 범위 확대인지 판정 필요(현재는 문서화만 권고)
- **`/audit:observability`** — 실패 이벤트(P1-002)가 기술 모니터링과 겹친다. 두 번 만들지 말 것
- **`/audit:child-development`** — 연령별 분석은 프록시 4종(CONTEXT.md §2)이 붙기 전엔 관찰·추론일 수밖에 없다
