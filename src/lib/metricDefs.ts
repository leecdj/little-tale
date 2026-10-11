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
  home: "한눈에" | "손님 여정" | "광고";
}

export const METRICS = {
  visits: {
    label: "방문",
    term: "Sessions",
    help: "랜딩(첫 화면)을 연 사람 수예요. 같은 브라우저 창에서 여러 번 열어도 한 번만 세요. 운영자 계정·검색 로봇은 빼요.",
    formula: "랜딩을 연 창의 수", unit: "명", home: "한눈에",
  },
  started: {
    label: "만들기 시작",
    term: "Start",
    help: "별 퀘스트 첫 단계(★1 주제 고르기)를 누른 사람이에요. «관심이 생겨 손을 댄 사람»으로 보면 돼요.",
    formula: "★1을 고른 창의 수", unit: "명", home: "한눈에",
  },
  startRate: {
    label: "시작률",
    term: "Start rate",
    help: "방문한 사람 중 만들기를 시작한 비율이에요. 첫 화면이 마음을 움직였는지 보는 숫자예요.",
    formula: "만들기 시작 ÷ 방문 × 100", unit: "%", home: "한눈에",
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
} as const satisfies Record<string, MetricDef>;

export type MetricId = keyof typeof METRICS;
