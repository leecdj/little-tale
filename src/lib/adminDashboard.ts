/**
 * adminDashboard.ts — 계기판 데이터 접근 + 읽는 규칙.
 *
 * 왜 화면과 분리하나: "이 숫자가 좋은가 나쁜가"의 판정선(전환율 생사선 4.66% 등)은
 * 색을 칠하는 로직이 아니라 **사업 판단**이다. 화면 안에 묻으면 근거를 못 찾고,
 * 문서(docs/DASHBOARD.md)와 갈렸을 때 아무도 모른다. 여기 모아 두고 테스트로 잠근다.
 *
 * 데이터는 전부 DB 함수(`admin_*`)에서 온다 — SQL을 프런트에 복제하지 않는다.
 * 같은 함수를 AI가 채팅으로도 부르므로, 정의가 한 벌이어야 두 창구가 같은 말을 한다.
 */
import { supabase } from '@/integrations/supabase/client';

export interface KpiSummary {
  days: number;
  since: string;
  funnel: Record<string, number>;
  stories: { created?: number; completed?: number; in_progress?: number; paid?: number; themes_used?: number };
  payment: { orders?: number; confirmed?: number; failed?: number; pending?: number; revenue?: number; aov?: number; fail_rate?: number };
  images_today: number;
  cost_today_krw: number;
  generated_at: string;
}

/**
 * 퍼널의 차례·샛길·구멍 판정은 `funnelChain.ts`(순수)가 쥔다 — 화면은 거기서 직접 가져온다.
 * 여기서 재수출하지 않는 이유: 소비부가 없는 재수출은 orphan이고, 「생길 수 있으니 남긴다」는
 * YAGNI다(검수 권고 2026-10-07). `FunnelStageRow`만 내보낸다 — `fetchFunnelStages`의 반환형이라
 * 이 모듈의 공개 API다.
 */
export type { FunnelStageRow } from './funnelChain';
import type { FunnelStageRow } from './funnelChain';
export interface ThemeRow { theme: string; started: number; completed: number; paid: number; completion_rate: number | null }
export interface DailyRow { day: string; visits: number; previews: number; payments: number; books: number }
export interface SourceRow { source: string; visits: number; previews: number; payments: number; conversion: number | null }
export interface ErrorRow { day: string; stage: string; total: number; severity: 'critical' | 'warning' | 'info' }
export interface QualityStats { authored: number; fallback: number; fallback_rate: number | null }

/** 관리자가 아닐 때 DB가 던지는 코드. 화면은 이걸 "권한 없음"으로만 표시하고 더 말하지 않는다. */
export const FORBIDDEN = '42501';

export class AdminForbiddenError extends Error {}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  // 타입 생성기가 아직 모르는 새 함수라 rpc 이름 유니온을 우회한다.
  // (마이그레이션 적용 후 types.ts를 재생성하면 이 캐스트는 사라진다.)
  const client = supabase as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string; message: string } | null }>;
  };
  const { data, error } = await client.rpc(fn, args);
  if (error) {
    if (error.code === FORBIDDEN || /forbidden/i.test(error.message)) throw new AdminForbiddenError('forbidden');
    throw new Error(error.message);
  }
  return data as T;
}

export interface HourlyRow { hour_utc: number; visits: number; previews: number; payments: number }
/** **방문자** 시장(브라우저 언어). "어느 나라를 열 가치가 있나"를 묻는 축. */
export interface MarketRow {
  market: string; visits: number; previews: number; payments: number; conversion: number | null;
}
/**
 * 사용자가 고른 **책 언어**. `MarketRow`와 다른 축이다 — 이 제품은 채팅은 한국어로 하고
 * 책만 다른 언어를 고를 수 있어서, 한국 방문자가 영어 책을 만들 수 있다.
 * 해외를 안 열어도 데이터가 쌓이므로 **지금 당장 답이 나오는 쪽**이다.
 */
