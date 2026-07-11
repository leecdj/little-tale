/**
 * [게임화 1단계] 장면 경계 인터스티셜 — 스펙 §3.4
 * 장면 완성 시 풀스크린 1.8초(스펙 1.5~2초), 탭 즉시 스킵.
 * 배경 = --stage-top/bottom 그라데이션 + 장면 이미지(없으면 그라데이션만 — 폴백 성립).
 * 입장 시 컨페티 버스트(토큰 색) + 메시지 카드 스프링 팝. 장식은 글리프 SVG (이모지 금지).
 */
import { useEffect, useState } from "react";
import { m } from "motion/react";
import confetti from "canvas-confetti";
import { sceneBgSrc, fragmentMessage } from "@/lib/sceneProgress";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import { GameGlyph } from "@/components/GameGlyph";

interface SceneInterstitialProps {
  theme: string;
  sceneIndex: number; // 1~5
  onDone: () => void;
  durationMs?: number;
}

export const SceneInterstitial = ({
  theme,
  sceneIndex,
  onDone,
  durationMs = 1800,
}: SceneInterstitialProps) => {
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    try {
      confetti({
        particleCount: 90,
        spread: 75,
        startVelocity: 38,
        origin: { y: 0.55 },
        colors: confettiColors(),
        shapes: glyphConfettiShapes(),
        scalar: 1.4,
        disableForReducedMotion: true,
      });
    } catch {
      /* 파티클은 가산점 */
    }
    const t = setTimeout(onDone, durationMs);
    return () => clearTimeout(t);
    // onDone은 마운트 시점 값으로 고정 — 재무장 방지
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <m.button
      type="button"
      onClick={onDone}
      aria-label="계속하기"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4"
      style={{ background: "linear-gradient(180deg, hsl(var(--stage-top)), hsl(var(--stage-bottom)))" }}
    >
      {!bgFailed && (
        <img
          src={sceneBgSrc(theme, sceneIndex)}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setBgFailed(true)}
        />
      )}
      <m.span
        initial={{ scale: 0.5, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 16 }}
        className="relative flex items-center gap-2.5 rounded-2xl bg-card/90 px-6 py-4 text-xl font-bold text-foreground shadow-lg"
      >
        <GameGlyph name="piece" className="h-7 w-7" />
        {fragmentMessage(sceneIndex)}
      </m.span>
      <span className="relative text-sm text-foreground/70">탭하면 계속</span>
    </m.button>
  );
};
