/**
 * [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 "벽지"만 장면 이미지로.
 * 이미지 없으면 null(루트 그라데이션이 폴백). 장면 전환 시 크로스페이드 (스펙 §4 2026-07-12 피벗).
 */
import { useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { sceneBgSrc } from "@/lib/sceneProgress";

interface StageBackdropProps {
  theme: string;
  sceneIndex: number; // 1~5
}

export const StageBackdrop = ({ theme, sceneIndex }: StageBackdropProps) => {
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <AnimatePresence initial={false}>
        {!failed[sceneIndex] && (
          <m.img
            key={sceneIndex}
            src={sceneBgSrc(theme, sceneIndex)}
            alt=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.16 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeInOut" }}
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailed((f) => ({ ...f, [sceneIndex]: true }))}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
