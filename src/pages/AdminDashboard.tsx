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
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, RefreshCw, TrendingDown, TrendingUp, Minus, ShieldAlert,
  BarChart3, Activity, Megaphone, ListChecks,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { activeExperiment, experimentMetric, experimentVerdict } from '@/lib/experiments';
import {
  AdminForbiddenError, conversionVerdict, costVerdict, fallbackVerdict,
  fetchDailyTrend, fetchErrorFeed, fetchFunnelStages, fetchHourlyStats, fetchKpiSummary,
  fetchBookLangStats, fetchMarketStats, fetchQualityStats, fetchSourceFunnel, fetchThemeStats,
  fetchUnitEconomics, fetchExperimentResults, fetchViralStats, fetchCoverage, fetchQuestionDropoff, hourInZone, bookLangDemand,
  fetchGameFunnel, inputStartVerdict, type GameFunnel,
  kFactorVerdict, MARKET_UTC_OFFSET,
  fetchArtStyleStats, fetchUserStats, providerLabel,
  stageLabel, themeLabel,
  type ArtStyleRow, type BookLangRow, type DailyRow, type DimensionCoverage, type ExperimentRow, type ViralStats, type ErrorRow, type FunnelStageRow, type HourlyRow, type KpiSummary,
  type MarketRow, type QualityStats, type QuestionRow, type Range, type SourceFunnelRow, type ThemeRow,
  type UnitEconomics, type UserStats, type Verdict,
} from '@/lib/adminDashboard';
import { biggestDropoff, funnelChainRows, funnelSideRows, FUNNEL_CHAIN, FUNNEL_CHAIN_QUEST, FUNNEL_CHAIN_QUICK, withQuickPaywallSeen } from '@/lib/funnelChain';
import { groupByChannel, measuredSteps, rowBottleneck, startRate, adKpis, MIN_VISITS_FOR_VERDICT } from '@/lib/sourceFunnel';
import { rankBarSort, rankBarTop, rankBarWidth } from '@/lib/rankBars';
import { shouldRefetchOnReturn } from '@/lib/adminRefresh';
import {
  ART_STYLE_MIN_BOOKS_PER_ARM, artStyleCoverage, artStyleLabel, artStyleReadiness,
} from '@/lib/artStyle';
import MarketingDashboardPanel from '@/components/admin/MarketingDashboardPanel';
import PlannerPeek from '@/components/admin/PlannerPeek';
import { OverviewPanel } from '@/components/admin/OverviewPanel';
import { JourneyFlow } from '@/components/admin/JourneyFlow';
import { AdsPanel } from '@/components/admin/AdsPanel';
import { fetchMetaAds, type MetaAdsResult } from '@/lib/metaAdsClient';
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
const CLEAN_SINCE = '2026-10-11'; // [2026-10-11 편집장 «지금부터 기준으로 다 밀고»] 2회차 리셋(20261011140000) — 새 랜딩·별 퀘스트 기준점

/** 오늘(UTC 날짜 — DB의 `CURRENT_DATE`와 같은 자). 하루는 한국 시각 오전 9시에 넘어간다. */
const todayUtc = () => new Date().toISOString().slice(0, 10);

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
  /* [2026-10-11 편집장 «왼쪽 탭이 지저분 · 단어가 전문적이지 않다 · 메인 탭과 서브 탭 구분»] 세 묶음(메인) 아래 서브 탭. */
  { id: 'overview', label: '개요', group: '성과 분석' },
  { id: 'journey', label: '고객 여정', group: '성과 분석' },
  { id: 'ads', label: '광고 성과', group: '성과 분석' },
  { id: 'today', label: '일일 점검', group: '운영' },
  { id: 'funnel', label: '단계 상세', group: '운영' },
  { id: 'money', label: '매출·수익', group: '운영' },
  { id: 'mkt', label: '마케팅 현황', group: '마케팅' },
] as const;

/** 메인 탭(묶음) — 선언 순서가 화면 순서다. 아이콘은 메인 탭에만(서브 탭은 글자만 — 두 층이 한눈에 갈리게). */
const TAB_GROUPS = ['성과 분석', '운영', '마케팅'] as const;
const GROUP_ICON = { '성과 분석': BarChart3, '운영': Activity, '마케팅': Megaphone } as const;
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
 * 탭 안 목차. 🔴 **탭을 늘리는 대신 이걸 쓴다**(편집장 2026-10-07 「3개 탭으로 나누고」).
 * 절이 다섯을 넘는 탭은 그 자체로 다시 긴 스크롤이 된다 — 그런데 탭을 더 쪼개면 「비슷한 건
 * 합치라」는 지시와 싸운다. 그래서 **탭은 셋으로 두고, 그 안을 목차로 건너뛴다.**
 */
function SectionIndex({ titles }: { titles: string[] }) {
  return (
    <nav aria-label="이 탭의 절" className="flex flex-wrap gap-1.5">
      {titles.map((t) => (
        <button
          key={t} type="button"
          onClick={() => {
            // 접히는 칸이 없어졌으니 «열기»는 없다 — 자리로 데려가기만 한다.
            document.getElementById(sectionId(t))?.scrollIntoView({ block: 'start', behavior: 'smooth' });
          }}
          className="min-h-9 rounded-full border border-border bg-card px-3 text-xs font-bold text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          {t}
        </button>
      ))}
    </nav>
  );
}

/**
 * RankBars — **항목 비교는 가로 막대**(`dashboard` 스킬 §3). 큰 값부터.
 *
 * 🔴 왜 표가 아닌가: 편집장 2026-10-07 「차트랑 시각적인 요소를 많이 넣어. 데이터도 눈에
 *    바로 보이게」. 숫자 다섯 줄을 읽어서 비교하는 것과 길이를 한 번에 보는 것은 다른 일이다.
 * 🔴 왜 recharts가 아닌가: 시리즈 하나짜리 순위 막대에 차트 라이브러리는 과하다 —
 *    같은 파일의 `FunnelBars`가 이미 CSS 막대이고, 둘이 같은 모양이어야 한 화면으로 읽힌다.
 * 🔴 왜 `columns`가 있나: 표를 막대로 바꾸면서 **열이 조용히 사라졌다**(reviewer 2026-10-07:
 *    미리보기·비중·판정 색 유실). 막대는 그 섹션의 **결정 지표 하나**만 그리고,
 *    표에 있던 나머지 숫자는 머리글과 함께 오른쪽에 그대로 남긴다.
 *
 * 마크 규격(dataviz): 끝을 둥글게 · 바탕과 띄움 · 값은 막대 **밖**에 글자 토큰으로
 * (막대 색 위에 숫자를 얹지 않는다 — 대비가 보장되지 않는다) · 시리즈 하나라 범례 없음.
 */
type RankRow = {
  key: string;
  label: string;
  /** 막대 길이가 되는 값 = 그 섹션의 결정 지표. */
  value: number;
  /** 막대 오른쪽 숫자 표기. 비율 막대처럼 표기가 `value`와 다를 때만 쓴다. */
  valueText?: string;
  /** 판정 색(`VERDICT_CLASS`) — 표에서 색이 칠해져 있던 칸만. */
  valueClass?: string;
  /** 표에 함께 있던 나머지 숫자 — `columns`와 같은 순서. */
  cells?: { text: string; className?: string }[];
};

