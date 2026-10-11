/**
 * funnelChain.ts — 퍼널의 **차례**와 **샛길**. 순수 모듈.
 *
 * 🔴 왜 `adminDashboard.ts`에서 떼어냈나: 그 파일은 supabase 클라이언트를 물어서
 * `node --test` 그물 밖이다(`import.meta.env`가 없어 로드 자체가 죽는다). 이 판정은
 * **틀리면 조용히 틀리는 종류**라 테스트가 반드시 닿아야 한다 — `chatEntryGate.ts`·
 * `draftMode.ts`가 같은 이유로 순수 모듈인 것과 같은 규율이다.
 */

/** 퍼널 한 단계의 집계 행. `admin_funnel_stages`가 돌려주는 모양. */
export interface FunnelStageRow { stage: string; total: number; rank: number }

/**
 * 🔴 **퍼널의 「차례」는 DB rank가 아니라 여기가 정한다** (2026-10-07 편집장 실사용 지적).
 *
 * ## 무엇이 틀렸었나
 * DB(`admin_funnel_stages`)의 rank는 `chat_gate_blocked`를 **3번 단계**로 박아 뒀다.
 * 그런데 그건 단계가 아니라 **샛길**이다 — 로그인 벽에 막힌 사람 수다. 화면은 이웃한 두
 * 줄을 빼서 이탈률을 내므로, 벽에 **적게** 막힐수록(=좋은 일) 「이탈 94% — 가장 큰 구멍」이
 * 커졌다. 실제로 런칭 전날 편집장이 그 숫자를 보고 **없는 구멍을 쫓았다.**
 *
 * 그리고 `chat_q1`은 **영영 0**이다 — 홈 워밍업이 q1 요청을 오염시켜서 서버가
 * `chat_q2`부터 센다(`story-questions/index.ts:163-166`). DB rank는 `chat_q1`·`chat_q10`에만
 * 번호를 주고 나머지 `chat_q2`~`q9`를 99로 버리므로, 화면은 **10문항 구간을 통째로 안 보여
 * 준다.** 즉 「시작 누름 다음에 어디서 빠지나」가 이 화면에 원래 없었다.
 *
 * ## 왜 DB를 안 고치고 여기서 고치나
 * rank는 SQL 함수 안의 CASE라 바꾸려면 마이그레이션이고, 그건 **사람이 콘솔에서** 돌려야
 * 한다(런칭 당일에 더 늘릴 일이 아니다). 반면 rank 99 행도 **응답에는 전부 들어 있어서**
 * 프런트가 제 차례를 매기면 그만이다. DB는 집계만 하고 «무엇이 퍼널인가»는 화면이 정한다.
 *
 * ## 🔴 챗 질문(`chat_q*`)을 여기 넣지 마라 — **한 번 넣었다가 되돌렸다**(2026-10-07)
 * 퍼널 막대의 숫자는 **사람 수**(세션당 1회)인데 `chat_q*`는 **답할 때마다** 세는 다른 척도다.
 * 섞으면 「시작 누름 51 → 질문 2 **90**」처럼 뒤 칸이 더 커진다 — 브라우저 실측으로 바로 드러났다.
 * 그 경고는 화면 주석에 이미 적혀 있었고(`AdminDashboard.tsx` 퍼널 절), 내가 그걸 어겼다.
 * 챗 구간의 이탈은 **「질문별 이탈」 표**(`admin_question_dropoff`)가 제 척도로 답한다.
 *
 * ⚠️ 여기 없는 단계는 퍼널 막대에 안 나온다 — 새 단계를 추가하면 이 표에도 넣을 것.
 */
/*
 * ## 🔴 [2026-10-09 데이터 정합 감사] 차례를 **지금의 제품**에 맞췄다
 * 옛 차례는 「책 화면 열림 → 결제창 → 결제」였다 — 무료 미리보기 뒤 페이월 모델이다. ADR-0049 뒤로
 * 결제는 **챗 한복판**(Q5 앞 `chat_paywall_shown`)에서 일어나고 책 화면은 **결제한 사람만** 연다.
 * 그래서 옛 차례는 `책 화면 23 → 결제창 1`을 「96% 그만둠 — 가장 큰 구멍」으로 그렸다(`paywall_shown`은
 * 은퇴한 페이월이라 거의 0). 새 차례: 방문 → 머묾 → 주인공 만들기 → 시작 → 챗 결제벽 → 결제 시작 → 결제 → 책 화면.
 * ⚠️ `landing_engaged`(10초 머묾)는 **차례에 넣지 않았다**(검수 지적) — 배포한 날부터만 세어서, 그 전 방문이
 *    섞인 구간에선 「방문 → 머묾」이 가짜 가장 큰 구멍으로 뜬다. 옆길로 보이고, 광고별 표는 `measuredSteps`로 막는다.
 *    데이터가 한 주 쌓이면 차례로 올려도 된다.
 */
