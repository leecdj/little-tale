import { test } from "node:test";
import assert from "node:assert/strict";
import {
  simulateFriendshipBook, findHelperPages,
  HELPER_APPEARANCE, makeHelperSide, makeMainCharacter, buildArmPagePrompt,
} from "./poc_side_char_consistency.ts";
import { buildStoryBible } from "../supabase/functions/_shared/prompts/index.ts";

test("friendship 책 시뮬레이션 → helper 라벨·등장 페이지 추출", () => {
  const { book, helperLabel } = simulateFriendshipBook(0);
  assert.ok(helperLabel && helperLabel.length > 0, "helperLabel 비어있으면 안 됨");
  assert.ok(Array.isArray(book.outline20) && book.outline20.length === 20);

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