function RankBars({
  rows, color, labelHead, barHead, columns = [],
}: {
  rows: RankRow[];
  color: MetricColor;
  labelHead: string;
  barHead: string;
  columns?: string[];
}) {
  if (rows.length === 0) return null;
  const sorted = rankBarSort(rows);
  const top = rankBarTop(sorted.map((r) => r.value));
  return (
    <div>
      {/* 머리글 — 막대가 **무슨 값**인지 글자로 말한다. 길이만 보고 추측하게 두지 않는다. */}
      <div className="flex items-center gap-2 pb-1.5 text-xs text-muted-foreground">
        <span className="w-20 shrink-0 truncate">{labelHead}</span>
        <span className="min-w-0 flex-1">{barHead}</span>
        <span className="w-10 shrink-0" aria-hidden="true" />
        {/* 좁은 화면에서는 열 머리글이 숫자 옆에 붙는다(아래) — 가로 스크롤을 만들지 않는다. */}
        <span className="hidden gap-2 sm:flex">
          {columns.map((c) => (
            <span key={c} className="w-12 shrink-0 truncate text-right">{c}</span>
          ))}
        </span>
      </div>
      <ol className="space-y-1.5">
        {sorted.map((r) => (
          <li
            key={r.key}
            className="flex flex-wrap items-center gap-x-2 gap-y-1"
            title={[
              `${r.label} — ${barHead} ${r.valueText ?? r.value}`,
              ...(r.cells ?? []).map((c, i) => `${columns[i] ?? ''} ${c.text}`),
            ].join(' · ')}
          >
            <span className="w-20 shrink-0 truncate text-xs text-muted-foreground" title={r.label}>
              {r.label}
            </span>
            <span className="h-5 min-w-0 flex-1 overflow-hidden rounded-sm bg-muted">
              <span
                className="block h-5 rounded-sm"
                style={{ width: `${rankBarWidth(r.value, top)}%`, background: `hsl(var(--${color}))` }}
              />
            </span>
            <span className={`w-10 shrink-0 whitespace-nowrap text-right font-mono text-xs tabular-nums ${r.valueClass ?? 'text-foreground'}`}>
              {r.valueText ?? r.value}
            </span>
            {columns.length > 0 && (
              /* 🔴 폰에서는 **줄바꿈**해서 다 보인다 — 가로 스크롤 뒤에 숨기면 안 본 것과 같다
                 (편집장은 폰으로도 본다. 브라우저 실측 2026-10-07: 390px에서 결제율이 잘렸다). */
              <span className="flex w-full justify-end gap-3 pl-[88px] sm:w-auto sm:gap-2 sm:pl-0">
                {columns.map((c, i) => (
                  <span
                    key={c}
                    className={`whitespace-nowrap font-mono text-xs tabular-nums sm:w-12 sm:text-right ${r.cells?.[i]?.className ?? 'text-muted-foreground'}`}
                  >
                    <span className="font-sans text-muted-foreground sm:hidden">{c} </span>
                    {r.cells?.[i]?.text ?? '—'}
                  </span>
                ))}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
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
 * 퍼널 — **이탈률이 주인공**이다.
 *
 * 왜 막대차트를 걷어냈나: 사람이 퍼널에서 알고 싶은 것은 각 단계의 숫자가 아니라
 * **"어디서 잃는가"**다. 막대만 그리면 그 답을 보는 사람이 머리로 계산해야 한다
 * (대시보드 설계 문헌이 공통으로 지적하는 지점 — 가장 큰 갭이 시각적 초점이어야 한다).
 * 그래서 단계 **사이**에 이탈률을 적고, 가장 큰 구멍을 굵게 만든다.
 *
 * 색이 의미를 지지 않는다: 우리 차트 색은 흰 배경 대비 3:1 미만이라(팔레트 검증기 WARN)
 * 색에 의미를 실으면 안 된다. **길이**가 값을 지고, **굵기·아이콘**이 강조를 진다.
 */
function FunnelBars({
  rows, worst, chain = FUNNEL_CHAIN, showSides = true,
}: {
  rows: FunnelStageRow[];
  worst: { from: string; to: string; lostPct: number } | null;
  /** [2026-10-10 지시서 1-2] 어느 길의 차례인가 — 15분(`FUNNEL_CHAIN`) · 1분(`FUNNEL_CHAIN_QUICK`). */
  chain?: readonly string[];
  showSides?: boolean;
}) {
  // 🔴 DB rank가 아니라 `FUNNEL_CHAIN`이 차례를 정한다 — 그 이유는 adminDashboard.ts에.
  const ordered = funnelChainRows(rows, chain);
  const sides = showSides ? funnelSideRows(rows) : [];
  if (ordered.length === 0) return <Empty what="방문·질문·결제" />;
  const top = Math.max(1, ordered[0].total);

  return (
    <ol className="space-y-0">
      {ordered.map((r, i) => {
        const next = ordered[i + 1];
        const lost = next && r.total > 0 ? ((r.total - next.total) / r.total) * 100 : null;
        const isWorst = !!(worst && worst.from === r.stage && next && worst.to === next.stage);
        return (
          <li key={r.stage}>
            <div className="flex items-center gap-2 py-1">
              <span className="w-24 shrink-0 text-[11px] text-muted-foreground break-keep">
                {stageLabel(r.stage)}
              </span>
              <span className="h-5 flex-1 overflow-hidden rounded-sm bg-muted">
                <span
                  className="block h-5 rounded-sm bg-primary"
                  style={{ width: `${Math.max(2, (r.total / top) * 100)}%` }}
                />
              </span>
              {/* 대비가 낮은 색 위에 숫자를 얹지 않는다 — 막대 밖에 텍스트 토큰으로 적는다. */}
              <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums text-foreground">
                {r.total}
              </span>
            </div>
            {lost != null && lost > 0 && (
              <div className="flex items-center pl-24">
                <span
                  className={`flex items-center gap-1 text-[11px] tabular-nums ${
                    isWorst ? 'font-bold text-destructive' : 'text-muted-foreground'
                  }`}
                >
                  <TrendingDown className="h-3 w-3 shrink-0" aria-hidden />
                  {Math.round(lost)}% 그만둠
                  {isWorst && <span className="font-normal break-keep">— 가장 큰 구멍</span>}
                </span>
              </div>
            )}
          </li>
        );
      })}
      {/**
       * 🔴 샛길은 **단계가 아니다.** 차례에 끼우면 «적을수록 좋은 수»가 «큰 구멍»으로 읽힌다 —
       * 2026-10-06에 실제로 그렇게 읽혔다(로그인 벽 6명을 「94% 이탈」로 표시).
       */}
      {sides.length > 0 && (
        <li className="pt-2 text-[11px] text-muted-foreground break-keep">
          옆길: {sides.map((r) => `${stageLabel(r.stage)} ${r.total}명`).join(' · ')}
          {/* 🔴 방향을 단정하지 않는다 — 벽은 적을수록 좋고 가입은 많을수록 좋다. */}
          <span className="block">— 모두가 거치는 칸이 아니라 그만둔 비율 계산에서 뺍니다.</span>
        </li>
      )}
    </ol>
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

function SourceLine({
  row, title, measured, strong = false, isNew = false,
}: {
  row: SourceFunnelRow; title: string; measured: ReadonlySet<string>; strong?: boolean; isNew?: boolean;
}) {
  const b = rowBottleneck(row, measured as ReadonlySet<never>);
  const rate = startRate(row);
  const cell = (key: 'visits' | 'engaged' | 'start' | 'paywall' | 'paid', label: string) =>
    `${label} ${key === 'visits' || measured.has(key) ? row[key] : '—'}`;
  return (
    <div className="text-xs">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className={`break-all ${strong ? 'font-bold text-foreground' : 'font-mono text-foreground'}`}>{title}</span>
        {isNew && <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-bold text-primary">새</span>}
        <span className="ml-auto font-mono tabular-nums text-muted-foreground">
          방문→시작 {rate == null ? '—' : `${rate}%`}{row.revenue > 0 ? ` · ${won(row.revenue)}` : ''}
        </span>
      </div>
      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground break-keep">
        {[cell('visits', '방문'), cell('engaged', '머묾'), cell('start', '시작'), cell('paywall', '결제창'), cell('paid', '결제')].join(' → ')}
        {row.demo > 0 ? ` · 데모 ${row.demo}` : ''}
      </p>
      {/* [2026-10-10 지시서 1-4] 두 입구 — 광고 손님은 대부분 1분 길로 간다(챗 결제벽만 세면 늘 0으로 보였다). */}
      {(row.quick_chosen ?? 0) + (row.together_chosen ?? 0) > 0 && (
        <p className="font-mono text-[11px] tabular-nums text-muted-foreground break-keep">
          1분: 고름 {row.quick_chosen ?? 0} → 책 {row.quick_ready ?? 0} → 결제창 {row.quick_paywall ?? 0} → 카카오 {row.kakao ?? 0}
          {' · '}15분: 고름 {row.together_chosen ?? 0} → 결제벽 {row.chat_paywall ?? 0}
        </p>
      )}
      {b && (
        <p className="flex items-center gap-1 text-[11px] font-bold text-destructive break-keep">
          <TrendingDown className="h-3 w-3 shrink-0" aria-hidden />
          {b.from} → {b.to}에서 {Math.round(b.lostPct)}% 그만둠
        </p>
      )}
    </div>
  );
}

/** 지표 묶음의 경계. 12개가 한 줄로 이어지면 어디까지가 한 주제인지 안 보인다. */

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isLoggedIn, loading: authLoading } = useAuth();

  const [days, setDays] = useState<number>(7);
  // 임의 구간. 둘 다 채워야 적용된다 — 한쪽만으로는 "언제부터 언제까지"가 성립하지 않는다.
  // [2026-10-10] 기본 구간 = 측정 시작일부터 오늘까지(광고 시험 4일을 한 화면에).
  const [from, setFrom] = useState(CLEAN_SINCE);
  const [to, setTo] = useState(() => todayUtc());
  // 시장 필터. null = 전체. 이 값이 퍼널·품질·시간대에 함께 걸려야
  // "일본 사람들은 어디서 이탈하나" 같은 질문이 성립한다.
  const [market, setMarket] = useState<string | null>(null);
  const [kpi, setKpi] = useState<KpiSummary | null>(null);
  const [hourly, setHourly] = useState<HourlyRow[]>([]);
  const [markets, setMarkets] = useState<MarketRow[]>([]);
  const [bookLangs, setBookLangs] = useState<BookLangRow[]>([]);
  const [expRows, setExpRows] = useState<ExperimentRow[]>([]);
  const [viral, setViral] = useState<ViralStats | null>(null);
  const [game, setGame] = useState<GameFunnel | null>(null);
  const [coverage, setCoverage] = useState<DimensionCoverage | null>(null);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [unit, setUnit] = useState<UnitEconomics | null>(null);
  const [funnel, setFunnel] = useState<FunnelStageRow[]>([]);
  const [themes, setThemes] = useState<ThemeRow[]>([]);
  const [trend, setTrend] = useState<DailyRow[]>([]);
  const [sources, setSources] = useState<SourceFunnelRow[]>([]);
  /* [2026-10-11] «한눈에» 앞 구간 대비 · «광고» 메타 숫자 */
  const [prevKpi, setPrevKpi] = useState<KpiSummary | null>(null);
  const [prevFunnel, setPrevFunnel] = useState<FunnelStageRow[] | null>(null);
  const [metaAds, setMetaAds] = useState<MetaAdsResult | null>(null);
  const metaCacheRef = useRef<{ key: string; at: number; value: MetaAdsResult } | null>(null);
  const [errors, setErrors] = useState<ErrorRow[]>([]);
  const [quality, setQuality] = useState<QualityStats | null>(null);
  const [artStyles, setArtStyles] = useState<ArtStyleRow[]>([]);
  const [users, setUsers] = useState<UserStats | null>(null);

  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [tick, setTick] = useState(0); // "N초 전" 표시를 살아 있게 하는 시계
  // 상단 탭 — 「계기판」(제품 숫자)과 「마케팅」(Aside 현황판)은 **다른 원본**이라 한 화면에
  // 섞지 않는다. 섞으면 어느 숫자가 우리 DB에서 온 것인지 구분이 안 된다.
  const [tab, setTab] = useState<TabId>('overview');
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
  /** 고른 구간이 깨끗한 날(`CLEAN_SINCE`) 전을 포함하나. 날짜 문자열은 YYYY-MM-DD라 사전순 = 날짜순. */
  const mixedWithTests = useMemo(() => {
    const start = from && to ? from : new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
    return start < CLEAN_SINCE;
  }, [from, to, days]);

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
      const [k, f, t, d, s, e, q, h, m, u, bl, vr, gm, cov, qd, ast, usr] = await Promise.all([
        fetchKpiSummary(r), fetchFunnelStages(r), fetchThemeStats(themeDays),
        fetchDailyTrend({ ...r, from: null, to: null, days: Math.max(days, 14) }),
        fetchSourceFunnel(r),
        fetchErrorFeed({ ...r, from: null, to: null, days: 3 }), fetchQualityStats(r),
        fetchHourlyStats(r),
        fetchMarketStats(r),
        fetchUnitEconomics(90),
        fetchBookLangStats(r),
        fetchViralStats(r),
        fetchGameFunnel(r),
        fetchCoverage(r),
        fetchQuestionDropoff(r),
        // ⚠️ 이 둘은 마이그레이션 20260805000000이 적용된 뒤에만 존재한다. 위 주석대로
        // 부분 실패를 허용하지 않으므로, **DB에 먼저 적용하고 프런트를 배포**해야 한다
        // (거꾸로 하면 계기판 전체가 뜨지 않는다).
        fetchArtStyleStats(r),
        fetchUserStats(r),
      ]);
      if (!mounted.current) return;
      setKpi(k); setFunnel(f); setThemes(t); setTrend(d); setSources(s); setErrors(e); setQuality(q);
      setHourly(h); setMarkets(m); setUnit(u); setBookLangs(bl); setViral(vr); setGame(gm); setCoverage(cov); setQuestions(qd);
      setArtStyles(ast); setUsers(usr);
      /* 앞 구간(같은 길이) · 메타 광고 — 둘 다 실패해도 화면 전체를 막지 않는다(보조 숫자).
         1·7·30일 버튼(from/to 비움)이면 «최근 N일»을 날짜로 풀어 같은 일을 한다(검수 지적 — 비우면 광고 탭이 영영 «불러오는 중»).
         메타는 자동 새로고침마다 부르지 않는다 — 같은 구간이면 10분 안엔 앞 값을 쓴다. */
      const effTo = ranged ? to : todayUtc();
      const effFrom = ranged ? from : new Date(Date.parse(`${effTo}T00:00:00Z`) - (Math.max(1, days) - 1) * 86_400_000).toISOString().slice(0, 10);
      const pr = previousRange(effFrom, effTo);
      const metaKey = `${effFrom}~${effTo}`;
      const metaFresh = metaCacheRef.current && metaCacheRef.current.key === metaKey && Date.now() - metaCacheRef.current.at < 10 * 60_000;
      const [pk, pf, ma] = await Promise.all([
        fetchKpiSummary({ ...r, from: pr.from, to: pr.to }).catch(() => null),
        fetchFunnelStages({ ...r, from: pr.from, to: pr.to }).catch(() => null),
        metaFresh ? Promise.resolve(metaCacheRef.current!.value) : fetchMetaAds(effFrom, effTo),
      ]);
      if (!mounted.current) return;
      if (!metaFresh && ma.status === 'ok') metaCacheRef.current = { key: metaKey, at: Date.now(), value: ma }; // 실패·미연결은 담지 않는다 — 비밀값을 넣자마자 보이게
      setPrevKpi(pk); setPrevFunnel(pf); setMetaAds(ma);

      /**
       * 실험 결과는 **활성 실험이 있을 때만** 조회한다. 없는데 조회하면 `variant<>'none'`
       * 필터에 아무것도 안 걸려 빈 표가 뜨고, 보는 사람은 "실험이 실패했나"로 읽는다.
       * 구간은 레지스트리의 기간을 그대로 쓴다 — 안 그러면 이전 실험의 'control'과
       * 이번 실험의 'control'이 한 줄로 합쳐진다.
       */
      const exp = activeExperiment(new Date().toISOString().slice(0, 10));
      setExpRows(exp ? await fetchExperimentResults(exp.startsOn, exp.endsOn ?? null) : []);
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
    if (!isLoggedIn || forbidden || tab === 'mkt') return;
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
          {tab !== 'mkt' && (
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
            {/* [2026-10-09 정합 감사] 깨끗한 숫자만 — 이 날 전은 운영자 테스트·개발 서버 방문이 섞여 있다(`CLEAN_SINCE`). */}
            <button
              type="button" onClick={() => { setFrom(CLEAN_SINCE); setTo(todayUtc()); }}
              className={`min-h-11 rounded-full px-3 text-xs font-bold transition-colors ${
                from === CLEAN_SINCE ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
              aria-pressed={from === CLEAN_SINCE}
              title="10/11 오후에 손님 흐름 숫자를 0부터 다시 셉니다 — 새 랜딩·별 퀘스트 기준점. 결제·책 숫자(원장)는 10/11 오전 9시부터의 하루 단위예요."
            >
              측정 시작(10/11 리셋)부터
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
        {tab !== 'mkt' && (
        <div className="mx-auto mt-2 flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span>{ago} 갱신 · 60초마다 자동 · 하루는 한국 시각 오전 9시에 넘어가요</span>
          {mixedWithTests && (
            <span className="font-bold text-foreground">
              ⚠ 이 구간엔 측정 시작(10/10) 전 숫자가 들어 있어요 — 단계 숫자는 10/10에 0부터 다시 셉니다(「측정 시작부터」로 보기)
            </span>
          )}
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

        {tab === 'ads' && (<>
          <Section title="광고별 성과" range={rangeLabel}>
            <AdsPanel meta={metaAds} sources={sources} />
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
              <p className="text-[11px] text-muted-foreground">광고만으로는 목표의 2.4%밖에 못 채워요</p>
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

        {/**
         * [2026-10-10 편집장 «앞으로 4일 랜딩을 안 바꾼다 — 광고별로 결제까지 어디서 새는지 KPI로 쪼개 보게»]
         * 광고 시험(T4)의 판정표. 분모는 전부 **방문**(광고끼리 같은 자로 비교) · «결제창→결제»만 결제창이 분모.
         * 메타 광고 묶음 합계 + 꼬리표마다 한 줄. 광고비·클릭률은 이 DB에 없다 — 「마케팅」 탭(Aside)이 진다.
         */}
        <Section
          title="광고 시험 핵심 지표" range={rangeLabel}
          note="꼬리표(?src=…)마다 방문 → 10초 머묾 → 시작 → 1분 책 받음 → 결제창 → 결제. 비율은 모두 방문 대비예요(결제창→결제만 결제창 대비)."
        >
          {sources.length === 0 ? <Empty what="광고 링크 유입" /> : (
            <div className="space-y-3">
              {sourceGroups.map((g) => (
                <div key={g.channel}>
                  <AdKpiLine row={g.total} title={g.label} strong />
                  {g.channel === 'meta' && g.rows.length > 0 && (
                    <ul className="mt-1 space-y-1 border-l-2 border-border pl-3">
                      {g.rows.map((r) => <li key={r.source}><AdKpiLine row={r} title={r.source} /></li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
          <Reading>
            <b className="text-foreground">어디를 고치나</b> — 머묾이 낮으면(30% 밑) 광고와 첫 화면이 안 맞는 것,
            시작이 낮으면(머문 사람 대비) 첫 화면·시작 카드, 1분 책은 받았는데 결제창이 낮으면 책 맛보기,
            결제창→결제가 낮으면 가격·결제 흐름(카카오·토스)입니다. 방문 {MIN_VISITS_FOR_VERDICT}명 미만인 줄은 판단하지 마세요.
            숫자는 사람 수(한 세션 1회)이고 운영자 계정·기기·크롤러는 빠집니다. 결제·매출은 결제 원장에서 옵니다.
          </Reading>
        </Section>

        {/* 오늘 봐야 하는 넷. 나머지는 탭 안에 있다 — 한 화면에 쌓지 않는다. */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <KpiCard label="홈 방문" sub={`${rangeLabel} · 첫 화면을 본 사람`} value={String(kpi?.funnel?.landing_view ?? 0)} />
          <KpiCard label="시작 누름" sub="만들기를 누른 사람" value={String(kpi?.funnel?.story_start_clicked ?? 0)} />
          {/* [2026-10-10 지시서 1-5] «결제 실패 100%»가 «결제가 다 실패하고 있다»로 읽혔다 — 실제는 7일 동안 운영자 아닌 주문이
              실패 1건뿐이었다. 비율 옆에 건수를 같이 적는다(작은 분모의 비율은 혼자 두면 겁을 준다). */}
          <KpiCard label="결제 완료" value={String(kpi?.payment?.confirmed ?? 0)} sub={`결제 실패 ${kpi?.payment?.failed ?? 0}건 / 끝난 주문 ${(kpi?.payment?.confirmed ?? 0) + (kpi?.payment?.failed ?? 0)}건 · 운영자 제외`} />
          <KpiCard label="매출" value={won(kpi?.payment?.revenue ?? 0)} sub={`${rangeLabel} 결제 완료분`} />
        </div>
        </>)}

        {tab === 'funnel' && (<>
        <SectionIndex titles={['손님이 지나가는 순서', '광고별로 어디서 새나', '몇 번째 질문에서 지치나', '아이가 게임을 직접 만지나', '어떤 이야기를 고르나']} />
        {/* 🔴 되살린 둘(검수 지적 2026-10-07) — 탭을 가르며 조용히 증발했었다. */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <KpiCard label="책 화면 열림" sub={`1분 무료 장 포함 · 1분 책 완성 ${funnelTotal('quick_book_ready')}`} value={String(kpi?.funnel?.preview_reached ?? 0)} />
          <KpiCard label="만들다 멈춘 책" sub="아직 끝내지 않은 것" value={String(kpi?.stories?.in_progress ?? 0)} />
          {/* [2026-10-09 정합 감사] 「고른 이야기 가짓수」(늘 6 근처 — 판단이 안 나온다)·「들어온 길」(꼬리표 개수 — 같은 이유)을
              랜딩 안쪽 두 칸으로 바꿨다. 광고 방문 99%가 시작을 안 누르는데 «머물렀나·데모를 봤나»가 그 답의 첫 갈림이다. */}
          <KpiCard label="10초 넘게 머묾" sub="방문 중 바로 나가지 않은 사람" value={String(funnelTotal('landing_engaged'))} />
          <KpiCard label="샘플 동화책 열어 봄" sub={`그중 3장 넘김 ${funnelTotal('demo_read')}명`} value={String(funnelTotal('demo_opened'))} />
        </div>
        <Section
          title="손님이 지나가는 순서" range={rangeLabel}
          note="한 사람을 한 번만 셉니다. 칸 사이 숫자는 그 사이에서 그만둔 비율이에요. 두 입구를 따로 줄 세웁니다 — 섞으면 가짜 구멍이 생겨요. 결제 시작·완료는 두 길 합계이고, 입구 선택 칸은 10/9부터 셉니다."
        >
          {/* [2026-10-11 편집장 «4단계 어디서 그만두나 · 1분/15분이 랜딩 버튼과 ★4에서 섞여 있다»] 두 길이 갈리기 전의 별 퀘스트 네 걸음. */}
          <p className="mb-1 text-xs font-bold text-foreground">별 퀘스트 네 걸음 — 두 길이 갈리기 전</p>
          <FunnelBars rows={funnel} worst={dropQuest} chain={FUNNEL_CHAIN_QUEST} showSides={false} />
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground break-keep">
            들어온 버튼: «1분» {funnelTotal('landing_cta_quick')} · «15분» {funnelTotal('landing_cta_together')} · 그 외(상단 «만들기» 등) {Math.max(0, funnelTotal('creation_form_started') - funnelTotal('landing_cta_quick') - funnelTotal('landing_cta_together'))}
            {' '}→ ★4에서 고름: 1분 {funnelTotal('quick_mode_chosen')} · 15분 {funnelTotal('together_mode_chosen')} · 버튼과 다르게 고른 사람은 «손님 여정» 2×2에서.
            ★2·★3·들어온 버튼은 10/11부터 셉니다.
          </p>
          <p className="mb-1 mt-4 text-xs font-bold text-foreground">1분 길 — 부모가 골라 바로 받기</p>
          <FunnelBars rows={funnelQuick} worst={dropQuick} chain={FUNNEL_CHAIN_QUICK} showSides={false} />
          <p className="mb-1 mt-4 text-xs font-bold text-foreground">15분 길 — 아이와 챗으로 만들기</p>
          <FunnelBars rows={funnel} worst={drop} />
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground break-keep">
            여기 숫자는 <b className="text-foreground">사람 수</b>입니다(한 사람을 한 번만 셉니다).
            채팅 질문은 답할 때마다 세어서 <b className="text-foreground">세는 방식이 다릅니다</b> — 그래서 아래
            <b className="text-foreground">「몇 번째 질문에서 지치나」</b>가 따로 답합니다. 섞으면
            "시작을 안 눌렀는데 채팅을 했다"처럼 앞뒤가 안 맞습니다. <b className="text-foreground">옆길</b>로 적힌 줄은
            모두가 거치는 칸이 아니라서 그만둔 비율 계산에서 뺍니다.
          </p>
        </Section>

        {/**
          * [2026-10-09 데이터 정합 감사] **광고별 병목** — GA4 «경로별 퍼널». 편집장 「메타 광고로 계속 분석할 건데
          * 어디가 병목인지 다 나와 있나」. 종전 유입경로 표는 방문·책 열림·결제 셋뿐이었고, 새 소재 꼬리표는 `other`로
          * 뭉쳐 어느 광고인지도 안 보였다. 칸은 전부 «세션 1회» 단계라 서로 나눌 수 있다. 판정은 `sourceFunnel.ts`(테스트 동반).
          * 🔴 표가 아니라 줄 목록이다 — 폰에서 가로 스크롤 뒤에 숨기면 안 본 것과 같다(RankBars 주석과 같은 이유).
          */}
        <Section
          title="광고별로 어디서 새나"
          note="링크 꼬리표(?src=…)마다 방문 → 머묾 → 시작 → 결제창(1분 결제창 + 15분 챗 결제벽) → 결제. 아랫줄은 두 입구를 따로 봅니다. 굵은 줄이 그 광고의 가장 큰 구멍이에요."
          range={rangeLabel}
          right={sources.length ? `꼬리표 ${sources.length}개` : undefined}
        >
          {sources.length === 0 ? <Empty what="광고 링크 유입" /> : (
            <div className="space-y-4">
              {sourceGroups.map((g) => (
                <div key={g.channel}>
                  <SourceLine row={g.total} title={g.label} strong measured={sourceMeasured} />
                  {(g.rows.length > 1 || g.rows[0]?.source !== g.total.source) && (
                    <ul className="mt-1 space-y-1 border-l-2 border-border pl-3">
                      {g.rows.map((r) => (
                        <li key={r.source}>
                          <SourceLine row={r} title={r.source} isNew={!!r.first_seen} measured={sourceMeasured} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
          <Reading>
            <b className="text-foreground">읽는 법</b> — 방문 → 머묾에서 크게 새면 첫 화면(광고와 첫 화면이 안 맞거나 실수 클릭),
            머묾 → 시작에서 새면 «시작까지의 단계»(폼), 결제벽 → 결제에서 새면 가격·결제 화면입니다.
            방문 {MIN_VISITS_FOR_VERDICT}명이 안 되는 줄은 구멍을 짚지 않아요(표본이 얇다).{' '}
            <b className="text-foreground">새</b> 표시는 목록에 없던 꼬리표가 처음 들어온 것 — 어느 링크인지 확인하세요.
            매출은 결제 원장에서, 운영자 계정은 뺐습니다(원장엔 나라 구분이 없어 매출은 시장 선택과 상관없이 전체예요).
            머묾·데모는 10/9 배포 뒤부터 셉니다 — 그 전이 섞인 구간에선 적게 나와요. 광고비는 이 DB에 없어서 1명당 광고비는 「마케팅」 탭이 답합니다.
          </Reading>
        </Section>

        {/**
          * 게임 진입 — 편집장 피드백(2026-08-13) "게임에 진입할 때 뭘 해야 할지 몰라
          * 당황스럽다"에 대응한 것들(온보딩 큐 수정·진입 시연)이 통했는지 보는 자리.
          * ⚠️ 결제 퍼널과 **다른 척도**라 위 막대에 못 섞는다 — 게임은 책 한 권에 1회뿐이라
          *    분모가 전혀 다르다(질문별 이탈을 따로 뺀 것과 같은 이유).
          */}
        <Section
          title="아이가 게임을 직접 만지나" range={rangeLabel}
          note="게임이 뜬 아이 중 실제로 화면을 만진 비율이에요. 「완주」로는 못 잽니다 — 가만히 둬도 45초 뒤 완주로 들어오거든요."
          right={game && game.started > 0 ? `${Math.round((game.first_input / game.started) * 100)}%` : undefined}
        >
          {!game || game.started === 0 ? (
            <Empty what="게임 진입" />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <KpiCard label="게임이 뜬 횟수" value={String(game.started)} sub="「손을 댄 비율」의 기준" />
                <KpiCard
                  label="손을 댄 비율"
                  value={`${Math.round((game.first_input / game.started) * 100)}%`}
                  sub={`${game.first_input}명이 손을 댔어요`}
                  verdict={inputStartVerdict(game)}
                />
                <KpiCard
                  label="늦게 시작한 비율"
                  value={game.first_input > 0 ? `${Math.round((game.input_late / game.first_input) * 100)}%` : '—'}
                  sub="손을 댄 아이 중, 첫 터치까지 5초 넘음"
                />
                <KpiCard label="게임을 건너뜀" value={String(game.skipped)} sub="아이가 직접 나가기를 누름 (책은 계속)" />
                <KpiCard label="완주" value={String(game.cleared)} sub="끝까지 놀았어요" />
                <KpiCard label="고장 나서 건너뜀" value={String(game.error_skipped)} sub="우리 잘못" />
              </div>
              <Reading>
                <b className="text-foreground">두 숫자를 같이 봐야 무엇을 고칠지 갈립니다.</b>{' '}
                <b className="text-foreground">손을 댄 비율이 낮으면</b> 「이렇게 하는 거야」를 보여 주는
                안내가 안 통한 것이라 그 장면을 다시 만들어야 하고,{' '}
                <b className="text-foreground">손은 댔는데 늦게 시작한 아이가 많으면</b> 안내는 통했지만
                긴 것이라 길이만 줄이면 됩니다. 둘 다 좋으면 그대로 두세요.
                <br />
                게임은 책 한 권에 <b className="text-foreground">한 번</b>뿐이라 숫자가 천천히 쌓입니다 —
                20건이 안 되면 판정을 보류합니다.
              </Reading>
            </>
          )}
        </Section>

        <Section
          title="몇 번째 질문에서 지치나" range={rangeLabel}
          note="여기 숫자는 «답한 횟수»예요(사람 수가 아닙니다 — 다시 시도도 한 번 더 셉니다). 첫 답을 100으로 놓고 봅니다. 위 「손님이 지나가는 순서」와 같은 구간이에요."
          right={questions.length ? `Q${questions[questions.length - 1]?.q}까지` : undefined}
        >
          {questions.length === 0 ? <Empty what="채팅 답변" /> : (
            <ol className="space-y-0">
              {questions.map((row, i) => {
                const prev = questions[i - 1];
                const lost = prev && prev.answers > 0
                  ? ((prev.answers - row.answers) / prev.answers) * 100 : null;
                return (
                  <Fragment key={row.q}>
                  {/* [2026-10-09 정합 감사] 결제 벽 — 여기부터는 결제한 사람만 답한다. 이 줄이 없으면
                      Q4 → Q5의 큰 낙차가 «지쳐서»로 읽힌다(실제로는 결제 단계다). */}
                  {row.q === FIRST_PAID_Q && (
                    <li className="flex items-center gap-2 py-1 text-[11px] font-bold text-foreground" aria-label="결제 벽">
                      <span className="h-px flex-1 bg-foreground/40" />
                      여기부터 결제한 사람만 (Q{FIRST_PAID_Q}~)
                      <span className="h-px flex-1 bg-foreground/40" />
                    </li>
                  )}
                  <li className="flex items-center gap-2 py-1">
                    <span className="w-8 shrink-0 text-[11px] text-muted-foreground">Q{row.q}</span>
                    <span className="h-4 flex-1 overflow-hidden rounded-sm bg-muted">
                      <span
                        className="block h-4 rounded-sm bg-primary"
                        style={{ width: `${Math.max(2, row.remaining_pct ?? 0)}%` }}
                      />
                    </span>
                    <span className="w-10 shrink-0 text-right font-mono text-xs tabular-nums text-foreground">
                      {row.answers}
                    </span>
                    <span className="w-14 shrink-0 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                      {lost != null && lost > 0 ? `-${Math.round(lost)}%` : '—'}
                    </span>
                  </li>
                  </Fragment>
                );
              })}
            </ol>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground break-keep">
            Q1은 없습니다 — 서버가 일부러 Q2부터 셉니다(첫 질문은 화면 진입만으로도 올라
            숫자가 섞입니다). 그래서 <b className="text-foreground">첫 답을 기준(100)</b>으로 봅니다.
          </p>
        </Section>

        <Section title="어떤 이야기를 고르나" note="아이들이 고른 이야기입니다." range={from && to ? `${from}~오늘` : rangeLabel}>
          {themes.length === 0 ? <Empty what="테마 선택" /> : (
            <ResponsiveContainer width="100%" height={Math.max(180, themes.length * 36)}>
              <BarChart data={themes.map((r) => ({ ...r, label: themeLabel(r.theme) }))} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis type="category" dataKey="label" width={64} stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 12 }} />
                {/* 시리즈가 둘 이상이면 범례는 필수 — 정체가 색만으로 전달되면 안 된다. */}
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="started" name="시작" fill={`hsl(var(--${METRIC_COLOR.step}))`} radius={[0, 6, 6, 0]}>
                  {themes.map((_, i) => <Cell key={i} fill={`hsl(var(--${METRIC_COLOR.step}))`} />)}
                </Bar>
                <Bar dataKey="completed" name="완성" fill={`hsl(var(--${METRIC_COLOR.book}))`} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
          <Reading>
            <b className="text-foreground">시작</b>은 그 테마로 만들기 시작한 책,
            <b className="text-foreground"> 완성</b>은 끝까지 간 책입니다. 둘의 차이가 크면
            그 테마의 이야기가 중간에 지치게 만든다는 뜻이라, 그 테마의 챗 흐름을 먼저 봅니다.
            어느 테마가 인기인지는 <b className="text-foreground">시작</b>이 답합니다.
          </Reading>
        </Section>
        </>)}

        {tab === 'money' && (<>

        {/* 돈의 네 줄 — 탭을 열면 이것부터 보인다. 아래 절들은 이 넷을 설명한다. */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <KpiCard label="한 번 살 때 금액" value={won(kpi?.payment?.aov ?? 0)} sub="한 번 결제에 평균 얼마" />
          <KpiCard
            label="오늘 그림값" value={won(kpi?.cost_today_krw ?? 0)} verdict={costVerdict(kpi?.cost_today_krw ?? 0)}
            sub={`오늘 그린 ${kpi?.images_today ?? 0}장 · 장당 58원`}
          />
          <KpiCard
            label="덜 좋게 만든 책" value={pct(quality?.fallback_rate ?? null)} verdict={fallbackVerdict(quality?.fallback_rate ?? null)}
            sub={`${(quality?.authored ?? 0) + (quality?.fallback ?? 0)}권 중 ${quality?.fallback ?? 0}권`}
          />
          <KpiCard label="만든 책" value={String(kpi?.stories?.created ?? 0)} sub={`그중 끝까지 간 책 ${kpi?.stories?.completed ?? 0}권`} />
        </div>

        {/**
         * 🔴 2단 배치 — 편집장 2026-10-07 「중요한 것만 두고, 중복되는 건 빼고,
         *    클릭해서 열리는 게 아니라 깔끔하게 열리게」.
         *
         * 절을 아홉에서 **여섯**으로 줄였다. 합친 둘은 **같은 질문**을 묻던 것들이다:
         *   · 시장별 + 책 언어별 → 「해외」 (둘 다 "해외를 열 가치가 있나")
         *   · 바이럴 + 단위경제 → 「돈이 남고 퍼지나」 (둘 다 "한 명이 얼마를 남기나")
         *   · 화풍별 + 실험     → 「실험」 (둘 다 "무작위 배정 결과를 읽는다")
         * 시간대별은 「유입경로별」 안으로 들어갔다 — 둘 다 "광고를 어디에·몇 시에".
         */}
        {/* 🔴 grid가 아니라 columns다 — grid 2단은 행마다 **가장 큰 카드**에 높이를 맞춰
            짧은 쪽 아래에 빈칸이 생긴다(브라우저 실측 2026-10-07). columns는 벽돌처럼 채운다. */}
        <div className="[&>section]:mb-5 [&>section]:break-inside-avoid sm:[&>section]:mb-6 lg:columns-2 lg:gap-6">

        {/* [2026-10-09 정합 감사] 유입경로 막대(방문·책 열림·결제)는 「손님 흐름」 탭 「광고별로 어디서 새나」로 옮겨
            단계 전부를 갖게 됐다 — 같은 질문을 두 곳에서 다른 칸으로 답하지 않는다. 여기엔 시간대만 남는다. */}
        <Section title="몇 시에 들어오나" note="광고를 언제 틀지. 광고별 방문·결제는 「손님 흐름」 탭의 「광고별로 어디서 새나」에 있어요." range={rangeLabel}>
          <div>
            <p className="mb-2 text-xs font-bold text-foreground break-keep">시간대별 — {market && MARKET_UTC_OFFSET[market] !== undefined ? `${market} 현지시` : '한국 시각'} 기준</p>
          {hourly.length === 0 ? <Empty what="시간대별 방문" /> : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart
                data={hourly
                  .map((h) => ({
                    ...h,
                    // 저장은 UTC 하나로 통일하고 환산은 읽는 쪽에서 한다 —
                    // 그래야 시장을 바꿔도 같은 데이터가 그 시장의 시계로 읽힌다.
                    label: `${hourInZone(h.hour_utc, MARKET_UTC_OFFSET[market ?? 'ko'] ?? 9)}시`,
                    order: hourInZone(h.hour_utc, MARKET_UTC_OFFSET[market ?? 'ko'] ?? 9),
                  }))
                  .sort((a, b) => a.order - b.order)}
                margin={{ left: -20, right: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={10} interval={2} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="visits" name="방문" fill={`hsl(var(--${METRIC_COLOR.visit}))`} radius={[4, 4, 0, 0]} />
                <Bar dataKey="payments" name="결제" fill={`hsl(var(--${METRIC_COLOR.payment}))`} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
          <Reading>
            <b className="text-foreground">방문이 몰리는 시간</b>에 광고를 트고, 결제 막대가 같이
            서는 시간을 우선합니다(방문만 많고 결제가 없는 시간대는 구경만 하는 시간입니다).
            저장은 UTC 하나로 하고 화면이 현지시로 바꿔 보여줍니다 — 위 시장 선택을 바꾸면
            그 나라 시계로 다시 그려집니다.
          </Reading>
          </div>
        </Section>

        {/**
         * 🔴 세 선을 한 차트에 겹치지 않는다 — **팔레트 검증기가 막았다.**
         *
         * 우리 `--accent`(하늘)와 `--secondary`(민트)는 정상 시력에서도 ΔE 8.5로, 하한(15)에
         * 한참 못 미친다. 즉 "미리보기" 선과 "결제" 선이 **누구에게나** 같아 보인다. 색맹 이슈
         * 이전의 문제이고 범례를 달아도 해결되지 않는다(dataviz: normal-vision floor 미달은
         * 보조 인코딩으로 면제되지 않는다 — 시리즈를 쪼개거나 facet하라). 그래서 single-series
         * 세 개로 나눈다 — 각 차트는 시리즈가 하나라 범례가 필요 없고(제목이 이름을 진다)
         * 폰에서도 각각이 단순해 읽기 쉽다.
         */}
        <Section title="날마다 늘고 있나" note="셋을 따로 그립니다 — 한 그림에 겹치면 선 색이 서로 구별되지 않아요." range={`최근 ${Math.max(days, 14)}일 — 추이라 최소 14일`}>
          {trend.length === 0 ? <Empty what="일별 방문·결제" /> : (
            <div className="space-y-3">
              {([
                /* 색은 차트가 아니라 **지표**에 붙는다 — 뜻은 `METRIC_COLOR` 한 곳에만 있다. */
                { key: 'visits' as const, label: '방문', color: METRIC_COLOR.visit },
                { key: 'previews' as const, label: '책 화면 열림', color: METRIC_COLOR.step },
                { key: 'payments' as const, label: '결제', color: METRIC_COLOR.payment },
              ]).map((series) => (
                <div key={series.key}>
                  <p className="mb-0.5 flex items-baseline justify-between text-[11px]">
                    <span className="text-muted-foreground">{series.label}</span>
                    <span className="font-mono tabular-nums text-foreground">
                      합계 {trend.reduce((a, b) => a + (b[series.key] ?? 0), 0)}
                    </span>
                  </p>
                  <ResponsiveContainer width="100%" height={76}>
                    <LineChart
                      data={trend.map((r) => ({ ...r, label: r.day.slice(5) }))}
                      margin={{ left: -30, right: 6, top: 4, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={9} interval="preserveStartEnd" />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={9} width={34} allowDecimals={false} />
                      <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 12 }} />
                      <Line type="monotone" dataKey={series.key} name={series.label} stroke={`hsl(var(--${series.color}))`} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ))}
            </div>
          )}
          <Reading>
            셋이 같이 오르면 유입이 는 것이고, <b className="text-foreground">방문만 오르고
            결제가 그대로면</b> 트래픽은 샀는데 제품이 못 받은 것입니다. 결제만 튀는 날은
            대개 공유·입소문이라 <b className="text-foreground">「돈이 남나, 입소문이 도나」</b>를 같이 봅니다.
          </Reading>
        </Section>

        {/**
         * 사용자 — **정식 가입만** 센다.
         *
         * 이 제품은 익명 인증을 쓴다. 계정 수를 그대로 세면 대부분이 익명 세션이라
         * "신규 유저"가 사실상 홈 방문 수와 같은 말이 되고, 정작 궁금한 **"가입 벽까지 온
         * 사람"**이 그 숫자에 묻힌다. 그래서 익명은 이 표에 없다 — 방문은 퍼널이 답한다.
         */}
        <Section
          title="가입한 사람" range={rangeLabel}
          note="가입까지 한 사람만 셉니다. 그냥 둘러본 사람은 「손님 흐름」이 답합니다."
          right={users ? `누적 ${users.total_real}` : undefined}
        >
          {users && users.available === false && (
            /* "0명"과 "못 읽음"을 같은 화면으로 만들지 않는다 — 계측이 조용히 죽는 것이 최악이다.
               DB가 예외를 삼켜 계기판 전체는 살렸고(마이그레이션 20260805130000), 여기서
               그 사실을 드러낸다. */
            <p className="rounded-xl border border-border bg-muted p-2.5 text-[11px] leading-relaxed text-muted-foreground break-keep">
              <b className="text-foreground">가입자 수를 읽지 못했습니다.</b> 아래 숫자는 0이 아니라
              <b className="text-foreground"> 측정 실패</b>입니다 — 계정 정보 접근 권한 문제일 수 있습니다.
              <br />
              다른 숫자(손님 흐름·결제·그림체)는 이 문제와 무관하게 정상입니다.
            </p>
          )}
          {!users || users.available === false ? <Empty what="가입" /> : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <KpiCard
                  label="신규 가입"
                  value={String(users.signups)}
                  sub={`직전 동기간 ${users.signups_prev}`}
                />
                <KpiCard label="지금까지 전부" value={String(users.total_real)} sub="가입한 사람 모두" />
                <KpiCard
                  label="이 구간 로그인"
                  value={String(users.active)}
                  sub="가입일과 무관 — 재방문"
                />
              </div>

              {/* 누적 기준인 이유: 가입이 하루 몇 건인 시기에 구간으로 쪼개면 전부 0이 되어
                  "카카오가 되긴 하나"조차 못 읽는다. */}
              <p className="mt-3 mb-1 text-[11px] font-bold text-foreground">로그인 방식 (누적)</p>
              {Object.keys(users.providers).length === 0 ? (
                <p className="text-[11px] text-muted-foreground">아직 정식 가입이 없습니다.</p>
              ) : (
                <div className="-mx-4 overflow-x-auto px-4">
                  <table className="w-full min-w-[280px] text-xs">
                    <tbody>
                      {Object.entries(users.providers)
                        .sort((a, b) => b[1] - a[1])
                        .map(([p, n]) => (
                          <tr key={p} className="border-t border-border">
                            <td className="py-1.5 font-bold text-foreground">{providerLabel(p)}</td>
                            <td className="py-1.5 text-right text-foreground">{n}</td>
                            <td className="py-1.5 text-right text-muted-foreground">
                              {pct(users.total_real > 0 ? Math.round((n * 1000) / users.total_real) / 10 : null)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Reading>
                <b className="text-foreground">신규 가입</b>이 직전 동기간보다 늘면 유입이 아니라
                <b className="text-foreground"> 가입까지의 설득</b>이 좋아진 것입니다 — 방문이 그대로인데
                가입만 늘었다면 특히 그렇습니다. <b className="text-foreground">로그인 방식</b>은 카카오를
                넣은 효과가 실제로 있는지를 봅니다. 이메일만 쌓이면 카카오 버튼이 안 보이거나 안 눌리는 것입니다.
              </Reading>
            </>
          )}
        </Section>

        {/* 🔴 입소문 — 이 목표에서 가장 중요한 숫자. 광고로는 목표의 2.4%밖에 못 산다.
            「한 사람이 쓴 돈」과 한 카드에 둔다: 둘 다 "한 명이 얼마를 남기고, 몇 명을 데려오나"다.
            🔴 `right`에는 **진짜 건수**를 쓴다. ×100 환산값(「결제 100건 중 N건」의 N)을 그냥 적으면
            소개로 온 결제가 N건이라는 뜻으로 읽혀 카드 본문과 숫자가 어긋난다(검수 2026-10-07). */}
        <Section
          title="돈이 남나, 입소문이 도나" range={`${rangeLabel} · 한 명당 값은 최근 90일`}
          note="결제 → 공유 → 열림 → 방문 → 결제. 광고가 못 채우는 97.6%가 여기서 나와야 합니다."
          right={viral ? `소개 ${viral.attributed_payments}건` : undefined}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <KpiCard
              label="결제 100건 중 소개로 온 건수"
              value={viral?.k_attributed != null ? `${Math.round(viral.k_attributed * 100)}건` : '—'}
              verdict={kFactorVerdict(viral?.k_attributed ?? null)}
              sub={`산 ${viral?.paid_orders ?? 0}건 중 ${viral?.attributed_payments ?? 0}건이 소개로`}
            />
            <KpiCard label="사고 나서 공유한 비율" value={pct(viral?.share_rate ?? null)} sub={`산 ${viral?.payments ?? 0}건 중 ${viral?.shares ?? 0}건 공유`} />
            <KpiCard label="공유 링크 1개가 열린 횟수" value={viral?.views_per_share != null ? `${viral.views_per_share}회` : '—'} sub={`다 합쳐 ${viral?.views ?? 0}번 열림`} />
            <KpiCard label="열어 보고 들어온 비율" value={pct(viral?.view_to_visit ?? null)} sub={`그렇게 들어온 방문 ${viral?.referred_visits ?? 0}건`} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground break-keep">
            네 칸을 왼쪽부터 읽으면 어디가 막혔는지 보입니다 — <b className="text-foreground">사고 나서 공유한 비율</b>이
            낮으면 공유 버튼이 문제고, <b className="text-foreground">공유 링크 1개가 열린 횟수</b>가 1회 미만이면
            만들어 놓고 안 보내는 것이며, <b className="text-foreground">열어 보고 들어온 비율</b>이 낮으면
            공유 화면의 「만들러 가기」가 약한 겁니다.
            <br />
            <b className="text-foreground">소개 수는 실제 결제 기록으로 셉니다</b> — "이 결제가 어느 공유
            링크에서 왔나"를 직접 기록합니다(방문자 식별자를 만들지 않고, 링크 ID만 씁니다).
            <br />
            ⚠️ 링크를 보고 <b className="text-foreground">며칠 뒤</b> 결제하면 연결이 끊겨 셈에서
            빠집니다. 그래서 <b className="text-foreground">실제로 소개로 오는 비율은 이 값보다 조금 높습니다</b>
            — 하한선으로 읽으세요.
          </p>
          <div className="mt-5 border-t border-border pt-4">
            <p className="mb-2 text-xs font-bold text-foreground break-keep">
              한 사람이 쓴 돈 — 최근 90일, 실제 결제 기록 기준{unit ? ` · 1인 ${won(unit.ltv_krw)}` : ''}
            </p>
          <div className="grid grid-cols-2 gap-2.5">
            <KpiCard label="구매자 수" value={String(unit?.buyers ?? 0)} sub="한 번이라도 산 사람" />
            <KpiCard label="다시 산 비율" value={pct(unit?.repeat_rate ?? null)} sub={`2권 이상 산 사람 ${unit?.repeat_buyers ?? 0}명`} />
            <KpiCard label="한 사람이 쓴 돈" value={won(unit?.ltv_krw ?? 0)} sub="지금까지 다 합쳐서" />
            <KpiCard
              label="가입하고 사기까지"
              value={unit?.signup_to_pay_hours ? `${unit.signup_to_pay_hours}시간` : '—'}
              sub="가입부터 첫 결제까지"
            />
          </div>
          <Reading>
            방문 수를 세는 것만으로는 원천적으로 못 보는 것들입니다 — 이건 <b className="text-foreground">결제
            원장</b>에서 직접 셉니다(개인 행은 나가지 않고 집계만 합니다).
            <br />
            <b className="text-foreground">한 사람이 쓴 돈</b> = 그 사람이 지금까지 쓴 총액. 한 권씩 파는 구조라
            대부분 1권 값이고, 이 값이 <b className="text-foreground">한 번 살 때 금액</b>보다 뚜렷이 크면 다시 사기 시작한 것입니다.
            <b className="text-foreground"> 다시 산 비율</b>이 광고비 상한을 정합니다 — 높을수록 한 명을
            데려오는 데 더 써도 됩니다.
            <b className="text-foreground"> 가입하고 사기까지</b>가 길어지면 결제 결심에 시간이 걸린다는
            뜻이라, 결제 직전 화면에서 설득이 덜 됐는지 봅니다.
          </Reading>
          </div>
        </Section>

        <Section
          title="해외 — 열 가치가 있나" range={rangeLabel}
          note="위는 방문자의 브라우저 언어, 아래는 부모가 고른 책 언어. 다른 축입니다."
          right={coverage ? `계측 ${pct(coverage.market_coverage)}` : undefined}
        >
          <p className="mb-2 text-xs font-bold text-foreground break-keep">
            시장별 (방문자) — 책 화면이 열린 100명 중 결제까지 간 비율
          </p>
          {/**
           * 🔴 커버리지를 표보다 **먼저** 보여준다.
           *
           * 차원은 2026-08-04에 붙었고, 그 이전 데이터는 축이 비어 있다. 이걸 안 알리면
           * 표본 몇 건짜리 시장 표를 보고 **나라를 고르게 된다**. 못 잰 양을 드러내는 것이
           * 숨기는 것보다 낫다 — 안 보이면 "왜 합계가 안 맞지"라는 더 나쁜 혼란이 온다.
           *
           * ⚠️ 'unknown'은 시장이 아니라 **측정 상태**라 표에서 뺐다(서버 이벤트는 방문자
           * 언어를 모른다). 그래서 표가 비어도 계측이 고장난 게 아니다.
           */}
          {coverage && (coverage.market_coverage ?? 0) < 50 && (
            <p className="mb-3 rounded-xl border border-border bg-muted p-2.5 text-[11px] leading-relaxed text-muted-foreground break-keep">
              <b className="text-foreground">이 표는 아직 판단 근거가 아닙니다.</b> 시장이 기록된
              이벤트가 <b className="text-foreground">{pct(coverage.market_coverage)}</b>뿐입니다
              (측정 이후 {coverage.measured}건 중 {coverage.market_tagged}건).
              <br />
              차원 계측은 2026-08-04에 붙었습니다 — 그 이전 {coverage.legacy}건은 축이 비어 있는 게
              정상이고, 서버가 올리는 이벤트는 방문자 언어를 알 수 없습니다. 실제 방문자가
              들어오면 채워집니다.
            </p>
          )}
          {markets.length === 0 ? <Empty what="방문" /> : (
            <>
              <RankBars
                color={METRIC_COLOR.visit}
                labelHead="시장"
                barHead="방문"
                columns={['책 열림', '결제', '산 비율']}
                rows={markets.map((m) => ({
                  key: m.market, label: m.market, value: m.visits,
                  cells: [
                    { text: String(m.previews) },
                    { text: String(m.payments) },
                    { text: pct(m.conversion), className: 'font-bold text-foreground' },
                  ],
                }))}
              />
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground break-keep">
                해외에 열기 전까지는 거의 <b className="text-foreground">ko 한 줄</b>입니다. 그게 정상이고,
                여는 날부터 자동으로 채워집니다.
              </p>
            </>
          )}
          <div className="mt-5 border-t border-border pt-4">
            <p className="mb-2 text-xs font-bold text-foreground break-keep">
              책 언어별 (선택) — 번역할 가치가 있나{bookLangs[0] ? ` · ${bookLangs[0].book_lang} ${pct(bookLangs[0].share)}` : ''}
            </p>
          {bookLangs.length === 0 ? <Empty what="완성된 책" /> : (
            <>
              <RankBars
                color={METRIC_COLOR.book}
                labelHead="책 언어"
                barHead="권수"
                columns={['비중']}
                rows={bookLangs.map((b) => ({
                  key: b.book_lang, label: b.book_lang, value: b.books,
                  /* 판정 색 — 비중 10% 이상이면 번역 우선순위 위(`bookLangDemand`). */
                  cells: [{ text: pct(b.share), className: `font-bold ${VERDICT_CLASS[bookLangDemand(b.share)]}` }],
                }))}
              />
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground break-keep">
                한국 부모가 어떤 언어의 책을 원하는지입니다. 비중 10% 이상이면 그 언어 번역을
                우선순위 위로 올릴 근거가 됩니다.
                <br />
                ⚠️ <b className="text-foreground">지금은 테마마다 다릅니다</b>(2026-09-01 실측) — 영어를 고르면
                챗·카드는 <b className="text-foreground">6테마 전부</b> 영어인데(EN_CHAT ON), 완성된 책은
                <b className="text-foreground"> 가족·모험·우정 3테마만</b> 영어입니다. 나머지 셋은 그 언어 산문이
                아직 없어 <b className="text-foreground">그 책은 통째로 한국어로</b> 나옵니다(반쪽 섞임 방지).
                재저작이 끝나면 이 줄을 지우세요.
              </p>
            </>
          )}
          </div>
        </Section>

        <Section
          title="그림체 실험" range={rangeLabel}
          note="그림체는 아이가 고르는 게 아니라 우리가 무작위로 나눠 줍니다. 그래서 여기 차이만 「그림체 때문」이라고 말할 수 있어요."
          right={artStyles.length ? pct(artStyleCoverage(artStyles)) : undefined}
        >
          {artStyles.length === 0 ? <Empty what="책" /> : (
            <>
              {artStyleReadiness(artStyles) !== 'readable' && (
                <p className="mb-3 rounded-xl border border-border bg-muted p-2.5 text-[11px] leading-relaxed text-muted-foreground break-keep">
                  <b className="text-foreground">아직 판정 근거가 아닙니다.</b>{' '}
                  {artStyleReadiness(artStyles) === 'too_few_books'
                    ? `화풍마다 최소 ${ART_STYLE_MIN_BOOKS_PER_ARM}권은 쌓여야 비교가 성립합니다.`
                    : '권수는 찼지만 결제가 아직 얇습니다 — 결제 몇 건 차이로 순위가 뒤집힙니다.'}
                  <br />
                  숫자는 참고로만 보고, <b className="text-foreground">이 표를 근거로 화풍을 빼거나
                  고정하지 마세요.</b>
                </p>
              )}
              {/* 🔴 막대는 **결제율**이다 — 화풍은 무작위 배정이라 권수 막대는 거의 균등해서
                  정보가 없다(reviewer 2026-10-07). 권수는 오른쪽 열에 그대로 남는다. */}
              <RankBars
                color={METRIC_COLOR.payment}
                labelHead="화풍"
                barHead="결제율"
                columns={['권수', '비중', '결제']}
                rows={artStyles.map((a) => ({
                  key: String(a.style_index ?? 'none'),
                  label: artStyleLabel(a.style_index),
                  value: a.conversion ?? 0,
                  valueText: pct(a.conversion),
                  /* 판정 가능할 때만 색을 칠한다 — 얇은 표본에 색을 칠하면 그 색이 결론이 된다. */
                  valueClass: artStyleReadiness(artStyles) === 'readable'
                    ? `font-bold ${VERDICT_CLASS[conversionVerdict(a.conversion)]}`
                    : 'font-bold text-foreground',
                  cells: [
                    { text: String(a.books) },
                    { text: pct(a.share) },
                    { text: String(a.paid) },
                  ],
                }))}
              />
              <Reading>
                화풍은 아이가 고르는 게 아니라 <b className="text-foreground">무작위로 배정</b>됩니다.
                그래서 이 표의 차이는 "그 화풍을 좋아하는 사람이 원래 잘 사더라"가 아니라
                <b className="text-foreground"> 화풍이 결제를 바꿨다</b>로 읽을 수 있습니다 — 계기판에서
                유일하게 인과를 말할 수 있는 표입니다.
                <br />
                <b className="text-foreground">미기록</b> 줄은 2026-08-05 이전에 만들어진 책입니다.
                그 시절엔 배정을 저장하지 않았습니다. 리셋 이후에도 미기록이 늘어난다면 저장 배선이
                끊긴 것이니 그때는 숫자가 아니라 코드를 봐야 합니다.
              </Reading>
            </>
          )}
        {/* 실험 — 활성 실험이 없으면 섹션 자체를 띄우지 않는다. 빈 표는 "실패했나"로 읽힌다. */}
        {expRows.length > 0 && (() => {
          /**
           * 분모·분자는 **실험이 선언한 지표**를 따른다(`experiments.ts` metric). 페이월 실험은
           * «미리보기 도달 → 결제»(페이월 앞의 진짜 분모, DASHBOARD.md ④), 랜딩 실험은
           * «랜딩 방문 → 시작»이다 — [2026-09-17] 랜딩 가격 실험(1-A)이 첫 소비자.
           * 활성 실험이 없으면 이 블록 자체가 안 뜬다(expRows가 빈다).
           */
          const exp = activeExperiment(new Date().toISOString().slice(0, 10));
          const metric = experimentMetric(exp ?? {});
          const stats = expRows.map((r) => ({
            arm: r.variant,
            exposed: r[metric.exposed],
            converted: r[metric.converted],
          }));
          const v = experimentVerdict(stats);
          const COL = { visits: '방문', previews: '책 열림', starts: '시작', payments: '결제' } as const;
          return (
            <div className="mt-5 border-t border-border pt-4">
              <p className="mb-2 text-xs font-bold text-foreground break-keep">
                A/B 실험 — 판정은 화면이 아니라 테스트된 규칙이 합니다.
              </p>
              <div className={`mb-3 rounded-2xl border p-3 ${
                v.kind === 'winner' ? 'border-secondary bg-card' : 'border-border bg-muted'
              }`}>
                <p className="text-xs font-bold text-foreground break-keep">
                  {v.kind === 'winner'
                    ? `승자: ${v.arm} (+${v.liftPct}% · 확신도 ${v.confidence}%)`
                    : v.kind === 'no_difference' ? '차이 없음' : '아직 판단할 수 없습니다'}
                </p>
                {v.kind !== 'winner' && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground break-keep">{v.reason}</p>
                )}
              </div>
              <div className="-mx-4 overflow-x-auto px-4">
                <table className="w-full min-w-[420px] text-xs">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="py-1 text-left font-normal">군</th>
                      <th className="py-1 text-right font-normal">{COL[metric.exposed]}</th>
                      <th className="py-1 text-right font-normal">{COL[metric.converted]}</th>
                      <th className="py-1 text-right font-normal">산 비율</th>
                      {/* 결제는 언제나 같이 보인다 — 랜딩 실험이 시작률을 올리고 결제를 깎는 경우를 놓치지 않기 위해. */}
                      {metric.converted !== 'payments' && <th className="py-1 text-right font-normal">결제</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {expRows.map((r) => (
                      <tr key={r.variant} className="border-t border-border">
                        <td className="py-1.5 font-bold text-foreground">{r.variant}</td>
                        <td className="py-1.5 text-right text-foreground">{r[metric.exposed]}</td>
                        <td className="py-1.5 text-right text-foreground">{r[metric.converted]}</td>
                        <td className="py-1.5 text-right font-bold text-foreground">
                          {pct(r[metric.exposed] ? Math.round((r[metric.converted] / r[metric.exposed]) * 10000) / 100 : null)}
                        </td>
                        {metric.converted !== 'payments' && <td className="py-1.5 text-right text-foreground">{r.payments}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Reading>
                판정 규칙은 둘입니다 — <b className="text-foreground">군당 전환 30건 이상</b>이고
                차이가 <b className="text-foreground">우연으로 설명되지 않을 때</b>(95%)만 승자를
                말합니다. 그 전에는 눈에 보이는 차이가 대부분 우연이라, 믿고 제품을 바꾸면
                되돌릴 근거조차 안 남습니다. 무엇을 무엇으로 나누는지는 실험이 정합니다 — 지금은{' '}
                <b className="text-foreground">{COL[metric.exposed]} → {COL[metric.converted]}</b>입니다.
              </Reading>
            </div>
          );
        })()}
        </Section>

        </div>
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