/*
 * ## 🔴 [2026-10-10 마케팅 지시서 1-2] **두 길을 따로 줄 세운다**
 * ADR-0067로 입구가 둘(1분 · 15분)이 되면서, 한 막대에 섞으면 «시작 누름 → 챗 결제벽»이 1분 손님까지 분모에 넣어
 * 가짜 구멍을 만들었다. 그래서 15분 길(`FUNNEL_CHAIN`)과 1분 길(`FUNNEL_CHAIN_QUICK`)을 나눈다.
 * - `preview_reached`는 차례에서 뺐다 — 1분 책은 **결제 전에** 책 화면(미리보기)을 연다. 이제 «결제한 사람의 책 열림»이 아니다.
 * - 결제 시작·결제 완료는 **두 길 합계**다(결제 원장에 길 구분이 없다) — 화면 안내문이 말한다.
 * - 입구 선택 칸(`together_mode_chosen` · `quick_mode_chosen`)은 10/9부터 셌다 — 그 전이 섞인 구간에선 «시작 → 고름»이
 *   가짜 구멍으로 뜬다(화면 안내문 · 「10/9부터」로 볼 것).
 */
export const FUNNEL_CHAIN: readonly string[] = [
  'landing_view',
  'creation_form_started',
  'story_start_clicked',
  'together_mode_chosen',
  'chat_paywall_shown',
  'payment_started',
  'payment_confirmed',
];

/**
 * [2026-10-11 편집장 «4단계 만들 때 어디서 그만두나 안 보인다»] 별 퀘스트 네 걸음 — 두 길이 **갈리기 전**의 공통 구간.
 * ★1 = 주제(`creation_form_started`) · ★2 = 장소 · ★3 = 주인공·이름 «다음» · ★4 = 1분/15분 고름(`story_start_clicked`).
 * `landing_cta_clicked`는 차례가 아니다 — 다른 화면 상단 «만들기»(`/#create`)는 버튼 없이 ★1로 바로 온다.
 * ★2·★3은 2026-10-11부터 셌다 — 그 전이 섞인 구간에선 «★1 → ★2»가 가짜 구멍으로 뜬다.
 */
export const FUNNEL_CHAIN_QUEST: readonly string[] = [
  'landing_view',
  'creation_form_started',
  'quest_place_picked',
  'quest_hero_done',
  'story_start_clicked',
];

/** 1분 길의 «결제창 봄» — 로그인 전(`quick_lock_shown`)과 로그인 뒤(`paywall_shown`)를 합친 화면 전용 칸(클라가 세션에 하나만 보낸다). */
export const QUICK_PAYWALL_SEEN = 'quick_paywall_seen';

export const FUNNEL_CHAIN_QUICK: readonly string[] = [
  'landing_view',
  'creation_form_started',
  'story_start_clicked',
  'quick_mode_chosen',
  'quick_book_ready',
  QUICK_PAYWALL_SEEN,
  'payment_started',
  'payment_confirmed',
];

/** DB 행에 1분 결제창 합계 행을 더한다(`quick_lock_shown` + `paywall_shown`). */
export function withQuickPaywallSeen(rows: FunnelStageRow[]): FunnelStageRow[] {
  const sum = rows.filter((r) => r.stage === 'quick_lock_shown' || r.stage === 'paywall_shown').reduce((a, r) => a + r.total, 0);
  return [...rows.filter((r) => r.stage !== QUICK_PAYWALL_SEEN), { stage: QUICK_PAYWALL_SEEN, total: sum, rank: 19 }];
}

/**
 * 퍼널 **옆**에 붙는 샛길 — 단계가 아니다. 차례에 끼우면 이탈률 계산이 거짓말을 한다.
 * 화면은 이걸 막대 아래 한 줄로 따로 적는다(「게이트 비용」).
 */
