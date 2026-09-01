/**
 * ChatStartGate — 채팅 진입 **시작 관문**. 리다이렉트로 돌아온 경우에만 뜬다.
 *
 * ## 왜 필요한가 (2026-07-31 CEO 실기기 iOS)
 * 오디오 언락은 **모듈 변수**다(`audioUnlock.ts`) — 전체 페이지 로드로 소멸한다.
 * 평소엔 홈 "시작" 탭 안에서 언락하고(`HomePage.tsx` `handleStartStory`) SPA 이동이라 유지되는데,
 * **카카오 로그인은 전체 페이지 리다이렉트**라 그 언락이 통째로 사라진다.
 * 그 상태로 Q1을 시작하면 iOS가 첫 음성과 진입 BGM을 거부하고, 아이가 Q1에 답하려고
 * 탭하는 순간에야 풀려 **"Q1만 무음, Q2부터 정상"** 이 된다(실기기 관측과 일치).
 * 이메일 로그인은 SPA navigate라 언락이 유지된다 — 그래서 이 결함은 카카오에서만 났다.
 *
 * **iOS 정책상 리다이렉트 복귀 후에는 제스처 1회 없이 소리를 낼 방법이 없다.** 우회 불가다.
 * 그래서 그 탭을 "아이가 Q1에 답하는 탭"(음성을 이미 놓친 뒤)이 아니라 **시작 의식**으로 옮긴다.
 * 탭 1회로 언락 + 세션 키퍼 가동 + 공유 AudioContext resume이 한꺼번에 일어난다.
 *
 * ⚠️ 이 관문은 **언락이 없을 때만** 뜬다(`isAudioUnlocked()` 판정은 StoryStudio가 한다).
 * 정상 경로(홈에서 시작 → SPA)에서는 절대 뜨지 않으므로 추가 마찰 0이다.
 * 새로고침·북마크 직접 진입도 같은 상태라 같은 이득을 본다.
 *
 * 2026-07-22에 전체화면 소리 게이트를 배너(`ChatSoundNotice`)로 대체한 결정과 충돌하지 않는다 —
 * 그 결정은 "이미 소리가 나는 흐름에 마찰을 더하지 말라"였고, 여기는 **소리가 안 나는 흐름**이다.
 */
import { useRef } from "react";
import { withSubjectParticle } from "@/lib/libraryCardArt";
import { chatShellCopy, waitingLine } from "@/lib/chatShellCopy";

interface ChatStartGateProps {
  /** 아이가 고른 캐릭터 이름. 없으면 일반 문구로 떨어진다. */
  characterName?: string;
  /** [영어 챗] 서버가 정한 언어 — 관문 문구도 아이가 읽는다. */
  language?: string;
  /** 탭 1회 — 반드시 제스처 콜스택 안에서 언락을 수행해야 iOS가 허용한다. */
  onStart: () => void;
}

export const ChatStartGate = ({ characterName, onStart, language }: ChatStartGateProps) => {
  const c = chatShellCopy(language);
  const firedRef = useRef(false);

  // pointerdown으로 받는다 — click보다 이르고, iOS가 사용자 활성화로 인정하는 시점이다.
  // 컨테이너에서 한 번만 받으므로 안쪽 버튼 탭도 여기로 버블링돼 이중 실행이 없다(firedRef).
  const fire = () => {
    if (firedRef.current) return;
    firedRef.current = true;
    onStart();
  };

  const name = characterName?.trim();

  return (
    <div
      role="dialog"
      aria-label="이야기 시작하기"
      onPointerDown={fire}
      // 키보드 사용자 — pointerdown이 없으므로 버튼의 click/Enter로도 열린다.
      onClick={fire}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-foreground/70 px-8 backdrop-blur-sm animate-fade-in"
    >
      {/* ⚠️ 글자·선은 `text-white`다 — `--primary-foreground`(짙은 잉크)를 쓰면 안 된다.
          그 토큰은 `bg-primary`(밝은 코랄) 위 잉크 전용이고, 여기 배경은 `bg-foreground/60~70`
          어두운 스크림이라 잉크를 얹으면 글씨가 사라진다. 2026-08-14 접근성 변경에서 분리했다. */}
      <p className="break-keep text-center text-2xl font-bold leading-relaxed text-white">
        {/* 🔴 [2026-08-03] 조사가 하드코딩("가")이라 받침 있는 이름이 깨졌다 —
            "달콩가 기다리고 있어요". 같은 문장을 로그인 화면에도 쓰게 되면서 발견했고,
            한쪽만 고치면 두 화면이 어긋나므로 둘 다 `withSubjectParticle`로 통일한다.
            (MyLibrary는 이미 이 헬퍼를 쓰고 있었다 — 세 화면 중 둘이 제각각이었던 것.) */}
        {waitingLine(c, name ? (language === "en" ? name : withSubjectParticle(name)) : undefined)}
      </p>
      <button
        type="button"
        onClick={fire}
        // 관문이 뜨는 즉시 포커스를 안에 둔다(키보드·스크린리더 사용자가 배경에 갇히지 않게).
        autoFocus
        // ⚠️ 브라우저 기본 포커스 링은 파랑이라 브랜드 밖이다 — 토큰 링으로 덮는다(실측 2026-07-31).
        className="touch-target rounded-full bg-card px-8 py-4 text-lg font-bold text-foreground shadow-lg outline-none transition-all duration-150 focus-visible:ring-4 focus-visible:ring-primary/70 active:scale-[0.97]"
      >
        {c.startTap}
      </button>
      <p className="break-keep text-center text-sm font-medium text-white/85">{c.soundNoticeGate}</p>
    </div>
  );
};
