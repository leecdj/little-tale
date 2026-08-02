/**
 * [조각 극장] 이미지 생성 대기 자리표시 — "내가 고른 조각"이 둥둥 떠 있다가,
 * 삽화가 도착하면(justArrived) 가운데로 빨려 들어가며 그림이 현상된다 (B안, 편집장 확정 2026-08-02).
 *
 * - 대상: 표지~20페이지 전부의 이미지 대기(무료 1~4 lazy + 결제 후 16장) — BookPages의
 *   ImageGenLoader 자리 두 곳(데스크톱 ImagePage·모바일 SpreadPage)이 조각이 있을 때만 이걸 쓴다.
 *   조각 0장(DB 재열람·공유 뷰어 등 메시지 로그가 없는 경로)은 기존 ImageGenLoader 폴백 — 회귀 0.
 * - 카드 아트 = 로컬 /assets/choice-cards/{id}.webp 재사용 — 새 이미지 생성 0장, 추가 비용 0원.
 * - 로드 실패 재시도 규약 = ChoiceCards·ChatBubble과 동일(cardArtRetryWiring 계약):
 *   choiceCardArt + nextImgRetryDelayMs 점증 재시도, key={fails} 리마운트, 소진 후에만 글리프.
 * - 모션 감소: 떠다님(bob)은 정지(정적 조각+문구), 수렴 오버레이는 렌더 자체를 생략
 *   (motion-reduce:hidden) — 도착 연출은 develop-in의 reduced 처리에 맡긴다.
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { choiceCardArt, nextImgRetryDelayMs } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import { THEATER_CAPTION, type TheaterPiece } from "@/lib/pieceTheater";

/**
 * 조각 배치 슬롯(무대 대비 %) — THEATER_MAX_PIECES(5)와 1:1. 순서 = 조각이 5장 미만일 때
 * 채워지는 순서라, 어떤 접두 부분집합도 무대가 한쪽으로 쏠리지 않게 골랐다
 * (1장=중앙, 2장=중앙+좌상, 3장=+우하, …). 하단은 문구(caption)와 겹치지 않는 높이까지만.
 */
const SLOTS = [
  { left: "36%", top: "30%", width: "28%", rotate: "2deg", delay: "-2.8s" },
  { left: "7%", top: "9%", width: "26%", rotate: "-8deg", delay: "0s" },
  { left: "67%", top: "50%", width: "26%", rotate: "-6deg", delay: "-0.6s" },
  { left: "64%", top: "6%", width: "24%", rotate: "7deg", delay: "-1.2s" },
  { left: "5%", top: "54%", width: "24%", rotate: "5deg", delay: "-2.1s" },
] as const;

/** 미니 카드 한 장 — 재시도·글리프 폴백은 ChatBubble HintCardBody와 동일 규약. */
const TheaterMini = ({ piece, theme }: { piece: TheaterPiece; theme?: string }) => {
  const [imgFails, setImgFails] = useState(0);
  const [imgFailed, setImgFailed] = useState(false); // 재시도 소진 → 글리프 확정
  const [imgLoaded, setImgLoaded] = useState(false); // 성공 전 투명 — 깨진 아이콘 은폐
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);
  const tone = cardTone(theme);
  const art = choiceCardArt({ id: piece.id });
  const showImage = art.kind === "image" && !imgFailed;

  return (
    <span
      className={cn(
        "grid aspect-square w-full place-items-center overflow-hidden rounded-xl border-2 bg-card p-1 shadow-lg",
        tone.border,
      )}
    >
      {showImage ? (
        <img
          key={imgFails} // 실패마다 리마운트 → 브라우저가 재요청한다
          src={art.src}
          alt=""
          className={cn(
            "h-full w-full rounded-lg object-cover transition-opacity duration-200",
            imgLoaded ? "opacity-100" : "opacity-0",
          )}
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            const delay = nextImgRetryDelayMs(imgFails);
            if (delay === null) {
              setImgFailed(true); // 소진 — 글리프 확정
              return;
            }
            retryTimerRef.current = setTimeout(() => setImgFails((n) => n + 1), delay);
          }}
        />
      ) : (
        <GameGlyph name={themeGlyphName(theme)} className="h-8 w-8 drop-shadow-sm" />
      )}
    </span>
  );
};

interface PieceTheaterProps {
  /** selectTheaterPieces 결과(1~5장). 0장이면 호출부(BookPages)가 이 컴포넌트를 만들지 않는다. */
  pieces: readonly TheaterPiece[];
  theme?: string;
}

/** 대기 상태 — 조각이 떠다닌다. 부모 컨테이너는 relative (absolute inset-0). */
export const PieceTheaterLoader = ({ pieces, theme }: PieceTheaterProps) => (
  <div
    className="absolute inset-0 overflow-hidden bg-gradient-to-br from-peach/15 via-lilac/10 to-primary/10"
    aria-live="polite"
    role="status"
  >
    {pieces.slice(0, SLOTS.length).map((piece, i) => (
      <span
        key={`${piece.id ?? "glyph"}-${i}`}
        className="absolute block"
        style={{ left: SLOTS[i].left, top: SLOTS[i].top, width: SLOTS[i].width, transform: `rotate(${SLOTS[i].rotate})` }}
      >
        <span
          className="block animate-bob motion-reduce:animate-none"
          style={{ animationDelay: SLOTS[i].delay }}
        >
          <TheaterMini piece={piece} theme={theme} />
        </span>
      </span>
    ))}
    <p className="absolute inset-x-2 bottom-3 text-center text-sm font-semibold text-foreground/80 break-keep">
      {THEATER_CAPTION}
    </p>
  </div>
);

/**
 * 도착 순간 — 조각들이 가운데로 빨려 들어가며 사라진다(수렴). 삽화 develop-in 위에 겹쳐
 * 1회 재생. `justArrived` 창(IMAGE_ARRIVAL_WINDOW_MS=700ms) 안에서만 마운트되므로
 * 애니메이션(0.6s)은 창 안에 끝난다 — react-pageflip의 display:none 페이지에서 재생이
 * 밀리는 문제도 justArrived 게이트가 이미 막는다(BookPages develop-in [B] 주석과 동일 논리).
 */
export const PieceGatherOverlay = ({ pieces, theme }: PieceTheaterProps) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden>
    {pieces.slice(0, SLOTS.length).map((piece, i) => (
      <span
        key={`${piece.id ?? "glyph"}-${i}`}
        className="absolute block animate-piece-gather"
        style={{ left: SLOTS[i].left, top: SLOTS[i].top, width: SLOTS[i].width, transform: `rotate(${SLOTS[i].rotate})` }}
      >
        <TheaterMini piece={piece} theme={theme} />
      </span>
    ))}
  </div>
);
