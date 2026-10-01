import { test, expect } from "vitest";
import { buildAppendixLeaves } from "@/components/appendix/appendixPages";
import { buildTalkLeaves } from "./talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";
import { APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK } from "@/lib/storyConstants";
import type { AppendixWordSet, WordEntry } from "@/lib/appendix/appendixTypes";

const W = (id: string, word: string): WordEntry => ({
  id, word, role: "distinctive", pos: "명사", gloss: "뜻이에요.",
  syllables: word.split(""), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W("a", "가"), W("b", "나"), W("c", "다"), W("d", "라"), W("e", "마")];
const wordSet: AppendixWordSet = { distinctive: WORDS.slice(0, 3), universal: WORDS.slice(3), all: WORDS };

const book = MAGIC_TALK[0];
const pages = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, imageUrl: `/img/${i + 1}.webp` }));

const appendixBase = { wordSet, authorName: "지우", hasPaid: true, onPayClick: () => {} };
const talkBase = { book, heroName: "토리", pages, tts: { storyId: "s1", childName: "토리" }, backOffset: WORDPLAY_SLOTS_WITH_TALK, backTotal: WORDPLAY_SLOTS_WITH_TALK + book.items.length };

/**
 * 뒤 4장의 **리프 수 불변식** — 오늘은 코드 어디에도 이걸 재는 실행문이 없다(Task 7 넘김 사항).
 *
 * 낱말놀이가 `slotCount:2`로 접히고 그 뒤를 토론 2문항이 잇는다. 이 둘을 합친 리프 수가
 * **종전(슬롯 4개 통짜) 부록의 리프 수와 정확히 같아야** 플립 인덱스·`readStoryPage`·CTA
 * 게이트·페이지 스트립이 전부 그대로 성립한다(PreviewStory.tsx:1950-1962 주석 · Task 7 보고
 * "리프 수 동률이 증명됐다"). 지금 이 등식은 **타입으로만** 지켜진다 — `TalkBook.items`가
 * `readonly [TalkItem, TalkItem]`(2-튜플)이 아니라 3개짜리가 되면, `talkPages.test.tsx`는
 * 여전히 초록인 채(그 테스트는 `MAGIC_TALK[0]`이 2개라는 사실만 우연히 본다) 책 전체의 플립
 * 인덱스가 한 쪽씩 밀린다 — 실행 가능한 가드가 없었다.
 *
 * 그래서 두 빌더를 **합쳐서** 재고, 종전 전체(slotCount 생략 = 4)와 직접 대조한다.
 */
test("뒤장 리프 수 불변식(데스크탑) — 접힌 부록(slotCount:2) + 토론 리프 합 = 종전 부록(4슬롯) 리프 수", () => {
  const folded = buildAppendixLeaves({ ...appendixBase, mobileSpread: false, pageSide: 576, slotCount: WORDPLAY_SLOTS_WITH_TALK }).length;
  const talk = buildTalkLeaves({ ...talkBase, mobileSpread: false, pageSide: 576 }).length;
  const whole = buildAppendixLeaves({ ...appendixBase, mobileSpread: false, pageSide: 576 }).length;
  expect(
    folded + talk,
    `접힌 부록 ${folded}리프 + 토론 ${talk}리프 = ${folded + talk}인데 종전 부록은 ${whole}리프다 — ` +
      `TalkBook.items가 2-튜플이 아니게 됐거나 buildAppendixLeaves의 slotCount:2 접힘이 어긋났다`,
  ).toBe(whole);
  expect(whole, "종전 전체(슬롯 4개)는 APPENDIX_PAGE_COUNT × 2리프(무대+슬롯)여야 한다").toBe(APPENDIX_PAGE_COUNT * 2);
});

test("뒤장 리프 수 불변식(폰) — 접힌 부록(slotCount:2) + 토론 리프 합 = 종전 부록(4슬롯) 리프 수", () => {
  const folded = buildAppendixLeaves({ ...appendixBase, mobileSpread: true, pageSide: 371, slotCount: WORDPLAY_SLOTS_WITH_TALK }).length;
  const talk = buildTalkLeaves({ ...talkBase, mobileSpread: true, pageSide: 371 }).length;
  const whole = buildAppendixLeaves({ ...appendixBase, mobileSpread: true, pageSide: 371 }).length;
  expect(
    folded + talk,
    `접힌 부록 ${folded}리프 + 토론 ${talk}리프 = ${folded + talk}인데 종전 부록은 ${whole}리프다 — ` +
      `TalkBook.items가 2-튜플이 아니게 됐거나 buildAppendixLeaves의 slotCount:2 접힘이 어긋났다`,
  ).toBe(whole);
  expect(whole, "종전 전체(슬롯 4개)는 APPENDIX_PAGE_COUNT × 1리프(폰)여야 한다").toBe(APPENDIX_PAGE_COUNT);
});

/**
 * 뒤장 **칸 수**(쪽 번호)도 그대로여야 한다 — 리프 수가 같아도 「앞칸 + 문항 수」가
 * `APPENDIX_PAGE_COUNT`와 다르면 별 트레일·스트립 칸·`talk_opened` 문턱이 서로 다른 숫자를
 * 말한다. 앞칸 수는 `PreviewStory`·소비자 문구·랜딩 시연이 **같이 읽는 상수**다.
 */
test("낱말놀이 칸 + 속마음 질문 문항 수 = APPENDIX_PAGE_COUNT — 뒤장 4칸을 꽉 채운다", () => {
  expect(WORDPLAY_SLOTS_WITH_TALK + book.items.length).toBe(APPENDIX_PAGE_COUNT);
});
