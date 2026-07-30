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

---

## 🔴 설계검토 반영 (2026-07-30 2차) — 초안의 두 축이 반박됐다

검토가 **심각 6 · 경고 10건**을 냈고, 재검증 결과 초안의 **인증 방식과 storage A안이 둘 다 그대로는 안 된다**. 아래가 갱신된 방향이며, 위 초안 §흐름·§미결은 **이 절에 의해 대체된다**.

### R-1. 인증을 ⓑ(비밀번호 프록시)에서 **ⓐ 단기 클레임 토큰**으로 바꾼다

Edge가 `signInWithPassword`를 대신 호출하면 GoTrue가 보는 IP가 **Edge egress**라 레이트리밋 축이 붕괴한다 — 전 사용자가 한 버킷을 공유해 한 명이 태우면 정상 로그인이 전면 차단되거나(a), 내부 취급이라 사실상 무제한이 되어(b) **리밋 없는 패스워드 오라클 프록시**가 된다. 이 리포의 리밋 자산(`_shared/rateLimit.ts`)은 이 함수의 소비부가 아니라 남는 방어가 0이다.

**ⓐ는 이 문제를 통째로 없앤다** — 로그인은 브라우저가 GoTrue에 직접 하므로 IP축 리밋이 정상 작동하고, 서버는 비밀번호를 만지지 않는다. 흐름: 익명 세션이 살아 있을 때 Edge가 **단기 클레임 토큰**(수명 짧게, story 1건에 바인딩) 발급 → 브라우저가 직접 로그인 → 그 토큰으로 승계 요청. 대가는 토큰 수명·저장 설계 1건뿐이다.

### R-2. storage: **복사는 하되 옛 파일을 이번 릴리스에서 지우지 않는다**

A안(복사 → URL 재작성 → 옛 파일 삭제)은 **결정론적으로 깨진다.** 승계가 `stories.pages`의 URL을 새 경로로 바꿔도, 사용자가 결제 버튼을 누르는 순간 `backupPagesBeforeCheckout`이 **클라 인메모리의 옛 URL**을 그대로 다시 써넣고(`serializePagesForDb`), `merge_story_pages`는 incoming이 이긴다. `cover_image_url`도 같은 함수가 옛 경로로 덮는다. 옛 파일을 지운 뒤라면 결과는 **돈 낸 책의 앞 4장과 책장 표지가 404** — 고아를 없애려던 안이 깨진 책을 만든다.

또 `{anonUid}/{storyId}/` 프리픽스가 전부가 아니다. 티저 표지·시각앵커는 dbStoryId가 없던 시점엔 `{anonUid}/{portraitUuid}/`에 있고, 캐릭터 초상은 `character-portraits/{anonUid}/{characterUuid}/`로 storyId 매핑 자체가 없다 → **A를 해도 "고아 0"은 성립하지 않는다.**

**갱신 방향**: ①옛 URL을 유효하게 남긴다(삭제 없음) → 깨진 책 위험 소멸, one-way 등급 하락 ②이전 소유 uid를 row에 기록한다(B안의 컬럼) → 삭제 계획이 두 프리픽스를 계산할 수 있고 **CS·역이전·감사의 유일한 흔적**이 생긴다. 즉 **A와 B는 배타가 아니다** — "B의 컬럼 + 복사(삭제는 나중)"가 최소 안전 조합이다.

### R-3. 멱등성과 단일 UPDATE — 둘 다 없으면 계약이 무효다

- **멱등**: DB 이전이 성공했는데 응답이 유실되면, 재시도는 "소스 소유" 검증에서 404로 탈락한다. 계약 4가 "승계 실패 시 결제 금지"이므로 **전부 성공한 사용자가 영구히 결제 못 하는 화면에 갇힌다** — 고치려던 P0-1과 글자 그대로 같은 상태를, 이번엔 우리가 만들어서. → **"이미 타깃 소유면 성공"** 분기 필수.
- **단일 문장**: 검증과 UPDATE가 나뉘면 그 사이에 `confirm-payment`가 paid를 찍어 **결제된 책이 이전될 수 있다**(계약 1이 막겠다던 바로 그것). → `update … where id=? and payment_status='unpaid' and status='in-progress' and child_profile_id = any(<소스>) returning id` **한 문장 + 0행이면 실패 보고**.
- **폴백 명시**: 승계는 됐는데 세션 전환이 실패한 상태에서는 "로그인 후 이 화면으로 돌아오기"가 실제로 동작하는 복구 경로다(그때는 이미 타깃 소유라 404가 안 난다). 계약 4에 이 탈출구를 명시한다.

### R-4. 타깃 프로필 선택 규칙을 못박는다

