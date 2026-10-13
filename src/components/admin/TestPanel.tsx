/**
 * TestPanel — 관리자 «지금 테스트». 테스트 하나를 고르면 그 기간·그 광고 숫자만 본다.
 * 한 줄 판정 → 숫자 넷(광고비 · 방문 · 결제창 1명당 · 결제 1명당, 앞 테스트 대비) → 퍼널 → 광고 카드.
 *
 * [2026-10-13 편집장 «어드민이 보기 어렵다 — 최신 광고 기준으로 봐야 하나, 모든 정보가 섞여 있다»]
 * 근거: 메타(«결과 1개당 비용» + 지난 기간 비교) · Triple Whale(요약 한 장 + 소재 카드) · Amplitude(묶음별 퍼널, 30명 미만은 판단 보류).
 * 날짜 단위 숫자를 테스트 기간으로 당겨 와 **광고 꼬리표로 거른다** — 같은 날 다른 테스트 방문은 꼬리표가 달라 섞이지 않는다.
 */
import { useEffect, useMemo, useState } from "react";
import { fetchSourceFunnel, type SourceFunnelRow } from "@/lib/adminDashboard";
import { fetchMetaAds, type MetaAdsResult } from "@/lib/metaAdsClient";
import { buildAdColumns } from "@/lib/adFunnelCost";
import { isLiveStatus } from "@/lib/adTests";
import {
  TESTS, VERDICT_MIN_VISITS, bestCombo, combosOf, costDelta, funnelSteps, periodLabel, summarize, testDayRange, verdictOf,
  type TestPeriod, type TestSummary,
} from "@/lib/adTestPeriods";
import { AdCard, cardMax, useAutoLogStatus, won } from "@/components/admin/AdTestsPanel";
import { AdsDetail } from "@/components/admin/AdsPanel";

export interface TestData { meta: MetaAdsResult; sources: SourceFunnelRow[] }

/** 테스트 하나의 숫자를 당겨 온다(메타 + 우리 꼬리표별). 같은 테스트는 화면 안에서 다시 안 부른다. */
const cache = new Map<string, Promise<TestData>>();
export function loadTest(t: TestPeriod): Promise<TestData> {
  const { from, to } = testDayRange(t);
  const key = `${t.id}:${from}:${to}`;
  const hit = cache.get(key);
  if (hit && t.to) return hit; // 끝난 테스트만 캐시 — 진행 중은 매번 새로
  const p = Promise.all([
    fetchMetaAds(from, to),
    fetchSourceFunnel({ days: 1, from, to, market: null }),
  ]).then(([meta, sources]) => ({ meta, sources }));
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}

export function summaryOf(t: TestPeriod, d: TestData | null): { combos: ReturnType<typeof combosOf>; sum: TestSummary } | null {
  if (!d || d.meta.status !== "ok") return null;
  const combos = combosOf(buildAdColumns(d.meta.rows, d.sources), t);
  return { combos, sum: summarize(combos) };
}

