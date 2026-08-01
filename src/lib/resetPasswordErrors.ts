/**
 * resetPasswordErrors — 비밀번호 재설정 실패 문구 매핑 (순수 함수 → node:test 가능).
 *
 * 배경(감사 PRD-P0-002, 2026-08-01): `ResetPassword.tsx`가 `updErr.message`를 그대로 렌더해
 * 화면에 Supabase 영문 원문이 노출됐다 — 실측 문구:
 *   "Updating password of an anonymous user without an email or phone is not allowed"
 * 이 화면은 결제 고객의 유일한 계정 복구 경로라, 영문 에러 하나가 곧 문의·이탈이다.
 *
 * 원칙: 원문은 콘솔로만 보낸다. 화면에는 ① 무슨 일인지 ② 다음에 뭘 하면 되는지만 남긴다.
 */

/** 링크가 없거나 만료된 상태 — 재발송이 유일한 출구다. */
const EXPIRED =
  "재설정 링크가 만료됐어요. 로그인 화면에서 재설정 메일을 다시 받아주세요.";

export function resetPasswordErrorMessage(raw: string | undefined | null): string {
  const m = (raw ?? "").toLowerCase();

  // 익명 세션으로 들어온 경우 = 복구 링크를 안 거쳤다는 뜻 (게이트를 뚫고 온 잔여 경로)
  if (m.includes("anonymous")) return EXPIRED;
  // 세션 만료 / 토큰 무효
  if (m.includes("session") || m.includes("expired") || m.includes("invalid") || m.includes("token")) {
    return EXPIRED;
  }
  // 같은 비밀번호 재사용
  if (m.includes("should be different") || m.includes("same")) {
    return "지금 쓰는 것과 다른 비밀번호로 정해주세요.";
  }
  // 정책 미달 (길이·강도)
  if (m.includes("password") && (m.includes("weak") || m.includes("least") || m.includes("short"))) {
    return "비밀번호가 너무 짧거나 단순해요. 6자 이상으로 다시 정해주세요.";
  }
  // 재시도 제한
  if (m.includes("rate") || m.includes("too many")) {
    return "잠시 후에 다시 시도해주세요.";
  }
  return "비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해주세요.";
}
