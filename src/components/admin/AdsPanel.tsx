/**
 * AdsPanel — 관리자 «광고». 광고 이름별 메타 숫자(광고비·노출·CPM·클릭·CTR·CPC) + 우리 숫자(방문·시작·결제·매출)를
 * 링크 꼬리표(`?src=`)로 잇는다. 연결 전이면 우리 숫자만(꼬리표별) 보인다.
 * [2026-10-11 편집장 «어떤 광고 돌리는지 광고 이름이랑 · CPM 등 다 보이게 · 숫자 계산도»]
 * - 비교는 가로 막대(길이로 한눈에) + 숫자는 막대 밖 글자 토큰으로.
 * - 결제 1건당 광고비·ROAS는 분모가 0이면 «—»(0원이 아니다).
 */
import type { SourceFunnelRow } from "@/lib/sourceFunnel";
import { channelOf } from "@/lib/sourceFunnel";
import type { MetaAdRow, MetaAdsResult } from "@/lib/metaAdsClient";
import { joinRows, adTotals } from "@/lib/adsJoin";
import { AdFunnelCostTable } from "@/components/admin/AdFunnelCostTable";
import { ratePct } from "@/lib/journeyModel";
import { MetricLabel } from "@/components/admin/InfoTip";
import type { MetricId } from "@/lib/metricDefs";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const num = (n: number) => n.toLocaleString("ko-KR");

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const w = max > 0 && value > 0 ? Math.max(1.5, (value / max) * 100) : 0;
  return (
    <span className="block h-2.5 w-full overflow-hidden rounded-full bg-muted">
      {w > 0 && <span className="block h-full rounded-full" style={{ width: `${w}%`, background: color }} />}
    </span>
  );
}

