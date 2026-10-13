/**
 * CompareTestsPanel — 관리자 «테스트 비교». 지금까지 한 테스트를 한 표에, 두 개를 골라 퍼널을 나란히.
 * 아래에 테스트 기록(켬·끔·바꿈 이유).
 * [2026-10-13 편집장 «어드민이 보기 어렵다»] 근거: 메타 «지난 기간과 비교» · Amplitude «기준 묶음 대비 단계별 전환».
 */
import { useEffect, useState } from "react";
import { TESTS, funnelSteps, periodLabel, type TestPeriod } from "@/lib/adTestPeriods";
import { loadTest, summaryOf, type TestData } from "@/components/admin/TestPanel";
import { AdTestLog, won } from "@/components/admin/AdTestsPanel";

export function CompareTestsPanel({ load = loadTest }: { load?: (t: TestPeriod) => Promise<TestData> } = {}) {
  const [data, setData] = useState<Record<string, TestData | "err">>({});
  const [a, setA] = useState(TESTS[0]?.id);
  const [b, setB] = useState(TESTS[1]?.id ?? TESTS[0]?.id);

  useEffect(() => {
    let alive = true;
    for (const t of TESTS) {
      load(t).then((d) => { if (alive) setData((x) => ({ ...x, [t.id]: d })); })
        .catch(() => { if (alive) setData((x) => ({ ...x, [t.id]: "err" })); });
    }
    return () => { alive = false; };
  }, [load]);

  const sumOf = (t: TestPeriod) => { const d = data[t.id]; return d && d !== "err" ? summaryOf(t, d) : null; };
  const cell = (v: number | null, n: number) => (v == null ? <span className="text-muted-foreground">— ({n}명)</span> : won(v));

  const pair = [TESTS.find((t) => t.id === a), TESTS.find((t) => t.id === b)].filter(Boolean) as TestPeriod[];

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[640px] text-xs">
          <thead>
            <tr className="text-left text-muted-foreground">
              {["테스트", "기간", "광고비", "광고 방문", "방문 1명당", "결제창 1명당", "결제 1건당", "결제"].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {TESTS.map((t) => {
              const s = sumOf(t);
              const d = data[t.id];
              return (
                <tr key={t.id} className="border-t border-border align-top">
                  <td className="px-3 py-2"><b className="text-foreground">{t.label}</b>{!t.to && <span className="ml-1 font-bold text-emerald-600 dark:text-emerald-300">● 진행 중</span>}<span className="block text-[11px] text-muted-foreground break-keep">{t.note}</span></td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">{periodLabel(t)}</td>
                  {s ? (
                    <>
                      <td className="px-3 py-2 tabular-nums">{won(s.sum.spend)}</td>
                      <td className="px-3 py-2 tabular-nums">{s.sum.counts.visits}명</td>
                      <td className="px-3 py-2 tabular-nums">{cell(s.sum.perVisit, s.sum.counts.visits)}</td>
                      <td className="px-3 py-2 tabular-nums">{cell(s.sum.perPaywall, s.sum.counts.paywall)}</td>
                      <td className="px-3 py-2 tabular-nums">{s.sum.perPaid == null ? <span className="text-muted-foreground">— ({s.sum.counts.paid}건)</span> : won(s.sum.perPaid)}</td>
                      <td className="px-3 py-2 tabular-nums">{s.sum.counts.paid}건</td>
                    </>
                  ) : (
                    <td colSpan={6} className="px-3 py-2 text-muted-foreground">{d === "err" ? "불러오지 못했어요" : d ? "메타 숫자가 없어요" : "불러오는 중…"}</td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 두 테스트 퍼널 나란히 */}
      <div className="rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-foreground">퍼널 나란히</span>
          {[{ v: a, set: setA, label: "왼쪽" }, { v: b, set: setB, label: "오른쪽" }].map((x) => (
            <label key={x.label} className="flex items-center gap-1">
              <span className="sr-only">{x.label} 테스트</span>
              <select value={x.v} onChange={(e) => x.set(e.target.value)} className="rounded-lg border border-border bg-background px-2 py-1 text-xs">
                {TESTS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {pair.map((t, i) => {
            const s = sumOf(t);
            const steps = s ? funnelSteps(s.sum.counts) : [];
            const top = steps[0]?.value ?? 0;
            return (
              <div key={`${t.id}-${i}`} className="min-w-0">
                <p className="text-xs font-bold text-foreground">{t.label}</p>
                {!s ? <p className="mt-1 text-xs text-muted-foreground">불러오는 중…</p> : (
                  <ul className="mt-1.5 space-y-1">
                    {steps.map((st) => (
                      <li key={st.key} className="grid grid-cols-[4.8rem_1fr_6.5rem] items-center gap-2 text-[11px]">
                        <span className={st.worst ? "font-bold text-amber-700 dark:text-amber-300" : "text-muted-foreground"}>{st.label}</span>
                        <span className="block h-2.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${top > 0 ? (st.value / top) * 100 : 0}%`, background: st.worst ? "hsl(30 90% 55%)" : "hsl(var(--chart-1))" }} /></span>
                        <span className="text-right tabular-nums text-foreground">{st.value}{st.key === "paid" ? "건" : "명"}{st.key !== "visits" && st.ofVisits != null ? ` · ${st.ofVisits}%` : ""}{st.pass != null && <span className="block text-[10px] text-muted-foreground">앞 단계의 {st.pass}%</span>}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground break-keep">큰 %는 광고 방문 대비, 작은 글씨는 바로 앞 단계 대비예요. 각 테스트 광고 꼬리표로 온 사람만 셉니다.</p>
      </div>

      <AdTestLog />
    </div>
  );
}
