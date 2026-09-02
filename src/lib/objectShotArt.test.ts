/**
 * objectShotArt.test.ts — 미리 구운 사물 샷을 «바꿔도 되는 자리»에서만 바꾸는가.
 *
 * 여기는 **Edge를 안 부르는 검사**만 둔다(매니페스트↔디스크·화풍 대조) — 프런트 타입체크가
 * Edge 코드를 끌어오면 lib 타깃이 달라 깨진다. 조립 경로를 타는 통합 검사는
 * `supabase/functions/_shared/prompts/objectShotWiring.test.ts`에 있다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { styleIndexOf } from "./objectShotArt.ts";
import { OBJECT_SHOT_FILES } from "./objectShotManifest.ts";
import { CHARACTER_VISUAL_STYLE_VARIANTS } from "./bookTypes.ts";

const DIR = resolve(process.cwd(), "public/assets/object-shots");
const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;

/**
 * 🔴 매니페스트는 **생성물**이다. 손으로 고치거나 굽고 나서 안 돌리면, 화면은 없는 파일을
 * 가리키거나(404) 있는 파일을 안 쓴다(조용한 낭비). 둘 다 아무도 못 본다 — 그래서 여기서 잰다.
 */
test("매니페스트 == 디스크 — 굽고 나서 --manifest를 안 돌리면 붉어진다", () => {
  const onDisk = readdirSync(DIR)
    .filter((f) => f.endsWith(".webp") && !f.endsWith(".new.webp"))
    .map((f) => f.replace(/\.webp$/, "")).sort();
  assert.deepEqual([...OBJECT_SHOT_FILES].sort(), onDisk,
    "매니페스트와 실제 파일이 다르다 — `npx tsx scripts/gen_object_shots.ts --manifest`");
});

test("매니페스트의 모든 파일이 실재한다 — 화면이 404를 가리키지 않는다", () => {
  for (const stem of OBJECT_SHOT_FILES) {
    assert.ok(existsSync(resolve(DIR, `${stem}.webp`)), `${stem}.webp 없음`);
  }
});

test("화풍은 첫 줄로 가른다 — 뒷줄이 개정돼도 조용히 null이 되지 않는다", () => {
  CHARACTER_VISUAL_STYLE_VARIANTS.forEach((v, i) => assert.equal(styleIndexOf(v), i));
  // 뒷줄이 바뀐 판(실사고: 크레용 판에 한 줄이 더 붙어 있었다) — 그래도 같은 화풍으로 읽혀야 한다.
  assert.equal(styleIndexOf(`${CHARACTER_VISUAL_STYLE_VARIANTS[2]}\nSomething added later.`), 2);
  assert.equal(styleIndexOf("Watercolor storybook."), null);
  assert.equal(styleIndexOf(undefined), null);
});

