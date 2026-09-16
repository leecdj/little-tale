/**
 * PaywallTheater — Q3 페이월의 «아직 안 켜진 조각 극장».
 *
 * ## 무엇을 하는가
 * 아이가 Q1~Q3에서 고른 힌트 카드가 천천히 공전하고, **한가운데 심장은 꺼져 있다.**
 * 조각이 모자라 불이 안 붙은 상태 — 결제하면 이야기가 이어지고 그 불이 켜진다.
 * 광고 문구 없이 «무엇이 미완성인가»를 그림 하나로 말한다.
 *
 * ## 왜 이것이 이 자리에 와도 되는가 (MON-P0-001)
 * 이 패널의 계약은 «화자가 부모»다 — 아바타·말풍선·아이 호칭 금지(`ChatPaywall.tsx` 상단).
 * 조각 극장은 그 축을 **구조적으로** 통과한다:
 *   - **얼굴이 없다.** 위험의 원천은 얼굴이었다(캐릭터가 조르는 것으로 읽힘). 여기 있는 것은
 *     아이가 고른 **사물**뿐이고, 사물은 아무에게도 말을 걸지 않는다.
 *   - **말이 없다.** 문구 0개. 원본(`PieceTheaterLoader`)에 있던 대기 문구조차 뺐다 —
 *     그 문구는 아이에게 하는 말이고(「조각들이 그림을 그리고 있어」), 여기 화자는 부모다.
 *   - **아이 이름이 없다.**
 * 2026-09-15 편집장 결정으로 초상 액자가 빠지면서 이 패널의 유일한 시각 자산이 됐다
 * (그 전까지는 초상이 그 자리였다 — `ChatPaywall.tsx` 상단 주석의 «유일한 시각 자산»).
 *
 * ## 원본과 다른 점은 **하나**다 — 심장을 안 켠다
 * 어휘(`animate-piece-*` 13종)·기하(`pieceTheaterGeometry`)는 `PieceTheaterLoader`와 같은 것을
 * 쓴다. 거기서 뒤집는 것은 심장뿐이다:
 *   - 원본: 별빛 광채(`piece-glint`) + 박동하는 후광(`piece-core`) + 발광하는 심지 → **광원**
 *   - 여기: 광채 0 · 박동 0 · **빈 고리 하나** → 불이 꺼진 자리
 * 물결(`piece-ripple`)도 뺀다 — 물결은 심장이 내보내는 것이라, 심장이 꺼졌는데 물결이 나오면
 * 인과가 거짓말이 된다(원본의 설계 근거가 «신호와 반응이 한 주기를 공유한다»이다).
 *
 * ## 그릇은 «띠»다 — 카드가 아니다
 * `-mx-5 self-stretch border-y`로 패널 벽까지 뻗는다. 안내문과 **같은 문법**이다:
 * 둥근 채움 카드로 만들면 그 순간 챗의 시각 가족으로 돌아가고, 그게 Fix round 1~3이
 * 반복해서 밟은 함정이다(`ChatPaywall.tsx`의 안내문 위 주석 ①~④).
 */
import { useState } from "react";
import { choiceCardArt } from "@/lib/choiceCardArt";
import type { TheaterPiece } from "@/lib/pieceTheater";
import { ORBIT, TOUR_MS, orbitOffset, slotAngle } from "@/lib/pieceTheaterGeometry";
import { cn } from "@/lib/utils";

/**
 * 모션이 꺼졌을 때 조각이 서는 자리 (원본 `restingTransform`과 같은 식).
 * 없으면 `animate-piece-tour`가 멈추면서 **전부 한가운데 겹친다** — 조각이 한 장처럼 보인다.
 */
function restingTransform(i: number, count: number): string {
  const { x, y } = orbitOffset(slotAngle(i, count));
  return `translate(${x}%, ${y}%)`;
}

