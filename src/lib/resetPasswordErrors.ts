/**
 * resetPasswordErrors — 비밀번호 재설정 화면 문구 (순수 함수 → node:test 가능).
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

/**
 * 재설정 메일 **발송 요청**(`resetPasswordForEmail`) 실패 문구.
 *
 * 위 `resetPasswordErrorMessage`는 링크를 타고 들어온 뒤의 **비밀번호 변경**(`updateUser`) 실패용이다.
 * 발송 단계는 실패 사유가 전혀 달라서(레이트리밋·주소 형식·네트워크) 같은 매퍼를 쓰면 오답이 나온다
 * — 예: 발송 레이트리밋에 "재설정 링크가 만료됐어요"가 뜨면 사용자는 있지도 않은 링크를 찾는다.
 *
 * 같은 원칙: 공급자 원문(영문)은 콘솔로만, 화면에는 ①무슨 일인지 ②다음에 뭘 하면 되는지.
 */
export function resetRequestErrorMessage(raw: string | undefined | null): string {
  const m = (raw ?? "").toLowerCase();

  // GoTrue의 초당/분당 재요청 방어 — "For security purposes, you can only request this after N seconds."
  if (m.includes("for security purposes") || m.includes("only request this after")) {
    return "방금 보냈어요. 잠시 뒤에 다시 눌러주세요.";
  }
  // 프로젝트 단위 시간당 발송 상한(over_email_send_rate_limit)
  if (m.includes("rate") || m.includes("too many")) {
    return "지금은 메일을 보낼 수 없어요. 잠시 후에 다시 시도해주세요.";
  }
  // 주소 형식 자체가 거부됨
  if (m.includes("validate email") || m.includes("invalid email") || m.includes("invalid format")) {
    return "이메일 주소를 다시 확인해주세요.";
  }
  // 네트워크 왕복 실패 — 사용자가 할 수 있는 일이 "연결 확인"뿐이다.
  if (m.includes("fetch") || m.includes("network") || m.includes("failed to fetch")) {
    return "네트워크가 불안정해요. 연결을 확인하고 다시 시도해주세요.";
  }
  return "메일을 보내지 못했어요. 잠시 후에 다시 시도해주세요.";
}

/**
 * 발송 성공 안내 — **보낸 주소를 반드시 되읽어 준다.**
 *
 * 세 문장이 각각 다른 실패를 막는다:
 *  ⑴ 주소 되읽기 — 방금 친 오타를 자각할 유일한 지점(확인 메일을 강제하지 않는 대가, ADR-0031).
 *  ⑵ 스팸함 — 새 발신 도메인의 초기 실패 1순위. 안내가 없으면 "안 왔다"로 끝난다.
 *  ⑶ 🔴 미가입 주소 고지 — GoTrue는 계정 열거 방지로 **미가입 주소에도 성공(200)을 준다**
 *     (실측 2026-08-03: 미가입 0.2s vs 실발송 2.6s). 즉 "보냈어요"는 도달을 보장하지 않는다.
 *     이 한 줄이 없으면 가입 때 주소를 잘못 친 사람은 영원히 빈 메일함만 새로고침한다.
 *     ⚠️ 특정 주소의 가입 여부를 말하지 않으므로 계정 열거로 쓰이지 않는다.
 */
export function resetSentNotice(email: string): string {
  // ⚠️ 주소 뒤에 조사를 직접 붙이지 않는다 — 도메인 끝이 갈려서(.com=받침 有 → "으로",
  //    .kr/.co=받침 無 → "로") 한쪽을 고르면 반드시 다른 쪽이 틀린다(실측: "…gmial.com로").
  //    "주소로"를 세워 조사를 상수로 만든다 — 주소는 여전히 문장 맨 앞이라 먼저 읽힌다.
  return (
    `${email.trim()} 주소로 재설정 링크를 보냈어요. ` +
    `메일이 안 보이면 스팸함도 확인해주세요. ` +
    `가입할 때 쓴 주소가 아니면 메일이 가지 않아요.`
  );
}
