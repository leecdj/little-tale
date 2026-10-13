/**
 * AdTestsPanel — 관리자 «광고» 맨 위: ① 랜딩 × 광고 조합 비교 차트 ② 테스트 기록(켬·끔·바꿈과 이유).
 * [2026-10-13 편집장 «랜딩 A에 광고 B·C·D — 차트로 한눈에 · 끄고 켤 때 이유 다 추적, A/B 제대로»]
 * 조합 = 광고 하나(이름 규칙 `L7 · 소재 · 꼬리표` — `adTests.ts`). 막대는 지표마다 같은 잣대(짧을수록 싸다).
 */
import { useEffect, useRef, useState } from "react";
import type { MetaAdRow } from "@/lib/metaAdsClient";
import type { SourceFunnelRow } from "@/lib/sourceFunnel";
import { buildAdColumns, costPer, type StageKey } from "@/lib/adFunnelCost";
import { groupByLanding, LANDING_VERSIONS, CURRENT_LANDING, landingLabel, isLiveStatus, landingMismatch, liveSummary, statusChanges, type TestCombo } from "@/lib/adTests";
import type { AdInfo } from "@/lib/metaAdsClient";
import {
  AD_TEST_KIND_LABEL, addAdTestLog, AdTestLogNotReadyError, fetchAdTestLog, removeAdTestLog,
  type AdTestKind, type AdTestLogRow,
} from "@/lib/adTestLogClient";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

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

/** 비교할 지표 — 편집장이 집은 «cost per 동화책 · cost per 결제창»과 그 앞뒤. */
const METRICS: { key: StageKey; label: string }[] = [
  { key: "visits", label: "방문 1명" },
  { key: "quick_ready", label: "동화책 1명" },
  { key: "paywall", label: "결제창 1명" },
  { key: "paid", label: "결제 1명" },
];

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

function fmtAt(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}

/** datetime-local 기본값 — 지금(한국 시각). */
function nowLocal() {
  const d = new Date(Date.now() + 9 * 3600_000);
  return d.toISOString().slice(0, 16);
}

