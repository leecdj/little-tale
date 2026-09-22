---
adr: 0059
status: accepted
date: 2026-09-22
topic: security
---

<!-- 0058로 발행됐으나 병행 세션이 같은 번호(조판 ADR)를 먼저 실었다 — 0059로 재발행 (전례: ADR-0030 → #821) -->

# ADR-0059: is_admin() 이 서버 키(service_role)도 통과시킨다

## Context

마케팅 레포에서 **«운영실»**(1인 회사 운영 AI)을 만들고 있다. 매일 아침 예약 작업이
admin 집계 RPC 를 읽어 구글 시트에 적는 구조다.

그런데 service_role 키로 부르면 전부 막혔다. 실측 응답:

```json
{"code":"42501","details":null,"hint":null,"message":"forbidden"}
```

🔴 **message 가 literal `forbidden`** 이라 이건 Postgres 의 «permission denied for function»
(같은 42501)이 아니라 우리 `assert_admin()` 의 `RAISE EXCEPTION` 이다. 원인은
`is_admin()` 이 JWT 의 **email 클레임**만 보는데 service_role 토큰에는 그 클레임이 없는 것.
호출은 PostgREST 경유(`/rest/v1/rpc/`)라 `request.jwt.claims` 는 정상적으로 채워진다.

## Decision

`is_admin()` 에 OR 한 줄을 더해 JWT `role` 클레임이 `service_role` 이면 통과시킨다.
이메일 허용 목록은 **바이트 단위로 그대로** 둔다.

**방벽이 약해지지 않는 근거** (독립 검수로 전수 확인):
- 마이그레이션 전체에 `REVOKE ... FROM service_role` 이 **0건**이고, 설계 자체가
  「읽기 = service_role」로 적혀 있다. 집계가 읽는 테이블은 서버 키에 **이미 열려 있다.**
- `role='service_role'` 클레임이 붙는 경로는 프로젝트 JWT 시크릿 서명뿐이다 —
  레포에 JWT 발급 코드 0건, `set_config('request.jwt.claims',…)` 0건, 임의 RPC 프록시 0건.
  anon 은 `anon`, 로그인 사용자는 `authenticated`.
- 같은 신뢰 모델이 **이미 하중을 받고 있다**: `20260731100000_add_variation_seed_for_paywall.sql`
  이 `auth.role() IS DISTINCT FROM 'service_role'` 로 소유권 검증을 면제한다.
- `is_admin()` 의 호출자는 `assert_admin()` **하나뿐**이고, 이를 참조하는 **RLS 정책은 0건**이다.

🔴 **전제 — 앞으로 지켜야 하는 것:** 이 통과가 안전한 이유는 `assert_admin()` 뒤의
`admin_*` RPC **34개가 전부 STABLE(읽기 전용 집계)** 이기 때문이다. 쓰기 함수는 0개다.
**`assert_admin()` 을 부르는 VOLATILE 함수를 추가하지 마라** — 서버 키만으로 쓰기가 열린다.
필요하면 이 통과를 쓰지 말고 두 번째 관문을 세운다. (마이그레이션 주석에도 박아 뒀다.)

## Consequences

**좋은 것** — 운영실이 매출·유입원별 전환·재구매율을 사람 손 없이 매일 읽는다.
집계 로직이 DB 한 곳에 남아 «화면과 AI 답변이 다른 구간을 본다»가 안 생긴다.

**나쁜 것**
- 관문의 표면이 넓어졌다. 위 «전제»가 깨지면 위험이 실재한다 — 그래서 주석으로 못 박았다.
- `admin_user_stats` 는 `auth.users` 를 읽는데 그 스키마는 PostgREST 에 안 열려 있어
  「원본이 이미 열려 있다」 논리가 **문자 그대로는 이 한 테이블에 안 맞는다.** 다만 반환이
  집계뿐이고 서버 키는 GoTrue Admin API 로 같은 데이터를 이미 읽으므로 실질 권한 증가는 없다.
- DB 테스트가 레포에 0건이라 **기계가 이 회귀를 볼 자리가 없다.** 적용 후 실측으로 확인한다.

## Alternatives

**운영실이 원본 테이블을 직접 집계한다** — 같은 숫자가 두 곳에서 계산돼
`admin_range` 주석이 금지한 «화면과 AI 답변이 다른 구간»이 생긴다. 기각.

**전용 `is_admin_or_server()` 를 따로 만든다** — 표면은 더 좁지만 34개 RPC 를 전부 고쳐야 한다.
지금은 뒤가 전부 읽기 전용이라 값이 안 맞는다. 위 «전제»가 깨지는 날 이걸로 간다.
