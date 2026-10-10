/**
 * [조각 극장 · 피치 마법진] 이미지 생성 대기 자리표시 (편집장 확정 2026-08-02 밤, 럭스 개편).
 *
 * 기준점 = 결제 게이트에서 무료 4장이 반짝이던 "고급감". 앱 디자인 시스템 색감(피치·라일락·
 * 크림) 위에서 — 빛 고리가 돌고, 가운데 심장이 두근거리고, 아이가 고른 조각(Q6~10 마지막
 * 5장)이 마법진을 따라 천천히 공전하며, 별가루가 깜빡인다. 삽화가 도착하면(justArrived)
 * 조각들이 가운데로 빨려 들어가고 금빛 스윕이 한 번 그림을 훑는다.
 *
 * [2026-08-05 연출 증강] "너무 심플하다"(편집장) — 무대에 사건이 없었다. 26초 등속 공전은
 * 아무 일도 일어나지 않는 화면이라 기다림이 그대로 기다림으로 읽힌다. 두 겹을 얹었다:
 *   ① 심장이 물결을 내보내고(piece-ripple), 그 물결이 고리에 닿는 순간 조각이 부푼다
 *      (piece-flare, 같은 2.6s 주기 — 신호와 반응이 한 식을 공유해야 인과로 읽힌다).
 *   ② 빛훑기(회전 쐐기)와 두 겹 고리·안개 오라로 무대가 계속 숨쉰다.
 *
 * ⚠️ **글자는 대기 문구 한 줄뿐이다** — 여기에 두 번째 텍스트를 넣지 말 것.
 *    한때 조각의 이름(`piece.label` = 아이가 챗에서 고른 카드 문구)을 심장 위에 띄웠다가
 *    편집장이 뺐다(2026-08-05). 문구 자체는 승인된 카피였지만 **작은 정사각 화면에 글이
 *    둘이면 4~8세의 시선이 갈린다** — 카드 문구는 "고르는 말"이지 "읽는 말"이 아니다.
 *    조각의 소유감은 글자가 아니라 **아이가 고른 그림 5장이 도는 것**으로 이미 전달된다.
 *    (그래서 `piece.label`은 다시 화면 소비처가 없다. 이건 방치가 아니라 결정이다.)
 *
 * - 대상: 표지~마지막 페이지 전부의 이미지 대기(무료 lazy + 결제 후 나머지) — BookPages의
 *   ImageGenLoader 자리 두 곳(데스크톱 ImagePage·모바일 SpreadPage)이 조각이 있을 때만 이걸 쓴다.
 *   조각 0장(DB 재열람·공유 뷰어 등 메시지 로그가 없는 경로)은 기존 ImageGenLoader 폴백 — 회귀 0.
 * - 카드 아트 = 로컬 /assets/choice-cards/{id}.webp 재사용 — 새 이미지 생성 0장, 추가 비용 0원.
 * - 로드 실패 재시도 규약 = ChoiceCards·ChatBubble과 동일(cardArtRetryWiring 계약):
 *   choiceCardArt + nextImgRetryDelayMs 점증 재시도, key={fails} 리마운트, 소진 후에만 글리프.
 * - 모션 감소: 순회·고리·훑기·오라·심장·물결·별 전부 정지(정적 마법진 + 문구), 물결과
 *   수렴 오버레이는 렌더 자체를 생략 — 도착 연출은 develop-in의 reduced 처리에 맡긴다.
 * - 색은 전부 디자인 토큰(hsl(var(--peach)) 등)과 tailwind 유틸 — 하드코딩 hex 없음(DESIGN.md).
 * - 성능: 이 화면은 **삽화 여러 장을 굽는 동안** 돈다. 실행 중인 애니메이션 42개 중 41개가
 *   transform/opacity(합성기 전담)이고, 예외는 대기 문구 한 줄을 훑는 background-position
 *   1개뿐이다 — 페인트는 하되 레이아웃은 건드리지 않는 작은 글자 영역이다(CDP 실측).
 *   filter·box-shadow 애니메이션은 쓰지 않는다(레이어 재래스터화 — tailwind piece-flare 주석).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chatShellCopy } from "@/lib/chatShellCopy";
import { cn } from "@/lib/utils";
import { choiceCardArt, nextImgRetryDelayMs } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import { THEATER_CAPTION, THEATER_MAX_PIECES, type TheaterPiece } from "@/lib/pieceTheater";
// 궤도 기하는 tailwind의 piece-tour 키프레임과 **같은 파일**에서 온다 — 반지름을 여기 다시 적지 않는다.
import { ORBIT, PIECE_W, TOUR_MS, PULSE_MS, orbitOffset, slotAngle } from "@/lib/pieceTheaterGeometry";

/**
 * n장의 궤도 정지 위치 — left/top은 조각의 좌상단이므로 반폭을 빼서 중심을 궤도 위에 둔다.
 * 순회 애니메이션은 이 좌표를 쓰지 않는다(중심 고정 + translate) — 도착 오버레이 전용.
 */
