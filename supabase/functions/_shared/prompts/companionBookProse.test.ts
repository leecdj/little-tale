import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"];
// 존댓말 판정 대상 = 페이지의 마지막 "서술문". 두 경우엔 그 앞 서술문으로 판정한다:
//  (1) 아이 대사(따옴표 반말, 예: "…찾자!")로 끝날 때 — 대사는 반말이 정상.
//  (2) 짧은 체언 감탄(예: "이제 정말 준비 끝!")으로 끝날 때 — 시중 그림책 리듬 장치, 존댓말 서술은 그 앞에 있다.
const JOND_END = /(요|죠|답니다|습니다|입니다|랍니다)[.!?"']*$/;
const narrationEnd = (s: string): string => {
  const noQuote = s.trim().replace(/\s*["'“”「『][^"'“”」』]*["'”」』][.!?]*\s*$/, "").trim();
  const parts = (noQuote || s.trim()).split(/(?<=[.!?])\s+/);
  let i = parts.length - 1;
  if (i > 0 && !JOND_END.test(parts[i].trim()) && /!$/.test(parts[i].trim())) i -= 1;
  return parts[i] ?? "";
};

for (const theme of THEMES) {
  for (const seed of [0, 1, 2, 3]) {
    const out = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: [], heroName: "별이" });
    for (const row of out.outline20 as Array<{ page: number; storyText?: string }>) {
      if (!row.storyText) continue; // 미저작은 스킵(폴백 대상)
      const t = row.storyText;
      test(`[${theme} s${seed} p${row.page}] 누수 0`, () => {
        assert.ok(!t.includes("{"), "미치환 토큰");
        assert.ok(!t.includes("%"), "미치환 슬롯 플레이스홀더(%HELPER%·%ITEM%)");
        assert.ok(!/\(/.test(t), "괄호 연출지시 유출");
        assert.ok(!/위기:/.test(t), "메타라벨 유출");
      });
      test(`[${theme} s${seed} p${row.page}] 존댓말 종결`, () => {
        // 존댓말 종결 = 해요체(요/죠, 어요·지요·예요 포함) 또는 하십시오체 낭독형(답니다·습니다·입니다·랍니다).
        // bare "니다"는 반말 "아니다"를 오통과시키므로 실제 종결형만 열거.
        assert.ok(/(요|죠|답니다|습니다|입니다|랍니다)[.!?"']*\s*$/.test(narrationEnd(t)), `반말 종결: ${narrationEnd(t)}`);
      });
    }
  }
}

// 크램핑 게이트 — p1/p2에 후속 소재(목표·조력자·위기 item 명사) 유출 0. 전 시드 검사.
test("p1·p2 크램핑 없음(후속 소재 명사 미유출)", () => {
  for (const theme of THEMES) {
    for (const seed of [0, 1, 2, 3]) {
      const out = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: [], heroName: "별이" });
      const p1 = (out.outline20 as any[]).find((o) => o.page === 1)?.storyText ?? "";
      const p2 = (out.outline20 as any[]).find((o) => o.page === 2)?.storyText ?? "";
      // mustInclude[0]=background(p1 도입에 정당하게 등장) → slice(1)로 제외. 나머지(goal/helper/item)는 유출 금지.
      const later = (out.factPack as any).mustInclude.slice(1);
      for (const token of later) {
        assert.ok(!p1.includes(token) && !p2.includes(token), `${theme} s${seed} p1/p2에 후속 소재 "${token}" 유출`);
      }
    }
  }
});
