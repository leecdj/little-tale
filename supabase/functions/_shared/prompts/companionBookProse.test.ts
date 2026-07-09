import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"];
const lastSentence = (s: string) => s.trim().split(/(?<=[.!?])\s+/).pop() ?? "";

for (const theme of THEMES) {
  for (const seed of [0, 1, 2, 3]) {
    const out = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: [], heroName: "별이" });
    for (const row of out.outline20 as Array<{ page: number; storyText?: string }>) {
      if (!row.storyText) continue; // 미저작은 스킵(폴백 대상)
      const t = row.storyText;
      test(`[${theme} s${seed} p${row.page}] 누수 0`, () => {
        assert.ok(!t.includes("{"), "미치환 토큰");
        assert.ok(!/\(/.test(t), "괄호 연출지시 유출");
        assert.ok(!/위기:/.test(t), "메타라벨 유출");
      });
      test(`[${theme} s${seed} p${row.page}] 존댓말 종결`, () => {
        // 존댓말 종결 = 해요체(요/죠) 또는 하십시오체(니다: 답니다·습니다·입니다). 그림책 낭독체 "~답니다" 허용.
        assert.ok(/(요|죠|니다)[.!?"']*\s*$/.test(lastSentence(t)), `반말 종결: ${lastSentence(t)}`);
      });
    }
  }
}

// 크램핑 게이트 — p1/p2에 후속 소재(위기 item 명사) 유출 0
test("p1·p2 크램핑 없음(위기 아이템 명사 미유출)", () => {
  for (const theme of THEMES) {
    const out = buildAuthoredBookOutputs({ theme, variationSeed: 0, allAnswers: [], heroName: "별이" });
    const p1 = (out.outline20 as any[]).find((o) => o.page === 1)?.storyText ?? "";
    const p2 = (out.outline20 as any[]).find((o) => o.page === 2)?.storyText ?? "";
    const later = (out.factPack as any).mustInclude.slice(2); // goal/helper/item 계열
    for (const token of later) {
      assert.ok(!p1.includes(token) && !p2.includes(token), `${theme} p1/p2에 후속 소재 "${token}" 유출`);
    }
  }
});
