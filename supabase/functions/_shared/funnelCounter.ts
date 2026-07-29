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
      .then(() => undefined, () => undefined);
    // 응답 반환 직전에 불려도 인스턴스 종료로 유실되지 않게 런타임에 수명 위임.
    // (지원 안 하는 런타임이면 그냥 fire-and-forget — 카운터 하나 유실은 무해.)
    const rt = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
    rt?.waitUntil?.(p);
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}
