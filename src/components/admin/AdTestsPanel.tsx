/**
 * AdTestsPanel — 관리자 «광고 테스트» 조각들: 광고 카드 · 테스트 기록 · 메타 켬·끔 자동 기록.
 * [2026-10-13 편집장 «랜딩 A에 광고 B·C·D — 한눈에 · 끄고 켤 때 이유 다 추적, A/B 제대로»]
 * [2026-10-13 편집장 «어드민이 보기 어렵다»] 날짜로 묶던 비교 칸은 «지금 테스트»(`TestPanel`)·«테스트 비교»로 옮겼다 —
 * 여기는 그 두 화면이 같이 쓰는 조각만 둔다.
 */
import { useEffect, useRef, useState } from "react";
import type { AdColumn } from "@/lib/adFunnelCost";
import { costPer, type StageKey } from "@/lib/adFunnelCost";
import { landingMismatch, statusChanges, type TestCombo } from "@/lib/adTests";
import type { AdInfo } from "@/lib/metaAdsClient";
import {
  AD_TEST_KIND_LABEL, addAdTestLog, AdTestLogNotReadyError, fetchAdTestLog, removeAdTestLog,
  type AdTestKind, type AdTestLogRow,
} from "@/lib/adTestLogClient";

export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

const FORMAT_LABEL: Record<AdInfo["format"], string> = { video: "영상", image: "이미지", carousel: "여러 장", unknown: "소재 모름" };
/** 메타 상태 → 사람 말. 켜짐만 초록, 나머지는 회색. */
function statusLabel(s: string | null | undefined): { text: string; on: boolean } | null {
  if (!s) return null;
  if (s === "ACTIVE") return { text: "켜짐", on: true };
  if (/PAUSED/.test(s)) return { text: "꺼짐", on: false };
  if (/PENDING|IN_PROCESS|PREAPPROVED/.test(s)) return { text: "검토 중", on: false };
  if (/DISAPPROVED|WITH_ISSUES/.test(s)) return { text: "문제 있음", on: false };
  return { text: s.toLowerCase(), on: false };
}

/** 카드 막대 — 편집장이 집은 «cost per 동화책 · cost per 결제창»과 그 앞뒤. */
export const CARD_METRICS: { key: StageKey; label: string }[] = [
  { key: "visits", label: "방문 1명" },
  { key: "quick_ready", label: "동화책 1명" },
  { key: "paywall", label: "결제창 1명" },
  { key: "paid", label: "결제 1건" },
];

/** 같은 화면 카드끼리 같은 잣대 — 지표마다 가장 비싼 값. */
export function cardMax(combos: readonly TestCombo[]): Record<string, number> {
  const max: Record<string, number> = {};
  for (const m of CARD_METRICS) max[m.key] = Math.max(0, ...combos.map((c) => costPer(c.col, m.key) ?? 0));
  return max;
}

function CostBar({ value, max }: { value: number | null; max: number }) {
  if (value == null) return <span className="text-muted-foreground">— <span className="text-[10.5px]">(아직 0명)</span></span>;
  const w = max > 0 ? Math.max(3, (value / max) * 100) : 0;
  return (
    <span className="flex items-center gap-2">
      <span className="block h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full" style={{ width: `${w}%`, background: "hsl(var(--chart-1))" }} />
      </span>
      <b className="w-[5.5rem] shrink-0 text-right tabular-nums text-foreground">{won(value)}</b>
    </span>
  );
}

