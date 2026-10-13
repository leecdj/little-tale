/**
 * AdminDashboard — 운영 계기판 (`/admin`).
 *
 * 왜 이 화면이 있나: 지금 운영 숫자를 보는 유일한 방법이 Supabase SQL Editor 복붙이고,
 * 로그인이 통째로 죽어도 우리는 SQL을 돌리기 전까지 모른다. 폰으로 열어서 60초마다
 * 최신을 보는 화면이 필요하다.
 *
 * 보안: 이 라우트는 프로덕션 번들에 들어가므로 **주소는 숨겨지지 않는다.**
 * 데이터를 막는 것은 화면이 아니라 DB의 `assert_admin()`이다(RLS 정책 0 + SECURITY DEFINER).
 * 즉 관리자가 아니면 이 페이지를 열어도 숫자가 한 개도 오지 않는다. 화면의 권한 표시는
 * 편의일 뿐 방벽이 아니다 — 방벽을 화면에 두면 번들만 뜯어도 뚫린다.
 *
 * DESIGN.md 준수: 토큰만(하드코딩 hex 0) · 이모지 0(lucide) · 다크모드 없음 · 터치 타깃 ≥44px.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RefreshCw, TrendingDown, TrendingUp, Minus, ShieldAlert, BarChart3, Activity, Megaphone, ListChecks } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';

import { AdminForbiddenError, fetchDailyTrend, fetchErrorFeed, fetchFunnelStages, fetchKpiSummary, fetchSourceFunnel, fetchThemeStats, fetchUnitEconomics, fetchViralStats, fetchQuestionDropoff, fetchGameFunnel, fetchExperimentResults, type GameFunnel, kFactorVerdict, fetchUserStats, stageLabel, type DailyRow, type ViralStats, type ErrorRow, type FunnelStageRow, type KpiSummary, type QuestionRow, type Range, type SourceFunnelRow, type ThemeRow, type UnitEconomics, type UserStats, type Verdict } from '@/lib/adminDashboard';
import { biggestDropoff, FUNNEL_CHAIN_QUEST, FUNNEL_CHAIN_QUICK, withQuickPaywallSeen } from '@/lib/funnelChain';
import { groupByChannel, measuredSteps, adKpis, MIN_VISITS_FOR_VERDICT } from '@/lib/sourceFunnel';

import { shouldRefetchOnReturn } from '@/lib/adminRefresh';

import MarketingDashboardPanel from '@/components/admin/MarketingDashboardPanel';
import PlannerPeek from '@/components/admin/PlannerPeek';
import { OverviewPanel } from '@/components/admin/OverviewPanel';
import { JourneyFlow } from '@/components/admin/JourneyFlow';
import { TestPanel } from '@/components/admin/TestPanel';
import { CompareTestsPanel } from '@/components/admin/CompareTestsPanel';
import { MetricDictPanel } from '@/components/admin/MetricDictPanel';
import { FunnelDetailPanel, RevenuePanel, type HeadlineTest } from '@/components/admin/OpsPanels';
import { EXPERIMENTS, LANDING_HEADLINE_EXPERIMENT_ID } from '@/lib/experiments';
import { fetchMetaAds, type MetaAdsResult } from '@/lib/metaAdsClient';
import { reviewVisitCount, withoutReviewVisits } from '@/lib/reviewVisits';
import { TESTS, testDayRange } from '@/lib/adTestPeriods';
import { previousRange } from '@/lib/journeyModel';
import { joinRows, adTotals } from '@/lib/adsJoin';

const RANGES = [1, 7, 30] as const;

/**
 * [2026-10-09 데이터 정합 감사] **깨끗한 숫자가 시작되는 날.** 이 날 전의 퍼널 카운터에는 운영자 테스트·
 * 로컬 개발 서버·미리보기 방문이 섞여 있고, 합계라서 골라 뺄 수 없다(운영자 제외 #1652 · 주소 제외 이 PR).
 * 「이날부터」 버튼이 구간을 여기서 오늘까지로 잡는다.
 */
/* [2026-10-10 편집장 «admin 숫자를 0부터 — 광고 시험(T4) 4일»] 측정 시작일. 이날 퍼널 카운터를 보관 표로 옮기고 비웠다
   (마이그레이션 20261010210000) · 운영자 셋(본인 · 폰 카카오 · QA)은 기기·서버 양쪽에서 빠진다. 대시보드 기본 구간이 이날부터다. */

/** 오늘(UTC 날짜 — DB의 `CURRENT_DATE`와 같은 자). 하루는 한국 시각 오전 9시에 넘어간다. */
const todayUtc = () => new Date().toISOString().slice(0, 10);
/** 지금 테스트(맨 앞 진행 중)의 첫날(UTC) — 운영 탭 기본 구간의 시작. */
const CURRENT_TEST_FROM = testDayRange(TESTS[0]).from;

/** 결제가 시작되는 질문 — Edge `CHAT_PAYWALL_FIRST_PAID_Q`(4→5, 2026-10-06 ADR-0063)와 같은 값. */
const FIRST_PAID_Q = 5;

/**
 * 🔴 **탭 여섯 = 묻는 질문 여섯.** 한 화면에 전부 쌓지 않는다.
 *
 * 2026-10-07 편집장: 「너무 한 페이지에 많은 걸 보여주려고 하지 말고 진짜 직관적인
 * 대시보드처럼 구조화하여」. 그 전날까지 이 화면은 **절 14개가 접힌 채 한 줄로 쌓여** 있었고,
 * 숫자 칸 넷이 «눌러야 아래가 바뀌는 숨은 토글»이었다 — 편집장이 유입경로 표를 끝내 못 찾았다.
 *
 * 그래서 규칙 둘:
 *   ① 이동은 **보이는 탭**으로만 한다. 숨은 토글 0.
 *   ② 탭 하나에 **카드 3~5개**. 넘치면 탭을 늘리지 절을 쌓지 않는다.
 *
 * 순서는 보는 빈도다 — 매일(오늘) → 자주(퍼널) → 주 1회(사업) → 별개(마케팅).
 *
 * 🔴 **다섯에서 셋으로 줄였다**(편집장 2026-10-07 「나머지 5개는 너무 겹쳐서 비슷한 건 합치고」).
 *    유입·성장·돈은 묻는 질문이 사실상 하나였다 — 「사업이 되고 있나」. 탭을 많이 두면
 *    같은 판단을 하려고 탭을 왕복하게 되고, 그건 한 줄로 쌓아 둔 것과 다르지 않다.
 */
const TABS = [
  /* [2026-10-11 편집장 «왼쪽 탭이 지저분 · 단어가 전문적이지 않다 · 메인 탭과 서브 탭 구분»] 묶음(메인) 아래 서브 탭. */
  /* [2026-10-13 편집장 «어드민이 보기 어렵다 — 모든 정보가 섞여 있다. 마케팅 대시보드처럼 쉽고 직관적으로»]
     날짜 대신 «테스트»를 고른다(메타·Triple Whale·Amplitude 방식). 광고 판단은 «광고 테스트» 둘, 나머지는 «운영». */
  { id: 'test', label: '지금 테스트', group: '광고 테스트' },
  { id: 'compare', label: '테스트 비교', group: '광고 테스트' },
  { id: 'overview', label: '전체 개요', group: '운영' },
  { id: 'today', label: '일일 점검', group: '운영' },
  { id: 'journey', label: '고객 여정', group: '운영' },
  { id: 'funnel', label: '단계 상세', group: '운영' },
  { id: 'money', label: '매출·수익', group: '운영' },
  { id: 'mkt', label: '마케팅 현황', group: '운영' },
  { id: 'dict', label: '지표 사전', group: '운영' },
] as const;

