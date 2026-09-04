/**
 * SampleBookViewer — 랜딩 팝업 **안**의 동화책. 표지 → 본문 10쪽 → 부록 4칸 → 뒤표지.
 *
 * spec: docs/superpowers/specs/2026-09-04-landing-sample-book-popup.md (Phase 2)
 *
 * ## 무엇을 하지 않는가 (`SharedStory`와 같은 계약)
 * 이미지 생성 0 · 결제 0 · 편집 0 · 인증 0 · DB 왕복 0. 책은 `sampleBooks.ts` 정적 테이블이고
 * 그림은 `/assets/sample-books/**` 정적 파일이다. **읽어주기만** 네트워크를 쓴다
 * (`generate-tts` — `verify_jwt=false`라 랜딩 익명 방문자도 된다).
 *
 * ## 조판을 새로 쓰지 않는다
 * 판형·치수·리프 구성은 `PreviewStory`·`SharedStory`와 **같은 함수**를 쓴다
 * (`useSinglePageBook` · `computeSquareFlipDims` · `BookPages` · `buildAppendixLeaves`).
 * 여기서 포크하면 «샘플로 본 책»과 «받은 책»이 다른 모양이 된다 — 그게 이 화면의 존재 이유를 깬다.
 *
 * ## 완본이다 (편집장 결정 1-A)
 * `hasPaid` = true. 부록 4칸이 전부 열려 있고 잠금 카드·결제 CTA가 없다. 샘플의 주인공은
 * 남의 아이라, 우리가 파는 값(내 아이 이름·얼굴·선택)은 어차피 샘플로 줄 수 없다.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import HTMLFlipBook from "react-pageflip";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ImagePage,
  TextPage,
  SpreadPage,
  CoverPage,
  BackCover,
  BlankPage,
  LetterPage,
} from "@/components/book/BookPages";
import { buildAppendixLeaves } from "@/components/appendix/appendixPages";
import { selectAppendixWords, appendixWordLanguage } from "@/lib/appendix/selectAppendixWords";
import { appendixEntryPage } from "@/lib/appendix/appendixAccess";
import { restoreAppendixProgress, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { PersonaPicker } from "@/components/PersonaPicker";
import { ReadAloudPlayer } from "@/components/ReadAloudPlayer";
import { DEFAULT_PERSONA, type Persona } from "@/lib/voicePersonas";
import { useSinglePageBook, TABLET_LEAF_MAX_W } from "@/hooks/use-single-page-book";
import {
  computeSquareFlipDims,
  computeMobileSpreadDims,
  leafShortSide,
  DESKTOP_BOOK_SCALE,
} from "@/lib/flipbookDims";
import { STORYBOOK_PAGE_COUNT } from "@/lib/storyConstants";
import { storyPageToFlipIndex } from "@/lib/previewFlipIndex";
import type { SampleBook } from "@/lib/sampleBooks";

/** `panelH`를 못 받았을 때 쓰는 팝업 헤더 높이(h-14). */
const HEADER_PX = 56;
/** 폰 경로에서 읽기 컨트롤이 먹는 세로(넘김 44 + 읽어주기 48 + 여백). */
const MOBILE_CONTROLS_PX = 116;

interface Props {
  book: SampleBook;
  /**
   * 팝업 **본문 칸**의 실제 세로(px) — 헤더를 뺀 값. 뷰포트 대신 이걸 쓰면 iOS 주소창이
   * 접혔다 펴져도 책이 컨트롤을 밀어내지 않는다.
   */
  panelH?: number;
}