export interface BookLangRow {
  book_lang: string; books: number; authored: number; fallback: number;
  fallback_rate: number | null; share: number | null;
}
export interface UnitEconomics {
  days: number; buyers: number; repeat_buyers: number;
  repeat_rate: number | null; ltv_krw: number; signup_to_pay_hours: number;
}

/**
 * 조회 구간. `from`/`to`가 있으면 그게 이기고, 없으면 최근 `days`일.
 * 판정은 DB(`admin_range`)가 한 곳에서 한다 — 화면과 AI 답변이 다른 구간을 보면 안 된다.
 */
export interface Range { days: number; from?: string | null; to?: string | null; market?: string | null }

const args = (r: Range, withMarket = true) => ({
  p_days: r.days,
  p_from: r.from || null,
  p_to: r.to || null,
  ...(withMarket ? { p_market: r.market || null } : {}),
});

export const fetchKpiSummary   = (r: Range) => call<KpiSummary>('admin_kpi_summary', args(r));
export const fetchFunnelStages = (r: Range) => call<FunnelStageRow[]>('admin_funnel_stages', args(r));
export const fetchDailyTrend   = (r: Range) => call<DailyRow[]>('admin_daily_trend', args(r));
export const fetchQualityStats = (r: Range) => call<QualityStats>('admin_quality_stats', args(r));
export const fetchHourlyStats  = (r: Range) => call<HourlyRow[]>('admin_hourly_stats', args(r));
export const fetchSourceStats  = (r: Range) => call<SourceRow[]>('admin_source_stats', args(r, false));
/** [2026-10-22 계기판 B] «두 테스트» 탭 — 출처 × 단계 × 합계(`admin_tests_funnel`). 시장 필터는 받지 않는다(테스트는 한국어뿐). */
export const fetchTestsFunnel  = (r: Range) => call<import('./testsFunnel').TestsFunnelRow[]>('admin_tests_funnel', args(r, false));

/**
 * [2026-10-09 데이터 정합 감사] 유입경로 × 단계 — GA4 «경로별 퍼널». 칸은 전부 세션 1회 단계라 서로 나눈다.
 * `first_seen`이 있으면 허용 목록 밖에서 **자동 접수된** 꼬리표다(새 광고 — 이름을 확인할 것).
 * 매출은 원장(`payment_orders.funnel_source`)에서, 운영자 계정 제외. 마이그레이션 20261009150000.
 */
import type { SourceFunnelRow } from '@/lib/sourceFunnel';
export type { SourceFunnelRow };
export const fetchSourceFunnel = (r: Range) => call<SourceFunnelRow[]>('admin_source_funnel', args(r));
export const fetchErrorFeed    = (r: Range) => call<ErrorRow[]>('admin_error_feed', args(r, false));
export const fetchMarketStats  = (r: Range) => call<MarketRow[]>('admin_market_stats', args(r, false));
export const fetchBookLangStats = (r: Range) => call<BookLangRow[]>('admin_book_language_stats', args(r, false));

/**
 * 계측 커버리지 — **"이 표를 믿어도 되나"**에 답한다.
 *
 * 차원(시장·책 언어)은 2026-08-04에 붙었다. 그 이전 데이터는 축이 비어 있는 게 정상이고,
 * 이후에도 서버 이벤트는 방문자 언어를 모른다. 커버리지를 안 보여주면 표본 몇 건짜리
 * 시장 표를 보고 **나라를 고르게 된다** — 숨기는 것보다 못 잰 양을 드러내는 편이 낫다.
 */
export interface DimensionCoverage {
  total: number; measured: number; legacy: number;
  market_tagged: number; market_coverage: number | null;
  books: number; book_lang_tagged: number; book_lang_coverage: number | null;
}
export const fetchCoverage = (r: Range) => call<DimensionCoverage>('admin_dimension_coverage', args(r, false));

