/**
 * 이용권 잔량 — **세 상태를 구분하는** 순수 로직 (묶음 Task 9 · ADR-0064).
 *
 * ## 왜 숫자 하나가 아닌가
 *
 * 초안은 `number | null` 이었고, 다른 세션 설계검토가 **[심각]**으로 잡았다:
 * `null` 하나가 두 가지를 뜻했다 —
 *
 *   ⑴ **「조회 중」** — 로그인돼 있고 곧 값이 온다
 *   ⑵ **「영영 안 옴」** — 세션이 없어 읽을 수조차 없다
 *
 * 초안은 둘 다 「벽을 안 띄운다」로 접었다. 그러면 **비로그인은 벽이 영영 안 뜬다.**
 * 그런데 서버(`chatPaywallGate`)는 그 사람의 Q5 를 403 으로 막는다 — 결과는
 * **아이가 다음 질문도 못 받고 벽도 못 보는 화면에 갇히는 것**이다.
 *
 * 그래서 타입이 셋이다. 둘로 누르면 하나가 다른 하나로 둔갑한다.
 *
 * ## 「만료되지 않고 남은 것」만 센다
 *
 * 잔량은 **저장된 숫자가 아니라 살아 있는 lot 들의 합**이다. 숫자를 따로 들고 있으면
 * 두 진실이 생기고 — 차감은 DB 에서 일어나는데 화면의 숫자는 안 줄어드는 순간이 온다.
 * 세는 규칙은 `spend_story_credit` (SQL) 과 **같아야** 한다: `remaining > 0` 이고
 * `expires_at > now()`. 두 곳이 다른 규칙을 쓰면 **화면이 보여주는 잔량과 실제로 빠지는 것이
 * 어긋난다**(그 마이그레이션 주석의 같은 경고).
 */

/** 살아 있는지 판정하는 데 필요한 최소 모양 — 호출부가 더 많은 열을 가져와도 상관없다. */
export interface CreditLotRow {
  remaining: number;
  /** ISO 8601. DB 의 `timestamptz` 가 문자열로 온다. */
  expires_at: string;
}

/**
 * 셋 중 하나다.
 *
 *   `number`        조회가 끝났다. 0 이면 벽, 1 이상이면 조용히 차감
 *   `"loading"`     로그인돼 있고 조회 중 — **곧 온다.** 기다린다(깜빡임 방지)
 *   `"unavailable"` 세션이 없거나 조회가 실패해 **영영 안 온다**
 */
export type CreditBalance = number | "loading" | "unavailable";

/**
 * 살아 있는 lot 들의 `remaining` 합.
 *
 * 🔴 `now` 를 **인자로 받는다.** 안에서 `new Date()` 를 부르면 만료 경계를 테스트할 수 없고,
 *    「내일 만료되는 lot」 같은 케이스가 영원히 검증 밖에 남는다.
 * ⚠️ 못 읽는 날짜(`expires_at` 가 쓰레기)는 **만료로 친다** — 모르는 것을 「살아 있다」로
 *    읽으면 없는 잔량으로 벽을 치워 아이가 막힌 화면에 갇힌다(위 ⑵와 같은 사고).
 */
export function creditBalanceFromLots(lots: readonly CreditLotRow[], now: Date): number {
  let sum = 0;
  for (const lot of lots) {
    if (!Number.isFinite(lot.remaining) || lot.remaining <= 0) continue;
    const expires = Date.parse(lot.expires_at);
    if (!Number.isFinite(expires)) continue;
    if (expires <= now.getTime()) continue;
    sum += lot.remaining;
  }
  return sum;
}

/**
 * 챗 결제 벽을 띄울 것인가.
 *
 * 🔴 `"unavailable"` 에서 **띄운다.** fail-open 이 아니다 — 서버가 어차피 403 으로 막으므로,
 *    여기서 벽을 띄우는 것은 **이미 막힌 사실을 화면에 말해 주는 것**뿐이다.
 *    그리고 ADR-0053 **D1**: 페이월 카드는 로그인 없이도 보여야 `chat_paywall_shown` 이
 *    전원에게 잡힌다 — 비로그인에게 안 띄우면 퍼널의 그 단계가 통째로 빈다.
 *
 * 🔴 `dbStoryId` 를 **받지 않는다.** 「시트를 열어도 되나」(`canOpenChatCheckout`)는 다른
 *    질문이다 — 그쪽은 DB row 가 없으면 결제가 엉뚱한 책에 붙는 것을 막는 관문이고,
 *    이쪽은 **카드를 그릴까**를 정한다. 한 함수에 묶으면 D1 이 조용히 깨진다(설계검토 지적).
 */
export function shouldShowPaywall(s: { creditBalance: CreditBalance }): boolean {
  if (s.creditBalance === "loading") return false;
  if (s.creditBalance === "unavailable") return true;
  return s.creditBalance < 1;
}

/**
 * 책장 머리 줄 — 「남은 이야기 N권」 (편집장 확정 C1 · 배치 B2).
 *
 * 🔴 **아이 화면에는 이 줄이 없다.** 재화를 세어 보여주면 수집 루프가 생기고, 그건
 *    아이에게 돈을 의식하게 만드는 자리다(MON-P0-001 과 같은 선). 책장은 부모 면이다.
 * ⚠️ 0 이거나 모를 때는 **아예 안 그린다** — `null` 을 돌려준다. 「남은 이야기 0권」은
 *    가진 적 없는 사람에게 «잃었다»는 인상을 준다.
 */
export function creditBalanceLine(balance: CreditBalance): string | null {
  if (typeof balance !== "number") return null;
  if (balance < 1) return null;
  return `남은 이야기 ${balance}권`;
}

/**
 * 벽을 띄우기 전에 **이용권으로 조용히 열 수 있는가** (묶음 Task 9).
 *
 * 서버는 이용권을 **보지 않는다** — Q5 를 미결제로 보고 403 을 준다. 그래서 중계가 프런트다:
 * 403 을 받으면 ⑴잔량이 있으면 한 장 써서 이어가고 ⑵없으면 벽을 띄운다.
 *
 * 🔴 **`dbStoryId` 를 요구한다.** 차감 RPC 가 「이 책에 한 장」을 쓰는 구조라 대상 책이 없으면
 *    쓸 수가 없다. 없는데 시도하면 **이용권만 사라지고 책은 안 열리는** 모양이 가능해진다 —
 *    환불 근거도 애매한 가장 나쁜 실패다. 없으면 벽으로 간다(벽은 DB row 없이도 뜬다 · D1).
 *
 * ⚠️ **「조회 중」에는 쓰지 않는다.** 기다렸다 쓰면 그 몇 초 동안 벽도 안 뜨고 다음 질문도
 *    안 와서 **아이 화면이 멈춘 것처럼** 보인다. 모르면 벽을 띄운다 — 이용권이 있는 사람이
 *    벽을 한 번 보는 것은 **되돌릴 수 있는** 실수고, 멈춘 화면은 아니다.
 *
 * ⚠️ 이 함수는 **쓸지 말지만** 정한다. 실제로 빠졌는지는 서버가 답한다 — 잔량이 1이라고
 *    읽었어도 다른 탭이 먼저 썼을 수 있다. 그래서 호출부는 402 를 **정상 분기**로 다룬다.
 */
export function shouldSpendCredit(s: {
  creditBalance: CreditBalance;
  dbStoryId: string | null;
}): boolean {
  if (typeof s.creditBalance !== "number") return false;
  if (s.creditBalance < 1) return false;
  return typeof s.dbStoryId === "string" && s.dbStoryId.trim() !== "";
}
