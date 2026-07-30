import test from "node:test";
import assert from "node:assert/strict";
import { deterministicTitleSuggestions } from "./deterministicTitles.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];

test("deterministicTitleSuggestions: 항상 3개 · 빈 문자열 없음 (전 테마)", () => {
  for (const theme of THEMES) {
    const out = deterministicTitleSuggestions({ characterName: "루비", theme });
    assert.equal(out.length, 3, theme);
    assert.ok(out.every((t) => t.trim().length > 0), theme);
  }
});

test("deterministicTitleSuggestions: 결정론 — 같은 입력이면 같은 결과 (제목은 표지·공유에 남는 자산)", () => {
  const a = deterministicTitleSuggestions({ characterName: "몽이", theme: "magic" });
  const b = deterministicTitleSuggestions({ characterName: "몽이", theme: "magic" });
  assert.deepEqual(a, b);
});

test("deterministicTitleSuggestions: 이름 포함 — 아이가 만든 캐릭터가 제목에 산다", () => {
  const out = deterministicTitleSuggestions({ characterName: "루비", theme: "adventure" });
  assert.ok(out.every((t) => t.includes("루비")));
  assert.ok(out.some((t) => t.includes("모험")));
});

test("deterministicTitleSuggestions: 이름 없으면 이름 없는 형태로 폴백 (어색한 '의' 없음)", () => {
  const out = deterministicTitleSuggestions({ theme: "family" });
  assert.equal(out.length, 3);
  assert.ok(out.every((t) => !t.includes("의 ") || !t.startsWith("의")));
  assert.ok(out.some((t) => t.includes("하루")));
});

test("deterministicTitleSuggestions: 공백 이름·미지 테마도 안전 폴백", () => {
  const out = deterministicTitleSuggestions({ characterName: "   ", theme: "unknown-theme" });
  assert.equal(out.length, 3);
  assert.ok(out.some((t) => t.includes("이야기")));
});

test("deterministicTitleSuggestions: 테마별로 서로 다른 후보 (전부 같은 문구가 아님)", () => {
  const firsts = THEMES.map((theme) => deterministicTitleSuggestions({ characterName: "루비", theme })[0]);
  assert.equal(new Set(firsts).size, THEMES.length);
});
