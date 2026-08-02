# 2026-08-02 — 익명 제거의 선행 2개를 닫았다 (fix)

[ADR-0031](../../decisions/0031-anonymous-removed-db-single-source.md)이 "③-A 착수 전 반드시"로 건
선행 두 건을 닫고 배포·실측까지 끝냈다. **③-A 본체(익명 제거)는 이제 착수 가능하다.**

| 선행 | PR | 배포 | 실측 |
|---|---|---|---|
| 결제 대상 해석이 이미 산 책을 고르던 창 | #824 | confirm-payment v35 · create-payment-order v13 · generate-story-pages v159 | 3종 가드 응답 정상 |
| 로그인 전 퍼널 이벤트가 조용히 0이 되는 길 | #827 | track-funnel | 401 → **400 unknown stage** |

## 선행 ① — 결제 대상 해석 (감사 ②-3 위험 1위)

`storyId` 없이 "최신 in-progress row"를 고르는 폴백이 `status`만 필터하고 **`payment_status`를
보지 않았다.** paid + in-progress(= 결제 후 배달 중인 **정상 상태**)가 결제 대상 후보로 섞였다.
`confirm-payment`의 mock 분기는 `TOSS_SECRET_KEY` 부재로 **현 프로덕션 경로**이고, Toss 복귀
새 탭에선 `sessionStorage`가 비어 클라가 `storyId`를 못 싣는다 — **돈은 A에 냈는데 B가 paid로
마킹되는 창.**

일괄 `unpaid` 필터는 **틀린 해법**이었다. `generate-story-pages`는 유료 본문 배달 게이트라
오히려 paid row를 찾아야 하고, 한쪽에 맞추면 반대쪽이 조용히 깨진다. 그래서 판정을 함수가 아니라
**호출부의 선언**으로 옮겼다(`fallbackPaymentStatus` **필수** 인자 — 새 호출부가 생기면 컴파일러가
선택을 강제한다).

- `create-payment-order` → `unpaid` · `confirm-payment` mock → `unpaid`
- `generate-story-pages` → **`any`**(일부러 안 좁힘). `paid`로 좁히면 미결제 책이 폴백 후보에서
  사라져 `404`가 나가는데, 그 자리의 올바른 응답은 **`402` 페이월**이다. 좁히는 순간 페이월이
  404가 된다.

`storyId` 경로는 종전대로 **소유권만** 본다 — 여기서 결제 여부까지 막으면
`create-payment-order`의 **409 `already_paid`가 도달 불가**가 되어 이중과금 가드가 죽는다.

이 파일은 **테스트가 0건이었다.** 6건 신설 — 쿼리빌더 최소 재현으로 `.eq()` 필터가 실제 적용되는지
확인하고, **음성 대조**(`any`면 paid가 뽑힌다)로 "unpaid 테스트가 필터 때문에 통과했음"을 증명한다.

## 선행 ② — 로그인 전 퍼널

`track-funnel`이 유저 세션을 요구했고 `funnelClient`는 세션을 최대 5초 기다렸다가 **안 서면 버렸다.**
전제는 "익명 세션도 JWT를 가지므로 정상 사용자는 전원 통과"였는데, 익명을 없애면 그게 무너진다 →
`landing_view`(**분모**)·`story_start_clicked`·`chat_gate_blocked`(**게이트가 만드는 이탈**)가
통째로 0. 같은 파일 주석이 이미 한 번 겪고 적어 둔 실패다 — *"분모를 만들려다 분모만 없는 상태"*.

**실측이 수정 범위를 줄였다.** 에러 *형식*으로 두 게이트를 갈랐다:

| 요청 | 응답 | 게이트 |
|---|---|---|
| publishable key만 | `{"error":"unauthorized"}` | **함수 자체**(플랫폼 통과) |
| 키 없음 | `{"code":"UNAUTHORIZED_NO_AUTH_HEADER"}` | **플랫폼** |

