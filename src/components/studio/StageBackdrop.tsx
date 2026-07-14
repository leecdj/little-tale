/**
 * [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 "벽지"만 테마 이미지로.
 * ADR-0008: 씬별 분위기 진화 재개(2026-07-14 사용자 확정) — {theme}-{sceneIndex}.webp 5장이
 * 이야기 진행(아침→출발→어스름→절정→노을)을 따라 3.2초 슬로우 크로스페이드로 물듦.
 *
 * 검증-후-승격(리뷰 반영): 씬별 파일은 백그라운드 프로브로 **로드가 확인된 것만** primary로
 * 승격한다. 미검증(초기·에셋 미제작·프리로드 미완)은 항상 테마 1장({theme}.webp) — 씬 에셋이
 * 하나도 없는 배포 상태에서 기존 즉시-표시 동작이 그대로 보존되고, 404를 <img>에 물렸다가
 * 폴백하는 실패 댄스(플래시·지연 페이드)가 구조적으로 없다. src 선택은 pickBackdropSrc(순수·테스트됨).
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
  /** 프로브로 로드가 확인된 씬 파일 */
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  /** 실패 확정(프로브 onerror·테마 1장 onError) — 재시도 안 함 */
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  // 현재 씬 + 다음 씬을 백그라운드 프로브 — 확인된 것만 승격, 다음 씬은 프리로드 겸용
  useEffect(() => {
    for (const cand of [sceneBgSrcForScene(theme, sceneIndex), nextSceneBgSrc(theme, sceneIndex)]) {
      if (!cand || verified[cand] || failed[cand]) continue;
      const img = new Image();
      img.onload = () => setVerified((v) => ({ ...v, [cand]: true }));
      img.onerror = () => setFailed((f) => ({ ...f, [cand]: true }));
      img.src = cand;
    }
    // verified/failed는 프로브 결과 기록일 뿐 재프로브 트리거가 아님 (무한루프 방지)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, sceneIndex]);

  const sceneSrc = sceneBgSrcForScene(theme, sceneIndex);
  const themeSrc = sceneBgSrc(theme);
  const src = pickBackdropSrc(sceneSrc, themeSrc, !!verified[sceneSrc], !!failed[themeSrc]);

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
