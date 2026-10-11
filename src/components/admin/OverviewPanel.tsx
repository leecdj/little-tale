/**
 * OverviewPanel — 관리자 «한눈에». 핵심 숫자 + 앞 구간 대비 + 날마다 추이(작은 그림 셋).
 * [2026-10-11 편집장 «토스·세일즈포스 수준 — 핵심 KPI가 잘 보이게, 숫자 계산도 하면서»]
 * - 숫자 옆엔 언제나 «앞 구간 대비» 화살표 + 글자(색만으로 말하지 않는다).
 * - 추이는 지표마다 따로 그린다 — 방문(수십)과 결제(한 자리)를 한 축에 두면 결제가 바닥에 붙는다(두 축 금지).
 */
import type { KpiSummary, DailyRow } from "@/lib/adminDashboard";
import type { FunnelStageRow } from "@/lib/funnelChain";
import { countsOf, deltaPct, ratePct } from "@/lib/journeyModel";
import { MetricLabel } from "@/components/admin/InfoTip";
import type { MetricId } from "@/lib/metricDefs";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const num = (n: number) => n.toLocaleString("ko-KR");

function Delta({ now, before, betterUp = true }: { now: number; before: number | null; betterUp?: boolean }) {
  if (before == null) return <span className="text-[11px] text-muted-foreground">앞 구간 없음</span>;
  const d = deltaPct(now, before);
  if (d == null) return <span className="text-[11px] text-muted-foreground">앞 구간 0</span>;
  if (d === 0) return <span className="text-[11px] text-muted-foreground">앞 구간과 같음</span>;
  const good = betterUp ? d > 0 : d < 0;
  return (
    <span className={`text-[11px] font-bold ${good ? "text-secondary-foreground" : "text-destructive"}`}>
      {d > 0 ? "▲" : "▼"} {Math.abs(d)}% <span className="font-normal text-muted-foreground">앞 구간 대비</span>
    </span>
  );
}

function Tile({ id, value, sub, delta }: { id: MetricId; value: string; sub?: string; delta?: React.ReactNode }) {
  return (
    <div className="flex min-h-[104px] flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
      <MetricLabel id={id} className="text-xs text-muted-foreground" />
      <span className="text-[26px] font-bold leading-none tabular-nums text-foreground">{value}</span>
      {sub && <span className="text-[11px] leading-snug text-muted-foreground break-keep">{sub}</span>}
      {delta && <span className="mt-auto">{delta}</span>}
    </div>
  );
}

