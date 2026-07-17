/**
 * 모바일 세로 진입 시 가로모드 유도 오버레이 (비차단 — 세로도 정식 지원).
 * 노출 조건: 세로 + 폰 폭(<768) + 세로 높이 ≥768 — 즉 "돌리면 가로 폭 ≥768"이 되는 기기만.
 * (가로 폭 <768 소형 폰은 가로 레이아웃이 미최적이라 유도하지 않음 — flipbookDims 모바일 경로 참조)
 * 해제: 탭(아무 곳) / 회전 감지 — 이후 세션 내 재노출 없음(sessionStorage).
 */
import { useEffect, useState } from "react";

const MEDIA_QUERY = "(orientation: portrait) and (max-width: 767px) and (min-height: 768px)";
const DISMISS_KEY = "lt-rotate-hint-dismissed";

// 락다운 인앱 브라우저 등에서 sessionStorage 접근이 throw해도 화면(결제 퍼널)을 죽이지 않는다
const isDismissedStored = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return true; // 저장 불가 환경 = 세션 1회 보장 불가 → 아예 안 띄우는 쪽이 안전
  }
};
const storeDismissed = () => {
  try {
    sessionStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* no-op */
  }
};

export const RotateHintOverlay = () => {
  const [dismissed, setDismissed] = useState(
    () => typeof window === "undefined" || isDismissedStored(),
  );
  const [portraitPhone, setPortraitPhone] = useState(
    () => typeof window !== "undefined" && window.matchMedia(MEDIA_QUERY).matches,
  );

  useEffect(() => {
    const mql = window.matchMedia(MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      setPortraitPhone(e.matches);
      // 회전했다 = 안내 목적 달성 — 세로로 돌아와도 다시 띄우지 않는다
      if (!e.matches) {
        storeDismissed();
        setDismissed(true);
      }
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  if (dismissed || !portraitPhone) return null;

  const dismiss = () => {
    storeDismissed();
    setDismissed(true);
  };

  return (
    <div
      role="dialog"
      aria-label="화면 회전 안내"
      onClick={dismiss}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-foreground/60 backdrop-blur-sm animate-fade-in"
    >
      <svg
        viewBox="0 0 48 48"
        className="h-20 w-20 animate-rotate-hint motion-reduce:animate-none"
        aria-hidden="true"
      >
        <rect
          x="15"
          y="6"
          width="18"
          height="36"
          rx="4.5"
          fill="none"
          stroke="hsl(var(--primary-foreground))"
          strokeWidth="3"
        />
        <circle cx="24" cy="37.5" r="1.8" fill="hsl(var(--primary-foreground))" />
      </svg>
      <p className="px-8 text-center text-xl font-bold leading-relaxed break-keep text-primary-foreground">
        폰을 옆으로 눕히면
        <br />더 크게 볼 수 있어요!
      </p>
      <button
        onClick={dismiss}
        className="touch-target rounded-full bg-card/90 px-5 py-2.5 text-base font-semibold text-foreground shadow-md active:scale-[0.97] transition-all duration-150"
      >
        이대로 볼래요
      </button>
    </div>
  );
};
