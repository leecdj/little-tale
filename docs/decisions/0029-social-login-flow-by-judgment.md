---
adr: 0029
status: accepted
date: 2026-08-01
topic: auth
supersedes:
superseded-by:
---

# ADR-0029: 소셜 로그인은 `linkIdentity` 고정이 아니라 **잃을 것이 있는가**로 판정한다

## Context

ADR-0026이 채팅 진입 로그인을 세우면서, 로그인 화면의 카카오·구글을 **`linkIdentity` 고정**으로
배선했다. 근거는 옳았다 — `signInWithOAuth`는 익명 세션을 교체하므로 만들던 책이 남의 것이 된다.
그 규칙은 `kakaoLoginWiring.test.ts`·`googleLoginWiring.test.ts`가 "signInWithOAuth 사용 금지"로
하드 강제했다.

**틀린 것은 그 규칙을 로그인 화면에까지 무조건 건 것이다.**

`linkIdentity`의 의미는 "현재 유저에게 이 소셜을 **새로** 붙여라"다. GoTrue
(`internal/api/identity.go`, `linkIdentityToUser`)는 그 identity가 이미 존재하면 무조건 거절한다:

```go
if identity != nil {
    return nil, apierrors.NewUnprocessableEntityError(
        apierrors.ErrorCodeIdentityAlreadyExists, "Identity is already linked to another user")
}
```

즉 **한 번이라도 그 소셜로 가입한 사람은 소셜로 다시 로그인할 수 없다.** 소셜 가입자는
비밀번호가 없어 이메일 경로도 막혀 있으므로 **완전 잠김**이다.

거절은 OAuth 왕복 **뒤 서버 콜백**에서 나므로 클라이언트의 `linkErr`로는 잡히지 않는다 —
`classifyLinkError`가 `already_linked_elsewhere`를 잡아준다는 전제는 사실과 다르다(그 경로로는
리다이렉트 전 즉시 실패만 온다). GoTrue는 실패를 `redirect_to`(없으면 **Site URL**)에 쿼리와
프래그먼트 **양쪽**으로 실어 되돌린다(`redirectErrors`). 앱에는 그 파라미터를 읽는 코드가
**0줄**이었다.

2026-08-01 프로덕션 실측 착지 주소(사용자 제보):

```
https://littletale.co.kr/?error=server_error&error_code=identity_already_exists
  &error_description=Identity+is+already+linked+to+another+user#…&sb=
```

여기에 TopNav 로그인이 `returnTo` 없이 `/login`으로 보내 `redirectTo`도 못 준 것이 겹쳐,
**성공해도 랜딩에 떨어졌다.** 사용자가 본 것은 "로그인을 눌렀는데 아무 말 없이 원래 화면,
여전히 로그아웃"이고, 그대로 챗·책을 진행하면 결제 시점에 계정 생성 화면을 다시 만났다.

## Decision

**금지가 아니라 판정으로 바꾼다.** 순수 함수 `chooseSocialFlow`(`src/lib/socialAuthFlow.ts`):

| 상황 | 흐름 | 이유 |
|---|---|---|
| 이 기기에 이야기 0개 | `signin` | 잃을 것이 없다. `signInWithOAuth`는 **신규 가입과 재로그인 양쪽** 다 정상 동작하는 유일한 흐름 |
| 이야기 있음 | `link` | uid 보존이 우선 — 소실은 되돌릴 수 없다 |
| 개수 판정 불가 | `link` | 보존 쪽으로 기운다(`anonymousLossWarning`과 같은 비대칭 규율) |
| `identity_already_exists`로 돌아온 재시도 | `signin` | 정의상 이미 계정이 있는 사람 — 연결은 또 실패한다 |

부수 규칙 셋:

1. **`redirectTo`는 항상 지정한다.** 안 주면 GoTrue가 Site URL(랜딩)로 되돌린다.
2. **복귀 실패는 앱 루트가 잡는다**(`useOAuthReturn`). 착지점이 로그인 화면이라는 보장이 없으므로
   `usePendingTermsConsent`와 같은 자리여야 한다.
