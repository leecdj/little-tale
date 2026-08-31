import test from "node:test";
import assert from "node:assert/strict";
import { findCollisions, coreOf } from "./check_helper_collision.ts";

/** 2026-09-01에 실제로 라이브 직전까지 있던 모양 — family-s2B의 옆집 개와 조력자 강아지. */
const PAGES_BROKEN = [
  "The dog ran out.",
  "The puppy kept staring at the plate.\n{주인공} held the plate tight and stood next to %HELPER%.\n“Good puppy.”",
];

test("조력자가 될 수 있는 이름을 다른 인물에게 쓰면 잡는다", () => {
  const bad = findCollisions([{ key: "family-s2B", pages: PAGES_BROKEN, helpers: ["the puppy", "Grandma"] }]);
  assert.equal(bad.length, 2, "「The puppy kept staring」과 「Good puppy」 둘 다 걸려야 한다");
  assert.ok(bad.every((b) => b.helper === "the puppy"));
});

test("역할로 갈라 부르면 통과한다 — 이게 처방이다", () => {
  const fixed = [
    "The dog from next door ran out.",
    "The dog next door kept staring at the plate.\n{주인공} held the plate tight and stood next to %HELPER%.\n“Good dog.”",
  ];
  assert.deepEqual(findCollisions([{ key: "family-s2B", pages: fixed, helpers: ["the puppy", "Grandma"] }]), []);
});

test("토큰이 있는 줄은 충돌이 아니다 — 거기가 조력자의 자리다", () => {
  assert.deepEqual(
    findCollisions([{ key: "x", pages: ["{주인공} stood next to %HELPER%, and the puppy barked."], helpers: ["the puppy"] }]),
    [], "%HELPER% 줄은 건너뛴다",
  );
});

/**
 * 🔴 오탐 금지 — family s0의 조력자는 엄마·아빠다. 그 권의 「생일 맞은 강아지」는 충돌이 아니다.
 * 테마 전체 라벨(강아지 포함)로 재면 이 권이 통째로 빨간불이 되고, 그러면 게이트를 끄게 된다.
 */
test("그 권의 조력자 쌍으로만 잰다 — 다른 시드의 조력자는 대상이 아니다", () => {
  assert.deepEqual(
    findCollisions([{ key: "family-s0A", pages: ["The puppy was napping.\n{주인공} and %HELPER% tiptoed."], helpers: ["Mom", "Dad"] }]),
    [],
  );
});

test("조력자 토큰이 아예 없는 권은 대상이 아니다 — 그 이름이 꽂힐 자리가 없다", () => {
  assert.deepEqual(findCollisions([{ key: "x", pages: ["The puppy barked."], helpers: ["the puppy"] }]), []);
});

test("coreOf는 관사를 뗀다 — 「the puppy」와 「puppy」는 같은 이름이다", () => {
  assert.equal(coreOf("the puppy"), "puppy");
  assert.equal(coreOf("their explorer friend"), "explorer friend");
  assert.equal(coreOf("Grandma"), "Grandma");
});

/**
 * 🔴 **배선 테스트** — 이 게이트는 하루에 «빈 0»을 두 번 냈다. 둘 다 순수함수는 멀쩡했고
 * 배선이 아무것도 안 보고 있었다. 그래서 순수함수가 아니라 **조회와 매칭 자체**를 잰다.
 *
 *   ① 영어 패스가 조력자 이름을 `bookFrag`로 찾았는데 조력자는 `label`에 산다 → 늘 undefined →
 *      한국어 라벨로 폴백 → 영어 산문에서 「강아지」를 찾음 → 매치 0 (검수가 증명: 올바른 조회 8건 vs 0건)
 *   ② 한국어 패스가 `\b강아지\b`로 찾았는데 `\b`는 `\w=[A-Za-z0-9_]` 기준이라 **한글 양옆엔 경계가 없다**
 *      → 한국어 전권이 통째로 매치 0
 *
 * 교훈: 0을 보고하는 게이트는 «잡을 게 없어서»인지 «안 보고 있어서»인지 **반드시 갈라야 한다.**
 */
import { readFileSync } from "node:fs";
import { resolveHelpersFor } from "./check_helper_collision.ts";

/**
 * 🔴 이 테스트는 **스크립트가 실제로 부르는 함수**를 부른다. 처음엔 같은 조회식을 여기 베껴 썼는데,
 * 그러면 진짜 줄을 `bookFrag`로 되돌려도 10개가 전부 초록이었다(검수 재현). 베껴 쓴 테스트는
 * 「데이터 모양이 맞나」만 재고 「그 줄이 그렇게 읽나」는 안 잰다.
 */
test("🔴 영어 패스가 조력자 이름을 **영어로** 집는다 — 한국어로 폴백하면 아무것도 못 찾는다", () => {
  const i18n = JSON.parse(readFileSync("docs/content/palette-i18n/en.json", "utf8")) as Record<string, { label?: string }>;
  assert.deepEqual(resolveHelpersFor("family", 2, i18n), ["the puppy", "Grandma"],
    "조력자는 en.json의 label에 있다 — bookFrag를 읽으면 한국어로 떨어진다");
  // 전 테마·전 시드에서 한글이 한 글자도 새면 안 된다. 한 조합만 재면 다른 조합의 폴백을 놓친다.
  for (const theme of ["family", "adventure", "friendship", "growth", "magic", "nature"]) {
    for (let seed = 0; seed < 4; seed++) {
      for (const h of resolveHelpersFor(theme, seed, i18n)) {
        assert.ok(!/[가-힣]/.test(h), `${theme} s${seed}: 영어 패스에 한국어가 섞였다 — 「${h}」`);
      }
    }
  }
});

test("한국어 패스(i18n 없음)는 한국어 라벨을 그대로 쓴다", () => {
  assert.deepEqual(resolveHelpersFor("family", 2, null), ["강아지", "할머니"]);
});

test("🔴 한국어 이름이 실제로 매치된다 — `\\b`는 한글에 안 걸린다", () => {
  const bad = findCollisions([{
    key: "family-s2B",
    pages: ["컹컹! 옆집 강아지 바둑이가 달려 나왔어요.\n{주인공:이는} %HELPER_와% 나란히 섰지요."],
    helpers: ["강아지", "할머니"],
  }]);
  assert.equal(bad.length, 1, "한국어 조력자 이름을 못 찾으면 한국어 전권이 통째로 «빈 0»이 된다");
});

test("영어는 부분어를 안 잡는다 — doghouse는 dog가 아니다", () => {
  assert.deepEqual(
    findCollisions([{ key: "x", pages: ["The doghouse was empty.\n{주인공} and %HELPER% looked."], helpers: ["the dog"] }]),
    [], "경계를 안 지키면 멀쩡한 낱말이 벌점을 받는다",
  );
});

test("🔴 회귀 픽스처 — 고치기 전 family-s2B 영어를 넣으면 반드시 잡힌다", () => {
  const OLD = [
    "Woof! Woof! The puppy from next door ran out.\n“How do I calm the puppy down?”",
    "The puppy kept staring at the plate.\n{주인공} held the plate tight and stood next to %HELPER%.\n“Good puppy.”",
  ];
  const bad = findCollisions([{ key: "family-s2B", pages: OLD, helpers: ["the puppy", "Grandma"] }]);
  assert.ok(bad.length >= 4, `실제로 새 나갔던 텍스트가 안 잡힌다 — 게이트가 아무것도 안 보고 있다 (잡은 것 ${bad.length})`);
});
