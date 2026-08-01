import test from "node:test";
import assert from "node:assert/strict";
import { COVER_ART_BY_GOAL, coverArtFor } from "./companionCoverArt.ts";
import { deterministicTeaserScene } from "./previewTeaserScene.ts";
import { paletteV2For, goalPairForSeed, optionById } from "./companionPalette.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];

/** 팔레트에 실재하는 목표 카드 id 전부. */
function allGoalIds(): string[] {
  const ids: string[] = [];
  for (const t of THEMES) {
    for (const g of (paletteV2For(t) as { goals?: Array<{ id: string }> }).goals ?? []) ids.push(g.id);
  }
  return ids;
}

test("[표지] 저작 키가 전부 실존하는 목표 id다 (오타 = 조용한 무효)", () => {
  const real = new Set(allGoalIds());
  const ghosts = Object.keys(COVER_ART_BY_GOAL).filter((k) => !real.has(k));
  assert.deepEqual(ghosts, [], `실존하지 않는 목표 id: ${ghosts.join(", ")}`);
});

test("[표지] 저작 누락이 있으면 어떤 목표인지 드러난다", () => {
  // 미등재는 "현행 유지"라는 **의도된 선택**일 수 있다(대상이 생물인데 helpee 미저작).
  // 그래서 0을 강제하지 않고, 늘어나면 눈에 띄도록 상한만 고정한다.
  const missing = allGoalIds().filter((id) => !COVER_ART_BY_GOAL[id]);
  assert.ok(
    missing.length <= 1,
    `표지 연출 미등재 ${missing.length}건 — 의도한 것인지 확인 필요: ${missing.join(", ")}`,
  );
});

test("[표지] prop과 helpee는 배타 — 둘 다 실린 항목이 없다", () => {
  for (const [id, art] of Object.entries(COVER_ART_BY_GOAL)) {
    const a = art as { prop?: string; helpee?: true };
    assert.ok(!(a.prop && a.helpee), `${id}: prop과 helpee가 동시에 실렸다`);
    assert.ok(a.prop || a.helpee, `${id}: 둘 다 비었다`);
  }
});

test("[표지] helpee 저작은 팔레트에 실제 helpee가 있는 목표에만 붙는다", () => {
  // 참조 초상은 팔레트 helpee.trait에서 나온다 — 없으면 참조를 만들 수 없어 계약이 깨진다.
  for (const [id, art] of Object.entries(COVER_ART_BY_GOAL)) {
    if (!(art as { helpee?: true }).helpee) continue;
    const opt = optionById(id) as { helpee?: { name?: string; trait?: string } } | undefined;
    assert.ok(opt?.helpee?.name, `${id}: helpee 연출인데 팔레트에 helpee가 없다`);
  }
});

test("[표지] prop 목표는 실제로 sceneSpec.props에 상징물이 실린다", () => {
  let checked = 0;
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    const goal = goalPairForSeed(theme, seed)[branch];
    const art = coverArtFor(goal.id);
    if (!art?.prop) continue;
    const r = deterministicTeaserScene({
      theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이",
      background: paletteV2For(theme).backgrounds[seed],
    });
    assert.ok(r, `${goal.id}: 티저 장면 미산출`);
    assert.ok(
      (r!.sceneSpec.props ?? []).includes(art.prop),
      `${goal.id}: 목표 상징물이 props에 안 실렸다 — 표지가 목표를 반영하지 못한다`,
    );
    checked++;
  }
  assert.ok(checked >= 20, `prop 경로 검사 ${checked}건 — 너무 적다(배선이 끊겼나)`);
});

test("[표지] 🔴 allowHelpee 없이는 조연이 절대 표지에 오르지 않는다", () => {
  // 참조 초상 없이 조연을 그리면 시그니처가 사라진다(실측: 하늘색 스카프 소실) →
  // 표지와 본편 20p의 조연이 달라진다. 첨부 배선이 서기 전까지 이 계약이 유일한 방어다.
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    const goal = goalPairForSeed(theme, seed)[branch];
    if (!coverArtFor(goal.id)?.helpee) continue;
    const r = deterministicTeaserScene({
      theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이",
      background: paletteV2For(theme).backgrounds[seed],
    });
    assert.equal(r!.sceneSpec.cast.length, 1, `${goal.id}: allowHelpee 없이 조연이 cast에 올랐다`);
    assert.equal(r!.helpeeName, undefined, `${goal.id}: allowHelpee 없이 helpeeName이 새어 나갔다`);
  }
});

test("[표지] allowHelpee면 조연이 cast·helpeeName 양쪽에 실린다", () => {
  const goal = goalPairForSeed("adventure", 0).find((g) => coverArtFor(g.id)?.helpee);
  assert.ok(goal, "adventure seed0에 helpee 연출 목표가 없다 — 전제가 바뀌었나");
  const r = deterministicTeaserScene({
    theme: "adventure", variationSeed: 0, goalOptionId: goal!.id, heroName: "별이",
    background: paletteV2For("adventure").backgrounds[0], allowHelpee: true,
  });
  assert.equal(r!.sceneSpec.cast.length, 2);
  assert.equal(r!.sceneSpec.cast[1].ref, "helpee");
  assert.ok(r!.helpeeName, "helpeeName이 비었다 — 프런트가 참조를 못 붙인다");
  // 산문 폴백도 조연을 부정하면 안 된다(cast와 모순되면 모델이 한쪽을 버린다).
  assert.ok(!/Exactly one protagonist/.test(r!.sceneDescription), "폴백 산문이 여전히 '주인공 단독'이다");
});

test("[표지] prop에 장소 표현을 쓰지 않는다 (같은 목표가 다른 무대에 뜬다)", () => {
  // adventure.goal.1은 시드에 따라 숲속 산책길/시냇가, magic 4건은 전부 두 무대를 오간다.
  // "on the path" 같은 표현은 다른 무대에서 모순이 된다.
  const BANNED = /\b(on the path|down the path|along the trail|on the table|on the bench|by the pond|in the cave)\b/i;
  for (const [id, art] of Object.entries(COVER_ART_BY_GOAL)) {
    const p = (art as { prop?: string }).prop;
    if (!p) continue;
    assert.ok(!BANNED.test(p), `${id}: prop에 장소 표현이 있다 — "${p}"`);
  }
});
