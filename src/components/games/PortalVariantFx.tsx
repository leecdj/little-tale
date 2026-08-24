/**
 * [게임 문턱 · 시안] 포털 위에 얹히는 연출 레이어 — 시안 비교 전용.
 *
 * ## 이 파일이 지키는 한 가지
 * **덧대기만 한다.** 파문 마스크·불티·카드 소멸·타이밍은 `GameStage`가 그대로 굴리고,
 * 여기서는 그 위에 레이어를 한 겹 더 얹을 뿐이다. `variant === "current"`면 `null`을
 * 반환한다 — 지금 라이브 경로가 한 픽셀도 안 바뀐다는 뜻이고, 런칭 전 실험이 제품
 * 경로를 건드리지 않게 하는 유일한 장치다.
 *
 * ## 타이밍 — 한 값만 GameStage에서 받는다 **[정정 2026-08-24]**
 * 옛 주석: "시안이 채우는 곳은 뜸 구간이라 (아이가 일찍 밀어도) 영향이 없다."
 * **틀렸다.** 뜸 구간이 곧 아이가 미는 구간이다. 실측에서 아이가 1,207ms에 밀자 파문은
 * 열리는데 종이는 고정 2,000ms 스케줄을 지키느라 800ms 동안 그 위를 덮고 있었다
 * (근거·수치 = `portalTiming.ts` §`paperTurnStart`).
 * 그래서 `releaseAtMs` **한 값만** 받는다. 나머지(파문 마스크·불티·카드 소멸·PORTAL_MS 4초)는
 * 여전히 GameStage 것이고 여기서 손대지 않는다 — 결합은 이 한 줄에서 멈춘다.
 *
 * ## 모션 감소
 * `useReducedMotion`이면 전부 렌더하지 않는다 — 이 레이어의 존재 이유가 움직임 자체다
 * (SceneInterstitial이 같은 이유로 조각을 아예 안 그린다).
 */
import { useEffect, useRef, useState } from "react";
import { m, useReducedMotion, useMotionValue, animate } from "motion/react";
import { GEM_PATH, pieceColor } from "@/lib/rewardPieces";
import {
  PORTAL_MS,
  PORTAL_POOL_MS,
  PORTAL_SNAP_MS,
  CARD_BREATH_MS,
  PAPER_COVER_MS,
  PAPER_TURN_MS,
  paperTurnStart,
} from "./portalTiming";
import { cutoutPortraitSprite } from "./spriteCutout";
import { PORTAL_PAPER_GRADIENT, type PortalVariant } from "./portalVariants";

type Props = {
  variant: PortalVariant;
  /** 파문 원점(뷰포트 %) — GameStage가 카드 중심에서 계산한 그 값 */
  origin: { x: number; y: number };
  /** 탭한 카드의 뷰포트 좌표 — 없으면(폴백·데모) 원점 기준 기본 크기를 쓴다. 시안 ①만 쓴다 */
  cardRect?: { x: number; y: number; w: number; h: number };
  /** 아이가 만든 캐릭터 — 시안 ②만 쓴다. 없으면 ②는 렌더하지 않는다(초상 생성 실패 경로) */
  characterSrc?: string;
  /**
   * **아이가 문을 민 시각**(포털 시작 후 경과 ms). 아직 안 밀었으면 null.
   * 시안 ⑤(종이)만 쓴다 — 종이가 넘어가는 시각이 이 값에 매달린다(`paperTurnStart`).
   * ⚠️ 옛 구조는 이 값을 안 받아서 종이가 언제나 2000ms에 넘어갔고, 일찍 민 아이는
   *    자기가 연 세계를 종이에 가려 못 봤다(실측 2026-08-24 — portalTiming §paperTurnStart).
   */
  releaseAtMs?: number | null;
};

const POOL_S = PORTAL_POOL_MS / 1000;
const BREATH_S = CARD_BREATH_MS / 1000;
const TOTAL_S = PORTAL_MS / 1000;

