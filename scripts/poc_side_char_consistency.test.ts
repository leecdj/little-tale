import { test } from "node:test";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import assert from "node:assert/strict";
import {
  simulateFriendshipBook, findHelperPages,
  HELPER_APPEARANCE, makeHelperSide, makeMainCharacter, buildArmPagePrompt,
  buildImageRequestBody, portraitBody,
  parseJudgeScores, armIsConsistent, decideOutcome,
  buildComparisonSheetHtml,
} from "./poc_side_char_consistency.ts";
import { buildStoryBible } from "../supabase/functions/_shared/prompts/index.ts";

test("friendship 책 시뮬레이션 → helper 라벨·등장 페이지 추출", () => {
  const { book, helperLabel } = simulateFriendshipBook(0);
  assert.ok(helperLabel && helperLabel.length > 0, "helperLabel 비어있으면 안 됨");
  assert.ok(Array.isArray(book.outline20) && book.outline20.length === STORYBOOK_PAGE_COUNT);

  const pages = findHelperPages(book.outline20, helperLabel);
  assert.ok(pages.length >= 3, `helper 등장 페이지 3장 이상 기대, 실제 ${pages.length}`);
  for (const p of pages) {
    assert.ok(p.beat.includes(helperLabel), `p${p.page} beat에 helper 라벨 포함해야`);
    assert.ok(p.page >= 1 && p.page <= 20);
  }
});

test("arm 프롬프트: 두 arm 모두 helper 외형텍스트+scene 포함, B+만 두번째 이미지 노트", () => {
  const main = makeMainCharacter("별이");
  const sb = buildStoryBible(main, "sprout" as never, "friendship" as never);
  const helper = makeHelperSide("강아지");
  const beat = "강아지와 함께 언덕을 오른다";

  const b = buildArmPagePrompt(main, sb, helper, 7, beat, "B");
  const bplus = buildArmPagePrompt(main, sb, helper, 7, beat, "Bplus");

  for (const p of [b, bplus]) {
    assert.ok(p.includes(beat), "scene(beat) 포함해야");
    assert.ok(p.includes(HELPER_APPEARANCE.signature), "helper signature 텍스트 포함해야");
    assert.ok(p.includes("강아지"), "helper 이름 포함해야");
  }
  assert.ok(/SECOND image/i.test(bplus), "B+는 두 번째 이미지 참조 노트 있어야");
  assert.ok(!/SECOND image/i.test(b), "B는 두 번째 이미지 노트 없어야");
});

test("요청 바디: 참조 파트 수가 arm 차이, 텍스트는 항상 마지막", () => {
  const p1 = { inlineData: { mimeType: "image/png", data: "AAA" } };
  const p2 = { inlineData: { mimeType: "image/png", data: "BBB" } };

  const bBody = buildImageRequestBody("prompt-x", [p1]);            // Arm B: 참조 1
  const bplusBody = buildImageRequestBody("prompt-x", [p1, p2]);    // Arm B+: 참조 2

  const bParts = (bBody.contents as Array<{ parts: Array<Record<string, unknown>> }>)[0].parts;
  const bplusParts = (bplusBody.contents as Array<{ parts: Array<Record<string, unknown>> }>)[0].parts;
  assert.equal(bParts.length, 2, "B: 이미지1 + 텍스트1");
  assert.equal(bplusParts.length, 3, "B+: 이미지2 + 텍스트1");
  assert.equal(bParts.at(-1)!.text, "prompt-x", "텍스트 파트가 마지막");
  assert.equal(bplusParts.at(-1)!.text, "prompt-x");
  assert.ok(bBody.generationConfig, "generationConfig 존재");

  const port = portraitBody("빨간 반다나 강아지");
  assert.equal((port.contents as Array<{ parts: unknown[] }>)[0].parts.length, 1, "초상은 텍스트만(참조 없음)");
});

test("judge 파싱: 순수 JSON·잡음 감싼 JSON·클램프", () => {
  assert.deepEqual(parseJudgeScores('{"hair":1,"face":2,"outfit":0,"signature":1}'),
    { hair: 1, face: 2, outfit: 0, signature: 1 });
  assert.deepEqual(parseJudgeScores('설명...\n{"hair":9,"face":-3,"outfit":2,"signature":5}\n끝'),
    { hair: 5, face: 0, outfit: 2, signature: 5 }); // 클램프 0..5
  assert.deepEqual(parseJudgeScores("깨진값"), { hair: 0, face: 0, outfit: 0, signature: 0 });
});

test("arm 일관성 + 결정 규칙", () => {
  const good = [{ hair: 1, face: 1, outfit: 1, signature: 0 }, { hair: 0, face: 1, outfit: 2, signature: 1 }];
  const bad = [{ hair: 3, face: 4, outfit: 3, signature: 4 }];
  assert.equal(armIsConsistent(good), true);
  assert.equal(armIsConsistent(bad), false);
  assert.equal(armIsConsistent([]), false);

  assert.match(decideOutcome(true, false), /orphan 배선/);
  assert.match(decideOutcome(false, true), /B\+/);
  assert.match(decideOutcome(false, false), /C\(인터리브\)/);
});

test("비교 시트: arm별 헤더 + 행별 img 상대참조", () => {
  const rows = [
    { arm: "B" as const, pass: 1, page: 7, file: "B_pass1_p7.png" },
    { arm: "B" as const, pass: 1, page: 8, file: "B_pass1_p8.png" },
    { arm: "Bplus" as const, pass: 1, page: 7, file: "Bplus_pass1_p7.png" },
  ];
  const html = buildComparisonSheetHtml(rows, "강아지");
  assert.ok(html.includes("강아지"), "helper 라벨 표기");
  assert.ok(html.includes('src="./B_pass1_p7.png"'), "상대경로 img 참조");
  const imgCount = (html.match(/<img /g) || []).length;
  assert.equal(imgCount, 3, "행 수만큼 img");
  assert.ok(/Arm B\b/.test(html) && /Arm B\+/.test(html), "두 arm 헤더");
});
