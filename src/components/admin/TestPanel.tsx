/**
 * TestPanel — 관리자 «광고». 지금 광고(꼬리표 t8 이상·켜짐)만, 고른 기간(기본 = 측정 시작부터).
 * 한 줄 판정 → 숫자 넷(광고비 · 광고 방문 · 결제창 1명당 · 결제 1건당) → 퍼널 → 광고 카드 → 자세한 숫자 → 테스트 기록.
 *
 * [2026-10-13 편집장 «데이터 다 지우고 지금부터 · 지표부터 정의 · 중복·불필요 섹션 없애기»]
 * 관리자 화면이 부르는 같은 숫자(메타·꼬리표별)를 받는다 — 광고 숫자를 따로 당겨 와 다른 값이 뜨는 일을 없앴다.
 * 근거: 메타(«결과 1개당 비용») · Triple Whale(요약 한 장 + 소재 카드) · Amplitude(퍼널, 30명 미만 판단 보류).
 */
import { useMemo } from "react";
import type { SourceFunnelRow } from "@/lib/adminDashboard";
import type { MetaAdsResult } from "@/lib/metaAdsClient";
import { buildAdColumns } from "@/lib/adFunnelCost";
import { isLiveStatus } from "@/lib/adTests";
import { VERDICT_MIN_VISITS, currentCombos, funnelSteps, summarize, verdictOf } from "@/lib/adTestPeriods";
import { AdCard, AdTestLog, cardMax, useAutoLogStatus, won } from "@/components/admin/AdTestsPanel";
import { AdsDetail } from "@/components/admin/AdsPanel";

