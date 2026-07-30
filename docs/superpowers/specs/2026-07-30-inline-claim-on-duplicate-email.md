# 결제 화면 인라인 승계 (B2) — 설계안

> 상태: **설계 검토 대기**(구현 전). 결정 = [ADR-0024](../../decisions/0024-ownership-continuity-before-payment-wall.md) · 진단 = [감사 §B P0-1](../../audits/2026-07-30-payment-account-flow.md)
> 편집장 선택(2026-07-30): **"좁게 — 그 화면에서 바로 처리"**. 전면 승계는 나중에 이 위에 얹는다.

## 목표 · 성공기준

**목표**: 두 번째 책을 사려는 기존 고객이 결제를 완료할 수 있게 한다.
**성공기준**: 기존 계정 이메일로 2권째 결제 시도 → 404("주문을 만들지 못했어요") 대신 **결제 완료**. 무료 구간·첫 구매·기존 로그인 유저 경로는 **회귀 0**.

## 지금 막히는 지점 (재확인)

`PreviewStory.tsx`의 중복 이메일 분기가 사용자를 `/login`으로 내보낸다. 로그인하면 `auth.uid()`가 바뀌는데 `sessionStorage.dbStoryId`는 익명 소유 row를 가리켜 `resolveOwnedStoryId`가 **404**를 준다. 되돌아올 방법이 없다.

## 왜 "좁게"가 구조적으로 유리한가

전면 승계(로그인 후 승계)의 최대 난제는 **인가 증명**이다 — `signInWithPassword` 시점에 익명 세션이 이미 사라져, 남는 입력이 localStorage의 UUID뿐이고 그건 bearer 토큰이 된다(설계검토 위험 1).

**결제 화면 인라인은 그 문제를 피한다.** 아직 로그인 전이라 **익명 세션이 살아 있고**, 같은 요청에 타깃 계정 자격증명도 함께 들어온다. 서버가 **양쪽을 동시에 쥔 상태**에서 이전할 수 있다 — UUID 소지가 아니라 *두 자격증명의 동시 제시*가 인가 근거다.

## 흐름

```
[결제 시트 · account 스텝]  이메일 + 비밀번호 입력
   └ updateUser 중복 실패 감지 (기존 코드)
        ↓  (내보내지 않는다)
   "이미 가입된 계정이에요. 비밀번호를 넣으면 이어서 결제할게요"
   비밀번호 1칸 + [이어서 결제하기]
        ↓
   Edge: claim-story-on-signin   (verify_jwt=true — 익명 JWT로 호출)
     1. 익명 JWT → getUser  ......................... 소스 소유 증명
     2. 이메일+비번 → signInWithPassword(anon key) ... 타깃 소유 증명
     3. 대상 검증: story가 소스 프로필 소유 + status='in-progress' + payment_status='unpaid'
     4. service role: stories.child_profile_id → 타깃 프로필
     5. storage 이관(아래) → 6. 타깃 세션 반환
        ↓
   클라: setSession(반환 세션) → 결제 계속 (payStep='checkout')
```

## 계약 (지켜야 할 것)

