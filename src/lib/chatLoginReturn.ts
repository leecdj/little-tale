/**
 * chatLoginReturn.ts — **챗 한가운데서 시작한 로그인**이 돌아올 자리를 남기는 표식.
 *
 * [ADR-0053 §2.4] Q3 페이월에서 부모가 로그인하면 카카오는 **전면 리다이렉트**로 사이트를
 * 떠났다가 돌아온다. 그 왕복에서 아이가 만든 Q1~Q4이 사라지면 안 된다.
 *
 * ## 🔴 왜 `/story-studio/<id>`로 돌려보내지 않는가 — 그러면 빈 챗이 뜬다
 * 초안 설계가 그렇게 적었다가 반증됐다. 하드 착지에서는 셋이 **동시에** 없다:
 *   - `StoryStudio.tsx`에 `useParams` **0건** — URL의 id를 읽는 코드가 없다
 *   - `storyResume.ts:20-22` — `locationKey === 'default'`(하드 내비게이션)면 자동복원
 *     마커를 **무조건 무시**한다(하이재킹 방지)
 *   - 하드 착지라 `location.state.resumeStory`가 없다
 * 그리고 이 함정은 이미 코드에 적혀 있다 — `StoryStudio.tsx:3163-3182`(2026-08-31):
 * *"returnTo가 `/story-studio`였다 … 로그인 왕복은 그 둘을 다 잃는다."*
 *
 * ## 되는 방식은 하나뿐이다 — 토스가 하는 것
 * 결제 왕복이 복원되는 이유는 마커가 아니라 **착지 지점**이다. `/payment/success`는
 * **앱 내부 페이지**이고, 거기서 `navigate(..., { state: { resumeStory } })`로 넘긴다
 * (`PaymentSuccess.tsx:104-117`). 그래서 로그인도 **앱 안에 내려앉은 뒤**(`/login`)
 * 클라 내비게이션으로 이야기를 실어 보낸다.
 *
 * ## sessionStorage인 이유
 * 탭 수명이고 **외부 오리진을 거쳐도 살아남는다** — 토스 왕복(`chatPayReturn.ts`)이 이미
 * 그 사실에 의존한다. 새 가정이 아니다.
 */

/** sessionStorage 키. 값은 아래 `ChatLoginReturn`의 JSON. */
export const CHAT_LOGIN_RETURN_KEY = "chat_login_return_v1";

/**
 * 로그인 왕복의 복귀 주소. **앱 내부 페이지여야 한다**(위 §).
 * `/login`은 세션이 이미 서 있으면 아무것도 묻지 않고 이 표식을 보고 챗으로 되돌린다.
 */
export const CHAT_LOGIN_RETURN_TO = "/login?chat-return=1";

export interface ChatLoginReturn {
  /** 로컬 저장분 id(`storyStorage.saveStory`) — `resumeStory` state로 넘길 이야기를 찾는다. */
  savedId: string;
  /** 돌아왔을 때 몇 번째 질문이었나. 계측과 복원 검증용. */
  q: number;
}

export function serializeChatLoginReturn(v: ChatLoginReturn): string {
  return JSON.stringify(v);
}

/** 손상·구버전·타입 불일치는 전부 `null`(=표식 없음)로 접는다 — 복원이 실패해도 로그인은 끝났다. */
/**
 * 🔴 **로그인 왕복에서 돌아왔을 때 벽을 다시 띄울까** (편집장 결정 A · 2026-10-06).
 *
 * 복귀 state 의 `reopenPaywallAtQ` 가 **벽을 만난 질문 번호**다(표식의 `q`).
 * 참이려면 둘이 다 필요하다 — ⑴복귀 state 가 있고 ⑵그 안에 **쓸 수 있는 질문 번호**가 있다.
 *
 * 왜 「있으면 띄운다」가 아닌가: 표식 없이 이 화면에 오는 경로가 실제로 있다
 * (답이 하나도 없어 로컬 기록이 안 만들어진 세션 — `Login.tsx` 의 그 주석). 그 사람은
 * **벽을 만난 적이 없을 수 있다.** 모르면 띄우지 않는다 — 억지로 띄우면 아직 무료 구간인
 * 아이에게 벽이 선다.
 *
 * ⚠️ 숫자를 **비교하지 않는다.** 「Q 몇 번 이상이면」을 여기 넣으면 경계 숫자가 복제된다
 *    (ADR-0049 §1 「그 숫자를 복제하지 않는다」 — 실제로 20곳에 복제됐던 전례가 있다).
 *    서버가 이미 403 으로 막았기 때문에 **「돌아왔다 + 벽을 봤다」면 그 벽은 아직 유효하다.**
 */