function orbitSlots(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const { x, y } = orbitOffset(slotAngle(i, count));
    return {
      left: `${ORBIT.cx + x - PIECE_W / 2}%`,
      top: `${ORBIT.cy + y - PIECE_W / 2}%`,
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
  const { x, y } = orbitOffset(slotAngle(i, count));
  return `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%)`;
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
  /** 주기도 나눠 준다 — 전부 같은 박자면 격자로 보인다 */
  dur: `${3.4 + (i % 4) * 0.6}s`,
}));

/** 심장이 내보내는 물결 3장 — 한 주기를 3등분해 겹치게 시차를 준다. */
const RIPPLES = [0, PULSE_MS / 3, (PULSE_MS * 2) / 3];

/**
 * 조각 한 세트의 **동시 공개** 게이트 (편집장 판정 2026-08-05).
 *
 * 종전엔 카드마다 자기 `imgLoaded`로 페이드했다 — 5장의 webp가 각자 도착하는 순서대로
 * **하나씩 열려** 무대가 "차오르는" 화면이 됐다. 조각은 아이가 고른 것들이 **한 벌**이므로
 * 세트가 다 준비된 뒤 한꺼번에 열린다.
 *
 * `settle`은 성공(onLoad)·최종 실패(글리프 확정) 둘 다에서 온다 — 한 장이 끝내 안 와도
 * 세트가 열려야 하기 때문. 그마저 늦으면 상한 타이머가 연다(느린 한 장이 나머지를 인질로
 * 잡지 않는다). 실패 카드는 글리프를 보이므로 빈칸이 남지 않는다.
 */
const REVEAL_MAX_WAIT_MS = 1500;

function useSetReveal(count: number) {
  const [settled, setSettled] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  /**
   * 🔴 카운트가 바뀌면 **렌더 중 동기 리셋** (React "props 변화에 따른 state 보정" 패턴).
   * effect로 리셋하면 순서가 자식 커밋(ref) → 자식 effect → 부모 effect라, 캐시 이미지의
   * 즉시 정착(TheaterMini imgRef — 캐시면 onLoad가 안 온다)이 리셋에 지워져 세트가
   * 매번 1.5s 상한 타이머까지 비가시로 남는다(CDP 시계열 실측 2026-08-06).
   */
  const [prevCount, setPrevCount] = useState(count);
  if (prevCount !== count) {
    setPrevCount(count);
    setSettled(0);
    setTimedOut(false);
  }
  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), REVEAL_MAX_WAIT_MS);
    return () => clearTimeout(id);
  }, [count]);
  const onSettled = useCallback(() => setSettled((n) => n + 1), []);
  return { revealed: timedOut || settled >= count, onSettled };
}

/** 미니 카드 한 장 — 재시도·글리프 폴백은 ChatBubble HintCardBody와 동일 규약.
 *  `veil` = 빛 장막의 animation-delay(대기 무대에서만 넘어온다. 도착 수렴엔 없다).
 *  `revealed`/`onSettled` = 세트 동시 공개 계약(위 useSetReveal 주석). */
