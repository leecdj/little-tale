// 질문 읽어주기(kind:question) 비용 가드 — 순수 로직(버킷 키 + 한도 판정).
// 카운터 저장/증가는 DB RPC(increment_tts_counters)가 담당; 여기선 키 생성과 판정만.
export interface Counts { global: number; ip: number; story: number }
export interface Limits { global: number; ip: number; story: number }

function pad(n: number): string { return String(n).padStart(2, "0"); }

/**
 * 버킷 네임스페이스 — 경로별로 예산을 분리한다.
 * `""`(기본) = 질문 읽어주기의 **기존 키 그대로**(byte-동일, 회귀 0).
 * `"page"` = 책 읽어주기 — 질문 예산을 갉아먹지 않도록 별도 버킷.
 */
function ns(scope: string): string {
  return scope ? `${scope}:` : "";
}

/** 전역 일일 버킷 — global:[scope:]YYYY-MM-DD (UTC). */
export function globalDayKey(d: Date, scope = ""): string {
  return `global:${ns(scope)}${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * X-Forwarded-For에서 레이트리밋에 쓸 클라이언트 IP를 고른다 — **첫 홉**.
 *
 * ⚠️ [2026-07-30 실측으로 정정] 2026-07-28에 "마지막 홉"으로 바꿨다가 **되돌렸다.**
 * 근거였던 "프록시가 클라 XFF 뒤에 실제 IP를 append한다"는 전제가 **틀렸다.**
 * 표준 XFF는 `<클라이언트>, <프록시1>, <프록시2>` 순이라 클라이언트가 **앞**이고
 * 프록시가 자기 주소를 뒤에 붙인다 — 즉 마지막 홉은 클라이언트가 아니라 인프라다.
 *
 * 프로덕션 `tts_usage` 실측(2026-07-29 15:00~15:11 UTC):
 *   마지막 홉이 `99.82.168.48`~`.77` 사이에서 **요청마다 회전**했고, 155회 요청
 *   (스푸핑 75 + 대조군 80)에서 어떤 버킷도 3을 넘지 못했다 → IP 축 전면 무효.
 *   `ip:` · `ip:llm-chat:` · `ip:page:` · `ip:img-char:` 스코프가 모두 같은 증상이었다.
 *
 * 그래서 **첫 홉으로 되돌린다**: 정직한 트래픽에서는 실제 클라이언트 IP라 축이 작동한다.
 * 남는 한계는 **공격자가 XFF를 직접 보내면 위조 가능**하다는 것 — 되돌리기 전과 동일한
 * 상태이고, 이 플랫폼의 XFF만으로는 신뢰 가능한 클라 IP를 얻을 수 없다는 게 실측 결론이다.
 * 근본 해결은 신뢰 헤더 확보 또는 per-user 축(BACKLOG W5-1)이며 별도 과제로 남긴다.
 *
 * IPv6·포트·공백을 그대로 통과시킨다 — 키의 유일성만 중요하고 파싱 정확도는 불필요하다.
 * 길이 상한 64: `tts_usage.bucket`이 PK라 무한 문자열이 오면 테이블이 팽창한다.
 */
export function clientIpFromXff(xff: string | null | undefined): string {
  const hops = (xff ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const first = hops.length ? hops[0] : "";
  return first ? first.slice(0, 64) : "unknown";
}

/** per-IP 10분 버킷 — ip:[scope:]<ip>:YYYYMMDDHHmm (분을 10분 단위로 내림, UTC). */
export function ipWindowKey(ip: string, d: Date, scope = ""): string {
  const min10 = Math.floor(d.getUTCMinutes() / 10) * 10;
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(min10)}`;
  return `ip:${ns(scope)}${ip}:${stamp}`;
}

/** per-story 누적 버킷 — story:[scope:]<storyId>. */
export function storyKey(storyId: string, scope = ""): string {
  return `story:${ns(scope)}${storyId}`;
}

/** post-increment 카운트가 어느 한 차원이라도 한도를 초과하면 true. */
export function isRateLimited(c: Counts, l: Limits): boolean {
  return c.global > l.global || c.ip > l.ip || c.story > l.story;
}