/**
 * 🔴 무대는 **정사각이어야 한다.** 궤도 키프레임(`animate-piece-tour`)이 «상자 대비 %»로
 * 굳어 있어(가로 34% · 세로 31%), 가로로 긴 띠에 넣으면 타원이 납작해지고 카드가 위아래로
 * 잘린다 — 첫 배선에서 실제로 그렇게 나왔다(864px 띠 × 200px 높이 → 카드 173px, 전부 잘림).
 * 상자 비율이 곧 궤도 모양이므로, 모양을 고치는 손잡이는 **폭·높이뿐**이다.
 */
const STAGE_PX = 208;

/**
 * 조각 폭(무대 대비 %) — 공유 기하의 `PIECE_W`(20)를 **쓰지 않는다.**
 * 그 값은 5장이 겹치지 않는 최대치이고, 여기는 Q3라 보통 3장이라 더 키울 수 있다.
 * 궤도 키프레임에 들어가는 것은 `ORBIT`뿐이라 이 값은 자유롭다(키프레임과 무관).
 * 30%: 궤도 반지름(34%)과 합쳐 중심에서 최대 49% — 무대 안(50%)에 아슬하게 든다.
 */
const CARD_PCT = 30;

/** 별 도형 — 이모지 금지(DESIGN §9)라 8각 polygon으로 직접 그린다(원본과 같은 값). */
const SPARKLE_CLIP =
  "polygon(50% 0%, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0% 50%, 39% 39%)";

/**
 * 별가루 8알 — **결정론 배치**다(랜덤이면 리마운트마다 튄다). 원본 16알의 절반:
 * 여기는 «기다리는 화면»이 아니라 «결정하는 화면»이라 잔움직임이 과하면 읽기를 방해한다.
 */
const MOTES = Array.from({ length: 8 }, (_, i) => ({
  left: `${8 + ((i * 41) % 84)}%`,
  top: `${10 + ((i * 29) % 78)}%`,
  size: i % 3 === 0 ? 8 : 4,
  star: i % 3 === 0,
  dur: `${3.6 + (i % 4) * 0.45}s`,
  delay: `${(i * 0.37).toFixed(2)}s`,
}));

/**
 * 조각 한 장. 원본 `TheaterMini`의 재시도·세트공개 장치는 **안 가져온다** —
 * 그건 «생성 대기 중 카드가 한 장씩 늦게 도착하는» 문제를 풀려던 것이고(그 파일 주석),
 * 여기 카드는 아이가 이미 본 것이라 로컬 캐시에 있다. 실패하면 조용히 자리를 비운다
 * (글리프 폴백을 넣으면 «아이가 안 고른 그림»이 증거 자리에 서게 된다).
 */
const TheaterCard = ({ piece }: { piece: TheaterPiece }) => {
  const art = choiceCardArt({ id: piece.id });
  const [failed, setFailed] = useState(false);
  if (art.kind !== "image" || failed) return null;
  return (
    <img
      src={art.src}
      alt=""
      aria-hidden
      onError={() => setFailed(true)}
      className="h-full w-full rounded-lg border border-border/60 object-cover shadow-sm"
    />
  );
};

