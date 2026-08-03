/**
 * slackAlert.ts — 경보를 사람에게 배달한다.
 *
 * 계약 3개 (funnelCounter.ts와 같은 규율):
 * 1. **본 흐름 불가침** — await 금지·실패 무시. 알림이 죽어도 제품은 모른다.
 *    (알림을 보내다가 결제가 느려지면 그게 더 큰 사고다.)
 * 2. **PII 0** — 단계 이름과 숫자만 나간다. 에러 메시지·이메일·스토리ID를 싣지 않는다.
 *    Slack은 외부 서비스이고, 한 번 나간 것은 회수할 수 없다.
 * 3. **시크릿 없으면 조용히 침묵** — `SLACK_WEBHOOK_URL` 미주입 상태가 정상 경로다
 *    (로컬·프리뷰). 없다고 에러를 던지면 계측이 본 흐름을 죽인다.
 *
 * 판단(언제 부를까)은 여기 없다 — `alertPolicy.ts`가 소유한다. 이 파일은 배달만 한다.
 */
import { alertHeadline, severityOf } from "./alertPolicy.ts";

const EMOJI: Record<string, string> = { critical: "🚨", warning: "⚠️", info: "ℹ️" };

export function sendSlackAlert(stage: string, count: number): void {
  try {
    const url = Deno.env.get("SLACK_WEBHOOK_URL");
    if (!url) return; // 계약 3

    const sev = severityOf(stage);
    const text = `${EMOJI[sev] ?? "ℹ️"} *${alertHeadline(stage, count)}*`;

    const p = fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        blocks: [
          { type: "section", text: { type: "mrkdwn", text } },
          {
            type: "context",
            elements: [{
              type: "mrkdwn",
              // 계기판 주소를 같이 보낸다 — 알림을 받은 사람이 다음에 할 일이 "열어보기"다.
              text: `\`${stage}\` · <https://littletale.co.kr/admin|계기판 열기>`,
            }],
          },
        ],
      }),
    }).then(() => undefined, () => undefined);

    // 응답 반환 직전에 불려도 인스턴스 종료로 유실되지 않게 런타임에 수명 위임(bumpFunnel과 동일).
    const rt = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
    rt?.waitUntil?.(p);
  } catch {
    /* 경보는 절대 본 흐름을 죽이지 않는다 */
  }
}