export function TestPanel({ meta, sources }: { meta: MetaAdsResult | null; sources: SourceFunnelRow[] }) {
  const cols = useMemo(() => (meta?.status === "ok" ? buildAdColumns(meta.rows, sources) : null), [meta, sources]);
  const combos = useMemo(() => (cols ? currentCombos(cols) : []), [cols]);
  useAutoLogStatus(cols);

  if (!meta) return <p className="text-sm text-muted-foreground">불러오는 중…</p>;
  if (meta.status !== "ok") {
    return (
      <p className="rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground break-keep">
        {meta.status === "meta_auth" ? "메타가 연결을 거부했어요 — 토큰을 새로 만들어 비밀값을 바꿔 주세요." : meta.status === "not_configured" ? "메타 광고가 아직 연결되지 않았어요(META_ACCESS_TOKEN · META_AD_ACCOUNT_ID)." : "메타 숫자를 불러오지 못했어요 — 잠시 뒤 새로고침해 주세요."}
      </p>
    );
  }

  const sum = summarize(combos);
  const steps = funnelSteps(sum.counts);
  const verdict = verdictOf(combos, steps);
  const live = combos.filter((c) => isLiveStatus(c.col.info?.status));
  const off = combos.filter((c) => !isLiveStatus(c.col.info?.status));
  const max = cardMax(combos);
  const top = steps[0]?.value ?? 0;

  return (
    <div className="space-y-4">
      {/* 한 줄 판정 */}
      <div className="rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3">
        <p className="text-base font-bold text-foreground break-keep">
          {verdict.state === "no_ads" && "지금 광고가 없어요"}
          {verdict.state === "wait" && `아직 판단 이름 — 광고 방문이 가장 적은 광고 ${verdict.fewest}명 / ${VERDICT_MIN_VISITS}명`}
          {verdict.state === "ready" && (verdict.worst ? `«${steps[steps.indexOf(verdict.worst) - 1]?.label} → ${verdict.worst.label}»에서 가장 많이 그만둬요 (${100 - (verdict.worst.pass ?? 0)}%)` : "판단할 만큼 모였어요 — 크게 새는 단계는 없어요")}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground break-keep">
          {verdict.state === "wait" ? `«${verdict.adName}» 광고 방문이 ${VERDICT_MIN_VISITS}명을 넘으면 어디서 새는지 짚어 드려요. 그 전엔 랜딩을 바꾸지 마세요.` : verdict.state === "ready" ? "그 단계를 고치는 것이 다음 할 일이에요." : "링크 꼬리표를 t8 이상(예: ?src=t9a)으로 걸면 여기 떠요."}
        </p>
      </div>

      {/* 숫자 넷 */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { k: "광고비", v: won(sum.spend), sub: `켜진 광고 ${sum.liveAds}개 · 전체 ${sum.ads}개` },
          { k: "광고 방문", v: `${sum.counts.visits}명`, sub: `1명당 ${sum.perVisit == null ? "—" : won(sum.perVisit)}${sum.preVisits > 0 ? ` · 메타 검토 접속 ${sum.preVisits}명 뺌` : ""}` },
          { k: "결제창 1명당", v: sum.perPaywall == null ? "—" : won(sum.perPaywall), sub: `결제창 ${sum.counts.paywall}명` },
          { k: "결제 1건당", v: sum.perPaid == null ? "—" : won(sum.perPaid), sub: `결제 ${sum.counts.paid}건` },
        ].map((x) => (
          <div key={x.k} className="flex flex-col gap-0.5 rounded-2xl border border-border bg-card px-4 py-3">
            <span className="text-xs text-muted-foreground">{x.k}</span>
            <b className="text-xl tabular-nums text-foreground">{x.v}</b>
            <span className="text-[11px] text-muted-foreground break-keep">{x.sub}</span>
          </div>
        ))}
      </div>

      {/* 퍼널 */}
      <div className="rounded-2xl border border-border bg-card px-4 py-3">
        <p className="text-sm font-bold text-foreground">광고로 온 사람이 어디까지 갔나</p>
        {!sum.joined ? (
          <p className="mt-2 text-xs text-muted-foreground break-keep">아직 지금 광고 꼬리표로 들어온 방문이 없어요.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {steps.map((s) => (
              <li key={s.key} className="grid grid-cols-[6rem_1fr_7rem] items-center gap-2 text-xs">
                <span className={s.worst ? "font-bold text-amber-700 dark:text-amber-300" : "text-muted-foreground"}>{s.label}</span>
                <span className="block h-3 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full" style={{ width: `${top > 0 ? Math.max(s.value > 0 ? 2 : 0, (s.value / top) * 100) : 0}%`, background: s.worst ? "hsl(30 90% 55%)" : "hsl(var(--chart-1))" }} />
                </span>
                <span className={`text-right tabular-nums ${s.worst ? "font-bold text-amber-700 dark:text-amber-300" : "text-foreground"}`}>
                  {s.value}{s.key === "paid" ? "건" : "명"}{s.key !== "visits" && s.ofVisits != null ? ` · ${s.ofVisits}%` : ""}
                  {s.pass != null && <span className="block text-[10.5px] font-normal text-muted-foreground">앞 단계의 {s.pass}%</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {/* [2026-10-13 편집장 «앞(손님 흐름)에선 만들기 시작했다는데 여기선 0 — 데이터 맞아?»] 두 탭은 세는 사람이 다르다 — 그 차이를 숫자로 붙인다. */}
        {(() => {
          const adSrc = new Set(combos.map((c) => c.col.src).filter(Boolean));
          const rest = sources.filter((s) => !adSrc.has(s.source) && s.source !== "adnoclk");
          const v = rest.reduce((a, s) => a + s.visits, 0), cta = rest.reduce((a, s) => a + s.cta, 0), form = rest.reduce((a, s) => a + s.form, 0);
          return (
            <p className="mt-2 rounded-lg bg-muted/50 px-3 py-2 text-[11.5px] text-muted-foreground break-keep">
              이 표는 <b className="text-foreground">지금 광고 링크로 온 사람만</b> 셉니다. 광고가 아닌 방문(직접·인스타·공유·옛 광고 꼬리표)은 방문 <b className="text-foreground">{v}명</b> · 만들기 버튼 <b className="text-foreground">{cta}명</b> · ★1 주제 <b className="text-foreground">{form}명</b> — «손님 흐름» 탭은 이들까지 합친 숫자예요.
            </p>
          );
        })()}
        <p className="mt-2 text-[11px] text-muted-foreground break-keep">큰 %는 광고 방문 대비(231명 중 7명 = 3%). 작은 글씨는 바로 앞 단계 중 넘어온 비율(7명 중 1명 = 14%). 주황 = 앞 단계 대비 가장 많이 그만두는 단계(앞 단계 10명 이상일 때만). 정의는 «지표 사전».</p>
      </div>

      {/* 광고 카드 */}
      <div className="space-y-2.5">
        <p className="text-sm font-bold text-foreground">광고별 <span className="font-normal text-muted-foreground">· 1명 데려오는 데 든 광고비(막대 짧을수록 쌈)</span></p>
        {combos.length === 0 && <p className="text-xs text-muted-foreground">지금 광고가 없어요.</p>}
        {live.map((c) => <AdCard key={c.col.key} combo={c} landing="L10" max={max} />)}
        {off.length > 0 && (
          <details className="rounded-xl border border-border px-3 py-2">
            <summary className="cursor-pointer text-xs font-bold text-foreground">꺼진 광고 {off.length}개</summary>
            <div className="mt-2 space-y-2.5">{off.map((c) => <AdCard key={c.col.key} combo={c} landing="L10" max={max} />)}</div>
          </details>
        )}
      </div>

      <AdsDetail meta={meta.rows.filter((r) => combos.some((c) => c.col.names.includes(r.adName)))} sources={sources.filter((s) => combos.some((c) => c.col.src === s.source))} />

      <AdTestLog />
    </div>
  );
}
