import test from "node:test";
import assert from "node:assert/strict";
import { sceneSafe, buildSceneSpecForPage } from "./companionSceneSpec.ts";

test("sceneSafe: 인용부호·연출지시 괄호·메타라벨 제거, 내용 유지", () => {
  assert.equal(
    sceneSafe(`"내 연~!" 하고 토끼가 울어. (인물의 대사는 끝까지 살릴 것)`),
    "내 연~! 하고 토끼가 울어.",
  );
  assert.equal(sceneSafe(`첫 장면. 첫 번째 위기: 곰이 나타남`), "첫 장면.");
  assert.equal(sceneSafe(`"스마트 쿼트"도 제거`), "스마트 쿼트도 제거");
  assert.ok(!/["""]/.test(sceneSafe(`"a" "b" 혼합`)), "따옴표 잔존 0");
});

test("buildSceneSpecForPage: p1은 hero 단독, crowd none", () => {
  const s = buildSceneSpecForPage(1, {
    beat: "놀이터. 별이가 폴짝 들어선다 (도입)", emotion: "peaceful",
    background: "놀이터", heroName: "별이", helperName: "강아지",
    helpeeName: "새 친구",
  });
  assert.deepEqual(s.cast.map((c) => c.ref), ["hero"]);
  assert.equal(s.crowd, "none");
  assert.equal(s.action.includes("("), false);
});

test("buildSceneSpecForPage: p11 위기 = hero+helper+helpee, 역할별 표정", () => {
  const s = buildSceneSpecForPage(11, {
    beat: `그런데 그때! 친구 발이 미끄러졌어! "조심해!" (긴장)`, emotion: "excited",
    background: "놀이터", heroName: "별이", helperName: "강아지", helpeeName: "새 친구",
  });
  assert.deepEqual(s.cast.map((c) => c.ref), ["hero", "helper", "helpee"]);
  assert.equal(s.cast.find((c) => c.ref === "helpee")!.expression, "scared");
  assert.equal(s.cast.find((c) => c.ref === "helper")!.expression, "surprised");
});

test("buildSceneSpecForPage: helpee 없는 goal → helpee 행 없음, helpeePages override 우선", () => {
  const noHelpee = buildSceneSpecForPage(11, {
    beat: "b", emotion: "excited", background: "숲", heroName: "별이", helperName: "부엉이",
  });
  assert.ok(!noHelpee.cast.some((c) => c.ref === "helpee"));
  const overridden = buildSceneSpecForPage(11, {
    beat: "b", emotion: "excited", background: "숲", heroName: "별이",
    helperName: "부엉이", helpeeName: "고슴도치", helpeePages: [2, 3],
  });
  assert.ok(!overridden.cast.some((c) => c.ref === "helpee"), "override 밖 페이지는 미등장");
});

test("buildSceneSpecForPage: p17 축하만 distant-few", () => {
  const p17 = buildSceneSpecForPage(17, { beat: "b", emotion: "proud", background: "놀이터", heroName: "별이" });
  assert.equal(p17.crowd, "distant-few");
});
