import { forwardRef, type ReactElement, type ReactNode } from "react";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import type { AppendixWordSet, WordEntry } from "@/lib/appendix/appendixTypes";
import { APPENDIX_SLOTS } from "@/lib/appendix/appendixJourney";
import { buildListenQuestions } from "@/lib/appendix/appendixQuestions";
import { ListenAndFind } from "./ListenAndFind";
import { AppendixStage } from "./AppendixStage";
import { AppendixSlotPage } from "./AppendixSlotPage";
import { AppendixMap } from "./AppendixMap";
import { AppendixLockedCard } from "./AppendixLockedCard";
import { WordWalkIn } from "./WordWalkIn";
import { narrationFor } from "@/lib/appendix/appendixJourney";
import { useState } from "react";
import { ParentTalkCard } from "./ParentTalkCard";
import { SyllableStack } from "./SyllableStack";
import { WordPaint } from "./WordPaint";
import { isSlotUnlocked, stageGrowth } from "@/lib/appendix/appendixAccess";

import { getAppendixProgress, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { isRoomyPage } from "@/lib/appendix/pageSize";
import { cn } from "@/lib/utils";
import { PAGE_SHELL } from "@/components/book/BookPages";

export interface BuildAppendixLeavesArgs {
  /** 낱말 5개 세트 — 문항 생성에 필요해서 배열이 아니라 세트를 받는다. */
  wordSet: AppendixWordSet;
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
   * 낱말놀이 1번이 시작되는 **스토리 페이지**(= 본문 쪽수 + 1). 레일이 슬롯 → 쪽으로
   * 환산할 때 쓴다 — 읽기 위치 바가 쓰는 것과 **같은 식**이다(`pageStrip.ts`:
   * `entry + s - 1`). 상수를 부록 코드에 박지 않는다(스펙 S11).
   * 없으면 레일은 종전처럼 진행 표시로만 남는다.
   */
  appendixEntry?: number;
  /**
   * 레일의 **잠긴** 칸을 눌렀을 때.
   *
   * ⚠️ `onPayClick`이 아니다 — [결정 A-1 · 2026-08-04] 잠긴 낱말놀이 칸은 결제 시트를 곧장
   *    열지 않고 **무엇이 잠겼는지 먼저 말한다**. 읽기 위치 바의 잠긴 칸(`onLockedAppendix`)이
   *    이미 그렇게 동작하고, 레일은 그것과 **같은 성격의 이동 수단**이라 같아야 한다.
   *    (브라우저 실측 2026-08-05: 처음엔 `onPayClick`으로 배선했더니 로그인 화면으로 튀었다.)
   */
  onLockedSlot?: () => void;
  /**
   * 아직 안 열린 **본문** 쪽수 — 잠금 카드 문구가 "책이랑 같이"를 수량으로 말하는 근거.
   * 상수를 여기서 읽지 않는다(부록 코드에 본문 쪽수 하드코딩 0건 · 스펙 S11).
   */
  lockedPageCount?: number;
  /**
   * 지금 **펼쳐져 있는** 부록 슬롯(1~5). 아니면 null.
   *
   * 🔴 이게 없으면 부록 음성이 책 진입에서 한꺼번에 터진다 — react-pageflip이 모든 리프를
   *    DOM에 상주시키므로 활동은 아이가 부록을 열지 않아도 마운트돼 있다. 상세 =
   *    `ListenAndFind`의 `active` 주석(실측 2026-08-05: 조작 0회에 generate-tts 30건).
   */
  activeSlot?: number | null;
  /**
   * 책 문장 TTS의 스토리 스코프(슬롯 1 "듣고 찾기"가 문장을 읽어준다 · 2026-08-06).
   *
   * ⚠️ **childName이 빠지면 안 된다.** 작가(아이)는 본문에 안 나오지만(ADR-0027) **주인공
   *    이름은 아이가 자유 입력**이라 제 이름을 붙인 책의 문장엔 실명이 실린다. generate-tts는
   *    `childName`으로 그 문장을 전역 `q9/`가 아니라 `{storyId}/` 스코프에 떨어뜨린다
   *    (보안 8단계 P0-4 — membership oracle·삭제권). 못 넘기면 컴포넌트가 문장 단서 자체를
   *    포기하고 낱말 단서로 물러선다(새는 것보다 낫다). 상세 = `appendixAudio.ts` 주석.
   */
  tts?: { storyId?: string | null; childName?: string | null };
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
 * 슬롯 → 단서 종류. **카드는 같아도 단서가 다르면 다른 활동이다** — 같은 화면을 세 번
 * 반복하면 아이가 슬롯 2에서 지루해한다(결정 브리프의 반증 시나리오).
 *
 * 3(짝꿍)·5(부모)는 여기 없다 — 단서가 아니라 다른 활동이다.
 * ✅ 활동 ④(짝꿍말 찾기)는 **되살아났다**(2026-08-04). 폐기 사유였던 "세트 안에 짝꿍이 없다"는
 *    8경로만 있던 시점 실측이고, 6테마 저작 뒤 48경로 중 31경로에서 성립한다 → 슬롯 3.
 */
const ACTIVITY_CLUE: Record<number, "sentence" | "word" | "gloss" | undefined> = {
  /**
   * 🔴 슬롯 1의 단서가 낱말 → **책 문장**이 됐다(편집장 2026-08-06 "문장이 나와서 듣고
   *    찾는 식이어야 한다"). 낱말만 들려주고 낱말 카드를 고르게 하면 다른 슬롯과 같은 화면이
   *    반복된다 — 문장을 들려주고 "그 안에 나온 낱말"을 찾게 하면 슬롯 1만의 일이 생기고,
   *    "네 책에서 낱말이 걸어 나왔어요"라는 서사가 처음부터 소리로 실행된다.
   *    문장이 없거나(pages 미제공) TTS 스코프가 없으면 컴포넌트가 낱말 단서로 물러선다.
   *
   * 슬롯 4는 이 표에서 **빠졌다**(편집장 결정 1-D · 2026-08-06) — 첫소리(onset) 3지선다가
   * "같은 화면 세 번째 반복"으로 반려되고 `WordPaint`(낱말 쓰기)가 그 자리에 선다.
   */
  1: "sentence",
  2: "gloss",  // 의미 — 뜻을 먼저 들려주고 묻는다(teach→test)
};

/**
 * 슬롯 활동 — 끝내면 **그 자리에서** 지도가 나타난다(§7.2 ②).
 * 처음부터 보여주면 목차(정보)고, 낱말이 심긴 뒤에 나타나면 욕망이다.
 */
/**
 * ① **낱말이 책에서 걸어 나온다** — 부록 1장을 처음 펼친 순간 딱 한 번.
 *
 * 책 한 권에 한 번만 뜨게 세션에 기록한다. 넘겨 올 때마다 나오면 그때부터는 연출이 아니라
 * 방해다. 키에 작가 이름을 넣는 이유: 같은 세션에서 다른 책을 열면 그 책에서는 다시 봐야 한다.
 */
function walkInSeen(key: string): boolean {
  try { return sessionStorage.getItem(`lt-apx-walkin-${key}`) === "1"; } catch { return true; }
}
function markWalkInSeen(key: string): void {
  try { sessionStorage.setItem(`lt-apx-walkin-${key}`, "1"); } catch { /* 사파리 프라이빗 등 — 연출 한 번 더 나올 뿐 */ }
}

function SlotActivity({ slot, hasPaid, onPayClick, active, walkIn, onSlotSelect, words, children }: {
  slot: number;
  hasPaid: boolean;
  onPayClick: () => void;
  /** 지금 펼쳐져 있는 장인가 — 진입 연출 시작 허가(자동재생 허가는 각 활동이 따로 받는다). */
  active: boolean;
  /** 진입 연출을 띄울 자리(슬롯 1에만 온다). `null`이면 연출 없음. */
  walkIn: { key: string; narration: string } | null;
  /** 완료 지도(로드맵)가 열린 다른 장으로 이동할 길 — 레일과 같은 환산을 받는다. */
  onSlotSelect?: (slot: number) => void;
  /** 진입 연출(WordWalkIn)이 세울 낱말들. */
  words: readonly WordEntry[];
  /** 그 장의 활동 — 슬롯 1·2 = ListenAndFind, 슬롯 4 = WordPaint(결정 1-D · 2026-08-06). */
  children: ReactNode;
}) {
  const progress = useAppendixProgress();
  const done = progress.solvedSlots.includes(slot);
  // 연출은 **펼친 뒤에** 시작한다 — 안 보이는 리프에서 타이머가 돌면 아이가 오기 전에 끝난다.
  const [introDone, setIntroDone] = useState(() => !walkIn || walkInSeen(walkIn.key));
  const showIntro = !!walkIn && active && !introDone && !done;
  // 완주하면 활동을 **교체**한다 — 둘을 쌓으면 페이지 높이를 넘어 하단 컨트롤을 덮는다
  // (브라우저 실측 2026-08-04). 다 푼 활동을 계속 두는 것도 의미가 없다.
  return (
    <div className="relative flex h-full min-h-0 flex-col gap-3 overflow-y-auto">
      {showIntro && (
        <WordWalkIn
          words={words}
          narration={walkIn.narration}
          onDone={() => { setIntroDone(true); markWalkInSeen(walkIn.key); }}
        />
      )}
      {done ? (
        <>
          <p className="text-sm font-semibold text-primary">다섯 낱말을 다 했어요!</p>
          <AppendixMap slots={APPENDIX_SLOTS} solvedSlots={progress.solvedSlots}
            hasPaid={hasPaid} onPayClick={onPayClick}
            onSlotSelect={onSlotSelect} currentSlot={slot} />
        </>
      ) : children}
    </div>
  );
}

export function buildAppendixLeaves({
  wordSet, authorName, mobileSpread, pageSide, hasPaid, onPayClick, storyPages, onGoToPage,
  appendixEntry, onLockedSlot, activeSlot = null, lockedPageCount = 0, tts,
}: BuildAppendixLeavesArgs): ReactElement[] {
  const words = wordSet.all;
  if (words.length === 0) return [];
  const roomy = isRoomyPage(pageSide);
  /** 잠긴 장이 몇 개인가 — CTA 문구가 "낱말놀이 N개 열기"로 구체적이려면 필요하다. */
  const lockedSlotCount = APPENDIX_SLOTS.filter((s) => !isSlotUnlocked(s.index, hasPaid)).length;
  /* 슬롯 → 쪽 환산 — 레일과 완료 로드맵이 **같은 식**을 쓴다(두 벌이면 어긋난다). */
  const slotNav = onGoToPage && appendixEntry !== undefined
    ? (target: number) => onGoToPage(appendixEntry + target - 1)
    : undefined;
  return APPENDIX_SLOTS.flatMap((slot) => {
    // 낱말은 슬롯을 지날수록 자란다 — 슬롯 번호가 곧 성장 단계다(스펙 §4.1).
    const stage = (
      <AppendixStage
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
        onLockedSelect={onLockedSlot}
      />
    );
    const page = (
      <AppendixSlotPage key={`apx-slot-${slot.index}`} slot={slot} authorName={authorName} roomy={roomy}
        /* 폰은 위 래퍼가 종이를 두른다 — 겹치지 않게 여기서는 뺀다. */
        withShell={!mobileSpread}>
        {/*
          🔴 **잠금 판정이 맨 앞이다**(2026-08-05 · 실측 RC-2).
             종전엔 `ACTIVITY_CLUE[slot]` 분기가 먼저였다. 슬롯 1·2·4가 전부 그 표에 있으므로
             **미결제인데 활동 셋이 그대로 렌더**됐다 — 스트립은 "🔒 4"라고 말하는데 실제로는
             3개가 열려 있었다(브라우저 실측: 미결제 화면에 스피커 버튼 3개). 스펙 D8은
             무료 = 슬롯 1 하나이고, 편집장 확정(2026-08-05)도 같다.
             잠긴 장은 이제 활동이 아니라 **무엇이 잠겼는지 보여주는 CTA 카드**가 선다.

          그 아래는 종전 그대로 — 1·2·4 = 단서만 다른 듣고-찾기 · 3 = 글자 쌓기 · 5 = 부모 카드.
          `null`은 **자식 자리**라 안전하다 — react-pageflip이 크래시하는 건 리프 배열의 falsy다.
        */}
        {!isSlotUnlocked(slot.index, hasPaid) ? (
          <AppendixLockedCard slot={slot} words={words} lockedCount={lockedSlotCount}
            lockedPageCount={lockedPageCount} onPayClick={onPayClick} roomy={roomy} />
        ) : ACTIVITY_CLUE[slot.index] ? (
          <SlotActivity slot={slot.index} hasPaid={hasPaid} onPayClick={onPayClick}
            active={activeSlot === slot.index} onSlotSelect={slotNav} words={words}
            /* ① 진입 연출은 슬롯 1에만 — 부록의 첫 문장을 화면이 실행하는 자리다. */
            walkIn={slot.index === 1 ? { key: `${authorName}/${words[0]?.id ?? "x"}`, narration: narrationFor(slot, authorName) } : null}>
            {/* ⚠️ 문항은 **슬롯마다 따로** 만든다 — 한 배열을 공유하면 정답 자리가 겹쳐
               아이가 소리를 안 듣고 통과한다(`buildListenQuestions` 주석).
               슬롯 1은 문장을 **단서로 읽어주고**, 슬롯 2는 맞힌 순간 그 문장에 **빈칸**을 판다. */}
            <ListenAndFind questions={buildListenQuestions(wordSet, slot.index)}
              clue={ACTIVITY_CLUE[slot.index]!} slotIndex={slot.index}
              pages={storyPages} roomy={roomy} active={activeSlot === slot.index} tts={tts} />
          </SlotActivity>
        ) : slot.index === 4 ? (
          /*
           * 슬롯 4 — **낱말 쓰기**(칠해서 깨우기). 편집장 결정 1-D(2026-08-06, 결정 브리프).
           * "기억하기"(첫소리 3지선다)는 같은 화면 세 번째 반복 + 교육 정체 불명으로 반려됐다.
           * 감정 5줄·수치 기준 = `WordPaint` 머리 주석.
           */
          <SlotActivity slot={slot.index} hasPaid={hasPaid} onPayClick={onPayClick}
            active={activeSlot === slot.index} onSlotSelect={slotNav} words={words} walkIn={null}>
            <WordPaint words={words} slotIndex={slot.index} roomy={roomy} active={activeSlot === slot.index} />
          </SlotActivity>
        ) : slot.index === 5 ? (
          <ParentTalkCard words={words} authorName={authorName} roomy={roomy}
            pages={storyPages ?? []} onGoToPage={onGoToPage} />
        ) : (
          /*
           * 슬롯 3 — **글자 쌓기**(편집장 판정 2026-08-04, `game-design` 스킬 게이트 통과).
           * 음절 조각을 앞에서부터 차례로 탭해 낱말을 세운다. 틀려도 벌이 없다(흔들림만).
           *
           * ⚠️ 폴백이 없다 — U9(경로당 3음절+ 3개)가 **48경로 전부**에서 판을 보장한다
           *    (`syllableStack.test.ts`가 그걸 잡는다). 짝꿍 찾기는 31/48이라 폴백이 필요했지만
           *    이건 아니다.
           */
          <SyllableStack wordSet={wordSet} seed={`${authorName}/${slot.index}`} slotIndex={slot.index} />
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
