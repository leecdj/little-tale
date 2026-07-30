# 2026-07-30 — 결제 퍼널 계측 3단 (conversion)

PR #649 머지(타 세션 작업 — 이 항목을 BACKLOG에 올린 세션이 실측으로 완료를 확인하고 기록).

`funnel_events`에 `paywall_shown` · `account_created` · `payment_started` 3단이 배선됐다
(`src/lib/funnelClient.ts` ClientFunnelStage + `PreviewStory.tsx` 3개 호출부).

**왜 중요한가**: 이전엔 chat_qN·teaser·payment_confirmed만 있어서 **결제 직전 가입 벽
(익명이면 이메일+비밀번호 강제)이 전환을 얼마나 잡아먹는지 숫자가 존재하지 않았다**.
`account_created / paywall_shown` 통과율이 "가입 벽을 결제 뒤로 옮길지"(게스트 체크아웃) 결정의
전제 조건이다 — 전략 검토(2026-07-30)의 결론이 "그 결정은 이 수치 없이는 근거 없이 내리는 것".

**다음**: 며칠 데이터가 쌓이면 통과율을 읽고 결제/계정 flow 재설계 결정으로 넘어간다.
