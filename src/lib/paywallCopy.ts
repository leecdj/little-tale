/**
 * 페이월 전환 UI 카피·파생값 — UI/페이월 레이어 전용.
 * ⚠️ 경계(확정 설계 2026-07-11): "작가님" 호명 문구는 북 세계 규칙상 책 본문에 유입 금지
 * (책 페이지엔 아이 미등장). 이 모듈은 결제 게이트 UI에서만 import한다.
 */

import { isChatPaywallCopyEnabled } from "./chatPaywallFlag.ts";

/** 작가명 미입력 폴백의 단일 소스 — PreviewStory(resolveAuthorName·초기 state)가 import해 사용 */
export const FALLBACK_AUTHOR_NAME = "어린 작가";

/**
 * 결제 CTA 동작 문구의 **단일 소스**. 가격은 붙이는 쪽에서 `DIGITAL_PRICE_LABEL`로 이어 붙인다.
 * 지금 소비자는 셋(`ChatPaywall.tsx` · `PaywallGate.tsx`→`BookPages.tsx` · `PreviewStory.tsx`
 * 인라인 해금 버튼) — [Q3 페이월 Fix round 3] 스윕에서 실제로 세 곳임을 확인했다.
 *
 * 🔴 [MON-P0-001] 왜 상수로 뽑았나 — 페이월 CTA가 **두 곳**에 있었고(잠금 지면 패널 +
 * 이미지 진행바 옆 해제 버튼), 화자 교체 때 한 곳만 고쳐 문구가 갈라졌다(라이브 실측으로 발견).
 * 두 버튼은 같은 결제를 열므로 문구가 달라질 이유가 없다.
 *
 * ⚠️ "끝까지 읽어주기"로 되돌리지 말 것 — 부모가 읽어준다는 뜻으로도, **아이가 조르는
 * 말로도** 읽힌다. 결제 시트 타이틀(PreviewStory "전체 동화책 받기")과 같은 말을 쓴다.
 * (`checkoutProduct.ts`의 가치 스택 "N가지 목소리로 끝까지 읽어주기"는 **기능 설명**이라 별개다.)
 *
 * [Q3 페이월 2026-08-30] OFF(미리보기 모델)는 결제 순간 완성된 책 전체를 즉시 건네므로
 * "전체 동화책 받기"가 그대로 참이다 — 바꾸지 않는다. ON(Q3)은 결제 순간 책이 아직 없고
 * 남은 대화만 열리므로, 같은 문구를 쓰면 버튼이 바로 위 패널 문장("이야기를 끝까지 만들고
 * 동화책 한 권으로 완성하려면 결제가 필요합니다")과 정면으로 모순된다.
 */
/**
 * 🟡 편집장 확인 대기 — 이 줄이 ON 문구의 유일한 원본이다. 패널 문장을 그대로 반사해
 * "무엇을 받는지"(책)와 "언제"(끝까지 만든 뒤)를 함께 말하되 즉시 인도를 암시하지 않는다.
 * 편집장이 다른 표현을 확정하면 이 한 줄만 바꾸면 된다 — 나머지 조립 로직은 안 건드린다.
 */
const PAYWALL_CTA_ACTION_ON_PENDING_EDITOR = "끝까지 만들고 책 받기";

export const PAYWALL_CTA_ACTION = isChatPaywallCopyEnabled()
  ? PAYWALL_CTA_ACTION_ON_PENDING_EDITOR
  : "전체 동화책 받기";

/** 말풍선 호칭: "{이름} 작가님". 이름이 없거나 폴백이면 "우리 작가님"("어린 작가 작가님" 방지). */
export function paywallAuthorLabel(authorName?: string): string {
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return "우리 작가님";
  return `${name} 작가님`;
}

/** 표지 바이라인: "{이름} 작가". 폴백이면 "어린 작가"만 ("어린 작가 작가" 방지). */
export function coverByline(authorName?: string): string {
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return FALLBACK_AUTHOR_NAME;
  return `${name} 작가`;
}

/**
 * 부모 프레임 subcopy 앞부분: "{이름}의 책". 폴백이면 "우리 아이의 책".
 * 🔴 "첫 책" 금지 — 두 번째 책에도 표시돼 거짓이 된다(2026-07-31 편집장 결정).
 */
export function paywallParentFrame(authorName?: string): string {
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return "우리 아이의 책";
  return `${name}의 책`;
}

/*
 * [2026-08-05 편집장 결정] `LOCKED_JOURNEY_BEATS`(잠긴 구간 구조 비트 티저) 삭제.
 * 페이월 게이트에서 그 줄을 걷어내 소비자가 0이 됐고, 쪽수는 Edge storyStructure를
 * 손으로 베낀 미러라 15장 전환·재저작마다 어긋날 자리였다(삭제 시점 값은 12/15/19로,
 * 15페이지 책에서 19쪽은 이미 존재하지 않았다). 되살릴 땐 미러 동기화 가드
 * (paywallCopy.test.ts의 storyStructure 교차 import)도 함께 복원할 것.
 */

/*
 * [2026-08-05 편집장 결정] `PAYWALL_ASSURANCE_LINE`("책이 잘못 만들어지면 전액 환불해 드려요") 삭제.
 *
 * 2026-08-02에 "결제 결정 시점에 안심을 준다"는 이유로 게이트에 표면화했는데, 게이트 CTA는
 * 돈이 나가는 지점이 아니라 **결제 시트를 여는 지점**이다. 시트는 한 탭 뒤에 있고 취소가 공짜라,
 * 같은 보증을 3초 간격으로 두 번 말하는 값을 하지 못했다(시트의 `RefundNotice`가 법적 단일 소스).
 * 게이트는 책 **안**에 있어 아이도 보는 면인데, 환불은 아이에게 아무 의미가 없다는 것도 이유다.
 *
 * ⚠️ 되살릴 때 주의 — 이 상수엔 "만족 보장으로 확장 금지"(`마음에`·`만족`·`이유 없이`·`무조건`)
 *    가드가 딸려 있었다(paywallCopy.test.ts, 같은 날 함께 삭제). 약관이 전자상거래법 17조 6항
 *    청약철회 **제한**을 원용하는 설계(§3-4b)라, 페이월이 만족 보장을 약속하면 약관과 모순된다.
 *    문구만 되살리고 가드를 빠뜨리면 그 모순이 무음으로 들어온다 — **가드부터 복원할 것.**
 */

/** 잠긴 페이지 번호 목록(무료 다음 장부터 끝까지) — 블러 썸네일 그리드용. 경계값은 빈 배열. */
export function lockedPageNumbers(freePages: number, totalPages: number): number[] {
  if (!Number.isFinite(freePages) || !Number.isFinite(totalPages)) return [];
  const start = Math.max(0, Math.floor(freePages)) + 1;
  const end = Math.floor(totalPages);
  if (end < start) return [];
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}
