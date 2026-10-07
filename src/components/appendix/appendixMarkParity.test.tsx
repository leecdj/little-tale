import { test, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { buildAppendixLeaves } from "./appendixPages";
import { APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK } from "@/lib/storyConstants";
import { resetAppendixProgress } from "@/lib/appendix/appendixBus";
import type { AppendixWordSet, WordEntry } from "@/lib/appendix/appendixTypes";

/**
 * 낱말놀이 **쪽 마크의 플래그 OFF 무변경** 자[尺] — 스펙 §13.3.
 *
 * 🔴 **기준선이 2026-10-07에 한 번 재설정됐다** — 편집장 A안으로 마크 자리가 하단 가운데 →
 *    상단 왼쪽으로 옮겨지며 `justify-center pt-1` → `justify-start pb-1` 이 됐다. 아래 머리말의
 *    「고쳐서 초록 만들지 말 것」은 **그대로 유효**하다 — 그때는 편집장 지시로 **의도해서** 바꿨고
 *    그 사실을 `markHtml` 위에 적었다. 지시 없이 이 리터럴을 고치는 것은 여전히 금지다.
 *
 * ## 왜 outerHTML 리터럴인가
 * §13.3이 속마음 질문 쪽의 별 트레일을 은퇴시키고 두 절이 **한 부품**(`BackMatterMark`)을 쓰게
 * 했고, 그러면서 낱말놀이 마크의 번호가 「제 절 안」에서 「뒤장 통산」으로 옮겼다. 그 공식이
 * **OFF에서는 종전과 같은 값을 내야** 한다(OFF는 낱말놀이 4장이 뒤장 전부 → 1/4…4/4).
 *
 * 숫자만 재면 부족하다 — 부품으로 빼내는 리팩터는 **클래스·중첩·style·testid**를 조용히
 * 바꿀 수 있고, 그건 라이브 제품(OFF)의 렌더가 달라졌다는 뜻이다. 그래서 마크 **한 덩어리의
 * outerHTML을 리터럴로** 박는다: 숫자가 밀리면 붉어지고, 마크업이 움직이면 붉어진다.
 *
 * 리터럴은 §13.3 **이전 코드**(커밋 06a9647f 시점)에서 뽑은 실측값이다 — 이 테스트가 재는 것은
 * 「지금 코드가 제 자신과 같다」가 아니라 「지금 코드가 그때와 같다」다.
 *
 * ⚠️ 여기 적힌 문자열을 **고쳐서 초록을 만들지 말 것.** OFF 렌더가 바뀌었다면 그게 사고다
 *    (자기 자[尺]를 바꿔 통과한 전례 = `docs/DEV-LESSONS.md` 미감 헌장 배치2).
 */
const W = (id: string, word: string): WordEntry => ({
  id, word, role: "distinctive", pos: "명사", gloss: "뜻이에요.",
  syllables: word.split(""), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W("a", "가"), W("b", "나"), W("c", "다"), W("d", "라"), W("e", "마")];
const SET: AppendixWordSet = { distinctive: WORDS.slice(0, 3), universal: WORDS.slice(3), all: WORDS };
const base = { wordSet: SET, authorName: "지우", hasPaid: true, onPayClick: () => {} };

/** 그 자리의 조각색 — `pieceColor` 순서(무지개)를 베끼지 않고 **렌더된 style 문자열**로 박는다. */
const PIECE = ["--primary", "--peach", "--gold", "--mint"] as const;
/**
 * 글자 한 단 — 넉넉한 쪽과 좁은 쪽. 한 곳에만 적는다: 임의값 활자 게이트
 * (`scripts/check_type_scale.mjs`)는 **주석·테스트까지 세므로**, 기대값마다 클래스명을
 * 그대로 적으면 테스트 한 벌이 기준선을 혼자 끌어올린다(그 함정은 그 스크립트 머리 주석에 있다).
 */
const SIZE = { roomy: "text-xs", narrow: "text-[10px]" } as const;

/**
 * 🔴 [자리 이동 2026-10-07 · A안] `justify-center pt-1` → **`justify-start pb-1`**.
 *    편집장 「부록 데모처럼 왼쪽에 상단」. 이 리터럴이 바뀌는 것이 **그 변경의 증거**다 —
 *    자리를 되돌리면 여기가 먼저 빨개진다(이 테스트의 존재 이유 그대로).
 *    ⚠️ 숫자·색·글자 단은 **한 글자도 안 바꿨다** — 바뀐 것은 정렬과 여백 방향뿐이다.
 */
const markHtml = (n: number, text: string, roomy: boolean) =>
  '<div class="flex flex-shrink-0 items-center justify-start gap-1.5 pb-1">' +
  '<span class="h-1.5 w-1.5 shrink-0 rounded-full" ' +
  `style="background-color: hsl(var(${PIECE[n - 1]}));" aria-hidden="true"></span>` +
  `<span data-testid="appendix-page-mark" class="tracking-wide text-muted-foreground/70 ` +
  `${roomy ? SIZE.roomy : SIZE.narrow}">${text}</span>` +
  "</div>";

/** 렌더해서 마크 덩어리들의 outerHTML을 뽑는다 — 부모가 곧 마크 한 덩어리다. */
function marksOf(args: Parameters<typeof buildAppendixLeaves>[0]): string[] {
  const { container } = render(<>{buildAppendixLeaves(args)}</>);
  return [...container.querySelectorAll('[data-testid="appendix-page-mark"]')]
    .map((m) => m.parentElement!.outerHTML);
}

afterEach(() => { cleanup(); resetAppendixProgress(); });

test("플래그 OFF · 데스크탑 576 — 쪽 마크 네 개가 §13.3 이전과 byte-identical(1/4…4/4)", () => {
  expect(marksOf({ ...base, mobileSpread: false, pageSide: 576 })).toEqual([
    markHtml(1, "낱말놀이 1 / 4", true),
    markHtml(2, "낱말놀이 2 / 4", true),
    markHtml(3, "낱말놀이 3 / 4", true),
    markHtml(4, "낱말놀이 4 / 4", true),
  ]);
});

test("플래그 OFF · 폰 371 — 좁은 쪽 글자 한 단(임의값 10px)까지 byte-identical", () => {
  expect(marksOf({ ...base, mobileSpread: true, pageSide: 371 })).toEqual([
    markHtml(1, "낱말놀이 1 / 4", false),
    markHtml(2, "낱말놀이 2 / 4", false),
    markHtml(3, "낱말놀이 3 / 4", false),
    markHtml(4, "낱말놀이 4 / 4", false),
  ]);
});

test("플래그 OFF · 좁은 폰 304 — 마크는 좁은 쪽에서도 선다(종전 그대로)", () => {
  expect(marksOf({ ...base, mobileSpread: true, pageSide: 304 })).toEqual([
    markHtml(1, "낱말놀이 1 / 4", false),
    markHtml(2, "낱말놀이 2 / 4", false),
    markHtml(3, "낱말놀이 3 / 4", false),
    markHtml(4, "낱말놀이 4 / 4", false),
  ]);
});

/**
 * 🔴 **공식이 OFF에서 같은 값을 내는 것이 §13.3의 불변식이다**(확정 3). 분자는 `slot.index +
 * backOffset`이고 분모는 `backTotal ?? slotCount`인데, OFF는 앞에 선 뒤장 장수가 0이고 낱말놀이
 * 장수가 곧 뒤장 장수라 두 항이 **사라진다**. 인자를 명시적으로 0·4로 줘도 같은 결과여야 한다 —
 * 그래야 「기본값이 우연히 맞다」가 아니라 「공식이 맞다」다.
 */
test("OFF 공식 동률 — backOffset 0 · backTotal 4를 명시해도 기본값과 같은 렌더다", () => {
  const implicit = marksOf({ ...base, mobileSpread: false, pageSide: 576 });
  cleanup();
  const explicit = marksOf({
    ...base, mobileSpread: false, pageSide: 576,
    backOffset: 0, backTotal: APPENDIX_PAGE_COUNT,
  });
  expect(explicit).toEqual(implicit);
});

/**
 * 플래그 ON — 속마음 질문 2장이 앞에 서므로 낱말놀이는 **3/4·4/4**다(§13.3 확정 2).
 * 조각색도 자리를 따라간다(3번째 = `--gold`, 4번째 = `--mint`) → 읽기 위치 바의 칸 배지
 * (`pieceColor(cell.slot - 1)`)와 같은 색·같은 숫자다.
 */
test("플래그 ON — 낱말놀이 2장은 뒤장 3/4·4/4를 말하고 조각색도 그 자리를 따른다", () => {
  expect(marksOf({
    ...base, mobileSpread: false, pageSide: 576,
    slotCount: WORDPLAY_SLOTS_WITH_TALK,
    backOffset: APPENDIX_PAGE_COUNT - WORDPLAY_SLOTS_WITH_TALK,
    backTotal: APPENDIX_PAGE_COUNT,
  })).toEqual([
    markHtml(3, "낱말놀이 3 / 4", true),
    markHtml(4, "낱말놀이 4 / 4", true),
  ]);
});

/** 영어 책도 같은 기호다 — 이름만 그 언어로 바뀐다(마크의 문법은 한 벌). */
test("영어 책 — 이름만 Word play로 바뀌고 점·번호 문법은 그대로다", () => {
  const marks = marksOf({ ...base, wordLanguage: "en", mobileSpread: false, pageSide: 576 });
  expect(marks[0]).toBe(markHtml(1, "Word play 1 / 4", true));
  expect(marks).toHaveLength(APPENDIX_PAGE_COUNT);
});