/** env getter로 한도 해석(기본 20000/60/200).
 * story 기본 200 근거(2026-07-11): 버블 3개 체제에서 세션당 캐시 미스 최대 ~45(Strong 15문항×3)
 * — 구 40은 단일 질문 시대 값이라 정상 사용도 걸렸음(story:anon 429 인시던트). */
export function resolveLimits(get: (k: string) => string | undefined): Limits {
  const num = (k: string, dflt: number) => {
    const v = Number(get(k));
    return Number.isFinite(v) && v > 0 ? v : dflt;
  };
  return {
    global: num("TTS_Q_GLOBAL_DAILY_MAX", 20000),
    ip: num("TTS_Q_IP_WINDOW_MAX", 60),
    story: num("TTS_Q_STORY_MAX", 200),
  };
}

/**
 * 책 읽어주기(kind:page) 한도. 질문과 **분리된 예산**이다.
 *
 * 왜 필요한가(2026-07-26 감사 P0-3): 레이트리밋 블록이 `kind === "question"` 안에만 있어
 * page 경로는 **무인증·무제한**이었다. `kind`의 기본값이 `"page"`이고 캐시 키가
 * `{storyId}/{page}-{persona}.mp3`라 **storyId만 매번 바꾸면 100% 캐시 미스** →
 * 매 요청이 실제 합성으로 이어져 월 플랜을 수 분에 소진할 수 있었다.
 * (완주 1회 ≈ 474 크레딧 · 월 200k ≈ 420 완주분 실측 기준.)
 *
 * 기본값 근거 — 정상 사용을 막지 않는 선에서 무한만 끊는다:
 * - story 300: 20페이지 × 페르소나 5종 = 100이 상한이고 재생은 캐시 히트(비용 0) → 3배 여유
 * - ip 120/10분: 부모가 한 권을 통독하며 새로 합성해도 20~30건 수준 → 4배 여유
 * - global 20000/일: 질문과 동일 — 전체 비용 천장
 */
export function resolvePageLimits(get: (k: string) => string | undefined): Limits {
  const num = (k: string, dflt: number) => {
    const v = Number(get(k));
    return Number.isFinite(v) && v > 0 ? v : dflt;
  };
  return {
    global: num("TTS_PAGE_GLOBAL_DAILY_MAX", 20000),
    ip: num("TTS_PAGE_IP_WINDOW_MAX", 120),
    story: num("TTS_PAGE_STORY_MAX", 300),
  };
}

/**
 * 챗 턴 원테이크(kind:turn) 한도. 질문·페이지와 **분리된 예산**이다 (ADR-0041).
 *
 * 왜 분리하나: 제공사가 다르고(Gemini) **지갑이 이미지와 공유**라, 이 경로가 폭주하면
 * 음성이 아니라 **그림 생성이 429로 죽는다.** 예산을 섞으면 어느 쪽이 태웠는지도 못 가른다.
 *
 * 기본값 근거 — 정상 사용을 막지 않는 선에서 무한만 끊는다:
 * - story 40: 한 세션의 턴 수는 sprout 10문항이 상한이고 재생은 캐시 히트(비용 0) → 4배 여유
 * - ip 20/10분: 한 아이가 10분에 20턴을 새로 합성할 일은 없다(정상 세션 전체가 ~10턴)
 * - global 5000/일: 질문(20000)보다 **낮게** 잡는다 — 턴 1건이 버블 N건을 대체하므로
 *   같은 사용량이면 호출 수가 줄고, 무엇보다 이미지와 지갑을 나눠 쓰므로 천장이 더 낮아야 한다.
 */
export function resolveTurnLimits(get: (k: string) => string | undefined): Limits {
  const num = (k: string, dflt: number) => {
    const v = Number(get(k));
    return Number.isFinite(v) && v > 0 ? v : dflt;
  };
  return {
    global: num("TTS_TURN_GLOBAL_DAILY_MAX", 5000),
    ip: num("TTS_TURN_IP_WINDOW_MAX", 20),
    story: num("TTS_TURN_STORY_MAX", 40),
  };
}