`setSession`은 `onAuthStateChange`를 깨우고 `useAuth`가 `ensureChildProfileForCurrentUser()`를 부르는데, 그 함수는 **created_at 오름차순 첫 프로필**을 localStorage에 적재한다. 서버가 다른 프로필을 골랐으면 **결제는 성공하는데 책장에서는 안 보인다**(`resolveOwnedStoryId`는 프로필 전체를 보지만 `MyLibrary`는 단일 프로필로 조회) → P0-3 재발. → 서버가 고른 프로필 id를 **응답에 실어** 클라가 그것으로 localStorage를 덮는다. 타깃에 프로필이 0행이면 서버가 만든다.

### R-5. 계약 보강 (초안 §계약을 갱신)

- **6′(약관)**: "덮어쓰지 않는다"로는 부족하다. ⓐ 승계 경로는 `handleAccountSubmit`의 `recordTermsAgreement()` 꼬리를 **타지 않는다** ⓑ `setSession` **이후에** `hasAgreedToCurrentTerms()`를 재조회해 `requiresConsent`를 다시 계산한다(그 함수는 `getUser()` 기준이라 setSession 전에 부르면 익명 → 무조건 false → 재동의 강요).
- **7′(주문 원장)**: "승계 → 주문 생성" 순서만으로는 안 닫힌다. **승계 전에 이미 만들어진 pending 주문**(익명 user_id)이 있으면 `create-payment-order`의 재사용 조회에 안 걸리고 `confirm-payment`는 user_id 불일치로 404를 준다. → 승계 시 그 story의 pending 주문 user_id도 함께 이전하거나 무효화한다.
- **9(신규)**: 승계로 이전되는 것은 금전 가치만이 아니다 — `messages`(아이 발화 원문)·`character_data`(아이 이름)가 함께 옮겨진다. `unpaid` 제한은 **금전 가치만 낮추고 아동 PII·파괴성은 그대로**다. 익명 JWT 탈취(공유 기기·가족 단말) 시 공격자는 자기 계정 비번만으로 피해자 진행분을 가져가고 **피해자는 동시에 잃는다**(익명이라 복구 0). 클레임 토큰의 수명을 짧게 두는 이유가 여기 있다.

### R-6. 착수 전 선행 실측 2건 (하나는 이 설계를 불필요하게 만들 수도)

1. **`stories` UPDATE 정책의 `WITH CHECK`** — `child_profile_id`가 클라 GRANT 화이트리스트에 있어(`20260711000000…sql:15`) 남는 방어는 RLS뿐이다. 감사는 "USING이 WITH CHECK로 재사용된다"는 이유로 홀 주장을 철회했으나 **프로덕션 미확인**이다. 홀이 있으면 이 Edge는 과잉이고(대신 훨씬 큰 보안 사고가 열려 있는 것), 없으면 필수다.
   `select policyname, cmd, qual, with_check from pg_policies where schemaname='public' and tablename='stories';`
2. ✅ **완료(2026-07-30 AI 실측)** — 프로덕션 GoTrue에 익명 세션 2개로 직접 쳤다(익명 A를 테스트 이메일로 업그레이드 → 익명 B가 같은 이메일 시도):

   ```
   PUT /auth/v1/user   → HTTP 422
   {"code":422,"error_code":"email_exists",
    "msg":"A user with this email address has already been registered"}
   ```

   **열거 방지로 숨기지 않고 명확히 거부한다.** `msg`에 `already`·`registered`·`exists` 세 단어가 모두 있어 코드의 `/already|registered|exists/i`에 확실히 걸린다(supabase-js는 이 `msg`를 `error.message`로 노출). 즉 **이 설계의 전제가 성립하고, "지금도 익명 상태로 결제가 성사된다"는 우려는 기각된다.**

   ⚠️ 다만 이 매칭은 **영문 메시지 문자열 의존**이다 — GoTrue가 문구를 바꾸면 조용히 깨진다. 구현 시 `error_code === 'email_exists'`를 **1차 판정**으로 쓰고 문자열은 폴백으로 내린다(에러 코드가 계약이고 문구는 아니다).

   테스트 잔여물: `auth.users` 3행(이메일 계정 1 + 익명 2) + 연쇄 `profiles`·`child_profiles`. 정리 루틴이 없어(감사 §B P1-3) 남아 있다 — 대시보드 Authentication > Users에서 `lt-duptest-`로 검색해 삭제하면 CASCADE로 함께 지워진다.

### R-7. 이 설계와 별개로 발견된 라이브 결함 (분리 처리)

`PreviewStory.tsx:1222`가 `useAuth`의 `loading`을 쓰지 않는다. `user`가 아직 null인 동안 `isAnonymous=false`라 `openPayModal`이 **계정 스텝을 건너뛰고 checkout으로 직행**한다. `/preview/:id` 직행(결제 복귀·공유 링크·북마크) 직후 CTA를 누르면 도달하는 좁은 창이고, 결과는 **익명 상태 결제** — one-way다. 승계와 무관하므로 **별도 브랜치**로 고친다(감사 문제 목록에 편입).

---

## 미결 — storage 이관 (초안 · R-2가 대체)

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
