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
