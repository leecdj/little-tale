/**
 * JourneyFlow — 관리자 «손님 여정» 흐름도(위 → 아래). 숫자는 `journeyModel.ts`(순수)가 만든다.
 *
 * [2026-10-11 편집장 «랜딩에서 1·15를 어떻게 고르는지 · 들어와서 언제 이탈하는지 · 거기서도 1·15 갈림길 · 시각적으로 한눈에»]
 * - 막대 폭 = 사람 수(방문 기준 선형). 작아도 숫자를 옆에 적는다 — 길이만 보고 추측하게 두지 않는다.
 * - 칸 사이에 «그만둔 비율». 가장 큰 구멍은 위험 색 + «가장 큰 구멍» 글자(색만으로 말하지 않는다).
 * - ★3에서 1분·15분 두 갈래로 나뉘었다가 결제창에서 다시 만난다(결제 원장엔 길 구분이 없다 — 아래 안내).
 * - 색: 공통 단계 = 금(중간 단계), 1분 = 스카이, 15분 = 세이지, 결제 = 코랄(돈). 글자는 글자 토큰.
 */
import { Fragment, useMemo } from "react";
import {
  countsOf, entrySplit, stepsOf, worstDrop, dropPct, ratePct,
  SHARED_STEPS, QUICK_LANE, TOGETHER_LANE, MERGED_STEPS,
  FREE_BOOK_LANE, SECOND_BOOK_LANE, PAID_STEPS, FREE_BOOK_BROKEN_PROMISE, type JourneyStep,
} from "@/lib/journeyModel";
import type { FunnelStageRow } from "@/lib/funnelChain";
import { InfoTip } from "@/components/admin/InfoTip";

const W = 700;          // viewBox 폭
const ROW = 64;         // 단계 사이 세로 간격
const BAR_H = 14;       // 막대 두께
const MAX_BAR = 300;    // 방문 막대 폭
const LANE_X = { quick: 150, together: 440 } as const;
const CENTER = W / 2 - 10;

const COLOR = {
  shared: "hsl(var(--chart-4))",
  quick: "hsl(var(--chart-2))",
  together: "hsl(var(--chart-3))",
  pay: "hsl(var(--chart-1))",
} as const;

function n(v: number) { return v.toLocaleString("ko-KR"); }

