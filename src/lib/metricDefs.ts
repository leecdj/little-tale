/**
 * metricDefs.ts — 관리자 대시보드 **지표 사전**. 이름·쉬운 설명·계산식·세는 단위의 유일한 원본.
 *
 * [2026-10-11 편집장 «말도 쉽게 · CPM 같은 건 ?를 누르면 쉽게 설명 · 데이터 중복되지 않게 — 지표 정의부터»]
 * - 화면의 카드 이름과 «?» 설명은 **전부 여기서** 읽는다. 같은 말이 탭마다 다른 뜻이 되지 않게.
 * - 세는 단위를 섞지 않는다: «명»(한 브라우저 창 = 한 번) · «건»(결제 기록 1건) · «번»(광고 노출·클릭) · «원» · «%».
 * - 한 숫자는 한 곳에서만 «원본»으로 보인다(`home`). 다른 탭은 그 숫자를 다시 계산하지 않고 같은 정의를 쓴다.
 */
export type MetricUnit = "명" | "건" | "번" | "원" | "%";

export interface MetricDef {
  /** 화면 이름(쉬운 말) */
  label: string;
  /** 업계에서 쓰는 실제 용어 — 화면에 «쉬운 말 (용어)»로 같이 적는다(편집장 2026-10-11 «쉬운 말 괄호에 실제 단어도»). */
  term?: string;
  /** «?»를 누르면 나오는 한두 문장 */
  help: string;
  /** 계산식(쉬운 말) */
  formula: string;
  unit: MetricUnit;
  /** 이 숫자가 «원본»으로 사는 탭 */
  home: "한눈에" | "손님 여정" | "광고" | "단계 상세" | "매출·수익" | "지금 테스트";
}

