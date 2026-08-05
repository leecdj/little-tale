/**
 * [조각 극장 · 피치 마법진] 이미지 생성 대기 자리표시 (편집장 확정 2026-08-02 밤, 럭스 개편).
 *
 * 기준점 = 결제 게이트에서 무료 4장이 반짝이던 "고급감". 앱 디자인 시스템 색감(피치·라일락·
 * 크림) 위에서 — 빛 고리가 돌고, 가운데 심장이 두근거리고, 아이가 고른 조각(Q6~10 마지막
 * 5장)이 마법진을 따라 천천히 공전하며, 별가루가 깜빡인다. 삽화가 도착하면(justArrived)
 * 조각들이 가운데로 빨려 들어가고 금빛 스윕이 한 번 그림을 훑는다.
 *
 * [2026-08-05 연출 증강] "너무 심플하다"(편집장) — 무대에 사건이 없었다. 26초 등속 공전은
 * 아무 일도 일어나지 않는 화면이라 기다림이 그대로 기다림으로 읽힌다. 세 겹을 얹었다:
 *   ① 심장이 물결을 내보내고(piece-ripple), 그 물결이 고리에 닿는 순간 조각이 부푼다
 *      (piece-flare, 같은 2.6s 주기 — 신호와 반응이 한 식을 공유해야 인과로 읽힌다).
 *   ② 빛훑기(회전 쐐기)와 두 겹 고리·안개 오라로 무대가 계속 숨쉰다.
 *   ③ **조각의 말이 심장 위로 떠오른다** — `piece.label`은 지금까지 만들어만 지고 화면에
 *      한 번도 안 쓰였다(orphan). 아이가 챗에서 고른 그 문장이 그림이 되는 동안 하나씩
 *      불린다. 새로 쓴 카피 0 — 전부 팔레트가 이미 승인한 카드 문구다.
 *
 * - 대상: 표지~마지막 페이지 전부의 이미지 대기(무료 lazy + 결제 후 나머지) — BookPages의
 *   ImageGenLoader 자리 두 곳(데스크톱 ImagePage·모바일 SpreadPage)이 조각이 있을 때만 이걸 쓴다.
 *   조각 0장(DB 재열람·공유 뷰어 등 메시지 로그가 없는 경로)은 기존 ImageGenLoader 폴백 — 회귀 0.
 * - 카드 아트 = 로컬 /assets/choice-cards/{id}.webp 재사용 — 새 이미지 생성 0장, 추가 비용 0원.
 * - 로드 실패 재시도 규약 = ChoiceCards·ChatBubble과 동일(cardArtRetryWiring 계약):
 *   choiceCardArt + nextImgRetryDelayMs 점증 재시도, key={fails} 리마운트, 소진 후에만 글리프.
 * - 모션 감소: 순회·고리·훑기·오라·심장·물결·별 전부 정지(정적 마법진 + 문구), 떠오르는 말과
 *   수렴 오버레이는 렌더 자체를 생략 — 도착 연출은 develop-in의 reduced 처리에 맡긴다.
 * - 색은 전부 디자인 토큰(hsl(var(--peach)) 등)과 tailwind 유틸 — 하드코딩 hex 없음(DESIGN.md).
 * - 애니메이션은 전부 transform/opacity(합성기) — 이 화면은 삽화 여러 장을 굽는 동안 돈다.
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { choiceCardArt, nextImgRetryDelayMs } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import { THEATER_CAPTION, THEATER_MAX_PIECES, type TheaterPiece } from "@/lib/pieceTheater";

/** 마법진 궤도 기하(무대 대비 %) — 심장·고리·조각이 같은 중심을 공유해야 원이 맞는다.
 *  r/ry는 tailwind.config.ts의 pieceTourFrames(R_X·R_Y)와 **같은 값이어야** 한다 —
 *  순회는 keyframe이, 도착 수렴(PieceGatherOverlay)은 여기 slots가 그린다. */
const ORBIT = { cx: 50, cy: 45, r: 34, ry: 31 } as const;
/** 조각 폭(무대 대비 %) — 5장이 궤도에서 서로 겹치지 않는 최대치. */
const PIECE_W = 20;
/** 한 바퀴 도는 시간(ms) — tailwind `piece-tour` 주기와 짝. 카드별 음수 delay를 여기서 나눈다. */
const TOUR_MS = 26000;
/** 심장 박동 = 물결 = 조각 반짝임의 공통 주기(ms) — tailwind piece-core/ripple/flare와 짝. */
const PULSE_MS = 2600;
/** 조각의 말 한 줄이 떠 있는 시간(ms) — tailwind `piece-word` 길이와 같아야 끊김이 없다. */
const PIECE_WORD_MS = 3400;