/**
 * 질문별 이탈 — **퍼널과 척도가 다르다.** 여기 숫자는 "답변 횟수"이지 세션 수가 아니다.
 * 그래서 퍼널에 섞지 않고 따로 본다(섞으면 `chat_q2 34 > story_start_clicked 25`처럼
 * 위아래가 모순된 순서가 나온다 — 실제로 그랬다).
 * q1은 없다: 서버가 의도적으로 q2부터 센다("q1 카운트는 오염된다").
 */
export interface QuestionRow { q: number; answers: number; remaining_pct: number | null }
export const fetchQuestionDropoff = (r: Range) => call<QuestionRow[]>('admin_question_dropoff', args(r));

/** 실험 결과 원수. 판정은 `experiments.ts`의 `experimentVerdict`가 한다(테스트 동반). */
export interface ExperimentRow {
  variant: string; visits: number; previews: number; paywalls: number; payments: number;
  /** [2026-09-17] `story_start_clicked` — 랜딩 실험의 분자(migration 20260917040000). */
  starts: number;
}
export const fetchExperimentResults = (from: string, to?: string | null) =>
  call<ExperimentRow[]>('admin_experiment_results', { p_from: from, p_to: to || null });

/**
 * 바이럴 체인. **이 목표에서 가장 중요한 숫자**다 — 광고 예산으로는 목표의 2.4%밖에
 * 못 사므로(설계 §2), 나머지는 여기서 나와야 한다.
 */
export interface ViralStats {
  payments: number; shares: number; views: number;
  referred_visits: number; referred_payments: number;
  share_rate: number | null; views_per_share: number | null;
  view_to_visit: number | null;
  /** 근사 K(같은 기간 비율). 귀속이 없던 시절의 지표 — 비교용. */
  k_factor: number | null;
  /**
   * 🔴 귀속 K — "이 결제가 낳은 결제". 결제 원장 기준이라 중복 계수가 없다.
   * 세션을 넘긴 결제(링크 보고 3일 뒤)는 놓치므로 근사 K보다 **낮게** 나오는 것이 정상이고,
   * 두 값의 차이가 곧 "귀속이 얼마나 새는가"다.
   */
  k_attributed: number | null;
  paid_orders: number; attributed_payments: number;
}
export const fetchViralStats = (r: Range) => call<ViralStats>('admin_viral_stats', args(r, false));

/**
 * K 판정. 1 이상이면 광고 없이 자가증식한다 — 그 아래는 유입을 계속 사야 한다는 뜻.
 * 0.2는 "결제 5건이 새 결제 1건을 만든다"로, 유의미한 보조 채널의 하한으로 잡았다.
 */
export function kFactorVerdict(k: number | null): Verdict {
  if (k == null || !Number.isFinite(k)) return 'unknown';
  if (k >= 1) return 'good';
  if (k >= 0.2) return 'ok';
  return 'bad';
}
/**
 * 게임 진입 지표 — **아이가 조작을 시작했는가**.
 *
 * 편집장 피드백(2026-08-13) "게임에 진입할 때 뭘 해야 할지 몰라 당황스럽다"에 대응해
 * 온보딩 큐를 고치고 진입 시연을 붙였는데, 효과를 판정할 수단이 계기판에 없었다.
 * (지금까지는 Supabase 콘솔에 SQL을 붙여넣어야 볼 수 있었다 — 매번 할 일이 아니다.)
 *
 * ⚠️ `started`가 분모다. **`cleared`는 분모로 못 쓴다** — 셸의 45초 상한 때문에
 *    아무것도 안 하고 있던 판도 `cleared`로 들어온다. 그게 이 지표가 생긴 이유다.
 */