/** 작은 추이 그림 — 면 채움 + 옅은 바닥선 + 마지막 점 강조. 점마다 <title>(마우스를 올리면 날짜·값). */
function Spark({ label, color, points }: { label: string; color: string; points: { day: string; v: number }[] }) {
  const Wd = 280, Ht = 64, pad = 6;
  const peak = Math.max(0, ...points.map((p) => p.v));
  const max = Math.max(1, peak);
  const x = (i: number) => pad + (i * (Wd - pad * 2)) / Math.max(1, points.length - 1);
  const y = (v: number) => Ht - pad - (v / max) * (Ht - pad * 2);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.v)}`).join(" ");
  const area = points.length ? `${line} L${x(points.length - 1)},${Ht - pad} L${x(0)},${Ht - pad} Z` : "";
  const last = points[points.length - 1];
  const total = points.reduce((a, p) => a + p.v, 0);
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-foreground">{label}</span>
        <span className="text-[11px] tabular-nums text-muted-foreground">합계 {num(total)} · 최고 {num(peak)}</span>
      </div>
      <svg viewBox={`0 0 ${Wd} ${Ht}`} className="mt-1 w-full" role="img" aria-label={`${label} 날마다: ${points.map((p) => `${p.day.slice(5)} ${p.v}`).join(", ")}`}>
        <line x1={pad} x2={Wd - pad} y1={Ht - pad} y2={Ht - pad} stroke="hsl(var(--border))" strokeWidth={1} />
        {area && <path d={area} fill={color} opacity={0.18} />}
        {line && <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />}
        {points.map((p, i) => (
          <circle key={p.day} cx={x(i)} cy={y(p.v)} r={i === points.length - 1 ? 4 : 6} fill={i === points.length - 1 ? color : "transparent"}>
            <title>{`${p.day} · ${p.v}`}</title>
          </circle>
        ))}
      </svg>
      {last && <p className="text-[11px] tabular-nums text-muted-foreground">{last.day.slice(5).replace("-", "/")} {num(last.v)}</p>}
    </div>
  );
}

export function OverviewPanel({
  kpi, prevKpi, funnel, prevFunnel, trend, ad,
}: {
  kpi: KpiSummary | null; prevKpi: KpiSummary | null;
  funnel: FunnelStageRow[]; prevFunnel: FunnelStageRow[] | null;
  trend: DailyRow[];
  /** «광고» 탭과 같은 계산(`adsJoin.adTotals`) — 연결 전이면 null. */
  ad: { spend: number; costPerPaid: number | null; roas: number | null } | null;
}) {
  const c = countsOf(funnel);
  const p = prevFunnel ? countsOf(prevFunnel) : null;
  const visits = c.landing_view ?? 0;
  const started = c.creation_form_started ?? 0;
  const paid = kpi?.payment?.confirmed ?? 0;
  const revenue = kpi?.payment?.revenue ?? 0;
  const pPaid = prevKpi?.payment?.confirmed ?? null;
  const pRevenue = prevKpi?.payment?.revenue ?? null;
  const conv = ratePct(paid, visits);
  const startRate = ratePct(started, visits);
  const last14 = trend.slice(-14);

  return (
    <div className="space-y-4">
      {/* 이 탭은 «손님·돈» 넷만 — 광고 숫자의 원본은 «광고» 탭이다(같은 숫자를 두 곳에서 따로 계산하지 않는다 · metricDefs `home`). 여기엔 한 줄 요약만. */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile id="visits" value={`${num(visits)}명`} delta={<Delta now={visits} before={p ? p.landing_view ?? 0 : null} />} />
        <Tile id="started" value={`${num(started)}명`} sub={`시작률 ${startRate ?? "—"}%`} delta={<Delta now={started} before={p ? p.creation_form_started ?? 0 : null} />} />
        <Tile id="paid" value={`${num(paid)}건`} sub={`방문 → 결제 ${conv ?? "—"}%`} delta={<Delta now={paid} before={pPaid} />} />
        <Tile id="revenue" value={won(revenue)} sub={paid > 0 ? `1건 평균 ${won(revenue / paid)}` : undefined} delta={<Delta now={revenue} before={pRevenue} />} />
      </div>
      <p className="rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground break-keep">
        광고: {ad == null
          ? "메타 숫자를 아직 못 받았어요 — «광고» 탭에서 확인"
          : <>광고비 <b className="text-foreground">{won(ad.spend)}</b> · 결제 1건당 광고비 <b className="text-foreground">{ad.costPerPaid != null ? won(ad.costPerPaid) : "—"}</b> · 광고비 대비 매출 <b className="text-foreground">{ad.roas != null ? `${ad.roas}%` : "—"}</b> <span className="text-xs">(광고로 온 손님 기준 · 자세히는 «광고» 탭)</span></>}
      </p>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <Spark label="방문" color="hsl(var(--chart-2))" points={last14.map((r) => ({ day: r.day, v: r.visits }))} />
        <Spark label="결제" color="hsl(var(--chart-1))" points={last14.map((r) => ({ day: r.day, v: r.payments }))} />
        <Spark label="완성된 책" color="hsl(var(--chart-3))" points={last14.map((r) => ({ day: r.day, v: r.books }))} />
      </div>
      <p className="text-[11px] text-muted-foreground break-keep">위 숫자는 고른 구간 합계예요. 추이는 최근 14일(하루는 한국 오전 9시에 바뀜).</p>
    </div>
  );
}
