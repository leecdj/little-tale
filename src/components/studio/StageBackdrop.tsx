/**
 * [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 "벽지"만 테마 이미지로.
 * 테마당 1장(/assets/scenes/{theme}.webp) — 씬별 진화 폐기(2026-07-13 사용자 확정). 이미지 없으면 null(루트 그라데이션 폴백).
 */
import { useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { sceneBgSrc } from "@/lib/sceneProgress";

interface StageBackdropProps {
  theme: string;
}

export const StageBackdrop = ({ theme }: StageBackdropProps) => {
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <AnimatePresence initial={false}>
        {!failed[theme] && (
          <m.img
            key={theme}
            src={sceneBgSrc(theme)}
            alt=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeInOut" }}
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailed((f) => ({ ...f, [theme]: true }))}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
