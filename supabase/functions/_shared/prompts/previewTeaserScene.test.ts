import test from "node:test";
import assert from "node:assert/strict";
import { deterministicTeaserScene } from "./previewTeaserScene.ts";
import { isValidSceneSpec, SUBJECT_LOCK_NOTE } from "./companionSceneSpec.ts";
import { normalizePreviewSceneSpec } from "./previewSceneSpec.ts";
import { paletteV2For, goalPairForSeed } from "./companionPalette.ts";
import { coverCrisisFor, coverOnlyHelpeeFor } from "./companionCoverCrisis.ts";
import { deterministicTeaserProse, teaserStageBeat } from "./previewTeaserProse.ts";
import { subNameTokens } from "./companionTemplates.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];

test("전수 가드: 초상 미확보(allowHelpee 미전달)면 48조합 모두 hero-단독을 유지한다(LLM 미호출 조건)", () => {
  // 이 가드가 깨지면 그 조합은 조용히 gpt-4o 폴백으로 되돌아간다 — 비용·지연이 되살아나므로
  // "결정론이 실제로 적용되는가"를 CI가 지키게 한다. 곤경 장면이 조연을 원해도 초상이 없으면
  // 현행 놀이 경로로 폴백한다 — "참조 없는 조연 금지" 금지선의 전수 검증이기도 하다.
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

test("[곤경 표지] 초상 확보(allowHelpee=true) 시 48조합 전량이 곤경 장면을 방출한다", () => {
  let withHelpee = 0, solo = 0;
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    const goal = goalPairForSeed(theme, seed)[branch];
    const background = paletteV2For(theme).backgrounds[seed];
    const crisis = coverCrisisFor(theme, seed, branch)!;
    const r = deterministicTeaserScene({
      theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이", background, allowHelpee: true,
    });
    const at = `${theme}/s${seed}/${branch}`;
    assert.ok(r, `${at}: 미산출`);
    assert.ok(isValidSceneSpec(r!.sceneSpec), `${at}: sceneSpec 형태 위반`);
    // 곤경 장면이 실제로 적용됐는가 — 무드·주인공 표정이 저작 테이블과 일치해야 한다.
    assert.equal(r!.sceneSpec.emotion, crisis.emotion, `${at}: 곤경 무드 미적용(놀이 표지로 회귀)`);
    assert.equal(r!.sceneSpec.cast[0].expression, crisis.heroExpression, `${at}: 주인공 표정 미적용`);
    assert.ok(!/까요\?|["“”]/.test(r!.sceneSpec.action), `${at}: 글자 오염원 유입`);
    if (crisis.helpee) {
      assert.equal(r!.sceneSpec.cast.length, 2, `${at}: 조연 곤경인데 cast에 조연이 없다`);
      const h = r!.sceneSpec.cast[1];
      assert.equal(h.ref, "helpee");
      assert.equal(h.expression, crisis.helpee.expression, `${at}: 조연 표정 미적용`);
      // 주체 잠금 — 조연의 울음·끼임이 주인공에게 옮겨 그려지는 것을 막는 본편 p11과 같은 장치.
      assert.ok(h.action?.includes(SUBJECT_LOCK_NOTE), `${at}: 조연 주체 잠금 누락`);
      assert.equal(r!.helpeeName, h.name, `${at}: helpeeName 반환 불일치(프런트가 초상을 못 찾는다)`);
      // sceneDescription 폴백도 조연을 부정하면 안 된다(cast와 산문의 인물 수 일치).
      assert.ok(r!.sceneDescription.includes("Exactly two characters"), `${at}: 폴백 산문이 조연을 부정`);
      withHelpee++;
    } else {
      assert.equal(r!.sceneSpec.cast.length, 1, `${at}: 단독 장면인데 cast 초과`);
      assert.equal(r!.helpeeName, undefined);
      solo++;
    }
  }
  // 조연 3원 분포 — 팔레트 17 + 표지 전용 3 = 20, 단독 28. 어긋나면 저작 정렬이 깨진 것.
  assert.equal(withHelpee, 20);
  assert.equal(solo, 28);
});

test("[곤경 표지] cover-only 조연(사람 친구·다친 새)은 표지 전용 정의의 이름으로 나온다", () => {
  const cases: Array<[string, number, string]> = [
    ["friendship", 2, "friendship.goal.5"],
    ["friendship", 2, "friendship.goal.3"],
    ["friendship", 3, "friendship.goal.6"],
  ];
  for (const [theme, seed, goalId] of cases) {
    const background = paletteV2For(theme).backgrounds[seed];
    const r = deterministicTeaserScene({
      theme, variationSeed: seed, goalOptionId: goalId, heroName: "별이", background, allowHelpee: true,
    })!;
    const def = coverOnlyHelpeeFor(goalId)!;
    assert.equal(r.helpeeName, def.name, `${goalId}: cover-only 이름 불일치`);
    assert.equal(r.sceneSpec.cast[1]?.name, def.name);
  }
});

test("[곤경 표지] 조연 곤경 조합은 초상 미확보 시 현행 놀이 표지로 폴백한다(참조 없는 조연 금지)", () => {
  // adventure s0 b1 = 아기 토끼 구출(팔레트 조연). allowHelpee 없으면 곤경이 아니라 현행 놀이로.
  const r = deterministicTeaserScene({
    theme: "adventure", variationSeed: 0, goalOptionId: "adventure.goal.1", heroName: "별이", background: "숲속 산책길",
  })!;
  assert.equal(r.sceneSpec.cast.length, 1);
  assert.equal(r.sceneSpec.emotion, "joyful", "폴백은 현행 놀이 표지여야 한다(무회귀)");
  assert.equal(r.helpeeName, undefined);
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

test("[짧은 티저 2026-08-05] 그림 beat는 산문이 아니라 STAGE_OPENINGS에서 온다(그림 불변)", () => {
  // 아이가 읽는 산문이 2문장으로 줄었을 때 그림까지 따라 바뀌면 안 된다 — 표지 48장은
  // 이미 검수를 통과한 자산이다. action의 출처는 두 갈래이고, **어느 쪽도 짧은 산문이 아니다**:
  //   · 조연 없는 곤경(28) → 곤경 테이블의 action
  //   · 조연 곤경 + 초상 미확보(20) → 놀이 경로 = STAGE_OPENINGS의 무대 도입 문장
  // 여기가 깨지면 산문을 고칠 때마다 표지가 소리 없이 바뀐다.
  let viaCrisis = 0, viaBeat = 0;
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    const goal = goalPairForSeed(theme, seed)[branch];
    const background = paletteV2For(theme).backgrounds[seed];
    const crisis = coverCrisisFor(theme, seed, branch)!;
    // allowHelpee 미전달 = 조연 곤경이면 놀이 경로로 폴백 — beat가 실제로 쓰이는 경로다.
    const r = deterministicTeaserScene({
      theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이", background,
    })!;
    const beat = teaserStageBeat({ theme, variationSeed: seed, heroName: "별이" })!;
    const prose = deterministicTeaserProse({ theme, variationSeed: seed, goalOptionId: goal.id, heroName: "별이" })!;
    const at = `${theme}/s${seed}/${branch}`;
    // sceneSafe가 문장부호를 다듬으므로 완전 일치가 아니라 "출처의 앞머리가 살아 있는가"로 본다.
    const head = (s: string) => subNameTokens(s, "", "별이").slice(0, 12);
    if (crisis.helpee) {
      assert.ok(r.sceneSpec.action.startsWith(head(beat)), `${at}: 놀이 경로 action이 무대 도입 문장에서 오지 않는다 — ${r.sceneSpec.action}`);
      viaBeat++;
    } else {
      assert.ok(r.sceneSpec.action.startsWith(head(crisis.action)), `${at}: 곤경 경로 action이 곤경 테이블에서 오지 않는다 — ${r.sceneSpec.action}`);
      viaCrisis++;
    }
    // 산문 테이블은 어느 경로에도 소비되지 않는다 — 훅 문장이 새면 그림에 글자 지시가 들어간다.
    assert.ok(!r.sceneSpec.action.includes(prose.split(/(?<=[.!?])\s+/)[1]), `${at}: 산문 훅이 그림 지시서로 유입`);
  }
  assert.equal(viaCrisis, 28);
  assert.equal(viaBeat, 20);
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