3. **결제 화면(`PreviewStory`)은 `link` 고정을 유지한다.** 거기 온 사람은 정의상 책 한 권을
   만드는 중이라 세션 교체가 곧 소실이다. 대신 왕복 표식을 남겨 실패해도 결제 화면으로 돌아온다.

`signin`이 선택될 때는 이메일 로그인에 이미 걸려 있는 `anonymousLossWarning`을 **그대로 재사용**
한다 — 경로마다 다른 기준을 두지 않는다.

## Consequences

**좋아지는 것**
- 소셜 가입자가 소셜로 다시 로그인할 수 있다(그동안 불가능했다).
- 소셜 실패가 화면에 뜬다. 침묵이 사라져 사용자도 우리도 원인을 안다.
- 왕복 표식 덕에 결제 화면에서 출발한 사람이 로그인 후 결제 화면으로 돌아온다.

**나빠지는 것 / 새 위험**
- 로그인 화면에 **세션 교체 경로가 처음 열린다.** 방어는 `chooseSocialFlow` 판정 + 소실 경고
  두 겹뿐이고, 둘 다 `getSavedStories().length`(localStorage) 하나에 의존한다.
- 결제 화면 카카오 버튼은 **재가입자에게 여전히 실패한다**(설계상 — 소실 방지가 우선).
  완화만 했다: 실패해도 결제 화면으로 복귀.

  ⚠️ **정정(2026-08-01)**: 초판은 "근본 해결은 계정 간 승계 RPC(ADR-0024 §E)"라고 썼는데
  **사실이 아니다.** 승계는 이미 구현·배포·라이브다 — `claim-story` Edge Function(ACTIVE,
  `verify_jwt: true`)이 issue→로그인→redeem→프로필 고정을 처리하고, `src/lib/claimStory.ts`가
  결제 화면에서 그것을 쓴다. 이메일 전용인 것은 **2단계(로그인)뿐**이고 issue/redeem은 인증
  방식과 무관하다(`redeem`은 "비익명 세션"만 요구 — `claim-story/index.ts:93`).

  그러므로 남은 것은 "승계를 만드는 일"이 아니라 **소셜 왕복에 승계를 붙이는 일**이고,
  거기엔 설계 판단이 하나 걸려 있다: 티켓 TTL이 **180초**다(`_shared/claimToken.ts:25`).
  소셜 왕복은 사용자가 provider 화면에서 머뭇거리면 그 안에 안 끝난다 — TTL을 늘릴지,
  복귀 후 재발급할지를 정해야 한다. 단순 배선이 아니다.
- 표식이 sessionStorage에 하나 더 늘었다(`pendingTermsConsent`와 짝을 맞춰 정리해야 한다).

**알려진 잔여 위험 (이번 범위 밖)**
- `anonymousLossWarning`·`chooseSocialFlow`는 **localStorage만 본다.** `storyPersistence.loadInProgress`가
  보는 서버측 in-progress row는 판정에 쓰이지 않는다 — `saveStory`가 quota로 실패한 뒤라면
  "잃을 것 없음"으로 오판할 수 있다. 이메일 경로에 원래 있던 gap을 그대로 물려받은 것이며,
  소셜에 세션 교체를 여는 이 결정이 노출면을 넓혔다. BACKLOG에 별건으로 둔다.

## Alternatives

- **`linkIdentity` 유지 + 실패 안내만 추가** — 침묵은 없어지지만 재방문자는 여전히 못 들어온다.
  안내가 "이메일로 로그인하세요"인데 소셜 가입자에겐 비밀번호가 없다. 기각.
- **항상 `signInWithOAuth`** — 재로그인은 되지만 만들던 책을 조용히 버린다. ADR-0026이 막으려던
  바로 그 소실이다. 기각.
- **왕복 전에 "이미 가입된 계정인지" 조회** — 클라이언트가 provider subject를 미리 알 수 없다.
  기술적으로 불가.
- **실패 착지에서 자동으로 `signin` 재시도** — 1탭이 줄지만, 실패가 반복되면 무한 리다이렉트가
  된다. 사용자가 한 번 더 누르게 한다(관측 가능·중단 가능).