/** 광고 하나 — 썸네일·형식·상태·문구·캠페인 + 1명당 광고비 막대(방문 전엔 한 줄). */
export function AdCard({ combo, landing, max }: { combo: TestCombo & { pre?: number }; landing: string; max: Record<string, number> }) {
  const c = combo;
  const pre = combo.pre ?? 0;
  const st = statusLabel(c.col.info?.status);
  const mm = landingMismatch(landing, c.col.info);
  return (
    <div className="rounded-xl bg-muted/40 px-3 py-2.5">
      <div className="flex gap-3">
        {c.col.info?.thumb
          ? <img src={c.col.info.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
          : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-muted text-[10px] text-muted-foreground">{c.col.info ? FORMAT_LABEL[c.col.info.format] : "—"}</span>}
        <div className="min-w-0 flex-1 text-xs">
          <p className="flex flex-wrap items-center gap-1.5">
            <b className="text-foreground break-keep">{c.col.names[0] ?? c.creative}</b>
            {c.col.info && <span className="rounded bg-muted px-1.5 py-0.5 text-[10.5px] font-bold text-foreground">{FORMAT_LABEL[c.col.info.format]}</span>}
            {mm && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-700 dark:text-amber-300">링크가 지금 {mm}으로 가요 — 숫자 섞임</span>}
            {st && <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${st.on ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>{st.text}</span>}
          </p>
          {(c.col.info?.headline || c.col.info?.body) && (
            <p className="mt-0.5 line-clamp-2 break-keep text-muted-foreground">
              {c.col.info?.headline && <b className="font-bold text-foreground">{c.col.info.headline}</b>}
              {c.col.info?.headline && c.col.info?.body ? " — " : ""}{c.col.info?.body}
            </p>
          )}
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums break-keep">
            {[c.col.campaign, c.col.adset].filter(Boolean).join(" › ")}{c.col.src ? ` · 꼬리표 ${c.col.src}` : ""}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">광고비 <b className="text-foreground">{won(c.col.spend)}</b> · 메타 클릭 {c.col.counts.clicks} · 광고 방문 {c.col.counts.visits} · 결제 {c.col.counts.paid}건{pre > 0 ? ` · 검토·미리보기 방문 ${pre}(뺌)` : ""}</p>
        </div>
      </div>
      {/* 아직 들어온 사람이 없으면 막대 네 줄 대신 한 줄. */}
      {c.col.joined && c.col.counts.visits > 0 ? (
        <div className="mt-2 grid grid-cols-[4.5rem_1fr] items-center gap-x-2 gap-y-1 text-xs">
          {CARD_METRICS.map((m) => (
            <div key={m.key} className="contents">
              <span className="text-muted-foreground">{m.label}</span>
              <CostBar value={costPer(c.col, m.key)} max={max[m.key]} />
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground break-keep">
          {c.col.spend <= 0 ? `아직 광고비 0원 — 메타가 막 내보내기 시작했거나 검토 중이에요.${pre > 0 ? ` 그 사이 검토·미리보기 방문 ${pre}명은 숫자에서 뺐어요.` : ""}` : c.col.src ? `아직 «${c.col.src}» 꼬리표로 들어온 방문이 없어요.` : "링크에 꼬리표(?src=)가 없어 우리 숫자와 못 이어요."}
        </p>
      )}
    </div>
  );
}

/**
 * 메타 켬·끔 자동 기록 — 마지막 기록과 상태가 다르면 한 줄(source 'ai'). 세션에 한 번.
 * 「지금 테스트」가 첫 화면이라 거기서 부른다(지금 켜진 광고 상태는 어느 기간을 골라도 같다).
 */
let autoLoggedThisSession = false;
export function useAutoLogStatus(cols: readonly AdColumn[] | null) {
  const busy = useRef(false);
  useEffect(() => {
    if (autoLoggedThisSession || busy.current || !cols || cols.length === 0) return;
    busy.current = true;
    void (async () => {
      try {
        const log = await fetchAdTestLog();
        /* [2026-10-13 편집장 «같은 게 너무 많아 복잡하다»] 처음 보는 광고가 이미 꺼져 있으면 적지 않는다 — 옛 광고마다 «꺼져 있어요»가 쌓였다. */
        const changes = statusChanges(cols, log).filter((ch) => !(ch.first && ch.kind === "ad_off"));
        for (const ch of changes) {
          const reason = ch.first
            ? `메타 상태 처음 확인 — ${ch.kind === "ad_on" ? "켜져 있어요" : "꺼져 있어요"} (자동 기록)`
            : `메타에서 ${ch.kind === "ad_on" ? "켜진" : "꺼진"} 걸 확인했어요 (자동 기록 · 바뀐 시각은 이 기록 언저리) — 이유는 «메모»로 남겨 주세요`;
          await addAdTestLog({ at: new Date().toISOString(), kind: ch.kind, target: ch.target, reason, source: "ai" });
        }
        autoLoggedThisSession = true;
      } catch { /* 기록 표가 없거나 권한 문제 — 화면은 그대로 둔다(테스트 기록 칸이 안내한다) */ }
      finally { busy.current = false; }
    })();
  }, [cols]);
}

function fmtAt(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}

/** datetime-local 기본값 — 지금(한국 시각). */
function nowLocal() {
  const d = new Date(Date.now() + 9 * 3600_000);
  return d.toISOString().slice(0, 16);
}

/** 자동 기록 중 «처음 보니 이미 꺼져 있던 옛 광고» 줄 — 정보가 없어 화면에서 숨긴다(표엔 남아 있다). */
const isNoise = (r: AdTestLogRow) => r.source === "ai" && r.kind === "ad_off" && r.reason.startsWith("메타 상태 처음 확인");

/** 테스트 기록 — 광고를 켜고 끈 이유, 랜딩·소재를 바꾼 이유. */
export function AdTestLog() {
  const [log, setLog] = useState<AdTestLogRow[] | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState<{ at: string; kind: AdTestKind; target: string; reason: string }>({ at: nowLocal(), kind: "note", target: "", reason: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAdTestLog().then(setLog).catch((e) => {
      if (e instanceof AdTestLogNotReadyError) setNotReady(true); else setErr(String(e?.message ?? e));
      setLog([]);
    });
  }, []);

  const submit = async () => {
    if (!form.target.trim() || !form.reason.trim()) return;
    setSaving(true); setErr(null);
    try {
      const row = await addAdTestLog({ ...form, at: new Date(`${form.at}:00+09:00`).toISOString() });
      setLog((l) => [row, ...(l ?? [])].sort((a, b) => b.at.localeCompare(a.at)));
      setForm((f) => ({ ...f, target: "", reason: "", at: nowLocal() }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setSaving(false); }
  };

  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-sm font-bold text-foreground">테스트 기록 <span className="font-normal text-muted-foreground">· 광고를 켜고 끈 이유, 랜딩·소재를 바꾼 이유</span></p>
      {notReady ? (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground break-keep">기록 표가 아직 없어요 — Claude가 준 SQL(<code>20261013010000_ad_test_log.sql</code>)을 Supabase SQL 창에 붙여넣어 주세요.</p>
      ) : (
        <>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-bold text-primary">+ 기록 남기기</summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-[9.5rem_7rem_1fr]">
              <input type="datetime-local" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs" aria-label="언제" />
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as AdTestKind })} className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs" aria-label="무엇을">
                {(Object.keys(AD_TEST_KIND_LABEL) as AdTestKind[]).map((k) => <option key={k} value={k}>{AD_TEST_KIND_LABEL[k]}</option>)}
              </select>
              <input value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} placeholder="광고 꼬리표 또는 랜딩 (예: t9a, L10)" maxLength={120} className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs" />
            </div>
            <div className="mt-2 flex gap-2">
              <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} placeholder="왜 — 예: 클릭 1명 900원인데 결제창 0명" maxLength={500} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-xs" />
              <button type="button" onClick={() => void submit()} disabled={saving || !form.target.trim() || !form.reason.trim()} className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">적기</button>
            </div>
          </details>
          {err && <p className="mt-1.5 text-xs text-destructive">{err}</p>}
          <ul className="mt-2 divide-y divide-border">
            {(log ?? []).filter((r) => !isNoise(r)).map((r) => (
              <li key={r.id} className="flex items-start gap-2 py-2 text-xs">
                <span className="w-[5.8rem] shrink-0 tabular-nums text-muted-foreground">{fmtAt(r.at)}</span>
                <span className={`shrink-0 rounded px-1.5 py-0.5 font-bold ${r.kind === "ad_off" ? "bg-destructive/10 text-destructive" : r.kind === "ad_on" ? "bg-primary/10 text-primary" : "bg-muted text-foreground"}`}>{AD_TEST_KIND_LABEL[r.kind]}</span>
                <span className="min-w-0 flex-1 break-keep leading-relaxed text-foreground"><b>{r.target}</b> — {r.reason}{r.source === "ai" && <span className="text-muted-foreground"> (자동·Claude)</span>}</span>
                <button type="button" onClick={() => { if (window.confirm("이 기록을 지울까요?")) void removeAdTestLog(r.id).then(() => setLog((l) => (l ?? []).filter((x) => x.id !== r.id))).catch((e) => setErr(String(e?.message ?? e))); }} className="shrink-0 text-muted-foreground hover:text-foreground" aria-label="지우기">×</button>
              </li>
            ))}
            {log && log.length === 0 && <li className="py-2 text-xs text-muted-foreground">아직 기록이 없어요.</li>}
            {log == null && <li className="py-2 text-xs text-muted-foreground">불러오는 중…</li>}
          </ul>
        </>
      )}
    </div>
  );
}