export const PaywallTheater = ({ pieces }: { pieces: readonly TheaterPiece[] }) => {
  const shown = pieces.slice(0, 5);
  /**
   * 조각이 0장이면 무대를 만들지 않는다 — 빈 궤도만 도는 화면은 «로딩»으로 읽힌다.
   * (타이핑 답변·게임 턴만으로 Q3에 닿은 경우. 드물지만 가능하다.)
   */
  if (shown.length === 0) return null;

  return (
    <div className="-mx-5 self-stretch border-y border-border py-3">
      <div
        className="relative mx-auto overflow-hidden rounded-xl"
        style={{
          width: STAGE_PX,
          height: STAGE_PX,
          background:
            "radial-gradient(circle at 50% 45%, hsl(var(--lilac) / 0.28), transparent 62%)," +
            "linear-gradient(160deg, hsl(var(--paper)), hsl(var(--background)))",
        }}
      >
        {/**
         * 빛 고리 — 궤도가 «있다»는 것을 보이는 유일한 장치. 원본보다 흐리다(0.55 → 0.3):
         * 심장이 꺼진 무대에서 고리만 밝으면 그쪽이 광원으로 읽힌다.
         */}
        <span
          aria-hidden
          className="absolute rounded-full animate-piece-ring-slow motion-reduce:animate-none"
          style={{
            left: `${ORBIT.cx - ORBIT.r}%`,
            top: `${ORBIT.cy - ORBIT.ry}%`,
            width: `${ORBIT.r * 2}%`,
            height: `${ORBIT.ry * 2}%`,
            background:
              "conic-gradient(from 0deg, transparent 0 66%, hsl(var(--lilac) / 0.3) 84%, transparent 100%)",
            WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))",
            mask: "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))",
          }}
        />

        {/**
         * 별가루 — 무대가 «살아 있다»를 말하는 유일한 잔움직임. 원본은 16알인데 여기선 **8알**이고
         * 금빛을 뺐다(금빛은 원본에서 «켜진 심장»의 색이라, 꺼진 무대에 두면 신호가 섞인다).
         * 이모지 금지(DESIGN §9)라 별은 clip-path 도형으로 직접 그린다 — 원본과 같은 처방.
         */}
        {MOTES.map((m, i) => (
          <span
            key={i}
            aria-hidden
            className={cn(
              "absolute block animate-piece-mote motion-reduce:animate-none",
              m.star ? "" : "rounded-full",
              m.star ? "bg-lilac" : "bg-primary/60",
            )}
            style={{
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              animationDuration: m.dur,
              animationDelay: m.delay,
              clipPath: m.star ? SPARKLE_CLIP : undefined,
              boxShadow: m.star ? undefined : "0 0 7px 2px hsl(var(--lilac) / 0.5)",
            }}
          />
        ))}

        {/**
         * 🔴 **꺼진 심장.** 원본의 세 겹(광채·박동 후광·발광 심지)을 전부 걷는다.
         * 애니메이션 0개 — 박동을 남기면 «켜져 있다»가 되고, 그러면 이 그림이 할 말이 없어진다.
         *
         * ⚠️ 첫 시도는 **점선 고리**였는데 «불 꺼진 자리»가 아니라 **«깨진 이미지»**로 읽혔다
         *    (점선 = UI에서 자리표시자의 관용). 그래서 실선 고리 + 안쪽으로 파인 그늘로 바꿨다 —
         *    «비어 있다»가 아니라 «아직 안 켜졌다»는 램프 소켓의 문법이다.
         */}
        <span
          aria-hidden
          className="absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-muted-foreground/25"
          style={{
            left: `${ORBIT.cx}%`,
            top: `${ORBIT.cy}%`,
            background: "radial-gradient(circle, hsl(var(--muted-foreground) / 0.13), transparent 70%)",
            boxShadow: "inset 0 1px 6px hsl(var(--muted-foreground) / 0.18)",
          }}
        />

        {/* 조각 순회 — 카드마다 무대 크기 상자 하나(회전 0이라 카드는 항상 수평이다). */}
        {shown.map((piece, i) => (
          <span
            key={`${piece.id ?? "none"}-${i}`}
            aria-hidden
            className={cn("absolute inset-0 animate-piece-tour motion-reduce:animate-none")}
            style={{
              animationDelay: `${-(TOUR_MS / shown.length) * i}ms`,
              transform: restingTransform(i, shown.length),
            }}
          >
            <span
              className="absolute block"
              style={{
                left: `${ORBIT.cx - CARD_PCT / 2}%`,
                top: `${ORBIT.cy - CARD_PCT / 2}%`,
                width: `${CARD_PCT}%`,
                aspectRatio: "1 / 1",
              }}
            >
              <TheaterCard piece={piece} />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
};
