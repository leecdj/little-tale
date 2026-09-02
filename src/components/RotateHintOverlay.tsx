/**
 * 동화책 뷰어(PreviewStory) 전용 — 세로 진입 시 가로 읽기 유도 (비차단, 세로도 정식 지원).
 * 채팅방(StoryStudio)에는 쓰지 않는다: 2026-07-18 사용자 결정 — 채팅은 세로가 몰입감이 낫다.
 *
 * 노출 조건: 세로 + 폰 폭(<768) + 터치 기기.
 * ⚠️ 과거 `min-height: 768px` 게이트가 있었으나 iOS Safari는 주소창·탭바가 레이아웃 뷰포트를
 * 깎아 iPhone 14 Pro Max 세로조차 768 미만으로 잡혀 오버레이가 전혀 안 떴다(2026-07-18 실사용 리포트).
 * 가로 레이아웃은 이제 소형 폰까지 대응하므로(flipbookDims) 높이 게이트를 제거한다.
 *
 * 해제: 탭(아무 곳) / 회전 감지 — 이후 세션 내 재노출 없음(sessionStorage).
 */
import { useEffect, useState } from "react";
import { chatShellCopy } from "@/lib/chatShellCopy";

const MEDIA_QUERY = "(orientation: portrait) and (max-width: 767px) and (pointer: coarse)";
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

/** 언어는 호출부가 준다 — 이 컴포넌트는 지금 렌더되지 않지만(2026-07-22 은퇴),
 *  되살리는 사람이 언어를 다시 붙일 필요는 없게 둔다. */
export const RotateHintOverlay = ({ language }: { language?: string } = {}) => {
  const copy = chatShellCopy(language);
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
      {/* ⚠️ 글자·선은 `text-white`다 — `--primary-foreground`(짙은 잉크)를 쓰면 안 된다.
          그 토큰은 `bg-primary`(밝은 코랄) 위 잉크 전용이고, 여기 배경은 `bg-foreground/60~70`
          어두운 스크림이라 잉크를 얹으면 글씨가 사라진다. 2026-08-14 접근성 변경에서 분리했다. */}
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
          stroke="white"
          strokeWidth="3"
        />
        <circle cx="24" cy="37.5" r="1.8" fill="white" />
      </svg>
      <p className="px-8 text-center text-xl font-bold leading-relaxed break-keep text-white">
        {copy.rotateTitle}
        <br />{copy.rotateBody}
      </p>
      <button
        onClick={dismiss}
        className="touch-target rounded-full bg-card/90 px-5 py-2.5 text-base font-semibold text-foreground shadow-md active:scale-[0.97] transition-all duration-150"
      >
        {copy.hintDismiss}
      </button>
    </div>
  );
};
