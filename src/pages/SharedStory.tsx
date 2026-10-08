/**
 * `/s/:token` — 공유 링크 읽기 전용 뷰어 (F9).
 *
 * 설계: docs/superpowers/specs/2026-07-31-f9-share-link-design.md
 *
 * ⚠️ `PreviewStory`를 재사용하지 않는 이유(설계 §4·성공기준 7): 그 화면에는 self-heal
 * 이미지 생성·편집·결제·TTS·페이월이 얽혀 있다. 그대로 쓰면 **남의 세션이 `generate-images`
 * 소유권 게이트를 두드리게** 되고(402 배너), 결제 UI가 남의 책 위에 뜬다.
 * 그래서 조판(BookPages)만 공유하고 **페이지 로직은 여기서 새로 얇게** 쓴다.
 *
 * 이 화면이 하지 않는 것: 이미지 생성 요청 0 · 결제 0 · 편집 0 · TTS 0 · 인증 0.
 */
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useHiddenMilli } from "@/components/book/useHiddenMilli";
import { STORYBOOK_PAGE_COUNT } from "@/lib/storyConstants";
import HTMLFlipBook from "react-pageflip";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandFace } from "@/components/ui/BrandFace";
import {
  ImagePage,
  TextPage,
  SpreadPage,
  CoverPage,
  BackCover,
  BlankPage,
  LetterPage,
} from "@/components/book/BookPages";
import { supabase } from "@/integrations/supabase/client";
import { useSinglePageBook, TABLET_LEAF_MAX_W } from "@/hooks/use-single-page-book";
import { useNightChrome } from "@/hooks/useNightChrome";
import { computeSquareFlipDims, computeMobileSpreadDims, DESKTOP_BOOK_SCALE } from "@/lib/flipbookDims";
import { FALLBACK_AUTHOR_NAME } from "@/lib/paywallCopy";

interface SharedPage {
  number: number;
  content: string;
  imageUrl: string | null;
}
interface SharedBook {
  title: string;
  authorName: string | null;
  theme: string | null;
  /** 그 책의 언어 — Edge 화이트리스트(`buildSharedStory`)가 싣는다(ADR-0052). */
  language: string | null;
  coverImageUrl: string | null;
  pages: SharedPage[];
}

type LoadState = "loading" | "ready" | "notfound";

