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
import { ReadAloudPlayer, type ReadAloudHandle } from "@/components/ReadAloudPlayer";
import { PageStrip } from "@/components/book/PageStrip";
import { bookShellCopy } from "@/lib/bookShellCopy";
import { DEFAULT_PERSONA, type Persona } from "@/lib/voicePersonas";
import { useSinglePageBook, TABLET_LEAF_MAX_W } from "@/hooks/use-single-page-book";
import {
  computeSquareFlipDims,
  computeMobileSpreadDims,
  leafShortSide,
  DESKTOP_BOOK_SCALE,
} from "@/lib/flipbookDims";
import { STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT, FREE_PREVIEW_PAGES } from "@/lib/storyConstants";
import {
  storyPageToFlipIndex,
  flipIndexToStoryPage,
  computeTotalFlipPages,
} from "@/lib/previewFlipIndex";
import type { SampleBook } from "@/lib/sampleBooks";

/** `panelH`를 못 받았을 때 쓰는 팝업 헤더 높이(h-14). */
const HEADER_PX = 56;
/** 폰 경로에서 읽기 컨트롤이 먹는 세로(넘김 44 + 읽어주기 48 + 여백). */
const MOBILE_CONTROLS_PX = 116;

interface Props {
  book: SampleBook;
  /**
   * 팝업 **본문 칸**의 실제 크기(px) — 헤더를 뺀 값.
   *
   * 🔴 뷰포트가 아니라 이 값을 쓴다. 팝업이 전체화면이 아니라 가운데 패널이 된 뒤로
   *    (편집장 2026-09-04) 뷰포트로 재면 **펼침이 패널보다 넓어져 좌우가 잘린다.**
   *    세로도 마찬가지 — iOS 주소창이 접혔다 펴져도 책이 컨트롤을 밀어내지 않는다.
   */
  panelW?: number;
  panelH?: number;
}

