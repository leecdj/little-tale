import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { QUEST_BACKGROUNDS } from "./questBackgrounds.ts";

/**
 * `/quest`에서 부모가 고른 무대 번호가 곧 `variationSeed`이고, 서버는 `backgrounds[seed % 4]`로 책 배경을 고른다.
 * 두 목록의 **순서**가 어긋나면 «깜깜 동굴»을 골랐는데 «시냇가» 책이 나온다 — 화면 목록이 서버 팔레트와 같은지 지킨다.
 */
const src = readFileSync("supabase/functions/_shared/prompts/companionPalette.ts", "utf8");
const blocks = [...src.matchAll(/^\s{2}(\w+):\s*\{\s*\n(?:\s*\/\/[^\n]*\n)*\s*backgrounds:\s*\[([^\]]*)\]/gm)];

test("서버 팔레트에서 테마별 배경 목록을 찾는다", () => {
  assert.ok(blocks.length >= 6, `배경 목록을 ${blocks.length}개만 찾았다 — 팔레트 모양이 바뀌었나?`);
});

for (const [theme, names] of Object.entries(QUEST_BACKGROUNDS)) {
  test(`${theme}: 화면의 무대 순서 = 서버 배경 순서`, () => {
    const mine = blocks.filter((m) => m[1] === theme);
    assert.ok(mine.length > 0, `${theme} 팔레트를 찾지 못했다`);
    for (const m of mine) {
      const server = [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
      assert.deepEqual([...names], server);
    }
  });
}
