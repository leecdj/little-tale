/**
 * SourceBreakdown — 관리자 «손님 흐름» › 어디서 왔나. 유입 갈래(메타 광고 · 광고 검토 접속 · 인스타·스레드 · 직접 · 공유 · 새 꼬리표)마다
 * 방문 → 만들기 버튼 → ★1 주제 → 결제창 → 결제. 갈래를 누르면 링크 꼬리표(?src=)별 줄이 펼쳐진다.
 * [2026-10-13 편집장 «손님 흐름의 만들기 시작은 어디서 온 사람인지 어떻게 보지»]
 * 숫자는 «손님 흐름» 위 흐름도와 같은 원본(꼬리표별 퍼널 카운터)이다. 방문은 메타 검토 접속을 빼기 전 값 — 그 접속은 «광고 검토» 갈래로 따로 선다.
 */
import { Fragment, useState } from "react";
import { groupByChannel, type ChannelId, type SourceFunnelRow } from "@/lib/sourceFunnel";

/** 이 표에서만 쓰는 짧은 이름(긴 설명은 표 아래 한 줄). */
const SHORT: Record<ChannelId, string> = { meta: "메타 광고", adcheck: "메타 검토 접속 (사람 아님)", organic: "인스타·스레드", direct: "직접 (꼬리표 없음)", share: "공유 링크", tests: "두 테스트", new: "새 꼬리표", other: "기타" };

const COLS: { k: keyof SourceFunnelRow; n: string }[] = [
  { k: "visits", n: "방문" }, { k: "cta", n: "만들기 버튼" }, { k: "form", n: "★1 주제" }, { k: "paywall", n: "결제창" }, { k: "paid", n: "결제" },
];

export function SourceBreakdown({ sources }: { sources: SourceFunnelRow[] }) {
  const groups = groupByChannel(sources);
  const [open, setOpen] = useState<string | null>(null);
  if (groups.length === 0) return <p className="text-xs text-muted-foreground">이 기간에 들어온 방문이 없어요.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[520px] text-xs">
        <thead><tr className="text-left text-muted-foreground"><th className="px-3 py-2 font-normal">어디서</th>{COLS.map((c) => <th key={c.k} className="px-2 py-2 text-right font-normal">{c.n}</th>)}</tr></thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.channel}>
              <tr className="cursor-pointer border-t border-border hover:bg-muted/40" onClick={() => setOpen(open === g.channel ? null : g.channel)}>
                <td className="px-3 py-1.5 font-bold text-foreground break-keep">{open === g.channel ? "▾" : "▸"} {SHORT[g.channel]}</td>
                {COLS.map((c) => <td key={c.k} className="px-2 py-1.5 text-right font-bold tabular-nums text-foreground">{Number(g.total[c.k]) || 0}{c.k === "paid" ? "건" : "명"}</td>)}
              </tr>
              {open === g.channel && g.rows.map((r) => (
                <tr key={`${g.channel}-${r.source}`} className="border-t border-border/60 text-muted-foreground">
                  <td className="py-1.5 pl-7 pr-3"><code>{r.source}</code></td>
                  {COLS.map((c) => <td key={c.k} className="px-2 py-1.5 text-right tabular-nums">{Number(r[c.k]) || 0}{c.k === "paid" ? "건" : "명"}</td>)}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground break-keep">갈래를 누르면 링크 꼬리표(?src=)별로 펼쳐져요. «직접» = 꼬리표 없는 링크(주소 입력·북마크·꼬리표 안 단 공유). «메타 검토 접속» = 광고 꼬리표지만 광고 클릭 표시가 없는 접속(메타 검토·미리보기 추정). 결제창·결제는 1분·15분 합계.</p>
    </div>
  );
}