export interface GameFunnel {
  started: number;
  first_input: number;
  input_late: number;
  skipped: number;
  cleared: number;
  error_skipped: number;
}
/**
 * 🔴 이 함수만 SQL이 `RETURNS TABLE`이다 — 단일 객체로 읽는 다른 RPC는 전부 `RETURNS JSONB`.
 *
 * PostgREST는 table 함수를 **행 배열**로 준다. 객체로 받으면 `.started`가 `undefined`가 되고
 * 화면에 `undefined` / `NaN%`가 뜬다(2026-10-07 편집장 계기판에서 실제로 떴다). 더 나쁜 건
 * 판정이다 — `undefined < 20`은 false라 `unknown`을 비껴가고, `NaN`이 모든 비교에서 false라
 * **「bad」 배지가 붙었다**. 숫자가 깨진 게 아니라 **없는 결론이 떴다.**
 *
 * 집계라 행은 항상 한 줄이다. 빈 배열이면 null — 판정 함수가 `unknown`으로 받는다.
 * 모양이 다시 어긋나는 것은 `src/lib/adminRpcShape.test.ts`가 SQL과 TS를 맞춰 보고 막는다.
 */
export const fetchGameFunnel = async (r: Range): Promise<GameFunnel | null> =>
  (await call<GameFunnel[]>('admin_game_funnel', args(r, false)))?.[0] ?? null;

/**
 * 조작 개시율 판정 — "게임이 뜬 아이 중 몇 %가 손을 댔나".
 *
 * 문턱 근거: 시연·큐가 통한다면 대다수가 만져야 한다. 절반이 손도 못 대면 진입 안내가
 * 실패한 것이고, 8할이면 통한 것으로 본다. **표본이 적으면 판정하지 않는다** —
 * 게임은 책 한 권에 1회뿐이라 초기엔 분모가 아주 작다(0/0을 "나쁨"으로 읽으면 오진).
 */
export function inputStartVerdict(f: GameFunnel | null): Verdict {
  if (!f || f.started < 20) return 'unknown';
  const rate = f.first_input / f.started;
  if (rate >= 0.8) return 'good';
  if (rate >= 0.5) return 'ok';
  return 'bad';
}

export const fetchThemeStats   = (days: number) => call<ThemeRow[]>('admin_theme_stats', { p_days: days });
export const fetchUnitEconomics = (days: number) => call<UnitEconomics>('admin_unit_economics', { p_days: days });

/**
 * 화풍별 결제율. **취향 조사가 아니라 무작위 배정 실험**이다 — 화풍은 사용자가 고르지 않고
 * `StoryStudio`가 무작위로 준다(src/lib/artStyle.ts 머리말). 판정 규칙은 그쪽에 있다.
 *
 * `style_index: null` 줄은 컬럼 도입(2026-08-05) 이전 책이다. 빼지 않고 함께 돌려받아
 * **커버리지를 드러낸다** — 분모가 조용히 줄면 얇은 표를 두꺼운 표로 착각한다.
 */
export interface ArtStyleRow {
  style_index: number | null; books: number; paid: number;
  conversion: number | null; share: number | null;
}
export const fetchArtStyleStats = (r: Range) => call<ArtStyleRow[]>('admin_art_style_stats', args(r, false));

/**
 * 사용자 축 — **정식 가입만** 센다. 이 제품은 익명 인증이라 계정 대부분이 익명 세션이고,
 * 그걸 "신규 유저"로 세면 퍼널의 홈 방문과 같은 말이 된다(결정 브리프 2026-08-05 §4-A).
 *
 * `providers`는 **누적** 기준이다 — 가입이 하루 몇 건인 시기에 구간으로 쪼개면 전부 0이 되어
 * "카카오가 되긴 하나"조차 못 읽는다.
 */