const SharedStory = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  /**
   * 🔴 **조기 return보다 위에 있어야 한다**(2026-09-04 reviewer [심각]).
   *    이 자리는 아래 `if (state === "loading") return …`·`if (state === "notfound") return …`
   *    **앞**이다. 아래로 내리면 첫 렌더(loading)는 이 훅을 안 부르고, 책이 도착한 다음 렌더에서
   *    처음 부르게 되어 훅 순서가 렌더마다 달라진다 — **공유 링크가 열리는 매 순간 크래시**한다.
   *    종전에는 이 자리가 `const mobileSpread = isMobile`(그냥 대입)이라 안전했는데,
   *    훅으로 바꾸면서 그 전제가 깨졌다. `npm run verify`는 이걸 못 잡는다(lint 비차단) —
   *    잡은 것은 `react-hooks/rules-of-hooks`다.
   * ⚠️ 미리보기와 **같은 판형 규칙**이어야 한다 — 갈리면 링크로 받은 책만 다른 모양이 된다.
   */
  const { singlePage: mobileSpread, tablet: tabletSingle } = useSinglePageBook();
  /* [2026-10-09 편집장 «실제 책도 데모랑 똑같이»] 공유 책도 밤 틀 + 밤 종이. 🔴 조기 return보다 **위**에 둔다(훅 순서). */
  useNightChrome();
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [book, setBook] = useState<SharedBook | null>(null);

  /**
   * [숨은 밀리] 링크로 받은 책에서도 **같은 쪽·같은 자리**에 숨어 있어야 한다 — 아이가
   * 「여기 있었어」를 보여 주는 화면이 이쪽이기 때문이다. 그래서 씨앗은 토큰이 아니라
   * **제목**이다(미리보기와 공유가 나눠 갖는 유일한 안정 문자열 · PreviewStory 같은 자리 주석).
   *
   * 🔴 이 줄도 위 `useSinglePageBook`과 **같은 이유로 조기 return보다 위**다 — 아래로 내리면
   *    loading 렌더와 ready 렌더의 훅 개수가 달라져 공유 링크가 열릴 때마다 크래시한다.
   */
  const milli = useHiddenMilli(book?.title?.trim() || null, STORYBOOK_PAGE_COUNT);
  const flipRef = useRef<{ pageFlip?: () => { flipNext: () => void; flipPrev: () => void } } | null>(null);

  // 검색엔진 색인 차단 — 헤더(vercel.json)가 1차 방어이고, 이건 렌더 후 크롤러(JS 실행형)용 보강.
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => { meta.remove(); };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!token) { setState("notfound"); return; }
      // 무인증 조회 — 서버가 화이트리스트 필드만 돌려준다(shareLink.ts buildSharedStory).
      const { data, error } = await supabase.functions.invoke("shared-story", {
        body: { token },
      });
      if (!alive) return;
      const b = data as SharedBook | null;
      if (error || !b || !Array.isArray(b.pages) || b.pages.length === 0) {
        setState("notfound");
        return;
      }
      setBook(b);
      setState("ready");
      document.title = `${b.title} — Little Tale`;
    })();
    return () => { alive = false; };
  }, [token]);

  if (state === "loading") {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="flex flex-col items-center gap-3">
          {/* animate: 책을 불러오는 대기 화면 — 기본값은 고정이라 여기서만 켠다 */}
          <BrandFace size={56} animate />
          <p className="text-sm text-muted-foreground">책을 펼치고 있어요…</p>
        </div>
      </div>
    );
  }

  if (state === "notfound" || !book) {
    // 만료·취소·오답 토큰을 구분하지 않는다(서버가 전부 404 — 존재 은닉).
    return (
      <div className="min-h-screen grid place-items-center bg-background px-6">
        <div className="text-center space-y-4 max-w-sm">
          {/* mx-auto 필수 — 부모의 text-center는 텍스트만 모은다. 얼굴은 폭이 정해진 블록이라
              이게 없으면 글은 가운데, 얼굴만 왼쪽에 남는다(초록 마스코트 시절부터 있던 어긋남). */}
          <BrandFace size={64} className="mx-auto" />
          <h1 className="text-lg font-bold text-foreground break-keep">이 책은 지금 볼 수 없어요</h1>
          <p className="text-sm text-muted-foreground break-keep">
            링크가 만료되었거나 주소가 정확하지 않아요.
          </p>
          <Button variant="hero" size="lg" onClick={() => navigate("/")} className="rounded-full">
            우리 아이 동화책 만들어보기
          </Button>
        </div>
      </div>
    );
  }

  const author = book.authorName?.trim() || FALLBACK_AUTHOR_NAME;
  /* 그 책의 언어 (ADR-0052) — 공유 화면도 **책의 지면**을 그린다.
     🔴 이게 없어서 영어 책을 공유하면 한국어 편지가 펼쳐졌다(검수 2026-09-03).
        미리보기만 고치고 여기를 놓쳤다 — 같은 컴포넌트를 두 화면이 쓴다. */
  const sharedLang = book?.language === "en" ? "en" : "ko";
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  /* ⚠️ 데스크탑 경로에 **`false`**를 넘긴다(`PreviewStory`와 동일). 그 인자는 «폰 단면» 분기이고,
     이 값이 쓰이는 자리는 이미 `mobileSpread === false`(펼침)로 확정돼 있다. `isMobile`을 넘기면
     좁은 데스크탑 창(폭 500 · 터치 아님)에서 단면 480이 나오고 ×1.2 두 장 = 1152가 되어
     바로 위 `usePortrait` 사고가 폭 축에서 되풀이된다. */
  const { pageW, pageH } = computeSquareFlipDims(vw, vh, false);
  const { spreadW, spreadH } = computeMobileSpreadDims(vw, vh, tabletSingle ? { maxW: TABLET_LEAF_MAX_W } : undefined);
  // ⚠️ 데스크탑 확대는 **크기에 배율을 곱한다**(PreviewStory:1490과 동일). CSS transform: scale은
  // 레이아웃 박스를 그대로 두므로 책이 헤더를 덮고 화면 밖으로 넘친다(실측으로 확인).
  const bookWidth = mobileSpread ? spreadW : Math.round(pageW * DESKTOP_BOOK_SCALE);
  const bookHeight = mobileSpread ? spreadH : Math.round(pageH * DESKTOP_BOOK_SCALE);

  const flip = (dir: "next" | "prev") => {
    const api = flipRef.current?.pageFlip?.();
    if (dir === "next") api?.flipNext();
    else api?.flipPrev();
  };

  return (
    <div className="theme-night book-night min-h-screen bg-background flex flex-col">
      <header className="h-14 flex items-center justify-center border-b border-border/50 bg-card/80 backdrop-blur-sm">
        <h1 className="text-base font-bold text-foreground truncate px-4">{book.title}</h1>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-3 py-4">
        <div
          /* 폰 스와이프 — 데모·책 보기와 같은 규칙(가로 40px+, 세로의 1.5배). 리프가 touchstart를 막아 capture에서 받는다. */
          onTouchStartCapture={mobileSpread ? (e) => { const t = e.touches[0]; swipeStart.current = { x: t.clientX, y: t.clientY }; } : undefined}
          onTouchEndCapture={mobileSpread ? (e) => {
            const s0 = swipeStart.current; swipeStart.current = null;
            const t = e.changedTouches[0];
            if (!s0 || !t) return;
            const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
            if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) flip(dx < 0 ? "next" : "prev");
          } : undefined}
        >
          <HTMLFlipBook
            key={mobileSpread ? "spread" : "double"}
            ref={flipRef}
            width={bookWidth}
            height={bookHeight}
            size="fixed"
            minWidth={260}
            maxWidth={bookWidth}
            minHeight={Math.min(bookHeight, 440)}
            maxHeight={bookHeight}
            /* PreviewStory와 같은 이유로 false — 표지를 hard 낱장으로 만들지 않는다(BookPages 주석). */
            showCover={false}
            mobileScrollSupport={true}
            className="rounded-xl"
            style={{}}
            startPage={0}
            drawShadow={true}
            flippingTime={780}
            /* 🔴 **판형과 같은 축**(`PreviewStory`와 동일) [수정 2026-09-04].
               종전엔 `isMobile`(폭 768)이었다. 판정은 `useSinglePageBook`이 «방향»으로 하는데
               여기만 폭으로 해서, **아이패드 세로(820×1180)에서 단면 치수(600) × 두 장**이 되어
               책이 1200px로 벌어졌다. 뷰포트는 820이고 **가로 스크롤이 없어**(`body.scrollWidth`
               = 뷰포트) 잘린 오른쪽 «글 페이지»에 닿을 방법이 아예 없었다 — 링크로 책을 받은
               사람은 그림만 보고 글은 못 읽는다. 미리보기는 같은 날 고쳐졌는데 여기가 남았다
               (같은 컴포넌트를 세 화면이 쓴다 — 이 파일 위쪽 언어 주석의 사고와 같은 축).
               브라우저 실측으로 잡았다(2026-09-04, 샘플북 팝업 검증 중 같은 결함 재현). */
            usePortrait={mobileSpread}
            startZIndex={0}
            autoSize={false}
            maxShadowOpacity={0.45}
            useMouseEvents={!mobileSpread}
            swipeDistance={28}
            clickEventForward={true}
            showPageCorners={!mobileSpread}
            disableFlipByClick={false}
          >
            {/* ⚠️ react-pageflip은 자식을 cloneElement 하므로 falsy 자식이 크래시한다 — 배열 스프레드로만 조건부. */}
            {[
              /* [2026-08-04] 앞 엔드페이퍼 = **리틀테일이 어린 작가에게 보내는 편지**.
                 여긴 빈 종이였는데, 미리보기 화면은 같은 자리에 편지를 편다(PreviewStory
                 "lead-letter"). 링크로 책을 받은 사람만 그 편지를 못 보고 있었다 —
                 편지에 필요한 theme·authorName은 공유 응답에 **이미 실려 온다**
                 (`buildSharedStory`). 즉 데이터가 아니라 렌더가 빠져 있었다.
                 모바일은 미리보기와 동일하게 생략한다(한 장씩 넘기는 화면이라 짝이 없다). */
              ...(!mobileSpread
                ? [<LetterPage key="front-letter" theme={book.theme ?? undefined} authorName={author} language={sharedLang} />]
                : []),
              <CoverPage
                language={sharedLang}
                key="cover"
                title={book.title}
                author={author}
                coverImageUrl={book.coverImageUrl ?? undefined}
                artFit={mobileSpread ? "square" : "cover"}
              />,
              ...book.pages.flatMap((p) =>
                mobileSpread
                  ? [
                      <SpreadPage
                        key={`s-${p.number}`}
                        page={{ number: p.number, content: p.content, imageUrl: p.imageUrl ?? undefined }}
                        language={sharedLang}
                        tablet={tabletSingle}
                        milliSpot={milli.spotFor(p.number)}
                        milliFound={milli.isFound(p.number)}
                        onMilliFound={() => milli.markFound(p.number)}
                      />,
                    ]
                  : [
                      <ImagePage
                        key={`i-${p.number}`}
                        page={{ number: p.number, imageUrl: p.imageUrl ?? undefined }}
                        language={sharedLang}
                        milliSpot={milli.spotFor(p.number)}
                        milliFound={milli.isFound(p.number)}
                        onMilliFound={() => milli.markFound(p.number)}
                      />,
                      <TextPage
                        key={`t-${p.number}`}
                        page={{ number: p.number, content: p.content }}
                        /* 미리보기와 **같은 조판**이어야 한다 — 이 둘이 갈리면 링크로 받은 책만
                           다른 크기로 보인다(그 포크를 막으려고 렌더러를 뺀 것이 이 파일의 전제다). */
                        leafPx={bookWidth}
                        language={sharedLang}
                      />,
                    ],
              ),
              /* 엔드페이퍼가 뒤표지 **앞**에 온다 — 마지막 펼침이 "빈 종이(왼쪽) + 뒤표지(오른쪽)"라야
                 덮이는 모양으로 끝난다. 근거·주의는 PreviewStory의 같은 자리 주석 참조(두 뷰어 동일). */
              ...(!mobileSpread ? [<BlankPage key="back-blank" />] : []),
              /* 표지와 같은 소스를 뒤표지 책 모형에도 넘긴다 — 링크를 받은 사람도 같은 마지막 장을 본다. */
              <BackCover
                language={sharedLang}
                key="back"
                title={book.title}
                author={author}
                coverImageUrl={book.coverImageUrl ?? undefined}
              />,
            ]}
          </HTMLFlipBook>
        </div>

        <div className="flex items-center gap-3 mt-5">
          <Button
            size="icon"
            variant="outline"
            onClick={() => flip("prev")}
            aria-label="이전 장"
            className="rounded-full h-11 w-11"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <span className="text-xs text-muted-foreground">{author} 작가의 동화책</span>
          <Button
            size="icon"
            onClick={() => flip("next")}
            aria-label="다음 장"
            className="rounded-full h-11 w-11 bg-primary text-primary-foreground"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>

        {/* 전환 회수 — 받은 사람이 자기 아이 책을 만들러 가는 유일한 출구 */}
        <div className="mt-8 mb-6 text-center space-y-2 max-w-sm">
          <p className="text-sm text-muted-foreground break-keep">
            이 책은 아이가 직접 대답하며 만들었어요.
          </p>
          <Button variant="hero" size="lg" onClick={() => navigate(`/?src=share${token ? `&ref=${encodeURIComponent(token)}` : ""}`)} className="rounded-full touch-target-lg font-bold">
            <Plus className="w-4 h-4 mr-1.5" />
            우리 아이 동화책 만들기
          </Button>
        </div>

        {/* 🔴 [2026-08-15 편집장 결정] 신고 링크를 걷었다(종전 TRU-P0-001). 읽기 화면 아래
            떠 있는 밑줄 한 줄이 화면을 미완성으로 보이게 했고, 편집장이 "필요 없다"로 판정.
            신고 경로는 내 책장 · 랜딩 FAQ · 푸터 문의에 남아 있다 — PreviewStory.tsx의 같은 주석 참조. */}
      </main>
    </div>
  );
};

export default SharedStory;