export const METRICS = {
  visits: {
    label: "방문",
    term: "Sessions",
    help: "랜딩(첫 화면)을 연 사람 수예요. 같은 브라우저 창에서 여러 번 열어도 한 번만 세요. 운영자 계정·검색 로봇은 빼요.",
    formula: "랜딩을 연 창의 수", unit: "명", home: "손님 여정",
  },
  started: {
    label: "만들기 시작",
    term: "Start",
    help: "별 퀘스트 첫 단계(★1 주제 고르기)를 누른 사람이에요. «관심이 생겨 손을 댄 사람»으로 보면 돼요.",
    formula: "★1을 고른 창의 수", unit: "명", home: "손님 여정",
  },
  startRate: {
    label: "시작률",
    term: "Start rate",
    help: "방문한 사람 중 만들기를 시작한 비율이에요. 첫 화면이 마음을 움직였는지 보는 숫자예요.",
    formula: "만들기 시작 ÷ 방문 × 100", unit: "%", home: "손님 여정",
  },
  paid: {
    label: "결제",
    term: "Orders",
    help: "결제가 끝난 건수예요. 결제 기록(토스)에서 세고, 운영자 계정은 빼요. 3권 묶음도 1건이에요.",
    formula: "결제 완료 기록 수", unit: "건", home: "한눈에",
  },
  revenue: {
    label: "매출",
    term: "Revenue",
    help: "결제된 금액을 모두 더한 값이에요(원). 환불은 아직 빼지 않아요 — 토스 화면과 다를 수 있어요.",
    formula: "결제 금액의 합", unit: "원", home: "한눈에",
  },
  conversion: {
    label: "방문 → 결제",
    term: "CVR",
    help: "방문한 사람 100명 중 몇 건이 결제까지 갔는지예요. 사이트 전체의 «팔리는 힘»이에요.",
    formula: "결제 ÷ 방문 × 100", unit: "%", home: "한눈에",
  },
  costPerPaid: {
    label: "결제 1건당 광고비",
    term: "CPA",
    help: "광고를 보고 들어온 손님이 결제 한 건을 할 때마다 광고비가 얼마 들었는지예요. 낮을수록 좋아요. 광고 링크 꼬리표로 들어온 결제만 세요.",
    formula: "메타 광고비 ÷ 광고 꼬리표로 들어온 결제", unit: "원", home: "광고",
  },
  roas: {
    label: "광고비 대비 매출",
    term: "ROAS",
    help: "광고에 쓴 돈만큼 광고 손님의 매출이 났는지예요. 100%면 쓴 만큼 벌었고, 200%면 두 배를 벌었어요. 영어로 ROAS.",
    formula: "광고 꼬리표로 들어온 손님의 매출 ÷ 광고비 × 100", unit: "%", home: "광고",
  },
  spend: {
    label: "광고비",
    term: "Spend",
    help: "메타(인스타·페이스북)에 쓴 광고비예요. 메타에서 받아 와요.",
    formula: "메타가 알려 준 광고비", unit: "원", home: "광고",
  },
  impressions: {
    label: "광고 노출",
    term: "Impressions",
    help: "광고가 사람들 화면에 보인 횟수예요. 같은 사람에게 두 번 보이면 두 번이에요.",
    formula: "메타가 알려 준 노출 수", unit: "번", home: "광고",
  },
  clicks: {
    label: "광고 클릭",
    term: "Link clicks",
    help: "광고를 보고 링크를 누른 횟수예요(우리 사이트로 넘어오려고 누른 것만).",
    formula: "메타가 알려 준 링크 클릭 수", unit: "번", home: "광고",
  },
  cpm: {
    label: "1,000번 보여주는 값",
    term: "CPM",
    help: "광고를 1,000번 보여 주는 데 든 돈이에요. 영어로 CPM. 높으면 «보여 주기 비싼» 광고·타깃이에요.",
    formula: "광고비 ÷ 노출 × 1,000", unit: "원", home: "광고",
  },
  ctr: {
    label: "클릭률",
    term: "CTR",
    help: "광고를 본 사람 중 누른 비율이에요. 영어로 CTR. 소재(그림·글)가 눈길을 끄는지 보는 숫자예요.",
    formula: "클릭 ÷ 노출 × 100", unit: "%", home: "광고",
  },
  cpc: {
    label: "클릭 1번 값",
    term: "CPC",
    help: "광고 클릭 한 번에 든 돈이에요. 영어로 CPC.",
    formula: "광고비 ÷ 클릭", unit: "원", home: "광고",
  },
  dropRate: {
    label: "그만둔 비율",
    term: "이탈률",
    help: "앞 단계까지 온 사람 중 다음 단계로 안 간 비율이에요. 가장 큰 곳이 먼저 고칠 곳이에요.",
    formula: "(앞 단계 − 다음 단계) ÷ 앞 단계 × 100", unit: "%", home: "손님 여정",
  },
  engaged: {
    label: "10초 넘게 머묾", term: "Engaged",
    help: "방문한 사람 중 10초 넘게 있었거나 첫 화면 아래로 내려본 사람이에요. 바로 나가지 않은 사람.",
    formula: "머문 창의 수", unit: "명", home: "단계 상세",
  },
  demoOpened: {
    label: "샘플 책 열어 봄", term: "Demo open",
    help: "랜딩의 «완성된 책 예시»를 눌러 열어 본 사람이에요.",
    formula: "샘플 책을 연 창의 수", unit: "명", home: "단계 상세",
  },
  demoRead: {
    label: "샘플 3장 넘게 읽음", term: "Demo read",
    help: "샘플 책을 세 장 이상 넘긴 사람이에요. 책 맛을 제대로 본 사람.",
    formula: "샘플을 3장 넘게 넘긴 창의 수", unit: "명", home: "단계 상세",
  },
  demoToStart: {
    label: "샘플 읽고 시작", term: "Demo → Start",
    help: "샘플을 세 장 넘게 읽은 뒤 만들기를 시작한 사람이에요. 샘플이 시작으로 이어지는지 봐요.",
    formula: "같은 창에서 샘플 읽고 ★4까지 간 수", unit: "명", home: "단계 상세",
  },
  chatRetention: {
    label: "질문별 남은 비율", term: "Q retention",
    help: "15분 챗에서 첫 질문에 답한 걸 100으로 놓고, 몇 번째 질문까지 몇 %가 남았는지예요. 뚝 떨어지는 질문이 고칠 곳.",
    formula: "그 질문의 답 수 ÷ 첫 질문의 답 수 × 100", unit: "%", home: "단계 상세",
  },
  gameTouch: {
    label: "게임을 직접 해 봄", term: "Game engagement",
    help: "챗 중간에 게임이 떴을 때 아이가 화면을 직접 만진 비율이에요.",
    formula: "직접 만진 수 ÷ 게임이 뜬 수 × 100", unit: "%", home: "단계 상세",
  },
  inProgress: {
    label: "만들다 멈춘 책", term: "Drafts",
    help: "만들기를 시작했지만 아직 끝내지 않은 책이에요(로그인한 사람 것만).",
    formula: "끝나지 않은 책 수", unit: "건", home: "단계 상세",
  },
  aov: {
    label: "1건 평균 금액", term: "AOV",
    help: "결제 한 건에 평균 얼마를 냈는지예요. 3권 묶음이 늘면 올라가요.",
    formula: "매출 ÷ 결제", unit: "원", home: "매출·수익",
  },
  buyers: {
    label: "구매자", term: "Buyers",
    help: "최근 90일 동안 한 번이라도 산 사람 수예요(운영자 빼고).",
    formula: "결제한 계정 수(90일)", unit: "명", home: "매출·수익",
  },
  repeatRate: {
    label: "다시 산 비율", term: "Repeat rate",
    help: "구매자 중 두 번 이상 산 사람의 비율이에요. 만족했는지 보는 숫자.",
    formula: "2번 이상 산 사람 ÷ 구매자 × 100", unit: "%", home: "매출·수익",
  },
  ltv: {
    label: "1인당 누적 매출", term: "LTV",
    help: "구매자 한 명이 지금까지 평균 얼마를 썼는지예요(90일).",
    formula: "구매자 매출 합 ÷ 구매자", unit: "원", home: "매출·수익",
  },
  shareRate: {
    label: "산 뒤 공유", term: "Share rate",
    help: "결제한 건 중 가족에게 링크를 공유한 비율이에요. 입소문의 시작점.",
    formula: "공유 링크 만든 수 ÷ 결제 × 100", unit: "%", home: "매출·수익",
  },
  referredVisits: {
    label: "공유로 들어온 방문", term: "Referral",
    help: "공유 링크를 보고 우리 사이트로 들어온 방문이에요. 광고비 0원 손님.",
    formula: "공유 링크를 거쳐 온 방문 수", unit: "명", home: "매출·수익",
  },
  signups: {
    label: "새 가입", term: "Sign-ups",
    help: "고른 기간에 새로 가입한 계정이에요(운영자 빼고).",
    formula: "새 계정 수", unit: "명", home: "매출·수익",
  },

  /* ── [2026-10-13 편집장 «7명이 3%인데 1명이 14%? — 데이터가 정합하게 연결되는 지표 정의, 엑셀로 DB처럼»] 광고 테스트 칸 ── */
  adVisits: {
    label: "광고 방문", term: "Ad sessions",
    help: "그 광고 링크(꼬리표 ?src=)로 첫 화면을 연 사람이에요. 아직 안 나간 광고(광고비·노출 0)의 방문은 메타 검토 접속이라 0으로, 메타가 링크 클릭을 세 준 광고는 그 클릭 수를 넘지 않게 잘라요. 링크 클릭이 안 오는 광고는 자르지 않아요.",
    formula: "안 나감 → 0 · 클릭 있음 → min(꼬리표 방문, 링크 클릭) · 클릭 0 → 꼬리표 방문", unit: "명", home: "지금 테스트",
  },
  reviewVisits: {
    label: "메타 검토 접속", term: "Review / preview hits",
    help: "사람이 아닌 광고 방문이에요 — 광고 클릭 표시가 없거나, 메타가 센 클릭보다 넘친 방문. 모든 방문 숫자에서 빼요.",
    formula: "adnoclk 방문 + (꼬리표 방문 − 광고 방문)", unit: "명", home: "지금 테스트",
  },
  ctaClicked: {
    label: "만들기 버튼", term: "CTA click",
    help: "랜딩에서 «우리 아이 영어 동화 만들기» 버튼을 누른 사람이에요.",
    formula: "버튼을 누른 창의 수", unit: "명", home: "지금 테스트",
  },
  methodPicked: {
    label: "1분·15분 고름", term: "Method picked",
    help: "★3 «어떻게 만들까요?»에서 1분 또는 15분을 고른 사람이에요. «만들기 시작»(★1)보다 뒤 단계예요.",
    formula: "★3에서 고른 창의 수", unit: "명", home: "손님 여정",
  },
  quickReady: {
    label: "책 완성", term: "Preview ready",
    help: "1분 만들기로 무료 미리보기 책이 만들어진 사람이에요.",
    formula: "미리보기 책이 나온 창의 수", unit: "명", home: "지금 테스트",
  },
  paywallSeen: {
    label: "결제창", term: "Paywall view",
    help: "결제 화면(1분 책 잠금·결제창)을 본 사람이에요. 로그인 전·뒤 두 화면 중 한 번만 세요.",
    formula: "결제 화면을 본 창의 수", unit: "명", home: "지금 테스트",
  },
  payStarted: {
    label: "결제 버튼", term: "Checkout start",
    help: "결제창에서 결제하기를 누른 사람이에요.",
    formula: "결제를 누른 창의 수", unit: "명", home: "지금 테스트",
  },
  perVisit: {
    label: "광고 방문 1명당 광고비", term: "Cost per session",
    help: "광고 방문 한 명을 데려오는 데 쓴 돈이에요.",
    formula: "광고비 ÷ 광고 방문", unit: "원", home: "지금 테스트",
  },
  perCta: {
    label: "만들기 버튼 1명당 광고비", term: "Cost per CTA",
    help: "버튼을 누른 한 명을 데려오는 데 쓴 돈 — 결제가 아직 적을 때 광고끼리 견주는 기준이에요.",
    formula: "광고비 ÷ 만들기 버튼", unit: "원", home: "지금 테스트",
  },
  perPaywall: {
    label: "결제창 1명당 광고비", term: "Cost per paywall",
    help: "결제창까지 간 한 명을 데려오는 데 쓴 돈이에요.",
    formula: "광고비 ÷ 결제창", unit: "원", home: "지금 테스트",
  },
  ofVisits: {
    label: "방문 대비", term: "% of sessions",
    help: "그 단계까지 온 사람이 광고 방문의 몇 %인지예요. 퍼널의 큰 숫자는 늘 이 기준이에요 — 방문 231명 중 7명 = 3%, 1명 = 0.4%.",
    formula: "그 단계 ÷ 광고 방문 × 100", unit: "%", home: "지금 테스트",
  },
  stepPass: {
    label: "앞 단계에서 넘어옴", term: "Step conversion",
    help: "바로 앞 단계 사람 중 다음으로 간 비율이에요. 작은 글씨로만 써요 — 7명 중 1명 = 14%처럼 분모가 작으면 크게 보여요.",
    formula: "그 단계 ÷ 앞 단계 × 100", unit: "%", home: "지금 테스트",
  },
  sectionSeen: {
    label: "랜딩 칸까지 내려옴", term: "Scroll reach",
    help: "그 칸이 화면에 40% 넘게 들어온 사람이에요(한 창 = 1명).",
    formula: "그 칸을 본 창의 수", unit: "명", home: "단계 상세",
  },
} as const satisfies Record<string, MetricDef>;

