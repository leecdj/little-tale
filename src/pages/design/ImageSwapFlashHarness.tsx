/**
 * [진단 하네스] "삽화 도착 후 페이지를 갔다 오면 흰 프레임이 번쩍인다"의 **원인 판별기**.
 *
 * 실화면(`/preview/:id`)에서는 `data:` 삽화가 Storage 업로드 후 **같은 `<img>`의 src를 https로
 * 교체**한다(PreviewStory의 영속화 effect 2곳). 그 교체가 react-pageflip이 `display:none`으로
 * 둔 페이지에서 일어나므로, 다시 그 페이지를 열 때 무엇이 그려지는지가 이 버그의 전부다.
 *
 * 마크업을 복제하지 않는다 — **진짜 `ImagePage`/`TextPage`를 진짜 `HTMLFlipBook`에** 넣고,
 * 실앱과 같은 flip 파라미터로 돌린다. 유일한 인공 요소는 "언제 교체하나"를 우리가 쥔다는 것뿐.
 *
 * 실험 설계 = 한 번에 한 변수:
 *   PHASE A (대조군) — 넘겼다 돌아온다. 교체 없음.
 *   PHASE B (실험군) — 넘긴 뒤 **안 보이는 동안** src를 https로 교체하고 돌아온다.
 * 두 구간에서 같은 `<img>`(1장)의 "보이는데 그릴 게 없는 프레임" 수를 센다.
 *
 * 판정식(프레임당): `보인다(rect>0)` && `!(img.complete && img.naturalWidth>0)` = **빈 프레임**.
 * `complete`는 HTML 스펙상 "현재 요청이 완전히 사용 가능"일 때 참이므로, 교체 후에도 옛 그림이
 * 남아 있으면 참으로 유지된다 — 즉 이 식이 거짓이 되는 순간이 곧 화면이 비는 순간이다.
 *
 * 쓰는 법: `/_design?flash=1` (DEV 전용 라우트). 자동 실행 후 결과가 페이지에 텍스트로 찍힌다.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import HTMLFlipBook from "react-pageflip";
import { ImagePage, TextPage, BlankPage, CoverPage, BackCover } from "@/components/book/BookPages";
import { swapImageSrc, type ImageSwapMode } from "@/lib/imageSwap";

/** 실앱 삽화와 같은 정사각 그림. 캔버스로 되그려 **실제와 같은 무게의 data: URL**을 만든다
 *  (실앱은 장당 ~2.4MB base64 — 가벼운 픽스처를 쓰면 디코드 비용이 사라져 하네스가 결함을 가린다). */
const SOURCE_ASSET = "/assets/choice-cards/adventure.advance.2.webp";
const PAGE_COUNT = 4;
const FLIP_MS = 780;
const SETTLE_MS = 1300; // flip 780 + 여유

/**
 * 본문 픽스처는 **저작본과 같은 모양**이어야 한다 — 한 줄 = 한 호흡의 줄바꿈 + 따옴표 대사.
 * 한 문장짜리 인공 픽스처를 쓰면 조판 결함(줄바꿈이 공백으로 접히던 것·대사 색)이 여기서
 * 안 보인다. 저작본 원문은 Edge(`prompts/companionBookProse.ts`)가 진실이라 복제하지 않고,
 * 모양만 같은 QA 샘플을 쓴다.
 */
const SAMPLE_TEXT =
  `[QA 샘플] 루비는 숲길 끝에서 반짝이는 무언가를 보았어요.\n가까이 가 보니 작은 여우가 웅크리고 있었죠.\n"괜찮아?"\n루비가 조심스럽게 물었어요.\n여우가 고개를 들었답니다.`;

type HarnessPage = { number: number; content: string; imageUrl?: string; isGeneratingImage?: boolean };

type Blank = { phase: string; label: string; frames: number; ms: number };

