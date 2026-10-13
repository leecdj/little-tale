/**
 * MetricDictPanel — 관리자 «지표 사전». 모든 화면의 숫자가 이 정의를 따른다(원본 = `metricDefs.ts`).
 * [2026-10-13 편집장 «데이터가 정합하게 연결되는 지표 정의 — 엑셀로 DB처럼»] 엑셀 파일(docs/metrics/admin-metrics.xlsx)과 같은 줄.
 */
import { useMemo, useState } from "react";
import { DICT_HEADER, dictRows, CONFLICT_HEADER, conflictRows, METRIC_RULES, toCsv } from "@/lib/metricSheet";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MetricDictPanel() {
  const [q, setQ] = useState("");
  const rows = useMemo(() => dictRows(), []);
  const shown = q.trim() ? rows.filter((r) => r.join(" ").toLowerCase().includes(q.trim().toLowerCase())) : rows;
  return (
    <div className="space-y-4">
      <ul className="space-y-1 rounded-2xl border border-border bg-card px-4 py-3 text-xs leading-relaxed text-foreground">
        {METRIC_RULES.map((r) => <li key={r} className="break-keep">· {r}</li>)}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="찾기 — 예: 방문, 결제창, 1명당" aria-label="지표 찾기"
          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <button type="button" onClick={() => download("지표사전.csv", toCsv(DICT_HEADER, rows))}
          className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">엑셀로 받기</button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[860px] text-xs">
          <thead><tr className="text-left text-muted-foreground">{["이름", "뜻", "계산식", "단위", "어디서 오나", "쓰는 화면"].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r[0]} className="border-t border-border align-top">
                <td className="px-3 py-2"><b className="text-foreground">{r[1]}</b>{r[2] && <span className="block text-[11px] text-muted-foreground">{r[2]}</span>}</td>
                <td className="max-w-[18rem] px-3 py-2 text-muted-foreground break-keep">{r[3]}</td>
                <td className="px-3 py-2 text-foreground break-keep">{r[4]}</td>
                <td className="px-3 py-2">{r[5]}</td>
                <td className="max-w-[14rem] px-3 py-2 text-muted-foreground break-keep">{r[6]}</td>
                <td className="whitespace-pre-line px-3 py-2 text-muted-foreground break-keep">{r[8]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-2xl border border-border bg-card px-4 py-3">
        <p className="text-sm font-bold text-foreground">정리하면서 맞춘 겹침·충돌</p>
        <ul className="mt-2 space-y-2 text-xs">
          {conflictRows().map((c) => (
            <li key={c[0]} className="break-keep"><b className="text-foreground">{c[0]}</b><span className="block text-muted-foreground">전: {c[1]}</span><span className="block text-foreground">지금: {c[2]}</span></li>
          ))}
        </ul>
        <span className="sr-only">{CONFLICT_HEADER.join(",")}</span>
      </div>
    </div>
  );
}
