/**
 * 페이월 전환 UI 카피·파생값 — UI/페이월 레이어 전용.
 * ⚠️ 경계(확정 설계 2026-07-11): "작가님" 호명 문구는 북 세계 규칙상 책 본문에 유입 금지
 * (책 페이지엔 아이 미등장). 이 모듈은 결제 게이트 UI에서만 import한다.
 */

import { isChatPaywallCopyEnabled } from "./chatPaywallFlag.ts";

/** 작가명 미입력 폴백의 단일 소스 — PreviewStory(resolveAuthorName·초기 state)가 import해 사용 */
export const FALLBACK_AUTHOR_NAME = "어린 작가";

/**
 * 🔴 [Q3 페이월 Fix round 4 — 왜 CTA 상수가 둘로 갈렸나] round 3까지는 이 상수 하나를
 * 셋(`ChatPaywall.tsx` · `PaywallGate.tsx`→`BookPages.tsx` · `PreviewStory.tsx` 인라인
 * 해금 버튼)이 공유하며 `isChatPaywallCopyEnabled()`로 함께 분기했다. 그런데
 * `PaywallGate`·`PreviewStory`는 **플래그를 켠 뒤에도 옛 모델로 살아 있다** — 그 두 화면은
 * "책이 이미 존재하는" 상태에서 열리므로, 결제하면 그 순간 완성된 책 전체가 즉시 나온다
 * (플래그 플립 이전에 완주해 둔 미결제 이야기가 그 화면을 계속 만든다 — task-8-report의
 * `AppendixLockedCard`·`MyLibrary` 재판정과 같은 인구). 공유 상수가 ON을 가리키면 이 두
 * 화면도 "끝까지 만들고 책 받기"를 보여주게 되어, **실제로는 즉시 나오는 책을 아직 안
 * 나온 것처럼 말하는 거짓 라벨**이 라이브에 뜬다.
 * (🔴 2026-08-31 정정 — 종전 이 자리에 적혀 있던 근거 *"켜는 순서가 프런트 먼저라 그 창
 *  동안"* 은 낡았다. 순서는 **둘을 한 배포 창에서 함께 켠다**로 바뀌었고, 그래도 이 분기는
 *  필요하다 — 위 인구가 그 창이 아니라 **플립 이후에도** 남기 때문이다.)
 * 그래서 화면별로 상수를 쪼갠다:
 *   - `PAYWALL_CTA_ACTION`  — `PaywallGate`·`PreviewStory`(레거시 즉시인도 경로) 전용.
 *     **플래그를 아예 보지 않는다.** 두 소비처의 import를 안 건드리려고 이름을 그대로
 *     남겼다 — 이름을 정리하는 것보다 그 두 화면의 diff를 0으로 유지하는 쪽이 값지다.
 *   - `CHAT_PAYWALL_CTA_ACTION` — `ChatPaywall.tsx`(Q3 신모델) 전용. 이쪽만 플래그로 분기한다.
 * ⚠️ **나중에 합치지 말 것** — 합쳐도 되는 유일한 조건은 `PaywallGate`·`PreviewStory`가
 * 새 모델에서 **진짜로 도달 불가능**해졌다고 확인된 뒤뿐이다(Task 8 통합 이후 재검토 대상).
 * 그 전까지 합치면 이 주석이 막으려던 바로 그 창이 다시 열린다.
 */

/** 레거시 결제 CTA — 결제 즉시 완성된 책 전체를 건네는 미리보기 모델에서 항상 참이다. */
export const PAYWALL_CTA_ACTION = "전체 동화책 받기";

/**
 * [2026-09-04 편집장 확정 — 점화 Phase 1 Task 3] `ChatPaywall.tsx` 전용 ON 문구의 유일한
 * 원본. 패널 문장("이야기를 끝까지 만들고 동화책 한 권으로 완성하려면 결제가 필요합니다")을
 * 그대로 반사해 "무엇을 받는지"(책)와 "언제"(끝까지 만든 뒤)를 함께 말하되 즉시 인도를
 * 암시하지 않는다. 값은 그대로다 — 상수 이름에서 "편집장 확정 대기"를 뜻하던 접미사만
 * 걷어냈다(호출부는 이 이름을 참조하지 않는다, `CHAT_PAYWALL_CTA_ACTION`만 소비한다).
 */
