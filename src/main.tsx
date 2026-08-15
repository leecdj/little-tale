import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { installCrashHandlers } from "./lib/crashReport.ts";

/**
 * 🔴 React 마운트보다 **먼저** 건다 (2026-08-15 · OBS-P0-003).
 *
 * `AppErrorBoundary`는 렌더 트리 안의 예외만 본다. 이벤트 핸들러·타이머·`await` 밖으로
 * 샌 rejection, 그리고 **마운트 자체가 죽는 경우**는 boundary를 통과하지 못하고 콘솔에서
 * 끝난다. 실측에서 실패를 본 세션 13건 중 10건이 종류 불명이었던 몫의 대부분이 여기다.
 *
 * 계측이 앱보다 앞서지만 비용은 없다 — 핸들러 두 개를 걸 뿐이고, 실제 보고는
 * 그때 가서 동적 import한다(크래시 문맥에서 무거운 모듈을 정적으로 물지 않는다).
 */
installCrashHandlers();

createRoot(document.getElementById("root")!).render(<App />);
