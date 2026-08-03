/**
 * [게임 문턱 · 시안] 포털 위에 얹히는 연출 레이어 — 시안 비교 전용.
 *
 * ## 이 파일이 지키는 한 가지
 * **덧대기만 한다.** 파문 마스크·불티·카드 소멸·타이밍은 `GameStage`가 그대로 굴리고,
 * 여기서는 그 위에 레이어를 한 겹 더 얹을 뿐이다. `variant === "current"`면 `null`을
 * 반환한다 — 지금 라이브 경로가 한 픽셀도 안 바뀐다는 뜻이고, 런칭 전 실험이 제품
 * 경로를 건드리지 않게 하는 유일한 장치다.
 *
 * ## 타이밍을 GameStage에서 안 받아오는 이유
 * 포털은 마운트부터 `PORTAL_MS`(4초)까지의 **고정 의식**이다. 뜸 2초 → 문 열림 → 파문.
 * 그래서 모션 값을 배선해 결합도를 만들지 않고, 마운트 1회 타임라인으로 같은 격자를 따라간다.
 * 아이가 일찍 밀면 파문이 길어지지만(가변) 시안이 채우는 곳은 **뜸 구간**이라 영향이 없다.
 *
 * ## 모션 감소
 * `useReducedMotion`이면 전부 렌더하지 않는다 — 이 레이어의 존재 이유가 움직임 자체다
 * (SceneInterstitial이 같은 이유로 조각을 아예 안 그린다).
 */
