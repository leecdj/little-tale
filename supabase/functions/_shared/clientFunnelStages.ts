/**
 * clientFunnelStages.ts — 클라이언트가 보고할 수 있는 퍼널 단계의 **닫힌 목록**.
 *
 * 왜 화이트리스트인가: 기존 퍼널 단계는 전부 서버가 자기 실행 중에 스스로 기록한다
 * (`bumpFunnel` 호출부 = Edge 내부). 그런데 결제 전환의 결정적 3단계는 **서버를 거치지
 * 않는 프런트 이벤트**라 그 방식으로는 영원히 관측되지 않는다:
 *   - 페이월을 봤는가         → 모달 오픈은 클라 상태 변화일 뿐
 *   - 계정을 만들었는가       → `supabase.auth.updateUser` 직접 호출(우리 Edge 경유 아님)
 *   - 결제를 시작했는가       → mock 모드에선 `create-payment-order`조차 안 부른다
 * 그래서 클라가 단계 이름을 보내는 경로를 하나 연다. 열되, **아무 문자열이나 못 넣게**
 * 서버가 목록을 소유한다(클라 문자열 미신뢰 — submit-survey와 같은 원칙).
 *
 * PII 0 계약(funnelCounter.ts와 동일): 이 목록의 원소는 단계 이름뿐이다. 유저ID·스토리ID·
 * IP를 이 경로에 실을 수 없고, 실으려면 이 파일을 고쳐야 하므로 리뷰에 걸린다.
 */

/** 클라이언트가 보고 가능한 단계 — 이 목록 밖은 전부 거부한다. */
export const CLIENT_FUNNEL_STAGES = [
  /**
   * 랜딩(`/`)을 봤다 = **퍼널 전체의 분모**.
   * 여기가 없으면 최상단이 `chat_q1`이라 "랜딩까지 왔다가 시작도 안 한" 이탈이 통째로 안 보인다
   * (수익화 감사 MON-P1-001 · 계측 설계). 세션당 1회라 대략 세션 수에 대응한다.
   */
  "landing_view",
  /**
   * "만들기"를 눌렀다 = **챗 진입 시도**. 랜딩과 chat_q1 사이의 잃어버린 분모.
   * 로그인 게이트(`chatEntryGate.ts`) 판정 **전**에 찍는다 — 게이트가 켜지든 꺼지든
   * 같은 뜻이어야 게이트 도입 전후를 비교할 수 있다.
   */
  "story_start_clicked",
  /**
   * 로그인 게이트가 로그인 화면으로 보냈다. `story_start_clicked` 대비 비율이 **게이트 비용**이다.
   * 이게 없으면 "챗 시작이 줄었다"를 게이트 탓인지 다른 이유인지 영영 구분 못 한다.
   */
  "chat_gate_blocked",
  /**
   * 로그인 왕복 후 돌아와 시작 의도가 복원됐다(`pendingStoryStart`).
   * `chat_gate_blocked` 대비 비율 = **게이트 회수율**. 낮으면 게이트가 이탈을 만든 것이다.
   */
  "chat_gate_returned",
  /** 결제 모달이 열렸다 = 유저가 지갑 앞에 섰다. 가입 벽 손실의 **분모**. */
  "paywall_shown",
  /** 익명 → 이메일 계정 업그레이드 성공. 가입 벽을 **통과한** 수. */
  "account_created",
  /** 결제 실행 직전(어른확인·약관 통과 후). 결제창까지 **도달한** 수. */
  "payment_started",
] as const;

export type ClientFunnelStage = (typeof CLIENT_FUNNEL_STAGES)[number];

/** 클라가 보낸 값이 허용된 단계인가. 타입 가드 겸용. */
export function isClientFunnelStage(v: unknown): v is ClientFunnelStage {
  return typeof v === "string" && (CLIENT_FUNNEL_STAGES as readonly string[]).includes(v);
}
