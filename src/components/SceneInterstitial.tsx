/**
 * [게임화 1단계·2단계] 장면 경계 인터스티셜 — 스펙 §3.4
 * 피날레(sceneIndex 5) 완성 시 풀스크린 2.6초: 조각 5개가 중앙 수렴 → book 글리프 스프링 탄생
 *   → 컨페티 더블 버스트. 탭 즉시 스킵. 끝나면 아래 깔린 제목 선택 다이얼로그가 드러남.
 * 배경 = --stage-top/bottom 그라데이션 + 장면 이미지(없으면 그라데이션만 — 폴백 성립).
 * 장식은 글리프 SVG (이모지 금지).
 */
import { useEffect, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { finaleTimeline } from "@/lib/finaleTimeline";
import confetti from "canvas-confetti";
import { sceneBgSrc, sceneBgSrcForScene, sceneBgSrcForSceneWide, fragmentMessage } from "@/lib/sceneProgress";
import { bookCoverSrc } from "@/lib/bookCoverArt";
import { GEM_PATH, pieceColor, pieceGlow } from "@/lib/rewardPieces";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import { GameGlyph } from "@/components/GameGlyph";
import { chatShellCopy } from "@/lib/chatShellCopy";

interface SceneInterstitialProps {
  /** [영어 챗] 서버가 정한 언어 — 장면 사이 문구도 아이가 읽는다. */
  language?: string;
  theme: string;
  sceneIndex: number; // 1~5 — **문구**(몇 번째 조각인가·피날레인가) 판정용
  /**
   * 배경 키 — 없으면 `sceneIndex`를 쓴다(구 동작).
   *
   * 🔴 [2026-08-01] 문구와 배경을 분리한 이유: 채팅 무대는 시드·아이가 고른 목표로 갈린
   * 배경(`stageSceneKey`)을 쓰는데, 여기만 `sceneIndex`(피날레=5)를 배경 키로 써서
   * **아이가 있던 장소가 아닌 테마 기본 씬5로 튕겼다.** 무대에서 이야기를 끝내고
   * 다른 장소에서 책이 태어나던 셈. 호출부가 무대와 **같은 키**를 넘겨 연속성을 지킨다.
   */
  sceneKey?: number | string;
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
  sceneKey,
  onDone,
  durationMs,
  language,
}: SceneInterstitialProps) => {
  const copy = chatShellCopy(language);
  // [2026-08-01 CEO] 타이밍은 `finaleTimeline`이 단독 소유한다 — 값들이 흩어져 있던 탓에
  //   "책이 마지막 조각보다 먼저 태어나는" 어긋남이 조용히 살아 있었다(그 파일 주석 참조).
  //   durationMs prop은 하네스(/_design) 오버라이드용으로만 남긴다.
  const reduced = useReducedMotion();
  const beat = finaleTimeline({ reduced: !!reduced });
  const totalMs = durationMs ?? beat.totalMs;
  // 로드 실패 기록 — 씬(모바일)·wide(데스크탑)·테마를 독립 추적해 <source>/<img>가 각각 폴백.
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  // 피날레 탄생 책 = 완성 표지(state 4). 로드 실패 시 book 글리프 폴백.
  const finaleCoverSrc = bookCoverSrc(4);
  const [coverFailed, setCoverFailed] = useState(false);
  // 배경은 sceneKey(무대와 같은 키) 우선 — 없으면 구 동작(sceneIndex)으로 폴백.
  const bgKey = sceneKey ?? sceneIndex;
  const themeSrc = sceneBgSrc(theme);
  const sceneSrc = sceneBgSrcForScene(theme, bgKey);
  const wideSceneSrc = sceneBgSrcForSceneWide(theme, bgKey);
  const portraitSrc = !failed[sceneSrc] ? sceneSrc : !failed[themeSrc] ? themeSrc : null;
  const wideSrc = !failed[wideSceneSrc] ? wideSceneSrc : !failed[themeSrc] ? themeSrc : null;
  const imgSrc = portraitSrc ?? wideSrc; // portrait 다 실패해도 데스크탑 wide로 배경 유지

  useEffect(() => {
    burstConfetti();
    // 두 번째 버스트 = 책이 태어나는 **그 순간**(타임라인이 한 값으로 보장).
    const t2 = setTimeout(burstConfetti, beat.secondBurstMs);
    const t = setTimeout(onDone, totalMs);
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
          "다섯 조각이 모여 책이 되었다"가 시각으로 이어진다(무지개 순 — 색은 `pieceColor`가 진실).
          ⚠️ 순서를 여기 적어 두지 않는다: 2026-08-05 무지개 재배열 때 이 주석이 옛 순서를 그대로
             말하고 있어 거짓이 됐다. 색의 원본은 `src/lib/rewardPieces.ts` 한 곳이다. */}
      {/* [2026-08-01 CEO] 조각을 키우고 늦췄다 — "너무 작아서 모이는 게 안 보인다".
          32px 조각이 112px 상자 안에서 1.1초에 지나가면 **모인다**가 아니라 **깜빡인다**로 읽힌다.
          56px 조각 / 192px 무대 / 1.7초 이동 + 130ms 간격 = 다섯 개가 하나씩 세어진다.
          times로 도착 뒤 머무는 구간(0.28~0.78)을 길게 잡아 "앉았다"가 보이게 한다. */}
      <div className="relative h-48 w-48" aria-hidden>
        {/* 🔴 모션 감소: 날아오는 조각을 **아예 렌더하지 않는다**(검수 지적).
            조각의 존재 이유가 "수렴하는 움직임" 자체라 모션이 없으면 의미가 없고,
            `duration:0`에 다중 키프레임(`opacity:[0,1,1,0]`)을 얹으면 라이브러리가 중간값을
            보간하지 않고 **마지막 값(0)으로 스냅**해 "안 보이는 조각"이 될 수 있다.
            모션 감소 사용자에겐 이미 태어난 책 + 문구라는 정직한 정지 화면을 준다. */}
        {!reduced && [0, 1, 2, 3, 4].map((i) => (
          <m.span
            key={i}
            initial={{ x: (i - 2) * 78, y: i % 2 === 0 ? -92 : 76, opacity: 0, scale: 0.5 }}
            animate={{ x: 0, y: 0, opacity: [0, 1, 1, 0], scale: [0.5, 1.15, 1, 0.55] }}
            transition={{
              duration: beat.pieceTravelMs / 1000,
              delay: (i * beat.pieceStaggerMs) / 1000,
              ease: "easeOut",
              times: [0, 0.28, 0.78, 1],
            }}
            className="absolute inset-0 m-auto h-14 w-14"
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" style={{ filter: `drop-shadow(0 0 6px ${pieceGlow(i)})` }}>
              <path d={GEM_PATH} fill={pieceColor(i)} stroke="hsl(0 0% 100% / 0.8)" strokeWidth="1" strokeLinejoin="round" />
              <path d="M5 8h14M12 2v20" stroke="hsl(0 0% 100% / 0.5)" strokeWidth="1" />
            </svg>
          </m.span>
        ))}
        {/* 탄생하는 책 = 아이가 무대에서 키운 그 책(완성 표지 state 4 + 하드커버 틀). StoryBook과 같은 화풍.
            표지 로드 실패 시 book 글리프로 폴백(안 깨짐). */}
        {/* 🔴 delay는 **마지막 조각이 앉은 뒤**여야 한다(finaleTimeline이 계산·테스트로 강제).
            구값 1.15초는 마지막 조각 도착(1.42초)보다 빨라서, 조각이 아직 날아오는 중에
            책이 그 위를 덮었다 — 이 화면의 주제("조각이 모여 책이 된다")가 안 보이던 원인. */}
        <m.span
          initial={{ scale: 0, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 14, delay: beat.bookDelayMs / 1000 }}
          className="absolute inset-0 m-auto h-36 w-36"
        >
          {finaleCoverSrc && !coverFailed ? (
            /* [2026-08-01 CEO "책이 갈색인데 우리 책은 핑크빛이잖아"] — 맞다.
               아이가 실제로 받는 책의 하드커버 보드는 **코랄→피치 + 금색 링**이다
               (PreviewStory.tsx:2319-2328 `from-primary/25 to-peach/30` + `border-gold/40`).
               그런데 여기서 태어나는 책만 `--hardcover`(갈색)를 써서, **태어난 책과 받는 책이
               다른 물건**이었다. 이 화면의 약속("네가 만든 그 책이 태어난다")이 깨지는 지점.
               PreviewStory는 밝은 지면 위라 25~30% 농도로 충분하지만 여기는 사진 배경 위라
               같은 농도면 묻힌다 — 같은 **색상(hue)** 을 불투명하게 쓴다. 금색 링은 동일. */
            /* [형태 정합 2026-08-15] 뒤표지(`BookPages`의 `BookObject`)와 **같은 조판**으로 맞췄다.
               그쪽을 다듬으면서(굵은 테두리·굵은 표제 막대 → 머리카락선, 책등 이중 밴드, 판면 광택)
               여기만 옛 형태로 남아 태어난 책과 덮는 책이 다시 다른 물건이 될 뻔했다 — 2026-08-01에
               색으로 났던 사고와 같은 종류다. **한쪽을 고치면 두 곳을 함께 고칠 것.**

               ⚠️ 다만 **농도는 여기만 불투명하게 유지한다.** 뒤표지는 종이 위라 반투명(70/55%)으로
               낮췄지만(편집장 "주황색 너무 진해"), 이 화면은 사진 배경 위라 같은 농도면 묻힌다 —
               위 2026-08-01 주석이 이미 정한 규칙이다. 형태는 같고 농도만 배경 때문에 갈린다. */
            <span className="relative flex h-full w-full flex-col rounded-[3px_14px_14px_3px] border border-[hsl(var(--gold)/0.6)] bg-[linear-gradient(150deg,hsl(var(--peach)),hsl(var(--primary)))] p-[7%] pl-[15%] shadow-[inset_0_0_0_1px_hsl(var(--gold)/0.28),inset_0_1px_0_hsl(0_0%_100%/0.5)] drop-shadow-lg">
              {/* 판면 광택 — 왼쪽 위에서 빛이 든다. 코팅된 보드지의 결. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-[3px_14px_14px_3px] bg-[linear-gradient(135deg,hsl(0_0%_100%/0.35),transparent_45%)]"
              />
              {/* 책등 — 접힘 그늘 + 금색 이중 밴드 2조. 굵은 한 줄보다 가는 두 줄이 장정으로 읽힌다. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 w-[10%] rounded-l-[3px] bg-[linear-gradient(90deg,hsl(var(--primary)/0.42),hsl(var(--primary)/0.16)_58%,transparent)] shadow-[inset_-4px_0_7px_-5px_hsl(var(--foreground)/0.45)]"
              />
              {[16, 19, 81, 84].map((top) => (
                <span
                  key={top}
                  aria-hidden
                  className="pointer-events-none absolute left-[2%] h-px w-[6.5%] bg-[hsl(var(--gold)/0.75)]"
                  style={{ top: `${top}%` }}
                />
              ))}
              <span className="relative flex-1 overflow-hidden rounded-[1px_4px_4px_1px] border border-[hsl(var(--gold)/0.45)] bg-paper shadow-[0_1px_3px_hsl(var(--foreground)/0.22)]">
                <img
                  src={finaleCoverSrc}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setCoverFailed(true)}
                />
              </span>
              {/* 표제 자리 — 굵은 막대 2개는 자리표시자로 읽혔다. 가운데 정렬 머리카락선 2줄로. */}
              <span className="relative mt-[6%] flex flex-col items-center gap-[3px]" aria-hidden>
                <i className="h-px w-[62%] bg-[hsl(var(--gold)/0.85)]" />
                <i className="h-px w-[34%] bg-[hsl(var(--gold)/0.6)]" />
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
        /* [2026-08-01 CEO "배지 색이 이상하다"] 구 `bg-card/90 text-foreground` = 밝은 일러스트
           위의 **반투명 흰 알약**. 배경(--stage-top 명도 92%)과 명도가 붙어 떠 있지 않고,
           10% 비치는 풀·하늘이 흰색을 탁하게 만들어 "색이 이상하다"로 읽혔다.
           이제 방금 태어난 **책과 같은 색**을 쓴다(코랄→피치 + 금색 링) — 문구가 그 책의
           이름표가 되어 한 물건으로 읽힌다. 브랜드 hero 그라데이션과도 같은 계열.
           🔴 잉크는 `text-hero-ink` 필수 — `--primary`(명도 62%) 위 순백은 **3.0:1로 AA 미달**
              (button.tsx hero variant가 같은 이유로 이 잉크를 쓴다). 흰 글자로 되돌리지 말 것.
           반투명이 아니라 배경 사진과 무관하게 색이 일정하다. */
        className="relative flex items-center rounded-2xl border-2 border-[hsl(var(--gold)/0.9)] bg-gradient-to-br from-peach to-primary px-6 py-4 text-xl font-extrabold text-hero-ink shadow-[0_6px_20px_hsl(var(--primary)/0.45)]"
      >
        {/* [2026-08-01 CEO 지시] 문구 앞 `piece` 글리프 제거. 그 path는 아래가 V자로 파인
            직사각형이라 화면에선 **책갈피 이모지(🔖)로 읽혔다** — 바로 위에서 진짜 조각
            5개가 보석 모양(GEM_PATH)으로 날아와 모이는데, 문구 옆의 다른 모양이 같은
            "조각"을 뜻하니 기호가 두 개로 갈렸다. 조각은 위 애니메이션이 이미 다 말한다.
            🚫 다른 아이콘으로 대체하지 말 것 — 여기서 필요한 건 문장 하나다.
            (`piece` 글리프 자체는 하단 진행 트래커 StoryFragments가 계속 쓴다 — 삭제 아님) */}
        {sceneIndex === 5 ? copy.sceneBirth : fragmentMessage(sceneIndex, language)}
      </m.span>
      <span className="relative text-sm text-foreground/70">{copy.tapToContinue}</span>
    </m.button>
  );
};
