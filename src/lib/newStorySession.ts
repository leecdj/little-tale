/**
 * newStorySession.ts — 새 이야기를 시작할 때 지워야 하는 "이야기 1권 범위" 세션 키.
 *
 * 배경(2026-07-26 프로덕션 준비도 감사 P0-5):
 *   `hasPaid`는 sessionStorage에 `'true'`로 기록되지만 **지우는 코드가 없었다.**
 *   sessionStorage는 탭 수명 동안 유지되므로(모바일에선 며칠) 1권을 결제한 뒤
 *   같은 탭에서 2권째를 만들면:
 *     ① Q4 미리보기 티저(전환 후크)가 `!hasPaid` 게이트에 걸려 통째로 스킵
 *     ② PreviewStory에서 20장 본문이 전부 잠금 해제로 렌더 + 결제 CTA 미표시
 *   즉 **두 번째 책이 공짜로 나간다.**
 *
 * ⚠️ 왜 "제목 확정 시점"이 아니라 "새 이야기 시작 시점"인가:
 *   `StoryStudio`가 `useState(() => tabPaid())`로
 *   **마운트 시 1회** 읽는다. 제목 확정(Q10 이후)에 지우면 그 전에 Q4 티저가 이미 스킵된 뒤다.
 *   따라서 반드시 **StoryStudio가 마운트되기 전**(navigate 직전)에 지워야 한다.
 *
 * 진입점이 둘(HomePage·MyLibrary)이라 각 자리에 복붙하면 세 번째가 생길 때 빠진다 →
 * 한 함수로 모으고 테스트로 키 목록을 못박는다.
 */

/**
 * 이야기 1권 범위의 세션 키 — 새 이야기 시작 시 반드시 제거.
 * 여기 키를 추가할 때는 `newStorySession.test.ts`의 목록도 함께 갱신된다(테스트가 강제).
 */
import { TAB_PAID_KEY } from "./tabPaid.ts";

export const PER_STORY_SESSION_KEYS = [
  /**
   * [2026-10-09 부모 1분 모드] A의 초안 책(`quickBookDraft`). 지우지 않으면 B로 새 이야기를 시작해도 24시간 동안
   * 남아, DB id 없는 책 화면에서 결제를 누를 때 **이전 A 책**이 DB에 만들어질 수 있다(검수 지적).
   */
  "quick_book_draft_v1",
  /** 같은 축 — «부모가 만든 1분 책» 표시(`quickBookDraft.ts`). 남으면 다음 15분 책 결제에서 어른 확인이 빠진다. */
  "quick_parent_book_v1",
  /** 결제 여부 — 지우지 않으면 다음 책이 무료로 열린다(P0-5) */
  TAB_PAID_KEY,
  /** 티저 표지 URL — 지우지 않으면 다음 책 표지에 이전 책 그림이 뜬다 */
  "previewCoverImageUrl",
  /**
   * 🔴 **여기 `ttsSessionId`를 다시 넣지 말 것** (2026-08-29 라이브 결함으로 빠졌다).
   *
   * 종전엔 «새 이야기가 이전 버킷을 물려받지 않게» 여기서 지웠고, 그 전제는
   * «네임스페이스를 만드는 곳이 「이야기 시작」 하나»였다. 인사 접두부를 **이름 확정
   * 직후(스텝1)** 굽게 되면서(ADR-0046) 이 정리가 **먼저 구운 것을 통째로 고아**로 만들었다 —
   * 재생이 새 네임스페이스에서 조회해 캐시 미스 → 콜드 → **Q1이 다시 무음**.
   *
   * 이제 수명은 «정리 시점»이 아니라 **«(아이 이름, 주인공 이름) 값»**이 정한다
   * (`ttsSessionId.ts`). 쌍이 바뀌면 그 함수가 스스로 새로 만드니 «이전 버킷 물려받기»는
   * 여기서 지우지 않아도 일어나지 않는다 — 원래 목적은 그대로 지켜진다.
   */
  /**
   * [②-0] 직전 책의 DB row id. 지우지 않으면 새 이야기의 결제·복원 경로가
   * (제목 확정이 덮어쓰기 전까지) **이전 책의 id**를 읽는 창이 남는다 —
   * hasPaid와 한 쌍으로 움직이는 값이라 함께 지워야 쌍의 정합이 유지된다.
   */
  "dbStoryId",
  /**
   * [계측 2026-08-13] 이 책의 미리보기 표지가 **화면에 떴다**(`PreviewStory`가 `preview_reached`를
   * 쏘는 바로 그 자리에서 함께 기록한다).
   *
   * 왜 퍼널 플래그(`funnel_sent_preview_reached`)를 읽지 않고 별도 키를 두는가:
   * 그 키는 `funnelClient`의 사적 접두사이고, 이 모듈은 **순수해야 한다**(node --test로 도는
   * `newStorySession.test.ts`가 supabase를 못 불러온다). 접두사를 여기 베껴 적으면 한쪽이
   * 바뀌는 순간 조용히 어긋난다 — 마커를 명시적으로 두는 편이 싸다.
   *
   * ⚠️ 반드시 이 목록에 있어야 한다. 안 지우면 다음 책이 시작하자마자 "미리보기까지 갔던
   *    세션"으로 오인돼 `new_chat_after_preview`가 매번 발화한다.
   */
  "previewReached",
] as const;

