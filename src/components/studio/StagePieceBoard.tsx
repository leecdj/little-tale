/**
 * [살아 있는 무대] 고른 카드 보드 — 아이가 고른 카드가 쌓이는 10칸.
 *
 * 무엇을 대신하나: 보석 5개짜리 `PieceTracker`. 그건 «몇 개 모았나»만 말하고
 * **아이가 «무엇을» 골랐는지는 화면에 안 남는다.** 보드는 그 카드 그림을 그대로 꽂는다.
 *
 * 🔴 데이터는 이미 있다 — 새로 만들 것이 없다.
 *    `theaterPiecesFromMessages(messages)` 가 «선택 순서 그대로» 카드를 준다(결제 화면·책이 이미 쓴다).
 *    꼬리 5장 선별(`selectTheaterPieces`)은 **쓰지 않는다** — 보드는 여정 전체를 보여주는 자리다.
 *
 * 치수·자리는 ADR-0060 「무대 레이아웃 — 확정 수치」가 정본이다(편집장 2026-09-30).
 * 폰 2줄(5×2) · 데스크톱 1줄(10) · 위 가운데.
 */
import { choiceCardArt } from "@/lib/choiceCardArt";
import type { TheaterPiece } from "@/lib/pieceTheater";

/** 질문 수 = 칸 수. 이야기 하나가 열 번의 선택으로 만들어진다. */
export const BOARD_SLOTS = 10;

interface StagePieceBoardProps {
  /** 아이가 고른 카드 — `theaterPiecesFromMessages(messages)` 그대로(선별 없이). */
  pieces: readonly TheaterPiece[];
  className?: string;
}

/**
 * 자물쇠 — 「앞으로 몇 번 더 고르면 되는지」를 세는 장치다.
 * 이모지가 아니라 선 그림인 이유: DESIGN.md 「게임화 화면에서 이모지는 시각 요소로 사용 금지」.
 */
const Lock = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.3}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden className="h-[44%] w-[44%] opacity-55">
    <rect x="4" y="10" width="16" height="11" rx="3" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
  </svg>
);

export const StagePieceBoard = ({ pieces, className = "" }: StagePieceBoardProps) => {
  /* 🔴 10칸을 넘겨 고르는 일은 없어야 하지만(질문이 10개), 넘어와도 보드가 깨지지 않게 자른다. */
  const filled = pieces.slice(0, BOARD_SLOTS);

  return (
    <div
      role="group"
      aria-label={`고른 카드 ${filled.length}개 / ${BOARD_SLOTS}칸`}
      /* 폰 5열(2줄) → 데스크톱 10열(1줄). ADR-0060 확정 수치: 칸 51/60 · 간격 8/9.
         고정 px 인 이유: 5×51+4×8 = 287 이라 가장 좁은 폰(320)에도 들어가고,
         칸이 화면폭에 따라 늘었다 줄면 «자물쇠 열 개»가 세어지지 않는다. */
      className={`pointer-events-none z-20 grid grid-cols-5 justify-center gap-2 md:grid-cols-10 md:gap-[9px] ${className}`}
      style={{ gridTemplateColumns: undefined }}
    >
      {Array.from({ length: BOARD_SLOTS }, (_, i) => {
        const piece = filled[i];
        const art = piece ? choiceCardArt(piece) : null;
        const on = !!piece;
        return (
          <div
            key={i}
            /* 채워진 칸은 테두리가 또렷해진다 — 잠긴 칸과 «한눈에» 갈려야 세어진다. */
            className={[
              "relative aspect-square overflow-hidden rounded-[9px] border-2",
              "grid place-items-center backdrop-blur-[4px]",
              "h-[51px] w-[51px] md:h-[60px] md:w-[60px]",
              on
                ? "border-white/95 bg-white/60"
                : "border-white/55 bg-white/[0.34] text-[hsl(28_20%_38%)]",
            ].join(" ")}
            /* 스크린리더에는 «무엇을 골랐는지»가 라벨로 간다 — 그림만으로는 안 읽힌다. */
            aria-label={piece ? piece.label : "아직 고르지 않은 칸"}
          >
            {!on && <Lock />}
            {art?.kind === "image" && (
              <img
                src={art.src}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