export type MetricId = keyof typeof METRICS;

/** 사전의 «원본 탭» 이름 → 지금 관리자 메뉴 이름(탭 이름이 바뀌어도 사전 값은 그대로 둔다 — 가드가 값을 읽는다). */
export const HOME_TAB_LABEL: Record<MetricDef["home"], string> = {
  "한눈에": "성과 › 돈", "손님 여정": "성과 › 손님 흐름", "광고": "성과 › 광고(자세한 숫자)",
  "단계 상세": "성과 › 제품 반응", "매출·수익": "성과 › 돈", "지금 테스트": "성과 › 광고",
};

/**
 * 숫자가 **어디서 오나** — 지표마다 한 줄. 빠지면 타입 오류(Record가 전부를 요구한다).
 * 퍼널 카운터 = `funnel_events`(창 1회, 운영자·로봇·미리보기 서버 제외) · 원장 = `payment_orders`·`stories` · 메타 = 광고 API.
 */
export const METRIC_SOURCE: Record<MetricId, string> = {
  visits: "퍼널 카운터 landing_view − 메타 검토 접속",
  started: "퍼널 카운터 creation_form_started",
  startRate: "계산(만들기 시작 ÷ 방문)",
  paid: "결제 원장 payment_orders(status=confirmed, 운영자 제외)",
  revenue: "결제 원장 payment_orders 금액 합",
  conversion: "계산(결제 ÷ 방문)",
  costPerPaid: "메타 광고비 ÷ 꼬리표 결제(퍼널 카운터 payment_confirmed)",
  roas: "꼬리표 매출(원장 funnel_source) ÷ 메타 광고비",
  spend: "메타 광고 API spend",
  impressions: "메타 광고 API impressions",
  clicks: "메타 광고 API inline_link_clicks",
  cpm: "계산(광고비 ÷ 노출 × 1000)",
  ctr: "계산(클릭 ÷ 노출)",
  cpc: "계산(광고비 ÷ 클릭)",
  dropRate: "계산(이웃한 두 단계)",
  engaged: "퍼널 카운터 landing_engaged − 메타 검토 접속",
  demoOpened: "퍼널 카운터 demo_opened",
  demoRead: "퍼널 카운터 demo_read",
  demoToStart: "퍼널 카운터 demo_then_start",
  chatRetention: "챗 답변 기록(admin_question_dropoff)",
  gameTouch: "게임 이벤트(admin_game_funnel)",
  inProgress: "책 원장 stories(끝나지 않은 책)",
  aov: "계산(매출 ÷ 결제)",
  buyers: "결제 원장(90일, 계정 단위)",
  repeatRate: "결제 원장(90일, 2회 이상)",
  ltv: "결제 원장(90일)",
  shareRate: "퍼널 카운터 share 단계 ÷ 퍼널 카운터 payment_confirmed (원장 결제와 조금 다를 수 있음)",
  referredVisits: "퍼널 카운터 landing_view(source=share)",
  signups: "계정 원장 auth.users",
  adVisits: "퍼널 카운터 landing_view(꼬리표별) ∧ 메타 링크 클릭",
  reviewVisits: "퍼널 카운터 landing_view(adnoclk + 클릭 초과분)",
  ctaClicked: "퍼널 카운터 landing_cta_clicked",
  methodPicked: "퍼널 카운터 story_start_clicked",
  quickReady: "퍼널 카운터 quick_book_ready",
  paywallSeen: "퍼널 카운터 quick_lock_shown + paywall_shown(한 창 1회)",
  payStarted: "퍼널 카운터 payment_started",
  perVisit: "계산(메타 광고비 ÷ 광고 방문)",
  perCta: "계산(메타 광고비 ÷ 만들기 버튼)",
  perPaywall: "계산(메타 광고비 ÷ 결제창)",
  ofVisits: "계산",
  stepPass: "계산",
  sectionSeen: "퍼널 카운터 landing_seen_*",
};

