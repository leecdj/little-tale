/**
 * journeyModel.ts — 관리자 «손님 여정» 흐름도의 숫자. **순수**(supabase를 물지 않는다 — `node --test` 그물 안).
 *
 * [2026-10-11 편집장 «처음 랜딩에서 1·15를 어떻게 고르는지, 들어와서 언제 이탈하는지, 거기서도 1·15 갈림길이 보이게»]
 *
 * [2026-10-12] 장소 단계를 숨겼다(무작위). 흐름: 방문 → ★1 주제 → ★2 주인공 → ★3 방법 → (1분 | 15분) → 무료 장 도착(책 화면) → 결제창 → 결제 시작 → 결제 완료(그때 나머지 장이 그려져 전체 책).
 *   [2026-10-11 편집장 «결제하고 완성하잖아»] «책 완성»이라 부르지 않는다 — 결제 전엔 무료 장까지만 있다.
 * - 숫자는 전부 **사람 수**(클라 세션 1회 단계 · 결제는 원장 1건). 챗 질문(답할 때마다 셈)은 섞지 않는다(`funnelChain.ts` 주석).
 * - 결제창·결제 시작·결제는 **두 길 합계**다 — 결제 원장에 길 구분이 없다. 화면이 그렇게 말한다.
 * - 들어온 버튼(1분/15분/그 외)은 ★1 앞의 **갈래**로 따로 센다. 버튼별로 ★1까지 몇 명 갔는지는 잇지 못한다(합계 카운터라서) —
 *   그래서 흐름도에 끼우지 않고 «무엇을 눌렀나» 띠로 따로 보인다. 지어낸 연결을 그리지 않는다.
 */
import type { FunnelStageRow } from "./funnelChain";

export type JourneyCounts = Record<string, number>;

export function countsOf(rows: readonly FunnelStageRow[]): JourneyCounts {
  const c: JourneyCounts = {};
  for (const r of rows) c[r.stage] = (c[r.stage] ?? 0) + (Number(r.total) || 0);
  /* 책 화면 결제창은 로그인 전(`quick_lock_shown`)·뒤(`paywall_shown`) 두 이름으로 온다 — 클라가 한 세션에 하나만 보낸다(합해도 중복 없음).
     챗 중간 결제벽(`chat_paywall_shown`)은 **더하지 않는다** — 다른 중복 제거 열쇠라 한 사람이 두 번 세어진다(검수 지적). 지금은 꺼져 있다. */
  c.paywall_seen = (c.quick_lock_shown ?? 0) + (c.paywall_shown ?? 0);
  return c;
}

export interface EntrySplit {
  visits: number;
  quickButton: number;
  togetherButton: number;
  /** [2026-10-13 L10] 1분·15분 구분 없는 하나짜리 «동화 만들기» 버튼(landing_cta_clicked − 두 버튼). 새 랜딩은 전부 여기로 든다. */
  mainButton: number;
  /** 상단 «만들기» 등 버튼 없이 ★1로 온 사람(★1 − 두 버튼, 0 아래로 안 내린다 — 두 버튼을 다 누른 세션은 둘 다에 들어 있어 근사다). */
  otherEntry: number;
  /** 아무것도 안 누르고 나간 사람(방문 − 들어온 사람). */
  left: number;
}

export function entrySplit(c: JourneyCounts): EntrySplit {
  const visits = c.landing_view ?? 0;
  const quickButton = c.landing_cta_quick ?? 0;
  const togetherButton = c.landing_cta_together ?? 0;
  const mainButton = Math.max(0, (c.landing_cta_clicked ?? 0) - quickButton - togetherButton);
  const otherEntry = Math.max(0, (c.creation_form_started ?? 0) - quickButton - togetherButton - mainButton);
  const left = Math.max(0, visits - quickButton - togetherButton - mainButton - otherEntry);
  return { visits, quickButton, togetherButton, mainButton, otherEntry, left };
}

export interface JourneyStep { key: string; label: string; value: number }

/** 두 길이 갈리기 전 — 방문부터 ★4까지. */
export const SHARED_STEPS: readonly { key: string; label: string }[] = [
  { key: "landing_view", label: "방문" },
  { key: "creation_form_started", label: "★1 주제" },
  { key: "quest_hero_done", label: "★2 주인공" },
  { key: "story_start_clicked", label: "★3 방법" },
];

export const QUICK_LANE: readonly { key: string; label: string }[] = [
  { key: "quick_mode_chosen", label: "★3에서 1분 선택" },
  { key: "quick_book_ready", label: "무료 장 도착(1분)" },
];

export const TOGETHER_LANE: readonly { key: string; label: string }[] = [
  { key: "together_mode_chosen", label: "★3에서 15분 선택" },
  { key: "together_book_ready", label: "무료 장 도착(15분)" },
];