/** sessionStorage 유사 객체(테스트 주입용) — 읽고 지우는 두 가지만 쓴다. */
export interface RemovableStorage {
  getItem(key: string): string | null;
  removeItem(key: string): void;
}

/**
 * 새 이야기를 시작하는 순간 관측되는 **직전 책의 결말**. 지우기 전에만 읽을 수 있다.
 */
export interface NewStoryTransition {
  /**
   * 미리보기까지 갔는데 **결제하지 않고** 새 이야기를 시작했다.
   *
   * 편집장 가설("미리보기만 보고 '아 이런 거구나' 하고 다른 채팅이나 해본다")의 **직접 계기판**이다.
   * 이 수가 `payment_confirmed`에 육박하면 무료 구간이 대체재로 작동하는 것이고, 그때
   * 무료 장수를 내리는 판단에 증거가 선다. 지금은 그 판정을 할 데이터가 0건이다.
   *
   * 🔴 `hasPaid`를 **지우기 전에** 읽어야 한다 — 이 함수가 그걸 지우기 때문이다.
   *    결제한 사람이 다음 책을 만드는 건 이탈이 아니라 재구매다. 섞으면 지표가 죽는다.
   */
  abandonedPreview: boolean;
}

/**
 * 새 이야기 시작 직전에 호출. 이전 책의 잔여 세션 상태를 제거한다.
 * 실패해도 throw하지 않는다 — 정리 실패가 이야기 시작을 막으면 안 된다
 * (Private Browsing·quota 상황에서 storage 접근이 던질 수 있다).
 */
export function clearPerStorySession(
  storage: RemovableStorage | undefined | null,
): NewStoryTransition {
  if (!storage) return { abandonedPreview: false };

  // 🔴 읽기가 지우기보다 **먼저**다. 아래 루프가 두 키를 다 지운다.
  let abandonedPreview = false;
  try {
    /* 🔴 여기만 `tabPaid()`를 **안 쓴다** — 못 쓰는 게 아니라 **의미가 다르다**. 이 try 는 두 읽기를
       함께 감싸고 실패를 `abandonedPreview = false`(= 모른다)로 접는데, `tabPaid()` 는 읽기 실패를
       `false`(= 미결제)로 돌려주므로 `!false = true` 가 되어 **계측이 뒤집힌다**. 키만 공유한다. */
    abandonedPreview =
      storage.getItem("previewReached") === "1" && storage.getItem(TAB_PAID_KEY) !== "true";
  } catch {
    /* 읽기 실패(Private Browsing)는 "모른다"로 접는다 — 계측이 정리를 막지 않는다 */
  }

  for (const key of PER_STORY_SESSION_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      /* 정리성 작업 — 실패는 무해하게 통과 */
    }
  }
  return { abandonedPreview };
}