/** 화면 어디에 뜨나 — 엑셀 «화면별 사용» 시트와 관리자 «지표 사전»이 읽는다. */
export const METRIC_SCREENS: Record<MetricId, readonly string[]> = {
  visits: ["손님 흐름 · 방문", "손님 흐름 · 어디서 왔나", "손님 흐름 · 랜딩을 어디까지 읽나"],
  started: ["손님 흐름 · ★1 주제", "손님 흐름 · 어디서 왔나"],
  startRate: ["지표 사전(화면엔 손님 흐름 비율로)"],
  paid: ["돈 · 결제", "손님 흐름 · 결제 완료(원장으로 맞춤)"],
  revenue: ["돈 · 매출"],
  conversion: ["돈 · 결제 아래 «방문 → 결제»"],
  costPerPaid: ["광고 · 자세한 숫자"],
  roas: ["광고 · 자세한 숫자"],
  spend: ["광고 · 광고비", "광고 · 광고 카드"],
  impressions: ["광고 · 자세한 숫자"],
  clicks: ["광고 · 자세한 숫자", "광고 · 광고 카드 «메타 클릭»"],
  cpm: ["광고 · 자세한 숫자"],
  ctr: ["광고 · 자세한 숫자"],
  cpc: ["광고 · 자세한 숫자"],
  dropRate: ["손님 흐름 · 가장 큰 구멍"],
  engaged: ["손님 흐름 · 랜딩에서 관심"],
  demoOpened: ["손님 흐름 · 랜딩에서 관심"],
  demoRead: ["손님 흐름 · 랜딩에서 관심"],
  demoToStart: ["손님 흐름 · 랜딩에서 관심"],
  chatRetention: ["제품 반응 · 15분 챗"],
  gameTouch: ["제품 반응 · 챗 속 게임"],
  inProgress: ["제품 반응 · 테마"],
  aov: ["돈 · 구매자"],
  buyers: ["돈 · 구매자"],
  repeatRate: ["돈 · 구매자"],
  ltv: ["돈 · 구매자"],
  shareRate: ["돈 · 입소문"],
  referredVisits: ["돈 · 입소문"],
  signups: ["돈 · 가입"],
  adVisits: ["광고 · 광고 방문", "광고 · 퍼널 첫 줄", "광고 · 광고 카드"],
  reviewVisits: ["광고 · 광고 방문 아래", "모든 탭 머리 줄"],
  ctaClicked: ["광고 · 퍼널", "손님 흐름 · 첫 화면에서 누른 버튼", "손님 흐름 · 어디서 왔나"],
  methodPicked: ["광고 · 퍼널 «1분·15분 고름»", "손님 흐름 · ★3 방법"],
  quickReady: ["광고 · 퍼널 «책 완성»", "손님 흐름 · 무료 장 도착(1분)", "광고 · 광고 카드 «동화책 1명»"],
  paywallSeen: ["광고 · 퍼널 «결제창»", "손님 흐름 · 결제창 봄"],
  payStarted: ["손님 흐름 · 결제 시작", "광고 · 자세한 숫자 단계 표"],
  perVisit: ["광고 · 광고 방문 아래", "광고 · 광고 카드 «방문 1명»"],
  perCta: ["광고 · 자세한 숫자 단계 표"],
  perPaywall: ["광고 · 결제창 1명당", "광고 · 광고 카드 «결제창 1명»"],
  ofVisits: ["광고 · 퍼널 큰 %", "손님 흐름 · 방문의 %"],
  stepPass: ["광고 · 퍼널 작은 글씨"],
  sectionSeen: ["손님 흐름 · 랜딩을 어디까지 읽나"],
};

