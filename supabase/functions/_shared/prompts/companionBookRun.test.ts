/**
 * companionBookRun.test.ts — [북 연동 spec 2026-07-08 검증게이트 2] 전수 스냅샷.
 * 6테마 × 시드 0-3 × A/B 완주 → 북 산출물: 금지어·대시·토큰 잔존 0, 제목 계약, outline 무결.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
const BANNED = ["선택", "골라", "무서", "안도감", "{이름}", "{주인공}", "undefined", "null"];

function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

test("전수: 48경로 북 산출물 — 조립 무결", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const allAnswers = playAnswers(theme, seed, pick);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
    const tag = `${theme}/s${seed}/${pick}`;

    // 아이 노출 문장 (summary·titles): 금지어 + K1 대시
    for (const s of [book.summary_ko, ...book.titleSuggestions]) {
      assert.ok(s.trim().length > 0, `${tag} 빈 문장`);
      for (const b of BANNED) assert.ok(!s.includes(b), `${tag} 금지어 "${b}": ${s}`);
      assert.ok(!s.includes("—") && !s.includes("–"), `${tag} 대시 [K1]: ${s}`);
    }
    assert.equal(new Set(book.titleSuggestions.map((t) => t.split(/\s+/)[0])).size, 3, `${tag} 제목 첫어절 중복`);

    // outline: 20행·빈 비트 0·토큰 잔존 0·커버리지 1.0
    assert.equal(book.outline20.length, 20, tag);
    // freeze 불변식: 20페이지 전부 storyText 존재 → 프론트 authoredPagesInRange가 항상 단락(GPT-4o 0콜).
    // 하나라도 미저작이면 authoredPagesInRange가 null 반환 → generate-story-pages(GPT-4o ~260s) 폴백 → 2장 freeze 재발.
    const rows = book.outline20 as Array<{ page: number; storyText?: string }>;
    for (let p = 1; p <= 20; p++) {
      const st = (rows.find((r) => r.page === p)?.storyText ?? "").trim();
      assert.ok(st.length > 0, `${tag} p${p} storyText 누락 → GPT-4o 폴백=freeze`);
    }
    const beats = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat);
    for (const b of beats) {
      assert.ok(b.trim().length > 0, `${tag} 빈 beat`);
      assert.ok(!b.includes("{이름}") && !b.includes("undefined"), `${tag} beat 토큰/오염: ${b}`);
    }
    const joined = beats.join(" ");
    for (const m of deriveInjectedMustIncludeV2(allAnswers, theme, seed)) {
      assert.ok(joined.includes(m), `${tag} mustInclude 미커버: ${m}`);
    }
  }
});

test("결정론: 같은 (테마,시드,경로) 두 번 = 동일 북 산출물", () => {
  const a = playAnswers("magic", 2, 1);
  assert.deepEqual(
    buildAuthoredBookOutputs({ theme: "magic", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
    buildAuthoredBookOutputs({ theme: "magic", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
  );
});

test("변주: 다른 시드·다른 branch = 다른 요약", () => {
  const s0 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 0, allAnswers: playAnswers("magic", 0, 0), childName: "민준", heroName: "별이" });
  const s1 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 1, allAnswers: playAnswers("magic", 1, 0), childName: "민준", heroName: "별이" });
  const b1 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 0, allAnswers: playAnswers("magic", 0, 1), childName: "민준", heroName: "별이" });
  assert.notEqual(s0.summary_ko, s1.summary_ko);
  assert.notEqual(s0.summary_ko, b1.summary_ko);
});
