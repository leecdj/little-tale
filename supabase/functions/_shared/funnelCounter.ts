// 서버측 익명 퍼널 카운터 — 2026-07-29 마케팅 감사 F4 (remediation W3-3 옵션 b).
//
// 원칙 3개 (전부 계약):
// 1. PII 0 — 단계 이름만 보낸다. 유저ID·IP·스토리ID를 이 모듈에 절대 넘기지 않는다.
//    (개인정보 처리방침 "추적 도구 미사용" 조항과 충돌하지 않는 존립 근거다.)
// 2. 본 흐름 불가침 — await 금지, 실패 무시. 계측이 죽어도 제품은 모른다.
// 3. 키 상한 — ^[a-z0-9_]{1,40}$ 밖이면 버린다(DB RPC에서도 같은 검증 이중).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const VALID_STAGE = /^[a-z0-9_]{1,40}$/;

export function bumpFunnel(stage: string): void {
  try {
    if (!VALID_STAGE.test(stage)) return;
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return;
    const p = createClient(url, key)
      .rpc("increment_funnel_stage", { p_stage: stage })
      /**
       * [운영 계기판 2026-08-04] 증가 결과가 임계에 닿으면 사람을 부른다.
       *
       * 왜 여기인가: 카운터를 올리는 지점이 유일하게 "지금 몇 번째인지"를 아는 자리다.
       * 나중에 배치로 훑으면 그때까지 아무도 모르고, 매 발생마다 보내면 장애 하나가
       * 알림 100개가 된다. 판단은 `alertPolicy.ts`가, 배달은 `slackAlert.ts`가 한다.
       *
       * ⚠️ 원칙 1(PII 0)·2(본 흐름 불가침)는 그대로다 — 나가는 것은 단계 이름과 숫자뿐이고,
       * 실패는 여기서도 삼킨다. RPC가 아직 옛 VOID 버전이면 data가 null이라 알림만 조용히
       * 없다(마이그레이션 적용 전 무중단).
       */
      .then(({ data }) => {
        const count = typeof data === "number" ? data : Number(data);
        if (!Number.isFinite(count)) return;
        return Promise.all([
          import("./alertPolicy.ts"),
          import("./slackAlert.ts"),
        ]).then(([policy, slack]) => {
          if (policy.shouldAlert(stage, count)) slack.sendSlackAlert(stage, count);
        });
      })
      .then(() => undefined, () => undefined);
    // 응답 반환 직전에 불려도 인스턴스 종료로 유실되지 않게 런타임에 수명 위임.
    // (지원 안 하는 런타임이면 그냥 fire-and-forget — 카운터 하나 유실은 무해.)
    const rt = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
    rt?.waitUntil?.(p);
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}
