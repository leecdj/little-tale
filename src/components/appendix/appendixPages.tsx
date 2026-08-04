import type { ReactElement } from "react";
import type { AppendixWordSet } from "@/lib/appendix/appendixTypes";
import { APPENDIX_SLOTS } from "@/lib/appendix/appendixJourney";
import { buildListenQuestions } from "@/lib/appendix/appendixQuestions";
import { ListenAndFind } from "./ListenAndFind";
import { AppendixStage } from "./AppendixStage";
import { AppendixSlotPage } from "./AppendixSlotPage";

export interface BuildAppendixLeavesArgs {
  /** 낱말 5개 세트 — 문항 생성에 필요해서 배열이 아니라 세트를 받는다. */
  wordSet: AppendixWordSet;
  theme: string;
  authorName: string;
  mobileSpread: boolean;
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
export function buildAppendixLeaves({
  wordSet, theme, authorName, mobileSpread,
}: BuildAppendixLeavesArgs): ReactElement[] {
  const words = wordSet.all;
  if (words.length === 0) return [];
  const listenQuestions = buildListenQuestions(wordSet);
  return APPENDIX_SLOTS.flatMap((slot) => {
    // 낱말은 슬롯을 지날수록 자란다 — 슬롯 번호가 곧 성장 단계다(스펙 §4.1).
    const stage = (
      <AppendixStage
        key={`apx-stage-${slot.index}`}
        words={words}
        theme={theme}
        grownUpTo={slot.index}
        // 무대↔카드를 잇는다 — 슬롯 1에서만. 다른 슬롯은 활동이 없어 이을 것도 없다.
        linked={slot.index === 1}
      />
    );
    const page = (
      <AppendixSlotPage key={`apx-slot-${slot.index}`} slot={slot} authorName={authorName}>
        {/* 슬롯 1만 활동이 있다. 나머지는 후속 계획서(2c 이후). `null`은 **자식 자리**라
            안전하다 — react-pageflip이 크래시하는 건 리프 배열의 falsy다. */}
        {slot.index === 1 ? (
          <ListenAndFind questions={listenQuestions} />
        ) : null}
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
