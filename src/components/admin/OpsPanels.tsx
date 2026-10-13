/**
 * OpsPanels — 관리자 «단계 상세»·«매출·수익» 탭. 핵심만, 지표 사전(`metricDefs.ts`) 이름·«?»로.
 * [2026-10-11 편집장 «매출·수익과 단계 상세가 너무 복잡하고 지저분 — 지표 정의해서 핵심만»]
 *
 * 다른 탭과 숫자가 겹치지 않게 했다:
 * - 방문 → ★1~★4 → 결제의 흐름은 «고객 여정», 광고별 숫자는 «광고 성과», 날마다 추이는 «개요»가 원본이다.
 * - «단계 상세» = 랜딩에서의 관심(머묾·샘플) · 15분 챗 질문별 남은 비율 · 챗 속 게임 · 테마별 성과.
 * - «매출·수익» = 구매자(평균·구매자·재구매·1인당) · 입소문 · 가입. 매출·결제 건수는 «개요»가 원본이라 여기 다시 두지 않는다.
 */
import { MetricLabel } from "@/components/admin/InfoTip";
import type { MetricId } from "@/lib/metricDefs";
import type { FunnelStageRow } from "@/lib/funnelChain";
import type { ExperimentRow, GameFunnel, KpiSummary, QuestionRow, ThemeRow, UnitEconomics, UserStats, ViralStats } from "@/lib/adminDashboard";
import { experimentVerdict, type Experiment } from "@/lib/experiments";

/** [2026-10-11] 첫 화면 제목 실험 — 실험 시작일부터의 군별 숫자. */
export interface HeadlineTest { exp: Experiment; rows: ExperimentRow[] }