const TheaterMini = ({
  piece,
  theme,
  veil,
  revealed,
  onSettled,
}: {
  piece: TheaterPiece;
  theme?: string;
  veil?: string;
  revealed: boolean;
  onSettled: () => void;
}) => {
  const [imgFails, setImgFails] = useState(0);
  const [imgFailed, setImgFailed] = useState(false); // 재시도 소진 → 글리프 확정
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settledRef = useRef(false); // 세트 카운트는 카드당 정확히 1회 (재시도·중복 onLoad 방어)
  const settle = useCallback(() => {
    if (settledRef.current) return;
    settledRef.current = true;
    onSettled();
  }, [onSettled]);
  useEffect(() => {
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);
  const tone = cardTone(theme);
  const art = choiceCardArt({ id: piece.id });
  const showImage = art.kind === "image" && !imgFailed;
  // 아트 키가 없어 처음부터 글리프인 카드는 기다릴 <img>가 없다 — 즉시 정착시켜야
  // 나머지 카드가 이 카드 때문에 상한 타이머까지 묶이지 않는다.
  useEffect(() => {
    if (!showImage) settle();
  }, [showImage, settle]);
  /**
   * 🔴 캐시된 이미지는 onLoad가 **오지 않을 수 있다** (CDP 실측 2026-08-06: 리마운트 시
   * 5장 전부 `complete=true`인데 load 핸들러 미발화 → 세트가 1.5s 상한 타이머까지 전원
   * 비가시). 사전 디코드(PreviewStory)로 캐시를 데워도 이게 남으면 매 마운트 1.5s 지연이
   * 그대로고, 도착 수렴(PieceGatherOverlay, 700ms 창)은 카드가 통째로 안 보인다.
   * 마운트 시점에 이미 디코드돼 있으면 ref에서 바로 정착시킨다(중복은 settledRef가 막는다).
   */
  const imgRef = useCallback(
    (el: HTMLImageElement | null) => {
      if (el && el.complete && el.naturalWidth > 0) settle();
    },
    [settle],
  );

  return (
    <span
      className={cn(
        "relative grid aspect-square w-full place-items-center overflow-hidden rounded-xl border-2 bg-card p-1 shadow-lg",
        tone.border,
      )}
    >
      {/* 빛 장막 — 물결이 닿는 순간 조각이 밝아진 것처럼 보이게 한다(opacity만, filter 금지 주석 참조).
          veil은 순회 상자가 아니라 카드 자체에 얹혀야 카드 모서리를 따라 잘린다.
          🔴 fill-mode backwards 필수 — 없으면 양수 delay 동안 키프레임이 아직 안 붙어 **기본
          스타일(불투명 bg-paper)이 카드를 통째로 덮는다**. 카드별 delay가 0~2.1s로 퍼져 있어
          마운트 첫 2초간 뒤쪽 조각들이 "흰 빈 칸"으로 보였다(CDP 픽셀 실측 2026-08-06 —
          DOM은 5장 전부 opacity 1인데 화면엔 흰 칸, 편집장 스크린샷과 동일 패턴). */}
      {veil ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-paper animate-piece-flare-veil motion-reduce:hidden"
          style={{ animationDelay: veil, animationFillMode: "backwards" }}
        />
      ) : null}
      {showImage ? (
        <img
          key={imgFails} // 실패마다 리마운트 → 브라우저가 재요청한다
          ref={imgRef}
          src={art.src}
          alt=""
          className={cn(
            // 투명도는 **세트**가 정한다 — 카드별로 열면 5장이 순차 노출된다(useSetReveal 주석)
            "h-full w-full rounded-lg object-cover transition-opacity duration-200",
            revealed ? "opacity-100" : "opacity-0",
          )}
          onLoad={settle}
          onError={() => {
            const delay = nextImgRetryDelayMs(imgFails);
            if (delay === null) {
              setImgFailed(true); // 소진 — 글리프 확정
              settle(); // 이 카드는 더 기다릴 게 없다 — 세트를 붙잡지 않는다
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

/** 마법 무대(조각 0장)의 궤도 별 — 조각 자리를 대신한다. */
const ORBIT_STARS = [0, 1, 2, 3, 4, 5];

/** 무대 바탕 색면 — 조각 극장과 마법 무대(조각 0장)가 같은 빛을 쓴다. */
const STAGE_BG =
  "radial-gradient(circle at 50% 45%, hsl(var(--peach) / 0.55), transparent 58%)," +
  "radial-gradient(circle at 18% 88%, hsl(var(--lilac) / 0.4), transparent 45%)," +
  "radial-gradient(circle at 84% 14%, hsl(var(--sky) / 0.3), transparent 42%)," +
  "linear-gradient(160deg, hsl(var(--paper)), hsl(var(--background)))";

/** 무대 연출(오라·빛훑기·별가루·물결·빛 고리·심장) — 조각을 뺀 나머지 전부. */
function StageBackdrop() {
  return (
    <>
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
      {/* 별가루 — 부유와 반짝임을 한 애니메이션(piece-mote)에 담는다. 별 하나 = 노드 1개 */}
      {SPARKS.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "absolute block animate-piece-mote motion-reduce:animate-none",
            s.star ? "" : "rounded-full",
            s.tone === 0 ? "bg-gold" : s.tone === 1 ? "bg-primary/75" : "bg-lilac",
          )}
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            animationDuration: s.dur,
            animationDelay: s.delay,
            clipPath: s.star ? SPARKLE_CLIP : undefined,
            // 별빛은 clip-path가 그림자를 잘라먹으므로 발광은 둥근 알갱이에만 건다
            boxShadow: s.star ? undefined : "0 0 9px 3px hsl(var(--peach) / 0.6)",
          }}
        />
      ))}
      {/* 심장이 내보내는 물결 3장 — 마법진을 훑고 사라진다. 조각의 반짝임과 같은 주기(PULSE_MS)
          fill-mode backwards — veil과 같은 이유(위 주석): delay 전 기본 스타일(정지 링)이 그대로 보인다. */}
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
            animationFillMode: "backwards",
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
    </>
  );
}

/** 대기 문구 자리 — 빛 받침 + 왼→오 빛훑기 글자. 조각 극장·마법 무대 공용. */
function StageCaption({ text }: { text: string }) {
  return (
    <>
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
          {text}
        </span>
      </p>
    </>
  );
}

/**
 * [2026-10-11 편집장 «사진 책은 조각 방식이 아닌데 — 그렇다면 좀 더 화려하게»] 조각 0장(사진으로 만든 책·DB 재열람·공유 뷰어)의
 * 그림 대기 — 종전 하프톤 점(ImageGenLoader)이 너무 수수했다. 조각 극장과 **같은 마법 무대**에서 조각만 빼고,
 * 글자는 기존 로더의 단계 문구(스케치·색칠·마무리)를 돌린다(조각 극장 문구 «조각들이…»는 조각이 없으니 거짓).
 */
export const MagicStageLoader = ({ language }: { language?: string }) => {
  const stages = useMemo(() => {
    const c = chatShellCopy(language);
    return [c.sketching, c.coloring, c.finishing];
  }, [language]);
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setStage((s) => (s + 1) % stages.length), 1800);
    return () => window.clearInterval(id);
  }, [stages.length]);
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: STAGE_BG }} aria-live="polite" role="status">
      <StageBackdrop />
      {/* 조각 자리에 금빛 별 6개가 같은 궤도를 돈다 — 가운데 심장만 두면 무대가 비어 «기다림»으로 읽힌다. */}
      {ORBIT_STARS.map((k) => (
        <span
          key={k}
          aria-hidden
          className="absolute inset-0 animate-piece-tour motion-reduce:hidden"
          style={{ animationDelay: `${-(TOUR_MS / ORBIT_STARS.length) * k}ms` }}
        >
          <span
            className="absolute block animate-piece-flare"
            style={{
              left: `${ORBIT.cx - 4.5}%`,
              top: `${ORBIT.cy - 4.5}%`,
              width: "9%",
              height: "9%",
              animationDelay: `${(PULSE_MS / ORBIT_STARS.length) * k}ms`,
            }}
          >
            <span
              className="block h-full w-full"
              style={{
                clipPath: SPARKLE_CLIP,
                background: "radial-gradient(circle, hsl(var(--paper)), hsl(var(--gold)) 45%, hsl(var(--peach)) 80%)",
              }}
            />
          </span>
        </span>
      ))}
      <StageCaption text={stages[stage]} />
    </div>
  );
};

