import { useState } from "react";

/**
 * useReopenKey — "닫힘→열림" 전이 때만 증가하는 카운터. `<Comp key={useReopenKey(open)} />`로
 * 쓰면 재오픈마다 컴포넌트를 강제 리마운트해 내부 state를 전부 초기화한다.
 *
 * ## 왜 `key={open}`(boolean 그대로)이 아닌가 [Fix round 2 — "also fix" 처방을 정확화]
 * 검수자 처방은 `key={open}`이었다. 그대로 하면 **닫힐 때도** 리마운트된다 — `open`이
 * true→false로 바뀌는 순간에도 key가 바뀌므로, `DialogContent`의 닫힘 전환
 * (`data-[state=closed]:animate-out fade-out-0 zoom-out-95 slide-out-…`, `duration-200`)이
 * 재생될 기회 자체가 없다. Radix의 `Presence`는 `open=false`가 된 뒤에도 애니메이션이 끝날
 * 때까지 DOM에 남아 있다가 스스로 걷어내는 방식인데, 그 유지 주체(컴포넌트 인스턴스)가
 * key 교체로 먼저 죽어버리면 지킬 것이 없다 — 페이드 없이 순간 증발한다.
 *
 * 이 훅은 그래서 **여는 전이(false→true)에서만** 카운터를 올린다. 닫히는 전이·열려 있는
 * 동안의 리렌더는 카운터가 그대로라 같은 컴포넌트 인스턴스가 살아남고, Presence의 닫힘
 * 애니메이션이 종전과 동일하게 끝까지 돈다. 다음에 다시 열릴 때만 새 인스턴스로 시작해
 * (`agreedTerms`·`isPaying`·`payEmailError` 등 열거되지 않은 state까지) 깨끗해진다.
 *
 * 구현은 "prop이 바뀌면 렌더 중에 state를 맞춘다"는 React 공식 패턴
 * (react.dev "Adjusting some state when a prop changes")을 그대로 쓴다 — effect 한 틱 늦게
 * 반응하지 않고, 이 렌더에서 곧바로 새 key를 계산해 그 렌더 자체가 새 인스턴스로 커밋된다.
 */
export function useReopenKey(open: boolean): number {
  const [epoch, setEpoch] = useState(0);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setEpoch((e) => e + 1);
  }
  return epoch;
}