const CHAT_PAYWALL_CTA_ACTION_ON = "끝까지 만들고 책 받기";

/** `ChatPaywall.tsx` 전용 CTA. OFF(문구 플래그 미설정)면 레거시와 같은 문구를 쓴다 —
 * ChatPaywall 자체가 서버 게이트가 켜졌을 때만 뜨는 화면이라 실제로 이 갈래를 타는 건
 * 수동 렌더(테스트 등)뿐이지만, 그 경우도 "오늘과 같은 문구"를 보여주는 게 안전하다. */
export const CHAT_PAYWALL_CTA_ACTION = isChatPaywallCopyEnabled()
  ? CHAT_PAYWALL_CTA_ACTION_ON
  : PAYWALL_CTA_ACTION;

/**
 * [2026-09-04 편집장 확정 — 점화 Phase 1 Task 3] [Fix round 1] `StoryStudio.openChatCheckout`
 * 이 DB row 생성을 못 미더워하며 페이월 화면에 남을 때 뜨는 방어 토스트. 실제로 뜰 일은
 * 드물다(정상 네트워크에선 `saveProgressToDb`가 곧바로 성공한다) — 값은 그대로, 이름에서
 * "편집장 확정 대기" 접미사만 걷어냈다. 값만 여기 있어 한 줄 교체로 끝난다 — 호출부는 이
 * 상수만 참조하고 리터럴을 복제하지 않는다.
 */
export const CHAT_CHECKOUT_SAVE_PENDING_TITLE = "이야기를 저장하는 중이에요";
export const CHAT_CHECKOUT_SAVE_PENDING_DESC = "잠시 후 결제 버튼을 다시 눌러주세요.";

/**
 * [2026-09-04 편집장 확정 — 점화 Phase 1 Task 3] [Fix round 2] `saveProgress`·
 * `saveProgressToDb`가 (드물게) 값을 반환하지 않고 throw할 때 뜨는 방어 토스트. 값이
 * 없어야 "무반응 버튼"이 아니라 "실패했다고 말하는 버튼"이 된다(Fix round 2 Important).
 */
export const CHAT_CHECKOUT_OPEN_FAILED_TITLE = "결제 화면을 열지 못했어요";
export const CHAT_CHECKOUT_OPEN_FAILED_DESC = "잠시 후 다시 눌러주세요.";

/** 말풍선 호칭: "{이름} 작가님". 이름이 없거나 폴백이면 "우리 작가님"("어린 작가 작가님" 방지). */
export function paywallAuthorLabel(authorName?: string): string {
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return "우리 작가님";
  return `${name} 작가님`;
}

/** 표지 바이라인: "{이름} 작가". 폴백이면 "어린 작가"만 ("어린 작가 작가" 방지). */
/** 표지 바이라인의 영어 짝 — 「어린 작가」에 해당한다. */
const FALLBACK_AUTHOR_NAME_EN = "a young author";

/**
 * 표지·뒤표지의 바이라인. **그 책의 언어를 따른다**(ADR-0052).
 *
 * 🔴 이 함수만 언어를 안 받아서, 영어 책 표지에 「지우 **작가**」가 박혀 있었다
 *    (검수 보너스 발견 2026-09-03). 게이트는 이 파일이 SCOPE 밖이라 초록이었다 —
 *    「다른 모듈에서 흘러드는 한글은 못 본다」는 그 한계의 실사례다. 그래서 이 파일도
 *    SCOPE에 넣었다(나머지 결제 문구는 부모 몫으로 등재).
 *
 * ⚠️ 이 파일의 나머지는 **결제 문구**라 한국어다(부모 채널). 언어를 따르는 것은
 *    **책 지면에 인쇄되는** 이 하나뿐이다 — 위치가 아니라 «누가 읽느냐»가 경계다.
 */
