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
 * - 2번째 축(10분 창) · 3번째 축: **계정(actor)이 있으면 계정으로, 없으면 IP로** 떨어진다.
 *   3번째 축은 호출부가 `subject`(storyId 등)를 주면 그게 우선이다.
 *   상수를 쓰면 그 버킷이 전 유저 공용이 되어 한 명 때문에 전체가 막힌다.
 *
 * ## 왜 IP가 아니라 계정인가 (2026-07-31)
 * IP 축은 **한국 모바일에서 무고한 사용자를 막는다.** 통신 3사는 CGNAT라 수백~수천 명이
 * 공인 IP 하나를 공유하고, 우리 주 사용자는 부모 폰이다. 카페·학교 와이파이도 같다.
 * 실측(2026-07-30): `ipday:img-char:<한 사용자 IP>` 카운트 32 → `img-char`의 3번째 축
 * 한도 20 초과로 429. 캐릭터 생성·미리보기 이미지가 그 IP에서 전부 죽었다. 한 사람이
 * 그랬으니 CGNAT 뒤 수백 명이면 아침에 다 태우고 나머지는 하루 종일 못 쓴다.
 *
 * 이제 채팅 진입 로그인(ADR-0026)이 라이브고 익명 로그인도 정상 세션이라 **실사용 요청에는
 * 항상 계정 JWT가 있다.** 그래서 축을 계정으로 옮긴다. JWT가 없는 요청(순수 curl 등)은
 * 예전 그대로 IP 버킷으로 떨어지므로 무인증 남용 방어는 유지된다.
 *
 * ⚠️ **JWT 서명은 검증하지 않는다**(`actorFromAuthHeader` 주석 참조). 이 축들은 원래부터
 * 공격자 통제 값이었다 — XFF는 위조 가능하고(`clientIpFromXff` 주석의 실측), `subject`는
 * 호출자가 보내는 문자열이다. 즉 적대적 방어선은 예나 지금이나 **global 축**이고, 계정 축은
 * "정직한 트래픽의 공정 분배 + 사고성 폭주 차단"이 목적이다. 계정으로 바꿔도 적대적 강도는
 * 그대로이고 정직한 사용자 경험만 크게 나아진다.
 *
 * ## fail-closed
 * RPC가 실패하면 통과가 아니라 **차단**이다. fail-open이면 카운터가 죽는 순간 방어도 함께
 * 죽어 "가드가 있다"는 착각만 남는다. 대가: DB 장애 시 생성이 멈춘다.
 */
import { globalDayKey, ipWindowKey, isRateLimited, clientIpFromXff, type Limits } from "./tts/rateLimit.ts";
import { corsHeaders } from "./constants.ts";

export type { Limits };

/**
 * 요청자 IP — 프록시 체인의 **첫** 홉. 없으면 "unknown"(버킷을 공유하나 무한보다 낫다).
 *
 * 구현은 `clientIpFromXff`(tts/rateLimit.ts)에 단일화했다 — 근거·실측은 그 함수 주석 참조.
 * ⚠️ 2026-07-28에 마지막 홉으로 바꿨다가 **2026-07-30 프로덕션 실측으로 되돌렸다**
 * (마지막 홉 = 회전하는 플랫폼 프록시라 IP 축이 전면 무효였다).
 *
 * 이 가드는 `generate-character-images`(요청당 Gemini 3장+Vision 3콜)를 포함한 유료 API 7개가 쓴다.
 * **계정 JWT가 없는 요청에서만** 축으로 쓰인다 — 있으면 계정 축이 대신한다(파일 상단 주석).
 */