1. **승계 대상은 `unpaid` + `in-progress`로 제한한다.** 결제된 책은 절대 이전 대상이 아니다 — 탈취 가치를 "미결제 진행분"으로 떨어뜨린다. B2가 덮는 실사용 동선은 전부 이 조건 안에 있다.
2. **한 요청에 두 자격증명.** 익명 JWT 없이 UUID만으로는 호출이 성립하지 않아야 한다.
3. **1건만.** `sessionStorage.dbStoryId`가 가리키는 그 story 하나. 프로필 전체 일괄 이전 금지.
4. **실패는 결제를 막지 않는 방향으로 명확히**: 비밀번호 틀림 → 그 자리에서 재입력(화면 유지). 승계 실패 → 결제 진행 금지(잘못된 소유로 결제되면 더 나쁘다) + 명시적 안내.
5. **어른 확인 유지.** 이 경로는 2필드(이메일+비번)라 4필드가 겸하던 어른 확인이 약해진다(설계검토 위험 9) → **`ParentalGate`를 명시 배선**한다. `checkout` 스텝의 기존 게이트를 타게 두는 것으로 충분한지 확인 필요.
6. **약관 동의 시각을 덮어쓰지 않는다.** 기존 계정은 이미 동의 이력이 있다 — 로그인 성공 후 `hasAgreedToCurrentTerms()`를 재조회해 `requiresConsent`를 다시 계산한다. 지금 구조대로면 `recordTermsAgreement`가 **원 동의 시각을 now()로 갈아버린다**(설계검토 위험 7 — `legalConsent.ts`가 "분쟁 시 유일한 증거"라 부르는 값).
7. **순서 불변식: 승계 → 주문 생성.** `payment_orders.user_id`는 승계를 따라가지 않으므로(FK 없음), 주문 생성 후 승계가 끼면 `confirm-payment`의 userId 대조에서 그 결제가 거부된다(설계검토 위험 11).
8. **퍼널 계측 정합**: `account_created`는 신규 가입만 센다. 이 경로는 로그인이므로 **다른 단계**(`account_reclaimed` 등)를 쓰거나 세지 않는다 — 무심코 같은 단계를 쓰면 가입 전환율이 부풀려진다. `clientFunnelWiring.test.ts`가 발화 위치를 잠그고 있어 이 테스트도 함께 갱신된다.

## 미결 — storage 이관 (검토 요청 핵심)

승계는 `child_profile_id`만 옮기지만 파일 경로는 `{anonUid}/{storyId}/…`로 남는다. DELETE 정책이 `auth.uid() = foldername[1]`이라 새 소유자는 지울 수 없고, 삭제 계획은 프리픽스를 하나만 계산하므로 **"삭제됐다"고 말하면서 남는다**(ADR-0012 위반). PR#647 이후 이 프리픽스에는 무료 4장까지 들어 있다.

| 안 | 방법 | 장점 | 단점 |
|---|---|---|---|
| **A. 서버 복사 후 URL 갱신** | 승계 Edge가 service role로 파일을 `{targetUid}/{storyId}/`로 복사 → `stories.pages`의 URL 치환 → 옛 파일 삭제 | **고아 0.** 삭제 정직성 유지 | Edge에서 파일 I/O(4~6장, 무료 구간이라 소량). 부분 실패 시 롤백 설계 필요 |
| **B. `legacy_owner_uid` 컬럼** | 옛 uid를 row에 기록 → 삭제 계획이 두 프리픽스 계산 | 구현 단순, 파일 I/O 0 | 마이그레이션 필요(사용자 SQL). 삭제 계획·정책 양쪽 수정. 고아는 남되 추적 가능 |
| **C. 수용 + 정리 잡** | 아무것도 안 함 | 지금 0 | **ADR-0012 위반이 방치된다.** 정하지 않으면 이게 기본값 |

**권고 A** — 무료 구간이라 파일이 적고, 고아를 만들지 않는 유일한 안이다. 다만 부분 실패 시 "DB는 옮겨졌는데 파일은 안 옮겨진" 상태가 생기므로 **DB 이전을 파일 복사 성공 후에** 하고, 옛 파일 삭제는 마지막에(실패해도 무해한 순서) 한다.

## 회귀 시나리오 (구현 시 반드시 확인)

- 첫 구매(신규 이메일) — 기존 가입 경로 그대로
- 이미 로그인한 유저의 결제 — `account` 스텝 자체를 안 탐
- 비밀번호 오입력 3회 — 화면 유지, 책 유실 0
- 승계 후 결제 실패(카드 거절) — 책은 이미 새 계정 소유. 재시도 시 404 안 남
- 무료 구간(표지+4장) — 영향 0 (절대룰 #6)
- 승계 대상이 paid인 경우 — 거부되어야 함

## Blast radius

`PreviewStory.tsx`(account 스텝·handleAccountSubmit) · 신규 Edge `claim-story-on-signin` · `legalConsent.ts` 소비 방식 · `clientFunnelWiring.test.ts` · storage 정책(A안이면 복사 권한) · `payment_orders` 순서 불변식.