/** 군마다 «방문 → ★4까지». 판정은 `experimentVerdict`(군당 30명 전엔 «아직 몰라요») — 화면이 따로 승자를 정하지 않는다. */
function HeadlineBlock({ test }: { test: HeadlineTest }) {
  const rows = test.exp.arms.map((a) => {
    const r = test.rows.find((x) => x.variant === a.key);
    return { key: a.key, label: a.label, visits: Number(r?.visits ?? 0), starts: Number(r?.starts ?? 0) };
  });
  const v = experimentVerdict(rows.map((r) => ({ arm: r.key, exposed: r.visits, converted: r.starts })));
  const verdict = v.kind === "winner"
    ? `${v.arm === "t1" ? "1안" : "2안"}이 앞서요 (+${v.liftPct}% · 확신 ${v.confidence}%)`
    : v.kind === "no_difference" ? "두 안의 차이가 아직 우연 수준이에요" : "아직 몰라요 — 안마다 ★4까지 간 사람이 30명은 모여야 판정해요";
  return (
    <Block title="⓪ 첫 화면 제목 시험" desc={`방문한 사람을 반반 나눠 제목을 다르게 보여 줘요. ${test.exp.startsOn}부터 센 숫자예요(위 기간 선택과 무관).`}>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {rows.map((r, i) => (
          <div key={r.key} className="flex flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
            <span className="text-xs font-bold text-muted-foreground">{i + 1}안</span>
            <span className="text-sm text-foreground break-keep">{r.label}</span>
            <span className="text-[24px] font-bold leading-none tabular-nums text-foreground">{ratePct(r.starts, r.visits) ?? "—"}%</span>
            <span className="text-[11px] text-muted-foreground">방문 {num(r.visits)}명 중 ★4까지 {num(r.starts)}명</span>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground break-keep">{verdict}</p>
    </Block>
  );
}
import { countsOf, ratePct } from "@/lib/journeyModel";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const num = (n: number) => n.toLocaleString("ko-KR");
const pctText = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : `${v}%`);

function Stat({ id, value, sub, tone }: { id: MetricId; value: string; sub?: string; tone?: "warn" }) {
  return (
    <div className="flex min-h-[96px] flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
      <MetricLabel id={id} className="text-xs text-muted-foreground" />
      <span className={`text-[24px] font-bold leading-none tabular-nums ${tone === "warn" ? "text-destructive" : "text-foreground"}`}>{value}</span>
      {sub && <span className="mt-auto text-[11px] leading-snug text-muted-foreground break-keep">{sub}</span>}
    </div>
  );
}

function Block({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <div>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        {desc && <p className="text-xs text-muted-foreground break-keep">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

/** 가로 막대 한 줄 — 이름 · 막대 · 값(막대 밖 글자). */
function BarRow({ name, value, max, label, color, strong }: { name: string; value: number; max: number; label: string; color: string; strong?: boolean }) {
  const w = max > 0 && value > 0 ? Math.max(1.5, (value / max) * 100) : 0;
  return (
    <li className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 text-xs">
      <span className={`truncate ${strong ? "font-bold text-destructive" : "text-muted-foreground"}`}>{name}</span>
      <span className="block h-2.5 overflow-hidden rounded-full bg-muted">
        {w > 0 && <span className="block h-full rounded-full" style={{ width: `${w}%`, background: color }} />}
      </span>
      <span className="tabular-nums text-foreground">{label}</span>
    </li>
  );
}

export function FunnelDetailPanel({
  funnel, questions, game, themes, kpi, headline, part = "all",
}: {
  funnel: FunnelStageRow[]; questions: QuestionRow[]; game: GameFunnel | null; themes: ThemeRow[]; kpi: KpiSummary | null;
  headline?: HeadlineTest | null;
  /** [2026-10-13] «손님 흐름» = landing(⓪①) · «제품 반응» = product(②③④). */
  part?: "all" | "landing" | "product";
}) {
  const showLanding = part !== "product";
  const showProduct = part !== "landing";
  const c = countsOf(funnel);
  const visits = c.landing_view ?? 0;
  /* 질문별 남은 비율 — 가장 크게 떨어진 질문을 표시(앞 질문 대비). */
  const qs = [...questions].sort((a, b) => a.q - b.q);
  let worstQ: number | null = null; let worstDrop = 0;
  for (let i = 1; i < qs.length; i++) {
    const a = qs[i - 1].remaining_pct ?? 0, b = qs[i].remaining_pct ?? 0;
    if (a - b > worstDrop) { worstDrop = a - b; worstQ = qs[i].q; }
  }
  const touch = game && game.started > 0 ? ratePct(game.first_input, game.started) : null;
  const clear = game && game.started > 0 ? ratePct(game.cleared, game.started) : null;
  const themeRows = [...themes].sort((a, b) => b.started - a.started);
  const maxStarted = Math.max(0, ...themeRows.map((t) => t.started));

  return (
    <div className="space-y-7">
      {showLanding && headline && <HeadlineBlock test={headline} />}
      {/* [2026-10-12 편집장 «어디서 그만 읽는지 admin에서 보고 싶다»] 랜딩 칸 순서대로 «여기까지 내려온 사람». 10/12 22시부터 셈. */}
      {showLanding && <Block title="⓪ 랜딩을 어디까지 읽나" desc="방문한 사람 중 그 칸이 화면에 들어온 사람이에요(한 창 = 1명). 막대가 뚝 떨어지는 칸에서 많이 나가요.">
        {(() => {
          const rows = [
            { k: "landing_view", n: "첫 화면" },
            /* [2026-10-13] 새 랜딩(L10) 순서·이름 — 같은 계측 이름을 L10 칸에 다시 붙였다(problem = 책이 읽어 줘요, how = 테마 질문). */
            { k: "landing_seen_problem", n: "책이 읽어 줘요" },
            { k: "landing_seen_how", n: "테마별 질문" },
            { k: "landing_seen_ways", n: "1분·15분 두 방법" },
            { k: "landing_seen_samples", n: "샘플 책" },
            { k: "landing_seen_price", n: "가격·자주 묻는 질문" },
            { k: "landing_cta_clicked", n: "버튼 누름" },
          ];
          const base = c.landing_view ?? 0;
          return (
            <ul className="space-y-1.5">
              {rows.map((r) => {
                const v = c[r.k] ?? 0;
                return <BarRow key={r.k} name={r.n} value={v} max={base} label={`${num(v)}명 · ${ratePct(v, base) ?? "—"}%`} color="hsl(var(--chart-2))" />;
              })}
            </ul>
          );
        })()}
      </Block>}

      {showLanding && <Block title="① 랜딩에서 관심을 보였나" desc="방문한 사람이 바로 나갔는지, 샘플 책까지 봤는지예요.">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat id="engaged" value={`${num(c.landing_engaged ?? 0)}명`} sub={`방문의 ${ratePct(c.landing_engaged ?? 0, visits) ?? "—"}%`} />
          <Stat id="demoOpened" value={`${num(c.demo_opened ?? 0)}명`} sub={`방문의 ${ratePct(c.demo_opened ?? 0, visits) ?? "—"}%`} />
          <Stat id="demoRead" value={`${num(c.demo_read ?? 0)}명`} sub={`연 사람의 ${ratePct(c.demo_read ?? 0, c.demo_opened ?? 0) ?? "—"}%`} />
          <Stat id="demoToStart" value={`${num(c.demo_then_start ?? 0)}명`} sub={`읽은 사람의 ${ratePct(c.demo_then_start ?? 0, c.demo_read ?? 0) ?? "—"}%`} />
        </div>
      </Block>}

      {showProduct && <>
      <Block title="② 15분 챗 — 몇 번째 질문까지 남나" desc="첫 질문을 100으로 놓은 남은 비율이에요. 빨간 질문이 가장 많이 빠진 곳이에요.">
        <div className="flex items-center gap-1 text-xs text-muted-foreground"><MetricLabel id="chatRetention" /></div>
        {qs.length === 0
          ? <p className="text-sm text-muted-foreground">이 구간에 15분 챗 답이 없어요.</p>
          : (
            <ul className="space-y-1.5">
              {qs.map((q) => (
                <BarRow key={q.q} name={`질문 ${q.q}`} value={q.remaining_pct ?? 0} max={100}
                  label={`${pctText(q.remaining_pct)} · 답 ${num(q.answers)}`} color="hsl(var(--chart-4))" strong={q.q === worstQ} />
              ))}
            </ul>
          )}
        <p className="text-[11px] text-muted-foreground break-keep">답한 «횟수»로 세요(다시 시도도 한 번 더 셈) — 사람 수인 다른 칸과 섞지 않아요.</p>
      </Block>

      <Block title="③ 챗 속 게임" desc="15분 챗 중간에 뜨는 짧은 게임이에요.">
        {game && game.started > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Stat id="gameTouch" value={pctText(touch)} sub={`게임 ${num(game.started)}번 뜸 중 ${num(game.first_input)}번`} />
            <div className="flex min-h-[96px] flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
              <span className="text-xs text-muted-foreground">끝까지 놂</span>
              <span className="text-[24px] font-bold leading-none tabular-nums text-foreground">{pctText(clear)}</span>
              <span className="mt-auto text-[11px] text-muted-foreground">{num(game.cleared)}번</span>
            </div>
            <div className="flex min-h-[96px] flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
              <span className="text-xs text-muted-foreground">아이가 건너뜀</span>
              <span className="text-[24px] font-bold leading-none tabular-nums text-foreground">{num(game.skipped)}</span>
              <span className="mt-auto text-[11px] text-muted-foreground">책은 그대로 이어져요</span>
            </div>
            <div className="flex min-h-[96px] flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
              <span className="text-xs text-muted-foreground">고장으로 건너뜀</span>
              <span className={`text-[24px] font-bold leading-none tabular-nums ${game.error_skipped > 0 ? "text-destructive" : "text-foreground"}`}>{num(game.error_skipped)}</span>
              <span className="mt-auto text-[11px] text-muted-foreground">{game.error_skipped > 0 ? "우리 쪽 문제 — 고칠 것" : "문제 없음"}</span>
            </div>
          </div>
        ) : <p className="text-sm text-muted-foreground">이 구간에 게임이 뜬 적이 없어요.</p>}
      </Block>

      <Block title="④ 어떤 이야기(테마)가 팔리나" desc="테마별로 시작한 책 · 만들기를 끝까지 한 비율(무료 장까지 포함) · 결제예요.">
        {themeRows.length === 0 ? <p className="text-sm text-muted-foreground">이 구간에 만든 책이 없어요.</p> : (
          <ul className="space-y-1.5">
            {themeRows.map((t) => (
              <BarRow key={t.theme} name={t.theme} value={t.started} max={maxStarted}
                label={`시작 ${num(t.started)} · 끝까지 만듦 ${pctText(t.completion_rate)} · 결제 ${num(t.paid)}`} color="hsl(var(--chart-3))" />
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat id="inProgress" value={`${num(kpi?.stories?.in_progress ?? 0)}권`} sub="이어하기를 기다리는 책" />
        </div>
      </Block>
      </>}
    </div>
  );
}

export function RevenuePanel({
  kpi, unit, viral, users,
}: {
  kpi: KpiSummary | null; unit: UnitEconomics | null; viral: ViralStats | null; users: UserStats | null;
}) {
  const paid = kpi?.payment?.confirmed ?? 0;
  const revenue = kpi?.payment?.revenue ?? 0;
  const usersOk = users && users.available !== false;
  return (
    <div className="space-y-7">
      <Block title="① 구매자" desc="매출·결제 건수는 «개요»가 원본이에요. 여기는 «누가, 다시 사나»예요 — 최근 90일 구매자 기준.">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
          <Stat id="aov" value={paid > 0 ? won(revenue / paid) : "—"} sub="고른 구간" />
          <Stat id="buyers" value={`${num(unit?.buyers ?? 0)}명`} sub="최근 90일" />
          <Stat id="repeatRate" value={pctText(unit?.repeat_rate)} sub={`2번 이상 산 사람 ${num(unit?.repeat_buyers ?? 0)}명`} />
          <Stat id="ltv" value={won(unit?.ltv_krw ?? 0)} sub="최근 90일" />
        </div>
      </Block>

      <Block title="② 입소문" desc="산 사람이 가족에게 공유하고, 그 링크로 새 손님이 오는지예요. 광고비 0원 손님이에요.">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
          <Stat id="shareRate" value={pctText(viral?.share_rate)} sub={`결제 ${num(viral?.payments ?? 0)}건 중 공유 ${num(viral?.shares ?? 0)}건`} />
          <div className="flex min-h-[96px] flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
            <span className="text-xs text-muted-foreground">공유 링크 열림</span>
            <span className="text-[24px] font-bold leading-none tabular-nums text-foreground">{num(viral?.views ?? 0)}번</span>
            <span className="mt-auto text-[11px] text-muted-foreground">링크 1개당 {viral?.views_per_share ?? "—"}번</span>
          </div>
          <Stat id="referredVisits" value={`${num(viral?.referred_visits ?? 0)}명`} sub={`그중 결제 ${num(viral?.referred_payments ?? 0)}건`} />
        </div>
      </Block>

      <Block title="③ 가입" desc="로그인은 결제(또는 책장 저장) 때 해요 — 가입은 «사려고 마음먹은 사람» 수에 가까워요.">
        {usersOk ? (
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
            <Stat id="signups" value={`${num(users!.signups)}명`} sub={`앞 구간 ${num(users!.signups_prev)}명`} />
            <div className="flex min-h-[96px] flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3.5">
              <span className="text-xs text-muted-foreground">전체 가입자</span>
              <span className="text-[24px] font-bold leading-none tabular-nums text-foreground">{num(users!.total_real)}명</span>
              <span className="mt-auto text-[11px] text-muted-foreground">운영자 빼고 지금까지</span>
            </div>
          </div>
        ) : <p className="text-sm text-muted-foreground">가입 숫자를 읽지 못했어요(0명이 아니라 «못 읽음»).</p>}
      </Block>
    </div>
  );
}
