import test from "node:test";
import assert from "node:assert/strict";
import { COVER_ART_BY_GOAL, coverArtFor } from "./companionCoverArt.ts";
import { coverCrisisFor } from "./companionCoverCrisis.ts";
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

/**
 * 표지 연출을 **의도적으로** 두지 않은 목표 — 이유가 각각 있다.
 * 이 목록 밖에서 미등재가 생기면 저작 누락이므로 아래 테스트가 잡는다.
 */
const INTENTIONALLY_UNREGISTERED: Record<string, string> = {
  "friendship.goal.6": "대상이 생물(다친 새)인데 팔레트에 helpee 미저작 — 참조를 만들 수 없다",
  "magic.goal.3": "T7 p2에 the mossy door / the castle gate 가 이미 있다",
  "nature.goal.3": "T7 p2에 the fallen-leaf drifts 가 이미 있다",
  "nature.goal.4": "T7 p2에 the wish flower 가 이미 있다",
  "nature.goal.7": "T7 p2에 the golden tree 가 이미 있다",
  "growth.goal.6": "T7 p2에 the bicycle(보조바퀴 포함) 이 이미 있다",
};

test("[표지] 저작 누락은 의도된 목록 안에서만 허용된다", () => {
  // 미등재 자체는 정당할 수 있다(무대가 이미 목표 사물을 놓아주거나 helpee가 없거나).
  // 다만 **왜 비었는지**가 기록돼 있어야 한다 — 안 그러면 저작 실수와 구분되지 않는다.
  const missing = allGoalIds().filter((id) => !COVER_ART_BY_GOAL[id]);
  const undocumented = missing.filter((id) => !INTENTIONALLY_UNREGISTERED[id]);
  assert.deepEqual(undocumented, [], `이유 없이 비어 있는 목표: ${undocumented.join(", ")}`);
  // 반대 방향도 막는다 — 목록에 남아 있는데 실제로는 저작된 항목(문서 부패).
  const stale = Object.keys(INTENTIONALLY_UNREGISTERED).filter((id) => COVER_ART_BY_GOAL[id]);
  assert.deepEqual(stale, [], `저작됐는데 미등재 목록에 남은 항목: ${stale.join(", ")}`);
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

test("[표지] prop 목표는 상징물(coverArt prop 또는 곤경 전용 소품)이 실제로 props에 실린다", () => {
  // [곤경 표지 2026-08-02] 곤경 장면은 coverArt prop을 그대로 쓰거나(useCoverProp), 곤경 순간에
  // 맞는 대체 서술(extraProps: 흩날리는 지도 조각·날아가는 연·무너진 모래성)로 목표를 싣는다.
  // 계약의 본질은 "표지가 목표를 반영한다" — 어느 쪽이든 목표 전용 소품이 최소 1개 실려야 한다.
  let checked = 0;
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    const goal = goalPairForSeed(theme, seed)[branch];
    const art = coverArtFor(goal.id);
    if (!art?.prop) continue;
    const crisis = coverCrisisFor(theme, seed, branch);
    const r = deterministicTeaserScene({
      theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이",
      background: paletteV2For(theme).backgrounds[seed],
    });
    assert.ok(r, `${goal.id}: 티저 장면 미산출`);
    const props = r!.sceneSpec.props ?? [];
    // 곤경 장면이 조연으로 목표를 반영하는 조합(표지 전용 조연 등)은 소품이 필요 없다 —
    // 여기(allowHelpee 미전달)서는 현행 폴백 경로가 여전히 상징물을 싣는지만 본다.
    const goalProps = crisis?.helpee
      ? [art.prop]
      : [
        ...(crisis?.useCoverProp || !crisis ? [art.prop] : []),
        ...(crisis?.extraProps ?? []),
      ];
    assert.ok(goalProps.length > 0, `${goal.id} s${seed}: 곤경 장면에 목표 전용 소품이 저작되지 않았다`);
    assert.ok(
      goalProps.some((p) => props.includes(p)),
      `${goal.id} s${seed}: 목표 상징물이 props에 안 실렸다 — 표지가 목표를 반영하지 못한다`,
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
  // 🔴 표정: [곤경 표지 2026-08-02] 조연 표정은 곤경 저작 테이블에서 온다 — 무드 폴백(주인공과
  //   같은 표정)이 되살아나면 "도와줘야 할 조연이 주인공처럼 웃는 표지"가 되어 서사가 죽는다.
  const crisis = coverCrisisFor("adventure", 0, 1);
  assert.ok(crisis?.helpee, "adventure s0 b1 곤경 장면에 조연 저작이 없다");
  assert.equal(r!.sceneSpec.cast[1].expression, crisis!.helpee!.expression, "표지 조연 표정이 곤경 저작과 어긋난다");
  assert.notEqual(
    r!.sceneSpec.cast[1].expression, r!.sceneSpec.cast[0].expression,
    "조연이 주인공과 같은 표정 — 무드 폴백이 되살아났다",
  );
  // 산문 폴백도 조연을 부정하면 안 된다(cast와 모순되면 모델이 한쪽을 버린다).
  assert.ok(!/Exactly one protagonist/.test(r!.sceneDescription), "폴백 산문이 여전히 '주인공 단독'이다");
});

test("[표지] 🔴 prop이 그 무대의 기존 T7 소품과 겹치지 않는다", () => {
  // 실제로 겪었다: growth.goal.6에 "민트그린 자전거"를 저작했는데 그 무대의 T7 소품엔 이미
  // "체리레드 자전거"가 있었다. FIXED PROPS 블록은 "각 항목은 **하나의** 공식 디자인"이라고
  // 못 박으므로, 같은 사물이 두 디자인으로 실리면 모델이 둘 중 하나를 버리거나 섞는다.
  // 저작 규칙: 무대에 이미 있는 사물은 상징이 될 수 없다 — 다른 것을 고른다
  //   (자전거 → 떼어낸 보조바퀴 / 그림종이 → 크레용 상자 / 팝업북 → 읽기 자리).
  const STOP = new Set([
    "the", "a", "an", "of", "and", "with", "in", "on", "at", "its", "one", "small", "large",
    "bright", "soft", "warm", "open", "from", "beside", "into", "that", "this", "some", "each",
  ]);
  const sig = (s: string) =>
    new Set(s.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)));

  // [곤경 표지 2026-08-02] 곤경 장면은 coverArt prop을 장면에 안 실을 수 있다(useCoverProp=false,
  // 흩날리는 지도 조각 같은 대체 서술). 가드의 대상은 원래 의도 그대로 **우리가 목표 반영으로
  // 추가한 소품**(coverArt prop·곤경 extraProps)이다 — 이것이 장면의 다른 소품(무대 기존 T7
  // 소품 또는 다른 추가 소품)과 같은 사물로 겹치면 모델이 둘 중 하나를 버리거나 섞는다.
  // 무대 기존 소품끼리(뜨는 책↔뜨는 찻잔 등)는 별도 저작 영역이라 여기서 판정하지 않는다.
  const offenders: string[] = [];
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    const goal = goalPairForSeed(theme, seed)[branch];
    const art = coverArtFor(goal.id);
    const crisis = coverCrisisFor(theme, seed, branch);
    for (const allowHelpee of [false, true]) {
      const r = deterministicTeaserScene({
        theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이",
        background: paletteV2For(theme).backgrounds[seed], allowHelpee,
      });
      const props = r?.sceneSpec.props ?? [];
      const goalAdded = new Set(
        [art?.prop, ...(crisis?.extraProps ?? [])].filter((p): p is string => !!p && props.includes(p)),
      );
      for (const mine of goalAdded) {
        for (const other of props.filter((p) => p !== mine)) {
          // 추가 소품 짝은 한 번만 판정(중복 보고 방지) — Set 순회 순서 기준 앞선 쪽만.
          if (goalAdded.has(other) && [...goalAdded].indexOf(other) < [...goalAdded].indexOf(mine)) continue;
          const shared = [...sig(mine)].filter((w) => sig(other).has(w));
          // 2낱말 이상 겹치면 같은 사물일 개연성이 높다(우연 일치는 보통 1낱말).
          if (shared.length >= 2) {
            offenders.push(`${goal.id} s${seed}${allowHelpee ? "+helpee" : ""}: [${shared.join(", ")}] "${mine.slice(0, 40)}…" ↔ "${other.slice(0, 40)}…"`);
          }
        }
      }
    }
  }
  assert.deepEqual(offenders, [], `목표 추가 소품이 장면의 다른 소품과 같은 사물로 겹친다:\n  ${offenders.join("\n  ")}`);
});

test("[표지] 🔴 모든 시드에서 목표 A/B 중 최소 한쪽은 표지 연출을 갖는다", () => {
  // 이게 이 기능의 **제품 계약**이다 — 아이가 둘 중 무엇을 골랐는지 표지에서 갈려야 한다.
  // 양쪽 다 미등재면 그 시드는 예전처럼 A/B 표지가 동일해진다(반영 0%로 회귀).
  // 미등재는 정당한 선택일 수 있다(무대가 이미 목표 사물을 놓아준다) — 단 **짝의 반대편이
  // 구별을 담당할 때만** 그렇다. 그 조건을 여기서 강제한다.
  const same: string[] = [];
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) {
    const [a, b] = goalPairForSeed(theme, seed);
    if (!coverArtFor(a.id) && !coverArtFor(b.id)) same.push(`${theme} s${seed}: ${a.label} vs ${b.label}`);
  }
  assert.deepEqual(same, [], `A/B 표지가 같아지는 시드:\n  ${same.join("\n  ")}`);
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
