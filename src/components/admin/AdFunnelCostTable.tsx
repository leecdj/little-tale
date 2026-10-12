/**
 * AdFunnelCostTable — 관리자 «광고» 맨 위 표. 줄 = 퍼널 단계, 칸 = 광고(맨 앞 «광고 전체»).
 * 칸마다 «몇 명 · 1명당 광고비 · 앞 단계에서 넘어온 %». 계산은 `adFunnelCost.ts`.
 * [2026-10-13 편집장 «cost per 결제창, cost per 동화책 — 퍼널별로 표로 쭉, 광고별 성과도 한눈에»]
 */
import type { MetaAdRow } from "@/lib/metaAdsClient";
import type { SourceFunnelRow } from "@/lib/sourceFunnel";
import { AD_FUNNEL_STAGES, buildAdColumns, costPer, stepRate } from "@/lib/adFunnelCost";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const num = (n: number) => n.toLocaleString("ko-KR");

/** 굵게 볼 줄 — 편집장이 콕 집은 «결제창»·«동화책»과 결제. */
const KEY_ROWS = new Set(["quick_ready", "paywall", "paid"]);

export function AdFunnelCostTable({ meta, sources }: { meta: MetaAdRow[]; sources: SourceFunnelRow[] }) {
  const cols = buildAdColumns(meta, sources);
  if (cols.length === 0) return null;
  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="px-4 pt-3">
        <p className="text-sm font-bold text-foreground">단계별 1명당 광고비</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground break-keep">
          칸마다 <b className="text-foreground">사람 수</b> · 1명 오는 데 든 광고비 · 앞 단계에서 넘어온 %. 노출만 1,000번당 값이에요. 방문부터는 광고 링크 꼬리표로 이은 우리 기록이에요.
        </p>
      </div>
      <div className="mt-3 overflow-x-auto pb-2">
        <table className="w-max min-w-full border-separate border-spacing-0 text-xs tabular-nums">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-card px-4 py-2 text-left font-bold text-muted-foreground">단계</th>
              {cols.map((c) => (
                <th key={c.key} className={`max-w-[11rem] px-3 py-2 text-left align-bottom font-bold ${c.key === "__all" ? "bg-muted/60 text-foreground" : "text-foreground"}`}>
                  <span className="block break-keep leading-snug">{c.title}</span>
                  <span className="block font-normal text-muted-foreground">{c.src ? `꼬리표 ${c.src} · ` : ""}광고비 {won(c.spend)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {AD_FUNNEL_STAGES.map((st, i) => (
              <tr key={st.key} className={KEY_ROWS.has(st.key) ? "bg-primary/5" : undefined}>
                <th scope="row" title={st.hint} className={`sticky left-0 z-10 border-t border-border px-4 py-2 text-left align-top ${KEY_ROWS.has(st.key) ? "bg-[hsl(var(--card))] font-bold text-foreground" : "bg-card font-medium text-foreground"}`}>
                  {st.label}
                </th>
                {cols.map((c) => {
                  const missing = !st.meta && !c.joined;
                  const cost = costPer(c, st.key);
                  const rate = stepRate(c, i);
                  return (
                    <td key={c.key} className={`border-t border-border px-3 py-2 align-top ${c.key === "__all" ? "bg-muted/60" : ""}`}>
                      {missing ? (
                        <span className="text-muted-foreground">못 이음</span>
                      ) : (
                        <>
                          <b className="block text-[13px] text-foreground">{num(c.counts[st.key])}{st.key === "impressions" ? "번" : "명"}</b>
                          <span className={`block ${KEY_ROWS.has(st.key) ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                            {cost == null ? "—" : `${st.key === "impressions" ? "1,000번 " : "1명 "}${won(cost)}`}
                          </span>
                          {rate != null && <span className="block text-[10.5px] text-muted-foreground">↳ {rate}%</span>}
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <th scope="row" className="sticky left-0 z-10 border-t border-border bg-card px-4 py-2 text-left font-bold text-foreground">매출 · 광고비 대비</th>
              {cols.map((c) => (
                <td key={c.key} className={`border-t border-border px-3 py-2 align-top ${c.key === "__all" ? "bg-muted/60" : ""}`}>
                  <b className="block text-[13px] text-foreground">{won(c.revenue)}</b>
                  <span className="block text-muted-foreground">{c.spend > 0 ? `${Math.round((c.revenue / c.spend) * 100)}%` : "—"}</span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
