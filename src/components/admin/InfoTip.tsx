/**
 * InfoTip — 지표 이름 옆 «?». 누르면 쉬운 설명 + 계산식(지표 사전 `metricDefs.ts`에서). 폰에서도 누르면 열린다(마우스 올리기만이 아님).
 */
import { HelpCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { METRICS, type MetricId } from "@/lib/metricDefs";

export function InfoTip({ id }: { id: MetricId }) {
  const m = METRICS[id];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${m.label} 설명`}
          className="inline-grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-72 text-sm leading-relaxed">
        <p className="font-bold text-foreground">{m.label}{"term" in m && m.term ? <span className="ml-1 font-normal text-muted-foreground">({m.term})</span> : null}</p>
        <p className="mt-1 text-muted-foreground break-keep">{m.help}</p>
        <p className="mt-2 rounded-lg bg-muted px-2.5 py-1.5 text-xs text-foreground break-keep">계산: {m.formula}</p>
      </PopoverContent>
    </Popover>
  );
}

/** 지표 이름 + «?» 한 쌍 — 카드 머리·표 머리에 같은 모양으로. */
export function MetricLabel({ id, className = "" }: { id: MetricId; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      <span className="break-keep">{METRICS[id].label}{"term" in METRICS[id] && METRICS[id].term ? <span className="ml-1 font-normal opacity-70">({METRICS[id].term})</span> : null}</span>
      <InfoTip id={id} />
    </span>
  );
}
