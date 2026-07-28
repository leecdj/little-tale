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