export function AdsPanel({ meta, sources }: { meta: MetaAdsResult | null; sources: SourceFunnelRow[] }) {
  const ours = sources.filter((s) => channelOf(s.source, s.first_seen) !== "direct").sort((a, b) => b.visits - a.visits);

  const oursList = (
      <div>
        <p className="mb-2 text-sm font-bold text-foreground">링크 꼬리표별 우리 숫자 <span className="font-normal text-muted-foreground">· 방문 많은 순 · 이 줄의 방문은 메타 검토 접속을 빼기 전 숫자예요</span></p>
        <ul className="space-y-2">
          {(() => {
            const maxV = Math.max(0, ...ours.map((s) => s.visits));
            return ours.map((s) => (
              <li key={s.source} className="grid grid-cols-[5.5rem_1fr] items-center gap-x-3 text-xs sm:grid-cols-[7rem_1fr_16rem]">
                <span className="truncate font-bold text-foreground" title={s.source}>{s.source}</span>
                <Bar value={s.visits} max={maxV} color="hsl(var(--chart-2))" />
                <span className="col-span-2 tabular-nums text-muted-foreground sm:col-span-1">
                  꼬리표 방문 <b className="text-foreground">{num(s.visits)}</b> · 1분·15분 고름 {num(s.start)} ({ratePct(s.start, s.visits) ?? "—"}%) · 결제 <b className="text-foreground">{num(s.paid)}</b>건 · {won(s.revenue)}
                </span>
              </li>
            ));
          })()}
          {ours.length === 0 && <li className="text-sm text-muted-foreground">이 구간에 꼬리표 달린 방문이 없어요.</li>}
        </ul>
      </div>
  );

  return (
    <div className="space-y-5">
      {/* [2026-10-13 편집장 «광고 성과 탭이 보기 어렵다»] 같은 광고가 세 번(비교 카드·단계 표·광고별 목록) 나왔다 —
          위 카드만 펼치고, 자세한 숫자는 접어 둔다(메타 연결 오류 안내는 접지 않는다). */}
      {meta?.status === "ok" ? (
        <details className="rounded-2xl border border-border bg-card px-4 py-3">
          <summary className="cursor-pointer text-sm font-bold text-foreground">자세한 숫자 보기 <span className="font-normal text-muted-foreground">· 노출·클릭·CPM · 단계별 표 · 광고별 · 꼬리표별</span></summary>
          <div className="mt-4 space-y-5">
        {(() => {
          const rows = joinRows(meta.rows, sources);
          const { spend, impressions: imp, clicks: clk, paid, revenue: rev } = adTotals(rows);
          const maxSpend = Math.max(0, ...rows.map((r) => r.spend));
          return (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {([
                  ["spend", won(spend)],
                  ["costPerPaid", paid > 0 ? won(spend / paid) : "—"],
                  ["roas", spend > 0 ? `${Math.round((rev / spend) * 100)}%` : "—"],
                  ["cpm", imp > 0 ? won((spend / imp) * 1000) : "—"],
                  ["impressions", `${num(imp)}번`],
                  ["clicks", `${num(clk)}번`],
                  ["ctr", imp > 0 ? `${ratePct(clk, imp)}%` : "—"],
                  ["cpc", clk > 0 ? won(spend / clk) : "—"],
                ] as [MetricId, string][]).map(([id, v]) => (
                  <div key={id} className="rounded-2xl border border-border bg-card px-4 py-3">
                    <MetricLabel id={id} className="text-xs text-muted-foreground" />
                    <span className="mt-1 block text-xl font-bold tabular-nums text-foreground">{v}</span>
                  </div>
                ))}
              </div>
              <AdFunnelCostTable meta={meta.rows} sources={sources} />
              <ul className="space-y-3">
                {rows.map((r) => (
                  <li key={r.key} className="rounded-2xl border border-border bg-card px-4 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="min-w-0 text-sm font-bold text-foreground break-keep">{r.names.slice(0, 2).join(" · ")}{r.names.length > 2 ? ` 외 ${r.names.length - 2}` : ""}</span>
                      <span className="text-[11px] text-muted-foreground">{r.src ? `꼬리표 ${r.src}` : "꼬리표 없음 — 우리 숫자와 못 이음"}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 gap-y-1.5 text-xs">
                      <span className="text-muted-foreground">광고비</span><Bar value={r.spend} max={maxSpend} color="hsl(var(--chart-1))" /><b className="tabular-nums text-foreground">{won(r.spend)}</b>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground tabular-nums break-keep">
                      노출 {num(r.impressions)}번 · 1,000번 보여주는 값 {r.impressions > 0 ? won((r.spend / r.impressions) * 1000) : "—"} · 클릭 {num(r.clicks)}번 · 클릭률 {r.impressions > 0 ? `${ratePct(r.clicks, r.impressions)}%` : "—"} · 클릭 1번 값 {r.clicks > 0 ? won(r.spend / r.clicks) : "—"}
                    </p>
                    {r.src && !r.joined && (
                      <p className="mt-1 text-xs text-muted-foreground break-keep">→ 이 구간 우리 방문 기록에 «{r.src}» 꼬리표가 없어요(링크 꼬리표를 확인해 주세요).</p>
                    )}
                    {r.src && r.joined && (
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground tabular-nums break-keep">
                        → 광고 방문 <b className="text-foreground">{num(r.visits)}</b> · 1분·15분 고름 <b className="text-foreground">{num(r.start)}</b> ({ratePct(r.start, r.visits) ?? "—"}%) · 결제 <b className="text-foreground">{num(r.paid)}</b>건 · 매출 {won(r.revenue)}
                        {" "}· 결제 1건당 광고비 <b className="text-foreground">{r.paid > 0 ? won(r.spend / r.paid) : "—"}</b> · 광고비 대비 매출 {r.spend > 0 ? `${Math.round((r.revenue / r.spend) * 100)}%` : "—"}
                      </p>
                    )}
                  </li>
                ))}
                {rows.length === 0 && <li className="text-sm text-muted-foreground">이 구간에 돈을 쓴 광고가 없어요.</li>}
              </ul>
            </>
          );
        })()}
            {oursList}
          </div>
        </details>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-4 text-sm leading-relaxed text-muted-foreground break-keep">
          {meta?.status === "meta_auth"
            ? <><b className="text-foreground">메타가 연결을 거부했어요.</b> 토큰이 만료됐거나 광고 계정 권한이 빠졌을 수 있어요. 토큰을 새로 만들어 비밀값을 바꿔 주세요.</>
            : meta?.status === "error"
              ? <><b className="text-foreground">메타 숫자를 불러오지 못했어요.</b> 잠시 뒤 새로고침해 주세요.</>
              : meta == null
                ? "메타 숫자를 불러오는 중…"
                : <><b className="text-foreground">메타 광고가 아직 연결되지 않았어요.</b> 비밀값 두 개(META_ACCESS_TOKEN · META_AD_ACCOUNT_ID)를 넣으면 광고 이름별 광고비·CPM·CTR·CPC·결제 1건당 광고비가 여기에 떠요. 그 전에는 아래 우리 숫자만 보여요.</>}
        </div>
      )}

      {meta?.status !== "ok" && oursList}
    </div>
  );
}

/** «지금 테스트» 맨 아래 접힌 «자세한 숫자» — 그 테스트의 광고·꼬리표만 넘겨 받는다. */
export function AdsDetail({ meta, sources }: { meta: MetaAdRow[]; sources: SourceFunnelRow[] }) {
  return <AdsPanel meta={{ status: "ok", rows: meta }} sources={sources} />;
}