/**
 * 두 길이 다시 만나는 곳 — 결제는 길 구분이 없다.
 *
 * 🔴 **[2026-10-15 · ADR-0068] 여기서 흐름이 한 줄이 아니게 됐다.** 「계정당 한 권 무료」가
 *    생기면서 `결제창 봄` 뒤가 **갈린다**:
 *      · 처음 온 계정 → **무료로 받는다**(결제 0원)
 *      · 이미 쓴 계정 → 결제한다
 *    종전처럼 `결제창 봄 → 결제 시작 → 결제 완료` 한 줄로 그리면 **무료로 받은 사람이 전부
 *    「이탈」로 보인다** — 가장 잘 된 경우가 가장 나쁜 숫자로 찍힌다.
 *    그래서 1분/15분 갈래와 **같은 모양**으로 둘로 나눈다(이 파일 머리의 「지어낸 연결을
 *    그리지 않는다」가 그 규율이다).
 */
export const MERGED_STEPS: readonly { key: string; label: string }[] = [
  { key: "paywall_seen", label: "결제창 봄" },
];

/** 갈래 ⓐ 처음 온 계정 — 돈을 내지 않고 책을 받는다. 두 번째 책은 `SECOND_BOOK_LANE`. */
export const FREE_BOOK_LANE: readonly { key: string; label: string }[] = [
  { key: "free_book_offered", label: "무료 칸이 떴다" },
  { key: "free_book_claimed", label: "무료로 받음 → 전체 책" },
];

/** 갈래 ⓑ 이미 쓴 계정 — **여기가 10/23 판정**이다(공짜로 겪은 부모가 다시 사는가). */
export const SECOND_BOOK_LANE: readonly { key: string; label: string }[] = [
  { key: "second_book_paywall", label: "두 번째 책 — 값을 만남" },
  { key: "second_book_paid", label: "두 번째 책 결제" },
];

/**
 * 결제 갈래(두 길 합계) — 첫 결제·묶음·두 번째 책이 **전부 섞여 있다.**
 * 「공짜로 한 권 겪은 부모가 다시 사는가」는 이 칸이 아니라 `SECOND_BOOK_LANE` 이 답한다.
 */
export const PAID_STEPS: readonly { key: string; label: string }[] = [
  { key: "payment_started", label: "결제 시작" },
  { key: "payment_confirmed", label: "결제 완료 → 전체 책" },
];

/**
 * 🔴 **약속이 깨진 수** — 흐름도의 칸이 아니라 **경보**다. 무료를 약속했는데 못 받은 횟수로,
 *    차례에 끼우면 「이탈」처럼 읽힌다(그 사람들은 결제 갈래로 간다). 크면 A1 라벨을 되돌려야 한다.
 */
export const FREE_BOOK_BROKEN_PROMISE = "free_book_blocked";

export const stepsOf = (c: JourneyCounts, defs: readonly { key: string; label: string }[]): JourneyStep[] =>
  defs.map((d) => ({ ...d, value: c[d.key] ?? 0 }));

/** 앞 칸 대비 그만둔 비율(%) — 앞이 0이면 null(나눌 수 없다). 뒤가 더 크면(측정 시작이 다른 칸) 0. */
export function dropPct(prev: number, next: number): number | null {
  if (!(prev > 0)) return null;
  return Math.max(0, Math.round(((prev - next) / prev) * 100));
}

/** 가장 큰 구멍 — 이어진 칸 쌍 중 그만둔 비율이 가장 큰 곳. 앞 칸이 `minBase` 미만이면 판정하지 않는다(표본이 작으면 소음). */
export function worstDrop(steps: readonly JourneyStep[], minBase = 5): { from: string; to: string; pct: number } | null {
  let worst: { from: string; to: string; pct: number } | null = null;
  for (let i = 0; i < steps.length - 1; i++) {
    const a = steps[i], b = steps[i + 1];
    if (a.value < minBase) continue;
    const p = dropPct(a.value, b.value);
    if (p == null || p <= 0) continue;
    if (!worst || p > worst.pct) worst = { from: a.key, to: b.key, pct: p };
  }
  return worst;
}

/** 비율(%) — 분모 0이면 null. 소수 한 자리. */
export function ratePct(num: number, den: number): number | null {
  if (!(den > 0)) return null;
  return Math.round((num / den) * 1000) / 10;
}

/** 앞 구간 대비 변화(%) — 앞이 0이면 null. 정수. */
export function deltaPct(now: number, before: number): number | null {
  if (!(before > 0)) return null;
  return Math.round(((now - before) / before) * 100);
}

/** 같은 길이의 바로 앞 구간 [from, to] (UTC 날짜 문자열). */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const f = Date.parse(`${from}T00:00:00Z`), t = Date.parse(`${to}T00:00:00Z`);
  const len = Math.max(1, Math.round((t - f) / 86_400_000) + 1);
  const pf = new Date(f - len * 86_400_000), pt = new Date(f - 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(pf), to: iso(pt) };
}
