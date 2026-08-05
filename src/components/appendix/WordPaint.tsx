import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { confettiColors } from "@/lib/confettiColors";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { CollectedWords } from "./CollectedWords";
import { pieceColor } from "@/lib/rewardPieces";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { markSlotSolved, markWordSolved, setActiveWord } from "@/lib/appendix/appendixBus";
import {
  PAINT_CELL_PX, createPaintGrid, stampStroke, isAwake, type PaintGrid,
} from "@/lib/appendix/wordPaint";

export interface WordPaintProps {
  /** 이 책의 낱말 다섯 — 한 낱말씩 칠해서 깨운다. */
  words: readonly WordEntry[];
  slotIndex?: number;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 형제 슬롯과 같은 축. */
  roomy?: boolean;
  /** 지금 펼쳐져 있는 장인가 — 자동재생의 유일한 허가(`ListenAndFind`의 `active` 주석과 동일). */
  active?: boolean;
}

/** 붓 반지름(CSS px) — 지름 44px. 굵어야 4세도 몇 번의 획으로 문턱(65%)을 넘는다. */
const BRUSH_CSS_PX = 22;

/**
 * 슬롯 4 — **낱말 쓰기**(칠해서 깨우기). 편집장 결정 1-D(2026-08-06 · 결정 브리프).
 *
 * 감정 5줄(`game-design` 스킬 게이트 1):
 *  ① 뿌듯함 — "이 글자, 내가 깨웠어"
 *  ② 문지르기/끌기 하나 — Pointer Events라 폰(터치)·컴퓨터(마우스)가 같은 길이다.
 *     ⚠️ 카피에 "손가락"을 쓰지 않는다(편집장 2026-08-06 — 컴퓨터에선 손가락이 아니다).
 *  ③ 칠한 자리마다 **즉시** 색이 차오른다(0.1초 피드백 — 획이 곧 물감이다)
 *  ④ 문턱을 넘으면 글자가 가득 차며 통 튀고 뜻이 울린다 + 반짝이
 *  ⑤ 회색 유령 글자 → 조각 색으로 살아난 낱말 다섯
 *
 * 이전 장과 무엇이 다른가: 1·2는 고르기, 3은 쌓기(탭), 5는 대화 — 여기만 **끌어서 칠한다**.
 * 화면도 카드 격자가 아니라 큰 글자 한 판이다. 획순·정확도 판정은 없다(무벌·부분완료 —
 * 판정층 `wordPaint.ts` 주석). 핑크퐁 공식의 "쓰기" 단계가 이 자리를 채운다.
 */
