/**
 * useOAuthReturn — 소셜 로그인 왕복에서 **실패해 돌아온 것**을 잡아내는 유일한 지점.
 *
 * 🔴 왜 앱 루트인가: GoTrue는 실패를 `redirect_to`(없으면 **Site URL = 랜딩**)에 실어 보낸다.
 * 즉 착지점이 로그인 화면이라는 보장이 없다 — 랜딩일 수도, 결제 화면일 수도 있다.
 * 로그인 화면에만 두면 그 화면을 다시 지나지 않는 경로에서 **영영 실행되지 않는다**
 * (`usePendingTermsConsent`와 같은 이유·같은 자리).
 *
 * 이게 없던 동안 앱에는 그 파라미터를 읽는 코드가 0줄이었고, 사용자는
 * "로그인을 눌렀는데 아무 말 없이 원래 화면, 여전히 로그아웃"만 봤다 (2026-08-01 사고).
 *
 * ⚠️ `BrowserRouter` **바깥**에서 실행된다(App.tsx의 `AnonAuthInitializer`) — `useNavigate`를
 * 못 쓰므로 `window.location`으로 움직인다. 어차피 소셜 복귀는 이미 전체 페이지 로드다.
 */
import { useEffect } from "react";
import {
  parseOAuthError,
  isAuthEmailLanding,
  readSocialLoginMark,
  writeSocialLoginMark,
  clearSocialLoginMark,
} from "@/lib/socialAuthFlow";
import { sanitizeReturnTo } from "@/lib/loginReturnTo";

const LOGIN_PATH = "/login";

export function useOAuthReturn() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;

    // 🔴 인증 메일 착지 경로는 **건드리지 않는다.** 만료된 재설정 링크도 `#error=`를 달고 오므로
    // 여기서 걸러내지 않으면 "소셜 로그인에 실패했어요"로 오분류돼 `/login`으로 밀려난다
    // (2026-08-03 실사고 — 근거·재현은 `socialAuthFlow.ts`의 AUTH_EMAIL_LANDING_PATHS 주석).
    // 표식도 쓰지 않는다 — 쓰면 다음 로그인 화면에 유령 소셜 실패 배너가 뜬다.
    if (isAuthEmailLanding(window.location.pathname)) return;

    const err = parseOAuthError(window.location.search, window.location.hash);

    // 성공 복귀(`?code=…`)·평범한 방문. **왕복이 끝났으므로 표식을 거둔다.**
    // 🔴 안 거두면 성공한 시도의 표식이 TTL(15분)까지 남아, 같은 탭의 다음 로그인이
    // 옛 목적지로 끌려간다(reviewer 지적 2026-08-01). 실패 표식은 로그인 화면이 소비한다.
    if (!err) {
      const stale = readSocialLoginMark(store, Date.now());
      if (stale && !stale.failure) clearSocialLoginMark(store);
      return;
    }

    // 원문 코드는 콘솔에만 — 사용자 문구는 socialReturnMessage가 만든다(W2-5).
    console.error("[oauth] 소셜 복귀 실패:", err.raw);

    const mark = readSocialLoginMark(store, Date.now());

    // 실패를 표식에 덧써 로그인 화면에 넘긴다. 표식이 유실됐어도(다른 탭·프라이빗 모드·TTL 초과)
    // **실패 사실은 반드시 전달한다** — provider만 모를 뿐이다.
    writeSocialLoginMark(store, {
      provider: mark?.provider ?? null,
      returnTo: mark?.returnTo ?? null,
      at: Date.now(),
      failure: err.kind,
    });

    // 이미 로그인 화면이면 **이동하지 않는다**(자기 자신으로 replace = 루프 위험).
    // 주소의 에러만 걷어낸다 — 안 지우면 새로고침·뒤로가기마다 같은 배너가 되살아난다.
    //
    // 이 훅은 `AnonAuthInitializer`가 트리에서 `BrowserRouter`보다 **앞**에 있어 Login보다
    // 먼저 effect가 돈다 → 표식은 Login이 읽기 전에 이미 쓰여 있다. 그래서 주소를 갈아끼워
    // 라우터에 알릴 필요가 없다(Login은 표식에서 returnTo를 폴백으로 읽는다).
    if (window.location.pathname === LOGIN_PATH) {
      const q = new URLSearchParams(window.location.search);
      for (const k of ["error", "error_code", "error_description", "sb"]) q.delete(k);
      const qs = q.toString();
      // 프래그먼트(#error=…)도 함께 사라진다 — 새 URL에 fragment를 주지 않기 때문.
      window.history.replaceState(null, "", qs ? `${LOGIN_PATH}?${qs}` : LOGIN_PATH);
      return;
    }

    // 저장소를 왕복한 값이라 신뢰하지 않는다 — 오픈 리다이렉트 방지(loginReturnTo와 같은 규율).
    const returnTo = sanitizeReturnTo(mark?.returnTo);
    // `replace` — 뒤로가기가 에러 주소로 되돌아가지 않게(그러면 배너가 다시 뜬다).
    window.location.replace(
      returnTo ? `${LOGIN_PATH}?returnTo=${encodeURIComponent(returnTo)}` : LOGIN_PATH,
    );
  }, []);
}
