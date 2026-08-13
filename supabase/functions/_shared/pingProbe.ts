/**
 * pingProbe.ts — 외부 감시가 "이 함수가 살아 있는가"를 **상태코드만으로** 물을 수 있게 한다.
 *
 * ## 왜 필요한가
 *
 * 2026-08-13에 `generate-images`가 모듈 평가 중 죽어(원격 WASM 의존) **전면 사망**했는데
 * 아무도 몰랐다. 무관한 작업 중 우연히 발견했다. 기록: `docs/history/incidents/2026-08-13-…`
 *
 * 그래서 외부 감시를 붙이려 했더니 문제가 하나 있었다 — **살아 있을 때도 죽었을 때도 HTTP 500**이다.
 * 맨몸 GET은 `req.json()`에서 먼저 터지므로 살아 있어도 500(`Unexpected end of JSON input`)이고,
 * 죽으면 플랫폼이 500(`WORKER_ERROR`)을 준다. 상태코드로는 구분이 안 되고 **본문 키워드**로만 갈렸다.
 *
 * 키워드 감시는 무료 감시 서비스마다 **유료로 돌릴 수 있는 기능**이다(UptimeRobot은 Slack·webhook을
 * 유료로 돌려 뒀다 — 2026-08-13 실확인). 감시의 생사를 남의 가격 정책에 맡기지 않기 위해,
 * **우리가 200을 말한다.**
 *
 * ## 계약
 *
 * - `?ping=1` → 즉시 `200 "ok"`. 인증 불필요(이 함수들은 이미 `verify_jwt=false`이고, 이 응답은
 *   아무것도 노출하지 않는다). 커스텀 헤더가 필요 없으므로 **무료 티어 감시로 충분**하다.
 * - 워커가 모듈 로드에서 죽으면 이 코드에 **도달조차 못 하므로** 플랫폼이 500을 준다 → 빨간불.
 * - 비용 0: 본문을 읽지 않고, 외부 API를 부르지 않고, `bumpFunnel`을 타지 않는다(지표 오염 0).
 *
 * ## 🔴 호출 위치 불변식
 *
 * **반드시 `req.json()`보다 먼저 부른다.** 뒤에 두면 맨몸 GET이 본문 파싱에서 먼저 터져
 * 500을 돌려주고, 그러면 살아 있는 함수가 죽은 것으로 보인다 — 감시가 거짓말을 하게 된다.
 * 이 순서는 `pingProbe.test.ts`가 소스 줄 번호로 강제한다.
 */

/** `?ping=1`이면 200 응답, 아니면 `null`(평소 경로로 계속 진행). */
export function pingResponse(req: Request): Response | null {
  let ping: string | null = null;
  try {
    ping = new URL(req.url).searchParams.get("ping");
  } catch {
    return null; // URL 파싱 실패는 감시가 아니다 — 평소 경로로 보낸다
  }
  if (ping !== "1") return null;

  return new Response("ok", {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
