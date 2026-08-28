import test from "node:test";
import assert from "node:assert/strict";
import { STORY_THEMES, backgroundCountFor, uniformBackgroundCount, backgroundNamesFor } from "./storyThemes.ts";
// 드리프트 가드용 — 배경 이름의 진실은 백엔드 팔레트다 (backgroundSlots.test.ts와 같은 크로스-바운더리 선례)
import { paletteV2For } from "../../supabase/functions/_shared/prompts/companionPalette.ts";

test("테마 6종 — 값 중복 없음", () => {
  assert.equal(STORY_THEMES.length, 6);
  assert.equal(new Set(STORY_THEMES.map((t) => t.value)).size, 6);
});

test("모든 테마의 대표 그림 경로가 씬 에셋 규칙을 따른다", () => {
  for (const t of STORY_THEMES) {
    assert.match(t.image, /^\/assets\/scenes\/[a-z]+-\d+\.webp$/, `${t.value} 대표 그림 경로`);
    assert.ok(t.image.startsWith(`/assets/scenes/${t.value}-`), `${t.value} 대표 그림은 그 테마 씬이어야 한다`);
  }
});

test("배경 수는 SEED_SCENE_MAP에서 세어 온다 — 6테마 전부 매핑돼 있다", () => {
  for (const t of STORY_THEMES) {
    assert.ok(backgroundCountFor(t.value) > 0, `${t.value} 배경 미매핑 — 랜딩이 0곳이라고 말하게 된다`);
  }
});

test("여섯 테마가 같은 배경 수를 가진다 — 랜딩의 '테마마다 N곳' 문장이 이 값에 걸려 있다", () => {
  const n = uniformBackgroundCount();
  assert.equal(n, 4, "달라졌다면 랜딩 카피(StoryVarietyShowcase)도 함께 고쳐야 한다");
  assert.equal(STORY_THEMES.length * (n ?? 0), 24, "랜딩이 말하는 '시작하는 곳' 총수");
});

test("미등록 테마는 0 — 폴백이 조용히 거짓 숫자를 내지 않는다", () => {
  assert.equal(backgroundCountFor("nope"), 0);
});

test("배경 이름 미러가 백엔드 팔레트와 한 글자도 안 어긋난다 (드리프트 가드)", () => {
  for (const t of STORY_THEMES) {
    assert.deepEqual(
      [...backgroundNamesFor(t.value)],
      [...paletteV2For(t.value).backgrounds],
      `${t.value} 배경 이름 미러가 팔레트와 다르다 — 랜딩 배지가 없는 장소를 광고하게 된다`,
    );
  }
});

test("배경 이름 수 = 배경 씬 수 — 배지와 '4곳'이 같은 것을 센다", () => {
  for (const t of STORY_THEMES) {
    assert.equal(backgroundNamesFor(t.value).length, backgroundCountFor(t.value), t.value);
  }
});

test("미등록 테마는 빈 배열 — 배지가 조용히 남의 장소를 보이지 않는다", () => {
  assert.deepEqual([...backgroundNamesFor("nope")], []);
});
