/**
 * rateLimit.ts — 유료 API를 부르는 Edge 함수 공용 비용 가드 (IO 래퍼).
 *
 * ## 왜 필요한가 (2026-07-26 감사 P0-1)
 * Edge Function 대부분이 `verify_jwt = false`라 **무인증으로 도달 가능**한데, 이들은
 * OpenAI(gpt-4o)·Gemini(이미지) 같은 **건당 실제 과금** API를 부른다. 레이트리밋 소비부는
 * `generate-tts` 한 곳뿐이었다. 프로덕션 실측으로 게이트웨이 통과가 확인됐다
 * (인증 헤더 없이 호출 → 401이 아니라 400 = 앱 핸들러 도달).
 *
 * 가장 비싼 표적은 `generate-character-images` — 요청 1건이 Gemini 이미지 3장 + Vision 3콜이다.
 *
 * ## 왜 콘솔 예산 캡만으로는 부족한가
 * OpenAI는 진짜 하드캡이 있지만, **Google Cloud 예산은 기본이 "알림"이지 차단이 아니다.**
 * 일일 할당량으로 상한을 두더라도 그건 하루치 총량(백스톱)이고, 짧은 시간에 태우는 것은
 * 못 막는다. 실질 방어선은 여기다.
 *
 * ## 설계
 * - 저장·증가는 기존 `increment_tts_counters` RPC를 **그대로 재사용**한다(마이그레이션 0건).
 *   RPC는 임의 텍스트 버킷 3개를 원자적으로 +1하고 카운트를 돌려주는 범용 구조다.
 * - 키 생성·판정 순수 로직은 `./tts/rateLimit.ts`가 이미 갖고 있고 테스트도 돼 있다.
 *   ⚠️ 그 파일을 **옮기지 않는다** — `generate-tts`가 그걸 쓰는 채로 프로덕션에서 방금
 *   검증됐다(2026-07-29, tts_usage 버킷 생성 실측). 옮기면 재배포·재검증이 필요해진다.
 * - 3번째 축: `subject`(storyId 등)가 있으면 그것으로, 없으면 **per-IP 일일** 버킷으로 떨어진다.
 *   상수를 쓰면 그 버킷이 전 유저 공용이 되어 한 명 때문에 전체가 막힌다.
 *
 * ## fail-closed
 * RPC가 실패하면 통과가 아니라 **차단**이다. fail-open이면 카운터가 죽는 순간 방어도 함께
 * 죽어 "가드가 있다"는 착각만 남는다. 대가: DB 장애 시 생성이 멈춘다.
 */
import { globalDayKey, ipWindowKey, isRateLimited, clientIpFromXff, type Limits } from "./tts/rateLimit.ts";
import { corsHeaders } from "./constants.ts";

export type { Limits };

/**
 * 요청자 IP — 프록시 체인의 **마지막** 홉. 없으면 "unknown"(버킷을 공유하나 무한보다 낫다).
 *
 * [보안 2026-07-28 P1-4] 구현은 `clientIpFromXff`(tts/rateLimit.ts)에 단일화했다.
 * 구 동작은 **첫 항목**이었는데 그건 요청자가 자유롭게 채우는 값이라, 매 요청 랜덤 XFF만
 * 보내면 IP 축이 무력화됐다. 이 가드는 `generate-character-images`(요청당 Gemini 3장+Vision 3콜)
 * 를 포함한 유료 API 7개가 쓰므로, TTS만 고치고 여기를 두면 더 비싼 표적이 그대로 열린다.
 * ⚠️ `guardPaidCall`을 subject 없이 호출하면 ip축과 3번째 축이 **둘 다 이 값**으로 붕괴한다
 * (`generate-character-images/index.ts` 사례) — 그 경우 남는 방어는 전역 상한뿐이다.
 */
