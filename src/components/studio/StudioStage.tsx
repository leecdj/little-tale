/**
 * [게임화 2단계] 장면 무대 패널 — 스펙 §4
 * 배경 = --stage-top/bottom 그라데이션 + 장면 이미지 opacity 0.18(없으면 그라데이션만).
 * 주인공 초상 = 숨쉬기 idle (m 루프 — reducedMotion 자동 존중). 초상 미준비 구간 = 테마 글리프.
 */
import { useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { sceneBgSrc } from "@/lib/sceneProgress";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";

interface StudioStageProps {
  theme: string;
  sceneIndex: number; // 1~5
  portraitUrl?: string;
  characterName?: string;
}

export const StudioStage = ({ theme, sceneIndex, portraitUrl, characterName }: StudioStageProps) => {
  const [bgFailed, setBgFailed] = useState(false);
  return (
    // 책장 넘김 — 장면 전환 시 무대 패널 안에서만 rotateY 스프링 (퍼스펙티브는 이 래퍼가 소유)
    <div className="relative h-full w-full [perspective:1200px]">
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={sceneIndex}
          initial={{ rotateY: -70, opacity: 0.3 }}
          animate={{ rotateY: 0, opacity: 1 }}
          exit={{ rotateY: 70, opacity: 0 }}
          transition={{ type: "spring", stiffness: 210, damping: 24 }}
          style={{ transformOrigin: "left center" }}
          className="h-full w-full"
        >
          <div
            className="relative h-full w-full overflow-hidden rounded-2xl"
            style={{ background: "linear-gradient(180deg, hsl(var(--stage-top)), hsl(var(--stage-bottom)))" }}
          >
            {!bgFailed && (
              <img
                src={sceneBgSrc(theme, sceneIndex)}
                alt=""
                className="absolute inset-0 h-full w-full object-cover opacity-[0.18]"
                onError={() => setBgFailed(true)}
              />
            )}
            <m.div
              animate={{ y: [0, -4, 0], scale: [1, 1.015, 1] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              className="absolute inset-x-0 bottom-2 flex flex-col items-center gap-1"
            >
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt=""
                  className="h-28 w-auto sm:h-36 rounded-xl border-2 border-card object-cover shadow-lg"
                  style={{ aspectRatio: "3 / 4" }}
                />
              ) : (
                <GameGlyph name={themeGlyphName(theme)} className="h-20 w-20 drop-shadow" />
              )}
              {characterName && (
                <span className="rounded-full bg-card/85 px-2.5 py-0.5 text-xs font-semibold text-foreground shadow-sm">
                  {characterName}
                </span>
              )}
            </m.div>
          </div>
        </m.div>
      </AnimatePresence>
    </div>
  );
};
