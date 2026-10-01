import { forwardRef, type ReactElement, type ReactNode } from "react";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import type { AppendixWordSet, WordEntry } from "@/lib/appendix/appendixTypes";
import { APPENDIX_SLOTS, appendixSlotsFor, type AppendixSlot } from "@/lib/appendix/appendixJourney";
import { buildListenQuestions } from "@/lib/appendix/appendixQuestions";
import { ListenAndFind } from "./ListenAndFind";
import { AppendixStage } from "./AppendixStage";
import { AppendixSlotPage } from "./AppendixSlotPage";
import { AppendixMap } from "./AppendixMap";
import { AppendixLockedCard } from "./AppendixLockedCard";
import { ParentTalkCard } from "./ParentTalkCard";
import { SyllableStack } from "./SyllableStack";
import { RhymeCollect } from "./RhymeCollect";
import { CollectedWords } from "./CollectedWords";
import { isSlotUnlocked, stageGrowth } from "@/lib/appendix/appendixAccess";

import { getAppendixProgress, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { isRoomyPage } from "@/lib/appendix/pageSize";
import { cn } from "@/lib/utils";
import { PAGE_SHELL } from "@/components/book/BookPages";

export interface BuildAppendixLeavesArgs {
  /** 낱말 5개 세트 — 문항 생성에 필요해서 배열이 아니라 세트를 받는다. */
  wordSet: AppendixWordSet;
  /**
   * 이 세트가 **실제로 어느 언어인가**(`appendixWordLanguage`). 책 언어가 아니다 —
   * 영어 책이어도 그 테마 영어 사전이 없으면 한국어 낱말로 떨어지므로, 화면은 «고른 언어»가
   * 아니라 «나온 언어»를 봐야 놀이와 낱말이 어긋나지 않는다.
   * 없으면 "ko" — 기존 호출부는 한 글자도 안 바뀐다.
   */
  wordLanguage?: "ko" | "en";
  authorName: string;
  mobileSpread: boolean;
  /**
   * 리프 한 변의 실제 px(`computeSquareFlipDims` × `DESKTOP_BOOK_SCALE`).
   *
   * ⚠️ **여백을 뷰포트로 나누면 안 된다.** 책 페이지 크기는 뷰포트가 아니라 저 함수가 정한다 —
   *    가로 폰(932×430)은 뷰포트가 932인데 페이지는 **264px**다. `sm:`(≥640) 같은 뷰포트
   *    분기를 쓰면 264px 페이지에 데스크탑 여백(48/64px)이 붙어 내용이 페이지 밖으로 나간다
   *    (실측 2026-08-04). 그래서 축을 **페이지 크기**로 바꿨다.
   *    덤: 하네스가 폰을 그릴 때도 같은 값을 넣으므로 **본 대로가 진짜다**(뷰포트 분기는
   *    데스크탑 창에서 QA하면 영영 거짓말을 한다).
   */
  pageSide: number;
  hasPaid: boolean;
  onPayClick: () => void;
  /** 슬롯 5(부모와)가 "나온 쪽"을 찾을 본문. 없으면 링크만 빠진다. */
  storyPages?: readonly { number: number; content?: string }[];
  onGoToPage?: (page: number) => void;
  /**
   * **낱말놀이 1번이 서는 스토리 페이지.** 레일·「N쪽 보기」가 슬롯 → 쪽으로 환산할 때 쓴다
   * (`entry + target - 1`). 상수를 부록 코드에 박지 않는다(스펙 S11).
   * 없으면 레일은 종전처럼 진행 표시로만 남는다.
   *
   * 🔴 **「뒤장 첫 쪽」이 아니다**(스펙 §13.1 이후). 속마음 질문 2장이 뒤장 앞에 서는 구성에서
   *    낱말놀이 1번은 `본문 쪽수 + 1 + 속마음 질문 장수`다 — 호출부가 그 값을 계산해 넘긴다
   *    (`PreviewStory.tsx`의 `wordplayEntryPage`). 뜻이 둘로 갈린 이름이라 호출부에서 뒤장
   *    첫 쪽을 그대로 주면 레일의 「2번」이 속마음 질문 2장으로 데려간다.
   *    토론이 없는 경로(플래그 OFF·샘플북)는 두 값이 같으므로 종전 호출이 그대로 맞다.
   */
  appendixEntry?: number;
  /*
   * 🔴 `onLockedSlot`은 **없앴다**(편집장 지시 2026-08-14 — 잠긴 낱말놀이 안내 팝업 폐지).
   *    레일의 잠긴 칸도 이제 `onGoToPage`로 **그 장에 간다** — 도착한 화면이 곧 CTA다.
   *    (브라우저 실측 2026-08-05: `onPayClick`으로 배선하면 로그인 화면으로 튄다 — 그 갈래는
   *     여전히 금지다. 이동은 언제나 `onGoToPage`.)
   */
  /**
   * 아직 안 열린 **본문** 쪽수 — 잠금 카드 문구가 "책이랑 같이"를 수량으로 말하는 근거.
   * 상수를 여기서 읽지 않는다(부록 코드에 본문 쪽수 하드코딩 0건 · 스펙 S11).
   */
  lockedPageCount?: number;
  /*
   * 🔴 `activeSlot`은 **없앴다**(2026-08-06). 그 인자는 "펼쳐진 장에서만 자동재생이 울리게"
   *    하는 게이트였는데, 이제 **자동재생 자체가 0**이다(편집장 지시 "소리는 버튼을 눌러야만").
   *    소리는 아이가 스피커나 카드를 누를 때만 나므로, 안 보이는 리프는 애초에 말할 일이 없다.
   *    회귀는 `appendixSilence.test.tsx`가 소스에서 자동재생 흔적을 찾아 막는다.
   */
  /**
   * 책 문장 TTS의 스토리 스코프(슬롯 1 "듣고 찾기"가 맞힌 순간 책 문장을 읽어준다 · 2026-08-06).
   *
   * ⚠️ **childName이 빠지면 안 된다.** 작가(아이)는 본문에 안 나오지만(ADR-0027) **주인공
   *    이름은 아이가 자유 입력**이라 제 이름을 붙인 책의 문장엔 실명이 실린다. generate-tts는
   *    `childName`으로 그 문장을 전역 `q9/`가 아니라 `{storyId}/` 스코프에 떨어뜨린다
   *    (보안 8단계 P0-4 — membership oracle·삭제권). 못 넘기면 컴포넌트가 문장 단서 자체를
   *    포기하고 낱말 단서로 물러선다(새는 것보다 낫다). 상세 = `appendixAudio.ts` 주석.
   */
  tts?: { storyId?: string | null; childName?: string | null };
  /**
   * 몇 장을 세우나. 「낱말놀이 2 → 토론 2」(VITE_BOOK_TALK)는 2, 종전은 4(기본).
   * 슬롯 3·4 분기는 그대로 둔다 — 플래그 OFF가 종전 그대로여야 한다.
   */
  slotCount?: 2 | 4;
  /**
   * **앞에 선 뒤장 장수** — 쪽 마크(`BackMatterMark`)의 번호를 뒤장 통산으로 만든다
   * (스펙 §13.3). 속마음 질문이 앞에 서는 구성은 2 → 낱말놀이가 **3/4·4/4**를 말한다.
   * 🔴 없으면 0 = 플래그 OFF = 종전 렌더 byte-identical(`appendixMarkParity.test.tsx`).
   */
  backOffset?: number;
  /** 뒤장 전체 장수(쪽 마크의 분모). 없으면 낱말놀이 장수 — OFF는 그 둘이 같은 값이다. */
  backTotal?: number;
}

/**
 * 부록 리프 배열.
 *
 * 데스크탑은 본문 1페이지 = 2리프이므로 부록도 그대로 따른다 —
 * **왼쪽 = 무대, 오른쪽 = 그 슬롯**. 그래서 무대가 슬롯을 넘겨도 계속 곁에 있다(스펙 §4.3).
 * 모바일은 한 리프에 무대와 슬롯을 세로로 담는다.
 *
 * ⚠️ 낱말이 없으면 **빈 배열**을 낸다 — 빈 부록을 그리면 무엇이 잘못됐는지 안 보인다.
 * ⚠️ 반환 배열에 falsy가 섞이면 react-pageflip이 `cloneElement(null)`로 크래시한다.
 */
/**
 * 슬롯 → 단서 종류. **카드는 같아도 단서가 다르면 다른 활동이다.**
 *
 * 3(글자 쌓기)·4(질문하기)는 여기 없다 — 단서가 아니라 다른 활동이다.
 */
const ACTIVITY_CLUE: Record<number, "word" | "gloss" | undefined> = {
  /**
   * 🔴 슬롯 1의 단서가 **다시 낱말**이다(편집장 지시 2026-08-06 — 하루 만의 반전).
   *
   *    어제는 책 문장을 단서로 읽어주고 그 안의 낱말을 찾게 했는데, 편집장 판정은
   *    **"버튼을 누르면 낱말을 읽어주고, 카드를 누르면 그 책 문장을 읽어준다"** 이다.
   *    즉 문장은 **단서가 아니라 보상**으로 자리를 옮겼다. 그래야
   *      ① 버튼이 무엇을 하는지가 한 낱말로 분명해지고("성벽"),
   *      ② 맞힌 뒤에 "네 책에 이렇게 나왔어"라는 증거가 소리로 온다.
   *    뜻풀이는 이 장에서 **아예 나오지 않는다** — 그건 슬롯 2의 일이다.
   */
  1: "word",
  2: "gloss",  // 의미 — 뜻을 먼저 들려주고 **그림으로** 고르게 한다(결정 2-A)
};

/**
 * 슬롯 활동 — 끝내면 **그 자리에서** 지도가 나타난다(§7.2 ②).
 * 처음부터 보여주면 목차(정보)고, 낱말이 심긴 뒤에 나타나면 욕망이다.
 *
 * 🔴 **진입 연출(`WordWalkIn`)을 뺐다**(편집장 지시 2026-08-06 — "부록이 혼자서 엄청 움직인다").
 *    부록 1장을 펼치면 낱말 다섯이 3초 동안 저 혼자 걸어 들어왔다. 아이가 아무것도 안 했는데
 *    화면이 움직이는 것을 이 개편에서 전부 없앤다(같은 판정으로 자동재생·맥동·반짝임도 나갔다).
 *    펼치면 **바로 활동**이다.
 */
function SlotActivity({ slot, hasPaid, onPayClick, onSlotSelect, roomy, words, slots, lang = "ko", children }: {
  slot: number;
  hasPaid: boolean;
  onPayClick: () => void;
  /** 완료 로드맵이 남는 세로를 여백·글자로 돌려받을지 — 페이지 한 변이 기준(`isRoomyPage`). */
  roomy: boolean;
  /** 완료 지도(로드맵)가 열린 다른 장으로 이동할 길 — 레일과 같은 환산을 받는다. */
  onSlotSelect?: (slot: number) => void;
  /** 완주 리캡(모은 다섯 줄)이 세울 낱말들 — 활동이 쓰던 것과 같은 다섯이다. */
  words?: readonly WordEntry[];
  /**
   * 완료 지도가 그릴 장 목록 — **낱말과 같은 언어**여야 한다.
   * 없으면 한국어(기존 호출부 불변).
   */
  slots?: readonly AppendixSlot[];
  /** 지도 문구의 언어 — 낱말과 같아야 한다. 없으면 "ko". */
  lang?: "ko" | "en";
  /** 그 장의 활동 — 슬롯 1·2 = ListenAndFind. */
  children: ReactNode;
}) {
  const progress = useAppendixProgress();
  const done = progress.solvedSlots.includes(slot);
  const five = (words ?? []).slice(0, 5);
  // 완주하면 활동을 **교체**한다 — 둘을 쌓으면 페이지 높이를 넘어 하단 컨트롤을 덮는다
  // (브라우저 실측 2026-08-04). 다 푼 활동을 계속 두는 것도 의미가 없다.
  return (
    /*
      🔴 **가로 스크롤바를 명시적으로 끈다**(편집장 보고 2026-08-14 — "1·2번에서 클릭하면
         하단과 오른쪽에 스크롤 라인이 생긴다").
         `overflow-y-auto`만 쓰면 CSS가 **가로도 `auto`로 강제**한다 — 한 축이 스크롤이면
         다른 축의 `visible`은 `auto`가 된다(CSS Overflow 3). 브라우저 실측으로 확인했다:
         클래스는 `overflow-y-auto` 하나인데 계산값이 `x=auto y=auto`였다. 그래서 가로로 1px만
         새어도 **아래쪽 바까지** 그려졌다. `overflow-x-hidden`을 명시하면 그 강제가 사라진다.
      ⚠️ 세로는 `auto`로 남긴다 — 자르면 넘칠 때 `다음` 버튼이 통째로 사라진다(폰에서 두 번 겪은
         사고). 넘침 자체는 위 `pop` 제거와 여백 축 정정(`pageSide`)이 줄인다.
    */
    <div className={cn("relative flex h-full min-h-0 flex-col overflow-x-hidden overflow-y-auto", roomy ? "gap-3" : "gap-1.5")}>
      {done ? (
        <>
          {/* 🔴 축하 한 줄(`다섯 낱말을 다 했어요!`)과 완주 리캡 줄은 **없앴다**(편집장 지시
                 2026-08-14 "이 글이랑 저기 사진 없애야 해"). 이 화면의 일은 **다음 장으로 보내는
                 것**인데, 그 위에 축하 문구와 방금 본 그림 다섯이 또 서서 지도를 아래로 밀고 있었다.
                 완주했다는 사실은 지도의 "방금 했어요" 칸이 이미 말한다. */}
          <AppendixMap slots={slots ?? APPENDIX_SLOTS} lang={lang} solvedSlots={progress.solvedSlots}
            hasPaid={hasPaid} roomy={roomy}
            onSlotSelect={onSlotSelect} currentSlot={slot} />
        </>
      ) : children}
    </div>
  );
}

export function buildAppendixLeaves({
  wordSet,
  wordLanguage = "ko", authorName, mobileSpread, pageSide, hasPaid, onPayClick, storyPages, onGoToPage,
  appendixEntry, lockedPageCount = 0, tts, slotCount = 4, backOffset = 0, backTotal,
}: BuildAppendixLeavesArgs): ReactElement[] {
  const words = wordSet.all;
  if (words.length === 0) return [];
  const roomy = isRoomyPage(pageSide);
  /*
    좁은 폰(320 뷰포트 = 304px 리프) 한 치수 더 — 371px용 밀도로는 슬롯 3 조각이 반토막,
    슬롯 4 팁이 잘렸다(신선한 눈 QA 실측 2026-08-07: 넘침 35px·20px). 안내문·틈을 접는
    narrow 축을 371px과 별도로 둔다 — 371은 오늘 자로 전 슬롯 넘침 0이라 건드리지 않는다.
  */
  const narrow = pageSide < 340;
  /** 잠긴 장이 몇 개인가 — CTA 문구가 "낱말놀이 N개 열기"로 구체적이려면 필요하다. */
  /* 장의 제목·서사가 낱말과 같은 언어여야 한다 — 낱말만 영어이고 안내가 한국어면 반쪽이다. */
  const slots = appendixSlotsFor(wordLanguage, slotCount);
  const lockedSlotCount = slots.filter((s) => !isSlotUnlocked(s.index, hasPaid)).length;
  /* 슬롯 → 쪽 환산 — 레일과 완료 로드맵이 **같은 식**을 쓴다(두 벌이면 어긋난다). */
  const slotNav = onGoToPage && appendixEntry !== undefined
    ? (target: number) => onGoToPage(appendixEntry + target - 1)
    : undefined;
  return slots.flatMap((slot) => {
    // 낱말은 슬롯을 지날수록 자란다 — 슬롯 번호가 곧 성장 단계다(스펙 §4.1).
    const stage = (
      <AppendixStage
        wordLanguage={wordLanguage}
        slotCount={slots.length}
        key={`apx-stage-${slot.index}`}
        words={words}
        // 레일과 삽화가 이 값을 따른다 — 장을 넘길 때마다 왼쪽 그림이 바뀐다.
        slot={slot.index}
        // ⚠️ 슬롯 번호가 아니라 **푼 만큼** — 페이지만 넘겨도 자라던 것을 교정(2d).
        //    무대가 곧 진행 표시라는 말(§4.1)이 참이려면 이래야 한다.
        grownUpTo={stageGrowth(getAppendixProgress().solvedSlots)}
        // 무대↔카드를 잇는다 — 슬롯 1에서만. 다른 슬롯은 활동이 없어 이을 것도 없다.
        linked={slot.index === 1}
        // 폰은 한 리프에 무대와 활동이 같이 들어간다 — 레일만 남긴다(아래 주석).
        compact={mobileSpread}
        /* 레일 = 부록 안의 이동 수단(`AppendixStage`의 `onSlotSelect` 주석).
           환산은 읽기 위치 바와 같은 식이라 두 곳이 어긋날 수 없다. */
        hasPaid={hasPaid}
        onSlotSelect={slotNav}
      />
    );
    const page = (
      <AppendixSlotPage key={`apx-slot-${slot.index}`} slot={slot} authorName={authorName} roomy={roomy} narrow={narrow} lang={wordLanguage}
        slotCount={slots.length}
        /* 쪽 마크의 번호·분모 — 뒤장 통산이다(§13.3). 둘 다 **호출부가 아는 구조**이고
           기본값(0 · slots.length)이 플래그 OFF의 종전 렌더를 그대로 낸다. */
        backOffset={backOffset}
        backTotal={backTotal}
        /* 폰은 위 래퍼가 종이를 두른다 — 겹치지 않게 여기서는 뺀다. */
        withShell={!mobileSpread}>
        {/*
          🔴 **잠금 판정이 맨 앞이다**(2026-08-05 · 실측 RC-2).
             종전엔 `ACTIVITY_CLUE[slot]` 분기가 먼저였다. 그 표에 든 슬롯이 전부
             **미결제인데 활동 그대로 렌더**됐다 — 스트립은 잠겼다고 말하는데 실제로는
             열려 있었다(브라우저 실측: 미결제 화면에 스피커 버튼 3개). 스펙 D8은
             무료 = 슬롯 1 하나이고, 편집장 확정(2026-08-05)도 같다.
             잠긴 장은 이제 활동이 아니라 **무엇이 잠겼는지 보여주는 CTA 카드**가 선다.

          그 아래 — 1·2 = 단서만 다른 듣고-찾기 · 3 = 글자 쌓기 · 4 = 질문하기(부모 카드).
          `null`은 **자식 자리**라 안전하다 — react-pageflip이 크래시하는 건 리프 배열의 falsy다.
        */}
        {!isSlotUnlocked(slot.index, hasPaid) ? (
          <AppendixLockedCard slot={slot} words={words} lockedCount={lockedSlotCount}
            lockedPageCount={lockedPageCount} onPayClick={onPayClick} roomy={roomy} lang={wordLanguage} />
        ) : ACTIVITY_CLUE[slot.index] ? (
          <SlotActivity slot={slot.index} hasPaid={hasPaid} onPayClick={onPayClick}
            onSlotSelect={slotNav} roomy={roomy} words={words} slots={slots} lang={wordLanguage}>
            {/* ⚠️ 문항은 **슬롯마다 따로** 만든다 — 한 배열을 공유하면 정답 자리가 겹쳐
               아이가 소리를 안 듣고 통과한다(`buildListenQuestions` 주석).
               슬롯 1은 낱말을 들려주고 맞히면 **책 문장**을 읽어주고, 슬롯 2는 뜻을 들려주고
               **그림으로만** 고르게 한다(편집장 결정 2-A · 2026-08-06). */}
            <ListenAndFind lang={wordLanguage} questions={buildListenQuestions(wordSet, slot.index)}
              clue={ACTIVITY_CLUE[slot.index]!} slotIndex={slot.index} slotCount={slots.length}
              pages={storyPages} roomy={roomy} narrow={narrow} tts={tts} />
          </SlotActivity>
        ) : slot.index === 4 ? (
          /*
           * 슬롯 4 — **질문하기**(집에서 찾아오기). 편집장 결정 2026-08-06.
           * 종전 슬롯 4 "낱말 쓰기"(WordPaint)는 폐지됐고, 질문하기가 5번에서 여기로 왔다.
           */
          <ParentTalkCard words={words} authorName={authorName} roomy={roomy} narrow={narrow} wordLanguage={wordLanguage}
            pages={storyPages ?? []} slotCount={slots.length} />
        ) : (
          /*
           * 슬롯 3 — **글자 쌓기**(편집장 판정 2026-08-04, `game-design` 스킬 게이트 통과).
           * 음절 조각을 앞에서부터 차례로 탭해 낱말을 세운다. 틀려도 벌이 없다(흔들림만).
           *
           * ⚠️ 폴백이 없다 — U9(경로당 3음절+ 3개)가 **48경로 전부**에서 판을 보장한다
           *    (`syllableStack.test.ts`가 그걸 잡는다). 짝꿍 찾기는 31/48이라 폴백이 필요했지만
           *    이건 아니다.
           */
          <SlotActivity slot={slot.index} hasPaid={hasPaid} onPayClick={onPayClick}
            onSlotSelect={slotNav} roomy={roomy} words={words} slots={slots} lang={wordLanguage}>
            {/*
              🔴 **영어 책은 운 모으기로 갈아 끼운다**(편집장 확정 2026-08-23).
              글자 쌓기는 한글이라 성립하는 놀이다 — 네모 한 칸이 곧 한 소리라 조각이 눈에
              보인다. 영어엔 그 단위가 없어서 그 자리에 **운**이 들어간다(`RhymeCollect`).
              ⚠️ 판정은 `wordLanguage`가 한다 — «영어를 골랐다»가 아니라 «영어 낱말이 실제로
                 있다»를 묻는다(미저작 테마는 한국어 사전으로 떨어지므로 글자 쌓기가 맞다).
            */}
            {wordLanguage === "en"
              ? <RhymeCollect wordSet={wordSet} seed={`${authorName}/${slot.index}`}
                  slotIndex={slot.index} roomy={roomy} narrow={narrow} />
              : <SyllableStack wordSet={wordSet} seed={`${authorName}/${slot.index}`}
                  slotIndex={slot.index} roomy={roomy} narrow={narrow} lang={wordLanguage} />}
          </SlotActivity>
        )}
      </AppendixSlotPage>
    );
    if (!mobileSpread) return [stage, page];
    return [<MobileAppendixLeaf key={`apx-m-${slot.index}`} stage={stage} page={page} />];
  });
}

/**
 * 폰의 부록 리프 — **한 리프에 종이 한 장**(2026-08-05). 레일과 활동을 같이 담으므로 셸을
 * 여기서 두르고 `AppendixSlotPage`는 `withShell={false}`로 그 안에 얹는다 — 둘 다 두르면
 * 테두리·그림자가 두 겹이 된다.
 *
 * 컴포넌트로 뽑은 이유는 **훅**이다 — 이 셸도 눌림을 플립북에서 격리해야 하는데
 * (`useFlipIsolation`), `buildAppendixLeaves`는 훅을 부를 수 없는 평범한 함수다.
 * 리프 루트는 react-pageflip이 style을 덮어쓰므로 격리는 안쪽 셸에 건다.
 *
 * react-pageflip 계약: 리프 컴포넌트는 **forwardRef 필수**(`BookPages.tsx:11`).
 */
const MobileAppendixLeaf = forwardRef<HTMLDivElement, { stage: ReactElement; page: ReactElement }>(
  ({ stage, page }, ref) => {
    const leafRef = useFlipIsolation<HTMLDivElement>();
    return (
      <div ref={ref} className="book-page h-full font-sans">
        <div ref={leafRef} className={cn(PAGE_SHELL, "flex h-full flex-col")}>
          {/*
            ⚠️ 무대에 **높이를 주지 않는다** — 레일만 있으므로 제 높이만 쓰고 나머지는 활동이 갖는다.
               `h-[46%]`가 활동에 54%만 주던 것이 폰에서 +216~432px 넘치던 원인이다
               (실측 2026-08-04 · 아이폰 390). 삽화·낱말 무대는 `compact`가 접는다.
          */}
          <div className="shrink-0 px-5 pt-5">{stage}</div>
          <div className="min-h-0 flex-1">{page}</div>
        </div>
      </div>
    );
  },
);
MobileAppendixLeaf.displayName = "MobileAppendixLeaf";