즉 `verify_jwt=true`는 publishable key만으로 통과 → **`config.toml`을 내릴 필요가 없었다.**
ADR이 예상한 "verify_jwt를 false로"보다 안전하다(키 없는 인터넷 전체는 여전히 플랫폼이 막는다).

`getUser()` 요구를 `enforceRateLimit("funnel")`로 대체했다. 세션 있으면 계정 축, 없으면 IP 축으로
자동 분기. 한도는 이미지(`{3000,90,60}`)보다 한 자릿수 느슨한 `{50000,300,1000}` — 원가가 카운터
증가 1회뿐이라 조이면 막는 건 봇이 아니라 **CGNAT 뒤 정직한 트래픽의 통계**다.

**방문자 식별자는 도입하지 않았다.** ADR 초안엔 있었으나, 이 카운터는 유니크 유저 수가 아니라
일자×단계 합계라 불필요하고 심는 순간 PII 0 계약과 처리방침 "행태 추적 도구 미사용"이 깨진다.
**세는 데 필요 없는 것은 받지 않는다.**

## 검증 설계 — 카운터를 오염시키지 않는 프로브

배포 후 확인에 **잘못된 stage**를 썼다. 인증이 뚫렸으면 화이트리스트가 거부해 `400 unknown stage`가
나오고, `bumpFunnel`에는 닿지 않는다 — **관측이 대상을 바꾸지 않는다.**

400이 나온 것 자체가 **레이트리밋 통과의 증거**이기도 하다(코드 순서상 레이트리밋이 화이트리스트보다
먼저 돌고, RPC가 실패했다면 `503 RATE_LIMIT_UNAVAILABLE`이었다). 프로브 하나가 세 가지를 동시에
증명했다: 유저 요구 제거 · 레이트리밋 동작 · 화이트리스트 생존.

## 잠금 계약을 함께 뒤집었다

옛 계약이 새 동작을 막고 있었다 — 근거를 각 자리에 남겼다:
`"getUser() 존재"` → `"enforceRateLimit 존재"`(계약은 유저 확인이 아니라 **무제한 증가 차단**이었다) ·
`"onAuthStateChange 존재"` → 되돌리기 계약만 유지. 그리고 되돌림을 막는 **가드 2개 신설**.

`launchCriticalGuards` 위험5(rejection 처리)가 걸렸을 때는 **가드를 약화시키지 않고 코드를
`.catch()` 형태로 맞췄다** — 계약은 지키고 있었고 형태만 안 맞았다.

## 곁가지로 드러난 것

작업 중 **ADR 번호가 두 번 중복**돼 있었다(0030 ×2, 0018 ×2). `docs-lint`가 못 잡은 이유는
`new Map(adrs.map(a => [a.fm.adr, a]))`가 같은 키를 조용히 덮어써서다. 중복 검사를 추가하자
잠자던 0018 충돌이 즉시 나왔다(#821). 재발행 기준은 생성 순서가 아니라 **참조 수**로 잡았다.

같은 PR에서 **고아 커밋 7번째**와 그 방어의 맹점도 기록했다 — `block-merged-branch-push` 훅은
설계상 네트워크 호출 0(로컬 ref 비교)이라 **로컬 `origin/main`이 낡으면 위음성**이 된다.
게이트에 "푸시 전 `git fetch origin main`"을 추가했고, 이후 작업은 그 절차를 따랐다
(실제로 작업 중 main이 4번 움직여 매번 리베이스·재검증했다).

## 다음

**③-A 본체** — `useAnonAuth` 폐지 · 이메일 가입 `signUp` 전환(⚠️ `emailSignupWiring.test.ts:26-30`이
"`signUp` 쓰면 실패"를 계약으로 잠가 둬 함께 뒤집어야 함) · `isAnonymous` 분기 정리 ·
게이트 플래그 분기 제거 · 책장 DB 단일 소스. **맨 끝에 사람 1건**: 코드 배포 **후** 대시보드에서
Anonymous sign-ins 끄기(`anonymous_users: true` 실측 — 순서를 뒤집으면 롤백 창이 사라진다).
