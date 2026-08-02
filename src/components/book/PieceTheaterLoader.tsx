/**
 * [조각 극장 · 피치 마법진] 이미지 생성 대기 자리표시 (편집장 확정 2026-08-02 밤, 럭스 개편).
 *
 * 기준점 = 결제 게이트에서 무료 4장이 반짝이던 "고급감". 앱 디자인 시스템 색감(피치·라일락·
 * 크림) 위에서 — 빛 고리가 돌고, 가운데 심장이 두근거리고, 아이가 고른 조각(Q6~10 마지막
 * 5장)이 마법진을 따라 천천히 공전하며, 별가루가 깜빡인다. 삽화가 도착하면(justArrived)
 * 조각들이 가운데로 빨려 들어가고 금빛 스윕이 한 번 그림을 훑는다.
 *
 * - 대상: 표지~20페이지 전부의 이미지 대기(무료 1~4 lazy + 결제 후 16장) — BookPages의
 *   ImageGenLoader 자리 두 곳(데스크톱 ImagePage·모바일 SpreadPage)이 조각이 있을 때만 이걸 쓴다.
 *   조각 0장(DB 재열람·공유 뷰어 등 메시지 로그가 없는 경로)은 기존 ImageGenLoader 폴백 — 회귀 0.
 * - 카드 아트 = 로컬 /assets/choice-cards/{id}.webp 재사용 — 새 이미지 생성 0장, 추가 비용 0원.
 * - 로드 실패 재시도 규약 = ChoiceCards·ChatBubble과 동일(cardArtRetryWiring 계약):
 *   choiceCardArt + nextImgRetryDelayMs 점증 재시도, key={fails} 리마운트, 소진 후에만 글리프.
 * - 모션 감소: 공전·고리·심장·별 전부 정지(정적 마법진 + 문구), 수렴 오버레이는 렌더 자체를
 *   생략(motion-reduce:hidden) — 도착 연출은 develop-in의 reduced 처리에 맡긴다.
 * - 색은 전부 디자인 토큰(hsl(var(--peach)) 등)과 tailwind 유틸 — 하드코딩 hex 없음(DESIGN.md).
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { choiceCardArt, nextImgRetryDelayMs } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import { THEATER_CAPTION, THEATER_MAX_PIECES, type TheaterPiece } from "@/lib/pieceTheater";

/** 마법진 궤도 기하(무대 대비 %) — 심장·고리·조각이 같은 중심을 공유해야 원이 맞는다. */
const ORBIT = { cx: 50, cy: 45, r: 34 } as const;
/** 조각 폭(무대 대비 %) — 5장이 궤도에서 서로 겹치지 않는 최대치. */
const PIECE_W = 20;

/**
 * n장의 궤도 시작 위치 — 균등 분산(-90°부터 시계방향). 5장 미만이어도 원이 균형 잡힌다.
 * left/top은 조각의 좌상단이므로 반폭을 빼서 중심을 궤도 위에 둔다.
 */
function orbitSlots(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const rad = ((-90 + (360 / count) * i) * Math.PI) / 180;
    return {
      left: `${ORBIT.cx + ORBIT.r * Math.cos(rad) - PIECE_W / 2}%`,
      top: `${ORBIT.cy + ORBIT.r * 0.92 * Math.sin(rad) - PIECE_W / 2}%`,
    };
  });
}

/** 별가루 배치 — 결정론(인덱스 해시)이라 리렌더에도 별이 자리를 지킨다. */
const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  left: `${6 + ((i * 37) % 88)}%`,
  top: `${5 + ((i * 53) % 82)}%`,
  size: 3 + (i % 3) * 2,
  delay: `${(i * 0.37) % 2.2}s`,
  peach: i % 2 === 0,
}));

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