export interface UserStats {
  days: number; since: string;
  /**
   * 🔴 `false` = 숫자가 0인 게 아니라 **auth.users를 못 읽었다**는 뜻.
   * 이 함수는 이 리포에서 처음으로 auth.users를 직접 읽으므로, 권한·스키마 변경으로 죽을 수
   * 있다. 계기판은 부분 실패를 허용하지 않아(Promise.all) 예외가 새면 **계기판 전체가**
   * 안 뜨므로, DB가 예외를 삼키고 이 플래그로 알린다(마이그레이션 20260805130000).
   * 화면은 이때 숫자를 보여주지 않는다 — "0명"과 "못 읽음"이 같은 화면이 되면 안 된다.
   */
  available?: boolean;
  signups: number; signups_prev: number;
  total_real: number; active: number;
  providers: Record<string, number>;
  generated_at: string;
}
export const fetchUserStats = (r: Range) => call<UserStats>('admin_user_stats', args(r, false));

/** 로그인 방식 기계이름 → 사람 말. 모르는 값은 그대로 보여준다(조용히 감추지 않는다). */
export const PROVIDER_LABEL: Record<string, string> = {
  kakao: '카카오', email: '이메일', google: '구글', apple: '애플',
};
export const providerLabel = (p: string) => PROVIDER_LABEL[p] ?? p;

/**
 * UTC 시각 → 보는 사람의 현지 시각. 저장은 UTC 하나로 통일하고(글로벌이면 그래야
 * 시장별 환산이 가능하다) **환산은 읽는 쪽에서** 한다.
 */
export function hourInZone(utcHour: number, offsetHours: number): number {
  return ((utcHour + offsetHours) % 24 + 24) % 24;
}

/** 한국 기준 오프셋. 화면 기본값이고, 시장을 고르면 그 시장 오프셋으로 바뀐다. */
export const MARKET_UTC_OFFSET: Record<string, number> = {
  ko: 9, ja: 9, zh: 8, en: -5, es: 1,
};

/**
 * 책 언어별 **수요** 판정선. "번역할 가치가 있나"의 답이다.
 *
 * ⚠️ 폴백률로 판정하지 **않는다.** 결정론 저작은 언어를 보지 않으므로
 * (`companionBook.ts`에 language 분기 0건) 비한국어에서 폴백률 0%는 "잘 만들었다"가
 * 아니라 **"고른 언어와 다른 언어로 나갔다"**는 뜻이다 — 번역이 붙기 전까지
 * 그 열은 품질 신호가 아니다. 그래서 판정은 **비중(share)**으로만 한다.
 *
 * 🔴 **2026-08-24부터 이 계기는 ja·zh·es에 눈이 멀었다.** 그날 선택지를 한국어·영어 둘로
 * 줄였기 때문이다(못 만드는 것을 안 내건다 — `StoryDetailsCard`의 `LANGUAGES` 주석).
 * 고를 수 없으면 «안 고른다»는 데이터가 안 쌓인다 → 그 언어들의 share는 영원히 0이고,
 * 0을 «수요 없음»으로 읽으면 **선택지를 닫아서 만든 0을 근거로 다시 안 여는** 순환이 된다.
 * 그 언어를 다시 볼 때는 이 열이 아니라 **다른 신호**로 판단해야 한다(문의·유입 국가·직접 조사).
 * 화면에서 묻는 방법(«다른 언어도 원해요»)은 편집장 판단 사항이라 만들지 않았다.
 */
export function bookLangDemand(share: number | null): Verdict {
  if (share == null || !Number.isFinite(share)) return 'unknown';
  if (share >= 10) return 'good';  // 열 명 중 하나 이상 = 번역 우선순위 위로
  if (share >= 3) return 'ok';     // 무시할 수 없는 꼬리
  return 'bad';                    // 사실상 안 고른다 = 번역 우선순위 밖
}

// ── 읽는 규칙 (docs/DASHBOARD.md의 판정 표와 같은 값이어야 한다) ──────────────

/**
 * 전환율 생사선. 이 아래면 **팔수록 손해**다 — 사람이 늘수록 손실이 커진다.
 * 근거는 원가 구조(무료 ~400원·유료 ~1,600원). 값이 바뀌면 DASHBOARD.md ④도 함께 고친다.
 */
export const CONVERSION_BREAKEVEN = 4.66;

