> ⛔ **대체됨 (2026-10-06) — 착수하지 말 것.** 이 10/5 설계서는
> [`2026-10-06-mkt-admin-spec-v2.md`](2026-10-06-mkt-admin-spec-v2.md)로 대체됐다(Aside 통보).
> 표 6개→4개, 15분 실시간→하루 1~2번, 탭 7개→3개로 줄었다. 아래는 **이력 보관용**이다.

> 🔴 **받은 문서다 — 우리가 쓴 설계서가 아니다.** Aside(마케팅 비서)가 2026-10-06에 R2 공개
> 버킷으로 넘긴 인계본을 **그대로** 보관한다. 원본 주소는 곧 삭제될 예정이라(요청받음) 이 사본이
> 유일본이 된다. 내용을 고치지 말 것 — 우리 판단은 아래 「받는 쪽 메모」에 덧붙인다.
>
> **착수 시점: 2026-10-14 이후**(편집장 지시 — 런칭 주에는 레포를 크게 안 건드린다).
> 시안: [`2026-10-06-mkt-dashboard-mockup.html`](2026-10-06-mkt-dashboard-mockup.html) (데이터는 10/6 스냅샷).

## 받는 쪽 메모 (제품 레포 Claude, 2026-10-06)

- **설계서 이후 바뀐 것**: 스레드 예약도 10/6부터 Buffer로 옮겨졌다(채널 `6ac48f2c6a5c39ccb62bf5d2`).
  그래서 캘린더는 **Buffer 한 곳**(인스타+스레드)에서 읽으면 되고, 아래 6장 3단계(스레드 통합)는
  대부분 해소됐다.
- **겹치는 것 하나** — 4장의 「퍼널 by source」는 이 레포에 **이미 절반이 있다.** 2026-10-06에
  `payment_orders.funnel_source` + 확정 경로 둘의 퍼널 축을 넣었다(ADR-0065). 즉 2단계
  「퍼널 by source」는 처음부터 만드는 것이 아니라 **`admin_source_stats`를 마케팅 탭에서 읽는 것**에
  가깝다. 착수할 때 그 ADR을 먼저 읽을 것.
- **주의**: 이 설계는 `mkt` 스키마를 새로 만든다. 기존 `funnel_events`·`payment_orders`와 **같은 DB**라,
  표를 늘리기 전에 기존 집계와 뜻이 겹치지 않는지 대조해야 한다(같은 숫자를 두 곳에서 세면 갈린다).
- 비밀값은 이 문서에 없다(스캔 완료). `BUFFER_API_KEY`는 **마케팅 레포**에 있다는 언급뿐이다.

---

# Little Tale 마케팅 현황판 설계 (2026-10-05)

목표: 한 화면에서 (1) 언제 어떤 콘텐츠가 어느 채널로 나가는지(캘린더), (2) 각 콘텐츠가 제작 어느 단계인지(파이프라인), (3) 나간 콘텐츠 성과, (4) 인스타에서 결제까지 퍼널, (5) 실험 비교, (6) 사람 승인 대기를 실시간에 가깝게 본다.

## 1. 데이터가 지금 어디에 있나

