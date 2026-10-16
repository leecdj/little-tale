/**
 * crashReport.ts — **예상 밖 실패**가 계기판에 도달하게 한다.
 *
 * ## 왜 (2026-08-15 · 관측 감사 OBS-P0-003)
 * 프로덕션 실측: 실패를 본 세션 **13건** 중 종류가 붙은 것은 **3건**뿐.
 * **10건은 무슨 일이 났는지 모른다.** 계측(`err_login`·`err_image`…)이 전부 "우리가
 * 예상한 실패 지점"에만 심겨 있어서, 예상 밖으로 죽으면 콘솔에만 남고 아무 데도 안 간다.
 *
 * ## 왜 Sentry가 아닌가 (감사 제안을 따르지 않은 이유)
 * 🔴 [2026-10-16 정정] 종전 근거는 **"처리방침이 추적 도구 미사용을 약속한다"**였다.
 * 그 약속은 메타 픽셀 설치로 **끝났다**(처리방침 제2조 행태정보 · 제11조). 줄 번호 인용도
 * 이미 낡아 있었다. 그래도 **결론은 그대로다** — Sentry 를 안 쓰는 이유가 이제 문구가 아니라
 * 비용과 범위이기 때문이다: 픽셀은 **광고 최적화 신호**(표준 이벤트 이름뿐)이고 Sentry 는
 * **오류 본문·스택·사용자 문맥**을 외부로 보낸다. 아동 서비스에서 그 둘은 전혀 다른 무게다.
 * 이 결함을 닫는 데 필요하지도 않다 — 우리에겐 이미 카운터 경로가 있다.
 * 새 인프라 0 · 번들 증가 ~0 · 외부 계정 0으로 같은 질문("무엇이 깨졌나")에 답한다.
 *
 * ## 🔴 화면까지 닿아야 끝이다
 * 카운터에 쌓는 것만으로는 **아무도 안 본다.** `admin_error_feed`의 통과 패턴에
 * `crash\_%`를 넣어야 /admin 에러 피드에 뜬다(migration `20260815150000`).
 * 초판은 그 한 줄이 없어 "데이터는 쌓이는데 화면엔 없는" orphan이었다(검수가 잡았다).
 * 계측의 완성은 producer가 아니라 **consumer**다 — 새 종류를 늘릴 때 그 패턴도 함께 본다.
 *
 * ## 계약 (기존 계측과 동일)
 * 1. **본 흐름 불가침** — 이 파일의 어떤 실패도 밖으로 던지지 않는다. 크래시 보고가
 *    크래시를 만들면 안 된다.
 * 2. **PII 0** — 나가는 것은 **종류 이름 하나**뿐이다. 에러 메시지·스택·URL을 싣지 않는다.
 *    메시지엔 이메일·스토리ID가 섞인다(`clientFunnelStages.ts`가 같은 이유로 화이트리스트다).
 * 3. **세션 1회** — `trackFunnel`의 기존 가드를 그대로 탄다. 한 세션이 같은 종류로
 *    100번 죽어도 1로 센다(무한 루프 방어를 겸한다).
 */
import { failureKind, type FailureKind } from '@/lib/errorInWorld';
import type { ClientFunnelStage } from '@/lib/funnelClient';

/** 종류 → 단계 이름. 화이트리스트(`_shared/clientFunnelStages.ts`)와 한 벌이다. */
export function crashStage(kind: FailureKind): ClientFunnelStage {
  return `crash_${kind}` as ClientFunnelStage;
}

/**
 * 이 실패를 종류와 함께 기록한다.
 *
 * ⚠️ `funnelClient`를 **정적 import 하지 않는다.** 여긴 크래시 문맥이다 — 계측 모듈
 * (supabase client 포함)이 어떤 상태로 죽어 있든 이 호출이 호출부를 끌고 들어가면 안 된다.
 * `AppErrorBoundary`가 같은 이유로 같은 방식을 쓴다.
 */
export function reportCrash(err: unknown, kindOverride?: FailureKind): void {
  try {
    const kind = kindOverride ?? failureKind(err);
    void import('@/lib/funnelClient')
      .then((m) => m.trackFunnel(crashStage(kind)))
      .catch(() => {});
  } catch {
    /* 크래시 보고가 크래시를 만들지 않는다 */
  }
}

/** 중복 설치 방지 — HMR·재마운트에서 핸들러가 겹쳐 쌓이면 같은 실패를 여러 번 센다. */
let installed = false;

/**
 * React **밖에서** 죽는 것을 잡는다.
 *
 * `AppErrorBoundary`는 렌더 트리 안의 예외만 본다. 이벤트 핸들러·타이머·`await` 밖으로
 * 샌 rejection은 boundary를 통과하지 못하고 콘솔에서 끝난다 — 감사가 말한 "예상 밖"의
 * 대부분이 여기다.
 *
 * 🔴 `main.tsx`에서 **React 마운트보다 먼저** 부른다. 마운트 중에 죽는 것도 잡으려면
 *    핸들러가 그 전에 서 있어야 한다.
 */
export function installCrashHandlers(win: Window & typeof globalThis = window): void {
  if (installed) return;
  installed = true;
  try {
    win.addEventListener('error', (e: ErrorEvent) => {
      // 크로스오리진 스크립트는 브라우저가 "Script error."로만 준다 → 종류 판정 불가.
      // 그래도 센다: **무엇인지 모르는 실패가 얼마나 있는지**가 이 지표의 목적이다.
      reportCrash(e.error ?? e.message);
    });
    win.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => {
      reportCrash(e.reason);
    });
  } catch {
    /* 핸들러를 못 걸어도 앱은 돈다 */
  }
}

/** 테스트 전용 — 설치 플래그를 되돌린다. */
export function resetCrashHandlersForTest(): void {
  installed = false;
}
