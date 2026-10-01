import { test, expect } from "vitest";
import { buildAppendixLeaves } from "@/components/appendix/appendixPages";
import { buildTalkLeaves } from "./talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";
import { APPENDIX_PAGE_COUNT } from "@/lib/storyConstants";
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
/** §11 — 뒤장이 전부 토론이라 앞칸이 없다: `backOffset: 0` · `backTotal` = 문항 수. */
const talkBase = { book, heroName: "토리", pages, tts: { storyId: "s1", childName: "토리" }, backOffset: 0, backTotal: book.items.length };

/**
 * 뒤 4장의 **리프 수 불변식** — 오늘은 코드 어디에도 이걸 재는 실행문이 없다(Task 7 넘김 사항).
 *
 * 🔴 **기준이 §11로 바뀌었다.** 종전엔 「접힌 낱말놀이(slotCount:2) + 토론 2문항」의 합을 재어
 * 종전 부록 4슬롯과 대조했다. 지금 ON 경로에는 낱말놀이가 **0장**이고(스펙 §11) 토론 4문항이
 * 뒤장 전부를 받으므로, 재야 하는 등식은 **토론만 vs 종전 부록 통짜**다:
 *
 *   `buildTalkLeaves(4문항).length === buildAppendixLeaves(기본 4슬롯).length`
 *   (데스크탑 8 = 4문항 × 2리프 · 폰 4 = 4문항 × 1리프)
 *
 * 이 등식이 서야 플립 인덱스·`readStoryPage`·CTA 게이트·페이지 스트립·`TOTAL_BOOK_PAGES`가
 * 전부 그대로 성립한다(PreviewStory.tsx의 `appendixSlotCount` 주석). 등식은 **타입으로만**
 * 지켜진다 — `TalkBook.items`가 4-튜플이 아니게 되면 `talkPages.test.tsx`는 여전히 초록인 채
 * (그 테스트는 `MAGIC_TALK[0]`이 몇 개인지만 우연히 본다) 책 전체의 쪽이 밀린다. 그래서
 * 두 빌더를 **직접 대조**한다.
 */
test("뒤장 리프 수 불변식(데스크탑) — 토론 4문항 리프 수 = 종전 부록(4슬롯) 리프 수", () => {
  const talk = buildTalkLeaves({ ...talkBase, mobileSpread: false, pageSide: 576 }).length;
  const whole = buildAppendixLeaves({ ...appendixBase, mobileSpread: false, pageSide: 576 }).length;
  expect(
    talk,
    `토론 ${talk}리프인데 종전 부록은 ${whole}리프다 — TalkBook.items가 4-튜플이 아니게 됐거나 ` +
      `토론 리프가 문항당 2장이 아니게 됐다(둘 다 뒤장 쪽 번호를 밀어 버린다)`,
  ).toBe(whole);
  expect(whole, "종전 전체(슬롯 4개)는 APPENDIX_PAGE_COUNT × 2리프(무대+슬롯)여야 한다").toBe(APPENDIX_PAGE_COUNT * 2);
});

test("뒤장 리프 수 불변식(폰) — 토론 4문항 리프 수 = 종전 부록(4슬롯) 리프 수", () => {
  const talk = buildTalkLeaves({ ...talkBase, mobileSpread: true, pageSide: 371 }).length;
  const whole = buildAppendixLeaves({ ...appendixBase, mobileSpread: true, pageSide: 371 }).length;
  expect(
    talk,
    `토론 ${talk}리프인데 종전 부록은 ${whole}리프다 — TalkBook.items가 4-튜플이 아니게 됐거나 ` +
      `폰 토론 리프가 문항당 1장이 아니게 됐다`,
  ).toBe(whole);
  expect(whole, "종전 전체(슬롯 4개)는 APPENDIX_PAGE_COUNT × 1리프(폰)여야 한다").toBe(APPENDIX_PAGE_COUNT);
});

/**
 * 뒤장 **칸 수**(쪽 번호)도 그대로여야 한다 — 리프 수가 같아도 문항 수가 `APPENDIX_PAGE_COUNT`와
 * 다르면 별 트레일·스트립 칸·`talk_opened` 문턱이 서로 다른 숫자를 말한다.
 */
test("토론 문항 수 = APPENDIX_PAGE_COUNT — 뒤장 4칸을 꽉 채운다", () => {
  expect(book.items.length).toBe(APPENDIX_PAGE_COUNT);
});