export function coverByline(authorName?: string, language?: string): string {
  const en = language === "en";
  const name = authorName?.trim();
  if (!name || name === FALLBACK_AUTHOR_NAME) return en ? FALLBACK_AUTHOR_NAME_EN : FALLBACK_AUTHOR_NAME;
  /* 「Written by」 — 「by」만 쓰면 두 글자라 게이트의 «문구인가» 판정에 안 걸리기도 하고,
     이 제품에서는 **아이가 글의 저자이고 그림은 AI**라(뒤표지 고지) 이쪽이 더 정확하다. */
  return en ? `Written by ${name}` : `${name} 작가`;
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

/**
 * 🔴 **결제 벽에서 가격을 말하는 한 줄** — 비로그인 부모가 보는 유일한 금액 표시다.
 *    (편집장 확정 2026-10-06 「안 2 — 버튼 위 한 줄」)
 *
 * ## 왜 생겼나 — 라이브 실측에서 드러난 구멍
 *
 * 결제 벽의 버튼이 로그인 여부로 갈린다:
 *   · 로그인함   → 「끝까지 만들고 책 받기 · ₩9,900」   ← 가격이 있다
 *   · 비로그인   → 「로그인하고 이어서 만들기」          ← **가격이 없다**
 *
 * 그래서 **처음 온 부모는 얼마인지 모르는 채 카카오 로그인부터** 해야 했다.
 * 그 화면 글자 전체에서 `9,900` 을 찾으면 **0건**이었다(2026-10-06 실측).
 * 비싸서 떠나는 것과 **몰라서** 떠나는 것은 다르다 — 뒤쪽은 되돌릴 수 있다.
 *
 * ## 왜 버튼 «위»인가 (안 1·3을 버린 이유)
 * - 버튼 **안**에 넣으면(안 1) 글자가 길어져 좁은 폰에서 두 줄이 되고,
 *   가격과 행동이 한 덩어리라 「가격을 읽고 → 결정」 순서가 흐려진다.
 * - 맨 위에 **크게** 두면(안 3) 숫자가 먼저 와 「얼마짜리 물건」으로 읽힌다.
 *   방금 아이가 네 번 답한 자리라 갑자기 상업적으로 보인다.
 * - 버튼 **위 한 줄**은 「무엇을 → 얼마에 → 누른다」 순서를 지킨다.
 *   2026-09-16 결정(「가격이 덧셈보다 먼저 온다」)과 같은 결이다.
 *
 * 🔴 「한 번 결제로 끝」을 **같이** 둔다 — 금액만 적으면 부모가 가장 먼저 품는 질문
 *    (「또 돈 나가나?」)이 그대로 남는다. 「평생·영구」로 바꾸지 말 것(지킬 수 없는 약속).
 */
/**
 * 🔴 **항목 «안쪽» 공백은 NBSP다.** 일반 공백을 쓰면 안 되는 자리다.
 *    한국어 `break-keep` 은 "공백에서만 줄을 끊는다"라, 항목 안 공백이 그대로 개행 지점이 된다.
 *    같은 사고가 이미 있었다 — 2026-08-05 390px 실측에서 「··· 평생 / 소장」으로 갈라져
 *    마지막 줄에 「소장」 한 단어만 남았다(`checkoutProduct.ts` 의 `NB` 주석).
 *    여기서도 **「않아요」가 혼자 다음 줄로** 떨어졌다(편집장 지적 2026-10-06).
 *    NBSP 로 묶으면 줄은 **항목과 항목 사이(" · ")에서만** 끊긴다. 되돌리지 말 것.
 */
export const CHAT_PAYWALL_PRICE_LINE_SUFFIX = "한 번 결제로 끝";

/** 가격 줄의 앞머리. 같은 이유로 NBSP — 「동화책 한 권」이 갈라지면 안 된다. */
export const CHAT_PAYWALL_PRICE_LINE_LEAD = "동화책 한 권";