export const FUNNEL_SIDE_BRANCHES: readonly string[] = [
  /**
   * [2026-10-08 · 검수 지적] `landing_cta_clicked`는 **차례가 아니다** — 폼이 히어로에 있어 버튼을 안 누르고
   * 바로 이름을 적는 사람이 많다. 차례에 두면 `방문 100 → 버튼 15 → 폼 50`이 「85% 그만둠」 가짜 구멍으로 뜬다.
   */
  'landing_engaged',
  /** [2026-10-09] 이름 적음 — 테마 탭(주인공 만들기 시작)과 시작 사이의 칸. 데이터가 쌓이면 차례로 올린다(배포 첫날 가짜 구멍 방지). */
  'name_entered',
  /** [2026-10-09] 결제 벽 안쪽 — 결제 시트 열림 · 부모 확인 통과 · 1분 결제창에서 카카오 누름.
   *  (입구 선택·1분 책 완성·1분 결제창은 2026-10-10부터 두 길의 **차례**다 — 위 `FUNNEL_CHAIN_QUICK`.) */
  'checkout_opened',
  'checkout_gate_passed',
  'quick_lock_login',
  /** [2026-10-10] 샘플을 읽은 세션이 시작을 눌렀다 — `demo_read` 대비 비율이 «샘플이 시작으로 이어지나». */
  'demo_then_start',
  /** [2026-10-10] 책 화면 열림 = 1분 책 미리보기 + 결제한 책. 이제 결제 뒤 단계가 아니라 옆길이다. */
  'preview_reached',
  'landing_cta_clicked',
  /** [2026-10-09] 데모(샘플 동화책)는 모두가 거치는 칸이 아니다 — 열어 본 사람·세 장 넘긴 사람. */
  'demo_opened',
  'demo_read',
  'chat_gate_blocked',
  'chat_gate_returned',
  /**
   * 🔴 `account_created`는 **단계가 아니다** (검수 지적 2026-10-07 — 「로그인 벽」과 같은 종류).
   * 발화처는 `src/pages/Login.tsx` 한 곳뿐이고 **신규 가입 성공 때만** 쏜다 — 이미 계정이
   * 있는 사람은 거치지 않고 바로 결제로 간다. 리포가 이미 두 곳에 적어 둔 사실이다
   * (`docs/specs/2026-07-30-inline-claim-on-duplicate-email.md` 「신규 가입만 센다」 ·
   *  `docs/audits/2026-08-02-library-persistence-audit.md` 「paywall_shown↔payment_started 사이가 빈다」).
   * 차례에 두면 `결제창 10 → 계정 만듦 2`가 「80% 이탈 — 가장 큰 구멍」으로 뜬다.
   */
  'account_created',
  /** [2026-10-09] 결제벽에서 로그인하러 간 사람·로그인하고 온 사람 — 결제벽의 옆길. */
  'chat_paywall_login_started',
  'chat_paywall_login_done',
];

/** 차례대로 정렬하고 샛길·미등재를 뺀다. 화면과 판정이 **같은 줄 세우기**를 쓰게 하는 한 곳. */
export function funnelChainRows(rows: FunnelStageRow[], chain: readonly string[] = FUNNEL_CHAIN): FunnelStageRow[] {
  const order = new Map(chain.map((s, i) => [s, i]));
  return rows
    .filter((r) => order.has(r.stage))
    .sort((a, b) => order.get(a.stage)! - order.get(b.stage)!);
}

/** 샛길 행(있는 것만). 퍼널 막대 아래 설명에 쓴다. */
export function funnelSideRows(rows: FunnelStageRow[]): FunnelStageRow[] {
  return FUNNEL_SIDE_BRANCHES
    .map((s) => rows.find((r) => r.stage === s))
    .filter((r): r is FunnelStageRow => !!r && r.total > 0);
}

export function biggestDropoff(rows: FunnelStageRow[], chain: readonly string[] = FUNNEL_CHAIN): { from: string; to: string; lostPct: number } | null {
  const ordered = funnelChainRows(rows, chain);
  let worst: { from: string; to: string; lostPct: number } | null = null;
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i];
    const b = ordered[i + 1];
    if (a.total <= 0) continue;
    const lostPct = ((a.total - b.total) / a.total) * 100;
    if (lostPct <= 0) continue;
    if (!worst || lostPct > worst.lostPct) worst = { from: a.stage, to: b.stage, lostPct };
  }
  return worst;
}
