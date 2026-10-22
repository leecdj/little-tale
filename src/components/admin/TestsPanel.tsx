/**
 * TestsPanel — 관리자 «두 테스트» 탭. 기질 리포트 · 양육 테스트 깔때기(봄 → 끝 → 동화 버튼 → 랜딩 도착 → 책 완성 → 결제),
 * 유형 분포·«맞아요», 출처별 표. 계산은 `testsFunnel.ts`(순수), 원본은 RPC `admin_tests_funnel`.
 * [2026-10-22 계기판 회신 B] 숫자를 못 받으면 이 칸만 «불러오지 못했어요» — 계기판 전체를 막지 않는다.
 */
import { TEST_LABEL, testFunnel, testTypes, testsBySource, type TestId, type TestsFunnelRow } from "@/lib/testsFunnel";

const TESTS: readonly TestId[] = ["creport", "ptest"];

export function TestsPanel({ rows }: { rows: TestsFunnelRow[] | null }) {
  if (rows === null) return <p className="text-xs text-muted-foreground break-keep">두 테스트 숫자를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</p>;
  const bySource = testsBySource(rows);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        {TESTS.map((t) => <Funnel key={t} test={t} rows={rows} />)}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {TESTS.map((t) => <Types key={t} test={t} rows={rows} />)}
      </div>
      <div>
        <h3 className="mb-2 text-sm font-bold text-foreground">출처별 — 어느 링크가 책까지 갔나</h3>
        {bySource.length === 0 ? (
          <p className="text-xs text-muted-foreground">이 기간에 테스트를 본 방문이 없어요.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[480px] text-xs">
              <thead><tr className="text-left text-muted-foreground">
                {["출처", "테스트 봄", "동화 버튼", "랜딩 도착", "책 완성", "결제"].map((h, i) => <th key={h} className={`px-3 py-2 font-normal ${i ? "text-right" : ""}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {bySource.map((r) => (
                  <tr key={r.source} className="border-t border-border">
                    <td className="px-3 py-1.5 text-foreground"><code>{r.source}</code>{r.source === "creport" || r.source === "ptest" ? <span className="ml-1 text-muted-foreground">(꼬리표 없이)</span> : null}</td>
                    {[r.view, r.cta, r.landed, r.book, r.paid].map((n, i) => <td key={i} className="px-3 py-1.5 text-right tabular-nums text-foreground">{n}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground break-keep">
        “봄 ~ 랜딩 도착”은 그 테스트 화면만 세는 숫자예요. “책 완성 · 결제”는 사람 단위로 못 이어서(개인정보 없이 세기 때문), 그 테스트를 본 링크 꼬리표로 온 손님의 숫자를 더해요.
        광고 꼬리표 하나를 랜딩과 테스트에 같이 쓰면 그 꼬리표의 책은 둘이 섞여요 — 출처별 표에서 갈라 보세요. 꼬리표 없이 테스트로 온 손님은 “creport”·“ptest”로 따로 잡혀요.
      </p>
    </div>
  );
}

function Funnel({ test, rows }: { test: TestId; rows: TestsFunnelRow[] }) {
  const steps = testFunnel(rows, test);
  const max = Math.max(1, steps[0]?.n ?? 0);
  const done = steps.find((s) => s.key === "done")?.n ?? 0;
  const cta = steps.find((s) => s.key === "cta")?.n ?? 0;
  return (
    <section className="rounded-2xl border border-border bg-card p-4" aria-label={TEST_LABEL[test]}>
      <h3 className="mb-3 text-sm font-bold text-foreground">{TEST_LABEL[test]}</h3>
      <ol className="flex flex-col gap-1.5">
        {steps.map((s) => (
          <li key={s.key} className={`grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-2 text-xs ${s.downstream ? "mt-1" : ""}`}>
            <span className="text-foreground break-keep">{s.label}</span>
            <span className="relative h-3.5 overflow-hidden rounded bg-muted">
              <i className={`absolute inset-y-0 left-0 rounded ${s.downstream ? "bg-primary/50" : "bg-primary"}`} style={{ width: `${Math.max(s.n ? 2 : 0, (s.n / max) * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums text-foreground">{s.n}{s.pct !== null && <small className="ml-1 text-muted-foreground">{s.pct}%</small>}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[11px] text-muted-foreground break-keep">
        결과를 본 사람 중 동화 버튼: <b className="text-foreground">{done ? `${Math.round((cta / done) * 100)}%` : "—"}</b> · 옅은 막대 = 출처로 이은 숫자
      </p>
    </section>
  );
}

function Types({ test, rows }: { test: TestId; rows: TestsFunnelRow[] }) {
  const { types, fitYesPct, fitN } = testTypes(rows, test);
  const total = types.reduce((n, t) => n + t.n, 0);
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-2 text-sm font-bold text-foreground">{TEST_LABEL[test]} — 유형과 “맞아요”</h3>
      <ul className="flex flex-col gap-1 text-xs">
        {types.map((t) => (
          <li key={t.key} className="flex justify-between gap-2 border-b border-border/60 py-1 last:border-0">
            <span className="text-foreground">{t.label}</span>
            <span className="tabular-nums text-foreground">{t.n}{total ? <small className="ml-1 text-muted-foreground">{Math.round((t.n / total) * 100)}%</small> : null}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted-foreground">“맞아요” {fitYesPct === null ? "— (아직 답 없음)" : `${fitYesPct}% (${fitN}명 답함)`} · 70% 아래면 문안을 고칠 신호</p>
    </section>
  );
}
