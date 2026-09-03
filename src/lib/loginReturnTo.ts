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

/**
 * **왜 이 사람이 로그인 화면에 섰는가.** 문구를 고르기 위한 분류이고, 이동에는 쓰지 않는다.
 *
 * `returnTo`는 이미 그 맥락을 담고 있는데(어디로 되돌릴지) 그동안 **이동에만** 쓰였다.
 * 그래서 세 종류의 사람이 같은 한 문장을 읽었다(실주행 2026-08-03).
 *
 * - `chat`  — 주인공만 만들고 챗 진입 게이트(ADR-0026)에 막힌 사람. 볼 책이 0권이다.
 * - `pay`   — 책을 만들어 놓고 결제하러 가는 사람. `PreviewStory`의 두 경로가 여기다.
 *             ⚠️ 익명 로그인이 꺼진 뒤로는(ADR-0031) 미리보기에 도달한 사람이 이미
 *             로그인 상태이므로, 이 경로가 열리는 건 **세션이 끊겼거나 링크로 직접
 *             들어온 경우**다. 즉 "저장해 줄게요"가 아니라 "돌아가요"가 맞는 상황이다.
 * - `chat-return` — [ADR-0053] **챗 한가운데서 결제하려고 로그인하는 사람.** Q3 페이월에서
 *             왔고, 만들던 이야기가 브라우저에 초안으로 있다. 그동안 이 사람은 `library`로
 *             분류돼 **"책 보러 온 사람"** 문구를 읽었다 — 결제 직전의 부모에게 가장 어긋나는
 *             한 문장이다. `returnTo`가 `/login?chat-return=1`인 것으로 알아본다(왜 착지가
 *             앱 내부 페이지여야 하는지는 `chatLoginReturn.ts` 참조).
 * - `library` — 그 외 전부(헤더 로그인·재설정 복귀·returnTo 없음). 책 보러 온 사람.
 *
 * 판정은 **경로 모양**으로 한다 — id가 붙는 `/preview/{uuid}`까지 잡아야 하고,
 * 새 결제 진입점이 생겨도 같은 접두사를 쓰면 자동으로 포함된다.
 */
export type LoginIntent = "chat" | "chat-return" | "pay" | "library";

export function classifyLoginIntent(
  returnTo: string | null | undefined,
  chatEntryPath: string,
): LoginIntent {
  if (!returnTo) return "library";
  if (returnTo === chatEntryPath) return "chat";
  // [ADR-0053] 챗에서 시작한 로그인의 복귀 — 착지가 앱 내부여야 해서 `/login`으로 돌아온다.
  // 그 자체가 목적지가 아니라 **경유지**이고, 이 사람은 결제하려는 부모다.
  if (returnTo.startsWith("/login") && returnTo.includes("chat-return=1")) return "chat-return";
  // `/story-studio/preview`(시트 안 "로그인 후 결제하기") · `/preview/{id}`(세션 끊김 복귀).
  // ⚠️ `/preview` 단독·`/previewXYZ` 같은 형태는 결제 화면이 아니므로 경계까지 본다.
  if (returnTo === "/story-studio/preview") return "pay";
  if (returnTo === "/preview" || returnTo.startsWith("/preview/")) return "pay";
  return "library";
}