export function SampleBookViewer({ book, panelH }: Props) {
  /* 🔴 조기 return보다 위 — 훅 순서가 렌더마다 달라지면 매 열람이 크래시한다
     (`SharedStory.tsx`의 같은 자리 주석에 실사고 기록). */
  const { singlePage: mobileSpread, tablet: tabletSingle } = useSinglePageBook();
  /* 부록 진행(푼 낱말·슬롯)을 구독한다 — 안 하면 아이가 풀어도 무대가 안 자란다. */
  useAppendixProgress();
  const [persona, setPersona] = useState<Persona>(DEFAULT_PERSONA);
  const [readAloudPage, setReadAloudPage] = useState<number | null>(null);
  const [readAloudPlaying, setReadAloudPlaying] = useState(false);
  const flipRef = useRef<{
    pageFlip?: () => {
      flipNext: () => void; flipPrev: () => void;
      turnToPage: (n: number) => void; getCurrentPageIndex: () => number;
    };
  } | null>(null);

  /**
   * 🔴 `appendixBus`는 **모듈 전역**이다. 리셋하지 않으면 A책 부록을 끝낸 사람이 B책을 열 때
   *    «다 했어요» 상태로 열린다 — 본편에서 실제로 났던 사고이고
   *    (`PreviewStory.tsx`의 같은 주석), 회귀는 `appendixCrossBook.test.tsx`가 잡는다.
   *    팝업은 한 세션에서 세 권을 연달아 여는 화면이라 여기가 더 잘 터진다.
   */
  useEffect(() => {
    restoreAppendixProgress(book.id);
  }, [book.id]);

  const appendixWords = useMemo(
    () => selectAppendixWords({
      theme: book.theme,
      background: book.background,
      branch: book.branch,
      language: book.language,
      prose: book.pages.map((p) => p.content).join("\n"),
    }),
    [book],
  );
  /* «고른 언어»가 아니라 «나온 언어» — 그 테마 영어 사전이 없으면 한국어로 떨어진다. */
  const appendixLang = useMemo(
    () => appendixWordLanguage({
      theme: book.theme, background: book.background, branch: book.branch, language: book.language,
    }),
    [book],
  );

  const lang = book.language === "en" ? "en" : "ko";
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  /**
   * 🔴 **컨트롤 몫을 미리 빼지 않는다.** 이 두 함수는 크롬을 **스스로** 예약한다
   *    (`computeSquareFlipDims`는 `vh × 0.75`, `computeMobileSpreadDims`는 헤더·하단바·여백).
   *    먼저 빼서 넘겼더니 671 → 519가 되어 `vh < 520` **«가로 폰» 분기**로 떨어졌고,
   *    데스크탑 1440×727에서 리프가 **354px**로 쪼그라들었다(브라우저 실측 2026-09-04).
   *    넘길 값은 «이 화면이 통째로 쓰는 세로» = 팝업 본문 칸의 높이다.
   * ⚠️ `headerPx: 0` — 팝업 헤더는 `panelH`에 **이미 빠져 있다**. 기본값 56을 그대로 두면
   *    폰에서 헤더를 두 번 빼서 책이 그만큼 작아진다.
   */
  const vh = panelH ?? ((typeof window !== "undefined" ? window.innerHeight : 768) - HEADER_PX);
  /**
   * 🔴 **판형이 치수를 고른다 — `isMobile`이 아니다.** 두 함수를 «둘 다» 부르고 `isMobile`로
   *    고르면 태블릿 세로에서 축이 갈린다(`PreviewStory`가 2026-09-04에 같은 이유로 정리했다).
   *    아래 `usePortrait`·`useMouseEvents`도 전부 `mobileSpread` 한 축을 본다.
   * ⚠️ 데스크탑 경로에 `isMobile`이 아니라 **`false`**를 넘긴다 — 그 인자는 «폰 단면»
   *    분기이고, 여기 오는 순간은 이미 펼침으로 확정돼 있다.
   */
  const { spreadW, spreadH } = computeMobileSpreadDims(vw, vh, {
    headerPx: 0,
    bottomBarPx: MOBILE_CONTROLS_PX,
    ...(tabletSingle ? { maxW: TABLET_LEAF_MAX_W } : {}),
  });
  const { pageW, pageH } = computeSquareFlipDims(vw, vh, false);
  /* ⚠️ 데스크탑 확대는 **크기에 배율을 곱한다.** CSS transform: scale은 레이아웃 박스를 그대로
     두므로 책이 팝업 밖으로 넘친다(`SharedStory`·`PreviewStory` 동일). */
  const bookWidth = mobileSpread ? spreadW : Math.round(pageW * DESKTOP_BOOK_SCALE);
  const bookHeight = mobileSpread ? spreadH : Math.round(pageH * DESKTOP_BOOK_SCALE);

  const flip = (dir: "next" | "prev") => {
    const api = flipRef.current?.pageFlip?.();
    if (dir === "next") api?.flipNext();
    else api?.flipPrev();
  };
  /**
   * 부록 레일이 «스토리 쪽»으로 부른다 → 리프 인덱스로 환산해 이동.
   *
   * ⚠️ 라이브러리의 `flip(page)`는 쓰지 않는다 — 먼 거리에서 **엉뚱한 쪽에 앉는다**
   *    (`PreviewStory.handleBarJump` 주석에 브라우저 실측 기록). 본편과 같은 문법으로:
   *    목표 바로 앞 펼침에 즉시 앉힌 뒤 한 장 넘긴다 → 화살표와 같은 경로로 착지한다.
   */
  const goToPage = (storyPage: number) => {
    const pf = flipRef.current?.pageFlip?.();
    if (!pf) return;
    const flipIndex = storyPageToFlipIndex(storyPage, mobileSpread);
    const step = mobileSpread ? 1 : 2;
    const current = pf.getCurrentPageIndex();
    if (flipIndex > current) { pf.turnToPage(Math.max(0, flipIndex - step)); pf.flipNext(); }
    else if (flipIndex < current) { pf.turnToPage(flipIndex + step); pf.flipPrev(); }
    else pf.turnToPage(flipIndex);
  };

  const ttsPages = useMemo(
    () => book.pages.map((p) => ({ number: p.number, content: p.content })),
    [book],
  );

  return (
    <div className="flex flex-col items-center">
      {/*
        🔴 책 상자로 **잘라 낸다.** react-pageflip은 넘김 그림자(`stf__outerShadow`·
           `stf__innerShadow`)를 책보다 훨씬 큰 상자로 그린다 — 실측: 책이 576px인데 그림자가
           **1044px**이라 팝업 스크롤 높이가 734 → **1075**로 부풀었다(빈 곳으로 스크롤된다).
           본편(`PreviewStory`)은 페이지 자체가 길어 안 드러나지만, 팝업은 이 칸이 곧 화면이다.
        🔴 **폭을 `bookWidth`로 박지 말 것.** 그건 리프 한 장(576)이고 데스크탑에서 실제로
           그려지는 것은 **펼침 두 장(1152)**이다. 한 번 그렇게 잘라서 오른쪽 «글 페이지»가
           통째로 사라졌다(2026-09-04 브라우저 실측 — 그림만 가운데 떠 있었다).
           폭은 내용에 맞추고(`w-fit`) **세로만** 잘라 낸다.
        ⚠️ 넘김 자체는 이 상자 안에서 일어난다 — 잘라도 애니메이션은 그대로다(실측 확인).
      */}
      <div style={{ height: bookHeight }} className="w-fit overflow-hidden">
      <HTMLFlipBook
        /* 🔴 치수가 key에 들어간다 — react-pageflip은 **init 시점 치수만** 쓴다(DESIGN.md §8.3).
           팝업은 첫 렌더에서 패널 높이를 아직 모르고(측정은 effect), 창 크기도 바뀐다. 치수가
           바뀌었는데 remount가 없으면 책이 옛 크기로 굳는다. `startPage`가 없어 위치는 표지로
           돌아가지만, 창 크기를 바꾸는 순간은 읽는 중이 아니라 화면을 고치는 중이다. */
        key={`${book.id}-${mobileSpread ? "spread" : "double"}-${bookWidth}x${bookHeight}`}
        ref={flipRef}
        width={bookWidth}
        height={bookHeight}
        size="fixed"
        minWidth={260}
        maxWidth={bookWidth}
        minHeight={Math.min(bookHeight, 440)}
        maxHeight={bookHeight}
        /* 표지를 hard 낱장으로 만들지 않는다 — 근거는 `BookPages` 주석. */
        showCover={false}
        mobileScrollSupport={true}
        className="rounded-xl"
        style={{}}
        startPage={0}
        drawShadow={true}
        flippingTime={780}
        /* 🔴 **판형과 같은 축**(`PreviewStory`와 동일). `isMobile`(폭 768)을 보면 아이패드
           세로에서 «단면 치수 × 2장»이 되어 책이 1200px로 벌어지고, 뷰포트 820을 넘은
           오른쪽 글 페이지에 **닿을 방법이 없다**(가로 스크롤이 없다). 실측으로 잡았다. */
        usePortrait={mobileSpread}
        startZIndex={0}
        autoSize={false}
        maxShadowOpacity={0.45}
        useMouseEvents={!mobileSpread}
        swipeDistance={28}
        clickEventForward={true}
        /* 🔴 **false** — 본편(`PreviewStory.tsx:3327`)이 2026-08-05에 브라우저 실측으로
           되돌린 값이다. 리프가 눌림을 격리하고(`useFlipIsolation`) 있어 코너를 눌러도
           안 넘어가는데 접힘 연출만 `mousemove`로 계속 살아 있다 — "잡아서 넘겨"라고
           말해 놓고 안 넘어가는 **거짓 어포던스**가 된다. 넘김은 아래 화살표 하나로 말한다.
           ⚠️ 초판은 `!mobileSpread`였다. `SharedStory`(아직 안 고쳐진 쪽)를 골격으로 삼다가
              그 값까지 따라온 것이고, reviewer가 잡았다. 되돌리지 말 것. */
        showPageCorners={false}
        disableFlipByClick={false}
      >
        {/* ⚠️ react-pageflip은 자식을 cloneElement 하므로 falsy 자식이 크래시한다 — 배열 스프레드로만 조건부. */}
        {[
          ...(!mobileSpread
            ? [<LetterPage key="front-letter" theme={book.theme} authorName={book.authorName} language={lang} />]
            : []),
          <CoverPage
            key="cover"
            language={lang}
            title={book.title}
            author={book.authorName}
            coverImageUrl={book.coverImageUrl}
          />,
          ...book.pages.flatMap((p) =>
            mobileSpread
              ? [
                  <SpreadPage
                    key={`s-${p.number}`}
                    page={{ number: p.number, content: p.content, imageUrl: p.imageUrl }}
                    language={lang}
                    tablet={tabletSingle}
                    isReadAloudHighlight={readAloudPlaying && readAloudPage === p.number}
                  />,
                ]
              : [
                  <ImagePage key={`i-${p.number}`} page={{ number: p.number, imageUrl: p.imageUrl }} language={lang} />,
                  <TextPage
                    key={`t-${p.number}`}
                    page={{ number: p.number, content: p.content }}
                    /* 조판이 이 값에 비례한다(`bookTypeScale.ts`) — 안 넘기면 글이 상자를 넘는다. */
                    leafPx={bookWidth}
                    language={lang}
                    isReadAloudHighlight={readAloudPlaying && readAloudPage === p.number}
                  />,
                ],
          ),
          /* 부록 4칸 — 완본이므로 `hasPaid`는 언제나 true(잠금 카드·결제 CTA 없음). */
          ...(appendixWords
            ? buildAppendixLeaves({
                wordSet: appendixWords,
                wordLanguage: appendixLang,
                authorName: book.authorName,
                mobileSpread,
                /* 여백의 축은 뷰포트가 아니라 **리프의 짧은 변**이다(`leafShortSide` 주석). */
                pageSide: leafShortSide(bookWidth, bookHeight),
                hasPaid: true,
                onPayClick: () => {},
                storyPages: book.pages,
                onGoToPage: goToPage,
                appendixEntry: appendixEntryPage(STORYBOOK_PAGE_COUNT),
                lockedPageCount: 0,
                /* TTS 캐시 스코프 — 샘플 3권은 **모든 방문자가 같은 키**를 쓰므로 첫 사람 뒤로는 캐시 적중. */
                tts: { storyId: `sample-${book.id}`, childName: book.authorName },
              })
            : []),
          /* 뒤 엔드페이퍼는 뒤표지 **앞**에 온다 — 마지막 펼침이 덮이는 모양으로 끝난다. */
          ...(!mobileSpread ? [<BlankPage key="back-blank" />] : []),
          <BackCover
            key="back"
            language={lang}
            title={book.title}
            author={book.authorName}
            coverImageUrl={book.coverImageUrl}
          />,
        ]}
      </HTMLFlipBook>
      </div>

      {/* 읽기 컨트롤 — 넘김 + 읽어주기. 🔴 `ReadAloudPlayer`는 **하나만** 마운트한다
          (인스턴스마다 <audio>가 따로라 둘이면 목소리가 겹친다 — DESIGN.md §8.3). */}
      <div className="mt-4 flex w-full max-w-[560px] flex-col items-center gap-3">
        <div className="flex items-center gap-3">
          <Button
            size="icon"
            variant="outline"
            onClick={() => flip("prev")}
            aria-label={lang === "en" ? "Previous page" : "이전 장"}
            className="h-11 w-11 rounded-full"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <PersonaPicker selected={persona} onSelect={setPersona} compact language={lang} />
          <Button
            size="icon"
            onClick={() => flip("next")}
            aria-label={lang === "en" ? "Next page" : "다음 장"}
            className="h-11 w-11 rounded-full bg-primary text-primary-foreground"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
        <ReadAloudPlayer
          storyId={`sample-${book.id}`}
          pages={ttsPages}
          persona={persona}
          language={lang}
          onPageChange={setReadAloudPage}
          onPlayingChange={setReadAloudPlaying}
          fullWidth={false}
        />
      </div>
    </div>
  );
}