export type Verdict = 'good' | 'ok' | 'bad' | 'unknown';

export function conversionVerdict(rate: number | null): Verdict {
  if (rate == null || !Number.isFinite(rate)) return 'unknown';
  if (rate >= 7) return 'good';
  if (rate >= CONVERSION_BREAKEVEN) return 'ok';
  return 'bad';
}

/** 폴백률 = "책마다 수준이 다르다"의 정체. 20% 넘으면 최우선 수정 대상. */
export function fallbackVerdict(rate: number | null): Verdict {
  if (rate == null || !Number.isFinite(rate)) return 'unknown';
  if (rate < 5) return 'good';
  if (rate <= 20) return 'ok';
  return 'bad';
}

/**
 * 오늘 그림 비용. 3만원 미만 정상 / 6만원 초과면 예산 초과 페이스.
 * ⚠️ 대응은 **한도를 내리는 것이 아니라 광고를 줄이는 것**이다 — 한도에 닿으면 새 사용자가
 * 깨진 제품을 보고 다시 오지 않는다(DASHBOARD.md ②-2, 회수 불가 손실).
 */
export function costVerdict(krw: number): Verdict {
  if (!Number.isFinite(krw)) return 'unknown';
  if (krw < 30_000) return 'good';
  if (krw <= 60_000) return 'ok';
  return 'bad';
}

