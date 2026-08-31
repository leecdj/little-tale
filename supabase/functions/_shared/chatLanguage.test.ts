import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveChatLanguage } from "./chatLanguage.ts";
import { renderAuthoredTurn } from "./prompts/companionTemplates.ts";

const envOn = { get: (k: string) => (k === "EN_CHAT" ? "on" : undefined) };
const envOff = { get: () => undefined };

test("flag OFF — 무엇을 보내든 ko로 떨어진다", () => {
  for (const raw of ["en", "EN", " en ", "ko", undefined, "ja"]) {
    assert.equal(resolveChatLanguage(raw, envOff), "ko");
  }
});

test("flag ON — 저작이 열린 언어만 통과, 나머지는 ko", () => {
  assert.equal(resolveChatLanguage("en", envOn), "en");
  assert.equal(resolveChatLanguage("EN", envOn), "en");
  assert.equal(resolveChatLanguage(" en ", envOn), "en");
  assert.equal(resolveChatLanguage("ko", envOn), "ko");
  // 저작이 없는 언어를 화면이 약속하지 못하게 한다
  assert.equal(resolveChatLanguage("ja", envOn), "ko");
  assert.equal(resolveChatLanguage("", envOn), "ko");
  assert.equal(resolveChatLanguage(undefined, envOn), "ko");
});

/**
 * P0의 계약: **배선만 하고 문구는 안 바꾼다.**
 * 이 테스트가 깨지는 순간 = 영어 저작이 실제로 붙는 순간(P2 이후)이고,
 * 그때는 이 테스트를 «달라져야 한다»로 뒤집어야 한다 — 조용히 지우지 말 것.
 */
test("P0 — language를 실어도 렌더 결과가 한 글자도 안 바뀐다", () => {
  for (const theme of ["family", "adventure", "friendship", "growth", "magic", "nature"]) {
    for (let seed = 0; seed < 4; seed++) {
      for (let q = 1; q <= 10; q++) {
        const base = { theme, seed, q, childName: "별이", heroName: "루비", state: {} };
        const ko = renderAuthoredTurn(base);
        const en = renderAuthoredTurn({ ...base, language: "en" });
        assert.deepEqual(en.say, ko.say, `${theme}.${seed} q${q} say`);
        assert.equal(en.questionBubble, ko.questionBubble, `${theme}.${seed} q${q} question`);
        assert.deepEqual(en.choices, ko.choices, `${theme}.${seed} q${q} choices`);
      }
    }
  }
});