function Delta({ now, before, prevId }: { now: number | null; before: number | null; prevId: string | undefined }) {
  /* prevId = 앞 테스트 이름(«한국어 시절»). */
  const d = costDelta(now, before);
  if (!prevId) return null;
  if (d == null) return <span className="text-[11px] text-muted-foreground">{prevId}: {before == null ? "0명" : won(before)}</span>;
  const good = d < 0;
  return <span className={`text-[11px] font-bold tabular-nums ${good ? "text-emerald-600 dark:text-emerald-300" : d > 0 ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>{prevId}보다 {d > 0 ? `+${d}` : d}%{good ? " · 싸짐" : d > 0 ? " · 비싸짐" : ""}</span>;
}

/** `load`는 시험·미리보기용 주입 자리 — 기본은 실제 숫자. */
export function TestPanel({ load = loadTest }: { load?: (t: TestPeriod) => Promise<TestData> } = {}) {
  const [pick, setPick] = useState(TESTS[0].id);
  const t = TESTS.find((x) => x.id === pick) ?? TESTS[0];
  const prev = TESTS[TESTS.indexOf(t) + 1];
  const [data, setData] = useState<TestData | null>(null);
  const [prevData, setPrevData] = useState<TestData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null); setPrevData(null); setErr(null);
    load(t).then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) setErr(e instanceof Error ? e.message : String(e)); });
    if (prev) load(prev).then((d) => { if (alive) setPrevData(d); }).catch(() => {});
    return () => { alive = false; };
  }, [t, prev, load]);

  const now = useMemo(() => summaryOf(t, data), [t, data]);
  const before = useMemo(() => (prev ? summaryOf(prev, prevData) : null), [prev, prevData]);
  const cols = useMemo(() => (data?.meta.status === "ok" ? buildAdColumns(data.meta.rows, data.sources) : null), [data]);
  useAutoLogStatus(t.to ? null : cols);

  const steps = now ? funnelSteps(now.sum.counts) : [];
  const verdict = now ? verdictOf(now.combos, steps) : null;
  const liveCombos = now ? now.combos.filter((c) => isLiveStatus(c.col.info?.status)) : [];
  const offCombos = now ? now.combos.filter((c) => !isLiveStatus(c.col.info?.status)) : [];
  const max = now ? cardMax(now.combos) : {};
  const top = steps[0]?.value ?? 0;

  return (
    <div className="space-y-4">
      {/* 테스트 고르기 — 최신이 앞, 진행 중 표시 */}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="테스트">
        {TESTS.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === t.id} onClick={() => setPick(x.id)}
            className={`min-h-10 rounded-full border px-3.5 text-xs transition-colors ${x.id === t.id ? "border-primary bg-primary/15 font-bold text-foreground" : "border-border text-muted-foreground hover:bg-muted"}`}>
            {x.label} {!x.to && <span className="ml-1 font-bold text-emerald-600 dark:text-emerald-300">● 진행 중</span>}
          </button>
        ))}
      </div>
      <p className="-mt-2 text-[11px] text-muted-foreground break-keep">{periodLabel(t)} · {t.note}</p>

      {err && <p className="rounded-xl border border-destructive p-3 text-sm text-destructive">{err}</p>}
      {data && data.meta.status !== "ok" && (
        <p className="rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground break-keep">
          {data.meta.status === "meta_auth" ? "메타가 연결을 거부했어요 — 토큰을 새로 만들어 비밀값을 바꿔 주세요." : "메타 숫자를 불러오지 못했어요 — 잠시 뒤 새로고침해 주세요."}
        </p>
      )}
      {!data && !err && <p className="text-sm text-muted-foreground">불러오는 중…</p>}

      {now && (
        <>
          {/* 숫자 정의 — 같은 말을 같은 뜻으로(편집장 «정의부터 필요»). */}
          <details className="rounded-xl border border-border px-3 py-2 text-xs">
            <summary className="cursor-pointer font-bold text-foreground">숫자 정의</summary>
            <dl className="mt-2 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-muted-foreground break-keep">
              <dt className="font-bold text-foreground">테스트</dt><dd>«영어 (지금)» = 이름이 «L10 · …»이거나 오늘 16:30 뒤에 만든 광고. «한국어 시절» = 그 전 광고 전부. 꼬리표(?src=) 없는 방문은 안 셉니다.</dd>
              <dt className="font-bold text-foreground">광고 방문</dt><dd>그 광고 꼬리표(?src=)로 첫 화면을 연 사람(한 창 = 1명). <b className="text-foreground">메타가 센 링크 클릭을 넘지 않게 자릅니다</b> — 게시 전 메타 검토·미리보기 접속도 광고 표시를 달고 와서, 넘친 만큼은 «검토·미리보기»로 뺍니다.</dd>
              <dt className="font-bold text-foreground">만들기 버튼</dt><dd>랜딩에서 «우리 아이 영어 동화 만들기»를 누른 사람.</dd>
              <dt className="font-bold text-foreground">책 완성</dt><dd>1분 만들기로 무료 미리보기 책이 만들어진 사람.</dd>
              <dt className="font-bold text-foreground">결제창</dt><dd>결제 화면(1분 잠금·결제창)을 본 사람.</dd>
              <dt className="font-bold text-foreground">결제</dt><dd>돈이 들어온 사람(결제 원장 기준).</dd>
              <dt className="font-bold text-foreground">1명당 광고비</dt><dd>그 기간 광고비 ÷ 그 단계 사람 수. 0명이면 «—».</dd>
              <dt className="font-bold text-foreground">판단</dt><dd>켜진 광고마다 광고 방문 {VERDICT_MIN_VISITS}명이 모이면 가장 많이 그만두는 단계를 짚습니다. 숫자는 하루 단위로 쌓여 테스트 첫날은 그날 전체를 당겨 오지만, 꼬리표로 걸러 다른 테스트와 섞이지 않습니다.</dd>
            </dl>
          </details>

          {/* 한 줄 판정 */}
          <div className="rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3">
            <p className="text-base font-bold text-foreground break-keep">
              {verdict?.state === "no_ads" && "이 기간에 이 테스트 광고가 없어요"}
              {verdict?.state === "wait" && `아직 판단 이름 — 광고 방문이 가장 적은 광고 ${verdict.fewest}명 / ${VERDICT_MIN_VISITS}명`}
              {verdict?.state === "ready" && (verdict.worst ? `«${steps[steps.indexOf(verdict.worst) - 1]?.label} → ${verdict.worst.label}»에서 가장 많이 그만둬요 (${100 - (verdict.worst.pass ?? 0)}%)` : "판단할 만큼 모였어요 — 크게 새는 단계는 없어요")}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground break-keep">
              {verdict?.state === "wait" ? `«${verdict.adName}» 방문이 ${VERDICT_MIN_VISITS}명을 넘으면 어디서 새는지 짚어 드려요. 그 전엔 랜딩을 바꾸지 마세요.` : verdict?.state === "ready" ? "그 단계를 고치는 것이 다음 테스트예요." : "새 광고 이름 앞에 «L10 · »을 붙이면 확실히 묶여요."}
            </p>
          </div>

          {/* 숫자 넷 */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { k: "광고비", v: won(now.sum.spend), sub: <span className="text-[11px] text-muted-foreground">켜진 광고 {now.sum.liveAds}개 · 전체 {now.sum.ads}개</span> },
              { k: "광고 방문", v: `${now.sum.counts.visits}명`, sub: <><span className="text-[11px] text-muted-foreground">1명당 {now.sum.perVisit == null ? "—" : won(now.sum.perVisit)}{now.sum.preVisits > 0 ? ` · 검토·미리보기 ${now.sum.preVisits}명 뺌` : ""} </span><Delta now={now.sum.perVisit} before={before?.sum.perVisit ?? null} prevId={prev?.label} /></> },
              { k: "결제창 1명당", v: now.sum.perPaywall == null ? `— (${now.sum.counts.paywall}명)` : won(now.sum.perPaywall), sub: <Delta now={now.sum.perPaywall} before={before?.sum.perPaywall ?? null} prevId={prev?.label} /> },
              { k: "결제 1건당", v: now.sum.perPaid == null ? `— (${now.sum.counts.paid}건)` : won(now.sum.perPaid), sub: <Delta now={now.sum.perPaid} before={before?.sum.perPaid ?? null} prevId={prev?.label} /> },
            ].map((x) => (
              <div key={x.k} className="flex flex-col gap-0.5 rounded-2xl border border-border bg-card px-4 py-3">
                <span className="text-xs text-muted-foreground">{x.k}</span>
                <b className="text-xl tabular-nums text-foreground">{x.v}</b>
                <span className="break-keep">{x.sub}</span>
              </div>
            ))}
          </div>

          {/* 비교 기준 — 한국어 시절 가장 좋았던 광고(편집장 «제일 성과 좋았던 광고랑 이번 걸 비교»). */}
          {prev && (() => {
            const best = before ? bestCombo(before.combos) : null;
            const nowPerCta = now.sum.counts.cta > 0 && now.sum.spend > 0 ? Math.round(now.sum.spend / now.sum.counts.cta) : null;
            return (
              <div className="rounded-2xl border border-border bg-card px-4 py-3 text-xs">
                <p className="text-sm font-bold text-foreground">비교 기준 <span className="font-normal text-muted-foreground">· {prev.label}에서 가장 좋았던 광고 (만들기 버튼 1명당 광고비가 가장 싼 것, 방문 20명 이상)</span></p>
                {!before ? <p className="mt-1 text-muted-foreground">불러오는 중…</p> : !best ? <p className="mt-1 text-muted-foreground">기준이 될 만큼 방문이 모인 광고가 없어요.</p> : (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-muted/50 px-3 py-2"><span className="block text-[11px] text-muted-foreground break-keep">{prev.label} 최고 · {best.combo.col.names[0] ?? best.combo.creative}</span><b className="text-base tabular-nums text-foreground">{won(best.perCta)}</b><span className="block text-[11px] text-muted-foreground">만들기 버튼 1명당 · 방문 {best.combo.col.counts.visits} · 버튼 {best.combo.col.counts.cta}</span></div>
                    <div className="rounded-xl bg-primary/10 px-3 py-2"><span className="block text-[11px] text-muted-foreground">{t.label}</span><b className="text-base tabular-nums text-foreground">{nowPerCta == null ? "—" : won(nowPerCta)}</b><span className="block text-[11px] text-muted-foreground">만들기 버튼 1명당 · 방문 {now.sum.counts.visits} · 버튼 {now.sum.counts.cta}</span></div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 퍼널 */}
          <div className="rounded-2xl border border-border bg-card px-4 py-3">
            <p className="text-sm font-bold text-foreground">광고로 온 사람이 어디까지 갔나</p>
            {!now.sum.joined ? (
              <p className="mt-2 text-xs text-muted-foreground break-keep">아직 이 테스트 광고 꼬리표로 들어온 방문이 없어요.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {steps.map((s) => (
                  <li key={s.key} className="grid grid-cols-[5.5rem_1fr_7rem] items-center gap-2 text-xs">
                    <span className={s.worst ? "font-bold text-amber-700 dark:text-amber-300" : "text-muted-foreground"}>{s.label}</span>
                    <span className="block h-3 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full" style={{ width: `${top > 0 ? Math.max(s.value > 0 ? 2 : 0, (s.value / top) * 100) : 0}%`, background: s.worst ? "hsl(30 90% 55%)" : "hsl(var(--chart-1))" }} />
                    </span>
                    <span className={`text-right tabular-nums ${s.worst ? "font-bold text-amber-700 dark:text-amber-300" : "text-foreground"}`}>{s.value}{s.key === "paid" ? "건" : "명"}{s.key !== "visits" && s.ofVisits != null ? ` · ${s.ofVisits}%` : ""}{s.pass != null && <span className="block text-[10.5px] font-normal text-muted-foreground">앞 단계의 {s.pass}%</span>}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground break-keep">큰 %는 <b className="text-foreground">광고 방문 대비</b>(231명 중 7명 = 3%). 작은 글씨는 바로 앞 단계 중 넘어온 비율(7명 중 1명 = 14%). 주황 = 앞 단계 대비 가장 많이 그만두는 단계(앞 단계 10명 이상일 때만).</p>
          </div>

          {/* 광고 카드 — 켜진 것만 펼침 */}
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-foreground">이 테스트의 광고 <span className="font-normal text-muted-foreground">· 1명 데려오는 데 든 광고비(막대 짧을수록 쌈)</span></p>
            {liveCombos.length === 0 && offCombos.length === 0 && <p className="text-xs text-muted-foreground">광고가 없어요.</p>}
            {liveCombos.map((c) => <AdCard key={c.col.key} combo={c} landing={c.landing} max={max} />)}
            {offCombos.length > 0 && (
              <details className="rounded-xl border border-border px-3 py-2">
                <summary className="cursor-pointer text-xs font-bold text-foreground">꺼진 광고 {offCombos.length}개</summary>
                <div className="mt-2 space-y-2.5">{offCombos.map((c) => <AdCard key={c.col.key} combo={c} landing={c.landing} max={max} />)}</div>
              </details>
            )}
          </div>

          {data?.meta.status === "ok" && (
            <AdsDetail meta={data.meta.rows.filter((r) => now.combos.some((c) => c.col.names.includes(r.adName)))} sources={data.sources.filter((s) => now.combos.some((c) => c.col.src === s.source))} />
          )}
        </>
      )}
    </div>
  );
}