/** 메인 탭(묶음) — 선언 순서가 화면 순서다. 아이콘은 메인 탭에만(서브 탭은 글자만 — 두 층이 한눈에 갈리게). */
const TAB_GROUPS = ['광고 테스트', '운영'] as const;
const GROUP_ICON = { '광고 테스트': Megaphone, '운영': Activity } as const;
/** 날짜 고르기가 없는 탭 — 테스트 기간이 정해 준다(«마케팅 현황»은 다른 원본). */
const NO_RANGE_TABS: readonly string[] = ['test', 'compare', 'mkt', 'dict'];
type TabId = (typeof TABS)[number]['id'];
const REFRESH_MS = 60_000;

const VERDICT_CLASS: Record<Verdict, string> = {
  good: 'text-secondary-foreground',
  ok: 'text-foreground',
  bad: 'text-destructive',
  unknown: 'text-muted-foreground',
};

/**
 * 차트 색의 뜻 — **색은 섹션이 아니라 지표에 붙는다.**
 *
 * 왜 상수인가: 섹션마다 손으로 색을 고르면 「방문」이 섹션마다 다른 색이 된다
 * (reviewer 2026-10-07 지적: 유입경로 방문은 스카이, 시장별 방문은 세이지였다).
 * 여기를 거치지 않는 색 선택은 `adminChartWiring.test.ts`가 막는다.
 *
 * 값(HSL)은 `src/index.css`에서 팔레트 검증기로 계산해 못박았다 — 브랜드 토큰
 * (`--primary`·`--secondary`·`--accent`·`--lilac`)은 **정상 시력에서도** ΔE 8.5로
 * 하한(15)에 못 미쳐 차트에 쓸 수 없다. 되돌리면 같은 테스트가 막는다.
 */
const METRIC_COLOR = {
  /** 돈 — 결제·매출·결제율 (코랄) */
  payment: 'chart-1',
  /** 방문 — 유입 (스카이) */
  visit: 'chart-2',
  /** 완성된 책 — 권수 (세이지) */
  book: 'chart-3',
  /** 중간 단계 — 미리보기·시작 (금색) */
  step: 'chart-4',
} as const;
type MetricColor = (typeof METRIC_COLOR)[keyof typeof METRIC_COLOR];

const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const pct = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : `${n}%`);

function VerdictIcon({ verdict }: { verdict: Verdict }) {
  if (verdict === 'good') return <TrendingUp className="h-4 w-4" aria-hidden />;
  if (verdict === 'bad') return <TrendingDown className="h-4 w-4" aria-hidden />;
  return <Minus className="h-4 w-4" aria-hidden />;
}

function KpiCard({
  label, value, sub, verdict = 'unknown',
}: {
  label: string; value: string; sub?: string; verdict?: Verdict;
}) {
  return (
    /**
     * 🔴 **버튼이 아니다** (검수 지적 2026-10-07). 한때 `<button onClick>`이라 누르면 아래 절이
     * 바뀌었는데 그걸 말해 주는 표시가 없었다 — 편집장이 유입경로 표를 끝내 못 찾은 원인이다.
     * 이동은 이제 탭이 한다. 누를 게 없는 칸이 눌러 보이면 그 실패가 이름만 바꿔 돌아온다.
     */
    <div className="min-h-[84px] rounded-2xl border border-border bg-card px-4 py-3.5 text-left">
      <span className="block text-xs text-muted-foreground break-keep">{label}</span>
      <span className={`mt-1.5 flex items-center gap-1 text-[22px] font-bold leading-none ${VERDICT_CLASS[verdict]}`}>
        {verdict !== 'unknown' && <VerdictIcon verdict={verdict} />}
        {value}
      </span>
      {sub && <span className="mt-1.5 block text-[11px] leading-snug text-muted-foreground break-keep">{sub}</span>}
    </div>
  );
}

/**
 * 절 제목 → 앵커 id. 한글 제목이라 slug 대신 **코드포인트 합**으로 짧은 안정 키를 만든다
 * (같은 제목이면 같은 id, 제목을 바꾸면 id도 바뀐다 — 목차와 절이 같은 함수를 쓰므로 안 갈린다).
 */
function sectionId(title: string): string {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
  return `sec-${h.toString(36)}`;
}

/**
 * Section — **접히지 않는다.** 편집장 2026-10-07 「클릭해서 열리는 게 아니라 깔끔하게 열리게」.
 *
 * 🔴 왜 아코디언을 버리나: **접힌 칸은 안 본 칸이 된다.** 편집장이 유입경로 표를 끝내 못 찾은
 *    적이 있고(2026-10-06 「유입경로 창 자체가 없어」) 그때 숨은 토글을 없앴는데, 아코디언이
 *    같은 일을 한 번 더 하고 있었다. 화면이 길어지는 문제는 **절을 합치고 2단으로 놓아** 푼다 —
 *    숨겨서 풀지 않는다.
 */
