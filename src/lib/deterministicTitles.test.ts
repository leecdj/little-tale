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

test("deterministicTitleSuggestions: 이름은 셋 중 하나에만 — 아이 캐릭터는 살되 문법 3종으로 굳지 않는다 (K2)", () => {
  // [2026-08-05] 옛 규칙은 "셋 전부 이름 포함"이었다. 저작 팔레트와 잣대를 맞춘다 —
  // 이름이 모든 후보 앞에 붙으면 세 후보가 "이름형 하나를 세 번" 고르는 꼴이 된다.
  const out = deterministicTitleSuggestions({ characterName: "루비", theme: "adventure" });
  assert.equal(out.filter((t) => t.includes("루비")).length, 1);
  assert.ok(out.some((t) => t.includes("모험")));
});

test("deterministicTitleSuggestions: 폴백도 제목 기준을 지킨다 — 질문형 1개·6~16음절·첫 어절 비중복", () => {
  for (const theme of [...THEMES, "unknown-theme"]) {
    for (const characterName of ["루비", undefined]) {
      const out = deterministicTitleSuggestions({ characterName, theme });
      const tag = `${theme}/${characterName ?? "무명"}`;
      assert.equal(new Set(out.map((t) => t.split(/\s+/)[0])).size, 3, `${tag} 첫 어절 중복: ${out.join(" | ")}`);
      assert.ok(out.some((x) => x.trim().endsWith("?")), `${tag} 질문형 없음: ${out.join(" | ")}`);
      for (const t of out) {
        const last = t.replace(/[!?~,.]/g, "").trim().split(/\s+/).pop() ?? "";
        assert.ok(!/(까지|에서|으며|면서|고서)$/.test(last), `${tag} 조각 종결: "${t}"`);
        const n = t.replace(/[^가-힣]/g, "").length;
        // 상한은 titleRules.ts와 같은 16음절 — 질문형이 길다
        assert.ok(n >= 6 && n <= 16, `${tag} ${n}음절: "${t}"`);
      }
    }
  }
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
