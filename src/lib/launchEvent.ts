/**
 * launchEvent.ts — 런칭 오픈 이벤트 띠의 **문구와 수명**(순수).
 *
 * ## 왜 있나 (2026-10-06 편집장 확정)
 * 10/7 런칭과 함께 인스타에서 「50가족 무료 체험권」 응모가 열린다(~10/13 응모 · 10/14 발표).
 * 그런데 **랜딩에는 체험권 언급이 0건**이었다 — 인스타 소개에 체험권이 걸리는데 링크를 타고
 * 온 부모가 사이트에서 그 말을 못 본다. 응모는 인스타에서만 받으므로 이 띠는 **사이트에서
 * 인스타로 돌려보내는 문구**다(사이트에 응모 폼을 만들지 않는다).
 *
 * ## 🔴 수명이 코드에 박혀 있는 이유
 * 발표(10/14) 뒤에 「응모하세요」가 남아 있으면 **끝난 이벤트를 파는 거짓 문구**가 된다.
 * 사람이 내리는 것에 의존하면 반드시 남는다(배포 한 번이 더 필요하고, 그 날 아무도 이걸
 * 기억하지 않는다). 그래서 날짜가 지나면 **스스로 사라진다.**
 *
 * ⚠️ 경계는 **KST 날짜**로 본다. UTC로 재면 한국의 10/14 00:00~09:00에 띠가 살아남는다 —
 *    발표 당일 아침 9시간이 정확히 그 구간이라, 가장 사람이 많이 올 시간에 거짓 문구가 선다.
 */
import { BUSINESS_INFO } from "./businessInfo.ts";

/** 띠에 적히는 문장 — 편집장 확정 원문(2026-10-06). 손으로 바꾸지 않는다. */
export const LAUNCH_EVENT_BANNER_COPY =
  "오픈 이벤트 · 50가족 무료 체험권 (~10/13 응모) · 인스타그램에서 확인하세요 →";

/**
 * 누르면 가는 곳. **프로필**이다 — 10/7 20:00 런칭 캐러셀이 올라가면 게시물 주소로 바꾼다
 * (편집장 지시). 그때 이 상수만 고치면 되고 화면은 안 건드린다.
 * 🔴 주소를 여기 직접 적지 않는다 — `BUSINESS_INFO`가 단일 소스이고 푸터가 같은 값을 쓴다.
 */
export const LAUNCH_EVENT_BANNER_HREF = BUSINESS_INFO.instagramUrl;

/**
 * 이 날(KST)**부터** 띠를 숨긴다. 10/13까지 보이고 10/14(발표일)에 사라진다.
 * 🔴 응모 마감(10/13)이 아니라 **발표일**을 경계로 두는 이유: 마감일 당일에도 응모가 들어오고,
 *    그 날 띠가 없으면 마지막 하루를 버린다.
 */
export const LAUNCH_EVENT_HIDE_FROM_KST = "2026-10-14";

/** `Date` → KST 날짜 문자열(`YYYY-MM-DD`). 사전식 비교가 되도록 0 패딩한다. */
export function kstDateString(now: Date): string {
  // KST = UTC+9, 서머타임 없음 — 오프셋을 더해 UTC 필드로 읽으면 그게 KST 벽시계다.
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** 지금 이 띠를 보여도 되는가. 경계일 `00:00 KST`에 즉시 거짓이 된다. */
export function isLaunchEventBannerVisible(now: Date): boolean {
  return kstDateString(now) < LAUNCH_EVENT_HIDE_FROM_KST;
}