| 데이터 | 지금 위치 | 가져오는 방법 | 갱신 |
|---|---|---|---|
| 인스타 릴스·카드뉴스 예약/발행 | Buffer | Buffer GraphQL API (`api.buffer.com`, 레포에 `BUFFER_API_KEY` 있음) | 15분 폴링 |
| 인스타 편별 지표 (조회, 도달, 좋아요, 댓글, 공유, 저장, 평균 시청) | Buffer posts.metrics | 같은 API (`insightsRead`는 개인 키만 가능). 레포 `collect-ig-metrics.py`가 이미 씀. 팔로우는 Buffer가 0으로 줌 | 1~6시간 (Buffer 갱신 주기) |
| 인스타 계정 지표 (프로필 방문, 팔로워, 편별 팔로우) | 인스타 웹 인사이트 | Aside가 로그인 세션으로 읽음 (지금 방식) | 하루 1~2회 |
| 인스타 링크 탭, 시청 유지 곡선 | 인스타 앱 | 사용자 캡처 → Aside가 읽어 기록 | 수동 |
| 스레드 예약/발행 | 스레드 웹 예약 (API로 예약 목록 못 읽음) + Aside 장부 `littletale-threads/state/ledger.json` | 장부를 DB로 밀어 넣음. 권장: 스레드를 Buffer로 옮김 | 장부 갱신 때 |
| 스레드 지표 | 스레드 인사이트 | Threads API (`threads_manage_insights`: views, likes, replies, reposts, quotes, shares, 프로필 조회, 링크 클릭) 또는 Buffer 경유 | 1시간 |
| 제작 파이프라인 (기획→대본→시트→그림→승인→클립→합성→큐) | 마케팅 레포 `output/drafts/<slug>/` (storyboard.json, scenes/.approved, clips/, reel.mp4, queued.log) | Claude가 단계 끝날 때 상태를 DB에 기록하는 스크립트 | 단계마다 즉시 |
| 기획안·디렉터 시트·벤치마크 | Aside 산출물·스킬 장부 | Aside 루틴이 DB에 기록 | 주 1회 + 승인 때 |
| 제품 퍼널 (방문→시작→Q1→Q10→결제창→결제) | Supabase 이벤트 표 (`source`=igbio 등, `littletale.co.kr/admin`) | 이미 DB에 있음 | 실시간 |

## 2. 아키텍처 (권장)

```
[수집기]                                   [허브: Supabase]                  [화면]
Buffer API ─(Edge Function, 15분 cron)─┐
Threads API ─(Edge Function, 1시간)────┤    mkt.content_items              littletale.co.kr/admin
마케팅 레포 ─(Claude 스크립트, 단계마다)─┼──▶ mkt.content_events     ──Realtime──▶  마케팅 탭
Aside 루틴 ─(ingest 엔드포인트, 하루 1~2회)┤    mkt.post_metrics                  (캘린더·파이프라인·
사용자 캡처 ─(Aside가 읽어 ingest)───────┘    mkt.account_daily                  성과·퍼널·실험·승인)
제품 이벤트 (이미 있음) ───────────────────▶ public.funnel 이벤트 표
```

- **허브는 이미 있는 Supabase**를 쓴다. 새 DB를 만들 필요가 없고, 제품 퍼널과 같은 곳에서 조인할 수 있다. 마케팅 표는 `mkt` 스키마로 분리한다.
- **화면은 이미 있는 `/admin`**에 마케팅 탭을 붙인다(관리자 인증·60초 갱신이 이미 있다). Supabase Realtime 구독으로 바뀐 행만 즉시 반영한다.
- **수집기는 서버(Edge Function + pg_cron)**가 돈다. API 키는 서버에만 둔다. Aside 산출물(HTML)에는 키를 넣을 수 없어서 실시간 API 호출은 Aside 화면에서 하지 않는다.
- **Aside와 Claude는 쓰기만** 한다: `ingest` Edge Function 하나에 비밀 헤더로 JSON을 보낸다. 표 구조를 몰라도 되게 한다.

## 3. 표 설계 (mkt 스키마)

| 표 | 주요 칸 | 채우는 쪽 |
|---|---|---|
| `content_items` | id, channel(ig_reel·ig_carousel·threads·cardnews), title, series, format(v1·v2), experiment(jsonb: ending·format·band), stage, owner(aside·claude·user), planned_for, scheduled_at, published_at, buffer_post_id, threads_media_id, ig_shortcode, repo_slug, sheet_url | Aside(기획), Claude(제작), Buffer 동기화(예약·발행) |
| `content_events` | item_id, stage(기획·대본승인·시트·그림·그림승인·클립·합성·큐·발행·보류), at, by, note | 단계 바뀔 때마다 |
| `post_metrics` | item_id, captured_at, views, reach, likes, comments, shares, saves, follows, avg_watch_sec, source(buffer·threads_api·ig_web·capture) | 수집기 (시계열로 쌓음) |
| `account_daily` | date, channel, followers, profile_visits, link_taps, views, viewers, source | Aside(인스타 웹), Threads API, 캡처 |
| `approvals` | item_id, kind(원고·대사·그림·게시), requested_at, decided_at, decision, by | Aside, Claude |
| `benchmarks` | account, shortcode, views, sec, band, topic, tier, captured_at | Aside 주간 루틴 |
| 뷰 `funnel_by_source` | 날짜·source별 방문→시작→Q1→Q10→결제창→결제 | 기존 이벤트 표에서 계산 |

