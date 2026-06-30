// 질문 읽어주기(kind:question) 비용 가드 — 순수 로직(버킷 키 + 한도 판정).
// 카운터 저장/증가는 DB RPC(increment_tts_counters)가 담당; 여기선 키 생성과 판정만.
export interface Counts { global: number; ip: number; story: number }
export interface Limits { global: number; ip: number; story: number }

function pad(n: number): string { return String(n).padStart(2, "0"); }

/** 전역 일일 버킷 — global:YYYY-MM-DD (UTC). */
export function globalDayKey(d: Date): string {
  return `global:${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** per-IP 10분 버킷 — ip:<ip>:YYYYMMDDHHmm (분을 10분 단위로 내림, UTC). */
export function ipWindowKey(ip: string, d: Date): string {
  const min10 = Math.floor(d.getUTCMinutes() / 10) * 10;
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(min10)}`;
  return `ip:${ip}:${stamp}`;
}

/** per-story 누적 버킷. */
export function storyKey(storyId: string): string {
  return `story:${storyId}`;
}

/** post-increment 카운트가 어느 한 차원이라도 한도를 초과하면 true. */
export function isRateLimited(c: Counts, l: Limits): boolean {
  return c.global > l.global || c.ip > l.ip || c.story > l.story;
}

/** env getter로 한도 해석(기본 20000/60/40). */
export function resolveLimits(get: (k: string) => string | undefined): Limits {
  const num = (k: string, dflt: number) => {
    const v = Number(get(k));
    return Number.isFinite(v) && v > 0 ? v : dflt;
  };
  return {
    global: num("TTS_Q_GLOBAL_DAILY_MAX", 20000),
    ip: num("TTS_Q_IP_WINDOW_MAX", 60),
    story: num("TTS_Q_STORY_MAX", 40),
  };
}
