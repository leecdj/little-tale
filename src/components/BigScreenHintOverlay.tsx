/**
 * 동화책 뷰어(PreviewStory) 전용 — 폰으로 20페이지를 열었을 때 "더 큰 화면도 있다"는 안내.
 * 챗을 막 끝냈든 책장에서 다시 열었든, 진입 경로는 `/preview/:id` 하나라 이 한 곳이면 된다.
 *
 * ⚠️ 2026-07-22에 제거된 **회전 유도**(RotateHintOverlay)와 다른 안내다. 그때 접은 이유는
 * "가로로 눕히면 모바일 브라우저 크롬이 드러나 우리 화면만 지저분해진다"였고, 그 판단은
 * 여전히 유효하다 — 그래서 여기서 "돌려라"는 말을 하지 않는다. 기기를 바꾸라는 안내이지
 * 자세를 바꾸라는 안내가 아니다. 회전 문구를 다시 넣으면 그 결정을 되살리는 것이다.
 *
 * 노출 조건: 폰 폭(<768) + 터치 기기 + **책이 실제로 화면에 있을 때**(active).
 * orientation 게이트는 없다 — 눕혀도 폰은 여전히 작고, 이 안내의 대상은 화면 크기지 방향이 아니다.
 * 로딩·요정 대기 중에 뜨면 "안 나오는 화면"에 대고 안내하는 꼴이라 active로 막는다.
 *
 * 해제: 탭(아무 곳) 또는 버튼 — 이후 세션 내 재노출 없음(sessionStorage).
 *
 * ⚠️ 미결제 미리보기 구간에도 노출된다(편집장 확정 2026-08-04). 그래서 문구가
 * "여기선 작아요"가 아니라 "더 크게도 볼 수 있어요"다 — 지금 보는 것을 깎으면
 * 결제 직전에 망설임을 심는다(절대룰 #6).
 */
import { useEffect, useState } from "react";
import { chatShellCopy } from "@/lib/chatShellCopy";

const MEDIA_QUERY = "(max-width: 767px) and (pointer: coarse)";
const DISMISS_KEY = "lt-bigscreen-hint-dismissed";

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

/**
 * [2026-10-13 편집장 «태블릿 안내는 한국말로»] 이 안내는 책이 아니라 **부모에게** 하는 말 —
 * 영어 책이어도 한국 부모(폰 언어 목록에 한국어가 있거나 한국 시간대)면 한국어로 띄운다.
 */
const parentLang = (bookLang?: string): string | undefined => {
  try {
    const langs = (navigator.languages?.length ? navigator.languages : [navigator.language]).map((l) => (l || "").toLowerCase());
    if (langs.some((l) => l.startsWith("ko")) || Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Seoul") return "ko";
  } catch { /* 알 수 없으면 책 언어 */ }
  return bookLang;
};

export const BigScreenHintOverlay = ({ active, language }: { active: boolean; language?: string }) => {
  const copy = chatShellCopy(parentLang(language));
  const [dismissed, setDismissed] = useState(
    () => typeof window === "undefined" || isDismissedStored(),
  );
  const [smallScreen, setSmallScreen] = useState(
    () => typeof window !== "undefined" && window.matchMedia(MEDIA_QUERY).matches,
  );

  useEffect(() => {
    const mql = window.matchMedia(MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => setSmallScreen(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  if (!active || dismissed || !smallScreen) return null;

  const dismiss = () => {
    storeDismissed();
    setDismissed(true);
  };

  return (
    <div
      role="dialog"
      aria-label="큰 화면 안내"
      onClick={dismiss}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-foreground/60 backdrop-blur-sm animate-fade-in"
    >
      {/* ⚠️ 글자·선은 `text-white`다 — `--primary-foreground`(짙은 잉크)를 쓰면 안 된다.
          그 토큰은 `bg-primary`(밝은 코랄) 위 잉크 전용이고, 여기 배경은 `bg-foreground/60~70`
          어두운 스크림이라 잉크를 얹으면 글씨가 사라진다. 2026-08-14 접근성 변경에서 분리했다. */}
      {/* 폰 → 태블릿. "작다"를 지적하는 그림이 아니라 "더 큰 자리도 있다"를 보여주는 그림 —
          작은 쪽은 흐리게 두고 큰 쪽만 숨쉬듯 살아 있게 한다(breathe = 잠든 숨 페이스). */}
      <svg viewBox="0 0 96 56" className="h-24 w-40" aria-hidden="true">
        <g stroke="white" fill="none" strokeWidth="2.5">
          <rect x="6" y="18" width="18" height="30" rx="3" opacity="0.5" />
          <rect
            x="40"
            y="6"
            width="50"
            height="42"
            rx="5"
            className="animate-breathe motion-reduce:animate-none"
            style={{ transformOrigin: "65px 27px" }}
          />
        </g>
        <path
          d="M28 33h8m0 0-3.5-3.5M36 33l-3.5 3.5"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity="0.8"
        />
      </svg>
      <p className="px-8 text-center text-xl font-bold leading-relaxed break-keep text-white">
        {copy.bigScreenTitle}
        <br />
        {copy.bigScreenBody}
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