import { useEffect, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { GEM_PATH, pieceColor } from "@/lib/rewardPieces";
import { PORTAL_MS, PORTAL_POOL_MS, CARD_BREATH_MS } from "./portalTiming";
import { cutoutSprite } from "./spriteCutout";
import type { PortalVariant } from "./portalVariants";

type Props = {
  variant: PortalVariant;
  /** 파문 원점(뷰포트 %) — GameStage가 카드 중심에서 계산한 그 값 */
  origin: { x: number; y: number };
  /** 탭한 카드의 뷰포트 좌표 — 없으면(폴백·데모) 원점 기준 기본 크기를 쓴다 */
  cardRect?: { x: number; y: number; w: number; h: number };
  /** 탭한 카드의 그림 — 종이 판이 이것을 페이지에 **인쇄**한다(아래 ⑤ 주석) */
  cardSrc?: string;
  /** 아이가 만든 캐릭터 — 시안 ②만 쓴다. 없으면 ②는 렌더하지 않는다(초상 생성 실패 경로) */
  characterSrc?: string;
};

const POOL_S = PORTAL_POOL_MS / 1000;
const BREATH_S = CARD_BREATH_MS / 1000;
const TOTAL_S = PORTAL_MS / 1000;

export const PortalVariantFx = ({ variant, origin, cardRect, cardSrc, characterSrc }: Props) => {
  const reduced = useReducedMotion();

  /**
   * 시안 ②의 실루엣 — **배경을 먼저 잘라내야 한다.**
   * 초상은 순백 배경으로 생성되므로(generate-character-images), 원본에 밝기를 0으로 깔면
   * 실루엣이 아니라 **검은 사각형**이 된다(랩 실측 2026-08-03). 리포가 이미 dodge·rhythm에서
   * 쓰는 컷아웃(모서리 flood fill)을 그대로 재사용한다 — 실패해도 항상 resolve라 무해 통과.
   */
  const [heroSrc, setHeroSrc] = useState<string | null>(null);
  useEffect(() => {
    if (variant !== "hero" || !characterSrc) return;
    let alive = true;
    void cutoutSprite(characterSrc).then((r) => {
      // ok=false면 배경이 안 잘린 원본이다 — 검은 사각형이 되느니 시안을 렌더하지 않는다
      if (alive) setHeroSrc(r.ok ? r.src : null);
    });
    return () => {
      alive = false;
    };
  }, [variant, characterSrc]);

  if (variant === "current" || reduced) return null;

  const at = `${origin.x}% ${origin.y}%`;

  /* ① 카드가 창문이 된다 — 카드 자리에 빛나는 창틀이 서고, 그 틀이 화면 밖으로 열린다.
        파문은 GameStage가 이미 같은 원점에서 돌리므로, 여기서는 **틀만** 그린다:
        아이 눈에 "빛이 퍼진다"가 아니라 "내가 고른 카드가 열린다"로 읽히게 하는 것이 전부다. */
  if (variant === "window") {
    const w = cardRect?.w ?? 150;
    const h = cardRect?.h ?? 190;
    const left = cardRect ? cardRect.x : `calc(${origin.x}% - ${w / 2}px)`;
    const top = cardRect ? cardRect.y : `calc(${origin.y}% - ${h / 2}px)`;
    return (
      <m.div
        aria-hidden
        className="pointer-events-none fixed z-[47] rounded-2xl"
        style={{ left, top, width: w, height: h }}
        initial={{ opacity: 0, scale: 1 }}
        animate={{
          opacity: [0, 0.95, 1, 0],
          // 카드 크기 → 화면을 넘는 크기. 파문이 지나간 뒤 틀만 남지 않게 마지막에 꺼진다
          scale: [1, 1.06, 1.2, 14],
          boxShadow: [
            "0 0 0 2px hsl(var(--paper) / 0.6), 0 0 12px 2px hsl(var(--gold) / 0.35)",
            "0 0 0 3px hsl(var(--paper) / 0.95), 0 0 34px 8px hsl(var(--gold) / 0.6)",
            "0 0 0 3px hsl(var(--paper)), 0 0 46px 14px hsl(var(--gold) / 0.7)",
            "0 0 0 1px hsl(var(--paper) / 0.2), 0 0 10px 2px hsl(var(--gold) / 0.1)",
          ],
        }}
        transition={{ duration: TOTAL_S, times: [0, BREATH_S / TOTAL_S, POOL_S / TOTAL_S, 1], ease: "easeOut" }}
      />
    );
  }

  /* ② 주인공이 먼저 들어간다 — 실루엣이 두 걸음 걸어 빛 속으로 삼켜진다.
        캐릭터는 **문턱까지만** 나온다(게임 안에는 안 들어간다) — '캐릭터가 없으면 세상을
        직접 만진다'는 게임 설계 원칙을 깨지 않기 위해서다. 초상이 없으면 통째로 생략한다. */
  if (variant === "hero") {
    if (!heroSrc) return null;
    return (
      <m.img
        aria-hidden
        src={heroSrc}
        alt=""
        className="pointer-events-none fixed z-[47] h-[22vh] w-auto object-contain"
        style={{ top: `calc(${origin.y}% - 11vh)`, filter: "brightness(0.06) saturate(0)" }}
        initial={{ left: "-18vw", opacity: 0, scale: 1 }}
        animate={{
          left: ["-18vw", `calc(${origin.x}% - 6vh)`, `calc(${origin.x}% - 6vh)`],
          opacity: [0, 1, 0],
          scale: [1, 1, 0.25],
        }}
        transition={{ duration: POOL_S, times: [0, 0.72, 1], ease: [0.4, 0, 0.5, 1] }}
      />
    );
  }

  /* ③ 세계가 잘못돼 있다 — 드러나는 세계를 어둡고 채도 없게 덮었다가, 파문이 끝나며 걷는다.
        아이를 벌하는 그림이 아니다(ADR-0015 스테이크≠벌) — 잘못된 건 세계지 아이가 아니고,
        그래서 아이가 들어가는 순간 세계가 낫는다. */
  if (variant === "broken") {
    return (
      <m.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[46]"
        style={{ background: "hsl(222 24% 16%)", mixBlendMode: "saturation" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.9, 0.9, 0] }}
        transition={{ duration: TOTAL_S, times: [0, BREATH_S / TOTAL_S, 0.72, 1], ease: "easeInOut" }}
      />
    );
  }

  /* ④ 조각이 열쇠가 된다 — 트래커에서 떨어져 나온 조각이 원점에 박히고 그 자리에서 문이 열린다.
        책이 태어나는 장면과 **같은 보석·같은 색**(rewardPieces)이라 아이에겐 처음 보는데도 익숙하다.
        박히는 시각 = 문이 열리는 시각(PORTAL_POOL_MS)이라 소리의 마지막 음과 프레임이 한 자리다. */
  if (variant === "key") {
    return (
      <>
        <m.svg
          aria-hidden
          viewBox="0 0 24 24"
          className="pointer-events-none fixed z-[47]"
          style={{ left: `calc(${origin.x}% - 4vh)`, width: "8vh", height: "8vh" }}
          initial={{ top: "-10vh", opacity: 0, scale: 0.6, rotate: -20 }}
          animate={{
            top: ["-10vh", `calc(${origin.y}% - 4vh)`, `calc(${origin.y}% - 4vh)`],
            opacity: [0, 1, 1, 0],
            scale: [0.6, 1.35, 1, 2.6],
            rotate: [-20, 160, 180, 200],
          }}
          transition={{ duration: POOL_S + 0.25, times: [0, 0.78, 0.9, 1], ease: [0.35, 0, 0.2, 1] }}
        >
          <path
            d={GEM_PATH}
            fill={pieceColor(4)}
            stroke="hsl(0 0% 100% / 0.85)"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </m.svg>
        {/* 박히는 순간의 한 방 — 파문이 나가는 시각과 같은 자리에서 터진다 */}
        <m.div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[46]"
          style={{ background: `radial-gradient(circle at ${at}, hsl(var(--paper)) 0%, transparent 22%)` }}
          initial={{ opacity: 0, scale: 0.2 }}
          animate={{ opacity: [0, 0, 0.85, 0], scale: [0.2, 0.2, 1, 2.4] }}
          transition={{ duration: POOL_S + 0.7, times: [0, 0.86, 0.93, 1], ease: "easeOut" }}
        />
      </>
    );
  }

  /**
   * ⑤ 종이가 접힌다 **[확정 · 편집장 2026-08-04]** — 종이 한 장이 화면을 쓸고 지나가며
   * 세계가 펼쳐진다. 빛이 아니라 **물건**이 화면을 바꾼다.
   *
   * ## 왜 이것이 이 제품의 문법인가
   * "마법 빛 전환"은 아이 앱의 공용 관습이라 어디서 본 것처럼 보인다. 종이는 이 제품만의
   * 물성이고, 미리보기의 책 넘김과 **같은 세계관**으로 이어진다 — 게임이 책 속의 한 장면이 된다.
   *
   * ## 두 박자로 넘어간다 (한 번에 덮지 않는다)
   * ① **넘어온다**(0.5~1.2s): 모서리가 선 채(90°) 들어와 화면을 덮는다. 그 앞 0.5초는
   *    카드가 숨을 들이켜는 시간이라 비워 둔다 — 종이가 카드를 곧바로 가리면 아이가 **자기가
   *    무엇을 골랐는지 보지 못한 채** 화면이 바뀐다.
   * ② **넘어간다**(2.0~2.9s): 문이 열리는 순간부터 반대로 돌아 나가고, 그 아래에서 덮개
   *    마스크가 이미 벌어지고 있어 종이가 지나간 자리에 세계가 남는다.
   *
   * 빛 띠·고인 빛·불티는 이 판에서 **꺼진다**(GameStage). 종이와 빛이 같이 나면 두 문법이
   * 겹쳐 둘 다 죽는다.
   */
  return (
    <m.div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[47]"
      style={{
        // 🔴 [2026-08-04] 종이 "결"로 넣었던 `repeating-linear-gradient(96deg, …)`를 걷었다.
        //    96도는 거의 세로라 화면에서 **줄무늬 패턴**으로 읽혔다 — 종이의 질감이 아니라
        //    무늬가 있는 벽지였다(편집장 판정). 문이 열리는 순간에 눈이 가야 할 곳은 무늬가
        //    아니라 **열림 자체**다. 아주 옅은 크림 한 겹만 남긴다(균일하되 완전 평면은 아니게).
        backgroundImage:
          "linear-gradient(118deg, hsl(42 52% 97%), hsl(40 46% 94%) 55%, hsl(42 52% 97%))",
        transformOrigin: "left center",
        // 넘어가는 쪽 모서리에 금테 — 미리보기 하드커버의 금색 링과 같은 토큰
        borderRight: "2px solid hsl(var(--gold) / 0.55)",
        boxShadow: "8px 0 34px hsl(28 30% 20% / 0.32)",
        backfaceVisibility: "hidden",
      }}
      initial={{ opacity: 0, rotateY: 90 }}
      animate={{ opacity: [0, 1, 1, 1, 0, 0], rotateY: [90, 90, 0, 0, -118, -118] }}
      transition={{
        duration: TOTAL_S,
        // 0 → 카드의 숨(0.5s) → 덮음(1.2s) → 문 열림(2.0s) → 넘어감(2.9s) → 끝(4.0s)
        // ⚠️ times는 반드시 1에서 끝난다 — 중간에서 끝내면 남은 구간의 동작이 모호해진다
        times: [0, BREATH_S / TOTAL_S, 1.2 / TOTAL_S, POOL_S / TOTAL_S, (POOL_S + 0.9) / TOTAL_S, 1],
        ease: [0.45, 0, 0.25, 1],
      }}
    >
      {/* 🔴 **빈 종이는 죽은 화면이다.** 초안은 덮은 뒤 0.8초 동안 크림색 백지였다 —
          소리(종이 결·접힘)는 그 구간을 채웠지만 그림이 비어, 우리가 고치려던 바로 그
          "정지 2초"를 색만 바꿔 재현할 뻔했다(랩 캡처 2026-08-04).
          그래서 아이가 **고른 카드를 페이지에 인쇄한다**: 카드가 있던 그 자리에, 책 삽화처럼
          테두리를 두르고 앉는다. 종이가 넘어갈 때 그림도 함께 넘어가므로 "내가 고른 장면이
          책장을 넘어 게임이 된다"가 한 동작으로 읽힌다. 그림이 없으면(폴백 카드) 생략된다. */}
      {cardSrc && cardRect && (
        <m.img
          src={cardSrc}
          alt=""
          className="absolute rounded-lg object-cover"
          style={{
            left: cardRect.x,
            top: cardRect.y,
            width: cardRect.w,
            height: cardRect.h,
            border: "3px solid hsl(var(--gold) / 0.5)",
            boxShadow: "0 6px 18px hsl(28 30% 20% / 0.22)",
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0, 1, 1, 1] }}
          transition={{
            duration: TOTAL_S,
            times: [0, BREATH_S / TOTAL_S, 1.25 / TOTAL_S, POOL_S / TOTAL_S, 1],
            ease: "easeOut",
          }}
        />
      )}
    </m.div>
  );
};