export function WordPaint({ words, slotIndex = 4, roomy = true, active = false }: WordPaintProps) {
  const five = words.slice(0, 5);
  const [wi, setWi] = useState(0);
  const [awake, setAwake] = useState(false);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  /** 한 번이라도 칠했나 — 유령 글자의 맥동을 멈추는 신호(무언 어포던스 최대치). */
  const [touched, setTouched] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const visRef = useRef<HTMLCanvasElement>(null);
  /** 붓 자국 누적층(오프스크린) — 시각용. 판정은 격자(`gridRef`)가 따로 진다. */
  const paintLayerRef = useRef<HTMLCanvasElement | null>(null);
  const tmpRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<PaintGrid | null>(null);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  /** 캔버스에 새길 때 쓰는 해상 정보 — 마스크·유령·채움이 같은 값을 봐야 어긋나지 않는다. */
  const drawInfoRef = useRef<{ dpr: number; w: number; h: number; font: string; color: string; ghost: string } | null>(null);

  const { play } = useAppendixAudio();
  const word = five[wi];
  const color = pieceColor(wi);

  /** CSS 변수 색을 캔버스가 먹을 수 있는 실제 색으로 — 토큰만 쓴다(새 hex 0 · DESIGN §0-1). */
  const resolveColor = useCallback((css: string): string => {
    const el = wrapRef.current;
    if (!el) return "#888";
    const probe = document.createElement("span");
    probe.style.color = css;
    el.appendChild(probe);
    const out = getComputedStyle(probe).color;
    el.removeChild(probe);
    return out;
  }, []);

  /** 유령(윤곽) 상태를 그린다 — 준비·재시작이 같은 그림에서 출발하게 한 곳에 둔다. */
  const drawGhost = useCallback(() => {
    const vis = visRef.current, info = drawInfoRef.current;
    const ctx = vis?.getContext?.("2d");
    if (!vis || !ctx || !info || !word) return;
    ctx.setTransform(info.dpr, 0, 0, info.dpr, 0, 0);
    ctx.clearRect(0, 0, info.w, info.h);
    ctx.font = info.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 2;
    ctx.strokeStyle = info.ghost;
    ctx.globalAlpha = 0.9;
    ctx.strokeText(word.word, info.w / 2, info.h / 2);
    ctx.globalAlpha = 1;
  }, [word]);

  /**
   * 판 준비 — 낱말이 바뀔 때마다. ⚠️ jsdom엔 캔버스 2D가 없다 — 그때는 조용히 유령만 없는
   * 정적 화면이 된다(테스트는 로직층 `wordPaint.test.ts`와 브라우저 실측이 진다).
   */
  useEffect(() => {
    setAwake(false);
    setTouched(false);
    lastPtRef.current = null;
    gridRef.current = null;
    const wrap = wrapRef.current, vis = visRef.current;
    if (!wrap || !vis || !word) return;
    const ctx = vis.getContext?.("2d");
    if (!ctx) return;

    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (w < 40 || h < 40) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    vis.width = Math.round(w * dpr);
    vis.height = Math.round(h * dpr);

    // 글자 크기 — 가로 92%·세로 72% 안에 들어올 때까지 줄인다("바스락바스락" 6음절 대비).
    const family = getComputedStyle(vis).fontFamily || "sans-serif";
    let px = Math.floor(h * 0.72);
    ctx.font = `800 ${px}px ${family}`;
    while (px > 12 && ctx.measureText(word.word).width > w * 0.92) {
      px -= 2;
      ctx.font = `800 ${px}px ${family}`;
    }
    const font = `800 ${px}px ${family}`;
    drawInfoRef.current = { dpr, w, h, font, color: resolveColor(color), ghost: resolveColor("hsl(var(--muted-foreground))") };

    // 판정 마스크 — 격자 해상도로 글자를 한 번 그려 알파를 내린다.
    const cols = Math.max(1, Math.floor(w / PAINT_CELL_PX));
    const rows = Math.max(1, Math.floor(h / PAINT_CELL_PX));
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = cols; maskCanvas.height = rows;
    const mctx = maskCanvas.getContext("2d");
    if (!mctx) return;
    mctx.font = `800 ${px / PAINT_CELL_PX}px ${family}`;
    mctx.textAlign = "center";
    mctx.textBaseline = "middle";
    mctx.fillText(word.word, cols / 2, rows / 2);
    const alpha = mctx.getImageData(0, 0, cols, rows).data;
    const mask = new Uint8Array(cols * rows);
    for (let i = 0; i < mask.length; i++) mask[i] = alpha[i * 4 + 3] > 96 ? 1 : 0;
    gridRef.current = createPaintGrid(cols, rows, mask);

    // 붓 누적층·합성층
    const mk = () => { const c = document.createElement("canvas"); c.width = vis.width; c.height = vis.height; return c; };
    paintLayerRef.current = mk();
    tmpRef.current = mk();
    drawGhost();
  }, [word, roomy, color, resolveColor, drawGhost]);

  /** 낱말이 바뀌면 그 낱말을 들려준다 — 무엇을 쓰는지 귀가 먼저 안다(씨딩 클립 · 실비 0). */
  useEffect(() => {
    if (!word || !active) return;
    void play(word.word, { auto: true });
    setActiveWord(word.id);
  }, [word, active, play]);

  /** 획 하나를 시각·판정 양쪽에 새긴다. 문턱을 넘으면 깨어난다. */
  const paintTo = useCallback((cx: number, cy: number) => {
    const grid = gridRef.current, info = drawInfoRef.current;
    const vis = visRef.current, layer = paintLayerRef.current, tmp = tmpRef.current;
    if (!grid || !info || !vis || !layer || !tmp || awake) return;
    const last = lastPtRef.current ?? { x: cx, y: cy };
    lastPtRef.current = { x: cx, y: cy };

    // ① 판정 격자에 획
    stampStroke(grid, last.x / PAINT_CELL_PX, last.y / PAINT_CELL_PX, cx / PAINT_CELL_PX, cy / PAINT_CELL_PX, BRUSH_CSS_PX / PAINT_CELL_PX);

    // ② 붓 누적층에 획(디바이스 px)
    const lctx = layer.getContext("2d")!;
    lctx.setTransform(info.dpr, 0, 0, info.dpr, 0, 0);
    lctx.strokeStyle = info.color;
    lctx.lineWidth = BRUSH_CSS_PX * 2;
    lctx.lineCap = "round";
    lctx.lineJoin = "round";
    lctx.beginPath();
    lctx.moveTo(last.x, last.y);
    lctx.lineTo(cx, cy);
    lctx.stroke();

    // ③ 합성: (붓 ∩ 글자) — 밖은 그리지도 않는다(밖 칠하기는 무벌·무표시)
    const tctx = tmp.getContext("2d")!;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, tmp.width, tmp.height);
    tctx.drawImage(layer, 0, 0);
    tctx.globalCompositeOperation = "destination-in";
    tctx.setTransform(info.dpr, 0, 0, info.dpr, 0, 0);
    tctx.font = info.font;
    tctx.textAlign = "center";
    tctx.textBaseline = "middle";
    tctx.fillText(word!.word, info.w / 2, info.h / 2);
    tctx.globalCompositeOperation = "source-over";

    drawGhost();
    const vctx = vis.getContext("2d")!;
    vctx.setTransform(1, 0, 0, 1, 0, 0);
    vctx.drawImage(tmp, 0, 0);

    // ④ 문턱 판정 — 넘으면 가득 채우고 깨운다
    if (isAwake(grid)) {
      setAwake(true);
      setSolvedIds((ids) => (word && !ids.includes(word.id) ? [...ids, word.id] : ids));
      if (word) markWordSolved(word.id);
      // 가득 채움 — 칠하다 만 자국이 아니라 완성된 글자가 남는다(보상이 눈에 남는 형태).
      vctx.setTransform(info.dpr, 0, 0, info.dpr, 0, 0);
      vctx.clearRect(0, 0, info.w, info.h);
      vctx.font = info.font;
      vctx.textAlign = "center";
      vctx.textBaseline = "middle";
      vctx.fillStyle = info.color;
      vctx.fillText(word!.word, info.w / 2, info.h / 2);
      // 불변식 1 — 깨어난 순간 **아직 못 들은 쪽**(뜻)을 들려준다. 낱말은 진입 때 들었다.
      if (word) void play(word.gloss);
      try {
        confetti({
          particleCount: 40, spread: 58, startVelocity: 24, origin: { y: 0.6 },
          colors: confettiColors(), scalar: 0.9, disableForReducedMotion: true,
        });
      } catch { /* 파티클은 가산점 */ }
    }
  }, [awake, word, play, drawGhost]);

  /** 지금 누른 채인가 — 상태가 아니라 ref다. 같은 프레임에 몰려온 move가 setState 반영을
   *  기다리면 첫 획이 점선이 된다(브라우저 실측 2026-08-06). */
  const paintingRef = useRef(false);

  const onDown = useCallback((e: PointerEvent) => {
    e.stopPropagation();
    // 캡처는 가산점이다 — 합성 이벤트(테스트·자동화)의 pointerId는 캡처가 거부될 수 있다.
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* 캡처 없이도 칠은 된다 */ }
    paintingRef.current = true;
    setTouched(true);
    lastPtRef.current = null;
    const r = visRef.current?.getBoundingClientRect();
    if (r) paintTo(e.clientX - r.left, e.clientY - r.top);
  }, [paintTo]);

  const onMove = useCallback((e: PointerEvent) => {
    // 폰은 문지르기, 컴퓨터는 **누른 채 끌기** — 안 누른 마우스가 지나가는 것은 칠이 아니다.
    if (!paintingRef.current) return;
    const r = visRef.current?.getBoundingClientRect();
    if (r) paintTo(e.clientX - r.left, e.clientY - r.top);
  }, [paintTo]);

  const onUp = useCallback(() => { paintingRef.current = false; lastPtRef.current = null; }, []);

  /**
   * 🔴 **네이티브 리스너다 — React `onPointerDown`은 여기서 벙어리가 된다**(실측 2026-08-06).
   *    부록 리프는 `useFlipIsolation`이 셸에 네이티브 `pointerdown` 리스너를 달아
   *    `stopPropagation()`한다(플립 넘김 차단). React 17+는 루트에 위임하므로, 셸에서 끊긴
   *    pointerdown은 **루트에 영영 도착하지 않는다** — 카드들이 사는 이유는 click이
   *    격리 목록(PRESS_EVENTS)에 없어서다. 캔버스 자신에게 붙이면 타깃 단계에서 먼저 받는다.
   *    최신 핸들러는 ref로 넘긴다 — 리스너를 매 렌더 떼었다 붙이지 않기 위해서다.
   */
  const handlersRef = useRef({ onDown, onMove, onUp });
  handlersRef.current = { onDown, onMove, onUp };
  useEffect(() => {
    const el = visRef.current;
    if (!el) return;
    const down = (e: PointerEvent) => handlersRef.current.onDown(e);
    const move = (e: PointerEvent) => handlersRef.current.onMove(e);
    const up = () => handlersRef.current.onUp();
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, []);

  const goNext = useCallback(() => {
    if (wi + 1 >= five.length) {
      markSlotSolved(slotIndex);
      setActiveWord(null);
      return;
    }
    setWi((i) => i + 1);
  }, [wi, five.length, slotIndex]);

  if (!word) return null;
  /** 좁은 페이지에서 깨어난 뒤에는 모은 줄을 접는다 — 보상 줄에 자리를 준다(형제들과 같은 선택). */
  const collapsed = awake && !roomy;

  return (
    <div className={cn("flex h-full min-h-0 flex-col", roomy ? "gap-3" : "gap-2")} data-testid="word-paint">
      <div className="flex items-center justify-center gap-2 pt-1">
        <button
          type="button"
          data-testid="speak"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => void play(word.word)}
          aria-label="낱말 다시 듣기"
          className={cn(
            "grid shrink-0 place-items-center rounded-full border-[3px] border-primary text-primary",
            roomy ? "h-12 w-12" : "h-10 w-10",
            "bg-primary/10 transition-transform duration-200 active:scale-95",
          )}
        >
          <Volume2 className={roomy ? "h-6 w-6" : "h-5 w-5"} strokeWidth={2} aria-hidden />
        </button>
        <span className="text-[11px] text-muted-foreground">
          {awake ? "깨어났어요!" : "칠해서 낱말을 깨워 봐"}
        </span>
      </div>

      {!collapsed && (
        <CollectedWords
          words={five}
          solvedIds={solvedIds}
          activeId={awake ? null : word.id}
          /* 좁은 페이지는 납작 줄 — 정사각 줄(≈57px)이 캔버스를 11px까지 짓눌렀다(실측 2026-08-06). */
          dense={!roomy}
          className={roomy ? "px-6" : "px-3"}
        />
      )}

      {/*
        칠하는 판 — 세로 남는 자리를 전부 먹는다. 유령 글자는 아직 아무것도 안 칠했을 때만
        은은히 맥동한다(무언 어포던스 최대치 — 대신 칠해 주지는 않는다).
        `touch-action: none`이 없으면 폰에서 획이 스크롤로 새어 나간다.
      */}
      {/* 최소 높이 보장 — 붓(44px)이 두 줄은 지나갈 판이어야 활동이 성립한다.
          모자라면 SlotActivity의 overflow-y-auto가 받치고, 판 자체는 안 눌린다. */}
      <div ref={wrapRef} className="relative min-h-[7rem] flex-1">
        <canvas
          ref={visRef}
          data-testid="paint-canvas"
          role="img"
          aria-label={`${word.word} 칠하기 판`}
          /* 포인터 리스너는 위 effect가 **네이티브로** 단다 — React 위임은 격리 셸에 막힌다. */
          className={cn(
            "h-full w-full touch-none rounded-2xl",
            !touched && !awake && "animate-pulse",
            awake && "animate-pop motion-reduce:animate-none",
          )}
        />
      </div>

      {awake && (
        <div className={cn("flex items-center gap-2 rounded-xl bg-primary/10 px-4", collapsed ? "py-2" : "py-3")}>
          <img
            src={wordArtSrc(word.id)}
            alt=""
            aria-hidden
            loading="lazy"
            onError={(e) => { e.currentTarget.style.display = "none"; }}
            className={cn("shrink-0 rounded-xl object-cover", roomy ? "h-14 w-14" : "h-10 w-10")}
          />
          <div className="min-w-0 flex-1">
            <p className="text-base font-extrabold leading-tight">{word.word}</p>
            <p className="text-sm leading-snug">{word.gloss}</p>
          </div>
          <button
            type="button"
            data-testid="next-word"
            onClick={goNext}
            className="min-h-[44px] shrink-0 self-end rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}