/** 대기 상태 — 피치 마법진 위를 조각들이 공전한다. 부모 컨테이너는 relative (absolute inset-0). */
export const PieceTheaterLoader = ({ pieces, theme }: PieceTheaterProps) => {
  const shown = pieces.slice(0, THEATER_MAX_PIECES);
  const { revealed, onSettled } = useSetReveal(shown.length);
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
      <StageBackdrop />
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
            <TheaterMini
              piece={piece}
              theme={theme}
              veil={`${(PULSE_MS / shown.length) * i}ms`}
              revealed={revealed}
              onSettled={onSettled}
            />
          </span>
        </span>
      ))}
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
  // 대기 무대와 **같은 동시 공개 계약**. 여기 오는 시점엔 카드가 이미 캐시돼 있어 한 프레임에
  // 다 정착한다 — 그래도 계약을 갈라 놓지 않는다(한쪽만 고치면 조용히 어긋난다).
  const { revealed, onSettled } = useSetReveal(shown.length);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden>
      {shown.map((piece, i) => (
        <span
          key={`${piece.id ?? "glyph"}-${i}`}
          className="absolute block animate-piece-gather"
          style={{ left: slots[i].left, top: slots[i].top, width: `${PIECE_W}%` }}
        >
          <TheaterMini piece={piece} theme={theme} revealed={revealed} onSettled={onSettled} />
        </span>
      ))}
      {/* 금빛 스윕 1회 — 결제 게이트 티저 공개와 같은 마무리 반짝 */}
      <span className="absolute -top-[20%] -bottom-[20%] w-[30%] -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-piece-finsweep" style={{ left: "-40%" }} />
    </div>
  );
};
