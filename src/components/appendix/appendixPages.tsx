import type { ReactElement } from "react";
import type { AppendixWordSet } from "@/lib/appendix/appendixTypes";
import { APPENDIX_SLOTS } from "@/lib/appendix/appendixJourney";
import { buildListenQuestions } from "@/lib/appendix/appendixQuestions";
import { ListenAndFind } from "./ListenAndFind";
import { AppendixStage } from "./AppendixStage";
import { AppendixSlotPage } from "./AppendixSlotPage";
import { AppendixMap } from "./AppendixMap";
import { ParentTalkCard } from "./ParentTalkCard";
import { PairFind } from "./PairFind";
import { isSlotUnlocked, stageGrowth } from "@/lib/appendix/appendixAccess";
import { partnerPairIn } from "@/lib/appendix/selectAppendixWords";
import { getAppendixProgress, useAppendixProgress } from "@/lib/appendix/appendixBus";

export interface BuildAppendixLeavesArgs {
  /** 낱말 5개 세트 — 문항 생성에 필요해서 배열이 아니라 세트를 받는다. */
  wordSet: AppendixWordSet;
  authorName: string;
  mobileSpread: boolean;
  hasPaid: boolean;
  onPayClick: () => void;
  /** 슬롯 5(부모와)가 "나온 쪽"을 찾을 본문. 없으면 링크만 빠진다. */
  storyPages?: readonly { number: number; content?: string }[];
  onGoToPage?: (page: number) => void;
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
const ACTIVITY_CLUE: Record<number, "word" | "gloss" | "onset" | undefined> = {
  1: "word",   // 만나기 — 낱말 소리를 듣고 찾는다
  2: "gloss",  // 의미 — 뜻을 먼저 들려주고 묻는다(teach→test)
  4: "onset",  // 인출 — 첫소리만 주고 떠올리게 한다(음운 변별 = 6세 급발달)
};

/**
 * 슬롯 활동 — 끝내면 **그 자리에서** 지도가 나타난다(§7.2 ②).
 * 처음부터 보여주면 목차(정보)고, 낱말이 심긴 뒤에 나타나면 욕망이다.
 */
function SlotActivity({ questions, slot, clue, hasPaid, onPayClick }: {
  questions: ReturnType<typeof buildListenQuestions>;
  slot: number;
  clue: "word" | "gloss" | "onset";
  hasPaid: boolean;
  onPayClick: () => void;
}) {
  const progress = useAppendixProgress();
  const done = progress.solvedSlots.includes(slot);
  // 완주하면 활동을 **교체**한다 — 둘을 쌓으면 페이지 높이를 넘어 하단 컨트롤을 덮는다
  // (브라우저 실측 2026-08-04). 다 푼 활동을 계속 두는 것도 의미가 없다.
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto">
      {done ? (
        <>
          <p className="text-sm font-semibold text-primary">다섯 낱말을 다 했어요!</p>
          <AppendixMap slots={APPENDIX_SLOTS} solvedSlots={progress.solvedSlots}
            hasPaid={hasPaid} onPayClick={onPayClick} />
        </>
      ) : (
        <ListenAndFind questions={questions} clue={clue} slotIndex={slot} />
      )}
    </div>
  );
}

export function buildAppendixLeaves({
  wordSet, authorName, mobileSpread, hasPaid, onPayClick, storyPages, onGoToPage,
}: BuildAppendixLeavesArgs): ReactElement[] {
  const words = wordSet.all;
  if (words.length === 0) return [];
  const listenQuestions = buildListenQuestions(wordSet);
  // 짝이 없으면 null — 슬롯 3이 안내 카드로 갈아끼운다(억지 짝은 활동의 전제를 거짓으로 만든다).
  const pair = partnerPairIn(wordSet);
  return APPENDIX_SLOTS.flatMap((slot) => {
    // 낱말은 슬롯을 지날수록 자란다 — 슬롯 번호가 곧 성장 단계다(스펙 §4.1).
    const stage = (
      <AppendixStage
        key={`apx-stage-${slot.index}`}
        words={words}
        // 레일과 삽화가 이 값을 따른다 — 장을 넘길 때마다 왼쪽 그림이 바뀐다.
        slot={slot.index}
        authorName={authorName}
        // ⚠️ 슬롯 번호가 아니라 **푼 만큼** — 페이지만 넘겨도 자라던 것을 교정(2d).
        //    무대가 곧 진행 표시라는 말(§4.1)이 참이려면 이래야 한다.
        grownUpTo={stageGrowth(getAppendixProgress().solvedSlots)}
        // 무대↔카드를 잇는다 — 슬롯 1에서만. 다른 슬롯은 활동이 없어 이을 것도 없다.
        linked={slot.index === 1}
      />
    );
    const page = (
      <AppendixSlotPage key={`apx-slot-${slot.index}`} slot={slot} authorName={authorName}>
        {/* 1·2·4 = 단서만 다른 듣고-찾기 · 3 = 짝꿍 찾기 · 5 = 부모 카드.
            `null`은 **자식 자리**라 안전하다 — react-pageflip이 크래시하는 건 리프 배열의 falsy다. */}
        {ACTIVITY_CLUE[slot.index] ? (
          <SlotActivity questions={listenQuestions} slot={slot.index}
            clue={ACTIVITY_CLUE[slot.index]!} hasPaid={hasPaid} onPayClick={onPayClick} />
        ) : slot.index === 5 && isSlotUnlocked(5, hasPaid) ? (
          <ParentTalkCard words={words} authorName={authorName}
            pages={storyPages ?? []} onGoToPage={onGoToPage} />
        ) : !isSlotUnlocked(slot.index, hasPaid) ? (
          <AppendixMap slots={APPENDIX_SLOTS} solvedSlots={getAppendixProgress().solvedSlots}
            hasPaid={hasPaid} onPayClick={onPayClick} />
        ) : pair ? (
          /*
           * 슬롯 3 — **짝꿍 찾기**. 폐기됐던 활동인데 6테마 저작 뒤 재실측하니
           * 48경로 중 31경로(65%)에서 성립한다(`partnerPairIn` 주석).
           */
          <PairFind pair={pair} others={words.filter((w) => w.id !== pair[0].id && w.id !== pair[1].id)}
            slotIndex={slot.index} />
        ) : (
          /*
           * 짝이 없는 나머지 경로(48 중 17). **빈 화면을 두지 않는다** — 결제자가 제목만 있는
           * 빈 페이지를 만나는 건 결함이다. 여기 들어갈 것은 조각 게임이고, 선행조건인 U9는
           * 6테마 전 경로에서 이미 성립한다(48경로 전부 3음절+ 3개 이상, 실측 2026-08-04).
           */
          <div data-testid="slot-coming" className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="text-sm font-semibold">여기는 곧 열려요</p>
            <p className="text-xs text-muted-foreground">
              낱말을 조각내어 맞추는 놀이를 준비하고 있어요.
            </p>
          </div>
        )}
      </AppendixSlotPage>
    );
    if (!mobileSpread) return [stage, page];
    return [
      <div key={`apx-m-${slot.index}`} className="book-page h-full font-sans">
        <div className="flex h-full flex-col">
          <div className="h-[46%] p-3">{stage}</div>
          <div className="flex-1 min-h-0">{page}</div>
        </div>
      </div>,
    ];
  });
}
