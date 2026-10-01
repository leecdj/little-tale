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
import { SPROUT_QUESTION_COUNT } from "@/lib/storyConstants";
import { boardSlotState } from "@/lib/stageBoardFill";

/**
 * 칸 수 = 질문 수. 이야기 하나가 열 번의 선택으로 만들어진다.
 * 🔴 숫자를 베껴 적지 않는다 — 질문 수가 바뀌면 보드가 «거짓말»을 한다
 *    (칸이 남거나 모자라는데 화면은 다 찼다고 말한다). 한 사실 = 한 곳.
 */
export const BOARD_SLOTS = SPROUT_QUESTION_COUNT;

interface StagePieceBoardProps {
  /** 아이가 고른 카드 — `theaterPiecesFromMessages(messages)` 그대로(선별 없이). */
  pieces: readonly TheaterPiece[];
  /**
   * 🔴 지금 **조각이 날아오고 있는** 칸 — 그 칸은 도착할 때까지 **잠긴 채로** 둔다.
   *
   * 없으면 아이의 답이 목록에 드는 즉시 칸이 차서, 조각이 **이미 찬 칸으로** 날아간다.
   * 도착해도 바뀌는 게 없으니 「왜 날아가지?」가 된다(편집장 2026-10-01).
   * 판정은 `stageBoardFill.boardSlotState` 한 곳이다.
   */
  pendingSlot?: number | null;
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

export const StagePieceBoard = ({ pieces, pendingSlot = null, className = "" }: StagePieceBoardProps) => {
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
        const state = boardSlotState({ hasPiece: !!piece, index: i, pendingSlot });
        /* 🔴 «날아오는 중»은 보이기엔 잠긴 칸과 같다 — 그래야 착지가 «자물쇠가 열리는 순간»이 된다. */
        const on = state === "filled";
        const art = on && piece ? choiceCardArt(piece) : null;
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
            /* 🔴 조각이 날아와 꽂히는 자리. `MomentReward` 가 이 속성으로 좌표를 «실측»한다 —
               없으면 조각이 화면 하단 폴백 좌표로 날아가 결과물과 따로 논다(검수 지적 2026-09-30).
               보석 5개 트래커가 쓰던 것과 같은 계약이고, 여기서는 «질문마다» 한 칸이다. */
            data-reward-slot={i}
            /* 테스트·연출이 같은 말을 쓰게 한다. locked | arriving | filled */
            data-slot-state={state}
            /* 스크린리더에는 «무엇을 골랐는지»가 라벨로 간다 — 그림만으로는 안 읽힌다. */
            aria-label={on && piece ? piece.label : "아직 고르지 않은 칸"}
          >
            {!on && <Lock />}
            {/* 🔴 그림이 없는 «채워진» 칸도 빈 사각형으로 두지 않는다 — 빈칸은 「안 골랐다」로 읽힌다.
               카드 그림 폴백은 이 리포의 「절대 깨지지 않는 폴백」 계약이다(DESIGN.md). */}
            {on && art?.kind !== "image" && (
              <span aria-hidden className="h-[42%] w-[42%] rounded-full bg-[hsl(var(--primary))]/45" />
            )}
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