/** 정리하면서 찾은 겹침·충돌과 어떻게 맞췄나 — 엑셀 «겹침·충돌» 시트. */
export const METRIC_CONFLICTS: readonly { what: string; before: string; now: string }[] = [
  { what: "«만들기 시작»이 두 뜻", before: "개요·일일 점검 = ★1 주제 고름, 광고 단계 표 = ★3 1분·15분 고름", now: "«만들기 시작» = ★1만. ★3은 «1분·15분 고름»(methodPicked)" },
  { what: "퍼널 %가 둘", before: "어떤 칸은 방문 대비, 어떤 칸은 앞 단계 대비 — «7명 3%, 1명 14%»", now: "큰 숫자는 늘 «방문 대비»(ofVisits), 앞 단계 대비는 작은 글씨(stepPass)" },
  { what: "방문에 메타 검토 접속 섞임", before: "게시 전 광고에도 방문 20명(머묾 100%·버튼 0)", now: "모든 방문 = 퍼널 카운터 − 메타 검토 접속(reviewVisits). 광고별은 메타 클릭으로 자름(adVisits)" },
  { what: "결제가 두 출처", before: "고객 여정 마지막 칸 = 퍼널 카운터, 개요 = 결제 원장", now: "전체 결제는 원장 하나. 광고별 결제만 꼬리표가 있는 퍼널 카운터(원장에 광고 구분이 약해서)" },
  { what: "결제 단위", before: "«결제 0명»과 «결제 3건»이 섞임", now: "결제는 늘 «건»" },
  { what: "입소문 공유율 분모", before: "퍼널 카운터 결제 ÷ (원장과 다를 수 있음)", now: "그대로 두되 사전에 출처를 적어 둠(SQL 변경 필요 — 보류)" },
  { what: "탭 7~9개에 같은 숫자가 여러 곳", before: "전체 개요·일일 점검·고객 여정·단계 상세·광고 성과·지금 테스트·테스트 비교에 방문·결제·광고 숫자가 겹침", now: "성과 넷(광고·손님 흐름·제품 반응·돈) + 운영 셋. 한 숫자는 한 탭에만 — 일일 점검의 숫자 카드·요약, 개요의 방문·광고 줄, 테스트 비교 탭은 뺌" },
  { what: "테스트 기간 고르기", before: "«영어 (지금)»·«한국어 시절»·L6/L7 — 무엇인지 헷갈림", now: "10/13 리셋(측정 시작) 뒤 숫자만 — 테스트 고르기 없음. 옛 숫자는 보관 표(funnel_events_archive_20261013)" },
  { what: "기간이 섞임", before: "7일 → 한국어 시절 섞임, «지금 테스트부터» → 그날 오전 옛 랜딩 버튼까지 섞임", now: "리셋 뒤 숫자만 있어 어느 기간을 골라도 영어 랜딩 숫자뿐" },
  { what: "광고 방문 자르기가 너무 셈", before: "메타 링크 클릭 0이면 방문 0 — 한국어 시절 광고비 6.3만 원에 방문 0명", now: "안 나간 광고만 0, 링크 클릭이 안 오는 광고는 자르지 않음" },
  { what: "새 광고가 «한국어 시절»로", before: "광고 이름의 L번호로 묶어 t8 광고(이름에 L10 없음)가 빠짐", now: "꼬리표 세대로 묶음 — t8 이상 = 영어" },
];
