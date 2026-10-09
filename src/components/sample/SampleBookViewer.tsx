/**
 * SampleBookViewer — 랜딩 팝업 **안**의 동화책. 표지 → 본문 10쪽 → 뒤 4장 → 뒤표지.
 *
 * spec: docs/superpowers/specs/2026-09-04-landing-sample-book-popup.md (Phase 2)
 *       docs/superpowers/specs/2026-10-01-book-talk-pages-design.md §13.1 (뒤 4장의 구성·순서)
 *
 * ## 뒤 4장은 본편과 **같은 갈래**를 탄다 (`VITE_BOOK_TALK`)
 * OFF = 낱말놀이 4칸(종전) · ON = **속마음 질문 2 → 낱말놀이 2**(§13.1 순서). 갈라 두면 랜딩이
 * 자기모순이 된다 — 바로 위 헤드라인·시연·결제 시트가 전부 「속마음 질문 2 + 낱말놀이 2」를
 * 말하는데 방문자가 열어 본 책은 「낱말놀이 1/4 … 4/4」라, 증거로 신뢰를 만드는 섹션이
 * 신뢰를 깎는다(최종 전수 검수 Important ⑤ · 2026-10-01).
 *
 * ⚠️ **저작이 있는 샘플에서만 갈린다.** `resolveTalkBook`이 그 책 산문과 인용문을 대조해
 *    고르므로(분기 A/B를 FE가 모르는 것은 본편과 같은 사정), 아직 저작 안 된 샘플은 ON에서도
 *    종전 4칸 그대로다 — fail-closed. 2026-10-02 **마법 8권 저작 완료** 이후: 한국어 샘플
 *    `magic-s3B`(「성 꼭대기의 아기 별」, 랜딩 대표 책)·`magic-s0B`(「꼬마 요정을 웃게 할 수
 *    있을까?」) 둘 다 **갈린다** · `adventure-s3B`는 영어 책이라 §9로 **토론 숨김**.
 *    남은 fail-closed 경로(인용문 열쇠가 없는 권)는 `sampleBookTalk.test.tsx`가 잠근다.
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
 * `hasPaid` = true. 뒤 4장이 전부 열려 있고 잠금 카드·결제 CTA가 없다. 샘플의 주인공은
 * 남의 아이라, 우리가 파는 값(내 아이 이름·얼굴·선택)은 어차피 샘플로 줄 수 없다.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import HTMLFlipBook from "react-pageflip";
import { ChevronLeft, ChevronRight, MessageCircleHeart, RotateCcw } from "lucide-react";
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
import { buildTalkLeaves } from "@/components/talk/talkPages";
import { isBookTalkEnabled } from "@/lib/bookTalkFlag";
import { resolveTalkBook } from "@/lib/talk/resolveTalkBook";
import { TALK_BOOKS_EN } from "@/content/talk/en";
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
import { STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK, FREE_PREVIEW_PAGES } from "@/lib/storyConstants";
import {
  storyPageToFlipIndex,
  flipIndexToStoryPage,
  computeTotalFlipPages,
} from "@/lib/previewFlipIndex";
import type { SampleBook } from "@/lib/sampleBooks";
import { trackFunnel } from "@/lib/funnelClient";

/** `panelH`를 못 받았을 때 쓰는 팝업 헤더 높이(h-14). */
const HEADER_PX = 56;
/** 폰 경로에서 읽기 컨트롤이 먹는 세로(넘김 44 + 읽어주기 48 + 여백). */
const MOBILE_CONTROLS_PX = 116;
/** 쪽 칸 줄을 걷은 폰의 컨트롤 몫 — 버튼 52 + 위 간격(mt-4) 16. 실제 그려지는 값과 같아야 한다. */
const PHONE_CONTROLS_PX = 68;
/** 이 거리(px) 이상 가로로 밀면 넘긴다 — 세로 이동보다 커야 한다(글 칸 세로 스크롤과 안 겹치게). */
const SWIPE_MIN_PX = 40;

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

  /**
   * 속마음 질문 2문항 — **본편(`PreviewStory`)과 같은 쌍**을 쓴다(포크 금지, 이 파일 머리 계약).
   *
   * 🔴 `branch` 필드를 **쓰지 않는다**(샘플북의 `branch: number`는 시드 분기지 A/B 글자가
   *    아니다). 본편이 그렇듯 `resolveTalkBook`이 그 책 **산문과 인용문을 대조**해 48권 중
   *    하나를 고른다 — 테마·배경이 같은 후보 중 인용문이 전부 그 책 본문에 있는 하나다.
   *    못 맞추면 `null`이고 뒤 4장은 종전 낱말놀이 4칸 그대로다(fail-closed).
   * 🔴 영어 책은 토론을 **숨긴다**(스펙 §9) — `adventure-s3B`가 그 갈래다.
   *
   * ⚠️ 본편과 달리 **여기엔 로딩 상태가 없다.** 샘플북은 정적 테이블이라 `book.pages`가 처음부터
   *    열 쪽 전부다 → `talkBook`은 `book.id` 하나로 결정되고 렌더 중에 null↔책으로 뒤집히지
   *    않는다. 그래서 본편의 `flipRemountKey` talk 축에 해당하는 것이 필요 없다(아래 flipbook
   *    `key`에 이미 `book.id`가 들어 있어 책이 바뀌면 remount된다). 본편은 본문이 비동기로
   *    도착해 같은 책 안에서 값이 뒤집히기 때문에 그 축이 있었다.
   */
  const talkBook = useMemo(
    /* 🔴 영어 샘플(`adventure-s3B`)도 연다 — 저작이 48/48권이 된 2026-10-07부터.
       코퍼스를 책의 언어로 고르고, 없으면 `resolveTalkBook`이 null을 내 종전 낱말놀이 4장으로
       조용히 돌아간다(fail-closed). */
    () => (isBookTalkEnabled() ? resolveTalkBook(book, book.language === "en" ? TALK_BOOKS_EN : undefined) : null),
    [book],
  );
  /**
   * 뒤장의 **총수는 안 바뀐다**(`APPENDIX_PAGE_COUNT` = 4). 속마음 질문 2장이 뒤장 1·2를 받고
   * 낱말놀이가 3·4로 접힌다 — 그래서 `totalFlipPages`·플립 인덱스·스트립 칸 수가 그대로다.
   * 🔴 OFF 값은 **상수에서 읽는다**(본편과 같은 이유 — 숫자를 박으면 그 상수가 바뀌는 날
   *    OFF 경로만 조용히 어긋난다). ON 값도 `WORDPLAY_SLOTS_WITH_TALK`가 소비자 문구·랜딩
   *    시연과 같은 숫자를 보증한다.
   */
  const appendixSlotCount: 2 | 4 = talkBook ? WORDPLAY_SLOTS_WITH_TALK : APPENDIX_PAGE_COUNT;
  /** 속마음 질문 장수 — `items`가 2-튜플 타입이라 항상 2다(숫자를 박지 않고 데이터에서 읽는다). */
  const talkCount = talkBook ? talkBook.items.length : 0;
  /**
   * 🔴 **낱말놀이 1장이 서는 스토리 쪽** — 뒤장 진입 쪽과 **다른 값이다**(스펙 §13.1).
   * 뒤장 첫 쪽은 이제 속마음 질문 1장이고 낱말놀이는 그 뒤로 `talkCount`장 밀린다. 부록 레일의
   * 「N쪽 보기」가 이 값으로 슬롯→쪽을 환산한다 — 뒤장 첫 쪽을 그대로 주면 레일의 「1번」이
   * 속마음 질문으로 데려간다. OFF·영어 책은 `talkCount`가 0이라 **종전과 같은 값**이다.
   */
  const wordplayEntryPage = appendixEntryPage(STORYBOOK_PAGE_COUNT) + talkCount;
  /**
   * [2026-10-08 편집장 «모바일 데모 동화책에서 낱말 3·4 없애자»] 폰(단면)에서는 뒤장을 **속마음 질문 2장만** 세운다.
   * 랜딩이 파는 것은 속마음 질문이라, 폰의 좁은 화면에서 낱말놀이 2장은 끝을 흐린다. 데스크탑(펼침)은 그대로 4장.
   * 낱말이 없거나 속마음 질문이 없는 책은 종전 그대로다(빼면 뒤장이 0장이 된다).
   */
  /* [2026-10-09 편집장 «데스크탑 데모도 12로 — 낱말놀이 빼고»] 폰만이던 «속마음 질문 2장만»을 모든 판형으로 넓혔다.
     이름(`phoneTalkOnly`)은 diff를 작게 두려고 그대로 — 이제 «폰»이 아니라 «데모 전체»다. */
  const phoneTalkOnly = !!appendixWords && talkCount > 0;
  /** 뒤장 장수 — 속마음 질문만(2). 속마음 질문이 없는 책은 종전처럼 4(`APPENDIX_PAGE_COUNT`). */
  const backPageCount = phoneTalkOnly ? talkCount : APPENDIX_PAGE_COUNT;
  /**
   * [2026-10-09 편집장 «데모 쪽 번호는 1/10이 아니라 부록 속마음 2장까지 — 12»] 본문 쪽 아래 «n / N»의 N.
   * 이 화면이 실제로 넘겨 볼 수 있는 쪽 수 = 본문 10 + 뒤장(폰 = 속마음 질문 2 → **12**, 데스크탑 = 4 → 14).
   * 뒤장이 없는 책(낱말 없음)은 종전 10.
   */
  const readTotal = STORYBOOK_PAGE_COUNT + (appendixWords ? backPageCount : 0);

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
  /**
   * [2026-10-08 편집장 «폰 샘플 책 글이 잘 보이게»] 폰은 쪽 칸 줄(`PageStrip`)을 걷고 그 높이를 리프에 준다.
   * 그림은 1:1 그대로라(2026-09-04 판정) 늘어난 높이가 전부 본문 칸으로 간다. 넘기기는 아래 ‹ › 버튼이 진다.
   */
  const phoneNoStrip = mobileSpread && !tabletSingle;
  /* [2026-10-09 편집장 «폰은 동화책 글이 더 중요하다»] 「속마음 질문」 버튼은 새 줄을 만들지 않는다 —
     폰은 ‹ 읽어줄게 › 줄 안에, 데스크탑은 쪽 칸 줄 옆. 그래서 리프 높이에서 따로 빼는 몫이 없다. */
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
    bottomBarPx: phoneNoStrip ? PHONE_CONTROLS_PX : MOBILE_CONTROLS_PX,
    /* [2026-10-09 편집장 «폰에서 페이지 넘길 수도 없고 읽어주기도 안 보인다»] 폰 팝업 여백은 py-2(16)다.
       기본값(짧은 화면 16 · 보통 40)에 맡기면 인스타 인앱처럼 세로가 520 아래로 떨어질 때
       컨트롤 몫이 모자라 ‹ 읽어줄게 › 줄이 화면 밖으로 밀렸다(375×560 실측: 다음 버튼 아래끝 568). */
    ...(phoneNoStrip ? { mainPaddingPx: 16 } : {}),
    ...(tabletSingle ? { maxW: TABLET_LEAF_MAX_W } : {}),
  });
  const { pageW, pageH } = computeSquareFlipDims(vw, vh, false);
  /* ⚠️ 데스크탑 확대는 **크기에 배율을 곱한다.** CSS transform: scale은 레이아웃 박스를 그대로
     두므로 책이 팝업 밖으로 넘친다(`SharedStory`·`PreviewStory` 동일). */
  const bookWidth = mobileSpread ? spreadW : Math.round(pageW * DESKTOP_BOOK_SCALE);
  const bookHeight = mobileSpread ? spreadH : Math.round(pageH * DESKTOP_BOOK_SCALE);

  const swipeStart = useRef<{ x: number; y: number } | null>(null);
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
    appendixWords ? STORYBOOK_PAGE_COUNT + backPageCount : STORYBOOK_PAGE_COUNT,
    mobileSpread,
  );
  const readStoryPage = flipIndexToStoryPage(currentLeaf, totalFlipPages, mobileSpread);
  /**
   * 뒤장에서는 낭독을 잠근다 — 누르면 활동이 사라진다(본편과 같은 규칙).
   * ⚠️ 판정이 **뒤장 첫 쪽** 기준이라 속마음 질문 2장도 이미 포함된다(본편도 같다 — 그쪽
   *    `inAppendix`에 토론 쪽을 따로 더하지 않은 이유). 토론 지면엔 자기 「읽어줄게」가 있다.
   */
  const inAppendix = !!appendixWords && readStoryPage >= appendixEntryPage(STORYBOOK_PAGE_COUNT);

  /**
   * [2026-10-09 편집장 «데모에서 속마음 질문 페이지까지 가기 힘들다 — 버튼 하나로 책이 빠르게 넘어가듯이»]
   * 「속마음 질문 보기」 — 이 제품이 파는 것(책 끝의 속마음 질문)을 데모 첫 탭에 보이게 한다. 폰·데스크탑 둘 다.
   *
   * 🔴 넘김 애니메이션(780ms)을 열 번 잇지 않는다 — 8초가 걸린다. 대신 **즉시 넘김(`turnToPage`)을 60ms 간격으로**
   *    훑어 «책장이 촤라락 넘어가는» 인상을 주고, 마지막 한 장만 진짜 넘김으로 착지한다(`goToPage`와 같은 착지 문법 —
   *    `flip(page)`는 먼 거리에서 엉뚱한 쪽에 앉는다).
   */
  const talkEntryPage = appendixEntryPage(STORYBOOK_PAGE_COUNT);
  const canJumpToTalk = !!appendixWords && talkCount > 0;
  const [riffling, setRiffling] = useState(false);
  const riffleTimerRef = useRef<number | null>(null);
  useEffect(() => () => { if (riffleTimerRef.current !== null) window.clearTimeout(riffleTimerRef.current); }, []);
  const jumpToTalk = () => {
    const pf = flipRef.current?.pageFlip?.();
    if (!pf || riffling) return;
    /* 읽어주기 중이면 멈춘다 — 훑는 동안 목소리가 엉뚱한 쪽을 읽는다. */
    if (readAloudPlaying) readAloudRef.current?.toggle();
    const step = mobileSpread ? 1 : 2;
    const target = storyPageToFlipIndex(talkEntryPage, mobileSpread);
    const landing = Math.max(0, target - step);
    let i = pf.getCurrentPageIndex();
    if (i >= target) { goToPage(talkEntryPage); return; }
    setRiffling(true);
    const tick = () => {
      i = Math.min(landing, i + step);
      pf.turnToPage(i);
      if (i < landing) { riffleTimerRef.current = window.setTimeout(tick, 60); return; }
      riffleTimerRef.current = window.setTimeout(() => { pf.flipNext(); setRiffling(false); }, 60);
    };
    tick();
  };

  const ttsPages = useMemo(
    () => book.pages.map((p) => ({ number: p.number, content: p.content })),
    [book],
  );

  /* 「속마음 질문 보기 / 처음부터 보기」 — 폰은 컨트롤 위 한 줄, 데스크탑은 쪽 칸 줄 옆(새 줄을 만들면 팝업 밖으로 밀린다 — 1440×900 실측). */
  const jumpButton = (compact: boolean) => canJumpToTalk ? (
    <button
      type="button"
      onClick={() => {
        if (readStoryPage < talkEntryPage) { jumpToTalk(); return; }
        if (readAloudPlaying) readAloudRef.current?.toggle();
        flipRef.current?.pageFlip?.()?.turnToPage(0);
        setCurrentLeaf(0);
      }}
      disabled={riffling}
      className={compact
        /* 폰 — ‹ ▶ 엄마 [속마음 질문] › 한 줄 안의 알약. 높이는 옆 버튼들과 같은 52.
           📏 360px(갤럭시)에선 하트 아이콘을 숨기고 좌우를 좁혀야 › 와 안 겹친다(실측 21px 겹침). */
        ? "flex h-[52px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-primary/50 bg-card px-2.5 min-[380px]:px-3 text-sm font-bold text-primary shadow-sm disabled:opacity-60 [&>svg]:hidden min-[380px]:[&>svg]:block"
        : "mx-auto sm:mr-0 flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-primary/50 bg-card px-4 text-sm font-bold text-primary shadow-sm transition-colors hover:bg-primary/10 disabled:opacity-60"}
    >
      {readStoryPage < talkEntryPage ? <MessageCircleHeart aria-hidden className="h-4 w-4" /> : <RotateCcw aria-hidden className="h-4 w-4" />}
      {readStoryPage < talkEntryPage
        ? (lang === "en" ? (compact ? "Questions" : "Jump to the heart-to-heart questions") : (compact ? "속마음 질문" : "속마음 질문 보기"))
        : (lang === "en" ? (compact ? "Restart" : "Back to the start") : (compact ? "처음부터" : "처음부터 보기"))}
    </button>
  ) : null;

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
      <div
        style={{ height: bookHeight }}
        /* `book-night` = 데모 책 종이를 밤하늘로(index.css — 데모 한정, 본편 책은 낮 그대로). */
        className="book-night w-fit overflow-hidden"
        /* [2026-10-09 편집장 «폰에서 페이지를 못 넘긴다»] 폰은 `useMouseEvents=false`라 라이브러리 스와이프가 꺼져 있고,
           리프는 `useFlipIsolation`이 touchstart를 bubble 단계에서 막는다 → **capture**에서 받아 직접 넘긴다.
           세로 이동이 더 크면 글 칸 스크롤이니 넘기지 않는다. 데스크탑(펼침)은 종전 그대로 마우스로 넘긴다. */
        onTouchStartCapture={mobileSpread ? (e) => { const t = e.touches[0]; swipeStart.current = { x: t.clientX, y: t.clientY }; } : undefined}
        onTouchEndCapture={mobileSpread ? (e) => {
          const s0 = swipeStart.current; swipeStart.current = null;
          const t = e.changedTouches[0];
          if (!s0 || !t) return;
          const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
          if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.5) flip(dx < 0 ? "next" : "prev");
        } : undefined}
      >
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
        onFlip={(e: { data: number }) => {
          setCurrentLeaf(e.data);
          /* [2026-10-09 정합 감사] 세 번 넘겼다 = 데모를 «읽었다»(폰은 한 장씩, 펼침은 두 장씩). 세션 1회. */
          if (e.data >= (mobileSpread ? 3 : 6)) trackFunnel("demo_read");
        }}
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
            /* [2026-10-09 편집장 «첫 장 그림이 늘어져 보인다»] 폰 리프는 세로로 길어(약 370×520) 정사각 표지를
               꽉 채우면 1.4배 확대·잘림이 된다 → 폰은 그림을 정사각 그대로 두고 남는 세로를 흐린 같은 그림으로 채운다. */
            artFit={mobileSpread ? "square" : "cover"}
          />,
          /* [2026-10-09] 폰은 표지 다음 장이 편지 — 본편과 같은 순서(`MOBILE_LEAD_LEAVES`). */
          ...(mobileSpread
            ? [<LetterPage key="front-letter-m" theme={book.theme} authorName={book.authorName} language={lang} />]
            : []),
          ...book.pages.flatMap((p) =>
            mobileSpread
              ? [
                  <SpreadPage
                    key={`s-${p.number}`}
                    page={{ number: p.number, content: p.content, imageUrl: p.imageUrl }}
                    pageTotal={readTotal}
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
                    pageTotal={readTotal}
                    /* 조판이 이 값에 비례한다(`bookTypeScale.ts`) — 안 넘기면 글이 상자를 넘는다. */
                    leafPx={bookWidth}
                    language={lang}
                    isReadAloudHighlight={readAloudPlaying && readAloudPage === p.number}
                  />,
                ],
          ),
          /* 속마음 질문 2문항 — **뒤장의 맨 앞**, 본문 바로 뒤다(스펙 §13.1 · 본편과 같은 순서).
             ⚠️ **이 블록이 부록보다 위에 있는 것 자체가 순서다** — 두 블록을 맞바꾸면 쪽 번호
                (`wordplayEntryPage`·스트립 칸)와 리프 순서가 어긋나 방문자가 누른 칸이 아닌
                쪽으로 간다. 본편의 같은 계약은 `backMatterLeafCount.test.tsx`가 소스로 잠근다.
             ⚠️ react-pageflip 자식에 falsy 금지 → 부록과 같은 스프레드 꼴로 끼운다.
             🔴 조건이 `appendixWords && talkBook`인 이유는 본편과 같다 — 낱말이 없어 뒤장이 아예
                안 서는 책에 토론만 끼우면 리프는 섰는데 `totalFlipPages`가 안 늘어난다. */
          ...(appendixWords && talkBook
            ? buildTalkLeaves({
                lang: book.language,
                book: talkBook,
                /* 밀리가 부르는 이름은 **주인공**이다(저작 토큰 `{주인공}` — 작가 이름이 아니다). */
                heroName: book.heroName,
                mobileSpread,
                pageSide: leafShortSide(bookWidth, bookHeight),
                pages: book.pages,
                /* 부록과 **같은 스코프** — 샘플은 모든 방문자가 같은 키라 첫 사람 뒤로 캐시 적중. */
                tts: { storyId: `sample-${book.id}`, childName: book.authorName },
                /* 뒤장 통산 번호의 분자·분모. 앞에 선 뒤장 장수가 0이므로 1/4·2/4를 말한다. */
                backOffset: 0,
                backTotal: phoneTalkOnly ? talkCount : appendixSlotCount + talkCount,
              })
            : []),
          /* 낱말놀이 — 속마음 질문 **뒤**(ON) 또는 뒤장 전부(OFF). 완본이므로 `hasPaid`는 언제나
             true(잠금 카드·결제 CTA 없음). */
          ...(appendixWords && !phoneTalkOnly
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
                /* 🔴 레일의 슬롯→쪽 환산 기준 = **낱말놀이 1장의 쪽**(스트립에 넘기는 뒤장 첫
                   쪽과 다르다 — §13.1로 둘이 갈렸다). OFF는 `talkCount` 0이라 종전과 같은 값. */
                appendixEntry: wordplayEntryPage,
                lockedPageCount: 0,
                /* TTS 캐시 스코프 — 샘플 3권은 **모든 방문자가 같은 키**를 쓰므로 첫 사람 뒤로는 캐시 적중. */
                tts: { storyId: `sample-${book.id}`, childName: book.authorName },
                /* 몇 장을 세우나 — 속마음 질문이 붙으면 앞 2장으로 접힌다. OFF는 4(기본). */
                slotCount: appendixSlotCount,
                /* 쪽 마크를 뒤장 통산으로 민다(§13.3) — ON이면 3/4·4/4, OFF는 0·4라 종전과
                   byte-identical이다(`appendixMarkParity.test.tsx`가 그 자[尺]). */
                backOffset: talkCount,
                backTotal: appendixSlotCount + talkCount,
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
        {!phoneNoStrip && <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2"><PageStrip
          currentPage={readStoryPage}
          storyPageCount={STORYBOOK_PAGE_COUNT}
          freePreviewPages={FREE_PREVIEW_PAGES}
          /* 완본 — 잠긴 칸이 없으므로 스트립이 전 칸을 펼쳐 놓는다. */
          hasPaid
          pages={book.pages}
          coverImageUrl={book.coverImageUrl}
          /* 뒤장 칸 — ON이면 속마음 질문 2 + 낱말놀이 2, OFF면 낱말놀이 4. 합은 언제나 4다.
             🔴 `appendixEntry`에는 **뒤장 첫 쪽**을 넘긴다(위 부록 레일의 `wordplayEntryPage`와
                다른 값) — 낱말놀이 칸을 `+ talkCount`만큼 미는 것은 `buildStrip`의 일이다. */
          appendixCount={appendixWords && !phoneTalkOnly ? appendixSlotCount : 0}
          talkCount={appendixWords ? talkCount : 0}
          appendixEntry={appendixWords ? appendixEntryPage(STORYBOOK_PAGE_COUNT) : undefined}
          onJump={goToPage}
        />{jumpButton(false)}</div>}

        <div className={phoneNoStrip ? "flex items-center justify-between gap-1.5" : "flex items-center gap-2.5 sm:gap-3"}>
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
          {/* 폰은 이 묶음을 `contents`로 풀어 다섯 버튼(‹ ▶ 엄마 속마음 질문 ›)이 한 줄에서 **같은 간격**으로 나뉜다(편집장 «깔끔하게»). */}
          <div className={phoneNoStrip ? "contents" : "flex min-w-0 flex-[2] items-center gap-2"}>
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
              /* [2026-10-09 편집장 «폰은 읽어줄게를 작게 해서 그 줄에 속마음 질문을»] 폰은 ▶ 아이콘만. */
              iconOnly={phoneNoStrip && canJumpToTalk}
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
            {phoneNoStrip && jumpButton(true)}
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
