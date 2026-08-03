// 서버측 익명 퍼널 카운터 — 2026-07-29 마케팅 감사 F4 (remediation W3-3 옵션 b).
//
// 원칙 3개 (전부 계약):
// 1. PII 0 — 단계 이름과 **집계 축**만 보낸다. 유저ID·IP·스토리ID를 이 모듈에 절대 넘기지 않는다.
//    (개인정보 처리방침 "추적 도구 미사용" 조항과 충돌하지 않는 존립 근거다.)
// 2. 본 흐름 불가침 — await 금지, 실패 무시. 계측이 죽어도 제품은 모른다.
// 3. 키 상한 — ^[a-z0-9_]{1,40}$ 밖이면 버린다(DB RPC에서도 같은 검증 이중).
//
// [차원화 2026-08-04] 단계 이름에 차원을 문자열로 끼워 넣던 방식(`landing_view__insta`)을
// 실컬럼으로 바꿨다. 파서가 `__`를 하나만 읽어 **유입경로와 실험군을 동시에 볼 수 없었다.**
// 설계: docs/superpowers/specs/2026-08-04-metrics-system-design.md §3
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const VALID_STAGE = /^[a-z0-9_]{1,40}$/;

/**
 * 집계 축. 전부 선택 사항이다 — **기존 호출부 10곳을 한 줄도 고치지 않아도 된다.**
 * (공유 코드의 시그니처를 깨면 한 곳만 놓쳐도 그 단계의 계측이 조용히 죽는다.)
 */
export interface FunnelDims {
  /** 0~23 UTC. 생략하면 **서버 현재 시각**을 쓴다 — 서버 이벤트는 서버 시각이 진실이다. */
  hour?: number;
  /** 유입경로. 클라이언트만 안다(광고 링크의 `?src=`). 서버 이벤트는 'direct'. */
  source?: string;
  /** A/B 실험군. 배정은 클라이언트가 한다. */
  variant?: string;
  /** **방문자**의 시장(브라우저 언어). "어느 나라를 열 가치가 있나"를 묻는 축. */
  market?: string;
  /**
   * 사용자가 고른 **책 언어**. `market`과 다른 축이다 — 이 제품은 채팅은 한국어로 하고
   * 책만 다른 언어를 고를 수 있어서, 한국 방문자(`market: ko`)가 영어 책(`bookLang: en`)을
   * 만들 수 있다. 섞으면 해외를 여는 순간 시장별 퍼널의 분모와 분자가 다른 사람을 가리킨다.
   */
  bookLang?: string;
}

export function bumpFunnel(stage: string, dims?: FunnelDims): void {
  try {
    if (!VALID_STAGE.test(stage)) return;
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return;

    // 시각을 호출부에 요구하지 않는 이유: 요구하면 10곳이 각자 계산하고, 한 곳이 빠지면
    // 그 단계만 시간대 없이 쌓여 시간대 차트에 구멍이 난다. 여기서 한 번만 정한다.
    const hour = Number.isInteger(dims?.hour) ? dims!.hour! : new Date().getUTCHours();

    const p = createClient(url, key)
      .rpc("increment_funnel_stage_dim", {
        p_stage: stage,
        p_hour: hour,
        // 값 검증은 DB가 한 번 더 한다(안전값으로 접는다). 여기선 기본값만 채운다.
        p_source: dims?.source ?? "direct",
        p_variant: dims?.variant ?? "none",
        p_market: dims?.market ?? "unknown",
        p_book_lang: dims?.bookLang ?? "none",
      })
      /**
       * [운영 계기판 2026-08-04] 증가 결과가 임계에 닿으면 사람을 부른다.
       *
       * 왜 여기인가: 카운터를 올리는 지점이 유일하게 "지금 몇 번째인지"를 아는 자리다.
       * 나중에 배치로 훑으면 그때까지 아무도 모르고, 매 발생마다 보내면 장애 하나가
       * 알림 100개가 된다. 판단은 `alertPolicy.ts`가, 배달은 `slackAlert.ts`가 한다.
       *
       * ⚠️ 원칙 1(PII 0)·2(본 흐름 불가침)는 그대로다 — 나가는 것은 단계 이름과 숫자뿐이고,
       * 실패는 여기서도 삼킨다.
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
