> 🔴 **받은 문서다 — 우리가 쓴 설계서가 아니다.** Aside(마케팅 비서)가 2026-10-06에 R2 공개
> 버킷으로 넘긴 인계본 v2를 **그대로** 보관한다. 원본 주소는 삭제 예정이라(요청받음) 이 사본이
> 유일본이 된다. 내용을 고치지 말 것 — 우리 판단은 아래 「받는 쪽 메모」에 덧붙인다.
>
> **이 문서가 [`2026-10-06-mkt-dashboard-design.md`](2026-10-06-mkt-dashboard-design.md)(10/5 설계서)를 대체한다.**
> **착수 시점: 2026-10-14 이후**(편집장 지시 — 런칭 주에는 레포를 크게 안 건드린다).
> 함께 받은 파일: [`2026-10-06-mkt-admin-v2-assets/`](2026-10-06-mkt-admin-v2-assets/)
> (`build_dashboard.mjs` · `dashboard.css` · `dashboard.json` · `tests.json` — 데이터는 10/6 스냅샷).

## 받는 쪽 메모 (제품 레포 Claude, 2026-10-06)

- **비밀값 스캔 완료 — 0건.** 받은 5개 파일 전수(키·토큰·Bearer·service_role 패턴) 확인. `.mjs`·`.css`에
  외부 호출(fetch/XHR/import url/@import) **0건** — 정적 생성기다. `BUFFER_API_KEY`는 **마케팅 레포**에
  있다는 언급만 있다.
- **v1에서 줄어든 것**: 표 6개→4개, 15분 실시간→하루 1~2번, 탭 7개→3개. v1 메모에 적은 「스레드도
  Buffer 한 곳에서 읽으면 된다」는 v2 3절에 반영돼 있다.
- **겹치는 것 하나 (그대로 유효)** — 2절의 「퍼널·결제는 새로 저장하지 않고 기존 표에서 읽는다」는 우리
  쪽 ADR-0065(`payment_orders.funnel_source` + 확정 경로 둘의 퍼널 축)와 정확히 맞물린다. 착수할 때
  [`docs/decisions/0065-the-payment-carries-its-source.md`](../../decisions/0065-the-payment-carries-its-source.md)를
  먼저 읽을 것 — 2절의 `src` 목록(igbio·igdm·threads·metaa~metad)의 **권위는 코드**
  (`supabase/functions/_shared/clientFunnelStages.ts`)다.
- **주의 (v1과 동일)**: `mkt` 스키마를 새로 만든다. 기존 `funnel_events`·`payment_orders`와 같은 DB라,
  표를 늘리기 전에 뜻이 겹치지 않는지 대조해야 한다 — 같은 숫자를 두 곳에서 세면 갈린다. 2절이
  「매출·결제는 재집계하지 않는다」로 못박은 게 이 위험을 대부분 막는다.
- **ingest 비밀 헤더**(3절)는 Edge Function secret으로 들어간다 — 레포·문서에 적지 않는다.

---

# /admin 마케팅 탭 구현 명세 v2 (2026-10-06, 10/14 착수)

이 문서가 10/5 «마케팅 현황판 설계»를 대체한다. 바뀐 점: 표 6개 → 4개, 15분 실시간 → 하루 1~2번, 탭 7개 → 3개(+기존 계기판).

## 1. 화면 (탭 3개 + 기존)

| 탭 | 내용 | 기준 화면 |
|---|---|---|
| 오늘 | 지금 할 일 하나(크게) · 숫자 4개 · 매출 목표 바(누적/목표, 오늘까지 필요, 차이, 하루 필요) · 오늘 할 일 · 이번 주 · 반복 리듬 · 받은함 | 시안 `워크대시보드.html` 상단 |
| 캘린더 | 주간 보드(요일 칸, 릴스는 표지+상단 띠 문구, 카드는 표지+제목, 상태 칩 4개) · 광고 기간 막대 · 인스타 피드 미리보기(고정+예약+발행 12칸) | 같은 파일 중단 |
| 주간 리뷰 | 테스트 보드(준비·진행·판정 보류·끝·대기) · T2 광고 표(안별 광고비·클릭·방문·시작·시작당·결제·결제당) · 잘 된 편/못 된 편 표 + 다음 주 한 줄 | 같은 파일 하단 |
| 계기판 | 지금 그대로 (제품 숫자) | 기존 |