function Section({
  title, note, children, right, range,
}: {
  title: string; note?: string; children: React.ReactNode; right?: React.ReactNode;
  /**
   * [2026-10-09 데이터 정합 감사] **이 칸이 어느 날들의 숫자인가.** 칸마다 구간이 몰래 달라서
   * (퍼널 오늘 · 질문 30일 · 게임 14일) 숫자끼리 안 맞았다 — 이제 칸마다 제목 아래에 적는다.
   */
  range?: string;
}) {
  return (
    <section
      id={sectionId(title)}
      aria-labelledby={`${sectionId(title)}-h`}
      className="scroll-mt-28 rounded-2xl border border-border bg-card"
    >
      <div className="flex min-h-12 items-baseline gap-2.5 border-b border-border px-4 py-3.5">
        <span className="min-w-0 flex-1">
          {/* 🔴 제목은 heading이다 — 접힘을 없애며 요약 줄이 쥐던 이름을 잃었다(검수 2026-10-07).
              스크린리더의 heading 목록이 곧 이 화면의 목차다. */}
          <h2 id={`${sectionId(title)}-h`} className="block text-sm font-bold text-foreground break-keep">{title}</h2>
          {note && <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground break-keep">{note}</span>}
          {range && <span className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">{range}</span>}
        </span>
        {/* 제목 줄에 핵심 값 하나 — 스크롤하다 멈출 자리를 눈이 먼저 고른다. */}
        {right && <span className="shrink-0 font-mono text-xs tabular-nums text-foreground">{right}</span>}
      </div>
      <div className="px-4 pb-5 pt-4">{children}</div>
    </section>
  );
}

/**
 * 표 아래 한 줄 — **"그래서 무엇을 하나"**.
 *
 * 숫자만 있으면 보는 사람이 매번 해석을 새로 한다. 계기판이 하루 3분짜리가 되려면
 * 해석이 화면에 붙어 있어야 한다 — 특히 이 화면을 보는 사람이 한 명뿐이고,
 * 그 한 명이 매번 "이게 무슨 뜻이었지"를 다시 떠올려야 한다면 계기판이 아니라 숙제다.
 */
function Reading({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 border-t border-border pt-2.5 text-[11px] leading-relaxed text-muted-foreground break-keep">
      {children}
    </p>
  );
}

/**
 * 「광고별로 어디서 새나」의 한 줄 — 꼬리표(또는 채널 합계) 하나의 단계 사슬과 가장 큰 구멍.
 * 🔴 줄바꿈으로 다 보인다(가로 스크롤 0). 아직 아무도 안 잰 칸(배포 전 `머묾`)은 「—」로 적는다 —
 *    0으로 적으면 «전원 이탈»로 읽힌다.
 */
/** 광고 시험 한 줄 — 방문 수 + 칸별 비율 + 결제·매출(`adKpis`). */
function AdKpiLine({ row, title, strong = false }: { row: SourceFunnelRow; title: string; strong?: boolean }) {
  const k = adKpis(row);
  const p = (v: number | null) => (v == null ? '—' : `${v}%`);
  return (
    <div className="text-xs">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className={`break-all ${strong ? 'font-bold text-foreground' : 'font-mono text-foreground'}`}>{title}</span>
        <span className="ml-auto font-mono tabular-nums text-foreground">
          결제 {k.paid}명 · {p(k.payPct)}{k.revenue > 0 ? ` · ${won(k.revenue)}` : ''}
        </span>
      </div>
      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground break-keep">
        방문 {k.visits} · 머묾 {p(k.engagedPct)} · 시작 {p(k.startPct)} · 1분 책 {p(k.bookPct)} · 결제창 {p(k.paywallPct)} · 결제창→결제 {p(k.paywallToPayPct)}
      </p>
    </div>
  );
}

/** 지표 묶음의 경계. 12개가 한 줄로 이어지면 어디까지가 한 주제인지 안 보인다. */

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isLoggedIn, loading: authLoading } = useAuth();

  const [days, setDays] = useState<number>(7);
  // 임의 구간. 둘 다 채워야 적용된다 — 한쪽만으로는 "언제부터 언제까지"가 성립하지 않는다.
  // [2026-10-13 편집장 «이제 한국어는 없고 영어 길만 있다»] 기본 = 지금 테스트 시작일부터 오늘 — 옛 한국어 시절 숫자가 안 섞이게.
  const [from, setFrom] = useState(() => CURRENT_TEST_FROM);
  const [to, setTo] = useState(() => todayUtc());
  // 시장 필터. null = 전체. 이 값이 퍼널·품질·시간대에 함께 걸려야
  // "일본 사람들은 어디서 이탈하나" 같은 질문이 성립한다.
  const [market, setMarket] = useState<string | null>(null);
  const [kpiRaw, setKpi] = useState<KpiSummary | null>(null);
  const [viral, setViral] = useState<ViralStats | null>(null);
  const [game, setGame] = useState<GameFunnel | null>(null);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [unit, setUnit] = useState<UnitEconomics | null>(null);
  const [funnelRaw, setFunnel] = useState<FunnelStageRow[]>([]);
  const [headline, setHeadline] = useState<HeadlineTest | null>(null);
  const [themes, setThemes] = useState<ThemeRow[]>([]);
  const [trend, setTrend] = useState<DailyRow[]>([]);
  const [sources, setSources] = useState<SourceFunnelRow[]>([]);
  /* [2026-10-11] «한눈에» 앞 구간 대비 · «광고» 메타 숫자 */
  const [prevKpiRaw, setPrevKpi] = useState<KpiSummary | null>(null);
  const [prevFunnelRaw, setPrevFunnel] = useState<FunnelStageRow[] | null>(null);
  /* 앞 구간의 꼬리표별·메타 — 앞 구간 숫자에서도 검토·미리보기 방문을 같은 규칙으로 뺀다(안 그러면 «앞 구간 대비»가 기울어진다). */
  const [prevSources, setPrevSources] = useState<SourceFunnelRow[]>([]);
  const [prevMeta, setPrevMeta] = useState<MetaAdsResult | null>(null);
  const [metaAds, setMetaAds] = useState<MetaAdsResult | null>(null);
  const metaCacheRef = useRef<{ key: string; at: number; value: MetaAdsResult } | null>(null);
  const [errors, setErrors] = useState<ErrorRow[]>([]);
  const [users, setUsers] = useState<UserStats | null>(null);

  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [tick, setTick] = useState(0); // "N초 전" 표시를 살아 있게 하는 시계
  // 상단 탭 — 「계기판」(제품 숫자)과 「마케팅」(Aside 현황판)은 **다른 원본**이라 한 화면에
  // 섞지 않는다. 섞으면 어느 숫자가 우리 DB에서 온 것인지 구분이 안 된다.
  const [tab, setTab] = useState<TabId>('test');
  /**
   * 🔴 탭을 바꾸면 **맨 위로 올린다.** 탭마다 길이가 달라서, 긴 탭을 보다 짧은 탭으로 가면
   * 스크롤 위치가 그대로라 **빈 화면이 뜬 것처럼 보인다** — 2026-10-06에 숨은 토글로 같은
   * 일을 겪었다(편집장: 「창 자체가 없어」). 첫 렌더에는 움직이지 않는다.
   */
  const tabTouched = useRef(false);
  const pickTab = useCallback((next: TabId) => { tabTouched.current = true; setTab(next); }, []);
  useEffect(() => {
    if (!tabTouched.current) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [tab]);

  /**
   * 🔴 「오늘」 탭의 숫자는 **오늘이 아니라 선택 구간**이다(기본 7일). 라벨이 그 사실을
   * 말하지 않으면 7일 합계를 오늘 매출로 읽는다(검수 지적 2026-10-07).
   */
  const rangeLabel = from && to ? `${from}~${to}` : `최근 ${days}일`;

  const mounted = useRef(true);
  /* 마지막으로 숫자를 받은 시각 — 탭에서 돌아왔을 때 「또 당길까」를 묻는 데만 쓴다.
     state(`fetchedAt`)를 effect 의존성에 넣으면 60초마다 타이머가 새로 서므로 ref로 둔다. */
  const fetchedAtRef = useRef(0);
  /* 성공했을 때만 찍는다 — 그래서 **실패가 이어지는 동안에는** 탭에서 돌아올 때마다 다시
     시도한다. 의도다(검수 W3): 숫자를 못 받고 있는 화면이라면 다시 해 보는 쪽이 맞다. */
  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      // 임의 구간은 **둘 다 있을 때만** 적용한다. 한쪽만 보내면 DB가 반대쪽을 기본값으로
      // 채워서 사용자가 의도하지 않은 구간을 보게 된다.
      const ranged = from && to;
      const r: Range = { days, from: ranged ? from : null, to: ranged ? to : null, market };

      // 한 화면에 필요한 전부를 병렬로. 하나라도 실패하면 화면 전체가 거짓말을 하므로
      // 부분 성공을 허용하지 않는다(계기판은 반쯤 맞는 것보다 안 뜨는 게 낫다).
      /**
       * 🔴 [2026-10-09 데이터 정합 감사] **모든 칸이 고른 구간을 따른다.** 종전엔 칸마다 «최소 14일·30일»을
       *    몰래 덮어써서, 퍼널은 오늘 하루인데 질문 표는 30일 합계(Q2 110)라 두 칸이 서로 안 맞았다
       *    (편집장 「이탈 숫자도 다르고 매핑이 안 된다」). 예외는 셋뿐이고 각 칸 제목에 구간을 적는다:
       *    날마다 추이(최소 14일 — 하루짜리 추이는 점 하나다) · 돈이 남나(90일) · 경보(최근 3일).
       */
      const themeDays = ranged
        ? Math.max(1, Math.round((Date.parse(todayUtc()) - Date.parse(from)) / 86_400_000) + 1)
        : days;
      /* [2026-10-11 «핵심만»] 화면에 안 그리는 숫자(시간대·시장·책 언어·그림체·품질·커버리지·실험)는 더 부르지 않는다 —
         Promise.all이라 안 보는 숫자 하나가 실패해도 계기판 전체가 오류 화면이 됐다(검수 지적). */
      const [k, f, t, d, s, e, u, vr, gm, qd, usr] = await Promise.all([
        fetchKpiSummary(r), fetchFunnelStages(r), fetchThemeStats(themeDays),
        fetchDailyTrend({ ...r, from: null, to: null, days: Math.max(days, 14) }),
        fetchSourceFunnel(r),
        fetchErrorFeed({ ...r, from: null, to: null, days: 3 }),
        fetchUnitEconomics(90),
        fetchViralStats(r),
        fetchGameFunnel(r),
        fetchQuestionDropoff(r),
        fetchUserStats(r),
      ]);
      if (!mounted.current) return;
      setKpi(k); setFunnel(f); setThemes(t); setTrend(d); setSources(s); setErrors(e);
      setUnit(u); setViral(vr); setGame(gm); setQuestions(qd); setUsers(usr);
      /* 앞 구간(같은 길이) · 메타 광고 — 둘 다 실패해도 화면 전체를 막지 않는다(보조 숫자).
         1·7·30일 버튼(from/to 비움)이면 «최근 N일»을 날짜로 풀어 같은 일을 한다(검수 지적 — 비우면 광고 탭이 영영 «불러오는 중»).
         메타는 자동 새로고침마다 부르지 않는다 — 같은 구간이면 10분 안엔 앞 값을 쓴다. */
      const effTo = ranged ? to : todayUtc();
      const effFrom = ranged ? from : new Date(Date.parse(`${effTo}T00:00:00Z`) - (Math.max(1, days) - 1) * 86_400_000).toISOString().slice(0, 10);
      const pr = previousRange(effFrom, effTo);
      const metaKey = `${effFrom}~${effTo}`;
      const metaFresh = metaCacheRef.current && metaCacheRef.current.key === metaKey && Date.now() - metaCacheRef.current.at < 10 * 60_000;
      /* [2026-10-11] 첫 화면 제목 실험 — 고른 구간과 무관하게 **실험 시작일부터** 센다(군 비교는 같은 기간이어야 한다). */
      const headExp = EXPERIMENTS.find((e) => e.id === LANDING_HEADLINE_EXPERIMENT_ID && e.active) ?? null;
      const [pk, pf, ma, ex, ps, pm] = await Promise.all([
        fetchKpiSummary({ ...r, from: pr.from, to: pr.to }).catch(() => null),
        fetchFunnelStages({ ...r, from: pr.from, to: pr.to }).catch(() => null),
        metaFresh ? Promise.resolve(metaCacheRef.current!.value) : fetchMetaAds(effFrom, effTo),
        headExp ? fetchExperimentResults(headExp.startsOn).catch(() => null) : Promise.resolve(null),
        fetchSourceFunnel({ ...r, from: pr.from, to: pr.to }).catch(() => [] as SourceFunnelRow[]),
        fetchMetaAds(pr.from, pr.to).catch(() => null),
      ]);
      if (!mounted.current) return;
      if (!metaFresh && ma.status === 'ok') metaCacheRef.current = { key: metaKey, at: Date.now(), value: ma }; // 실패·미연결은 담지 않는다 — 비밀값을 넣자마자 보이게
      setPrevKpi(pk); setPrevFunnel(pf); setPrevSources(ps); setPrevMeta(pm); setMetaAds(ma); setHeadline(headExp && ex ? { exp: headExp, rows: ex } : null);

      setForbidden(false); setLoadError(null);
      fetchedAtRef.current = Date.now(); setFetchedAt(fetchedAtRef.current);
    } catch (err) {
      if (!mounted.current) return;
      if (err instanceof AdminForbiddenError) { setForbidden(true); setLoadError(null); }
      else setLoadError(err instanceof Error ? err.message : '숫자를 불러오지 못했어요');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [days, from, to, market]);

  useEffect(() => { if (isLoggedIn) void load(); }, [isLoggedIn, load]);

  /* 자동 갱신 — 폰을 켜두고 보는 화면이라 사람이 새로고침을 누르지 않아도 최신이어야 한다.
     🔴 **보고 있지 않은 탭은 긁지 않는다**(2026-10-07). 한 번 돌 때 집계 RPC가 여러 개 나가는데,
        계기판을 켜 둔 채 덮어 두면 아무도 안 보는 숫자를 하루 종일 긁는다.
        돌아오면 **한 주기가 지났을 때만** 한 번 당긴다 — 무조건 당기면 탭 전환이 연타가 된다
        (규칙·근거 = `src/lib/adminRefresh.ts`). */
  useEffect(() => {
    if (!isLoggedIn || forbidden || NO_RANGE_TABS.includes(tab)) return;
    let id: ReturnType<typeof setInterval> | null = null;
    const stop = () => { if (id !== null) { clearInterval(id); id = null; } };
    const start = () => { if (id === null) id = setInterval(() => { void load(); }, REFRESH_MS); };
    const onVisibility = () => {
      if (document.hidden) { stop(); return; }
      if (shouldRefetchOnReturn(fetchedAtRef.current, Date.now(), REFRESH_MS)) void load();
      start();
    };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [isLoggedIn, forbidden, tab, load]);

  /* "N초 전"이 멈춰 있으면 화면이 죽은 건지 조용한 건지 구분이 안 된다.
     이쪽은 DB를 안 긁지만, 안 보이는 화면을 5초마다 다시 그리는 건 폰 배터리를 쓴다. */
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    const stop = () => { if (id !== null) { clearInterval(id); id = null; } };
    const start = () => { if (id === null) id = setInterval(() => setTick((n) => n + 1), 5_000); };
    const onVisibility = () => {
      if (document.hidden) { stop(); return; }
      setTick((n) => n + 1); // 덮어 둔 사이 멈춘 시계를 돌아오자마자 맞춘다
      start();
    };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);

  /**
   * 🔴 [2026-10-13 편집장 «전체 개요·일일 점검·고객 여정 숫자가 다 연결된 거 맞아?»] 모든 운영 탭이 **같은 숫자**를 쓴다:
   *   방문 = 첫 화면 − 메타 검토·미리보기(`reviewVisits.ts` — «지금 테스트»의 광고 방문 정의와 같다),
   *   결제 = 결제 원장(토스) 한 곳 — 고객 여정 마지막 칸도 퍼널 카운터가 아니라 원장 숫자로 맞춘다.
   */
  const reviewN = useMemo(() => reviewVisitCount(sources, metaAds?.status === 'ok' ? metaAds.rows : null), [sources, metaAds]);
  const prevReviewN = useMemo(() => reviewVisitCount(prevSources, prevMeta?.status === 'ok' ? prevMeta.rows : null), [prevSources, prevMeta]);
  const fixKpi = (k: KpiSummary | null, n: number): KpiSummary | null => {
    if (!k?.funnel) return k;
    const f = { ...k.funnel } as Record<string, number>;
    for (const st of ['landing_view', 'landing_engaged']) if (typeof f[st] === 'number') f[st] = Math.max(0, f[st] - n);
    return { ...k, funnel: f as KpiSummary['funnel'] };
  };
  const fixFunnel = (rows: FunnelStageRow[], n: number, k: KpiSummary | null): FunnelStageRow[] => {
    const out = withoutReviewVisits(rows, n);
    const paid = k?.payment?.confirmed;
    if (paid == null) return out;
    return out.some((r) => r.stage === 'payment_confirmed')
      ? out.map((r) => (r.stage === 'payment_confirmed' ? { ...r, total: paid } : r))
      : [...out, { stage: 'payment_confirmed', total: paid, rank: 25 }];
  };
  const kpi = useMemo(() => fixKpi(kpiRaw, reviewN), [kpiRaw, reviewN]);
  const funnel = useMemo(() => fixFunnel(funnelRaw, reviewN, kpiRaw), [funnelRaw, reviewN, kpiRaw]);
  const prevKpi = useMemo(() => fixKpi(prevKpiRaw, prevReviewN), [prevKpiRaw, prevReviewN]);
  const prevFunnel = useMemo(() => (prevFunnelRaw ? fixFunnel(prevFunnelRaw, prevReviewN, prevKpiRaw) : null), [prevFunnelRaw, prevReviewN, prevKpiRaw]);

  const criticals = useMemo(() => errors.filter((e) => e.severity === 'critical'), [errors]);
  const warnings = useMemo(() => errors.filter((e) => e.severity === 'warning'), [errors]);

  /**
   * 🔴 「산 비율」은 한 가지가 아니다 — **분모가 셋이다.** 이름을 같게 쓰면 거짓이 된다
   *    (검수 2026-10-07: 「100명 오면 몇 명이 사나」라고 썼는데 분모가 방문이 아니었다).
   *
   * | 어디 | 분모 | 분모를 말하는 자리 |
   * |---|---|---|
   * | 「오늘」 맨 윗줄(아래 `conversion`) | `story_start_clicked` | 그 줄의 라벨 「만들기 누른 100명 중 몇 명이 사나」 |
   * | 「광고별로 어디서 새나」 (`admin_source_funnel`) | `landing_view` | 줄마다 「방문→시작」 — 결제가 아니라 시작을 잰다(광고가 데려온 사람이 랜딩을 넘었나) |
   * | 「해외」 시장 표 (`admin_market_stats`) | `preview_reached` | 소제목 「…책 화면이 열린 100명 중 결제까지 간 비율」 |
   *
   * 🔴 열 머리글은 48px라 긴 이름이 잘린다(브라우저 실측). 그래서 열은 둘 다 짧게 「산 비율」이고
   *    **분모는 전폭인 안내문이 진다.** 안내문을 지우면 `adminChartWiring.test.ts`가 막는다.
   *
   * SQL을 고쳐 분모가 바뀌면 **여기 말도 같이 바꾼다.**
   */
  const conversion = useMemo(() => {
    /**
     * 🔴 분모는 **「만들기 누름」**이다 — 편집장 결정 2026-10-07.
     *
     * 종전 분모는 `preview_reached`였다. ADR-0049로 페이월이 챗 안으로 들어온 뒤
     * (2026-09-05 라이브) **결제 없이는 책 화면에 못 간다** — 즉 그 분모는 이미 결제한
     * 사람이라 비율이 구조적으로 100%에 수렴했다. 편집장이 매일 보던 맨 윗줄이
     * 「전환율」이 아닌 다른 것을 재고 있었다(편집장이 「무료는 캐릭터만 볼 수 있잖아」로 발견).
     */
    const started = kpi?.funnel?.story_start_clicked ?? 0;
    const paid = kpi?.funnel?.payment_confirmed ?? 0;
    if (!started) return null;
    return Math.round((paid / started) * 10_000) / 100;
  }, [kpi]);

  const drop = useMemo(() => biggestDropoff(funnel), [funnel]);
  const funnelQuick = useMemo(() => withQuickPaywallSeen(funnel), [funnel]);
  const dropQuick = useMemo(() => biggestDropoff(funnelQuick, FUNNEL_CHAIN_QUICK), [funnelQuick]);
  const dropQuest = useMemo(() => biggestDropoff(funnel, FUNNEL_CHAIN_QUEST), [funnel]);
  const funnelTotal = (stage: string) => funnel.find((r) => r.stage === stage)?.total ?? 0;
  const sourceGroups = useMemo(() => groupByChannel(sources), [sources]);
  const sourceMeasured = useMemo(() => measuredSteps(sources), [sources]);

  const ago = useMemo(() => {
    void tick;
    if (!fetchedAt) return '—';
    const s = Math.max(0, Math.round((Date.now() - fetchedAt) / 1000));
    return s < 60 ? `${s}초 전` : `${Math.round(s / 60)}분 전`;
  }, [fetchedAt, tick]);

  if (authLoading) {
    return <div className="flex min-h-[100dvh] items-center justify-center bg-background text-sm text-muted-foreground">불러오는 중…</div>;
  }

  if (!isLoggedIn) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground break-keep">로그인이 필요한 화면입니다.</p>
        <Button className="min-h-11 px-6" onClick={() => navigate('/login?returnTo=/admin')}>로그인</Button>
      </div>
    );
  }

  if (forbidden) {
    // 무엇이 있는지·왜 막혔는지 말하지 않는다. 존재를 알려주는 것 자체가 정보다.
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground break-keep">접근 권한이 없습니다.</p>
        <Button variant="outline" className="min-h-11 px-6" onClick={() => navigate('/')}>홈으로</Button>
      </div>
    );
  }

  return (
    /* [2026-10-11 편집장 «랜딩과 비슷하게 깔끔하게»] 랜딩과 같은 밤하늘 톤. 차트 색은 밤 바탕에 맞춰 다시 잰 값(`.admin-night`, index.css). */
    <div className="theme-night admin-night min-h-[100dvh] bg-background">
      <div className="lg:flex">
        {/**
         * 🔴 **넓은 화면은 왼쪽 세로 메뉴**(편집장 2026-10-07 「상단보다 왼쪽에 있는 게 더
         * 대시보드 같고, 실제로」). 맞는 말이고 이유도 있다 — 탭이 늘어도 가로로 안 밀리고,
         * 지금 어디 있는지가 **늘 보이며**, 넓은 화면의 왼쪽 여백을 쓴다.
         *
         * 🔴 **폰은 그대로 위쪽 알약 줄이다.** 세로 메뉴를 폰에 두면 본문 폭을 먹고, 아래 고정
         * 바는 브라우저 주소창·홈 인디케이터와 자리를 다툰다(이 화면엔 이미 sticky 헤더가 있다).
         * 한 레이아웃을 두 폭에 욱여넣지 않는다 — 폭마다 맞는 모양이 다르다.
         */}
        <aside
          className="sticky top-0 hidden h-[100dvh] w-[196px] shrink-0 flex-col gap-1 border-r border-border bg-background px-3 py-4 lg:flex"
          aria-label="관리자 메뉴"
        >
          <button
            type="button" onClick={() => navigate('/')}
            className="mb-2 flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-muted-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            홈으로
          </button>
          {/**
           * 🔴 **세로 메뉴라서 묶음을 달 수 있다.** 가로 탭일 때는 「유입·성장·돈」이 겹쳐 보여
           * 하나로 합쳤는데(2026-10-07 오전), 세로로 오면서 제약이 달라졌다 — 라벨을 얹으면
           * 여럿이어도 「어느 질문의 칸인지」가 보인다. 편집장이 인터뷰에서 메뉴 여덟을 직접
           * 고른 것도 같은 뜻이다(「구조화해서 탭으로 나눠서 이름을 바꾸든 더 직관적으로」).
           */}
          <div role="tablist" aria-label="관리자 화면" className="flex flex-col gap-4">
            {TAB_GROUPS.map((g) => {
              const Icon = GROUP_ICON[g];
              const active = TABS.some((t) => t.group === g && t.id === tab);
              return (
                <div key={g} className="flex flex-col gap-0.5">
                  <span className={`flex items-center gap-2 px-3 pb-1 text-[13px] font-bold ${active ? 'text-foreground' : 'text-muted-foreground'}`}>
                    <Icon className="h-4 w-4" aria-hidden />
                    {g}
                  </span>
                  <div className="ml-[18px] flex flex-col gap-0.5 border-l border-border pl-2">
                    {TABS.filter((t) => t.group === g).map(({ id, label }) => (
                      <button
                        key={id} type="button" role="tab" aria-selected={tab === id}
                        onClick={() => pickTab(id)}
                        className={`min-h-10 rounded-lg px-3 text-left text-[13px] transition-colors ${
                          tab === id
                            ? 'bg-primary/15 font-bold text-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {/* 플래너는 탭이 아니라 다른 화면으로 가는 링크 — tablist 밖에 둔다(검수 지적). */}
          <button
            type="button" onClick={() => navigate('/admin/planner')}
            className="mt-4 flex min-h-10 items-center gap-2 rounded-lg px-3 text-left text-[13px] font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ListChecks className="h-4 w-4" aria-hidden />
            플래너
          </button>
          <span className="mt-auto px-3 text-[11px] text-muted-foreground">{ago} 갱신</span>
        </aside>

      <div className="min-w-0 flex-1 pb-16">
      {/* 헤더 — 스크롤해도 범위·갱신시각이 보여야 "지금 뭘 보고 있는지"를 잃지 않는다 */}
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto max-w-5xl">
        <div className="flex items-center gap-2">
          <button
            type="button" onClick={() => navigate('/')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-muted lg:hidden"
            aria-label="홈으로"
          >
            <ArrowLeft className="h-5 w-5 text-foreground" aria-hidden />
          </button>
          <h1 className="sr-only">운영 계기판</h1>
          {!NO_RANGE_TABS.includes(tab) && (
          <div className="ml-auto flex items-center gap-1">
            {RANGES.map((r) => (
              <button
                /* [2026-10-09] 프리셋을 누르면 임의 구간을 푼다 — 안 그러면 버튼은 눌린 것처럼 보이는데
                   숫자는 임의 구간 그대로였다(임의 구간이 프리셋을 덮어쓴다). */
                key={r} type="button" onClick={() => { setDays(r); setFrom(''); setTo(''); }}
                className={`min-h-11 rounded-full px-3 text-xs font-bold transition-colors ${
                  days === r && !(from && to) ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                }`}
                aria-pressed={days === r && !(from && to)}
              >
                {r}일
              </button>
            ))}
            <button
              type="button" onClick={() => { setFrom(CURRENT_TEST_FROM); setTo(todayUtc()); }}
              className={`min-h-11 rounded-full px-3 text-xs font-bold transition-colors ${
                from === CURRENT_TEST_FROM ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
              aria-pressed={from === CURRENT_TEST_FROM}
              title="지금 테스트(영어 랜딩)가 시작된 날부터 오늘까지"
            >
              지금 테스트부터
            </button>
            <button
              type="button" onClick={() => void load()} disabled={busy}
              className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted disabled:opacity-50"
              aria-label="새로고침"
            >
              <RefreshCw className={`h-4 w-4 text-foreground ${busy ? 'animate-spin' : ''}`} aria-hidden />
            </button>
          </div>
          )}
        </div>
        {/**
         * 🔴 탭은 **제 줄을 갖는다**(2026-10-07). 종전엔 범위 버튼과 한 줄을 나눠 써서
         *    폰에서 탭 띠에 170px밖에 안 남았고, 「손님 흐름」처럼 긴 이름이 들어오자
         *    두 글자만 보이고 잘렸다(브라우저 실측 390px). 헤더가 한 겹 늘어나는 비용보다
         *    **탭을 못 읽는 비용**이 크다. 넓은 화면은 왼쪽 세로 메뉴를 쓰므로 이 줄이 없다.
         */}
        {/* 폰: 위 줄 = 메인 탭(묶음 + 플래너), 아래 줄 = 그 묶음의 서브 탭. */}
        <nav className="mt-2 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden" aria-label="메인 메뉴">
          {TAB_GROUPS.map((g) => {
            const Icon = GROUP_ICON[g];
            const first = TABS.find((t) => t.group === g)!;
            const active = TABS.some((t) => t.group === g && t.id === tab);
            return (
              <button key={g} type="button" onClick={() => { if (!active) pickTab(first.id); }}
                aria-pressed={active}
                className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors ${active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
                <Icon className="h-4 w-4" aria-hidden />{g}
              </button>
            );
          })}
          <button type="button" onClick={() => navigate('/admin/planner')}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold text-muted-foreground hover:bg-muted">
            <ListChecks className="h-4 w-4" aria-hidden />플래너
          </button>
        </nav>
        <div
          className="-mx-1 mt-1.5 flex items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
          role="tablist" aria-label="관리자 화면"
        >
          {TABS.filter((t) => t.group === (TABS.find((x) => x.id === tab)?.group ?? TAB_GROUPS[0])).map(({ id, label }) => (
            <button
              key={id} type="button" role="tab" aria-selected={tab === id}
              onClick={() => pickTab(id)}
              className={`min-h-9 shrink-0 rounded-full px-3 text-[13px] transition-colors ${
                tab === id
                  ? 'bg-primary/15 font-bold text-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        </div>
        {!NO_RANGE_TABS.includes(tab) && (
        <div className="mx-auto mt-2 flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span>{ago} 갱신 · 60초마다 자동 · 하루는 한국 시각 오전 9시에 넘어가요{reviewN > 0 ? ` · 메타 광고 검토 접속 ${reviewN}명은 방문에서 뺐어요` : ''}</span>
          {/* 임의 구간 — 둘 다 채워야 적용된다. 프리셋 버튼은 그대로 두고 여기서만 덮어쓴다. */}
          <label className="flex items-center gap-1">
            <span className="sr-only">시작일</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-border bg-card px-1.5 py-0.5 text-[11px] text-foreground" />
          </label>
          <span aria-hidden>—</span>
          <label className="flex items-center gap-1">
            <span className="sr-only">종료일</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-border bg-card px-1.5 py-0.5 text-[11px] text-foreground" />
          </label>
          {(from || to) && (
            <button type="button" onClick={() => { setFrom(''); setTo(''); }} className="underline">
              구간 해제
            </button>
          )}
          {/* 시장 필터 — 퍼널·품질·시간대에 함께 걸린다. 글로벌 판단의 조작 손잡이다. */}
          <label className="flex items-center gap-1">
            <span className="sr-only">시장</span>
            <select
              value={market ?? ''} onChange={(e) => setMarket(e.target.value || null)}
              className="rounded-lg border border-border bg-card px-1.5 py-0.5 text-[11px] text-foreground"
            >
              <option value="">전체 시장</option>
              {/* 🔴 ja·zh·es는 뺐다(2026-08-24) — 제품이 둘만 열기도 하고, **프로덕션에 그 언어 책이
                  0권**이라 남겨 둘 근거도 없다(실측: ko 19 · en 1 · 나머지 0). 과거 데이터 대비로
                  남기면 «있으니 쓰는 값»으로 읽혀 다시 배선된다 — 이 리포가 LANGUAGE_CONFIG의
                  pageCount에서 겪은 그 실패다. 되살릴 땐 그 언어 저작과 함께. */}
              {['ko', 'en', 'other'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        </div>
        )}
      </header>

      {tab === 'mkt' && <MarketingDashboardPanel />}

      {tab !== 'mkt' && (
      <main className="mx-auto max-w-5xl space-y-5 px-4 pb-10 pt-5 sm:space-y-6">
        {loadError && (
          <div className="rounded-2xl border border-destructive bg-card p-3 text-sm text-destructive break-keep">
            {loadError}
          </div>
        )}

        {/* 경보 배너 — 화면에서 가장 먼저 보여야 하는 것. 심각도는 DB가 정한다 */}
        {criticals.length > 0 && (
          <div className="rounded-2xl border border-destructive bg-destructive/10 p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
              <p className="text-sm font-bold text-destructive break-keep">지금 사람이 봐야 합니다</p>
            </div>
            <ul className="mt-2 space-y-1">
              {criticals.map((e) => (
                <li key={`${e.day}-${e.stage}`} className="text-xs text-destructive break-keep">
                  {stageLabel(e.stage)} — {e.total}명 ({e.day})
                </li>
              ))}
            </ul>
          </div>
        )}
        {criticals.length === 0 && warnings.length > 0 && (
          <div className="rounded-2xl border border-border bg-muted p-3">
            <p className="text-xs text-muted-foreground break-keep">
              지켜볼 것: {warnings.map((w) => `${stageLabel(w.stage)} ${w.total}명`).join(' · ')}
            </p>
          </div>
        )}
        {tab === 'overview' && (<>
          <Section title="핵심 숫자" range={rangeLabel}>
            <OverviewPanel
              kpi={kpi} prevKpi={prevKpi} funnel={funnel} prevFunnel={prevFunnel} trend={trend}
              ad={metaAds?.status === 'ok' ? adTotals(joinRows(metaAds.rows, sources)) : null}
            />
          </Section>
        </>)}

        {tab === 'journey' && (<>
          <Section title="손님 여정 — 랜딩부터 결제까지" range={rangeLabel}>
            <JourneyFlow rows={funnel} />
          </Section>
        </>)}

        {tab === 'test' && (<>
          <Section title="지금 테스트" range="테스트 기간">
            <TestPanel />
          </Section>
        </>)}

        {tab === 'dict' && (<>
          <Section title="지표 사전" range="모든 화면 공통">
            <MetricDictPanel />
          </Section>
        </>)}

        {tab === 'compare' && (<>
          <Section title="테스트 비교" range="테스트별 기간">
            <CompareTestsPanel />
          </Section>
        </>)}

        {tab === 'today' && (<>

        {/**
         * 🔴 **결정이 숫자보다 위다**(편집장 결정 2026-10-07, 2-A).
         *
         * 인터뷰에서 가장 아픈 자리로 꼽은 것이 「내가 결정해야 하는 게 남은지 모르겠다」였다.
         * 숫자는 봐도 **할 일이 나오지 않는다** — 그래서 「지금 사장님이 막고 있는 것」이 먼저다.
         */}
        <PlannerPeek />

        {/**
         * 오늘의 세 줄. 나머지 지표 열두 개는 이 셋을 설명하려고 있는 것이다 —
         * 살아남는가 · 스스로 자라는가 · 어디가 새는가.
         * 이걸 위로 올리지 않으면 스크롤 어딘가에 묻혀서 아무도 안 본다.
         */}
        <section className="rounded-2xl border border-border bg-card p-5" aria-label="오늘의 요약">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-muted-foreground">만들기 누른 100명 중 몇 명이 사나</p>
              {/**
                * 🔴 **이 숫자에는 색을 칠하지 않는다**(2026-10-07). 판정선 `CONVERSION_BREAKEVEN`
                *    (4.66%)은 두 번 무효가 됐다:
                *    ① `PRODUCT.md`가 스스로 폐기했다 — 「2026-07-30 실사값이고 낡았다 … 이 숫자를
                *       읽고 판단하면 **손익분기를 몇 배 높게 본다**」(무료 원가가 한 자릿수 배 하락).
                *    ② 분모가 `preview_reached`에서 `story_start_clicked`로 바뀌어 **애초에 다른
                *       밑에서 잰 값**이 됐다. 새 분모의 비율은 거의 항상 그 선보다 낮게 나온다.
                *    그대로 두면 런칭 첫날 맨 윗줄이 **근거 없는 빨강**으로 뜬다 — 직전까지의
                *    근거 없는 초록과 대칭인 거짓이다. 다시 잰 뒤 색을 되돌린다(BACKLOG).
                */}
              <p className="mt-0.5 flex items-baseline gap-1.5 text-2xl font-bold text-foreground">
                {pct(conversion)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                좋다·나쁘다는 아직 색으로 말하지 않아요 — 손익분기를 다시 재야 합니다
              </p>
            </div>
            <div className="border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
              {/* 🔴 「명」이 아니다 — `k_attributed`는 소개로 생긴 **결제 건수 ÷ 전체 결제 건수**다
                  (share_attribution.sql). 「0.053명」은 뜻이 없어서 100건 기준으로 풀어 쓴다. */}
              <p className="text-[11px] text-muted-foreground">결제 100건 중 몇 건이 소개로 오나</p>
              <p className={`mt-0.5 flex items-baseline gap-1.5 text-2xl font-bold ${VERDICT_CLASS[kFactorVerdict(viral?.k_attributed ?? null)]}`}>
                <VerdictIcon verdict={kFactorVerdict(viral?.k_attributed ?? null)} />
                {viral?.k_attributed != null ? `${Math.round(viral.k_attributed * 100)}건` : '—'}
              </p>
              <p className="text-[11px] text-muted-foreground">광고비 0원 손님 — 산 사람이 공유한 링크로 온 결제예요</p>
            </div>
            <div className="border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
              <p className="text-[11px] text-muted-foreground">가장 많이 그만두는 곳</p>
              <p className="mt-0.5 text-base font-bold text-foreground break-keep">
                {drop ? `${stageLabel(drop.from)} → ${stageLabel(drop.to)}` : '—'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {drop ? `여기 온 100명 중 ${Math.round(drop.lostPct)}명이 그만둬요` : '숫자가 쌓이면 보여 드려요'}
              </p>
            </div>
          </div>
        </section>

        {/* [2026-10-13 편집장 «t8은 게시도 안 했는데 방문이 떴다 — 정의부터»] 꼬리표별 광고 표는 «지금 테스트»로 옮겼다 —
            여기 표는 메타 검토·미리보기 접속까지 광고 방문으로 셌다(머묾 122% 같은 숫자). 광고 판단은 그 탭 하나에서. */}
        <button type="button" onClick={() => pickTab('test')} className="w-full rounded-2xl border border-border bg-card px-4 py-3 text-left text-sm text-foreground hover:bg-muted">
          광고 숫자는 <b>«지금 테스트»</b>에서 봐요 — 메타 클릭으로 걸러낸 광고 방문 기준 →
        </button>

        {/* 오늘 봐야 하는 넷. 나머지는 탭 안에 있다 — 한 화면에 쌓지 않는다. */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <KpiCard label="홈 방문" sub={`${rangeLabel} · 첫 화면을 본 사람`} value={String(kpi?.funnel?.landing_view ?? 0)} />
          {/* 개요의 «만들기 시작»과 같은 정의(★1 주제 고름) — 같은 이름에 다른 숫자가 뜨지 않게. */}
          <KpiCard label="만들기 시작" sub="★1 주제를 고른 사람" value={String(kpi?.funnel?.creation_form_started ?? 0)} />
          {/* [2026-10-10 지시서 1-5] «결제 실패 100%»가 «결제가 다 실패하고 있다»로 읽혔다 — 실제는 7일 동안 운영자 아닌 주문이
              실패 1건뿐이었다. 비율 옆에 건수를 같이 적는다(작은 분모의 비율은 혼자 두면 겁을 준다). */}
          <KpiCard label="결제 완료" value={String(kpi?.payment?.confirmed ?? 0)} sub={`결제 실패 ${kpi?.payment?.failed ?? 0}건 / 끝난 주문 ${(kpi?.payment?.confirmed ?? 0) + (kpi?.payment?.failed ?? 0)}건 · 운영자 제외`} />
          <KpiCard label="매출" value={won(kpi?.payment?.revenue ?? 0)} sub={`${rangeLabel} 결제 완료분`} />
        </div>
        </>)}

        {tab === 'funnel' && (<>
          {/* [2026-10-11 편집장 «핵심만»] 랜딩 관심 · 챗 질문별 · 게임 · 테마. 손님 흐름(→ «고객 여정»)·광고별(→ «광고 성과»)은 겹쳐서 뺐다. */}
          <Section title="단계 상세" range={rangeLabel}>
            <FunnelDetailPanel funnel={funnel} questions={questions} game={game} themes={themes} kpi={kpi} headline={headline} />
          </Section>
        </>)}

        {tab === 'money' && (<>
          {/* [2026-10-11 편집장 «핵심만»] 돈 · 입소문 · 가입. 시간대·해외·그림체 실험·날마다 추이는 뺐다(추이는 «개요»가 원본). */}
          <Section title="매출·수익" range={rangeLabel}>
            <RevenuePanel kpi={kpi} unit={unit} viral={viral} users={users} />
          </Section>
        </>)}

        {tab === 'today' && (<>
        <Section title="문제·경보" note="여기가 비어 있으면 정상입니다." range="최근 3일" right={errors.length ? `${errors.length}건` : "0건"}>
          {errors.length === 0 ? (
            <p className="text-xs text-muted-foreground break-keep">기록된 실패가 없습니다.</p>
          ) : (
            <ul className="space-y-1">
              {errors.map((e) => (
                <li key={`${e.day}-${e.stage}`} className="flex items-center justify-between gap-2 border-b border-border py-1.5 last:border-0">
                  <span className={`text-xs break-keep ${e.severity === 'critical' ? 'font-bold text-destructive' : 'text-foreground'}`}>
                    {stageLabel(e.stage)}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{e.total}명 · {e.day.slice(5)}</span>
                </li>
              ))}
            </ul>
          )}
          <Reading>
            <b className="text-destructive">빨간 굵은 줄</b>은 로그인·결제가 막힌 것으로,
            <b className="text-foreground"> 같은 순간 Slack으로도 갑니다</b>(한 명만 겪어도 즉시).
            나머지는 지켜보는 항목이라 3명부터 알립니다. 숫자는 <b className="text-foreground">겪은
            사람 수</b>이지 발생 횟수가 아닙니다 — 한 사람이 다섯 번 실패해도 1로 셉니다.
          </Reading>
        </Section>
        </>)}

        <p className="pt-2 text-[11px] leading-relaxed text-muted-foreground break-keep">
          숫자는 개인을 따라다니지 않고 날짜·단계별로만 셉니다. 같은 사람인지 알 수 없으니
          비율은 «방향»만 보고 소수점은 믿지 마세요. 「누가 다시 왔나」·「어느 기기에서 샀나」는 애초에 못 봅니다.
        </p>
      </main>
      )}
      </div>
      </div>
    </div>
  );
};

/**
 * 빈 상태는 **왜 비었는지**를 말한다. "데이터 없음"만 띄우면 보는 사람이
 * "고장인가 / 아직인가"를 구분할 수 없다 — 런칭 전엔 대부분 비어 있으므로
 * 이 문장이 화면에서 가장 자주 읽히는 문장이 된다.
 */
const Empty = ({ what }: { what?: string }) => (
  <p className="text-xs text-muted-foreground break-keep">
    아직 없습니다{what ? ` — ${what} 기록이 쌓이면 여기에 나타납니다.` : '.'}
  </p>
);

export default AdminDashboard;
