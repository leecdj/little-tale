/**
 * loginReturnTo.ts — /login?returnTo=<path> 복귀 경로 검증 (순수 로직, node:test 가능).
 *
 * 결제 시트에서 "로그인 후 결제하기"로 나간 유저를 원래 화면으로 되돌리기 위한 것.
 * returnTo는 URL 쿼리로 오는 외부 입력이라 그대로 navigate에 넣으면 오픈 리다이렉트가 된다
 * — 내부 절대경로("/...")만 통과시키고 나머지는 전부 기각한다(기각 시 호출부가 기본 착지로).
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const v = raw.trim();
  // 제어문자(탭·개행 등): 브라우저 URL 파서는 이를 무조건 제거하므로 탭이 낀 "//"가
  // 프로토콜 상대 URL로 재구성될 수 있다 — "//"-체크 우회의 알려진 패턴이라 기각.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f]/.test(v)) return null;
  // "//evil.com"은 프로토콜 상대 URL, 백슬래시는 일부 브라우저가 슬래시로 정규화한다.
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("\\")) return null;
  return v;
}