export function shouldReopenPaywallOnReturn(
  state: { reopenPaywallAtQ?: unknown } | null | undefined,
  /**
   * 🔴 **이미 결제했는가** (검수 FAIL 반영 2026-10-06). 참이면 **무조건 열지 않는다.**
   *
   * 독립 검수가 찾은 구멍: 표식은 탭이 안 닫히면 몇 시간~며칠 산다. 그 사이 **다른 기기·탭에서
   * 결제를 끝내고** 원래 탭에서 로그인을 마치면, `q` 만 보는 판정이 **돈 낸 부모에게
   * 「₩9,900 결제가 필요합니다」를 다시 보여 준다.** 브라우저 back 으로도 같은 일이 난다 —
   * history 의 `state` 는 한 번 읽고 사라지지 않는다.
   *
   * `StoryStudio` 는 이 불변식을 지킬 장치를 **이미** 갖고 있었다(`restoreFromSavedStory` 가
   * 결제 상태를 재조회해 `hasPaid` 를 세운다 — 「탭 닫아 sessionStorage 소실돼도 결제완료면
   * 게이트 재노출 방지」). 그런데 그 경로는 `hasPaid` 만 갱신하고 **벽의 열림 상태는 안 만졌다.**
   * 둘을 여기서 잇는다.
   */
  hasPaid: boolean,
): boolean {
  if (hasPaid) return false; // 🔴 결제가 모든 것을 이긴다
  if (!state) return false;
  const q = state.reopenPaywallAtQ;
  if (typeof q !== "number" || !Number.isFinite(q)) return false;
  return q >= 1; // 질문 번호는 1부터다(`storyPersistence` 기본값) — 0·음수는 미상
}

/**
 * 「이 세션이 이미 결제했는가」의 **마운트 시점** 판정 — `sessionStorage` 한 곳만 본다.
 *
 * 🔴 `StoryStudio` 의 `hasPaid` state 가 **같은 키를 같은 방식으로** 읽는다(`:1046`).
 *    그런데 그 state 는 벽의 열림 상태(`:687`)보다 **뒤에 선언**돼 초기값에서 못 쓴다.
 *    키 문자열을 두 곳에 복제하지 않으려고 이 함수를 둔다 — 한쪽을 바꾸면 다른 쪽도 여기서 바뀐다.
 *
 * ⚠️ 이것은 **빠른 1차 방어**다. 세션이 비어 있어도(다른 탭에서 결제) `restoreFromSavedStory` 의
 *    서버 재조회가 뒤늦게 `hasPaid` 를 확정하므로, 그때 벽을 **닫는 쪽도 함께** 배선돼야 한다.
 */
export const PAID_SESSION_KEY = "hasPaid";
export function paidInThisSession(): boolean {
  try {
    return typeof sessionStorage !== "undefined"
      && sessionStorage.getItem(PAID_SESSION_KEY) === "true";
  } catch {
    return false; // 저장소가 막힌 브라우저 — 「모른다」는 「결제했다」가 아니다
  }
}

export function parseChatLoginReturn(raw: string | null | undefined): ChatLoginReturn | null {
  if (!raw) return null;
  try {
    const m = JSON.parse(raw) as { savedId?: unknown; q?: unknown };
    if (!m || typeof m !== "object") return null;
    if (typeof m.savedId !== "string" || !m.savedId) return null;
    if (typeof m.q !== "number" || !Number.isFinite(m.q)) return null;
    return { savedId: m.savedId, q: m.q };
  } catch {
    return null;
  }
}