/** 대기 상태 — 피치 마법진 위를 조각들이 공전한다. 부모 컨테이너는 relative (absolute inset-0). */
export const PieceTheaterLoader = ({ pieces, theme }: PieceTheaterProps) => {
  const shown = pieces.slice(0, THEATER_MAX_PIECES);
  const slots = orbitSlots(shown.length);
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 50% 45%, hsl(var(--peach) / 0.45), transparent 62%)," +
          "radial-gradient(circle at 18% 88%, hsl(var(--lilac) / 0.35), transparent 45%)," +
          "linear-gradient(160deg, hsl(var(--paper)), hsl(var(--background)))",
      }}
      aria-live="polite"
      role="status"
    >
      {/* 별가루 — 결제 게이트 반짝임과 같은 twinkle 문법 */}
      {SPARKS.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "absolute rounded-full animate-twinkle motion-reduce:animate-none",
            s.peach ? "bg-peach" : "bg-primary/70",
          )}
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            animationDelay: s.delay,
            boxShadow: "0 0 8px 2px hsl(var(--peach) / 0.55)",
          }}
        />
      ))}
      {/* 빛 고리 — conic 하이라이트가 궤도를 돈다 */}
      <span
        aria-hidden
        className="absolute rounded-full animate-piece-ring motion-reduce:animate-none"
        style={{
          left: `${ORBIT.cx - ORBIT.r}%`,
          top: `${ORBIT.cy - ORBIT.r * 0.92}%`,
          width: `${ORBIT.r * 2}%`,
          height: `${ORBIT.r * 0.92 * 2}%`,
          background:
            "conic-gradient(from 0deg, transparent 0 72%, hsl(var(--primary) / 0.5) 86%, transparent 100%)",
          WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
          mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
        }}
      />
      {/* 두근거리는 심장 — 그림이 태어날 자리 */}
      <span
        aria-hidden
        className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-peach animate-piece-core motion-reduce:animate-none"
        style={{ left: `${ORBIT.cx}%`, top: `${ORBIT.cy}%` }}
      />
      {/* 조각 공전 — 래퍼가 돌고, 카드는 역회전으로 수평 유지 */}
      <div className="absolute inset-0 animate-piece-orbit motion-reduce:animate-none" style={{ transformOrigin: `${ORBIT.cx}% ${ORBIT.cy}%` }}>
        {shown.map((piece, i) => (
          <span
            key={`${piece.id ?? "glyph"}-${i}`}
            className="absolute block"
            style={{ left: slots[i].left, top: slots[i].top, width: `${PIECE_W}%` }}
          >
            <span className="block animate-piece-orbit-rev motion-reduce:animate-none">
              <TheaterMini piece={piece} theme={theme} />
            </span>
          </span>
        ))}
      </div>
      <p className="absolute inset-x-2 bottom-3 z-10 text-center text-sm font-bold text-foreground/85 break-keep">
        {THEATER_CAPTION}
      </p>
    </div>
  );
};

/**
 * 도착 순간 — 조각들이 가운데로 빨려 들어가고(수렴 0.6s), 금빛 스윕이 그림을 한 번
 * 훑는다(0.18s 지연 + 0.45s = 0.63s 종료). 삽화 develop-in 위에 겹쳐 1회 재생.
 * `justArrived` 창(IMAGE_ARRIVAL_WINDOW_MS=700ms) 안에서만 마운트되므로 두 연출 모두
 * 창 안에 끝난다 — react-pageflip display:none 페이지에서 재생이 밀리는 문제도
 * justArrived 게이트가 이미 막는다(BookPages develop-in [B] 주석과 동일 논리).
 * 공전 위상은 스냅샷과 어긋날 수 있으나 같은 프레임에 로더가 내려가 눈에는 연속으로 읽힌다.
 */
export const PieceGatherOverlay = ({ pieces, theme }: PieceTheaterProps) => {
  const shown = pieces.slice(0, THEATER_MAX_PIECES);
  const slots = orbitSlots(shown.length);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden>
      {shown.map((piece, i) => (
        <span
          key={`${piece.id ?? "glyph"}-${i}`}
          className="absolute block animate-piece-gather"
          style={{ left: slots[i].left, top: slots[i].top, width: `${PIECE_W}%` }}
        >
          <TheaterMini piece={piece} theme={theme} />
        </span>
      ))}
      {/* 금빛 스윕 1회 — 결제 게이트 티저 공개와 같은 마무리 반짝 */}
      <span className="absolute -top-[20%] -bottom-[20%] w-[30%] -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-piece-finsweep" style={{ left: "-40%" }} />
    </div>
  );
};