type Report = {
  mode: ImageSwapMode;
  /** 교체 직후 원본 `<img>`가 그릴 것을 잃었나 — 스펙상 pending request면 거짓이어야 한다 */
  lostOnSwap: boolean;
  blanks: Blank[];
  events: Array<{ t: number; name: string }>;
  totalFrames: number;
};

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** 원본 에셋을 1024² 캔버스로 되그려 실앱과 같은 무게의 data: URL을 만든다. */
async function makeHeavyDataUrl(): Promise<string> {
  const img = new Image();
  img.src = SOURCE_ASSET;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context 없음");
  ctx.drawImage(img, 0, 0, 1024, 1024);
  return canvas.toDataURL("image/png"); // PNG = 무압축에 가까움 → 실앱 base64 무게대
}

export const ImageSwapFlashHarness = ({ mode, autoStart }: { mode: ImageSwapMode; autoStart?: boolean }) => {
  const [pages, setPages] = useState<HarnessPage[]>(() =>
    Array.from({ length: PAGE_COUNT }, (_, i) => ({
      number: i + 1,
      content: SAMPLE_TEXT,
      imageUrl: undefined,
      isGeneratingImage: false,
    })),
  );
  const [report, setReport] = useState<Report | null>(null);
  const [status, setStatus] = useState("대기");
  const flipRef = useRef<{ pageFlip: () => { flipNext: () => void; flipPrev: () => void } } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  /** 삽화 `<img>` 하나만 본다 — 1장. 넘김 중 라이브러리가 만드는 복제본도 같은 alt를 갖는다. */
  const targetImgs = useCallback(
    () => Array.from(rootRef.current?.querySelectorAll<HTMLImageElement>('img[alt="페이지 1 삽화"]') ?? []),
    [],
  );

  const run = useCallback(async () => {
    const pf = flipRef.current?.pageFlip();
    if (!pf) return;
    setReport(null);

    // ── 준비: 4장 모두 data: 삽화 도착 ─────────────────────────────────────
    setStatus("data: 삽화 생성 중…");
    const dataUrl = await makeHeavyDataUrl();
    setPages((prev) => prev.map((p) => ({ ...p, imageUrl: dataUrl })));
    await sleep(600); // 렌더 + 디코드

    setStatus("표지 → 1장");
    pf.flipNext(); // [면지+표지] → [1장 그림 | 1장 글]
    await sleep(SETTLE_MS);

    // ── 계측 시작 ────────────────────────────────────────────────────────
    const t0 = performance.now();
    const originals = new Set(targetImgs());
    const events: Array<{ t: number; name: string }> = [];
    const mark = (name: string) => events.push({ t: Math.round(performance.now() - t0), name });
    let phase = "A-대조군";
    let totalFrames = 0;
    const blankAcc = new Map<string, { frames: number; ms: number }>();
    let running = true;
    let lastFrameAt = performance.now();

    const tick = () => {
      if (!running) return;
      const now = performance.now();
      const dt = now - lastFrameAt;
      lastFrameAt = now;
      totalFrames++;
      for (const img of targetImgs()) {
        const rect = img.getBoundingClientRect();
        const visible = rect.width > 0 && rect.height > 0;
        const painted = img.complete && img.naturalWidth > 0;
        if (visible && !painted) {
          const key = `${phase}|${originals.has(img) ? "원본" : "넘김복제본"}`;
          const cur = blankAcc.get(key) ?? { frames: 0, ms: 0 };
          cur.frames++;
          cur.ms += dt;
          blankAcc.set(key, cur);
        }
      }
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);

    // ── PHASE A: 교체 없이 갔다 온다 (대조군) ────────────────────────────
    setStatus("A) 대조군 — 넘겼다 복귀 (교체 없음)");
    mark("A:flipNext");
    pf.flipNext();
    await sleep(SETTLE_MS);
    mark("A:flipPrev");
    pf.flipPrev();
    await sleep(SETTLE_MS);
    mark("A:end");

    // ── PHASE B: 안 보이는 동안 https로 교체하고 돌아온다 (실험군) ──────
    phase = "B-실험군";
    setStatus("B) 실험군 — 숨은 동안 https 교체 후 복귀");
    mark("B:flipNext");
    pf.flipNext();
    await sleep(SETTLE_MS);

    // 실앱의 영속화와 같은 짓: 브라우저가 한 번도 받은 적 없는 URL로 같은 `<img>`의 src 교체.
    const httpsUrl = `${SOURCE_ASSET}?swap=${Math.round(performance.now())}`;
    mark("B:swap");
    const beforeSwap = targetImgs()[0];
    const paintedBefore = !!beforeSwap && beforeSwap.complete && beforeSwap.naturalWidth > 0;
    await swapImageSrc(httpsUrl, mode, (finalUrl) => {
      setPages((prev) => prev.map((p) => (p.number === 1 ? { ...p, imageUrl: finalUrl } : p)));
    });
    await sleep(0); // 커밋 1틱
    const afterSwap = targetImgs()[0];
    const paintedAfter = !!afterSwap && afterSwap.complete && afterSwap.naturalWidth > 0;
    mark(`B:swap-done(before=${paintedBefore} after=${paintedAfter})`);
    await sleep(500);

    mark("B:flipPrev");
    pf.flipPrev();
    await sleep(SETTLE_MS);
    mark("B:end");

    running = false;
    const blanks: Blank[] = [...blankAcc.entries()].map(([k, v]) => {
      const [p, label] = k.split("|");
      return { phase: p, label, frames: v.frames, ms: Math.round(v.ms) };
    });
    setStatus("완료");
    setReport({ mode, lostOnSwap: paintedBefore && !paintedAfter, blanks, events, totalFrames });
  }, [mode, targetImgs]);

  const startedRef = useRef(false);
  useEffect(() => {
    if (!autoStart || startedRef.current) return;
    startedRef.current = true;
    const t = window.setTimeout(() => void run(), 300); // flipbook 초기화 대기
    return () => window.clearTimeout(t);
  }, [autoStart, run]);

  return (
    <div ref={rootRef} data-flash-harness={mode} className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void run()}
          className="rounded-full border border-border px-3 py-1 text-xs font-semibold"
          data-flash-run
        >
          측정 실행 ({mode})
        </button>
        <span className="text-xs text-muted-foreground" data-flash-status>
          {status}
        </span>
      </div>

      <div className="mx-auto" style={{ width: 800 }}>
        <HTMLFlipBook
          ref={flipRef}
          width={400}
          height={400}
          size="fixed"
          minWidth={260}
          maxWidth={400}
          minHeight={260}
          maxHeight={400}
          showCover={false}
          mobileScrollSupport
          className="rounded-xl"
          style={{}}
          startPage={0}
          drawShadow
          flippingTime={FLIP_MS}
          usePortrait={false}
          startZIndex={0}
          autoSize={false}
          maxShadowOpacity={0.45}
          useMouseEvents
          swipeDistance={28}
          clickEventForward
          showPageCorners
          disableFlipByClick={false}
        >
          {[
            <BlankPage key="lead" />,
            <CoverPage key="cover" title="흰 프레임 진단" author="하네스" />,
            ...pages.flatMap((page) => [
              /* justArrived는 항상 false — "도착 연출(공범)"을 구조적으로 배제하고
                 src 교체(주범)만 남긴 실험군이다. */
              <ImagePage key={`img-${page.number}`} page={page} justArrived={false} />,
              <TextPage key={`txt-${page.number}`} page={page} />,
            ]),
            <BackCover key="back" title="흰 프레임 진단" author="하네스" />,
            <BlankPage key="trail" />,
          ]}
        </HTMLFlipBook>
      </div>

      <pre
        data-flash-report={mode}
        className="max-h-80 overflow-auto rounded-lg border border-border/60 bg-card p-3 text-[11px] leading-relaxed"
      >
        {report ? JSON.stringify(report, null, 2) : "아직 측정 안 함"}
      </pre>
    </div>
  );
};

export default ImageSwapFlashHarness;
