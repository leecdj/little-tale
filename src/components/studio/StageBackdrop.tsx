/**
 * [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 "벽지"만 테마 이미지로.
 * ADR-0008: 씬별 분위기 진화 재개(2026-07-14 사용자 확정) — {theme}-{sceneIndex}.webp 5장이
 * 이야기 진행(아침→출발→어스름→절정→노을)을 따라 3.2초 슬로우 크로스페이드로 물듦.
 *
 * 씬-우선(2026-07-15, 에셋 배포 완료 후): 씬 파일을 곧장 표시한다 — 초기에 옛 테마 1장을
 * 먼저 보였다가 씬으로 크로스페이드하던 "테마-플래시"(사용자 발견) 제거. 씬 로드 실패 시에만
 * 테마 1장 → 그라데이션으로 폴백. 다음 씬은 프리로드해 전환을 부드럽게. src 선택은 pickBackdropSrc(순수·테스트됨).
 */
import { useEffect, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { sceneBgSrc, sceneBgSrcForScene, nextSceneBgSrc, pickBackdropSrc } from "@/lib/sceneProgress";

interface StageBackdropProps {
  theme: string;
  /** 진행 중 장면(1~5) — currentSceneIndex(currentQuestion) */
  sceneIndex: number;
}

/** 씬 전환 디졸브 — 벽지는 벽지로: 줌·팬 없이 opacity만 (과자극 경계) */
const CROSSFADE_S = 3.2;

export const StageBackdrop = ({ theme, sceneIndex }: StageBackdropProps) => {
  /** 로드 실패 확정(씬·테마 onError) — 재시도 안 함 */
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  // 다음 씬 프리로드 — 전환 크로스페이드를 부드럽게 (실패는 미리 기록해 전환 시 즉시 폴백)
  useEffect(() => {
    const next = nextSceneBgSrc(theme, sceneIndex);
    if (!next || failed[next]) return;
    const img = new Image();
    img.onerror = () => setFailed((f) => ({ ...f, [next]: true }));
    img.src = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, sceneIndex]);

  const sceneSrc = sceneBgSrcForScene(theme, sceneIndex);
  const themeSrc = sceneBgSrc(theme);
  const src = pickBackdropSrc(sceneSrc, themeSrc, !!failed[sceneSrc], !!failed[themeSrc]);

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <AnimatePresence initial={false}>
        {src && (
          <m.img
            key={src}
            src={src}
            alt=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            exit={{ opacity: 0 }}
            transition={{ duration: CROSSFADE_S, ease: "easeInOut" }}
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailed((f) => ({ ...f, [src]: true }))}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
