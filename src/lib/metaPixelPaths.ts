/**
 * 메타 픽셀의 **판정 코어** — 어디서 쏴도 되는가.
 *
 * 🔴 **import 가 없다.** 그래야 `node --test`(Vite 밖)에서 **행동으로** 시험할 수 있다.
 *    1차 검수가 잡은 결함이 정확히 이것이었다 — 판정이 `metaPixel.ts` 안에 묻혀 있어서
 *    자[尺]가 **소스 문자열**밖에 못 쟀고, `pixelPathAllowed` 의 `!` 를 떼어 판정을 통째로
 *    뒤집어도 초록이었다. 순수 함수를 떼어 내면 미끼가 아니라 **입력**으로 증명된다.
 *    (선례: `perfTrackCore`.)
 */

/**
 * 🔴 **허용 목록**이다 — 차단 목록이 아니다. 새 라우트의 기본값이 **「안 보낸다」**여야 한다.
 *
 * 1차 검수가 차단 목록의 구멍을 실제로 찾았다: `/login?returnTo=%2Fpreview%2F<id>` 는
 * `/login` 이 차단 목록에 없어서 **책 경로를 쿼리에 달고 통과**했다. 목록을 늘리는 방식으로는
 * 다음 라우트에서 또 샌다.
 *
 * 여기 적힌 주소에는 **책 식별자가 들어갈 자리가 없다**(`App.tsx` 라우트와 대조해 골랐다).
 * ⚠️ 라우트를 추가하며 여기 넣기 전에 물을 것: 그 주소에 **식별자·토큰·쿼리**가 실리는가.
 */
/* [2026-10-18] `/parenting-test`(리드 마그넷) — 광고가 **여기에** 착지한다. 식별자 자리 없음(쿼리는 `?src=` 꼬리표뿐이고 호출자가 pathname만 넘긴다).
   빠지면 광고 착지 PageView가 0이 되어 메타가 랜딩 도달만 보고 학습한다(검수 W2). */
/* [2026-10-20 · ADR-0070] `/child-report`(기질 리포트 스모크) — 광고 착지. 식별자 자리 없음(쿼리는 `?src=`·`?paid=1`·`?resume=1` 뿐이고 호출자가 pathname만 넘긴다). */
export const ALLOWED_PATHS: readonly string[] = ['/', '/quest', '/classic', '/quick', '/payment/success', '/parenting-test', '/parentingtest', '/child-report', '/childreport'];

/** 경로 하나가 쏴도 되는 자리인가. 쿼리·해시는 들어오지 않는다(호출자가 `pathname` 만 넘긴다). */
export function pixelPathAllowed(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  /* 뒤 슬래시만 다른 주소를 같은 것으로 본다(`/quick/` → `/quick`). 루트는 그대로 둔다. */
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return ALLOWED_PATHS.includes(p);
}

/**
 * 🔴 **리퍼러도 같은 자로 잰다.** 픽셀은 `rl`(리퍼러)을 자동 전송한다 — 책 화면에서
 * `location.href='/'` 로 빠져나오면(로그아웃 `TopNav`, 오류 복구 `AppErrorBoundary`) 그다음
 * PageView 에 **책 주소가 실린다.** 경로만 보던 초판이 이걸 놓쳤다(1차 검수).
 *
 * 바깥 사이트(광고·검색)에서 온 것은 **허용한다** — 그게 우리가 재려는 유입이고, 남의 주소는
 * 우리 책 식별자가 아니다.
 */
export function referrerAllowed(referrer: string | null | undefined, selfOrigin: string): boolean {
  if (!referrer) return true; // 리퍼러 없음 = 직접 방문 — 샐 것이 없다
  try {
    const u = new URL(referrer);
    if (u.origin !== selfOrigin) return true; // 외부 유입
    return pixelPathAllowed(u.pathname);      // 우리 사이트 안에서 왔다면 그 경로도 허용이어야 한다
  } catch {
    return false; // 읽을 수 없으면 안전한 쪽
  }
}