export function AdTestsPanel({ meta, sources }: { meta: MetaAdRow[] | null; sources: SourceFunnelRow[] }) {
  const cols = meta ? buildAdColumns(meta, sources) : [];
  const groups = groupByLanding(cols);
  const allCombos = groups.flatMap((g) => g.combos);
  /* [2026-10-13 편집장 «옛 광고·새 광고가 섞여 한눈에 안 보인다»] 켜진(·검토 중) 광고만 펼치고, 나머지는 «지난 테스트»로 접는다. */
  const isLive = (c: TestCombo) => isLiveStatus(c.col.info?.status);
  const liveGroups = groups.map((g) => ({ ...g, combos: g.combos.filter(isLive) })).filter((g) => g.combos.length > 0);
  const pastGroups = groups.map((g) => ({ ...g, combos: g.combos.filter((c) => !isLive(c)) })).filter((g) => g.combos.length > 0);
  const pastCount = pastGroups.reduce((a, g) => a + g.combos.length, 0);
  const sum = liveSummary(cols);
  const max: Record<string, number> = {};
  for (const m of METRICS) max[m.key] = Math.max(0, ...allCombos.map((c) => costPer(c.col, m.key) ?? 0));

  const [log, setLog] = useState<AdTestLogRow[] | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState<{ at: string; kind: AdTestKind; target: string; reason: string }>({ at: nowLocal(), kind: "ad_off", target: "", reason: "" });
  const [saving, setSaving] = useState(false);

  /* 메타 켬·끔 자동 기록 — 마지막 기록과 상태가 다르면 한 줄(source 'ai'). 화면을 열 때 한 번. */
  const autoLogged = useRef(false);
  useEffect(() => {
    if (autoLogged.current || !meta || log == null || notReady) return;
    autoLogged.current = true;
    const changes = statusChanges(cols, log);
    if (changes.length === 0) return;
    void (async () => {
      const added: AdTestLogRow[] = [];
      for (const ch of changes) {
        const reason = ch.first
          ? `메타 상태 처음 확인 — ${ch.kind === "ad_on" ? "켜져 있어요" : "꺼져 있어요"} (자동 기록)`
          : `메타에서 ${ch.kind === "ad_on" ? "켜진" : "꺼진"} 걸 확인했어요 (자동 기록 · 바뀐 시각은 이 기록 언저리) — 이유는 «메모»로 남겨 주세요`;
        try { added.push(await addAdTestLog({ at: new Date().toISOString(), kind: ch.kind, target: ch.target, reason, source: "ai" })); }
        catch (e) { setErr(e instanceof Error ? e.message : String(e)); break; }
      }
      if (added.length) setLog((l) => [...added, ...(l ?? [])].sort((a, b) => b.at.localeCompare(a.at)));
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, log, notReady]);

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

  const renderGroups = (gs: typeof groups) => (
          <div className="mt-3 space-y-4">
            {gs.map((g) => {
              const lv = LANDING_VERSIONS.find((v) => v.id === g.landing);
              return (
                <div key={g.landing}>
                  <p className="text-xs font-bold text-foreground">
                    {landingLabel(g.landing)} <span className="font-normal text-muted-foreground">({g.landing}{g.landing === CURRENT_LANDING ? " · 지금 기본 랜딩" : ""})</span>
                    <span className="block font-normal text-muted-foreground break-keep">{lv ? lv.note : g.landing.startsWith("L?") ? "어느 랜딩으로 가는지 모르는 광고 — 이름에 L번호를 넣어 주세요" : ""}</span>
                  </p>
                  <div className="mt-2 space-y-2.5">
                    {g.combos.map((c) => (
                      <div key={c.col.key} className="rounded-xl bg-muted/40 px-3 py-2.5">
                        {/* [2026-10-13 편집장 «광고 제목만 봐선 무슨 광고인지 모른다 — 광고 종류·랜딩·소재가 한눈에»] */}
                        <div className="flex gap-3">
                          {c.col.info?.thumb
                            ? <img src={c.col.info.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                            : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-muted text-[10px] text-muted-foreground">{c.col.info ? FORMAT_LABEL[c.col.info.format] : "—"}</span>}
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="flex flex-wrap items-center gap-1.5">
                              <b className="text-foreground break-keep">{c.col.names[0] ?? c.creative}</b>
                              {c.col.info && <span className="rounded bg-muted px-1.5 py-0.5 text-[10.5px] font-bold text-foreground">{FORMAT_LABEL[c.col.info.format]}</span>}
                              {(() => { const mm = landingMismatch(g.landing, c.col.info); return mm && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-700 dark:text-amber-300">링크가 지금 {mm}으로 가요 — 숫자 섞임</span>; })()}
                              {(() => { const st = statusLabel(c.col.info?.status); return st && <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${st.on ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>{st.text}</span>; })()}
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
                            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">광고비 <b className="text-foreground">{won(c.col.spend)}</b> · 클릭 {c.col.counts.clicks} · 방문 {c.col.counts.visits} · 결제 {c.col.counts.paid}</p>
                          </div>
                        </div>
                        {/* 아직 들어온 사람이 없으면 막대 네 줄 대신 한 줄. */}
                        {c.col.joined && c.col.counts.visits > 0 ? (
                          <div className="mt-2 grid grid-cols-[4.5rem_1fr] items-center gap-x-2 gap-y-1 text-xs">
                            {METRICS.map((m) => (
                              <div key={m.key} className="contents">
                                <span className="text-muted-foreground">{m.label}</span>
                                <CostBar value={costPer(c.col, m.key)} max={max[m.key]} />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-muted-foreground break-keep">
                            {c.col.spend <= 0 ? "아직 광고비 0원 — 메타가 막 내보내기 시작했거나 검토 중이에요." : c.col.src ? `아직 «${c.col.src}» 꼬리표로 들어온 방문이 없어요.` : "링크에 꼬리표(?src=)가 없어 우리 숫자와 못 이어요."}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
  );

  return (
    <div className="space-y-4">
      {/* ① 지금 진행 중 — 지금 기본 랜딩 · 켜진 광고 합계 */}
      <div className="rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3">
        <p className="text-sm font-bold text-foreground">지금 진행 중 <span className="font-normal text-muted-foreground">· 기본 랜딩 {landingLabel(CURRENT_LANDING)} ({CURRENT_LANDING}) · 켜진 광고 {sum.ads}개</span></p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["광고비", won(sum.spend)], ["방문", `${sum.visits}명`], ["결제창 1명당", sum.perPaywall == null ? `— (${sum.paywall}명)` : won(sum.perPaywall)], ["결제 1명당", sum.perPaid == null ? `— (${sum.paid}명)` : won(sum.perPaid)]].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-card px-3 py-2"><span className="block text-[11px] text-muted-foreground">{k}</span><b className="text-base tabular-nums text-foreground">{v}</b></div>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground break-keep">위 고른 기간 안, 지금 켜진 광고만 합친 숫자예요.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card px-4 py-3">
        <p className="text-sm font-bold text-foreground">랜딩 × 광고 비교 <span className="font-normal text-muted-foreground">· 1명 데려오는 데 든 광고비(막대 짧을수록 쌈)</span></p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground break-keep">
          어느 랜딩인지는 광고 이름의 L번호로 읽어요. 링크에 <code>?lp=a</code>가 없으면 지금 기본 랜딩({CURRENT_LANDING})으로 가요 — 이름과 다르면 노란 경고가 떠요. 랜딩이나 소재를 바꾸면 광고를 <b className="text-foreground">복제해 새 이름</b>으로 — 그래야 숫자가 섞이지 않아요.
        </p>
        {groups.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{meta ? "이 구간에 돈을 쓴 광고가 없어요." : "메타 숫자를 불러오는 중…"}</p>
        ) : (
          <>
            {liveGroups.length > 0 ? renderGroups(liveGroups) : <p className="mt-3 text-sm text-muted-foreground">지금 켜진 광고가 없어요.</p>}
            {pastCount > 0 && (
              <details className="mt-4 rounded-xl border border-border px-3 py-2">
                <summary className="cursor-pointer text-xs font-bold text-foreground">지난 테스트 {pastCount}개 <span className="font-normal text-muted-foreground">· 꺼진 광고 — 숫자는 그대로 남아 있어요</span></summary>
                {renderGroups(pastGroups)}
              </details>
            )}
          </>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card px-4 py-3">
        <p className="text-sm font-bold text-foreground">테스트 기록 <span className="font-normal text-muted-foreground">· 광고를 켜고 끈 이유, 랜딩·소재를 바꾼 이유</span></p>
        {notReady ? (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground break-keep">기록 표가 아직 없어요 — Claude가 준 SQL(<code>20261013010000_ad_test_log.sql</code>)을 Supabase SQL 창에 붙여넣어 주세요.</p>
        ) : (
          <>
            <div className="mt-3 grid gap-2 sm:grid-cols-[9.5rem_7rem_1fr]">
              <input type="datetime-local" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs" aria-label="언제" />
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as AdTestKind })} className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs" aria-label="무엇을">
                {(Object.keys(AD_TEST_KIND_LABEL) as AdTestKind[]).map((k) => <option key={k} value={k}>{AD_TEST_KIND_LABEL[k]}</option>)}
              </select>
              <input value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} placeholder="광고 이름·꼬리표 또는 랜딩 버전 (예: t6m, L8)" maxLength={120} className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs" />
            </div>
            <div className="mt-2 flex gap-2">
              <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} placeholder="왜 — 예: 클릭 1명 900원인데 결제창 0명" maxLength={500} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-xs" />
              <button type="button" onClick={() => void submit()} disabled={saving || !form.target.trim() || !form.reason.trim()} className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">적기</button>
            </div>
            {err && <p className="mt-1.5 text-xs text-destructive">{err}</p>}
            <ul className="mt-3 divide-y divide-border">
              {(log ?? []).map((r) => (
                <li key={r.id} className="flex items-start gap-2 py-2 text-xs">
                  <span className="w-[5.8rem] shrink-0 tabular-nums text-muted-foreground">{fmtAt(r.at)}</span>
                  <span className={`shrink-0 rounded px-1.5 py-0.5 font-bold ${r.kind === "ad_off" ? "bg-destructive/10 text-destructive" : r.kind === "ad_on" ? "bg-primary/10 text-primary" : "bg-muted text-foreground"}`}>{AD_TEST_KIND_LABEL[r.kind]}</span>
                  <span className="min-w-0 flex-1 break-keep leading-relaxed text-foreground"><b>{r.target}</b> — {r.reason}{r.source === "ai" && <span className="text-muted-foreground"> (Claude)</span>}</span>
                  <button type="button" onClick={() => { if (confirm("이 기록을 지울까요?")) void removeAdTestLog(r.id).then(() => setLog((l) => (l ?? []).filter((x) => x.id !== r.id))).catch((e) => setErr(String(e?.message ?? e))); }} className="shrink-0 text-muted-foreground hover:text-foreground" aria-label="지우기">×</button>
                </li>
              ))}
              {log && log.length === 0 && <li className="py-2 text-xs text-muted-foreground">아직 기록이 없어요.</li>}
              {log == null && <li className="py-2 text-xs text-muted-foreground">불러오는 중…</li>}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
