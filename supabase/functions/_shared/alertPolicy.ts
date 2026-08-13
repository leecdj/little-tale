/**
 * alertPolicy.ts — "언제 사람을 부를 것인가"의 단일 정의.
 *
 * 왜 별도 파일인가: 발송(slackAlert.ts)은 Deno·네트워크에 묶여 있어 node 유닛테스트가
 * 못 부른다. 정작 틀리면 아픈 것은 발송이 아니라 **판단**이다 —
 * 안 울려야 할 때 울리면 무시하게 되고, 울려야 할 때 침묵하면 없느니만 못하다.
 * 그래서 판단만 순수 함수로 떼어 여기서 잠근다.
 *
 * 경보의 가치는 **울리지 않는 날**에 있다. 노이즈를 걷어내는 규칙 3개:
 * 1. info는 절대 보내지 않는다 — 화면(/admin)에서만 본다.
 * 2. 임계에서만 보낸다. 매 발생마다 보내면 장애 하나가 알림 100개가 된다.
 * 3. warning은 첫 건에 깨우지 않는다(3건부터). critical만 1건부터.
 *
 * ⚠️ 카운트의 의미: `trackFunnel`이 세션당 1회로 거르므로 이 숫자는 시도 횟수가 아니라
 * **겪은 세션 수**다. `err_login: 1` = "한 사람이 로그인에 실패했다"이지 "1번 실패"가 아니다.
 * 임계값을 읽을 때 이걸 기준으로 봐야 한다.
 *
 * 🔗 심각도 분류는 `migrations/20260804000000_admin_dashboard.sql`의 `admin_error_feed`
 *    CASE와 **같아야 한다**(화면과 Slack이 갈리면 안 된다). `alertPolicy.test.ts`가
 *    그 SQL을 직접 읽어 동기화를 강제한다.
 */

export type AlertSeverity = "critical" | "warning" | "info";

/** 돈과 계정이 막힌 것 — 밤이어도 알아야 한다. */
export const CRITICAL_STAGES = ["err_login", "err_payment", "budget_img_100"] as const;

/**
 * 사용자가 나쁜 경험을 했지만 매출 경로는 살아 있다 — 아침에 알아도 된다.
 *
 * `err_safety_blocked` [CS-P0-002]: 모델이 안전을 이유로 생성을 거부한 건.
 * 부적절한 요청이 실제로 들어왔다는 **유일한 증거**인데 종전엔 console.warn에서 끝나
 * 아무에게도 도달하지 않았다. 그렇다고 critical(1건부터 밤에 깨움)로 두면 오차단 하나에
 * 새벽에 깨는 구조가 된다 — 우리 이야기엔 어두운 동굴·늑대 같은 정상 위기 비트가 있다.
 * ⚠️ 발생률을 한 번도 측정한 적이 없다. 런칭 후 노이즈로 판명되면 임계를 올린다.
 */
export const WARNING_STAGES = ["err_image", "err_book", "budget_img_90", "err_safety_blocked"] as const;

/** 심각도별 알림 임계(그 날의 누적 세션 수). 이 값에 **정확히 닿을 때만** 보낸다. */
export const ALERT_THRESHOLDS: Record<Exclude<AlertSeverity, "info">, readonly number[]> = {
  // 1건부터: 결제·로그인이 한 명에게라도 막혔으면 그건 이미 사고다.
  critical: [1, 5, 20, 100],
  // 3건부터: 그림 한 장 실패는 일상이다. 셋이 겹치면 패턴이다.
  warning: [3, 20, 100],
};

/** 유입경로 접미사(`err_login__insta`)를 벗긴다 — 정책은 광고별로 갈리지 않는다. */
export function baseStage(stage: string): string {
  const i = stage.indexOf("__");
  return i < 0 ? stage : stage.slice(0, i);
}

export function severityOf(stage: string): AlertSeverity {
  const base = baseStage(stage);
  if ((CRITICAL_STAGES as readonly string[]).includes(base)) return "critical";
  if ((WARNING_STAGES as readonly string[]).includes(base)) return "warning";
  return "info";
}

/**
 * 이 단계가 이 카운트에 닿았을 때 사람을 부를 것인가.
 *
 * `count`는 증가 **후** 값이다(RPC가 돌려주는 값). 임계와 정확히 같을 때만 true —
 * `>=`로 쓰면 임계를 넘긴 뒤 모든 발생이 알림이 되어 규칙 2가 무너진다.
 * (budgetAlarm의 `===` 판정과 같은 이유. 그쪽 주석에 실패 사례가 있다.)
 */
export function shouldAlert(stage: string, count: number): boolean {
  if (!Number.isInteger(count) || count <= 0) return false;
  const sev = severityOf(stage);
  if (sev === "info") return false;
  return ALERT_THRESHOLDS[sev].includes(count);
}

/** 사람이 읽을 한 줄. 알림에서 먼저 보이는 문장이라 원인보다 **무엇이 막혔는지**를 앞세운다. */
export function alertHeadline(stage: string, count: number): string {
  const base = baseStage(stage);
  const label: Record<string, string> = {
    err_login: "로그인이 실패하고 있습니다",
    err_payment: "결제가 실패하고 있습니다",
    err_image: "그림 생성이 실패하고 있습니다",
    err_book: "책 생성이 실패하고 있습니다",
    budget_img_90: "그림 예산 90% 도달 — 오늘 안에 막힐 수 있습니다",
    budget_img_100: "그림 예산 100% — 지금 그림 생성이 실패 중입니다",
    // [CS-P0-002] 받는 사람이 **무엇을 해야 하는지** 알 수 있게 쓴다. "안전 차단 발생"만으로는
    // 그게 부적절한 입력인지 필터 오차단인지 구분이 안 되고, 둘은 조치가 정반대다.
    err_safety_blocked: "AI가 안전을 이유로 그림 생성을 거부했습니다 — 입력이 부적절했거나 필터가 헛짚은 것입니다",
  };
  const what = label[base] ?? `${base} 발생`;
  return `${what} (오늘 ${count}명)`;
}
