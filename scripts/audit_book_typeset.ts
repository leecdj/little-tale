/**
 * audit_book_typeset.ts — **48권 전수, 어느 줄이 어디서 접히는가.**
 *
 * 편집장 요청(2026-09-21): 「문장이 길면 «,» 기준으로, 없으면 가독성 좋은 기준으로 두 줄로 —
 * 규칙을 심고, 완료된 것도 전수조사하고, 앞으로 수정할 것도 그 상태로 달라.」
 * 규칙은 `src/lib/bookTypeset.ts`가 쥐고 화면이 그대로 쓴다. 이 스크립트는 **그 규칙이 48권에
 * 실제로 무엇을 하는지** 눈으로 보여 준다 — 저작본을 고치지 않으므로 «적용»이 아니라 «조회»다.
 *
 * 사용:
 *   npx tsx scripts/audit_book_typeset.ts            # 요약 + 접히는 줄 전부(한국어)
 *   npx tsx scripts/audit_book_typeset.ts --lang en  # 영어
 *   npx tsx scripts/audit_book_typeset.ts --json     # 기계용(판 빌더가 먹는다)
 *   npx tsx scripts/audit_book_typeset.ts --risky    # 접을 자리가 시원찮은 줄만(사람이 볼 것)
 *
 * ⚠️ 이름 길이가 폭을 바꾼다 — 기본 주인공 이름은 「루미」(2자)다. 긴 이름(「서아린」)이면
 *    접히는 줄이 늘어난다. 화면은 조판 시점에 실제 이름으로 재므로 정확하고, 이 감사는 기준선이다.
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import { typesetLine, bestBreak, lineWidth, overrideFor, BOOK_COLUMN_CHARS } from "../src/lib/bookTypeset.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
const argv = process.argv.slice(2);
const lang = (argv.find((a) => a.startsWith("--lang="))?.split("=")[1] ?? "ko") as "ko" | "en";
const asJson = argv.includes("--json");
const riskyOnly = argv.includes("--risky");

/** 접은 자리 이름 — 등급은 bookTypeset의 BREAK_RANK와 같은 순서다. */
const RANK_LABEL = ["문장끝", "쉼표", "절 경계", "어구 경계", "그냥 띄어쓰기", "관형어 뒤"];

function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "서아", heroName: "루미", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

type Row = { book: string; page: number; line: string; parts: string[]; rank: number; width: number; chosen: boolean };
const rows: Row[] = [];

for (const theme of THEMES) {
  for (let seed = 0; seed < 4; seed++) {
    for (const pick of [0, 1] as const) {
      const book = `${theme}-s${seed}${pick ? "B" : "A"}`;
      const out = buildAuthoredBookOutputs({
        theme, variationSeed: seed, allAnswers: playAnswers(theme, seed, pick),
        childName: "서아", heroName: "루미", language: lang,
      });
      for (const r of out.outline20 as Array<{ page: number; storyText?: string }>) {
        for (const line of String(r.storyText ?? "").split("\n").map((s) => s.trim()).filter(Boolean)) {
          const parts = typesetLine(line);
          if (parts.length === 1) continue;
          rows.push({ book, page: r.page, line, parts, rank: bestBreak(line)?.rank ?? -1, width: lineWidth(line),
            chosen: overrideFor(line.trimEnd()) !== undefined });
        }
      }
    }
  }
}

if (asJson) { console.log(JSON.stringify({ lang, cap: BOOK_COLUMN_CHARS, rows }, null, 2)); process.exit(0); }

// 🔴 조각의 꼬리 공백은 폭에서 빼고 잰다 — 접는 공백을 앞 조각이 데려가므로(원문 복원 계약)
// 그대로 재면 경계선 줄이 0.245자만큼 부풀어 오탐한다(독립 검수 적발: en 1건).
// 화면·게이트가 쓰는 기준(typesetLine의 `lineWidth(line.trimEnd())`)과 같은 자로 맞춘다.
// 편집장이 직접 고른 줄은 «시원찮음»에서 뺀다 — 사람이 이미 본 자리다.
const risky = rows.filter((r) => !r.chosen
  && (r.rank >= 4 || r.parts.some((p) => lineWidth(p.trimEnd()) > BOOK_COLUMN_CHARS)));
const byRank = new Map<number, number>();
for (const r of rows) byRank.set(r.rank, (byRank.get(r.rank) ?? 0) + 1);

console.log(`\n📏 단 폭 ${BOOK_COLUMN_CHARS}자 (브라우저 실측) · ${lang} · 48권`);
console.log(`   접히는 줄 ${rows.length}개 · 그중 3줄 이상 ${rows.filter((r) => r.parts.length > 2).length}개`);
console.log(`   접은 자리: ${[...byRank].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${RANK_LABEL[k] ?? "?"} ${v}`).join(" · ")}`);
console.log(`   편집장이 고른 줄 ${rows.filter((r) => r.chosen).length}개 (규칙이 아니라 사람이 정한 자리)`);
console.log(`   ⚠️ 시원찮은 자리 ${risky.length}개 — 여기만 사람이 문장을 다시 보면 된다\n`);

for (const r of (riskyOnly ? risky : rows)) {
  console.log(`${r.book} p${r.page} (${r.width.toFixed(1)}자 · ${RANK_LABEL[r.rank] ?? "?"})`);
  for (const p of r.parts) console.log(`   ${p}`);
}
