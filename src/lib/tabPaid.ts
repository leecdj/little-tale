/**
 * tabPaid.ts — 세션 결제 플래그의 **유일한 문**.
 *
 * ## 왜 있나 (같은 부류 3회차의 처방 · BACKLOG)
 *
 * `sessionStorage.hasPaid`를 **생으로 쓰는 자리가 여섯 곳**이었다(`CheckoutSheet` 3 ·
 * `PaymentSuccess` 1 · `StoryStudio` 2). 읽는 곳은 그보다 많았다. 그래서 새 결제 경로가
 * 생길 때마다 **한 곳만 안 쓰는** 사고가 반복됐다 — 2026-10-06·10-07에 세 번(DEV-LESSONS C27).
 *
 * 세 번째 사고의 모양이 이 파일이 생긴 이유다: 이용권으로 책을 열면 시트가 안 뜨므로
 * 아무도 플래그를 안 썼고, **서버는 「샀다」 화면은 「안 샀다」**가 됐다. 피해는 자물쇠 하나가
 * 아니었다 — 미리보기가 미결제로 믿으면 `scopeTargetsForFree`가 **무료 범위까지만 그림을
 * 굽는다.** 그래서 책장은 「그림을 만들고 있어요」인 채 멈추고, 열면 «빈 책»으로 읽힌다.
 *
 * ## 무엇을 바꾸나 — 행동이 아니라 **문의 수**
 *
 * 「쓰는 걸 잊지 말자」는 규칙으로는 안 된다(세 번 증명됐다). 문을 하나로 줄이고,
 * **생 `setItem("hasPaid")`이 0건임을 테스트가 센다**(`tabPaidSingleDoor.test.ts`).
 * 새 결제 경로를 만드는 사람은 이 함수를 찾을 수밖에 없고, 안 쓰면 자[尺]가 막는다.
 *
 * ## 이 플래그가 **진실이 아니라는 것**
 *
 * 진실은 DB(`stories.payment_status`)다. 이것은 **같은 탭 안에서 화면 사이를 건너가는
 * 전달자**일 뿐이고, 탭 전역이라 다른 책으로 전염될 수 있다. 그 방어선도 이미 있다 —
 * `/preview/:id`가 DB에서 미결제를 확인하면 `clearTabPaid()`로 지운다(`hasPaidScopeWiring`
 * 테스트가 그 배선을 고정한다). 그러므로 이 모듈은 「결제됐나?」의 **권위가 아니다.**
 *
 * ## 저장소 실패를 삼키는 이유
 *
 * 사생활 모드·quota에서 `sessionStorage`는 **던진다.** 결제 성공 경로에서 그게 위로
 * 전파되면 돈은 받고 화면은 멈춘다 — 플래그 하나 때문에. 그래서 전부 try/catch로 접는다
 * (`StoryStudio`가 이미 그 입장이었고, 나머지 다섯 곳은 아니었다 — 그 비대칭도 여기서 끝난다).
 * 읽기 실패는 `false`(= 미결제)로 접는다. 틀린 쪽으로 틀려도 **무료 구간만 보이는** 쪽이고,
 * 그 반대(안 산 책이 열림)보다 안전하다.
 */

/** 세션 키 — 문자열을 다시 타이핑하지 않는다(`PER_STORY_SESSION_KEYS`도 이 값을 쓴다). */
export const TAB_PAID_KEY = "hasPaid";

const PAID_VALUE = "true";

type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** 기본 저장소 — SSR·테스트처럼 `sessionStorage`가 없는 환경에서도 던지지 않는다. */
function defaultStorage(): TabStorage | null {
  try {
    return typeof sessionStorage !== "undefined" ? sessionStorage : null;
  } catch {
    return null; // 일부 브라우저는 접근 자체가 던진다(쿠키 차단)
  }
}

/** 이 탭에서 「이 책은 열렸다」를 세운다. 멱등 — 같은 값을 다시 써도 무해하다. */
export function markTabPaid(storage: TabStorage | null = defaultStorage()): void {
  try {
    storage?.setItem(TAB_PAID_KEY, PAID_VALUE);
  } catch {
    /* 사생활 모드·quota — 플래그 하나 때문에 결제 흐름을 멈추지 않는다 */
  }
}

/** 이 탭이 「열렸다」를 들고 있는가. 읽기 실패·미설정은 전부 `false`. */
export function tabPaid(storage: TabStorage | null = defaultStorage()): boolean {
  try {
    return storage?.getItem(TAB_PAID_KEY) === PAID_VALUE;
  } catch {
    return false;
  }
}

/**
 * 전염된 플래그를 지운다 — **DB가 미결제라고 말할 때만** 부른다.
 * (이 함수가 「결제 취소」를 뜻하지 않는다. 진실은 DB이고 이건 전달자를 비우는 일이다.)
 */
export function clearTabPaid(storage: TabStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(TAB_PAID_KEY);
  } catch {
    /* 정리성 작업 — 실패는 무해하게 통과 */
  }
}