export const PortalVariantFx = ({ variant, origin, cardRect, characterSrc, releaseAtMs = null }: Props) => {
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
    void cutoutPortraitSprite(characterSrc).then((r) => {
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
   *
   * ## 종이 위에 카드를 인쇄하지 않는다 **[편집장 판정 2026-08-05 — 이전 결정 뒤집음]**
   * 한때 이 종이는 아이가 고른 카드를 페이지에 다시 **인쇄**했다("빈 종이는 죽은 화면이다").
   * 그런데 그 장치가 정작 **카드를 두 장으로 만들었다** — 원본(GameStage `portal-pool`)이 꺼지는
   * 동안 인쇄본이 켜지는데, 그 인쇄본이 얹힌 이 종이가 아직 **90°로 서 있어** 화면에 폭이 없다.
   *
   * 실측(390×844, 현행 빌드): 원본 0.18 / 인쇄본 0.82인 818ms에 종이는 35°로 눌려 있었고,
   * 인쇄본이 또렷해지는 것은 종이가 평평해지는 1218ms였다. 불투명도만 보면 합이 계속 ≈1인
   * 크로스페이드라 **빈 프레임은 0장**인데도, 아이 눈에는 카드가 사라졌다가 **금테를 두르고
   * 다시 나타났다.** 종이가 `transformOrigin: left center`라 인쇄본은 제자리에서 이어받는 게
   * 아니라 옆에서 스윙해 들어오는 것도 같은 이유다.
   *
   * 편집장 판정: **"안 보여줘야 한다."** 카드는 원본 한 장만 보이고 깔끔하게 사라진다.
   *
   * ## 빈 페이지를 무엇으로 채우나 **[실측 2026-08-24]**
   * 종이가 덮은 뒤(1.2s) 문이 열릴 때까지가 **완전 정지**였다. 옛 주석은 이 대가를 800ms로
   * 예고하며 "채워야 한다면 카드를 되돌리지 말고 **종이 자신의 것**으로 채운다"고 못박아 뒀다.
   * 그 처방을 그대로 따른다 — 채우는 것은 **들린 모서리**다(`PortalPaper`).
   * 빛으로 채우지 않는 이유는 이 판의 전제 그대로다: 종이와 빛이 같이 나면 둘 다 죽는다.
   */
  return <PortalPaper releaseAtMs={releaseAtMs} />;
};

/**
 * ⑤ 종이 — **넘어옴은 고정, 넘어감은 아이의 손에 매달린다.**
 *
 * ## 왜 별도 컴포넌트인가
 * 넘어가는 시각이 런타임 값(`releaseAtMs`)이라 마운트 1회 키프레임으로는 못 쓴다.
 * `animate` prop에 키프레임을 주면 **prop이 바뀔 때마다 타임라인이 재시작**하고
 * (GameStage가 카드에서 이미 밟은 사고다 — "카드가 되살아나 게임 위에 얹혔다"),
 * 그러면 다 넘어온 종이가 문 여는 순간 처음부터 다시 넘어온다.
 * 그래서 GameStage의 hole·카드와 **같은 방식**으로 모션 값을 직접 몬다.
 * 훅이 variant 분기 뒤에 오면 안 되므로 컴포넌트를 따로 뗀다.
 */
const PortalPaper = ({ releaseAtMs }: { releaseAtMs: number | null }) => {
  const rotateY = useMotionValue(90);
  const opacity = useMotionValue(0);
  /**
   * 대기 창을 **단조 플래그 둘**로 나타낸다 — `waiting` 불리언 하나로 두면
   * 두 타이머(덮음 완료 / 퇴장 시작)가 **같은 ms에 도착**하고, 밀리초 이하 반올림으로
   * 순서가 뒤집히면 `false → true` 순으로 실행돼 **모서리가 영영 안 걷힌다**
   * (브라우저 실측 2026-08-24 — 넘어간 종이 위에 초대 신호가 계속 떠 있었다).
   * 둘 다 한 방향으로만 바뀌면 도착 순서와 무관하게 결과가 같다.
   */
  const [covered, setCovered] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const mountedAtRef = useRef(0);

  // ① 넘어온다 — 마운트 1회. 카드의 숨(0.5s)을 비워 두고 그 뒤 0.7s에 걸쳐 눕는다.
  useEffect(() => {
    mountedAtRef.current = performance.now();
    const rot = animate(rotateY, [90, 90, 0], {
      duration: PAPER_COVER_MS / 1000,
      times: [0, CARD_BREATH_MS / PAPER_COVER_MS, 1],
      ease: [0.45, 0, 0.25, 1],
    });
    const op = animate(opacity, [0, 1], { duration: CARD_BREATH_MS / 1000, ease: "easeOut" });
    const flat = window.setTimeout(() => setCovered(true), PAPER_COVER_MS);
    return () => { rot.stop(); op.stop(); window.clearTimeout(flat); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ② 넘어간다 — **아이가 민 그 순간부터**. 자동 경로면 releaseAtMs가 PORTAL_POOL_MS로 온다.
  //    ⚠️ 재진입해도 안전해야 한다(가드 ref 금지) — 조기 return으로 막아 두면 cleanup이 한 번
  //       돈 뒤 두 번째 실행이 아무것도 예약하지 않아 **종이가 영영 안 넘어간다**.
  //       delay를 매번 현재 경과에서 다시 재므로 몇 번을 돌아도 도착 시각은 같다.
  useEffect(() => {
    if (releaseAtMs == null) return;
    const startAt = paperTurnStart(releaseAtMs);
    const delayMs = Math.max(0, startAt - (performance.now() - mountedAtRef.current));
    const rot = animate(rotateY, -118, {
      duration: PAPER_TURN_MS / 1000, delay: delayMs / 1000, ease: [0.45, 0, 0.25, 1],
    });
    const op = animate(opacity, 0, {
      duration: PAPER_TURN_MS / 1000, delay: delayMs / 1000, ease: "easeIn",
    });
    // 모서리는 종이가 실제로 움직이기 시작할 때 걷는다 — 넘어가는 종이에 초대 신호가 남으면
    //   "아직 밀어야 하나"로 읽힌다.
    const stop = window.setTimeout(() => setLeaving(true), delayMs);
    return () => { rot.stop(); op.stop(); window.clearTimeout(stop); };
  }, [releaseAtMs, rotateY, opacity]);

  return (
    <m.div
      data-fx="portal-paper"
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[47]"
      style={{
        // 🔴 [2026-08-04] 종이 "결"로 넣었던 `repeating-linear-gradient(96deg, …)`를 걷었다.
        //    96도는 거의 세로라 화면에서 **줄무늬 패턴**으로 읽혔다 — 종이의 질감이 아니라
        //    무늬가 있는 벽지였다(편집장 판정). 문이 열리는 순간에 눈이 가야 할 곳은 무늬가
        //    아니라 **열림 자체**다. 아주 옅은 크림 한 겹만 남긴다(균일하되 완전 평면은 아니게).
        // 🔴 색은 `portalVariants.PORTAL_PAPER_GRADIENT` 한 곳이 진실이다.
        //    여기 리터럴로 되돌리면 **토큰으로 조절이 안 되는 상태**가 재발한다
        //    (편집장 2026-08-13 "그거 색이 조절이 안 되네" — 원인이 정확히 그것이었다).
        backgroundImage: PORTAL_PAPER_GRADIENT,
        transformOrigin: "left center",
        // 넘어가는 쪽 모서리에 금테 — 미리보기 하드커버의 금색 링과 같은 토큰
        borderRight: "2px solid hsl(var(--gold) / 0.55)",
        boxShadow: "8px 0 34px hsl(28 30% 20% / 0.32)",
        backfaceVisibility: "hidden",
        rotateY,
        opacity,
      }}
    >
      {covered && !leaving && <PaperCorner />}
    </m.div>
  );
};

/**
 * **들린 모서리 — "이 장은 넘길 수 있다".**
 *
 * ## 왜 이것인가 (편집장 판정 2026-08-24: "멈춘 것처럼 느리다")
 * 종이 판은 「고인 빛」을 끈다(빛과 종이가 겹치면 둘 다 죽는다). 그런데 고인 빛은 장식이
 * 아니라 **아이의 차례라는 유일한 신호**였다 — 끄고 나니 대기 창이 통째로 정지가 됐고,
 * 아이는 밀 수 있다는 것을 모른 채 자동 열림(2.0s)까지 기다린다.
 * 그래서 같은 신호를 **종이의 말**로 다시 낸다. 들린 모서리는 아이가 글자 없이 아는
 * 유일한 "넘겨"다(프리리더에게 읽히는 지시는 문턱이다 — ADR-0016).
 *
 * ## 왜 오른쪽 아래인가
 * 종이의 `transformOrigin`이 `left center`라 **자유단이 오른쪽**이다 — 실제로 들릴 수 있는
 * 모서리가 거기다. 왼쪽에서 들리면 경첩이 들리는 그림이 된다. 폰에서는 엄지가 닿는 자리이기도 하다.
 *
 * ## 왜 1박(500ms) 주기인가
 * 옛 고인 빛의 맥동과 같은 시계다(`PORTAL_SNAP_MS × 2`). 전주의 페달과 같은 격자 위에 있어야
 * 소리와 그림이 남남이 되지 않는다.
 *
 * ⚠️ 변형(transform)만 쓴다 — 대기 창은 아이폰에서 재현된 구간이라(편집장 iPhone Safari)
 *    전체화면 마스크·그림자 애니메이션을 여기에 더 얹지 않는다.
 */
const PaperCorner = () => (
  <m.div
    data-fx="paper-corner"
    aria-hidden
    className="pointer-events-none absolute bottom-0 right-0"
    style={{
      // 62px(첫 시안)은 390px 폭에서 **모서리에 난 흠집**으로 읽혔다(스크린샷 판정 2026-08-24).
      //   페이지 귀퉁이로 읽히려면 화면 폭의 1/3은 돼야 한다.
      width: "clamp(104px, 34vw, 200px)",
      height: "clamp(104px, 34vw, 200px)",
      transformOrigin: "bottom right",
      // 들린 삼각형 = 뒤집힌 **뒷면**. 접힌 선(대각선)에서 가장 밝고 귀퉁이 끝으로 갈수록
      //   무대 바닥색(--peach)이 비친다. 135deg가 접힌 선의 법선이라 그림이 접힘과 직교한다.
      clipPath: "polygon(100% 0, 100% 100%, 0 100%)",
      background:
        "linear-gradient(135deg, hsl(var(--gold) / 0.6) 0%, hsl(var(--gold) / 0.6) 2%, hsl(var(--paper)) 4%, hsl(var(--paper)) 44%, color-mix(in srgb, hsl(var(--peach)) 48%, hsl(var(--paper))) 100%)",
      filter: "drop-shadow(-5px -5px 10px hsl(28 30% 20% / 0.3))",
    }}
    initial={{ scale: 0.78, opacity: 0 }}
    animate={{ scale: [0.78, 1, 0.78], opacity: [0.7, 1, 0.7] }}
    transition={{ duration: (PORTAL_SNAP_MS * 2) / 1000, repeat: Infinity, ease: "easeInOut" }}
  />
);
