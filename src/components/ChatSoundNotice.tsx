/**
 * 채팅(StoryStudio) 전용 — 진입 시 "소리가 나와요" 안내 + 오디오 언락 게이트.
 * RotateHintOverlay와 같은 포맷(딤 backdrop·중앙 아이콘·문구·닫기 버튼)이되,
 * 데스크탑·모바일 공통으로 노출한다(회전 오버레이와 달리 orientation/pointer 게이트 없음).
 *
 * ⚠️ 핵심: 모바일 브라우저는 첫 사용자 제스처 전엔 소리 있는 오디오 자동재생을 막는다(OS 정책).
 * 이 안내의 "닫기 탭"이 바로 그 제스처를 겸한다 → 언락 후 도착하는 첫 질문/버블 TTS가
 * 자동재생된다. (unlockAudioOnGesture 배선: audioUnlock.ts / 소비: useQuestionAudio·useBubbleSequencer)
 *
 * 해제: 버튼 or backdrop 탭 — 이후 세션 내 재노출 없음(sessionStorage).
 */
import { useState } from "react";
import { unlockAudioOnGesture } from "@/lib/audioUnlock";

const DISMISS_KEY = "lt-chat-sound-notice-dismissed";

// 락다운 인앱 브라우저 등에서 sessionStorage 접근이 throw해도 화면(채팅 진입)을 죽이지 않는다.
// 저장 불가 환경 = 세션 1회 보장 불가 → 아예 안 띄우는 쪽이 안전(RotateHintOverlay와 동일 방침).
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

export const ChatSoundNotice = () => {
  const [dismissed, setDismissed] = useState(
    () => typeof window === "undefined" || isDismissedStored(),
  );

  if (dismissed) return null;

  const dismiss = () => {
    // 닫기 탭 = 브라우저 자동재생 정책이 요구하는 사용자 제스처 → 오디오 언락.
    unlockAudioOnGesture();
    storeDismissed();
    setDismissed(true);
  };

  return (
    <div
      role="dialog"
      aria-label="소리 안내"
      onClick={dismiss}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-foreground/60 backdrop-blur-sm animate-fade-in"
    >
      <span
        className="text-7xl animate-float motion-reduce:animate-none"
        aria-hidden
      >
        🔊
      </span>
      <div className="flex flex-col items-center gap-1.5 px-8 text-center break-keep">
        <p className="text-xl font-bold leading-relaxed text-primary-foreground">
          소리를 켜면 친구가 말을 걸어요
        </p>
        <p className="text-base font-medium leading-relaxed text-primary-foreground/85">
          볼륨을 올리고 시작해요
        </p>
      </div>
      <button
        onClick={dismiss}
        className="touch-target rounded-full bg-card/90 px-5 py-2.5 text-base font-semibold text-foreground shadow-md active:scale-[0.97] transition-all duration-150"
      >
        소리 켜고 시작
      </button>
    </div>
  );
};