## 4. 화면 (탭)
1. **캘린더**: 주/월 보기, 채널별 색, 예약(점선)·발행(실선)·보류. 같은 날 v1/v2·A/B 짝 표시.
2. **파이프라인**: 칸반 (기획 → 대본승인 → 시트 → 그림 → 그림승인 → 클립 → 합성 → 큐 → 발행). 칸마다 담당(Aside/Claude/사용자)과 막힌 시간.
3. **승인 대기**: 사용자가 눌러야 하는 것만 모음 (원고 승인, 그림 승인, Buffer 발행 버튼).
4. **성과**: 편별 표 (본 사람 기준 공유율·저장률·팔로우율), 채널 합계, 지난주 대비.
5. **퍼널**: 릴스 조회 → 프로필 방문 → 링크 탭 → 사이트 방문(igbio) → 시작 → Q10 → 결제창 → 결제. 단계별 전환율, 런칭 주 일별.
6. **실험**: v1 vs v2, 엔딩 A vs B, 띠 형식. 표본 수와 함께.
7. **벤치마크**: 두 계정 상위 편 이번 주.

## 5. "실시간"의 현실
- 제품 퍼널, 파이프라인 단계, Buffer 예약 변경: 수 초~15분.
- 편별 지표: Buffer가 플랫폼에서 받아오는 주기(수 시간)를 따른다.
- 인스타 프로필 방문·팔로우: 웹 인사이트를 Aside가 하루 1~2회. 링크 탭·시청 곡선은 앱 캡처라 수동.
- 스레드: 지금처럼 웹 예약이면 예약 목록은 Aside 장부가 진실. 스레드를 Buffer로 옮기면 캘린더가 한 군데가 된다(단 Buffer 새 요금제 필요, 무료 요금제는 이어쓰기 체인 예약이 한 번에 하나로 제한).

## 6. 단계별 구축

| 단계 | 기간 | 누가 | 결과 |
|---|---|---|---|
| 0. 임시 현황판 | 런칭 주 | Aside | 이미 매일 22:10 갱신되는 노션 «Little Tale 운영판»(littletale-ops)에 제작 파이프라인·실험·제품 퍼널을 추가해 하나로 쓴다. `현황판.html`은 1단계 화면의 시안(14일 캘린더·퍼널·실험·파이프라인) |
| 1. 허브와 Buffer 동기화 | 런칭 후 1주 | Claude (wonder-words-ai + 마케팅 레포) | `mkt` 스키마, `ingest` 함수, Buffer 15분 동기화, `/admin` 마케팅 탭(캘린더·파이프라인·성과) |
| 2. 퍼널·승인·실험 탭 | +1주 | Claude | 제품 이벤트 조인, Aside/Claude가 단계·승인 기록, 실험 비교 |
| 3. 스레드 통합 | 결정 후 | 사용자 결정 + Claude | 스레드를 Buffer로 옮기거나 Threads API 토큰 발급 |

## 7. 결정이 필요한 것
1. 화면을 `/admin` 안에 둘지, 마케팅 전용 페이지를 따로 둘지 (권장: `/admin` 탭).
2. 스레드 예약은 Buffer로 옮기기로 결정(2026-10-06). 스레드 세션이 Buffer 스레드 채널을 @littletale.kids로 재연결 중.
3. 런칭 주에는 0단계 임시판으로 버티고, 1단계 구축은 런칭 뒤에 할지 (권장: 런칭 주에 레포를 크게 건드리지 않는다).
