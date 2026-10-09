import { test } from "node:test";
import assert from "node:assert/strict";
import { START_COPY, THEME_LABEL_EN, CHARACTER_LABEL_EN } from "./landingStartCopy.ts";
import { STORY_THEMES } from "./storyThemes.ts";
import { CHARACTER_TYPES } from "./characterCreation.ts";

test("한/영 문구 키가 같다 — 한쪽만 늘리면 EN 카드에 빈칸이 뜬다", () => {
  assert.deepEqual(Object.keys(START_COPY.en).sort(), Object.keys(START_COPY.ko).sort());
});

test("테마·모습 영어 라벨이 정본 목록을 빠짐없이 덮는다", () => {
  for (const t of STORY_THEMES) assert.ok(THEME_LABEL_EN[t.value], `테마 영어 라벨 없음: ${t.value}`);
  for (const c of CHARACTER_TYPES) assert.ok(CHARACTER_LABEL_EN[c.value], `모습 영어 라벨 없음: ${c.value}`);
});

test("EN 문구에 한글이 섞이지 않는다", () => {
  const all = JSON.stringify(START_COPY.en) + JSON.stringify(THEME_LABEL_EN) + JSON.stringify(CHARACTER_LABEL_EN);
  assert.equal(/[가-힣]/.test(all), false);
});
