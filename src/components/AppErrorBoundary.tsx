import { Component, type ErrorInfo, type ReactNode } from "react";
import { GameGlyph } from "@/components/GameGlyph";
import { Button } from "@/components/ui/button";

/**
 * AppErrorBoundary — 앱 최상위 렌더 예외 안전망.
 *
 * ## 왜 필요한가 (2026-07-26 감사)
 * 이 앱에 존재하던 유일한 boundary는 `GameErrorBoundary`(게임 오버레이 전용)뿐이었다.
 * 그래서 **게임 밖 어디서든** 렌더 예외가 나면 React 트리가 통째로 언마운트되고
 * 아이는 **흰 화면**을 본다 — 돌아갈 길도, 무슨 일인지 알 방법도 없다.
 * `App.tsx`의 `<Suspense fallback={null}>`도 lazy 청크 로드 실패 시 아무것도 안 그린다.
 *
 * ## 설계
 * - **글자를 적게** — 프리리더가 읽어야 하는 문턱을 만들지 않는다. 문구 1줄 + 버튼 2개
 * - **in-world 어조** — "오류가 발생했습니다"가 아니라 컴패니언의 말투
 * - 원문 에러는 **화면에 절대 안 띄우고** 콘솔에만 남긴다(디버깅은 유지, 노출은 차단)
 * - "다시 해보기"는 boundary 상태만 리셋한다. 그래도 안 되면 "처음으로"가 탈출구
 *
 * ⚠️ 이 boundary는 **렌더 예외만** 받는다. rAF 루프·이벤트 핸들러·비동기 콜백의 예외는
 * React 트리 밖이라 잡히지 않는다(게임 rAF 루프는 별건 — 감사 P1-4).
 */
interface Props {
  children: ReactNode;
}
interface State {
  failed: boolean;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // 콘솔에는 원문 그대로 — 화면에만 안 내보낸다
    console.error("[AppErrorBoundary]", error, info.componentStack);
    // [OBS-P0-003] 이 화면(흰 화면 대체)이 뜬 세션을 계기판에서 센다 — 3rd-party 에러
    // 추적이 0건이라 이게 유일한 크래시 가시성이다. 단계 이름만 나간다(PII 0).
    // ⚠️ 정적 import 금지: 여긴 크래시 문맥이다 — 계측 모듈(supabase client 포함)이
    // 어떤 상태로 죽어 있든 boundary 렌더와 복구 버튼은 살아야 한다. 계측은 덤이고
    // 화면이 본체다.
    void import("@/lib/funnelClient")
      .then((m) => m.trackFunnel("error_shown"))
      .catch(() => {});
    /**
     * [2026-08-15 · OBS-P0-003] `error_shown`은 "실패를 봤다"만 센다 — 실측에서 13건 중
     * **10건이 정체 불명**이었다. 여기서 죽은 것은 **렌더 예외**로 확정이므로 종류를 붙인다.
     *
     * 왜 `failureKind(error)`가 아니라 `'render'` 고정인가: 렌더 중 터진 예외의 메시지는
     * 원인(네트워크·청크…)을 담을 수도 있지만 **이 자리에서 확실한 사실은 "렌더가 죽었다"**
     * 하나다. 메시지로 추정해 다른 칸에 넣으면 boundary가 실제로 얼마나 뜨는지가 흐려진다.
     * 청크 실패는 `lazyRoute`가 먼저 잡아 재적재하므로 여기까지 오는 경우가 드물다(App.tsx).
     */
    void import("@/lib/crashReport")
      .then((m) => m.reportCrash(error, "render"))
      .catch(() => {});
  }

  private handleRetry = () => {
    this.setState({ failed: false });
  };

  private handleHome = () => {
    // boundary가 이미 트리를 버린 상태라 router navigate가 안전하지 않다 → 전체 재적재
    window.location.href = "/";
  };

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
        <GameGlyph name="sparkle" className="h-16 w-16 text-primary" aria-hidden />
        <p className="text-lg font-bold text-foreground">앗, 이야기가 잠깐 멈췄어요</p>
        <p className="text-sm text-muted-foreground">다시 해볼까요?</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button onClick={this.handleRetry} className="min-h-11 px-6">
            다시 해보기
          </Button>
          <Button variant="outline" onClick={this.handleHome} className="min-h-11 px-6">
            처음으로
          </Button>
        </div>
      </div>
    );
  }
}
