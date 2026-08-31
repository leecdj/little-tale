import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkFragments, VERB_PHRASE_ID } from "./check_palette_frag_en.ts";

/** 계약이 실제로 잡는가 — 2026-09-01에 라이브 직전까지 살아 있던 네 가지를 그대로 넣어 본다. */
test("실제로 새 나갔던 조각 넷을 전부 잡는다", () => {
  const bad = checkFragments({
    "adventure.celebrate.0": { bookFrag: '"Yahoo~!" they shouted loudly, echoing all around' },
    "growth.celebrate.0": { bookFrag: 'shouted excitedly once more, “I did it, I did it!”' },
    "friendship.celebrate.2": { bookFrag: "wiggled their bottom in a happy dance" },
    "magic.explore.1.b": { bookFrag: "asked gently, 'Why are you crying?'" },
  });
  assert.equal(bad.length, 4, "네 결함이 전부 잡혀야 한다");
  const why = Object.fromEntries(bad.map((b) => [b.id, b.why]));
  assert.match(why["adventure.celebrate.0"], /제 주어/);
  assert.match(why["growth.celebrate.0"], /끝 문장부호/);
  assert.match(why["friendship.celebrate.2"], /주인공 대명사/);
  assert.match(why["magic.explore.1.b"], /끝 문장부호/);
});

test("통짜 문단(cs*)·제목·라벨은 계약 밖이다 — 여기에 걸리면 게이트가 도피처가 된다", () => {
  assert.ok(!VERB_PHRASE_ID.test("family.cs4.s0"), "해법 문단은 제 마침표를 갖는다");
  assert.ok(!VERB_PHRASE_ID.test("family.ep0.title.0.0"), "제목은 술어가 아니다");
  assert.ok(!VERB_PHRASE_ID.test("adventure.helper.0"), "조력자 라벨은 술어가 아니다");
  assert.deepEqual(checkFragments({ "family.cs4.s1": { bookFrag: "Dad grabbed the balloon!" } }), []);
});

test("사물을 받는 목적격 them은 결함이 아니다 — 이 구분이 없으면 멀쩡한 문장이 벌점을 받는다", () => {
  assert.deepEqual(
    checkFragments({ "nature.ep2.obstacle.a": { bookFrag: "swept up the fallen leaves and piled them into a big leaf mountain" } }),
    [],
  );
});

test("실물 en.json은 계약을 지킨다", () => {
  const rows = JSON.parse(readFileSync("docs/content/palette-i18n/en.json", "utf8"));
  assert.deepEqual(checkFragments(rows), []);
});

/**
 * [이름 두 번 2026-09-01 · 편집장 지적] 「Byeoli rolled up Byeoli's sleeves」.
 * 주인공은 성별을 몰라 대명사를 못 쓰는데, 그 자리에 이름을 또 넣으면 사람이 둘로 읽힌다.
 * 🔴 처음엔 술어 슬롯만 검사했다가 **cs*(통짜 문단)에 4건을 놓쳤다** — 그래서 전 조각으로 넓혔다.
 */
test("이름+소유격은 술어 슬롯이 아니라 **모든 조각**에서 잡는다", () => {
  const bad = checkFragments({
    "growth.play.0": { bookFrag: "rolled up {주인공}'s sleeves and started bravely" },
    "growth.cs16.s3": { bookFrag: "{주인공} stretched out with the teacher. {주인공}'s body felt refreshed." },
  });
  assert.equal(bad.length, 2, "통짜 문단(cs*)도 아이가 읽는 문장이다 — 계약 밖이 아니다");
  for (const b of bad) assert.match(b.why, /주인공 소유격/);
});

test("소유격이 없는 통짜 문단은 그대로 통과한다 — 문단에 술어 계약을 씌우면 안 된다", () => {
  assert.deepEqual(checkFragments({ "family.cs4.s1": { bookFrag: "Dad reached up high and grabbed the balloon!" } }), []);
});
