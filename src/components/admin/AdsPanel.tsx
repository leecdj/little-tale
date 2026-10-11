/**
 * AdsPanel — 관리자 «광고». 광고 이름별 메타 숫자(광고비·노출·CPM·클릭·CTR·CPC) + 우리 숫자(방문·시작·결제·매출)를
 * 링크 꼬리표(`?src=`)로 잇는다. 연결 전이면 우리 숫자만(꼬리표별) 보인다.
 * [2026-10-11 편집장 «어떤 광고 돌리는지 광고 이름이랑 · CPM 등 다 보이게 · 숫자 계산도»]
 * - 비교는 가로 막대(길이로 한눈에) + 숫자는 막대 밖 글자 토큰으로.
 * - 결제 1건당 광고비·ROAS는 분모가 0이면 «—»(0원이 아니다).
 */
import type { SourceFunnelRow } from "@/lib/sourceFunnel";
import { channelOf } from "@/lib/sourceFunnel";
import type { MetaAdsResult, MetaAdRow } from "@/lib/metaAdsClient";
import { ratePct } from "@/lib/journeyModel";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const num = (n: number) => n.toLocaleString("ko-KR");

interface Joined {
  key: string; names: string[]; src: string | null;
  /** 우리 방문 기록에 이 꼬리표가 있었나 — 없으면 0이 아니라 «못 이음». */
  joined?: boolean;
  spend: number; impressions: number; clicks: number;
  visits: number; start: number; paid: number; revenue: number;
}

function joinRows(meta: MetaAdRow[], sources: SourceFunnelRow[]): Joined[] {
  const bySrc = new Map<string, Joined>();
  const loose: Joined[] = [];
  for (const m of meta) {
    if (m.spend <= 0 && m.impressions <= 0) continue;
    if (!m.src) {
      loose.push({ key: m.adId, names: [m.adName], src: null, spend: m.spend, impressions: m.impressions, clicks: m.clicks, visits: 0, start: 0, paid: 0, revenue: 0 });
      continue;
    }
    const j = bySrc.get(m.src) ?? { key: m.src, names: [], src: m.src, spend: 0, impressions: 0, clicks: 0, visits: 0, start: 0, paid: 0, revenue: 0 };
    j.names.push(m.adName); j.spend += m.spend; j.impressions += m.impressions; j.clicks += m.clicks;
    bySrc.set(m.src, j);
  }
  for (const s of sources) {
    const j = bySrc.get(s.source);
    if (j) { j.visits = s.visits; j.start = s.start; j.paid = s.paid; j.revenue = s.revenue; j.joined = true; }
  }
  return [...bySrc.values(), ...loose].sort((a, b) => b.spend - a.spend);
}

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

  return (
    <div className="space-y-5">
      {meta?.status === "ok" ? (
        (() => {
          const rows = joinRows(meta.rows, sources);
          const spend = rows.reduce((a, r) => a + r.spend, 0);
          const imp = rows.reduce((a, r) => a + r.impressions, 0);
          const clk = rows.reduce((a, r) => a + r.clicks, 0);
          const paid = rows.reduce((a, r) => a + r.paid, 0);
          const rev = rows.reduce((a, r) => a + r.revenue, 0);
          const maxSpend = Math.max(0, ...rows.map((r) => r.spend));
          return (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  ["광고비", won(spend)],
                  ["노출 1,000번당(CPM)", imp > 0 ? won((spend / imp) * 1000) : "—"],
                  ["클릭률(CTR)", imp > 0 ? `${ratePct(clk, imp)}%` : "—"],
                  ["클릭 1번당(CPC)", clk > 0 ? won(spend / clk) : "—"],
                  ["노출", `${num(imp)}번`],
                  ["링크 클릭", `${num(clk)}번`],
                  ["결제 1건당 광고비", paid > 0 ? won(spend / paid) : "—"],
                  ["광고비 대비 매출(ROAS)", spend > 0 ? `${Math.round((rev / spend) * 100)}%` : "—"],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-2xl border border-border bg-card px-4 py-3">
                    <span className="block text-xs text-muted-foreground break-keep">{l}</span>
                    <span className="mt-1 block text-xl font-bold tabular-nums text-foreground">{v}</span>
                  </div>
                ))}
              </div>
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
                      노출 {num(r.impressions)} · CPM {r.impressions > 0 ? won((r.spend / r.impressions) * 1000) : "—"} · 클릭 {num(r.clicks)} · CTR {r.impressions > 0 ? `${ratePct(r.clicks, r.impressions)}%` : "—"} · CPC {r.clicks > 0 ? won(r.spend / r.clicks) : "—"}
                    </p>
                    {r.src && !r.joined && (
                      <p className="mt-1 text-xs text-muted-foreground break-keep">→ 이 구간 우리 방문 기록에 «{r.src}» 꼬리표가 없어요(링크 꼬리표를 확인해 주세요).</p>
                    )}
                    {r.src && r.joined && (
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground tabular-nums break-keep">
                        → 방문 <b className="text-foreground">{num(r.visits)}</b> · 시작 <b className="text-foreground">{num(r.start)}</b> ({ratePct(r.start, r.visits) ?? "—"}%) · 결제 <b className="text-foreground">{num(r.paid)}</b> · 매출 {won(r.revenue)}
                        {" "}· 결제 1건당 <b className="text-foreground">{r.paid > 0 ? won(r.spend / r.paid) : "—"}</b> · ROAS {r.spend > 0 ? `${Math.round((r.revenue / r.spend) * 100)}%` : "—"}
                      </p>
                    )}
                  </li>
                ))}
                {rows.length === 0 && <li className="text-sm text-muted-foreground">이 구간에 돈을 쓴 광고가 없어요.</li>}
              </ul>
            </>
          );
        })()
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

      <div>
        <p className="mb-2 text-sm font-bold text-foreground">링크 꼬리표별 우리 숫자 <span className="font-normal text-muted-foreground">· 방문 많은 순</span></p>
        <ul className="space-y-2">
          {(() => {
            const maxV = Math.max(0, ...ours.map((s) => s.visits));
            return ours.map((s) => (
              <li key={s.source} className="grid grid-cols-[5.5rem_1fr] items-center gap-x-3 text-xs sm:grid-cols-[7rem_1fr_16rem]">
                <span className="truncate font-bold text-foreground" title={s.source}>{s.source}</span>
                <Bar value={s.visits} max={maxV} color="hsl(var(--chart-2))" />
                <span className="col-span-2 tabular-nums text-muted-foreground sm:col-span-1">
                  방문 <b className="text-foreground">{num(s.visits)}</b> · 시작 {num(s.start)} ({ratePct(s.start, s.visits) ?? "—"}%) · 결제 <b className="text-foreground">{num(s.paid)}</b> · {won(s.revenue)}
                </span>
              </li>
            ));
          })()}
          {ours.length === 0 && <li className="text-sm text-muted-foreground">이 구간에 꼬리표 달린 방문이 없어요.</li>}
        </ul>
      </div>
    </div>
  );
}
