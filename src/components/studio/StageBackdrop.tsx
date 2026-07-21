/**
 * [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 "벽지"만 테마 이미지로.
 * ADR-0008: 씬별 분위기 진화(2026-07-14 사용자 확정) — 씬(=ceil(q/2)) 5장이 이야기 진행
 * (아침→출발→어스름→절정→노을)을 따라 3.2초 슬로우 크로스페이드로 물듦.
 *
 * 반응형(2026-07-15 사용자 확정): 한 장으론 모바일(세로)·데스크탑(가로) 선명도를 둘 다 못 잡아
 * (요구 비율 정반대) — <picture>로 화면폭별 서빙: 기본 {theme}-{n}.webp=모바일 세로(3:4·864×1184),
 * (min-width:768px) {theme}-{n}-wide.webp=데스크탑 가로(16:9·1344×768).
 * 씬-우선: 씬 파일을 곧장 표시(옛 테마 1장 플래시 없음), 로드 실패 시에만 테마 1장→그라데이션.
 * src 선택은 pickBackdropSrc(순수·테스트됨), 현재·다음 씬을 프리로드해 전환을 부드럽게.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import {
  sceneBgSrc,
  sceneBgSrcForScene,
  sceneBgSrcForSceneWide,
  pickBackdropSrc,
} from "@/lib/sceneProgress";

interface StageBackdropProps {
  theme: string;
  /** 표시할 장면(1~5) — 시드 매칭 씬(sceneIndexForSeed) 또는 폴백 currentSceneIndex(currentQuestion) */
  sceneIndex: number;
}

/** 씬 전환 디졸브 — 벽지는 벽지로: 줌·팬 없이 opacity만 (과자극 경계) */
const CROSSFADE_S = 3.2;
/** 데스크탑 판정 폭 — 이 이상이면 가로(-wide) 변형 서빙 */
const DESKTOP_MEDIA = "(min-width: 768px)";

export const StageBackdrop = ({ theme, sceneIndex }: StageBackdropProps) => {
  /** 로드 실패 확정(프로브·img onError) — 재시도 안 함 */
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  // 현재+다음 씬을 프리로드(모바일·데스크탑 변형 둘 다) — 전환 부드럽게 + 실패 조기 감지 후 폴백
  useEffect(() => {
    const idxs = sceneIndex >= 5 ? [sceneIndex] : [sceneIndex, sceneIndex + 1];
    for (const i of idxs) {
      for (const cand of [sceneBgSrcForScene(theme, i), sceneBgSrcForSceneWide(theme, i)]) {
        if (failed[cand]) continue;
        const img = new Image();
        img.onerror = () => setFailed((f) => ({ ...f, [cand]: true }));
        img.src = cand;
      }
    }
    // failed는 결과 기록일 뿐 재프로브 트리거 아님 (무한루프 방지)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, sceneIndex]);

  const themeSrc = sceneBgSrc(theme);
  const sceneSrc = sceneBgSrcForScene(theme, sceneIndex);
  const wideSceneSrc = sceneBgSrcForSceneWide(theme, sceneIndex);
  const themeFailed = !!failed[themeSrc];
  const portraitSrc = pickBackdropSrc(sceneSrc, themeSrc, !!failed[sceneSrc], themeFailed);
  const wideSrc = pickBackdropSrc(wideSceneSrc, themeSrc, !!failed[wideSceneSrc], themeFailed);
  // img 기본 src — portrait 우선, 없으면 wide(데스크탑만 정상인 희귀 케이스에도 데스크탑은 배경 유지).
  const imgSrc = portraitSrc ?? wideSrc;

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <AnimatePresence initial={false}>
        {imgSrc && (
          <m.div
            key={imgSrc}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            exit={{ opacity: 0 }}
            transition={{ duration: CROSSFADE_S, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <picture>
              {wideSrc && <source media={DESKTOP_MEDIA} srcSet={wideSrc} />}
              <img
                src={imgSrc}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                onError={(e) => {
                  // 실제 실패한 변형을 currentSrc로 판별 — wide(데스크탑)/scene/theme 중 해당 키만 기록.
                  // (항상 portraitSrc로 기록하면 데스크탑 wide 실패가 멀쩡한 모바일까지 강등시킴)
                  const cur = e.currentTarget.currentSrc || e.currentTarget.src;
                  const bad = [wideSceneSrc, sceneSrc, themeSrc].find((s) => cur.endsWith(s));
                  if (bad) setFailed((f) => ({ ...f, [bad]: true }));
                }}
              />
            </picture>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
};