export function SampleBookViewer({ book, panelW, panelH }: Props) {
  /* 🔴 조기 return보다 위 — 훅 순서가 렌더마다 달라지면 매 열람이 크래시한다
     (`SharedStory.tsx`의 같은 자리 주석에 실사고 기록). */
  const { singlePage: mobileSpread, tablet: tabletSingle } = useSinglePageBook();
  /* 부록 진행(푼 낱말·슬롯)을 구독한다 — 안 하면 아이가 풀어도 무대가 안 자란다. */
  useAppendixProgress();
  const [persona, setPersona] = useState<Persona>(DEFAULT_PERSONA);
  const [readAloudPage, setReadAloudPage] = useState<number | null>(null);
  const [readAloudPlaying, setReadAloudPlaying] = useState(false);
  /** 지금 펼쳐진 리프 — 하단 스트립이 «어디를 읽고 있나»를 이 값으로 그린다. */
  const [currentLeaf, setCurrentLeaf] = useState(0);
  const readAloudRef = useRef<ReadAloudHandle>(null);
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
  const vw = panelW ?? (typeof window !== "undefined" ? window.innerWidth : 1024);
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

  /**
   * 화면에 실제로 그려지는 책의 **가로 폭**. 하단 바가 이 폭에 맞춰야 스트립 15칸이 안 잘린다.
   * 🔴 `bookWidth`는 **리프 한 장**이다 — 데스크탑은 펼침이라 두 장이 선다. 한 번 `bookWidth`로
   *    묶었다가 스트립이 576px에 갇혀 부록 칸이 잘렸다(실측 2026-09-04).
   */
  const spreadPx = mobileSpread ? bookWidth : bookWidth * 2;

  const shell = bookShellCopy(lang);
  /**
   * 리프 인덱스 ↔ 스토리 쪽(표지 0 · 본문 1..N · 부록 N+1..). **본편과 같은 함수**를 쓴다 —
   * 여기서 직접 계산하면 폰(단면)과 데스크탑(펼침)의 오프셋이 두 벌이 된다.
   */
  const totalFlipPages = computeTotalFlipPages(
    appendixWords ? STORYBOOK_PAGE_COUNT + APPENDIX_PAGE_COUNT : STORYBOOK_PAGE_COUNT,
    mobileSpread,
  );
  const readStoryPage = flipIndexToStoryPage(currentLeaf, totalFlipPages, mobileSpread);
  /** 부록 쪽에서는 낭독을 잠근다 — 누르면 활동이 사라진다(본편과 같은 규칙). */
  const inAppendix = !!appendixWords && readStoryPage >= appendixEntryPage(STORYBOOK_PAGE_COUNT);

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
        /* 스트립이 «지금 어디»를 그리려면 넘김을 들어야 한다 — 화살표·스트립 탭·스와이프·
           낭독 따라가기가 전부 이 한 곳으로 모인다. */
        onFlip={(e: { data: number }) => setCurrentLeaf(e.data)}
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

      {/*
        하단 바 — 🔴 **본편(`PreviewStory`)과 같은 물건이어야 한다**(편집장 2026-09-04
        「우리 실제 동화책에서 바 있는 것처럼 하단에, 그건 다 동일해야 해」).
        구성도 순서도 같다: 위에 `PageStrip`(쪽 칸 + 부록 칸), 아래에 이전 · 읽어주기 ·
        목소리 · 다음.

        빠진 것은 둘뿐이고 둘 다 **이 화면에 존재할 수 없는 것**이다:
          · 해금 CTA — 완본이라 잠긴 쪽이 0이다(결정 1-A)
          · 가로 폰의 「도구 숨기기」 — 팝업은 그 자체가 접었다 펴는 층이라 층이 둘이 된다

        🔴 `ReadAloudPlayer`는 **하나만** 마운트한다 — 인스턴스마다 `<audio>`가 따로라
           둘이면 목소리가 겹친다(DESIGN.md §8.3의 실사고).
      */}
      {/* 🔴 폭은 **책과 같다.** 560px로 묶어 두었더니 스트립 15칸(표지+본문 10+부록 4)이
          그 안에 안 들어가 **부록 칸이 잘렸다**(실측 2026-09-04) — 부록이 있다는 사실 자체가
          스트립의 몫인데 그게 안 보이면 바를 단 이유가 없다. 폰에서는 책이 좁으므로 같이 좁아진다. */}
      <div className="mt-4 flex w-full flex-col gap-3" style={{ maxWidth: spreadPx }}>
        <PageStrip
          currentPage={readStoryPage}
          storyPageCount={STORYBOOK_PAGE_COUNT}
          freePreviewPages={FREE_PREVIEW_PAGES}
          /* 완본 — 잠긴 칸이 없으므로 스트립이 전 칸을 펼쳐 놓는다. */
          hasPaid
          pages={book.pages}
          coverImageUrl={book.coverImageUrl}
          appendixCount={appendixWords ? APPENDIX_PAGE_COUNT : 0}
          appendixEntry={appendixWords ? appendixEntryPage(STORYBOOK_PAGE_COUNT) : undefined}
          onJump={goToPage}
        />

        <div className="flex items-center gap-2.5 sm:gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => flip("prev")}
            disabled={currentLeaf === 0}
            aria-label={lang === "en" ? "Previous page" : "이전 페이지"}
            className="h-[52px] w-[52px] shrink-0 rounded-full bg-card shadow-md touch-target-lg"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="flex min-w-0 flex-[2] items-center gap-2">
            <ReadAloudPlayer
              ref={readAloudRef}
              storyId={`sample-${book.id}`}
              pages={ttsPages}
              persona={persona}
              language={lang}
              onPageChange={(n) => {
                setReadAloudPage(n);
                /* 읽는 쪽으로 책이 따라간다 — 본편과 같다. 폰(단면)과 데스크탑(펼침)의
                   리프 환산이 다르므로 `mobileSpread`를 넘긴다. */
                flipRef.current?.pageFlip?.()?.turnToPage(storyPageToFlipIndex(n, mobileSpread));
              }}
              onPlayingChange={(playing) => {
                setReadAloudPlaying(playing);
                if (!playing) setReadAloudPage(null);
              }}
              variant="hero"
              size="lg"
              fullWidth
              playLabel={shell.readAloud}
              pauseLabel={shell.pauseShort}
              loadingLabel={shell.gettingReady}
              /* 부록 리프에서는 잠근다 — 누르면 활동이 사라진다(본편과 같은 이유). */
              disabled={inAppendix}
              className="h-[52px] rounded-full shadow-[0_6px_16px_hsl(var(--primary)/.4)]"
            />
            {/* 🔴 `compact`를 쓰지 않는다 — 스피커 아이콘 하나로 접으면 **목소리를 고를 수 있다는
                사실 자체가 안 보인다**(편집장 2026-09-04 「읽어주기 목소리 왜 5개 다 없어?」).
                다섯은 처음부터 팝오버 안에 있었는데 그 문이 음소거 버튼처럼 읽혔다.
                본편과 같은 알약(현재 목소리 이름 + 꺾쇠)으로 되돌린다. */}
            <PersonaPicker selected={persona} onSelect={setPersona} language={lang} />
          </div>
          <Button
            size="icon"
            onClick={() => flip("next")}
            disabled={currentLeaf >= totalFlipPages - 1}
            aria-label={lang === "en" ? "Next page" : "다음 페이지"}
            className="h-[52px] w-[52px] shrink-0 rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_hsl(var(--primary)/.5)] touch-target-lg"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
