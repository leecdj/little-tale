import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PLACEMENT,
  DEFAULT_WASH,
  PLACEMENT_EXCEPTIONS,
  SCENE_OVERSCAN,
  heroBoxStyle,
  placementFor,
  placementKey,
  washFilter,
} from "./heroPlacement.ts";

test("placementKey: 경로에서 예외 표의 키를 뽑는다", () => {
  assert.equal(placementKey("/assets/scenes/magic-s3-g1-a3.webp"), "magic-s3-g1-a3");
  assert.equal(placementKey("adventure-2.webp"), "adventure-2");
  assert.equal(placementKey("/assets/scenes/nature.webp"), "nature");
});

test("placementFor: 예외가 없으면 기본값 그대로", () => {
  assert.deepEqual(placementFor("/assets/scenes/adventure-1.webp"), DEFAULT_PLACEMENT);
});

/**
 * 🔴 이 테스트가 잠그는 것은 «발이 지면선에 닿는다»이다. 세 값(top·height·groundY)이
 * 서로 어긋나면 캐릭터가 허공에 뜨거나 땅에 파묻히는데, 둘 다 에러가 아니라 그림이다.
 */
test("heroBoxStyle: 상자 아래끝 = 지면선", () => {
  for (const p of [
    DEFAULT_PLACEMENT,
    { groundY: 0.8, heroH: 0.5, heroX: 0.5 },
    { groundY: 1, heroH: 0.95, heroX: 0.3 },
  ]) {
    const s = heroBoxStyle(p);
    const top = Number.parseFloat(s.top);
    const h = Number.parseFloat(s.height);
    assert.ok(
      Math.abs(top + h - p.groundY * 100) < 1e-9,
      `발이 지면선에 안 닿는다: top ${top} + height ${h} ≠ ${p.groundY * 100}`,
    );
    assert.equal(s.left, `${p.heroX * 100}%`);
    assert.equal(s.transform, "translateX(-50%)");
  }
});

test("washFilter: 켠 항목만 나온다 — 꺼진 값이 합성 레이어를 만들지 않게", () => {
  assert.equal(washFilter({ blurPx: 0, saturate: 1, brightness: 1 }), "none");
  assert.equal(washFilter({ blurPx: 4, saturate: 1, brightness: 1 }), "blur(4px)");
  assert.equal(
    washFilter(DEFAULT_WASH),
    `blur(${DEFAULT_WASH.blurPx}px) saturate(${DEFAULT_WASH.saturate}) brightness(${DEFAULT_WASH.brightness})`,
  );
});

/**
 * blur 반경이 커지면 흐려진 가장자리가 프레임 안으로 들어와 액자에 실선이 생긴다.
 * 확대율은 그 반경을 덮을 만큼이어야 한다 — 카드 폭 240px(폰 최소)을 기준으로 잡는다.
 */
test("SCENE_OVERSCAN이 기본 흐림 반경을 덮는다", () => {
  const MIN_CARD_W = 240;
  const grownPx = (MIN_CARD_W * (SCENE_OVERSCAN - 1)) / 2;
  assert.ok(
    grownPx >= DEFAULT_WASH.blurPx,
    `확대로 얻는 여유 ${grownPx.toFixed(1)}px < 흐림 반경 ${DEFAULT_WASH.blurPx}px — 가장자리가 샌다`,
  );
});

/**
 * 예외를 적을 때는 «어느 무대인가»가 실재해야 한다. 오타 한 글자는 조용히 무시되고,
 * 그 무대는 영영 기본값으로 남는다.
 */
test("예외 표의 키는 전부 실재하는 무대다", async () => {
  const { allSceneAssets } = await import("./sceneInventory.ts");
  const known = new Set(allSceneAssets().map((a) => a.key));
  const unknown = Object.keys(PLACEMENT_EXCEPTIONS).filter((k) => !known.has(k));
  assert.deepEqual(unknown, [], `무대 목록에 없는 예외 키:\n${unknown.join("\n")}`);
});
