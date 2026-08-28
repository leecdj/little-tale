/**
 * [QA/캡처] URL `?character=` → 게임 데모의 주인공 스프라이트 경로.
 *
 * 왜 있나: 랜딩 게임 시연 영상은 **아이가 만든 주인공이 게임 안에서 뛰는 것**이 설득력의
 * 절반인데, `/game-demo`의 주인공은 힌트 카드 그림으로 하드코딩돼 있었다. 캡처가 진짜
 * 초상을 태우려면 파라미터가 필요하다(스펙 §4.1).
 *
 * 🔴 왜 화이트리스트가 필요한가: `/game-demo`는 **DEV 게이트가 없는 공개 라우트**다
 * (그 파일 주석 — "아이와 실기기에서 열어봐야 답이 나온다"). 값은 `cutoutPortraitSprite`를
 * 지나 `<img src>`까지 흘러가고, 컷아웃이 CORS로 실패해도 **원본 src를 그대로 유지한 채**
 * 폴백한다(`spriteCutout.ts`의 fallback). 즉 막지 않으면 임의의 외부 이미지가 우리 도메인
 * 화면에 뜬다.
 *
 * 🔴 왜 프리픽스 검사가 아니라 URL 파서인가 (reviewer 실측 2026-08-29):
 * 초안은 `startsWith("/")` · `!startsWith("//")` · `!includes("..")` 셋으로 막았는데
 * **`/\evil.example.com/x.png`가 셋을 전부 통과했다.** WHATWG URL은 http(s) 같은 special
 * scheme에서 경로 선두의 `\`를 `/`로 정규화하므로, 브라우저는 그 값을 `https://evil.example.com/x.png`
 * 로 읽는다. 문자열 규칙을 하나씩 더하는 방식은 이런 변형이 계속 나온다 —
 * 그래서 **브라우저가 실제로 쓰는 파서에 태워** 호스트가 바뀌는지로 판정한다.
 *
 * `qaSeed.ts`와 같은 자리다 — 검수 파라미터는 한 곳에 모아 둔다.
 */

/**
 * 판정 전용 기준 origin. 실제 origin(`window.location.origin`)을 쓰지 않는 이유는
 * 이 함수가 순수해야 `node --test`로 계약을 잠글 수 있기 때문이다. 리졸브 알고리즘은
 * origin과 무관하게 같으므로(WHATWG URL), 여기서 호스트가 안 바뀌면 실제 origin에서도 안 바뀐다.
 * `.invalid`는 RFC 2606이 예약한 절대 존재하지 않는 TLD다.
 */
const PROBE_ORIGIN = "https://capture.invalid";

export function characterFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get("character")?.trim();
  if (!raw) return null;
  // 절대경로만 받는다 — 상대경로·data:·blob:·http(s):는 여기서 걸린다
  if (!raw.startsWith("/")) return null;
  let u: URL;
  try {
    u = new URL(raw, PROBE_ORIGIN);
  } catch {
    return null;
  }
  // 호스트가 바뀌었다 = `//host` · `/\host` · 그 밖의 정규화 우회
  if (u.origin !== PROBE_ORIGIN) return null;
  // 정규화된 경로에 `..`가 남아 있으면 우리가 모르는 형태다
  if (u.pathname.includes("..")) return null;
  const result = u.pathname + u.search;
  // 🔴 왕복 자가검사 — 한 번의 리졸브만 보면 부족하다(reviewer 실측 2026-08-29 2차).
  //    `/..//evil.example.com/x.png`는 1차 파싱에서 origin이 그대로다(이미 path-absolute로
  //    들어가 경로 중간의 `//`가 authority로 안 읽힌다). 그런데 dot-segment가 접히면서
  //    pathname이 `//evil.example.com/x.png`가 되고, 소비부(`img.src`)가 이걸 **다시 파싱하는
  //    순간** 선두 `//`가 protocol-relative로 작동해 외부 호스트가 된다.
  //    그래서 소비부가 겪을 **두 번째 파싱을 여기서 미리 재현**한다. 패턴을 나열하는 대신
  //    "재파싱해도 같은 출처인가"로 판정하므로 앞으로 나올 변형도 같은 그물에 걸린다.
  let again: URL;
  try {
    again = new URL(result, PROBE_ORIGIN);
  } catch {
    return null;
  }
  if (again.origin !== PROBE_ORIGIN) return null;
  return result;
}