/** i번째 조각의 출발 각도(도) — 균등 분산(-90°부터 시계방향). 5장 미만이어도 원이 균형 잡힌다. */
const slotAngle = (i: number, count: number) => -90 + (360 / count) * i;

/**
 * n장의 궤도 정지 위치 — left/top은 조각의 좌상단이므로 반폭을 빼서 중심을 궤도 위에 둔다.
 * 순회 애니메이션은 이 좌표를 쓰지 않는다(중심 고정 + translate) — 도착 오버레이 전용.
 */
function orbitSlots(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const rad = (slotAngle(i, count) * Math.PI) / 180;
    return {
      left: `${ORBIT.cx + ORBIT.r * Math.cos(rad) - PIECE_W / 2}%`,
      top: `${ORBIT.cy + ORBIT.ry * Math.sin(rad) - PIECE_W / 2}%`,
    };
  });
}

/**
 * 순회가 **멈췄을 때** 조각이 서 있을 자리(정지 프레임).
 *
 * 카드는 궤도 중심에 놓이고 위치를 전부 애니메이션 transform이 만든다 — 그래서
 * `motion-reduce`로 animation이 꺼지면 5장이 한가운데 겹쳐 쌓인다. 인라인 transform으로
 * 같은 각도의 정지 좌표를 깔아 둔다. 재생 중에는 애니메이션 선언이 인라인 선언을 이기므로
 * (CSS 캐스케이드: animation > 일반 author 선언) 순회에 영향이 없다.
 */
const restingTransform = (i: number, count: number) => {
  const rad = (slotAngle(i, count) * Math.PI) / 180;
  return `translate(${(ORBIT.r * Math.cos(rad)).toFixed(2)}%, ${(ORBIT.ry * Math.sin(rad)).toFixed(2)}%)`;
};

/**
 * 4각 반짝임 형태 — 이모지(✨) 금지(DESIGN.md)라 도형으로 만든다.
 * 안쪽 꼭짓점을 39%로 당겨 뾰족한 별빛이 된다. 원형 점보다 "마법"으로 읽히는 유일한 차이.
 */
const SPARKLE_CLIP = "polygon(50% 0%, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0% 50%, 39% 39%)";

/** 별가루 배치 — 결정론(인덱스 해시)이라 리렌더에도 별이 자리를 지킨다. */
const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  left: `${5 + ((i * 37) % 90)}%`,
  top: `${4 + ((i * 53) % 84)}%`,
  /** 별빛은 점보다 커야 형태가 읽힌다 — 점(4~6px)과 섞어 크기 층을 만든다 */
  size: (i % 3 === 0 ? 9 : 4) + (i % 4),
  delay: `${(i * 0.37) % 2.2}s`,
  /** 3색 순환 — 한 색이면 "먼지", 세 색이면 "마법 가루"로 읽힌다 */
  tone: i % 3,
  /** 1/3은 뾰족한 별빛, 나머지는 둥근 알갱이 */
  star: i % 3 === 0,
  /** 떠다니는 폭도 나눠 준다 — 전부 같은 진폭이면 격자로 보인다 */
  float: 2.6 + (i % 3) * 0.9,
}));

/** 심장이 내보내는 물결 3장 — 한 주기를 3등분해 겹치게 시차를 준다. */
const RIPPLES = [0, PULSE_MS / 3, (PULSE_MS * 2) / 3];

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

/**
 * 조각의 말 — 한 문장씩 심장 위로 떠올랐다 스민다.
 *
 * 라벨은 팔레트가 승인한 카드 문구 그대로(선두 이모지는 pieceTheater에서 이미 strip).
 * 아이가 타이핑한 답변은 조각이 아니므로 여기에 올 수 없다 — theaterPiecesFromMessages가
 * `hintCard`가 붙은 턴만 담는다. 즉 이 자리에 임의 입력이 새어 나올 경로가 없다.
 */
const PieceWords = ({ pieces }: { pieces: readonly TheaterPiece[] }) => {
  /** 조각 인덱스가 아니라 **누적 틱**을 센다 — 조각이 1장이어도 tick은 계속 올라가
   *  key가 바뀌고, 말이 한 번 뜨고 영영 사라지는 대신 계속 다시 떠오른다. */
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), PIECE_WORD_MS);
    return () => clearInterval(id);
  }, []);
  const label = pieces.length ? pieces[tick % pieces.length]?.label : undefined;
  if (!label) return null;
  return (
    <span
      key={tick} // 리마운트 = piece-word 1회 재생. 다음 조각으로 넘어가는 신호가 된다.
      aria-hidden
      className="pointer-events-none absolute z-10 block max-w-[74%] -translate-x-1/2 animate-piece-word text-balance text-center text-[0.8rem] font-bold leading-tight text-foreground/90 break-keep motion-reduce:hidden"
      style={{
        left: `${ORBIT.cx}%`,
        top: `${ORBIT.cy - 13}%`,
        textShadow: "0 1px 10px hsl(var(--paper)), 0 0 18px hsl(var(--paper))",
      }}
    >
      {label}
    </span>
  );
};

