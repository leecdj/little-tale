import { readFileSync } from "node:fs";
import { test, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { SampleBookViewer } from "./SampleBookViewer";
import { SAMPLE_BOOKS, sampleBookById, type SampleBook } from "@/lib/sampleBooks";
import { APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK } from "@/lib/storyConstants";
import { resetAppendixProgress } from "@/lib/appendix/appendixBus";

/**
 * 🔴 **랜딩 샘플북도 뒤 4장 갈래를 탄다**(최종 전수 검수 Important ⑤ · 2026-10-01).
 *
 * 플래그 ON이면 바로 위 헤드라인·시연·결제 시트가 전부 「속마음 질문 2 + 낱말놀이 2」를 말하는데
 * 팝업이 여는 책만 「낱말놀이 1/4 … 4/4」이던 상태가 있었다 — 증거로 신뢰를 만드는 섹션이
 * 자기모순이 된다. 이 파일은 그 갈래가 **책마다 옳게** 서는지와, **플래그 OFF가 한 칸도 안
 * 움직이는지**를 둘 다 잰다.
 *
 * ⚠️ 플래그는 모킹하지 않고 `vi.stubEnv`로 **실제 모듈**(`bookTalkFlag`)을 통과시킨다 — 판정
 *    어휘(on/true/1)까지 라이브와 같은 길을 타야 「켜면 이렇게 된다」가 증거가 된다.
 * ⚠️ `appendixBus`는 모듈 전역이라 테스트마다 리셋한다(`appendixCrossBook.test.tsx`와 같은 규율).
 */
afterEach(() => { cleanup(); resetAppendixProgress(); vi.unstubAllEnvs(); });

/** 팝업 본문 칸 — 뷰포트가 아니라 이 값이 치수를 정한다(`SampleBookViewer`의 `panelW/H` 주석). */
const PANEL: { panelW: number; panelH: number } = { panelW: 1200, panelH: 800 };

type Counts = { talk: number; talkMarks: string[]; wordplayMarks: string[]; stripCells: string[] };

function renderBook(id: string, extra: Partial<typeof PANEL> = {}): Counts {
  const book = sampleBookById(id);
  expect(book, `샘플북 ${id}가 사라졌다 — sampleBooks.ts가 재생성됐으면 이 테스트의 id도 함께 고친다`).toBeTruthy();
  return renderSample(book!, extra);
}

function renderSample(book: SampleBook, extra: Partial<typeof PANEL> = {}): Counts {
  const { container } = render(<SampleBookViewer book={book} {...PANEL} {...extra} />);
  const text = (sel: string) => [...container.querySelectorAll(sel)].map((e) => e.textContent ?? "");
  return {
    talk: container.querySelectorAll('[data-testid="talk-page"]').length,
    talkMarks: text('[data-testid="talk-page-mark"]'),
    wordplayMarks: text('[data-testid="appendix-page-mark"]'),
    /* 🔴 읽기 위치 바의 칸만 본다(`role="tablist"` 안의 `role="tab"`) — 「번째」로 전역 필터하면
       부록 무대 **레일**의 「N번째 놀이 …」 라벨까지 걸려 두 물건이 섞인다(실측). */
    stripCells: [...container.querySelectorAll('[role="tablist"] [role="tab"]')]
      .map((e) => e.getAttribute("aria-label") ?? "")
      .filter((l) => l.includes("번째")),
  };
}

/** 뒤장 쪽 마크가 DOM에 나타나는 **순서** — 리프 배열의 자리가 곧 책의 순서다. */
function backMatterOrder(id: string): string[] {
  const book = sampleBookById(id)!;
  const { container } = render(<SampleBookViewer book={book} {...PANEL} />);
  return [...container.querySelectorAll('[data-testid="talk-page-mark"],[data-testid="appendix-page-mark"]')]
    .map((e) => e.textContent ?? "");
}

/* ── 플래그 OFF — 라이브 경로. 한 칸도 안 움직인다 ───────────────────────────── */

test("OFF — 샘플 3권 전부 낱말놀이 4장(1/4…4/4) · 속마음 질문 지면 0", () => {
  for (const b of SAMPLE_BOOKS) {
    const r = renderBook(b.id);
    /* 쪽 마크의 **이름은 그 책의 언어**다(아이가 노는 면) — 번호 문법은 한 벌이다. */
    const name = b.language === "en" ? "Word play" : "낱말놀이";
    expect(r.talk, `${b.id}: OFF인데 속마음 질문 지면이 섰다`).toBe(0);
    expect(r.talkMarks, `${b.id}: OFF인데 속마음 질문 마크가 있다`).toEqual([]);
    expect(r.wordplayMarks, `${b.id}: OFF 낱말놀이 마크가 종전(1/4…4/4)과 다르다`).toEqual([
      `${name} 1 / 4`, `${name} 2 / 4`, `${name} 3 / 4`, `${name} 4 / 4`,
    ]);
    /* 읽기 위치 바는 **부모가 조작하는 면**이라 언제나 한국어다(부록 전체의 선). */
    expect(r.stripCells, `${b.id}: OFF 스트립 뒤장 칸이 종전과 다르다`).toEqual([
      "낱말놀이 1번째", "낱말놀이 2번째", "낱말놀이 3번째", "낱말놀이 4번째",
    ]);
    cleanup();
  }
});

/* ── 플래그 ON — 저작이 있는 책만 갈린다(fail-closed) ──────────────────────── */

/**
 * 랜딩 대표 책. 저작된 2권 중 샘플 표지에 **있는** 유일한 권이고(다른 하나는 마법 숲/A =
 * 샘플이 아니다), 시연(`AppendixDemo`)이 세우는 책과도 같다 — 보여준 책을 열면 그 책이 나온다.
 */
test("ON · magic-s3B(「성 꼭대기의 아기 별」) — 속마음 질문 2장이 뒤장 1·2, 낱말놀이가 3·4", () => {
  vi.stubEnv("VITE_BOOK_TALK", "on");
  const r = renderBook("magic-s3B");
  expect(r.talk, "속마음 질문 지면이 2장이 아니다").toBe(2);
  expect(r.talkMarks).toEqual(["속마음 질문 1 / 4", "속마음 질문 2 / 4"]);
  expect(r.wordplayMarks, "낱말놀이가 뒤장 통산 3·4를 말하지 않는다").toEqual([
    "낱말놀이 3 / 4", "낱말놀이 4 / 4",
  ]);
  /* 스트립 칸도 같은 숫자·같은 순서 — 세 곳이 한 기호를 말한다(§13.3). */
  expect(r.stripCells).toEqual([
    "속마음 질문 1번째", "속마음 질문 2번째", "낱말놀이 3번째", "낱말놀이 4번째",
  ]);
});

test("ON · 뒤장 순서는 속마음 질문 → 낱말놀이 (DOM 자리로 확인)", () => {
  vi.stubEnv("VITE_BOOK_TALK", "on");
  expect(backMatterOrder("magic-s3B")).toEqual([
    "속마음 질문 1 / 4", "속마음 질문 2 / 4", "낱말놀이 3 / 4", "낱말놀이 4 / 4",
  ]);
});

test("ON · 폰 단면에서도 같은 갈래 — 치수가 구성을 바꾸지 않는다", () => {
  vi.stubEnv("VITE_BOOK_TALK", "on");
  const r = renderBook("magic-s3B", { panelW: 390, panelH: 640 });
  expect(r.talk).toBe(2);
  expect(r.talkMarks).toEqual(["속마음 질문 1 / 4", "속마음 질문 2 / 4"]);
  expect(r.wordplayMarks).toEqual(["낱말놀이 3 / 4", "낱말놀이 4 / 4"]);
});

/**
 * 두 번째 한국어 샘플. 2026-10-02 마법 8권 저작이 끝나(`MAGIC_TALK` 8/8) **이 권도 갈린다** —
 * 「마법 숲/B」 저작의 인용문(「내 손이 마법 손이다!」·「많이 속상했구나.」)이 이 책 산문에만
 * 있고 형제 분기 A 산문에는 없다는 것이 `resolveTalkBook`의 판정 근거이고, 그 유일성 자체는
 * 저작 게이트가 지킨다(`scripts/check_talk_content.ts`의 `checkBranchUniqueness`).
 */
test("ON · magic-s0B(「꼬마 요정을 웃게 할 수 있을까?」) — 저작 완료 → 속마음 질문 2장", () => {
  vi.stubEnv("VITE_BOOK_TALK", "on");
  const r = renderBook("magic-s0B");
  expect(r.talk, "저작된 권인데 속마음 질문 지면이 2장이 아니다").toBe(2);
  expect(r.talkMarks).toEqual(["속마음 질문 1 / 4", "속마음 질문 2 / 4"]);
  expect(r.wordplayMarks).toEqual(["낱말놀이 3 / 4", "낱말놀이 4 / 4"]);
});

/**
 * 🔴 **저작이 없으면 ON에서도 종전 4칸이다**(fail-closed).
 *
 * ⚠️ 종전 픽스처는 `magic-s0B`(마법 숲/B — 저작은 A뿐)였는데 **2026-10-02 마법 8권 저작으로
 *    사라졌다.** 한국어 샘플 셋이 전부 갈리므로, 이 가드는 실제 샘플의 **인용문 열쇠만 지운
 *    산문**으로 세운다 — 「어느 저작 권으로도 풀리지 않는 책」이 곧 런타임의 fail-closed
 *    조건(`resolveTalkBook`의 `hits.length !== 1`)이고, 테마·배경·분기를 그대로 두므로
 *    낱말 선정 경로는 실제 책과 **같은 길**을 탄다. 저작이 더 늘어도 다시 깨지지 않는다.
 */
const UNRESOLVABLE: SampleBook = (() => {
  const b = sampleBookById("magic-s0B")!;
  return {
    ...b,
    id: "magic-s0B-열쇠없음",
    pages: b.pages.map((p) => ({
      ...p,
      content: p.content
        .replace("내 손이 마법 손이다!", "내 손은 반짝 손!")
        .replace("많이 속상했구나.", "참 속상했구나."),
    })),
  };
})();

test("ON · 인용문 열쇠가 없는 권 — resolveTalkBook이 못 골라 종전 낱말놀이 4장", () => {
  vi.stubEnv("VITE_BOOK_TALK", "on");
  const r = renderSample(UNRESOLVABLE);
  expect(r.talk, "열쇠가 없는 권에 빈 속마음 질문 지면이 섰다").toBe(0);
  expect(r.talkMarks, "열쇠가 없는 권에 속마음 질문 마크가 있다").toEqual([]);
  expect(r.wordplayMarks).toEqual([
    "낱말놀이 1 / 4", "낱말놀이 2 / 4", "낱말놀이 3 / 4", "낱말놀이 4 / 4",
  ]);
});

/**
 * 🔴 **영어 책도 속마음 질문을 받는다**(편집장 2026-10-07 — 스펙 §9의 「런칭 때 숨김, 영어
 * 토론은 후속」을 그 후속이 닫았다). 종전 이 테스트는 **0장**을 지키고 있었다. 뒤집는 이유:
 * 결제 문구는 언어를 보지 않고 「속마음 질문 2장」을 약속하는데 영어 책만 낱말놀이 4장을
 * 받으면 **거짓 약속**이다. 선행조건은 한국어 때와 같고(`talk-content-en` 48/48권) 지금 찬다.
 */
test("ON · adventure-s3B(영어) — 속마음 질문 2장 + 낱말놀이 2장(Word play)", () => {
  vi.stubEnv("VITE_BOOK_TALK", "on");
  const r = renderBook("adventure-s3B");
  expect(r.talk, "영어 책에 속마음 질문이 안 섰다 — 영어 저작 48/48 뒤에는 서야 한다").toBe(2);
  expect(r.wordplayMarks).toEqual(["Word play 3 / 4", "Word play 4 / 4"]);
});

/**
 * 🔴 **OFF 동일성 — 플래그만으로는 아무것도 안 움직인다.** 저작이 없는 두 권은 ON·OFF의 뒤장
 * 렌더가 **문자 단위로 같아야** 한다. 숫자만 재면 클래스·중첩·style이 조용히 바뀌는 리팩터를
 * 못 잡는다(`appendixMarkParity.test.tsx`가 쓴 것과 같은 자[尺]).
 */
test("OFF 동일성 — 갈리지 않는 샘플은 ON·OFF 뒤장 마크 HTML이 문자까지 같다", () => {
  const marksHtml = (book: SampleBook) => {
    const { container } = render(<SampleBookViewer book={book} {...PANEL} />);
    return [...container.querySelectorAll('[data-testid="appendix-page-mark"]')]
      .map((m) => m.parentElement!.outerHTML);
  };
  /* 갈리지 않는 사정은 이제 **하나**다 — 인용문 열쇠가 없는 권(fail-closed).
     영어 책은 2026-10-07부터 갈린다(바로 위 테스트) — 여기 두면 그 변경을 거꾸로 막는다. */
  for (const book of [UNRESOLVABLE]) {
    const off = marksHtml(book);
    cleanup(); resetAppendixProgress();
    vi.stubEnv("VITE_BOOK_TALK", "on");
    const on = marksHtml(book);
    cleanup(); resetAppendixProgress(); vi.unstubAllEnvs();
    expect(on, `${book.id}: 플래그만 켰는데 뒤장 렌더가 바뀌었다 — OFF는 라이브 제품이다`).toEqual(off);
    expect(off).toHaveLength(APPENDIX_PAGE_COUNT);
  }
});

/* ── 배선 가드 — 순서·쪽 환산은 리프 배열의 «자리»와 인자에만 있다 ──────────── */

/**
 * 🔴 순서는 리프 배열의 자리로만 존재한다 — 두 블록을 맞바꿔도 리프 수·타입은 안 변해서
 *    **단위 테스트가 전부 초록인 채 책이 뒤집힌다**. 본편(`backMatterLeafCount.test.tsx`)이
 *    `PreviewStory.tsx` 소스에 같은 가드를 걸고 있고, 소비처가 둘이면 가드도 둘이어야 한다
 *    (`appendixCrossBook.test.tsx`가 샘플북 배선을 따로 잠근 것과 같은 이유).
 */
const SRC = readFileSync("src/components/sample/SampleBookViewer.tsx", "utf8");

test("리프 조립 순서 = 속마음 질문 → 낱말놀이 (소스의 자리가 곧 책의 순서다)", () => {
  const talkAt = SRC.indexOf("buildTalkLeaves({");
  const apxAt = SRC.indexOf("buildAppendixLeaves({");
  expect(talkAt, "buildTalkLeaves 호출을 못 찾았다").toBeGreaterThan(0);
  expect(apxAt, "buildAppendixLeaves 호출을 못 찾았다").toBeGreaterThan(0);
  expect(talkAt, "낱말놀이가 속마음 질문보다 앞에 꽂힌다 — 스펙 §13.1과 반대다").toBeLessThan(apxAt);
});

test("쪽 환산 두 값이 갈려 있다 — 레일은 낱말놀이 쪽, 스트립은 뒤장 첫 쪽", () => {
  expect(SRC, "wordplayEntryPage가 뒤장 첫 쪽 + 속마음 질문 장수 식으로 안 서 있다").toMatch(
    /const wordplayEntryPage = appendixEntryPage\(STORYBOOK_PAGE_COUNT\) \+ talkCount;/,
  );
  expect(SRC, "부록 레일이 낱말놀이 쪽이 아니라 뒤장 첫 쪽을 받고 있다").toMatch(/appendixEntry: wordplayEntryPage,/);
  expect(SRC, "스트립이 뒤장 첫 쪽을 안 받는다").toMatch(
    /appendixEntry=\{appendixWords \? appendixEntryPage\(STORYBOOK_PAGE_COUNT\) : undefined\}/,
  );
});

test("낱말놀이가 앞칸 수를 받는다 — backOffset: talkCount · 분모는 뒤장 전체", () => {
  expect(SRC).toMatch(/backOffset: talkCount,/);
  expect(SRC).toMatch(/backTotal: appendixSlotCount \+ talkCount,/);
  expect(SRC, "속마음 질문이 뒤장 맨 앞이 아니다").toMatch(/backOffset: 0,/);
});

test("뒤장 총수는 상수 쌍으로 선다 — 숫자를 박지 않는다", () => {
  expect(SRC, "ON 낱말놀이 장수를 리터럴로 박았다").toMatch(
    /const appendixSlotCount: 2 \| 4 = talkBook \? WORDPLAY_SLOTS_WITH_TALK : APPENDIX_PAGE_COUNT;/,
  );
  expect(WORDPLAY_SLOTS_WITH_TALK + 2).toBe(APPENDIX_PAGE_COUNT);
});

/**
 * 🔴 **코퍼스는 책의 언어가 고른다** — 한 줄 안에 있어야 한다. 따로 두면 한쪽만 바뀌어
 * 영어 책이 한국어 질문을 받는다(그 반대도 같다). 종전 가드는 「영어면 아예 null」이었고,
 * 영어 저작이 48/48이 된 2026-10-07에 그 계약이 바뀌었다.
 */
test("코퍼스 선택이 talkBook 판정과 한 줄에 있다", () => {
  expect(SRC).toMatch(/resolveTalkBook\(book, book\.language === "en" \? TALK_BOOKS_EN : undefined\)/);
  expect(SRC).toMatch(/isBookTalkEnabled\(\)/);
});
