/**
 * googleAccount.ts — 구글 계정 연결의 **순수 판정**(flag + 실패 문구).
 *
 * 왜 필요한가 (2026-07-31): 채팅 진입 게이트가 라이브인데 로그인 화면의 신규 가입 경로가
 * **카카오 하나뿐**이었다 — `/signup` 라우트가 없고 이메일 계정 생성은 결제 화면에만 있다
 * (`PreviewStory.tsx` `upgradeToEmailAccount`). 즉 카카오가 없는 신규 사용자는 제품을 아예
 * 쓸 수 없었다. 구글은 그 **두 번째 문**이다.
 *
 * 🔴 **`signInWithOAuth`가 아니라 `linkIdentity`를 쓴다** — 카카오와 같은 이유·같은 규율이다.
 * 전자는 **새 계정**을 만들어 익명 uid를 갈아치우므로 만들던 것이 남의 것이 된다(ADR-0026 §2).
 * 후자는 현재 유저에 구글 신원을 덧붙여 uid를 보존한다. 소스 가드는 `oauthLoginWiring.test.ts`.
 *
 * 실패 분류(`classifyLinkError`)는 GoTrue 응답만 보므로 **provider와 무관**하다 — 카카오용으로
 * 만들었지만 그대로 재사용한다. 문구만 provider별로 다르다(사용자가 할 일이 다르므로).
 */
// ⚠️ `@/` 별칭이 아니라 상대경로다 — 로직 테스트는 `node --test`로 도는데 별칭을 해석하지 못한다
// (`kakaoAccount.test.ts`가 같은 이유로 `./kakaoAccount.ts`를 쓴다). 별칭으로 쓰면 이 파일을
// import하는 순간 로직 테스트가 ERR_MODULE_NOT_FOUND로 죽는다(2026-07-31 실측).
import { classifyLinkError, type KakaoLinkFailure } from "./kakaoAccount.ts";

export { classifyLinkError };
/** provider 무관 분류라 이름만 일반화해 재수출한다(원본은 카카오와 공유 — 판정 로직 1벌 유지). */
export type OAuthLinkFailure = KakaoLinkFailure;

/** 구글 버튼 노출 flag. 콘솔 설정(provider + manual linking) 전에는 OFF가 기본. */
export function isGoogleLoginEnabled(env?: { VITE_GOOGLE_LOGIN?: string }): boolean {
  const raw = (env ?? (import.meta as unknown as { env?: Record<string, string> }).env ?? {})
    .VITE_GOOGLE_LOGIN;
  return raw === "1" || raw === "true";
}

/**
 * 실패 분류 → 아이 화면에도 뜰 수 있는 문구(원문 노출 금지 — 카카오와 같은 규율).
 *
 * 분류를 뭉개면 안 되는 이유: "이미 가입된 구글"은 **사용자가 할 일이 있는 상태**(이메일로 로그인)이고,
 * "설정 안 됨"은 **사용자가 아무것도 할 수 없는 상태**다. 같은 문구로 처리하면 우리 설정 사고가
 * 사용자 탓처럼 보이고 원인 파악도 늦어진다.
 */
export function googleLinkMessage(kind: OAuthLinkFailure): string {
  switch (kind) {
    case "already_linked_elsewhere":
      return "이미 가입된 구글 계정이에요. 아래 이메일로 로그인해 주세요.";
    case "not_configured":
      return "구글 연결을 준비 중이에요. 다른 방법으로 계속해 주세요.";
    case "cancelled":
      return "구글 연결을 취소했어요. 다시 시도하거나 다른 방법으로 계속해 주세요.";
    default:
      return "구글 연결에 실패했어요. 다른 방법으로 계속해 주세요.";
  }
}
