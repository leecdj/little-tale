/**
 * [게임화 1단계·2단계] 장면 경계 인터스티셜 — 스펙 §3.4
 * 피날레(sceneIndex 5) 완성 시 풀스크린 2.6초: 조각 5개가 중앙 수렴 → book 글리프 스프링 탄생
 *   → 컨페티 더블 버스트. 탭 즉시 스킵. 끝나면 아래 깔린 제목 선택 다이얼로그가 드러남.
 * 배경 = --stage-top/bottom 그라데이션 + 장면 이미지(없으면 그라데이션만 — 폴백 성립).
 * 장식은 글리프 SVG (이모지 금지).
 */
import { useEffect, useState } from "react";
import { m } from "motion/react";
import confetti from "canvas-confetti";
import { sceneBgSrc, sceneBgSrcForScene, sceneBgSrcForSceneWide, fragmentMessage } from "@/lib/sceneProgress";
import { bookCoverSrc } from "@/lib/bookCoverArt";
import { GEM_PATH, pieceColor, pieceGlow } from "@/lib/rewardPieces";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import { GameGlyph } from "@/components/GameGlyph";

interface SceneInterstitialProps {
  theme: string;
  sceneIndex: number; // 1~5
  onDone: () => void;
  durationMs?: number;
}

const burstConfetti = () => {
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
};

export const SceneInterstitial = ({
  theme,
  sceneIndex,
  onDone,
  durationMs = 2600,
}: SceneInterstitialProps) => {
  // 로드 실패 기록 — 씬(모바일)·wide(데스크탑)·테마를 독립 추적해 <source>/<img>가 각각 폴백.
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  // 피날레 탄생 책 = 완성 표지(state 4). 로드 실패 시 book 글리프 폴백.
  const finaleCoverSrc = bookCoverSrc(4);
  const [coverFailed, setCoverFailed] = useState(false);
  const themeSrc = sceneBgSrc(theme);
  const sceneSrc = sceneBgSrcForScene(theme, sceneIndex);
  const wideSceneSrc = sceneBgSrcForSceneWide(theme, sceneIndex);
  const portraitSrc = !failed[sceneSrc] ? sceneSrc : !failed[themeSrc] ? themeSrc : null;
  const wideSrc = !failed[wideSceneSrc] ? wideSceneSrc : !failed[themeSrc] ? themeSrc : null;
  const imgSrc = portraitSrc ?? wideSrc; // portrait 다 실패해도 데스크탑 wide로 배경 유지

  useEffect(() => {
    burstConfetti();
    const t2 = setTimeout(burstConfetti, 1200); // 책 탄생 시점 두 번째 버스트
    const t = setTimeout(onDone, durationMs);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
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
      {/* [S5c] 피날레는 씬5(노을/결말) 배경 — 무대 진행과 이어짐. 데스크탑은 가로(-wide) 서빙(<picture>).
              폴백: 실패한 변형을 currentSrc로 판별해 state로 <source>/<img> src를 교체(씬→테마→그라데이션).
              img.src만 재대입하면 매치되는 <source>가 계속 이겨 폴백이 안 됨(picture gotcha) — 그래서 state 구동. */}
      {imgSrc && (
        <picture>
          {wideSrc && <source media="(min-width: 768px)" srcSet={wideSrc} />}
          <img
            src={imgSrc}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            onError={(e) => {
              const cur = e.currentTarget.currentSrc || e.currentTarget.src;
              const bad = [wideSceneSrc, sceneSrc, themeSrc].find((s) => cur.endsWith(s));
              if (bad) setFailed((f) => ({ ...f, [bad]: true }));
            }}
          />
        </picture>
      )}
      {/* 조각→책 탄생 — 아이가 모은 조각 5개(트래커와 같은 gem·색)가 흩어진 위치에서 중앙 수렴 후 book 스프링 탄생.
          "다섯 조각이 모여 책이 되었다"가 시각으로 이어진다(sky→mint→peach→coral→gold). */}
      <div className="relative h-28 w-28" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <m.span
            key={i}
            initial={{ x: (i - 2) * 44, y: i % 2 === 0 ? -52 : 40, opacity: 0, scale: 0.6 }}
            animate={{ x: 0, y: 0, opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.5] }}
            transition={{ duration: 1.1, delay: i * 0.08, ease: "easeInOut" }}
            className="absolute inset-0 m-auto h-8 w-8"
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" style={{ filter: `drop-shadow(0 0 6px ${pieceGlow(i)})` }}>
              <path d={GEM_PATH} fill={pieceColor(i)} stroke="hsl(0 0% 100% / 0.8)" strokeWidth="1" strokeLinejoin="round" />
              <path d="M5 8h14M12 2v20" stroke="hsl(0 0% 100% / 0.5)" strokeWidth="1" />
            </svg>
          </m.span>
        ))}
        {/* 탄생하는 책 = 아이가 무대에서 키운 그 책(완성 표지 state 4 + 하드커버 틀). StoryBook과 같은 화풍.
            표지 로드 실패 시 book 글리프로 폴백(안 깨짐). */}
        <m.span
          initial={{ scale: 0, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 14, delay: 1.15 }}
          className="absolute inset-0 m-auto h-24 w-24"
        >
          {finaleCoverSrc && !coverFailed ? (
            <span className="flex h-full w-full flex-col gap-1 rounded-[4px_12px_12px_4px] border-2 border-[hsl(var(--gold,42_66%_54%)/0.9)] bg-[linear-gradient(150deg,hsl(var(--hardcover-hi,12_54%_50%)),hsl(var(--hardcover,8_46%_40%)))] p-1.5 pl-3 shadow-[inset_0_0_0_3px_hsl(var(--gold,42_66%_54%)/0.3)] drop-shadow-lg">
              <span className="flex-1 overflow-hidden rounded-[2px_4px_4px_2px] border border-[hsl(var(--gold,42_66%_54%)/0.55)] bg-[hsl(var(--paper,40_60%_96%))]">
                <img
                  src={finaleCoverSrc}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setCoverFailed(true)}
                />
              </span>
              <span className="flex flex-col gap-0.5 px-0.5">
                <i className="h-0.5 rounded bg-[hsl(var(--gold,42_66%_54%)/0.75)]" />
                <i className="h-0.5 w-2/3 rounded bg-[hsl(var(--gold,42_66%_54%)/0.75)]" />
              </span>
            </span>
          ) : (
            <GameGlyph name="book" className="h-full w-full drop-shadow-lg" />
          )}
        </m.span>
      </div>
      <m.span
        initial={{ scale: 0.5, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 16 }}
        className="relative flex items-center gap-2.5 rounded-2xl bg-card/90 px-6 py-4 text-xl font-bold text-foreground shadow-lg"
      >
        <GameGlyph name="piece" className="h-7 w-7" />
        {sceneIndex === 5 ? "다섯 조각이 모여 책이 태어나요!" : fragmentMessage(sceneIndex)}
      </m.span>
      <span className="relative text-sm text-foreground/70">탭하면 계속</span>
    </m.button>
  );
};
