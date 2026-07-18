import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHelperPortraitDescription } from "./helperPortraitPrompt.ts";

/**
 * [helper 세계관 2026-07-18] 조력자 초상이 주인공 세계관을 따르는지.
 * 실측 결함: family animal world(주인공=토끼)에서 helper "엄마"가 **사람으로** 렌더됐다
 * (pilot-family-s0B-animal/_portrait_helper.png). 초상 프롬프트가 세계관을 아예 모르는 게 원인.
 * BACKLOG "C3.5 world 이미지 앵커 미배선"의 구체적 발현.
 */

test("humanForm 없는 조력자(동물)는 문구 무변경 — 회귀 0", () => {
  const base = buildHelperPortraitDescription("강아지", "귀여운 강아지");
  const animal = buildHelperPortraitDescription("강아지", "귀여운 강아지", {
    world: "animal", heroSpeciesKo: "토끼", humanForm: undefined,
  });
  assert.equal(animal, base, "동물 조력자는 세계관과 무관하게 그대로 그린다");
  assert.ok(!/사람이 아니라/.test(animal));
});

test("사람 세계 주인공이면 사람형 조력자도 문구 무변경 — 회귀 0", () => {
  const base = buildHelperPortraitDescription("엄마", "다정한 엄마랑 함께 하기");
  const human = buildHelperPortraitDescription("엄마", "다정한 엄마랑 함께 하기", {
    world: "human", heroSpeciesKo: "어린이", humanForm: "kin",
  });
  assert.equal(human, base, "사람 주인공에게 엄마는 사람이 맞다");
});

test("kin(가족)은 동물 세계에서 주인공과 **같은 종**으로 그린다", () => {
  const p = buildHelperPortraitDescription("엄마", "다정한 엄마랑 함께 하기", {
    world: "animal", heroSpeciesKo: "토끼", humanForm: "kin",
  });
  assert.match(p, /토끼/, "주인공 종이 문구에 박혀야 한다");
  assert.match(p, /사람으로 그리지 말/, "사람 금지가 명시돼야 한다");
});

test("kin은 fantasy 세계에서도 주인공 종을 따른다 — animal 2분법이 아니다", () => {
  const p = buildHelperPortraitDescription("아빠", "든든한 아빠랑 함께 하기", {
    world: "fantasy", heroSpeciesKo: "요정", humanForm: "kin",
  });
  assert.match(p, /요정/);
});

test("peer(비가족)는 종을 고정하지 않고 '사람이 아닌 그 세계의 존재'로만 건다", () => {
  const p = buildHelperPortraitDescription("선생님", "친절한 선생님", {
    world: "animal", heroSpeciesKo: "토끼", humanForm: "peer",
  });
  assert.match(p, /사람으로 그리지 말/);
  assert.ok(!/주인공과 같은 토끼/.test(p), "peer에 종을 고정하면 토끼 마을에 토끼 선생님만 사는 세계가 된다");
});

test("kin인데 주인공 종을 모르면 peer와 같은 수준으로 폴백 — 종을 지어내지 않는다", () => {
  const kinNoSpecies = buildHelperPortraitDescription("엄마", "다정한 엄마", {
    world: "animal", humanForm: "kin",
  });
  const peer = buildHelperPortraitDescription("엄마", "다정한 엄마", {
    world: "animal", humanForm: "peer",
  });
  assert.equal(kinNoSpecies, peer);
});

test("kin은 어른 체구를 명시한다 — 어른 조력자가 주인공 복제본(아이)이 되는 함정 차단", () => {
  // 카드 레시피 교훈 #11과 같은 함정. 실측: 엄마 토끼가 아이 토끼 체구로 렌더됐다.
  const p = buildHelperPortraitDescription("엄마", "다정한 엄마랑 함께 하기", {
    world: "animal", heroSpeciesKo: "토끼", humanForm: "kin",
  });
  assert.match(p, /어른 체구/);
});

test("세계관 문장이 붙는 경로엔 1인물 잠금이 항상 따라온다 — 동행 캐릭터 추가 차단", () => {
  // 실측: peer 초상에 요청 없던 파랑새가 어깨에 추가됐다. 세계관 서술이 장면으로 읽힌 것.
  for (const humanForm of ["kin", "peer"] as const) {
    const p = buildHelperPortraitDescription("친구", "든든한 친구", {
      world: "animal", heroSpeciesKo: "토끼", humanForm,
    });
    assert.match(p, /단 하나뿐이다/);
    assert.match(p, /친구/);
  }
});

test("세계관 문장이 없는 경로는 1인물 잠금도 붙지 않는다 — helpee 등 기존 문구 무변경", () => {
  const base = buildHelperPortraitDescription("강아지", "귀여운 강아지");
  assert.ok(!/단 하나뿐이다/.test(base));
});

test("표정 중립 지시는 세계관 분기와 무관하게 항상 유지된다 (eaba39e 보호)", () => {
  for (const opts of [
    undefined,
    { world: "animal" as const, heroSpeciesKo: "토끼", humanForm: "kin" as const },
    { world: "animal" as const, humanForm: "peer" as const },
  ]) {
    assert.match(buildHelperPortraitDescription("엄마", "다정한 엄마", opts), /중립 표정/);
  }
});
