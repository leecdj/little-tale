# 2026-10-21 — 기질 리포트 스모크 Edge 5종 배포·실측 (pivot)

PR #1914 머지(`d78d898`). 편집장 로컬 CLI로 Edge 5종 배포(`confirm-payment` · `create-payment-order` ·
`parenting-test-stats` · `toss-webhook` · `track-funnel`) — 업로드 목록에 `_shared/pricing.ts`·`_shared/clientFunnelStages.ts`
확인(신코드). 이 컨테이너는 `SUPABASE_ACCESS_TOKEN` 없음 + `api.supabase.com` 네트워크 차단이라 AI 직접 배포 불가 —
환경 설정(시크릿·허용 도메인)이 다음 세션의 선행 조건.

실측(anon 키 `apikey` 헤더만 — 새 형식 키는 JWT 가 아니라 `Authorization: Bearer` 에 넣으면 401 `Invalid JWT`):
`track-funnel` `creport_view` → **200**(배포 전 400 unknown stage) · `parenting-test-stats` `{kind:"creport"}` → `{"counts":{},"total":0}` ·
`{kind:"x"}` → **400**. `confirm-payment` 응답 `productKey` 는 결제가 있어야 보여 PLAYTEST 💳 에서 확인.
