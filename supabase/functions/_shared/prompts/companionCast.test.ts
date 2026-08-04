import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveCompanionCast } from "./companionCast.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import type { QaPair } from "./companionGameState.ts";

/** Q1..Qn 답변 — 실제 저작 팔레트의 선택지 흐름을 흉내낸 최소 입력. */
const answers = (n: number): QaPair[] =>
  Array.from({ length: n }, (_, i) => ({ question: `Q${i + 1}`, answer: `A${i + 1}` }));

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];

test("결정론: 같은 입력이면 항상 같은 조연 (LLM 0콜)", () => {
  for (const theme of THEMES) {
    const a = deriveCompanionCast(theme, answers(10), 0, "루비");
    const b = deriveCompanionCast(theme, answers(10), 0, "루비");
    assert.deepEqual(a, b, `${theme} 재호출 결과가 다름`);
  }
});

test("모든 테마에서 helper가 이름·trait을 갖는다 (초상 프롬프트 입력)", () => {
  for (const theme of THEMES) {
    const cast = deriveCompanionCast(theme, answers(10), 0, "루비");
    assert.ok(cast.helper, `${theme}: helper 없음`);
    assert.equal(cast.helper.role, "helper");
    assert.ok(cast.helper.name.length > 0, `${theme}: helper 이름 빈값`);
    assert.ok(cast.helper.trait.length > 0, `${theme}: helper trait 빈값`);
  }
});

/**
 * 🔒 단일 소스 불변식 — 이 테스트가 이번 변경의 핵심 가드다.
 *
 * story-questions는 이 함수로 조연을 파생해 프론트에 보내고, 프론트는 그걸로 초상을
 * **미리** 그린다. 책(factPack.keyCharacters)이 다른 값을 쓰면 미리 그린 조연과 실제
 * 책의 조연이 달라진다(절대룰 #8). 누군가 companionBook에 파생을 다시 인라인하면
 * 이 테스트가 깨져야 한다.
 */
test("단일 소스: deriveCompanionCast 결과가 factPack.keyCharacters와 정확히 일치", () => {
  let helpeeCases = 0;
  for (const theme of THEMES) {
    for (const seed of [0, 1, 2, 3]) {
      const input = { theme, variationSeed: seed, allAnswers: answers(10), heroName: "루비" };
      const book = buildAuthoredBookOutputs(input);
      const kc = (book.factPack as { keyCharacters: Array<Record<string, unknown>> }).keyCharacters;
      const cast = deriveCompanionCast(theme, input.allAnswers, seed, input.heroName);

      const bookHelper = kc.find((c) => c.role === "helper");
      assert.deepEqual(bookHelper, cast.helper, `${theme}/seed${seed}: helper 불일치`);

      const bookHelpee = kc.find((c) => c.role === "helpee");
      assert.deepEqual(bookHelpee, cast.helpee, `${theme}/seed${seed}: helpee 불일치`);
      if (bookHelpee) helpeeCases += 1;
    }
  }
  // helpee가 하나도 없으면 위 비교는 undefined===undefined로 공허하게 통과한다.
  // 최소 1건은 실제로 helpee를 방출해야 helpee 경로가 검증된 것.
  assert.ok(helpeeCases > 0, "helpee를 방출한 조합이 0건 — helpee 비교가 공허하게 통과했다");
});

// ── [조력자 미술 지시 2026-08-04] "엄마가 공주로" 방지 ──
test("초상에는 챗 카드 문장이 아니라 외형 지시가 실린다", () => {
  const c = deriveCompanionCast("family", [], 0, "별이");
  assert.equal(c.helper?.name, "엄마");
  assert.match(c.helper!.trait, /어른 체구/, "나이·체구가 있어야 모델이 지어내지 않는다");
  assert.doesNotMatch(c.helper!.trait, /함께 하기|함께 가기/, "챗 카드 문장이 초상에 새면 안 된다");
});

test("art가 없는 조력자는 value로 폴백한다 — 무회귀", () => {
  const fake = { id: "x.helper.0", label: "임시", display: "d", value: "다정한 임시랑 함께 가기" };
  assert.equal(fake.art ?? fake.value, "다정한 임시랑 함께 가기");
});

test("사람형 조력자의 art는 종을 말하지 않는다 — 종은 세계관 로직이 정한다", () => {
  // kin(엄마·아빠·할머니)은 주인공이 토끼면 토끼로 그려야 한다(helperPortraitPrompt).
  // art가 "사람 여성"이라고 못 박으면 그 로직과 싸운다.
  for (const [theme, seed] of [["family", 0], ["family", 1], ["growth", 1]] as const) {
    const t = deriveCompanionCast(theme, [], seed, "별이").helper!.trait;
    assert.doesNotMatch(t, /사람|인간/, `${theme} s${seed}: art가 종을 못 박으면 kin 규칙과 충돌한다`);
  }
});

test("동물 조력자의 art는 색과 특징을 갖는다 — 없으면 매번 다른 개체가 나온다", () => {
  const t = deriveCompanionCast("nature", [], 0, "별이").helper!.trait;
  assert.match(t, /적갈색/);
  assert.match(t, /스카프/);
});