/** 단계 기계이름 → 사람 말. 화면·AI 답변이 같은 이름을 쓰게 하려고 여기 하나만 둔다. */
export const STAGE_LABEL: Record<string, string> = {
  landing_view: '홈 방문',
  /* [2026-10-18] 리드 마그넷 `/parenting-test` — 랜딩 퍼널의 **앞**에 붙는 별도 깔때기(차례에 끼우지 않는다 — 모두가 거치지 않는다). */
  ptest_view: '양육 테스트 봄',
  ptest_started: '양육 테스트 첫 문항 답함',
  ptest_done: '양육 테스트 리포트 봄',
  ptest_cta_clicked: '리포트에서 체험 버튼 누름',
  ptest_landed: '양육 결과 → 랜딩 도착',
  ptest_shared: '양육 결과 공유 누름',
  ptest_type_care: '유형: 밀착 케어형',
  ptest_type_empathy: '유형: 공감 대화형',
  ptest_type_effort: '유형: 최선의 노력형',
  ptest_type_autonomy: '유형: 자율 성장형',
  ptest_fit_yes: '리포트 「맞아요」',
  ptest_fit_no: '리포트 「아니에요」',
  /* [2026-10-20 · ADR-0070] `/child-report` 기질 리포트 스모크 — 별도 깔때기(랜딩 차례에 끼우지 않는다). 판정 = 결제/봄. */
  creport_view: '기질 리포트 봄',
  creport_started: '기질 리포트 첫 장면 답함',
  creport_done: '기질 리포트 열두 장면 끝',
  creport_paywall: '기질 리포트 결제 시트 열림(P1 기간)',
  creport_paid: '기질 리포트 결제·열림(P1 기간)',
  /* [ADR-0071] 무료 리드 마그넷 → 책. */
  creport_cta_clicked: '기질 리포트 → 직접 만들기(15분) 누름',
  creport_cta_quick: '기질 리포트 → 1분 맛보기 누름',
  creport_landed: '기질 결과 → 랜딩 도착',
  creport_shared: '기질 결과 공유 누름',
  creport_gate_shown: '기질 리포트 잠금(카카오) 보임',
  creport_login_clicked: '기질 리포트 카카오로 계속 누름',
  creport_unlocked: '기질 리포트 로그인 뒤 열림',
  creport_type_explorer: '아이 유형: 꼬마 탐험가',
  creport_type_pioneer: '아이 유형: 조용한 개척가',
  creport_type_artist: '아이 유형: 마음 예술가',
  creport_type_observer: '아이 유형: 깊은 관찰가',
  creport_fit_yes: '기질 리포트 「맞아요」',
  creport_fit_no: '기질 리포트 「아니에요」',
  landing_cta_clicked: '랜딩 시작 버튼 누름',
  landing_engaged: '10초 넘게 머묾',
  demo_opened: '샘플 동화책 열어 봄',
  demo_read: '샘플 동화책 3장 넘김',
  demo_then_start: '샘플 읽고 시작 누름',
  chat_paywall_shown: '챗 결제벽 봄',
  chat_paywall_login_started: '결제벽에서 로그인하러 감',
  chat_paywall_login_done: '결제벽 로그인 마침',
  creation_form_started: '★1 주제 고름',
  quest_place_picked: '★2 장소 고름',
  quest_hero_done: '★3 주인공·이름 정함',
  landing_cta_quick: '랜딩 «1분» 버튼으로 들어옴',
  landing_cta_together: '랜딩 «15분» 버튼으로 들어옴',
  quest_mode_switched: '★4에서 들어온 버튼과 다른 길 고름',
  together_book_ready: '15분 무료 장 도착(책 화면으로)',
  quest_pick_qq: '«1분» 버튼 → 1분 고름',
  quest_pick_qt: '«1분» 버튼 → 15분 고름',
  quest_pick_tt: '«15분» 버튼 → 15분 고름',
  quest_pick_tq: '«15분» 버튼 → 1분 고름',
  name_entered: '이름 적음',
  quick_mode_chosen: '「1분 바로 받기」 고름',
  together_mode_chosen: '「15분 아이가 직접」 고름',
  quick_book_ready: '1분 무료 장 도착(책 화면으로)',
  /** [2026-10-10 지시서 1-2] 화면 전용 합계 칸 — 로그인 전·뒤 1분 결제창(`funnelChain.ts` QUICK_PAYWALL_SEEN). */
  quick_paywall_seen: '1분 결제창 봄',
  checkout_opened: '결제 시트 열림',
  checkout_gate_passed: '부모 확인 통과',
  quick_lock_shown: '1분 결제창 봄(로그인 전)',
  quick_lock_login: '1분 결제창에서 카카오 누름',
  story_start_clicked: '★4 만드는 방법 고름',
  chat_gate_blocked: '로그인 벽에 막힘',
  chat_gate_returned: '로그인하고 돌아옴',
  chat_q1: '첫 질문 답함',
  chat_q10: '마지막 질문까지',
  /**
   * 🔴 「미리보기」라고 부르지 않는다 — 편집장 2026-10-07 「미리보기가 뭔데 대체? 미리보기
   * 없어졌잖아. 무료는 캐릭터만 볼 수 있잖아.」 **맞는 말이다**: ADR-0049로 챗 안에 페이월이
   * 들어오면서 「무료 미리보기 3장」은 폐지됐고(2026-09-05 라이브), 무료 구간에 남은 시각
   * 자산은 캐릭터 초상뿐이다. 그래서 이 단계는 **결제한 사람이 책 화면에 닿은 순간**이다
   * (`clientFunnelStages.ts`의 「preview_reached는 결제 후 미리보기 화면 도달」과 같은 사실).
   * 발사 조건도 「3쪽이 떴다」가 아니라 「책이 그려질 수 있게 됐다」다(PreviewStory, ADR-0045).
   */
  /* [2026-10-10 지시서 1-3] 1분 모드는 **결제 전에** 책 미리보기를 연다 — 이제 «결제한 사람만»이 아니다. */
  preview_reached: '책 화면 열림(1분 무료 장 포함)',
  /* [2026-10-10 지시서 1-2] 은퇴하지 않았다 — 1분 책 결제창이 (로그인 뒤) 열릴 때 쏜다. */
  paywall_shown: '1분 결제창 봄(로그인 뒤)',
  account_created: '계정 만듦',
  payment_started: '결제 시작',
  payment_confirmed: '결제 완료',
  book_completed: '책 완성',
  book_authored: '결정론 저작',
  game_offered: '게임 제안',
  game_started: '게임 시작',
  game_declined: '게임 거절(사전)',
  game_skipped: '게임 건너뜀',
  game_cleared: '게임 완주',
  game_error_skipped: '게임 오류 스킵',
  share_created: '공유 링크 만듦',
  share_viewed: '공유 링크 열림',
  // 은퇴(2026-08-04 기능 제거) — 과거 구간 표시용으로만 남는다
  pdf_downloaded: 'PDF 저장(종료)',
  error_shown: '오류 화면 봄',
  image_retry_clicked: '그림 다시 만들기',
  hint_card_art_missing: '힌트 카드를 기본값으로 대체',
  err_login: '로그인 실패',
  err_payment: '결제 실패',
  err_image: '그림 실패',
  err_book: '책 생성 실패',
  // [2026-08-13에 경보 등급이 됐는데 라벨이 없었다 — 아래 [양쪽] 가드가 2026-08-30에 잡았다]
  //   조치가 둘로 갈리는 단계라 라벨에 그 갈림을 넣는다: 진짜 부적절한 입력이었나,
  //   아니면 필터가 정상 위기 비트(어두운 동굴·늑대)를 헛짚었나.
  err_safety_blocked: '안전 차단 — 입력이 부적절했나 필터가 헛짚었나 확인',
  budget_img_70: '그림 예산 70%',
  budget_img_90: '그림 예산 90%',
  budget_img_100: '그림 예산 100%',
  /**
   * [2026-08-15] 예상 밖 실패의 **종류**. 위 `err_*`가 "어디서"라면 이쪽은 "왜"다.
   *
   * 라벨을 **원인이 아니라 조치로** 읽히게 쓴다 — 이 화면을 보는 사람은 비개발자이고,
   * 알고 싶은 것은 `crash_chunk`가 무슨 뜻인지가 아니라 **"내가 뭘 해야 하나"**다.
   * (라벨이 없으면 `stageLabel`이 원문을 그대로 흘려 snake_case가 화면에 뜬다.)
   */
  crash_render: '화면이 죽음(우리 버그)',
  crash_chunk: '배포가 사용 중 세션을 깸',
  crash_network: '사용자 인터넷 끊김',
  crash_timeout: '너무 오래 걸려 끊김',
  crash_congestion: '혼잡 — 한도 도달',
  crash_server: '서버 5xx(우리 잘못)',
  crash_unknown: '정체 불명 — 조사 필요',
  /**
   * [2026-08-30] 이름은 성공(`img_ok_*`)인데 이 화면에 뜨는 뜻은 **「Gemini 두 모델이 다
   * 실패했다」**이다. 그래서 위 `crash_*`와 같은 규칙으로 «조치»가 읽히게 쓴다 —
   * 「교차 제공자 폴백 사용」이라고 쓰면 비개발자에게는 아무 지시도 아니다.
   *
   * ⚠️ 여기 빠지면 `stageLabel`이 원문을 흘려 화면에 `img_ok_xprov`가 그대로 뜬다.
   *    Slack 문구(`_shared/alertPolicy.ts`의 `alertHeadline`)만 넣고 이쪽을 빠뜨렸던 것을
   *    검수가 잡았다(2026-08-30) — 같은 목적의 레지스트리가 둘이라 생기는 사고다.
   */
  img_ok_xprov: '🔴 Gemini 그림 실패 — 잔액·키 확인',
  img_ok_portrait_xp: '🔴 Gemini 초상 실패 — 잔액·키 확인',
};

export const stageLabel = (stage: string) => STAGE_LABEL[stage] ?? stage;

export const THEME_LABEL: Record<string, string> = {
  adventure: '모험', magic: '마법', nature: '자연',
  growth: '성장', friendship: '우정', family: '가족',
};

export const themeLabel = (theme: string) => THEME_LABEL[theme] ?? theme;