export function JourneyFlow({ rows }: { rows: FunnelStageRow[] }) {
  const c = useMemo(() => countsOf(rows), [rows]);
  const shared = stepsOf(c, SHARED_STEPS);
  const quick = stepsOf(c, QUICK_LANE);
  const together = stepsOf(c, TOGETHER_LANE);
  const merged = stepsOf(c, MERGED_STEPS);
  const freeLane = stepsOf(c, FREE_BOOK_LANE);
  const paidLane = stepsOf(c, PAID_STEPS);
  const secondLane = stepsOf(c, SECOND_BOOK_LANE);
  const brokenPromise = c[FREE_BOOK_BROKEN_PROMISE] ?? 0;
  const visits = Math.max(1, shared[0].value);
  const scale = (v: number) => (v <= 0 ? 0 : Math.max(3, (v / visits) * MAX_BAR));

  /* 가장 큰 구멍은 공통 구간에서만 고른다 — 두 길·합쳐진 칸은 분모가 달라 한 줄로 비교하면 거짓이 된다. */
  const worst = worstDrop(shared);
  const entry = entrySplit(c);

  type Bar = { key: string; label: string; value: number; cx: number; y: number; color: string; base: number | null; worstHere: boolean; shareOf?: { label: string; of: number; merged?: boolean } };
  const bars: Bar[] = [];
  shared.forEach((s, i) => bars.push({
    key: s.key, label: s.label, value: s.value, cx: CENTER, y: 20 + i * ROW, color: COLOR.shared,
    base: i === 0 ? null : shared[i - 1].value, worstHere: !!worst && worst.to === s.key,
  }));
  const laneTop = 20 + shared.length * ROW + 10;
  /* 갈래의 첫 칸은 «그만둠»이 아니라 «★3 중 몇 %가 이 길»이다 — 나뉜 것을 잃은 것으로 적지 않는다. */
  const lane = (steps: JourneyStep[], cx: number, color: string, firstBase: number) =>
    steps.forEach((s, i) => bars.push({
      key: s.key, label: s.label, value: s.value, cx, y: laneTop + i * ROW, color,
      base: i === 0 ? null : steps[i - 1].value, worstHere: false,
      shareOf: i === 0 ? { label: "★3", of: firstBase } : undefined,
    }));
  const star4 = shared[shared.length - 1].value;
  lane(quick, LANE_X.quick, COLOR.quick, star4);
  lane(together, LANE_X.together, COLOR.together, star4);
  const mergeTop = laneTop + Math.max(quick.length, together.length) * ROW + 10;
  merged.forEach((s, i) => bars.push({
    key: s.key, label: s.label, value: s.value, cx: CENTER, y: mergeTop + i * ROW, color: COLOR.pay,
    base: i === 0 ? null : merged[i - 1].value, worstHere: false,
    shareOf: i === 0 ? { label: "두 길 합계", of: 0, merged: true } : undefined,
  }));
  /* 🔴 [2026-10-15 · ADR-0068] 결제창 뒤가 **갈린다** — 처음 온 계정은 돈을 내지 않고 받는다.
     한 줄로 그리면 **무료로 받은 사람이 전부 「이탈」로 보인다**(가장 잘 된 경우가 가장 나쁜
     숫자로 찍힌다). ★3 갈림과 같은 모양으로 둘을 나란히 둔다. */
  const splitTop = mergeTop + merged.length * ROW + 10;
  const lane2 = (steps: JourneyStep[], cx: number, color: string, top: number) =>
    steps.forEach((st, i) => bars.push({
      key: st.key, label: st.label, value: st.value, cx, y: top + i * ROW, color,
      base: i === 0 ? null : steps[i - 1].value, worstHere: false,
      shareOf: i === 0 ? { label: "결제창 봄", of: merged[0].value } : undefined,
    }));
  lane2(freeLane, LANE_X.quick, COLOR.quick, splitTop);
  lane2(paidLane, LANE_X.together, COLOR.pay, splitTop);
  /* 🔴 **판정 줄** — 흐름의 연장이 아니라 **다른 질문**이다(「공짜로 겪은 부모가 다시 사는가」).
     위 두 갈래와 분모가 달라 같은 줄에 이으면 거짓이 된다. 아래에 따로 세운다. */
  const secondTop = splitTop + Math.max(freeLane.length, paidLane.length) * ROW + 24;
  secondLane.forEach((st, i) => bars.push({
    key: st.key, label: st.label, value: st.value, cx: CENTER, y: secondTop + i * ROW, color: COLOR.pay,
    base: i === 0 ? null : secondLane[i - 1].value, worstHere: false,
    shareOf: i === 0 ? { label: "무료를 이미 쓴 계정", of: 0, merged: true } : undefined,
  }));
  const H = secondTop + secondLane.length * ROW + 4;
  const byKey = new Map(bars.map((b) => [b.key, b]));

  /** 위 막대의 [aFrom, aFrom+w] 조각 → 아래 막대의 [bFrom, bFrom+w2] 조각을 잇는 리본(사람이 이어 간 몫). */
  const ribbon = (a: Bar, aFrom: number, w: number, b: Bar, bFrom: number, w2: number, color: string, key: string) => {
    if (w <= 0 || w2 <= 0) return null;
    const x0 = a.cx - scale(a.value) / 2 + aFrom, x1 = x0 + w;
    const x2 = b.cx - scale(b.value) / 2 + bFrom, x3 = x2 + w2;
    const y0 = a.y + BAR_H, y1 = b.y, my = (y0 + y1) / 2;
    return (
      <path key={key}
        d={`M${x0},${y0} C${x0},${my} ${x2},${my} ${x2},${y1} L${x3},${y1} C${x3},${my} ${x1},${my} ${x1},${y0} Z`}
        fill={color} opacity={0.16} />
    );
  };
  /** 같은 축의 이어진 두 칸 — 위 막대 가운데에서 아래 막대 폭만큼. */
  const straight = (ka: string, kb: string, color: string) => {
    const a = byKey.get(ka)!, b = byKey.get(kb)!;
    const bw = Math.min(scale(b.value), scale(a.value));
    return ribbon(a, (scale(a.value) - bw) / 2, bw, b, (scale(b.value) - bw) / 2, bw, color, `r-${ka}`);
  };

  const ribbons: (JSX.Element | null)[] = [];
  for (let i = 0; i < shared.length - 1; i++) ribbons.push(straight(shared[i].key, shared[i + 1].key, "hsl(var(--muted-foreground))"));
  /* ★3 → 두 길: ★3 막대의 왼쪽 조각은 1분, 오른쪽 조각은 15분으로. */
  const s4 = byKey.get("story_start_clicked")!;
  const q0 = byKey.get(quick[0].key)!, t0 = byKey.get(together[0].key)!;
  const s4w = scale(s4.value);
  const qShare = Math.min(s4w, scale(q0.value)), tShare = Math.min(s4w - qShare, scale(t0.value));
  ribbons.push(ribbon(s4, 0, qShare, q0, 0, scale(q0.value), COLOR.quick, "r-q0"));
  ribbons.push(ribbon(s4, s4w - tShare, tShare, t0, 0, scale(t0.value), COLOR.together, "r-t0"));
  for (const [laneSteps, color] of [[quick, COLOR.quick], [together, COLOR.together]] as const) {
    for (let i = 0; i < laneSteps.length - 1; i++) ribbons.push(straight(laneSteps[i].key, laneSteps[i + 1].key, color));
  }
  /* 두 길 → 결제창: **회색 한 갈래로만** 잇는다. 결제창 기록엔 길 구분이 없어, 결제창을 1분·15분 몫으로 쪼개면 지어낸 연결이 된다(검수 지적). */
  const qEnd = byKey.get(quick[quick.length - 1].key)!, tEnd = byKey.get(together[together.length - 1].key)!;
  const m0 = byKey.get(merged[0].key)!;
  const m0w = scale(m0.value);
  const NEUTRAL = "hsl(var(--muted-foreground))";
  if (m0w > 0) {
    ribbons.push(ribbon(qEnd, 0, scale(qEnd.value), m0, 0, m0w, NEUTRAL, "r-qm"));
    ribbons.push(ribbon(tEnd, 0, scale(tEnd.value), m0, 0, m0w, NEUTRAL, "r-tm"));
  }
  for (let i = 0; i < merged.length - 1; i++) ribbons.push(straight(merged[i].key, merged[i + 1].key, COLOR.pay));

  /* [2026-10-13 L10] 새 랜딩은 «동화 만들기» 버튼 하나 — 옛 1분·15분 버튼 칸은 숫자가 있을 때만 보인다. */
  const entryParts = [
    { k: "m", label: "«동화 만들기» 버튼", v: entry.mainButton, color: "hsl(var(--chart-2))" },
    { k: "q", label: "«1분» 버튼(옛 랜딩)", v: entry.quickButton, color: COLOR.quick },
    { k: "t", label: "«15분» 버튼(옛 랜딩)", v: entry.togetherButton, color: COLOR.together },
    { k: "o", label: "그 외 입구", v: entry.otherEntry, color: COLOR.shared },
    { k: "l", label: "안 누르고 나감", v: entry.left, color: "hsl(var(--muted-foreground) / 0.35)" },
  ].filter((p) => p.k === "m" || p.k === "l" || p.v > 0);
  const pickTotal = (c.quest_pick_qq ?? 0) + (c.quest_pick_qt ?? 0) + (c.quest_pick_tq ?? 0) + (c.quest_pick_tt ?? 0);

  return (
    <div className="space-y-5">
      {/* ① 랜딩 첫 화면에서 누른 버튼 */}
      <section aria-labelledby="jr-entry">
        <h3 id="jr-entry" className="mb-1 text-sm font-bold text-foreground">① 랜딩 첫 화면에서 누른 버튼</h3>
        <p className="mb-3 text-xs text-muted-foreground break-keep">방문 {n(entry.visits)}명이 첫 화면에서 무엇을 눌렀는지예요. 아직 만들기 방법을 고른 게 아니에요 — 고르는 건 ★3에서예요.</p>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted" role="img"
          aria-label={entryParts.map((p) => `${p.label} ${p.v}명`).join(", ")}>
          {entryParts.map((p) => p.v > 0 && (
            <span key={p.k} title={`${p.label} ${n(p.v)}명`} style={{ width: `${(p.v / Math.max(1, entry.visits)) * 100}%`, background: p.color }}
              className="h-full border-r-2 border-card last:border-r-0" />
          ))}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {entryParts.map((p) => (
            <li key={p.k} className="rounded-xl bg-muted/60 px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
                <span className="break-keep">{p.label}</span>
              </span>
              <span className="mt-0.5 block text-lg font-bold tabular-nums text-foreground">{n(p.v)}<span className="ml-0.5 text-xs font-normal text-muted-foreground">명 · {ratePct(p.v, entry.visits) ?? "—"}%</span></span>
            </li>
          ))}
        </ul>

      {/* ② 들어온 버튼 × ★3에서 고른 길(2×2). «다른 길로 바꾼 사람»은 이 표의 대각선 밖 두 칸이다 — 따로 세어 두 번 보이지 않게 한 곳에서만. */}
      </section>
      {pickTotal > 0 && <section aria-labelledby="jr-pick">
        <h3 id="jr-pick" className="mb-1 text-sm font-bold text-foreground">② 첫 화면 버튼 → ★3에서 실제로 고른 방법</h3>
        <p className="mb-2 text-xs text-muted-foreground break-keep">★3 «어떻게 만들까요?»에서 1분·15분 중 무엇을 골랐는지예요. 점선 칸은 첫 화면 버튼과 다르게 고른 사람이에요.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[320px] border-separate border-spacing-1.5 text-center text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="text-left font-normal">첫 화면 버튼</th>
                <th className="font-normal"><span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: COLOR.quick }} />★3에서 1분</th>
                <th className="font-normal"><span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: COLOR.together }} />★3에서 15분</th>
              </tr>
            </thead>
            <tbody>
              {([["«1분» 버튼", c.quest_pick_qq ?? 0, c.quest_pick_qt ?? 0, true], ["«15분» 버튼", c.quest_pick_tq ?? 0, c.quest_pick_tt ?? 0, false]] as const).map(([name, toQ, toT, fromQuick]) => {
                const tot = toQ + toT;
                const cell = (v: number, same: boolean) => (
                  <td className={`rounded-xl px-2 py-2 tabular-nums ${same ? "bg-muted text-foreground" : "border border-dashed border-border text-muted-foreground"}`}>
                    <b className="text-base text-foreground">{n(v)}</b>명 <span className="text-xs">({ratePct(v, tot) ?? "—"}%)</span>
                    {!same && v > 0 && <span className="block text-[11px]">바꿈</span>}
                  </td>
                );
                return (
                  <tr key={name}>
                    <th scope="row" className="text-left text-xs font-bold text-foreground">{name}</th>
                    {cell(toQ, fromQuick)}
                    {cell(toT, !fromQuick)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground break-keep">버튼 없이(상단 «만들기» 등) 들어온 사람은 이 표에 없어요. 새 랜딩(L10)은 첫 화면에 1분·15분 버튼이 없어 이 표에 안 들어와요 — ★3 선택은 아래 흐름도에서 보세요.</p>

      </section>}

      {/* ③ 흐름도 */}
      <section aria-labelledby="jr-flow">
      <h3 id="jr-flow" className="flex items-center text-sm font-bold text-foreground">③ 단계별로 어디서 그만두나 <InfoTip id="dropRate" /></h3>
      <p className="text-xs text-muted-foreground break-keep">막대 길이 = 사람 수. ★3에서 고른 방법(1분·15분)에 따라 두 길로 나뉘어 책 화면(무료 장)에 도착하고, 결제창에서 다시 만나요. 🔴 거기서 **다시 갈려요** — 처음 온 계정은 <b>돈을 내지 않고</b> 한 권을 끝까지 받고(ADR-0068), 이미 쓴 계정은 결제해요. 맨 아래 «무료를 이미 쓴 계정» 두 칸이 <b>「공짜로 한 권 겪은 부모가 다시 사는가」</b>에 답해요 — 그게 판정이에요.</p>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px]" role="img"
          aria-label={bars.map((b) => `${b.label} ${b.value}명`).join(", ")}>
          {ribbons}
          {bars.map((b) => {
            const w = scale(b.value);
            const dp = b.base == null ? null : dropPct(b.base, b.value);
            const labelX = b.cx + Math.max(w, 4) / 2 + 8;
            return (
              <Fragment key={b.key}>
                {w > 0
                  ? <rect x={b.cx - w / 2} y={b.y} width={w} height={BAR_H} rx={4} fill={b.color}>
                      <title>{`${b.label} ${b.value}명`}</title>
                    </rect>
                  : <rect x={b.cx - 2} y={b.y} width={4} height={BAR_H} rx={2} fill="hsl(var(--muted-foreground) / 0.35)" />}
                <text x={labelX} y={b.y + 11} className="fill-foreground" fontSize="13" fontWeight={700}>
                  {b.label} <tspan className="fill-muted-foreground" fontWeight={400}>{n(b.value)}명 · 방문의 {ratePct(b.value, visits) ?? 0}%</tspan>
                </text>
                {b.shareOf && (b.shareOf.merged || b.shareOf.of > 0) && (
                  <text x={labelX} y={b.y - 8} fontSize="11.5" className="fill-muted-foreground">
                    {b.shareOf.merged ? `${b.shareOf.label} — 결제 기록엔 길 구분이 없어요` : `${b.shareOf.label}의 ${ratePct(b.value, b.shareOf.of) ?? 0}%가 이 길`}
                  </text>
                )}
                {b.base != null && b.base > 0 && b.value > b.base && (
                  <text x={labelX} y={b.y - 8} fontSize="11.5" className="fill-muted-foreground">
                    {"↑ 앞 단계보다 많아요 — 다른 창(로그인 뒤·이어하기)에서 이어 온 사람이 섞였어요"}
                  </text>
                )}
                {dp != null && dp > 0 && (
                  <text x={labelX} y={b.y - 8} fontSize="11.5"
                    className={b.worstHere ? "fill-destructive" : "fill-muted-foreground"} fontWeight={b.worstHere ? 700 : 400}>
                    {`↓ ${dp}% 그만둠${b.worstHere ? " · 가장 큰 구멍" : ""}`}
                  </text>
                )}
              </Fragment>
            );
          })}
        </svg>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground break-keep">
        숫자는 사람 수(한 사람을 한 번만)예요. 결제창·결제는 두 길 합계예요 — 결제 기록엔 길 구분이 없어요.
        {brokenPromise > 0 && (
          <>
            {" "}
            <span className="font-semibold text-foreground">
              ⚠️ 무료를 약속했는데 못 받은 사람 {n(brokenPromise)}명
            </span>
            {" "}— 로그인 전에는 자격을 알 수 없어 「끝까지 무료로 보기」를 먼저 보여 줘요(낙관적 약속).
            이 수가 크면 그 문구를 되돌려야 해요. 이 사람들은 이탈이 아니라 <b>결제 갈래로</b> 가요.
          </>
        )}
      </p>
      </section>
    </div>
  );
}
