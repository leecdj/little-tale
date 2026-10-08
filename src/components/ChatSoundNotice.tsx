/**
 * 채팅(StoryStudio) 전용 — 진입 시 "소리가 나와요 · 볼륨을 켜주세요" 볼륨 인지 배너.
 * 데스크탑·모바일 공통, 세션 1회(sessionStorage).
 *
 * ⚠️ 이 배너는 "볼륨 인지"만 담당한다 — 오디오 언락(브라우저 자동재생 게이트)은 상류에서
 * 이미 처리된다: 신규는 HomePage.handleStartStory(:75), 재개는 MyLibrary.handleContinue가
 * unlockAudioOnGesture()를 호출한다. 그래서 소리는 진입 즉시 뒤에서 재생되고, 배너는
 * 흐름을 막지 않는(non-blocking) 상단 넛지로만 뜬다. (과거 전체화면 게이트는 이미 소리 나는
 * 흐름에 마찰만 더해 배너로 대체 — 2026-07-22 결정)
 *
 * 노출 게이트는 StoryStudio가 담당(readAloud ON일 때만 렌더). 이 컴포넌트는 세션 1회 + 자동/✕ 닫힘.
 * 해제: ✕ 탭 / 자동(수 초) — 이후 세션 내 재노출 없음.
 */
import { useEffect, useState } from "react";
import { X, Volume2 } from "lucide-react";
import { unlockAudioOnGesture } from "@/lib/audioUnlock";
import { chatShellCopy } from "@/lib/chatShellCopy";

const DISMISS_KEY = "lt-chat-sound-notice-dismissed";
const AUTO_DISMISS_MS = 6000;

// 락다운 인앱 브라우저 등에서 sessionStorage 접근이 throw해도 채팅 진입을 죽이지 않는다.
// 저장 불가 = 세션 1회 보장 불가 → 아예 안 띄우는 쪽이 안전(RotateHintOverlay와 동일 방침).
const isDismissedStored = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return true;
  }
};
const storeDismissed = () => {
  try {
    sessionStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* no-op */
  }
};

export const ChatSoundNotice = ({ language }: { language?: string } = {}) => {
  const c = chatShellCopy(language);
  const [dismissed, setDismissed] = useState(
    () => typeof window === "undefined" || isDismissedStored(),
  );

  // 볼륨 넛지는 인지시키면 역할이 끝난다 — 잠깐 뒤 스스로 사라진다(흐름 방해 최소화).
  useEffect(() => {
    if (dismissed) return;
    const t = setTimeout(() => {
      storeDismissed();
      setDismissed(true);
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(t);
  }, [dismissed]);

  if (dismissed) return null;

  const dismiss = () => {
    // ✕ 탭은 사용자 제스처 — 상류 언락이 없던 엣지(직접 URL 진입 등) 대비 겸사겸사 언락. 있으면 무해.
    unlockAudioOnGesture();
    storeDismissed();
    setDismissed(true);
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <div className="theme-night pointer-events-auto flex items-center gap-2.5 rounded-full border border-border/60 bg-card/95 py-2 pl-4 pr-2 shadow-lg backdrop-blur-md">
        <span className="text-lg" aria-hidden>
          <Volume2 className="w-4 h-4" aria-hidden />
        </span>
        <p className="break-keep text-sm font-semibold text-foreground">
          {c.soundNoticeChat}
        </p>
        <button
          onClick={dismiss}
          aria-label="안내 닫기"
          className="touch-target ml-0.5 grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition hover:bg-muted/60 active:scale-95"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
