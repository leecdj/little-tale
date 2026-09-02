/**
 * [초상 공개 — 탭 방식] 아이가 아바타를 탭했을 때 열리는 전체 화면 공개.
 *
 * 챗 카드(메시지 스트림 삽입)를 대체한다 — 이유는 portraitReveal.ts 참조.
 * 대화 로그를 건드리지 않으므로 "뜬금없는 등장"이 구조적으로 불가능하다.
 *
 * 조작 규칙(ui-ux-pro-max 체크리스트):
 * - **탭 애니웨어로 닫힘** — 4~8세에게 X 버튼 조준을 요구하지 않는다
 * - Esc·포커스 트랩 없이 단순 버튼 하나 — 스크린리더엔 닫기 라벨을 준다
 * - `touch-action: manipulation`으로 모바일 300ms 탭 지연 제거
 * - reduced-motion에서는 스프링 없이 즉시 표시(MotionConfig reducedMotion="user")
 * - 이미지 로드 실패 시 아무것도 안 띄우고 즉시 닫는다(빈 프레임 금지)
 */
import { useState } from "react";
import { chatShellCopy } from "@/lib/chatShellCopy";
import { m } from "motion/react";
import { PORTRAIT_ASPECT_CSS, PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";

interface PortraitRevealOverlayProps {
  /** 챗 화면의 언어(서버 판정값). 없으면 한국어. */
  language?: string;
  url: string;
  name?: string;
  onClose: () => void;
}

export const PortraitRevealOverlay = ({ url, name, onClose, language }: PortraitRevealOverlayProps) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    // 로드 실패 — 빈 오버레이를 남기지 않는다. 다음 렌더에 닫힌다.
    queueMicrotask(onClose);
    return null;
  }

  return (
    <m.button
      type="button"
      onClick={onClose}
      aria-label={name ? `${name} 그림 닫기` : "그림 닫기"}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-ink/70 px-6 backdrop-blur-sm [touch-action:manipulation]"
    >
      <m.span
        initial={{ scale: 0.55, y: 24 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className="w-full max-w-[280px] overflow-hidden rounded-3xl border-4 border-card bg-card shadow-2xl"
      >
        {/* 비율·담는 방식은 리빌 편지와 같은 상수 — 여기만 다르면 같은 초상이 두 화면에서
            다르게 잘린다(`portraitAspect.ts`). */}
        <img
          src={url}
          alt={name ? `${name}의 모습` : "주인공 모습"}
          className={`w-full bg-card ${PORTRAIT_FIT_CLASS}`}
          style={{ aspectRatio: PORTRAIT_ASPECT_CSS }}
          onError={() => setFailed(true)}
        />
        {name && (
          <span className="block px-3 py-3 text-center text-lg font-bold text-foreground">{name}</span>
        )}
      </m.span>
      <span className="text-sm font-medium text-card">{chatShellCopy(language).tapToClose}</span>
    </m.button>
  );
};
