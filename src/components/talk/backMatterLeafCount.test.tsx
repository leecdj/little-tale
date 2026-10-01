import { readFileSync } from "node:fs";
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
/** §13.1 — 속마음 질문이 뒤장 맨 앞이라 `backOffset: 0`(앞에 선 뒤장 장수 0)이 라이브 값이다. */
const talkBase = { book, heroName: "토리", pages, tts: { storyId: "s1", childName: "토리" }, backOffset: 0, backTotal: WORDPLAY_SLOTS_WITH_TALK + book.items.length };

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

/* ── 뒤장 **순서** (스펙 §13.1 · Task 18) ─────────────────────────────────── */

/**
 * 🔴 **순서는 리프 배열의 자리로만 존재한다** — 두 빌더는 각자 제 리프만 내므로, 어느 쪽이
 * 앞인지는 `PreviewStory`가 스프레드하는 **차례**가 전부다. 그 차례를 바꿔도 리프 수·타입·
 * 스냅샷은 하나도 안 변해서 **단위 테스트가 전부 초록인 채 책이 뒤집힌다.** 그래서 소스를 읽는다
 * (리포의 다른 배선 게이트와 같은 방식 — `appendixFunnelWiring.test.ts`).
 *
 * 함께 잠그는 것이 **쪽 환산의 두 값**이다. 뒤장 첫 쪽(`appendixEntry` → 스트립·퍼널·낭독 잠금)과
 * 낱말놀이 1장의 쪽(`wordplayEntryPage` → 부록 레일의 슬롯→쪽)이 §13.1 이후로 **갈렸는데**,
 * 둘이 같은 값이던 시절의 호출을 그대로 두면 레일의 「2번」이 속마음 질문으로 데려간다.
 */
const PREVIEW_SRC = readFileSync("src/pages/PreviewStory.tsx", "utf8");

test("리프 조립 순서 = 속마음 질문 → 낱말놀이 (소스의 자리가 곧 책의 순서다)", () => {
  const talkAt = PREVIEW_SRC.indexOf("buildTalkLeaves({");
  const apxAt = PREVIEW_SRC.indexOf("buildAppendixLeaves({");
  expect(talkAt, "buildTalkLeaves 호출을 못 찾았다 — 이름이 바뀌었으면 이 가드도 같이 고친다").toBeGreaterThan(0);
  expect(apxAt, "buildAppendixLeaves 호출을 못 찾았다").toBeGreaterThan(0);
  expect(
    talkAt,
    "낱말놀이 리프가 속마음 질문보다 앞에 꽂힌다 — 스펙 §13.1(속마음 질문 먼저)과 반대이고, " +
      "쪽 번호·진행 바·퍼널은 뒤집힌 순서를 가정하므로 책과 스트립이 서로 다른 쪽을 가리킨다",
  ).toBeLessThan(apxAt);
});

test("속마음 질문 기호는 뒤장 1·2 — backOffset 0을 넘긴다", () => {
  expect(PREVIEW_SRC).toMatch(/backOffset: 0,/);
  expect(PREVIEW_SRC, "앞칸 수를 다시 더하고 있다 — 속마음 질문은 뒤장 맨 앞이다").not.toMatch(
    /backOffset: appendixSlotCount/,
  );
});

/**
 * 🔴 **낱말놀이 쪽 마크도 뒤장 통산이다**(스펙 §13.3 · 편집장 2026-10-02 「하나 시스템으로 보이게」).
 *
 * 두 절이 같은 부품(`BackMatterMark`)을 쓰는 것만으로는 「하나의 기호」가 성립하지 않는다 —
 * 낱말놀이에 **앞칸 수**가 안 가면 그쪽이 3/4·4/4가 아니라 1/2·2/2를 말하고, 읽기 위치 바의
 * 칸 배지(`buildStrip`은 `talkCount + s`로 센다)와 숫자·조각색이 어긋난다. 그 배선은 리프 수·
 * 타입·스냅샷을 하나도 안 움직이므로 **소스를 읽어** 잠근다(위 순서 가드와 같은 방식).
 *
 * ⚠️ 리터럴 0/2/4를 찾지 않는다 — 플래그 OFF에서 `talkCount`가 0이 되는 것이 **구조**이고,
 *    숫자를 박으면 ON·OFF 중 한쪽이 틀린다(`appendixMarkParity.test.tsx`가 그 결과를 잰다).
 */
test("낱말놀이 쪽 마크는 앞칸 수만큼 밀린다 — buildAppendixLeaves에 backOffset: talkCount", () => {
  expect(PREVIEW_SRC, "낱말놀이가 앞칸 수를 못 받는다 — 뒤장 통산이 아니라 제 절 번호를 말한다").toMatch(
    /backOffset: talkCount,/,
  );
  expect(PREVIEW_SRC, "낱말놀이 마크의 분모가 뒤장 전체(속마음 질문 + 낱말놀이)가 아니다").toMatch(
    /backTotal: appendixSlotCount \+ talkCount,/,
  );
});

test("낱말놀이 레일은 «낱말놀이 1장의 쪽»을 받는다 — 뒤장 첫 쪽이 아니다", () => {
  expect(PREVIEW_SRC, "wordplayEntryPage가 뒤장 첫 쪽 + 토론 장수 식으로 안 서 있다").toMatch(
    /const wordplayEntryPage = appendixEntryPage\(STORYBOOK_PAGE_COUNT\) \+ talkCount;/,
  );
  expect(PREVIEW_SRC, "buildAppendixLeaves가 낱말놀이 쪽이 아니라 뒤장 첫 쪽을 받고 있다").toMatch(
    /appendixEntry: wordplayEntryPage,/,
  );
  /* 스트립은 반대로 **뒤장 첫 쪽**을 받아야 한다 — 거기서 `+ talkCount`를 하는 것은 `buildStrip`이다. */
  expect(PREVIEW_SRC).toMatch(/appendixEntry=\{hasAppendix \? appendixEntryPage\(STORYBOOK_PAGE_COUNT\) : undefined\}/);
});