- 시안은 정적 HTML이고, 같은 화면을 만드는 생성기·CSS·데이터 예시를 같이 넘긴다(아래 5절). 레이아웃·문구는 시안을 따르면 된다.
- 휴대폰 폭에서 한 줄로 쌓인다(시안 CSS의 860px 분기 그대로).

## 2. 데이터 (표 4개, mkt 스키마)

| 표 | 칸 | 누가 쓰나 |
|---|---|---|
| `mkt.items` (콘텐츠 한 칸) | id, date, time, kind(reel·card·threads·event), title(릴스는 상단 띠 문구 그대로), ep, format_tag(v1 · A 등), status(plan·make·sched·done), cover_url, buffer_post_id, src | Buffer 동기화(예약·발행·표지), 마케팅 Claude(띠 문구·EP·형식, 편 폴더 storyboard.json `meta.hook`·`meta.ep`) |
| `mkt.tasks` (할 일) | id, title, sub, due_label, owner(user·aside), status(open·done), sort, is_focus | Aside(ingest), 사용자(체크) |
| `mkt.daily` (날짜별 숫자, 키-값) | date, key, value, source | Aside(인스타 웹 인사이트: followers·profile_visits·viewers / 광고 관리자: ad.metaa.spend·ad.metaa.clicks …) |
| `mkt.tests` (성장 테스트 장부) | id, stage, name, hypothesis, metric, rule, start, owner, status, result | Aside(ingest). 형식은 `tests.json` 그대로 |

- 매출·결제·출처별 방문·시작은 **새로 저장하지 않는다.** 기존 퍼널·결제 표에서 계기판과 같은 쿼리로 읽는다(`src` = igbio·igdm·threads·metaa~metad 등).
- 매출 목표: 5,000,000원 / 2026-10-07~11-06. 하루 필요 = 목표 ÷ 31, 오늘까지 필요 = 하루 필요 × 경과일(10/7을 1일째로).

## 3. 넣는 길

- `ingest` Edge Function 하나: 비밀 헤더 + JSON(`{table, rows}`), upsert. Aside와 마케팅 Claude가 쓴다.
- Buffer 동기화: 하루 2번(07:00, 19:00 KST) pg_cron. 인스타·스레드 채널의 예약·발행 글 → `mkt.items` (status, time, cover_url). 띠 문구·EP는 덮어쓰지 않는다(마케팅 Claude 값 우선).
- 실시간 구독 없음. 화면은 열 때 읽는다.

## 4. 순서

1. 오늘 탭 (focus·숫자·목표 바·할 일) + `mkt.tasks`·`mkt.daily` + ingest
2. 캘린더 탭 + Buffer 동기화 + `mkt.items`
3. 주간 리뷰 탭 + `mkt.tests` + T2 광고 표(daily의 ad.* 키 + 퍼널 src 조인)
4. 피드 미리보기 (items 중 인스타 최신 12칸, 고정 2칸은 수동 플래그)

## 5. 함께 넘기는 파일
- `build_dashboard.mjs` 정적 생성기 (화면 구조·계산식의 기준)
- `dashboard.css` 시안 스타일
- `dashboard.json` 데이터 예시 (10/6 실제값)
- `tests.json` 테스트 장부 예시

## 6. 하지 않는 것
- 15분 동기화, 실시간 구독, 제작 단계 칸반 9칸, 편별 차트 4종(주간 리뷰 표로 대체), 마케팅 쪽 매출 재집계.
