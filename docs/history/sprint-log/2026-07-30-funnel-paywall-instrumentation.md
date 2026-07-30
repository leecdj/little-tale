# 2026-07-30 — 결제 퍼널 3단계 계측 개통 (payments/conversion)

PR [#649](https://github.com/leecdj/wonder-words-ai/pull/649) 머지·배포. 진단 = [결제×계정 flow 감사](../../audits/2026-07-30-payment-account-flow.md) §B P1-2.

**왜 중요한가**: 이전엔 `chat_qN`·`teaser`·`payment_confirmed`만 있어서 **결제 직전 가입 벽(익명이면 이메일+비밀번호 강제)이 전환을 얼마나 잡아먹는지 숫자가 존재하지 않았다.** `account_created / paywall_shown` 통과율이 "가입 벽을 결제 뒤로 옮길지"(게스트 체크아웃) 결정의 전제 조건이다 — 그 결정은 이 수치 없이는 근거 없이 내리는 것이라는 게 전략 검토의 결론이었다.

기존 단계는 전부 Edge가 자기 실행 중 `bumpFunnel`로 기록하는데, 이 3단계는 서버를 거치지 않아 같은 방식으로는 **원리적으로 관측 불가**였다 — 페이월 오픈은 클라 상태 변화일 뿐이고, 계정 생성은 `supabase.auth.updateUser` 직접 호출이며, **`payment_started`는 mock 모드에서 `create-payment-order`조차 호출되지 않는다**(그래서 Toss 분기 안에 두면 라이브 전까지 영원히 0).

그래서 `track-funnel` Edge를 신설했다(`verify_jwt=true` — 익명 세션도 JWT를 가지므로 정상 사용자는 전원 통과하고, 봇은 익명 세션 발급부터 해야 해서 오염 비용이 오른다). 허용 단계는 **서버가 소유하는 닫힌 목록**(`_shared/clientFunnelStages.ts`)이라 클라 문자열이 카운터 키가 되지 않는다. 클라 헬퍼(`src/lib/funnelClient.ts`)는 await 금지·실패 무시·세션 1회. **PII 0 유지** — 보내는 것은 단계 이름뿐이고 `user.id`는 스팸 상한 확인에만 쓴다(처리방침 "행태 추적 도구 미사용"과의 정합 근거이며 테스트가 강제).

**프로덕션 실측 (2026-07-30, 배포 후)**: 업로드 목록에 신규 `_shared/clientFunnelStages.ts` 확인 · 무인증 **401** · 허용 외 단계 **400** `{"error":"unknown stage"}` · 정상 **200** `{"ok":true}`.

**카운터 실증 (편집장 SQL)**: `paywall_shown 2 / account_created 1 / payment_started 1`.
AI 실측분은 `paywall_shown` 1건뿐이므로 **나머지는 실제 브라우저 행동으로 발화**했다 — 3단계 전부 코드가 아니라 실사용에서 확인됐다.

배선 가드 6종(3단계 전부 발화 · 클라↔서버 목록 일치 · 화이트리스트 경유 · `payment_started`가 Toss 분기 **밖** · PII 0). 마지막이 특히 중요하다 — 분기 안으로 들어가는 순간 mock 프로덕션에서 조용히 0이 되는데, 테스트가 없으면 그걸 알 방법이 없다.

⚠️ **해석 주의**: 카운터는 **일자×단계 합계**지 유니크 유저 수가 아니다. 클라가 세션당 1회로 거르지만 새 탭·새 세션은 다시 센다. 비율의 **추세**를 보는 용도이지 절대값이 아니다. `paywall_shown`은 "결제 모달 오픈" 기준이라 잠금 페이지에 도달만 하고 CTA를 안 누른 사람은 안 잡힌다(더 상위 퍼널은 별건).

**다음**: 며칠 데이터가 쌓이면 통과율을 읽고 가입 벽 위치 결정(flag+A/B)으로 넘어간다. 소유권 연속성 수정은 이 데이터를 기다리지 않는다([ADR-0024](../../decisions/0024-ownership-continuity-before-payment-wall.md)).
