import test from "node:test";
import assert from "node:assert/strict";
import { deterministicTeaserScene } from "./previewTeaserScene.ts";
import { isValidSceneSpec } from "./companionSceneSpec.ts";
import { normalizePreviewSceneSpec } from "./previewSceneSpec.ts";
import { paletteV2For, goalPairForSeed } from "./companionPalette.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];

test("전수 가드: 6테마 × 시드 0-3 × A/B 48조합이 hero-단독 게이트를 통과한다(LLM 미호출 조건)", () => {
  // 이 가드가 깨지면 그 조합은 조용히 gpt-4o 폴백으로 되돌아간다 — 비용·지연이 되살아나므로
  // "결정론이 실제로 적용되는가"를 CI가 지키게 한다.
  let checked = 0;
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    const goal = goalPairForSeed(theme, seed)[branch];
    const background = paletteV2For(theme).backgrounds[seed];
    const r = deterministicTeaserScene({
      theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이", background,
    });
    assert.ok(r, `${theme}/s${seed}/${branch}: 결정론 티저 장면 미산출(LLM 폴백으로 샘)`);
    assert.ok(isValidSceneSpec(r!.sceneSpec), `${theme}/s${seed}/${branch}: sceneSpec 형태 위반`);
    assert.ok(normalizePreviewSceneSpec(r!.sceneSpec), `${theme}/s${seed}/${branch}: 티저 hero-단독 게이트 기각`);
    assert.equal(r!.sceneSpec.cast.length, 1);
    assert.equal(r!.sceneSpec.cast[0].ref, "hero");
    // 프런트 계약: sceneDescription이 비면 티저 전체가 throw(StoryStudio) — 항상 채운다.
    assert.ok(r!.sceneDescription.length > 40, `${theme}/s${seed}/${branch}: sceneDescription 빈약`);
    // 그림 지시서에 독자 유도 질문("~했을까요?")이 새면 장면이 아니라 카피가 그려진다.
    assert.ok(!/까요\?/.test(r!.sceneSpec.action), `${theme}/s${seed}/${branch}: 유도 질문이 action에 유입`);
    // 대사 인용부는 sceneSafe가 제거한다(글자 오염원) — 첫 문장엔 원래 없지만 계약으로 고정.
    assert.ok(!/["“”]/.test(r!.sceneSpec.action), `${theme}/s${seed}/${branch}: 인용부호 잔존`);
    checked++;
  }
  assert.equal(checked, 48);
});

test("레거시·미저작은 null → 호출부 LLM 폴백(무회귀)", () => {
  const background = paletteV2For("family").backgrounds[0];
  assert.equal(
    deterministicTeaserScene({ theme: "family", variationSeed: 0, goalOptionId: undefined, heroName: "별이", background }),
    null,
    "optionId 없는 레거시 세션은 결정론화하지 않는다",
  );
  assert.equal(
    deterministicTeaserScene({ theme: "__unauthored__", variationSeed: 0, goalOptionId: "x.goal.0", heroName: "별이", background }),
    null,
    "미저작 테마는 null",
  );
});

test("티저 장면은 책 p2(놀이)와 같은 무대·소품 락을 공유한다", () => {
  const goal = goalPairForSeed("family", 1)[1];
  const r = deterministicTeaserScene({
    theme: "family", variationSeed: 1, goalOptionId: goal.id, heroName: "별이", background: "고소한 부엌",
  })!;
  assert.match(r.sceneSpec.scenery ?? "", /cozy home kitchen/, "T7 p2 scenery 주입");
  assert.ok((r.sceneSpec.props ?? []).length > 0, "T7 p2 props 주입");
  assert.equal(r.sceneSpec.place, "고소한 부엌");
  assert.equal(r.sceneSpec.emotion, "joyful");
});