export function clientIp(req: Request): string {
  return clientIpFromXff(req.headers.get("x-forwarded-for"));
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** per-IP 일일 버킷 — subject가 없을 때의 3번째 축. */
function ipDayKey(ip: string, d: Date, scope: string): string {
  return `ipday:${scope}:${ip}:${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** subject(storyId 등) 누적 버킷. */
function subjectKey(subject: string, scope: string): string {
  return `subj:${scope}:${subject}`;
}

interface RpcClient {
  rpc(
    name: string,
    args: Record<string, string>,
  ): Promise<{ data: unknown; error: { message: string } | null }>;
}

function limited(status: number, code: string): Response {
  return new Response(JSON.stringify({ error: code }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * 유료 호출 **직전에** 부른다. 통과면 null, 차단이면 Response.
 *
 * @param scope  예산 네임스페이스("img" · "img-char" · "llm" …). 경로마다 분리해야
 *               한쪽 트래픽이 다른 쪽 예산을 갉아먹지 않는다.
 * @param subject storyId 등 3번째 축. 없으면 per-IP 일일 버킷으로 대체된다.
 */
export async function enforceRateLimit(
  supabase: RpcClient,
  req: Request,
  scope: string,
  limits: Limits,
  subject?: string | null,
): Promise<Response | null> {
  const now = new Date();
  const ip = clientIp(req);
  const third = typeof subject === "string" && subject.trim()
    ? subjectKey(subject.trim(), scope)
    : ipDayKey(ip, now, scope);

  try {
    const { data, error } = await supabase.rpc("increment_tts_counters", {
      p_global: globalDayKey(now, scope),
      p_ip: ipWindowKey(ip, now, scope),
      p_story: third,
    });
    if (error) {
      console.error(`[rateLimit:${scope}] RPC failed, fail-closed:`, error.message);
      return limited(503, "RATE_LIMIT_UNAVAILABLE");
    }
    const row = (Array.isArray(data) ? data[0] : data) as
      | { global_count: number; ip_count: number; story_count: number }
      | undefined;
    if (!row) {
      console.error(`[rateLimit:${scope}] RPC returned no row, fail-closed`);
      return limited(503, "RATE_LIMIT_UNAVAILABLE");
    }
    if (isRateLimited({ global: row.global_count, ip: row.ip_count, story: row.story_count }, limits)) {
      console.warn(`[rateLimit:${scope}] blocked ip=${ip} third=${third} counts=`, row);
      return limited(429, "RATE_LIMITED");
    }
    return null;
  } catch (e) {
    console.error(`[rateLimit:${scope}] threw, fail-closed:`, e instanceof Error ? e.message : e);
    return limited(503, "RATE_LIMIT_UNAVAILABLE");
  }
}

/**
 * 편의 래퍼 — service_role 클라이언트 생성까지 대신한다. 호출부는 2줄로 끝난다.
 *
 * ```ts
 * const blocked = await guardPaidCall(req, "llm-chat", CHAT_LLM_LIMITS_DEFAULT, "CHAT_RL");
 * if (blocked) return blocked;
 * ```
 *
 * env가 없으면 **503(fail-closed)** — 카운터를 못 세는 상태로 유료 API를 부르지 않는다.
 */
export async function guardPaidCall(
  req: Request,
  scope: string,
  defaults: Limits,
  envPrefix: string,
  subject?: string | null,
): Promise<Response | null> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    console.error(`[rateLimit:${scope}] env missing — fail closed`);
    return limited(503, "RATE_LIMIT_UNAVAILABLE");
  }
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  return enforceRateLimit(
    createClient(url, key) as unknown as RpcClient,
    req,
    scope,
    limitsFromEnv((k) => Deno.env.get(k), envPrefix, defaults),
    subject,
  );
}

/** env getter로 한도 해석. 0·음수·비수치는 기본값으로 되돌린다(오타로 서비스가 멈추지 않게). */
export function limitsFromEnv(
  get: (k: string) => string | undefined,
  prefix: string,
  dflt: Limits,
): Limits {
  const num = (k: string, d: number) => {
    const v = Number(get(`${prefix}_${k}`));
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  return {
    global: num("GLOBAL_DAILY_MAX", dflt.global),
    ip: num("IP_WINDOW_MAX", dflt.ip),
    story: num("SUBJECT_MAX", dflt.story),
  };
}

/**
 * 이미지 생성 기본 한도.
 * 근거: 책 1권 ≈ 페이지 20 + 표지 ≈ 21장, 프런트 동시성 5(`IMAGE_GEN_CONCURRENCY`).
 * - ip 90/10분  = 활성 1명이 10분에 20~30장을 쓰므로 3배 여유
 * - subject 60  = 한 스토리가 21장 + 재시도 여유
 * - global 3000/일 = 약 140권/일. Gemini 일일 할당량(백스톱)보다 먼저 걸리게 둔다
 */
export const IMAGE_LIMITS_DEFAULT: Limits = { global: 3000, ip: 90, story: 60 };

/**
 * 캐릭터 이미지 기본 한도 — **요청 1건 = Gemini 3장 + Vision 3콜**이라 가장 비싸다.
 * 캐릭터는 이야기 시작 때 한 번(+ 다시 그리기 몇 번) 만들면 끝이라 훨씬 좁혀도 안전하다.
 */
export const CHARACTER_IMAGE_LIMITS_DEFAULT: Limits = { global: 400, ip: 12, story: 20 };

/**
 * 챗 계열 LLM 기본 한도 (`story-questions` · `story-hints`).
 * 호출이 잦다 — 책 1권에 질문 10회 + 힌트, 게다가 홈 진입마다 warmup 1회가 더 붙는다.
 * 넉넉히 잡되 봇이 홈을 두드리는 패턴은 걸리게.
 */
export const CHAT_LLM_LIMITS_DEFAULT: Limits = { global: 8000, ip: 60, story: 300 };

/**
 * 책 생성 계열 LLM 기본 한도 (`generate-story-pages` · `generate-preview-pages` · `chat-summary-titles`).
 * 호출은 드물지만(권당 1~2회) **건당 가장 비싸다** — 20페이지 gpt-4o 생성이 여기 있다.
 * 그래서 챗 계열보다 훨씬 좁게 잡는다.
 */
export const BOOK_LLM_LIMITS_DEFAULT: Limits = { global: 1500, ip: 20, story: 60 };
