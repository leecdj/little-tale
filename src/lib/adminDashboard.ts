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

export interface FunnelStageRow { stage: string; total: number; rank: number }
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

export const fetchKpiSummary   = (days: number) => call<KpiSummary>('admin_kpi_summary', { p_days: days });
export const fetchFunnelStages = (days: number) => call<FunnelStageRow[]>('admin_funnel_stages', { p_days: days });
export const fetchThemeStats   = (days: number) => call<ThemeRow[]>('admin_theme_stats', { p_days: days });
export const fetchDailyTrend   = (days: number) => call<DailyRow[]>('admin_daily_trend', { p_days: days });
export const fetchSourceStats  = (days: number) => call<SourceRow[]>('admin_source_stats', { p_days: days });
export const fetchErrorFeed    = (days: number) => call<ErrorRow[]>('admin_error_feed', { p_days: days });
export const fetchQualityStats = (days: number) => call<QualityStats>('admin_quality_stats', { p_days: days });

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

/** 퍼널에서 가장 크게 새는 지점. "다음에 뭘 고칠까"의 답이라 계기판이 직접 지목한다. */
export function biggestDropoff(rows: FunnelStageRow[]): { from: string; to: string; lostPct: number } | null {
  const ordered = rows.filter((r) => r.rank < 99).sort((a, b) => a.rank - b.rank);
  let worst: { from: string; to: string; lostPct: number } | null = null;
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i];
    const b = ordered[i + 1];
    if (a.total <= 0) continue;
    const lostPct = ((a.total - b.total) / a.total) * 100;
    if (lostPct <= 0) continue;
    if (!worst || lostPct > worst.lostPct) worst = { from: a.stage, to: b.stage, lostPct };
  }
  return worst;
}

/** 단계 기계이름 → 사람 말. 화면·AI 답변이 같은 이름을 쓰게 하려고 여기 하나만 둔다. */
export const STAGE_LABEL: Record<string, string> = {
  landing_view: '홈 방문',
  story_start_clicked: '시작 누름',
  chat_gate_blocked: '로그인 벽에 막힘',
  chat_gate_returned: '로그인하고 돌아옴',
  chat_q1: '첫 질문 답함',
  chat_q10: '마지막 질문까지',
  preview_reached: '미리보기 봄',
  paywall_shown: '결제창 열림',
  account_created: '계정 만듦',
  payment_started: '결제 시작',
  payment_confirmed: '결제 완료',
  book_completed: '책 완성',
  book_authored: '결정론 저작',
  game_started: '게임 시작',
  game_skipped: '게임 건너뜀',
  game_cleared: '게임 완주',
  share_created: '공유함',
  pdf_downloaded: 'PDF 저장',
  error_shown: '오류 화면 봄',
  image_retry_clicked: '그림 다시 만들기',
  hint_card_art_missing: '힌트 카드 폴백',
  err_login: '로그인 실패',
  err_payment: '결제 실패',
  err_image: '그림 실패',
  err_book: '책 생성 실패',
  budget_img_70: '그림 예산 70%',
  budget_img_90: '그림 예산 90%',
  budget_img_100: '그림 예산 100%',
};

export const stageLabel = (stage: string) => STAGE_LABEL[stage] ?? stage;

export const THEME_LABEL: Record<string, string> = {
  adventure: '모험', magic: '마법', nature: '자연',
  growth: '성장', friendship: '우정', family: '가족',
};

export const themeLabel = (theme: string) => THEME_LABEL[theme] ?? theme;
