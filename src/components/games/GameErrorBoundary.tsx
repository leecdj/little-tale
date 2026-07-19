/**
 * [게임 배선] 게임 오버레이 에러 바운더리 — 타이밍 계약 D11
 *
 * ## 왜 필요한가
 * 배선 후 게임은 **답변 확정의 필수 단계**가 된다(`handleSendMessage`가 게임 종료 후에
 * 발사되므로). 게임이 렌더 예외로 죽으면 보관 중인 답변이 영영 flush되지 않아
 * **그 턴이 영구히 멈춘다.**
 *
 * ⚠️ 에셋 실패는 여기 해당 없다 — `spriteCutout`이 `catch`·`onerror`로 항상 resolve해
 * `Promise.all`이 reject되지 않는다(감사에서 확인). 문제는 렌더 예외다.
 *
 * ## 정책
 * 예외가 나면 게임을 포기하고 **이야기는 계속 진행한다.**
 * 우선순위 ①은 런칭 품질·결제 안정이고, 게임은 가산점이지 이야기의 필수 단계가 아니다.
 */
import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** 예외 시 호출 — 호출부가 게임을 닫고 답변을 확정한다 */
  onError: () => void;
};

type State = { failed: boolean };

export class GameErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // 조용히 삼키지 않는다 — 원인을 남겨야 고칠 수 있다
    console.error("[game] 렌더 예외 — 게임을 건너뛰고 이야기를 계속합니다", error, info.componentStack);
    this.props.onError();
  }

  render(): ReactNode {
    // 폴백 UI는 없다. 호출부가 onError에서 오버레이를 언마운트하므로 순간만 비어 있다.
    return this.state.failed ? null : this.props.children;
  }
}