/** 대기 상태 — 피치 마법진 위를 조각들이 공전한다. 부모 컨테이너는 relative (absolute inset-0). */
export const PieceTheaterLoader = ({ pieces, theme }: PieceTheaterProps) => {
  const shown = pieces.slice(0, THEATER_MAX_PIECES);
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 50% 45%, hsl(var(--peach) / 0.55), transparent 58%)," +
          "radial-gradient(circle at 18% 88%, hsl(var(--lilac) / 0.4), transparent 45%)," +
          "radial-gradient(circle at 84% 14%, hsl(var(--sky) / 0.3), transparent 42%)," +
          "linear-gradient(160deg, hsl(var(--paper)), hsl(var(--background)))",
      }}
      aria-live="polite"
      role="status"
    >
      {/* 안개 오라 — 무대보다 큰 색면이 천천히 돌며 숨쉰다. blur 필터 대신 부드러운 gradient stop */}
      <span
        aria-hidden
        className="absolute -inset-1/4 animate-piece-aura motion-reduce:animate-none"
        style={{
          background:
            "radial-gradient(circle at 32% 34%, hsl(var(--peach) / 0.34), transparent 46%)," +
            "radial-gradient(circle at 70% 66%, hsl(var(--lilac) / 0.3), transparent 48%)",
        }}
      />
      {/* 빛훑기 — 넓은 쐐기가 무대를 돌며 조각들을 차례로 지나간다 */}
      <span
        aria-hidden
        className="absolute -inset-1/4 animate-piece-sweep motion-reduce:animate-none"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0 58%, hsl(var(--paper) / 0.5) 74%, hsl(var(--peach) / 0.28) 82%, transparent 92%)",
        }}
      />
      {/* 별가루 — 결제 게이트 반짝임과 같은 twinkle 문법 위에 느린 부유를 얹는다 */}
      {SPARKS.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute block animate-float motion-reduce:animate-none"
          style={{ left: s.left, top: s.top, animationDuration: `${s.float}s`, animationDelay: s.delay }}
        >
          <span
            className={cn(
              "block animate-twinkle motion-reduce:animate-none",
              s.star ? "" : "rounded-full",
              s.tone === 0 ? "bg-gold" : s.tone === 1 ? "bg-primary/75" : "bg-lilac",
            )}
            style={{
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
              clipPath: s.star ? SPARKLE_CLIP : undefined,
              // 별빛은 clip-path가 그림자를 잘라먹으므로 발광은 둥근 알갱이에만 건다
              boxShadow: s.star ? undefined : "0 0 9px 3px hsl(var(--peach) / 0.6)",
            }}
          />
        </span>
      ))}
      {/* 심장이 내보내는 물결 3장 — 마법진을 훑고 사라진다. 조각의 반짝임과 같은 주기(PULSE_MS) */}
      {RIPPLES.map((delay) => (
        <span
          key={delay}
          aria-hidden
          className="absolute rounded-full border-2 border-peach/60 animate-piece-ripple motion-reduce:hidden"
          style={{
            left: `${ORBIT.cx}%`,
            top: `${ORBIT.cy}%`,
            width: `${ORBIT.r * 2}%`,
            height: `${ORBIT.ry * 2}%`,
            animationDelay: `${delay}ms`,
          }}
        />
      ))}
      {/* 빛 고리 두 겹 — 빠른 하이라이트(시계)와 느린 되돌이(반시계)가 엇갈린다 */}
      <span
        aria-hidden
        className="absolute rounded-full animate-piece-ring motion-reduce:animate-none"
        style={{
          left: `${ORBIT.cx - ORBIT.r}%`,
          top: `${ORBIT.cy - ORBIT.ry}%`,
          width: `${ORBIT.r * 2}%`,
          height: `${ORBIT.ry * 2}%`,
          background:
            "conic-gradient(from 0deg, transparent 0 72%, hsl(var(--primary) / 0.55) 86%, transparent 100%)",
          WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
          mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
        }}
      />
      <span
        aria-hidden
        className="absolute rounded-full animate-piece-ring-slow motion-reduce:animate-none"
        style={{
          left: `${ORBIT.cx - ORBIT.r - 5}%`,
          top: `${ORBIT.cy - ORBIT.ry - 5}%`,
          width: `${(ORBIT.r + 5) * 2}%`,
          height: `${(ORBIT.ry + 5) * 2}%`,
          background:
            "conic-gradient(from 0deg, transparent 0 60%, hsl(var(--lilac) / 0.6) 80%, transparent 96%)",
          WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))",
          mask: "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))",
        }}
      />
      {/* 심장 — 그림이 태어날 자리. 별빛 광채(느린 회전) → 후광(박동) → 심지(고정) 세 겹.
          한 겹짜리 점이면 "로딩 인디케이터"로 읽힌다. 광채가 있어야 광원이 된다. */}
      <span
        aria-hidden
        className="absolute animate-piece-glint motion-reduce:animate-none"
        style={{
          left: `${ORBIT.cx}%`,
          top: `${ORBIT.cy}%`,
          width: "34%",
          height: "34%",
          marginLeft: "-17%",
          marginTop: "-17%",
          clipPath: SPARKLE_CLIP,
          // 62%에서 완전히 투명해져야 별 끝이 배경에 녹는다 — 불투명하면 "별 스티커"로 읽힌다
          // (조각 1장일 때 무대를 혼자 차지해 실측으로 드러났다).
          background: "radial-gradient(circle, hsl(var(--gold) / 0.7), hsl(var(--peach) / 0.22) 42%, transparent 62%)",
        }}
      />
      <span
        aria-hidden
        className="absolute h-16 w-16 rounded-full bg-peach/60 animate-piece-core motion-reduce:animate-none"
        style={{ left: `${ORBIT.cx}%`, top: `${ORBIT.cy}%`, transform: "translate(-50%, -50%)" }}
      />
      <span
        aria-hidden
        className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold"
        style={{
          left: `${ORBIT.cx}%`,
          top: `${ORBIT.cy}%`,
          boxShadow: "0 0 14px 5px hsl(var(--gold) / 0.75), 0 0 34px 14px hsl(var(--peach) / 0.5)",
        }}
      />
      {/* 조각 순회 — 카드마다 무대 크기 상자 하나. 회전이 없어 카드는 항상 수평이다(모듈 주석) */}
      {shown.map((piece, i) => (
        <span
          key={`${piece.id ?? "glyph"}-${i}`}
          aria-hidden
          className="absolute inset-0 animate-piece-tour motion-reduce:animate-none"
          style={{
            animationDelay: `${-(TOUR_MS / shown.length) * i}ms`,
            transform: restingTransform(i, shown.length), // 모션 감소 시의 정지 좌표(restingTransform 주석)
          }}
        >
          <span
            className="absolute block animate-piece-flare motion-reduce:animate-none"
            style={{
              left: `${ORBIT.cx - PIECE_W / 2}%`,
              top: `${ORBIT.cy - PIECE_W / 2}%`,
              width: `${PIECE_W}%`,
              // 물결이 이 조각에 닿는 시점에 맞춰 반짝인다 — 신호(물결)와 반응(부풂)이 한 주기
              animationDelay: `${(PULSE_MS / shown.length) * i}ms`,
            }}
          >
            <TheaterMini piece={piece} theme={theme} />
          </span>
        </span>
      ))}
      {/* 조각의 말 — 아이가 고른 문장이 하나씩 떠오른다 */}
      <PieceWords pieces={shown} />
      {/* 대기 문구 — 편집장 확정 원문은 그대로 두고 **자리만** 무대에 얹는다.
          바닥에 깔린 빛 받침이 없으면 글자가 배경 위에 얹힌 자막처럼 떠 보인다.
          글자 자체는 빛이 왼→오로 한 번씩 훑고 지나가며(shim) 살아 있음을 보인다. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
        style={{ background: "radial-gradient(70% 100% at 50% 100%, hsl(var(--paper) / 0.92), transparent 72%)" }}
      />
      <p className="absolute inset-x-2 bottom-3 z-10 text-center text-sm font-extrabold tracking-tight break-keep">
        <span
          className="animate-piece-caption bg-clip-text text-transparent motion-reduce:animate-none"
          style={{
            backgroundImage:
              "linear-gradient(100deg, hsl(var(--foreground) / 0.9) 0 38%, hsl(var(--primary)) 48%, hsl(var(--gold)) 54%, hsl(var(--foreground) / 0.9) 64% 100%)",
            backgroundSize: "260% 100%",
          }}
        >
          {THEATER_CAPTION}
        </span>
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
 * 순회 위상은 스냅샷과 어긋날 수 있으나 같은 프레임에 로더가 내려가 눈에는 연속으로 읽힌다.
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