export function clientIp(req: Request): string {
  return clientIpFromXff(req.headers.get("x-forwarded-for"));
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** UTC 날짜(YYYY-MM-DD) — 일일 버킷 접미사. */
function dayStamp(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * 10분 창 스탬프(UTC) — `ipWindowKey`와 **같은 경계**여야 한다.
 * 다르면 계정 요청과 무인증 요청이 서로 다른 시각에 창을 갈아 끼워 한도 해석이 흔들린다.
 * (드리프트는 `rateLimit.test.ts`의 "계정 창 경계 == IP 창 경계" 테스트가 잡는다.)
 */
function windowStamp(d: Date): string {
  const min10 = Math.floor(d.getUTCMinutes() / 10) * 10;
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(min10)}`;
}

/** per-IP 일일 버킷 — 계정도 subject도 없을 때의 3번째 축. */
function ipDayKey(ip: string, d: Date, scope: string): string {
  return `ipday:${scope}:${ip}:${dayStamp(d)}`;
}

/** subject(storyId 등) 누적 버킷. */
function subjectKey(subject: string, scope: string): string {
  return `subj:${scope}:${subject}`;
}

/** per-계정 10분 창 버킷 — 2번째 축(계정이 있을 때). */
function actorWindowKey(actor: string, d: Date, scope: string): string {
  return `usr:${scope}:${actor}:${windowStamp(d)}`;
}

/** per-계정 일일 버킷 — subject가 없을 때의 3번째 축(계정이 있을 때). */
function actorDayKey(actor: string, d: Date, scope: string): string {
  return `usrday:${scope}:${actor}:${dayStamp(d)}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** JWT payload(base64url) → 객체. 실패는 전부 null(호출부가 IP 축으로 폴백한다). */
function decodeJwtPayload(seg: string): Record<string, unknown> | null {
  try {
    const b64 = seg.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    // user_metadata에 한글이 들어오므로 latin1(atob 결과)이 아니라 UTF-8로 디코드해야 한다.
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/**
 * Authorization 헤더 → 레이트리밋 계정 축(user id). 판정 불가면 null(→ IP 축 폴백).
 *
 * **`role === "authenticated"` + UUID `sub`만 통과시킨다.** 이 두 조건이 계약의 핵심이다:
 * 프런트 직접 fetch 호출부 상당수가 Authorization에 **publishable(anon) 키**를 싣는데,
 * 그 JWT는 `role: "anon"`이고 `sub`가 없다. 만약 그런 토큰을 그대로 받아들이면 **전 방문자가
 * 버킷 하나를 공유**해 IP 축보다 오히려 나빠진다. 익명 로그인 사용자도 `role`은
 * `authenticated`(+`is_anonymous: true`)라 정상적으로 자기 축을 갖는다.
 *
 * ⚠️ **서명을 검증하지 않는다.** 검증하려면 매 유료 호출마다 auth 왕복(챗 지연에 직결)이
 * 붙는데, 얻는 게 없다 — 이 축들은 이미 공격자 통제 값이다(XFF 위조 가능, subject는 호출자
 * 문자열). 적대적 방어선은 global 축이고 그건 그대로다. 자세한 근거는 파일 상단 주석.
 * 길이 상한 4096: 거대한 헤더로 atob/JSON.parse를 태우지 않게.
 */
export function actorFromAuthHeader(auth: string | null | undefined): string | null {
  const raw = (auth ?? "").trim();
  if (!raw || raw.length > 4096) return null;
  const token = /^bearer\s/i.test(raw) ? raw.slice(raw.indexOf(" ") + 1).trim() : raw;
  const parts = token.split(".");
  if (parts.length !== 3) return null; // JWT가 아님(sb_publishable_… 등 신형 키)
  const payload = decodeJwtPayload(parts[1]);
  if (!payload || payload.role !== "authenticated") return null;
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  return UUID_RE.test(sub) ? sub : null;
}

interface RpcClient {
  rpc(
    name: string,
    args: Record<string, string>,
  ): Promise<{ data: unknown; error: { message: string } | null }>;
}

/**
 * 전역 일일 예산 경보 — 한도의 70% · 90% · 100%에 닿는 순간을 각 **1회씩** 기록한다.
 *
 * ## 왜 필요한가 (scalability 감사 SCL-P0-001)
 * 이 제품에서 가장 먼저 마르는 자원은 서버가 아니라 **지갑**이다. 전역 이미지 한도를 다 쓰면
 * 월 450만원이 나가는데(3,000장/일 × 50원 × 30), 편집장이 정한 예산은 100만원이다.
 * 그런데 지출을 막거나 알리는 코드가 **0줄**이었다 — 429가 뜰 때야 알게 되고, 그건
 * **이미 사용자가 실패를 겪은 뒤**다.
 *
 * ## 왜 "정확히 count === 임계값"인가
 * 카운터는 RPC에서 원자적으로 +1 되므로, 그 값을 **정확히 한 호출만** 관측한다.
 * `>=`로 쓰면 임계 초과 후 모든 호출이 카운터를 올려 대시보드가 못 읽는 숫자가 된다.
 * 이 방식이면 하루에 임계당 정확히 1건 — "오늘 90%를 쳤나"가 한눈에 보인다.
 *
 * ## 예산을 실제로 **막는** 법 (코드 아님)
 * 한도는 이미 env로 조정된다 — `guardPaidCall`이 `limitsFromEnv`를 거친다.
 * Supabase 시크릿에 `IMG_RL_GLOBAL_DAILY_MAX`를 넣으면 그날 상한이 바뀐다.
 *   월 100만원 → 666 · 월 200만원 → 1333  (÷30일 ÷50원)
 *   ⚠️ 장당 단가는 여기·docs/DASHBOARD.md·admin_kpi_summary(SQL) 셋이 같이 움직인다.
 * 즉 **차단은 설정, 경보는 코드**다. 이 함수는 후자만 한다 — 감사가 도입한 게이트가
 * 프로덕션을 막으면 그건 감사가 사고를 낸 것이다.
 *
 * PII 0 · 실패 무시 · await 없음(`bumpFunnel` 계약 그대로).
 *
 * ⚠️ `funnelCounter.ts`를 **정적 import 하지 않는다.** 그 모듈은 최상위에서
 * `https://esm.sh/...`를 import하는데, 이 파일의 유닛테스트는 Node에서 도는지라
 * https 스킴을 못 읽어 **파일 전체가 로드 실패**한다(실제로 그렇게 깨졌다).
 * 이 파일이 supabase-js를 함수 안에서 동적으로 부르는 것과 같은 이유다.
 */
function bumpBudgetAlarm(scope: string, globalCount: number, globalLimit: number): void {
  try {
    if (!Number.isFinite(globalCount) || !Number.isFinite(globalLimit) || globalLimit <= 0) return;
    // scope는 예산 네임스페이스("img"·"llm"…)이고 이미 `^[a-z0-9_-]+$` 꼴이지만,
    // 단계 이름 규칙(^[a-z0-9_]{1,40}$)에 맞게 하이픈만 밑줄로 바꾼다.
    const ns = scope.replace(/-/g, "_");
    for (const pct of [70, 90, 100] as const) {
      if (globalCount === Math.floor((globalLimit * pct) / 100)) {
        console.warn(`[budget:${scope}] 전역 일일 한도 ${pct}% 도달 (${globalCount}/${globalLimit})`);
        const stage = `budget_${ns}_${pct}`;
        void import("./funnelCounter.ts")
          .then((m) => m.bumpFunnel(stage))
          .then(() => undefined, () => undefined);
      }
    }
  } catch {
    /* 경보는 절대 본 흐름을 죽이지 않는다 */
  }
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
  const actor = actorFromAuthHeader(req.headers.get("Authorization"));

  // 2번째 축: 계정이 있으면 계정 10분 창, 없으면 예전 그대로 IP 10분 창.
  const second = actor ? actorWindowKey(actor, now, scope) : ipWindowKey(ip, now, scope);
  // 3번째 축: 호출부 subject > 계정 일일 > IP 일일.
  const third = typeof subject === "string" && subject.trim()
    ? subjectKey(subject.trim(), scope)
    : actor
      ? actorDayKey(actor, now, scope)
      : ipDayKey(ip, now, scope);

  try {
    const { data, error } = await supabase.rpc("increment_tts_counters", {
      p_global: globalDayKey(now, scope),
      p_ip: second,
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
    // [예산 경보 SCL-P0-001] 전역 일일 한도에 **닿기 전에** 알린다.
    // 한도 자체는 이미 있었지만(429), 그건 **이미 늦은 신호**다 — 그 시점엔 사용자가 이미
    // 실패를 겪는다. 경보는 70/90%에서 미리 울려야 손 쓸 시간이 생긴다.
    bumpBudgetAlarm(scope, row.global_count, limits.global);

    if (isRateLimited({ global: row.global_count, ip: row.ip_count, story: row.story_count }, limits)) {
      // 어느 축이 막았는지 로그로 바로 읽히게 키를 그대로 남긴다(429 원인 추적의 유일한 단서).
      console.warn(`[rateLimit:${scope}] blocked second=${second} third=${third} counts=`, row);
      return limited(429, "RATE_LIMITED");
    }
    return null;
  } catch (e) {
    console.error(`[rateLimit:${scope}] threw, fail-closed:`, e instanceof Error ? e.message : e);
    return limited(503, "RATE_LIMIT_UNAVAILABLE");
  }
}

// ═══ [성공 축 2026-08-02] subject 예산은 시도가 아니라 성공을 센다 ═══
//
// ## 왜 (실장애 2026-08-02 새벽)
// Gemini 선불 크레딧이 마르자 전 호출이 429가 됐다. 그때 이 파일의 enforceRateLimit이
// **호출 앞에서** subject 버킷(`subj:img:{storyId}`, 만료 없음)을 올린다는 것이 문제로
// 드러났다 — 장애 중 재시도가 60을 채운 책은 크레딧을 복구해도 **영구 429**로 남는다.
// 외부 장애 한 번이 책 한 권을 영구히 죽이는 구조였다(그날은 pre-launch 새벽이라 피해 0).
//
// ## 설계
// - **subject 축 = 성공(과금)만 센다.** 진입 시엔 조회만 하고, 성공 직후 recordSuccess()가
//   올린다. 권당 청구 상한(60장 = 최악 ≈3,300원)은 그대로다 — 실패는 과금이 아니니까.
// - **global·ip 축은 그대로 시도 기준.** 이 둘이 DoS·지갑 백스톱이고 일일/10분 키라
//   자연 만료된다 — 영구 죽음 문제가 없다. 풀면 장애 중 재시도 폭주가 지갑을 태운다.
// - 시도는 `att:{scope}:{subject}`에 계속 쌓인다(관측용 — 재시도량 = att − subj).
// - 새 RPC 없음(마이그레이션 0건): 기존 increment_tts_counters를 그대로 쓰되, 성공 기록의
//   남는 두 슬롯은 okday(일일 성공 수·funnel과 교차검증용)와 oksink(문서화된 싱크)로 채운다.
//   ⚠️ 같은 키를 두 슬롯에 넣으면 그 버킷이 이중 증가한다 — 반드시 서로 다른 3키.
//
// ## 정확도 한계 (의도된 트레이드오프)
// - 조회→성공기록 사이에 동시 요청이 끼면 한도를 동시성만큼(프런트 5) 넘길 수 있다 —
//   청구 상한 용도로 무해해서 원자화(새 RPC) 대신 마이그레이션 0건을 택했다.
// - recordSuccess 실패는 로그만 남긴다(미집계 방향 오차) — 생성이 이미 성공했는데
//   카운트 때문에 응답을 죽이는 것이 더 나쁘다.

/** 성공-축 가드 핸들 — blocked가 null이면 진행하고, 과금 성공 직후 recordSuccess()를 부른다. */
export interface SuccessAxisGuard {
  blocked: Response | null;
  /** 과금이 실제로 일어난 직후 1회. 던지지 않는다(실패는 로그만). */
  recordSuccess: () => Promise<void>;
}

/** tts_usage 단건 조회용 최소 인터페이스 — 테스트에서 가짜로 대체한다. */
interface SelectClient {
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: string): {
        maybeSingle(): Promise<{ data: { count: number } | null; error: { message: string } | null }>;
      };
    };
  };
}

/**
 * enforceRateLimit의 성공-축 변형. subject가 없으면 **현행과 동일하게** 동작하고
 * recordSuccess는 no-op이다(계정/IP 일일 키는 자연 만료라 영구 죽음이 없다).
 */
export async function enforceRateLimitSuccessAxis(
  supabase: RpcClient & SelectClient,
  req: Request,
  scope: string,
  limits: Limits,
  subject?: string | null,
): Promise<SuccessAxisGuard> {
  const noop = async () => {};
  const subj = typeof subject === "string" && subject.trim() ? subject.trim() : null;
  if (!subj) {
    return { blocked: await enforceRateLimit(supabase, req, scope, limits, null), recordSuccess: noop };
  }

  const now = new Date();
  const ip = clientIp(req);
  const actor = actorFromAuthHeader(req.headers.get("Authorization"));
  const second = actor ? actorWindowKey(actor, now, scope) : ipWindowKey(ip, now, scope);
  const successKey = subjectKey(subj, scope);
  const attemptKey = `att:${scope}:${subj}`;

  try {
    // 1) 시도 기록 + global·ip 축 판정(현행 유지 — 백스톱).
    const { data, error } = await supabase.rpc("increment_tts_counters", {
      p_global: globalDayKey(now, scope),
      p_ip: second,
      p_story: attemptKey,
    });
    if (error) {
      console.error(`[rateLimit:${scope}] RPC failed, fail-closed:`, error.message);
      return { blocked: limited(503, "RATE_LIMIT_UNAVAILABLE"), recordSuccess: noop };
    }
    const row = (Array.isArray(data) ? data[0] : data) as
      | { global_count: number; ip_count: number; story_count: number }
      | undefined;
    if (!row) {
      console.error(`[rateLimit:${scope}] RPC returned no row, fail-closed`);
      return { blocked: limited(503, "RATE_LIMIT_UNAVAILABLE"), recordSuccess: noop };
    }
    bumpBudgetAlarm(scope, row.global_count, limits.global);
    // story 슬롯엔 att가 들어있다 — subject 판정은 아래 성공 버킷으로 하므로 여기선 무한 취급.
    if (isRateLimited({ global: row.global_count, ip: row.ip_count, story: 0 }, limits)) {
      console.warn(`[rateLimit:${scope}] blocked second=${second} att=${attemptKey} counts=`, row);
      return { blocked: limited(429, "RATE_LIMITED"), recordSuccess: noop };
    }

    // 2) subject 축은 **성공 버킷 조회**로 판정 — 시도가 아니라 과금을 센다.
    const { data: okRow, error: selErr } = await supabase
      .from("tts_usage").select("count").eq("bucket", successKey).maybeSingle();
    if (selErr) {
      console.error(`[rateLimit:${scope}] success-bucket read failed, fail-closed:`, selErr.message);
      return { blocked: limited(503, "RATE_LIMIT_UNAVAILABLE"), recordSuccess: noop };
    }
    const okCount = okRow?.count ?? 0; // 행 없음 = 첫 이미지
    if (okCount >= limits.story) {
      console.warn(`[rateLimit:${scope}] blocked subject=${successKey} success=${okCount}/${limits.story}`);
      return { blocked: limited(429, "RATE_LIMITED"), recordSuccess: noop };
    }

    const recordSuccess = async () => {
      try {
        const d = new Date();
        const { error: recErr } = await supabase.rpc("increment_tts_counters", {
          p_global: `okday:${scope}:${dayStamp(d)}`, // 일일 성공 수 — image_generated 퍼널과 교차검증용
          p_ip: `oksink:${scope}`,                   // RPC가 3키를 요구해 채우는 문서화된 싱크(무해한 누적 정수)
          p_story: successKey,                        // ★ 운영 SQL·문서가 보는 그 키 — 이제 "성공한 장수"다
        });
        if (recErr) console.error(`[rateLimit:${scope}] recordSuccess failed (미집계 방향 오차):`, recErr.message);
      } catch (e) {
        console.error(`[rateLimit:${scope}] recordSuccess threw:`, e instanceof Error ? e.message : e);
      }
    };
    return { blocked: null, recordSuccess };
  } catch (e) {
    console.error(`[rateLimit:${scope}] threw, fail-closed:`, e instanceof Error ? e.message : e);
    return { blocked: limited(503, "RATE_LIMIT_UNAVAILABLE"), recordSuccess: noop };
  }
}

/**
 * guardPaidCall의 성공-축 판. env 없으면 fail-closed(blocked=503).
 */
export async function guardPaidCallSuccessAxis(
  req: Request,
  scope: string,
  defaults: Limits,
  envPrefix: string,
  subject?: string | null,
): Promise<SuccessAxisGuard> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    console.error(`[rateLimit:${scope}] env missing — fail closed`);
    return { blocked: limited(503, "RATE_LIMIT_UNAVAILABLE"), recordSuccess: async () => {} };
  }
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  return enforceRateLimitSuccessAxis(
    createClient(url, key) as unknown as RpcClient & SelectClient,
    req,
    scope,
    limitsFromEnv((k) => Deno.env.get(k), envPrefix, defaults),
    subject,
  );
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

/**
 * env getter로 한도 해석. 0·음수·비수치는 기본값으로 되돌린다(오타로 서비스가 멈추지 않게).
 *
 * ⚠️ env 키 이름(`*_IP_WINDOW_MAX` · `*_SUBJECT_MAX`)은 **일부러 그대로 뒀다.** 축은 계정으로
 * 바뀌었지만 이름을 바꾸면 이미 걸어둔 Supabase 시크릿 override가 조용히 무시된다.
 * 지금 의미: `IP_WINDOW_MAX` = 10분 창(계정 우선, 없으면 IP) · `SUBJECT_MAX` = subject/계정 일일.
 */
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
 *   (2026-07-31부터 이 축은 **계정 기준**이라 90이 1인분이 됐다 — 예전엔 CGNAT 뒤 전원 합산이었다)
 * - subject 60  = 한 스토리가 21장 + 재시도 여유 (호출부가 storyId를 넘겨 계정 축보다 우선)
 * - global 3000/일 = 약 140권/일. Gemini 일일 할당량(백스톱)보다 먼저 걸리게 둔다
 */
export const IMAGE_LIMITS_DEFAULT: Limits = { global: 3000, ip: 90, story: 60 };

/**
 * 캐릭터 이미지 기본 한도.
 *
 * 요청당 비용: 프런트는 **항상 `variantIndex`를 보내므로**(`portraitGeneration.ts:33`,
 * `helperPortrait.ts:75`) 실사용 요청 1건 = Gemini 1장 + Vision 1콜이다.
 * 3장+3콜은 `variantIndex` 없는 배치 경로(현재 프런트 소비부 0건)의 최악값이다.
 *
 * 책 1권당 요청: 주인공 초상 1(`StoryStudio.tsx:554`) + 다시 그리기 n + 조력자·도움받는이 2
 * (`StoryStudio.tsx:952,967`) + 미리보기 보충 최대 2(`PreviewStory.tsx:351,365`) ≈ **3~10건**.
 *
 * [2026-07-31] 축이 IP→계정으로 바뀌면서 구값 {400,12,20}을 재산정했다. 구값은 계정 기준으로
 * 보면 다시 그리기 몇 번에 하루치가 끝나고, global 400은 **서비스 전체가 하루 100권**이라
 * 런칭일 트래픽에서 전원 429가 된다(429 = 캐릭터 생성 불가 = 제품이 죽는다).
 * - ~~ip(=10분 창) 30~~ / ~~story(=계정 일일) 60~~ → 아래 [2026-09-03]에서 재산정
 * - global 1200/일 : 약 120~400권/일. 이건 **비용 천장**(요청당 이미지 1장)이라 실트래픽을
 *   보고 조이는 값이다. 배포 없이 `IMG_CHAR_RL_GLOBAL_DAILY_MAX` 시크릿으로 올리고 내린다.
 *   페이지 이미지(권당 21장)보다 요청이 적으므로 `IMAGE_LIMITS_DEFAULT.global`보다 낮게 유지한다.
 *
 * 🔴 [2026-09-03 · ADR-0053] **축이 계정에서 IP로 되돌아간다 — 값을 다시 정했다.**
 *
 * 위 [2026-07-31] 항목이 축을 옮긴 근거는 *"채팅 진입 로그인(ADR-0026)이 라이브라 실사용
 * 요청에는 항상 계정 JWT가 있다"* 였다. **ADR-0053이 그 전제를 지운다** — 로그인 벽이 Q3
 * 페이월 안으로 옮겨가 무료 구간이 무세션이 되고, 그러면 이 함수의 축 선택이 그대로
 * IP로 떨어진다(축2 = `ipWindowKey`, 축3 = `ipDayKey` — `img-char`는 subject를 안 넘긴다).
 *
 * 즉 계정 기준으로 튜닝한 값이 **CGNAT 공유 IP에 그대로 걸린다.** 그리고 그 실패는 이미
 * 한 번 났다 — 이 파일 상단 §"왜 IP가 아니라 계정인가"의 2026-07-30 실측(카운트 32 → 429,
 * "그 IP에서 전부 죽었다"). 무료 구간의 **유일한 시각 자산**이 주인공 초상 하나뿐이므로
 * (ADR-0049) 여기서 429가 나면 퍼널이 **제품이 하는 첫 일에서 조용히** 죽는다.
 *
 * 실패가 비대칭이라 IP 축을 넉넉히 잡는다 — 너무 낮으면 정직한 가족이 무증상으로 이탈하고,
 * 너무 높으면 비용이 늘 뿐이며 그건 **측정 가능하고 시크릿으로 배포 없이 조인다.**
 * - ip(=10분 창) **90** : 같은 10분에 동시 6가족 × 최악 10건 + 다시 그리기 여유. 구 IP축 12의 7.5배
 * - story(=IP 일일) **300** : 하루 30가족 × 최악 10건. 실사고 지점(32)의 9배
 * - global 1200/일 **유지** : IP 축을 여는 대가로 이제 여기가 **유일한 적대적 방어선**이다
 *   (1200 × 50원 ≈ 6만원/일). 한 IP가 혼자 태우지 못하도록 `global ≥ story × 4`를 계약으로 둔다.
 *
 * ⚠️ **계정 축도 함께 풀린다**(검수 지적 2026-09-03). `enforceRateLimit`은 3번째 축을
 *    `subject > 계정 일일 > IP 일일` 순으로 고르면서 **같은 `story` 값**을 쓴다. 즉 로그인
 *    사용자의 계정당 일일 한도도 60 → 300(5배)이 된다. **의도한 것이고 무해하다** —
 *    적대적 방어선은 global(1200)이고 그건 안 올렸다. 계정 축만 좁히려면 상수를 갈라야 하는데,
 *    그건 «한 scope에 두 벌의 한도»라 `limitsFromEnv` override 축까지 둘로 늘어난다.
 *    실트래픽을 보고 정말 필요해지면 그때 가른다.
 *
 * ⚠️ 켠 첫날은 `img_ok`와 429 카운터를 본다 — 이 값들은 실트래픽 없이 정한 추정이다.
 *    근거·전제 잠금 = `imgCharLimits.test.ts`.
 */
export const CHARACTER_IMAGE_LIMITS_DEFAULT: Limits = { global: 1200, ip: 90, story: 300 };

/**
 * 챗 계열 LLM 기본 한도 (`story-questions` · `story-hints`).
 * 호출이 잦다 — 책 1권에 질문 10회 + 힌트, 게다가 홈 진입마다 warmup 1회가 더 붙는다.
 * 넉넉히 잡되 봇이 홈을 두드리는 패턴은 걸리게.
 *
 * ⚠️ [2026-07-31] 이 scope의 프런트 호출부는 **아직 Authorization에 anon 키를 싣는다**
 * (`StoryStudio.tsx` 직접 fetch · `HomePage.tsx` warmup · `q1VoicePrefetch.ts`).
 * anon 키 JWT는 `role:"anon"`이라 계정 축이 안 잡히고 **IP 축으로 폴백**한다 = CGNAT 위험 잔존.
 * ip 60/10분은 챗 1세션(10분에 15~25콜)이면 같은 IP 3명째부터 막힌다.
 * 호출부를 `buildEdgeHeaders()`로 옮기는 것이 후속 과제다(BACKLOG).
 */
export const CHAT_LLM_LIMITS_DEFAULT: Limits = { global: 8000, ip: 60, story: 300 };

/**
 * 책 생성 계열 LLM 기본 한도 (`generate-story-pages` · `generate-preview-pages` · `chat-summary-titles`).
 * 호출은 드물지만(권당 1~2회) **건당 가장 비싸다** — 20페이지 gpt-4o 생성이 여기 있다.
 * 그래서 챗 계열보다 훨씬 좁게 잡는다.
 *
 * ⚠️ [2026-07-31] `generate-story-pages`만 계정 축이 잡힌다(`buildEdgeHeaders`).
 * `generate-preview-pages`(`StoryStudio.tsx:1148`)와 `chat-summary-titles`(:2046)는
 * 아직 anon 키를 실어 IP 축 폴백이다 — 챗 계열과 같은 후속 과제.
 */
export const BOOK_LLM_LIMITS_DEFAULT: Limits = { global: 1500, ip: 20, story: 60 };
