/**
 * eval_golden.ts — 저작 경로 golden set 러너 (AIQ-P0-001)
 *
 * 사용: node scripts/eval_golden.ts            # 기록 모드 — 항상 exit 0
 *       node scripts/eval_golden.ts --strict   # 위반 시 exit 1 (CI 게이트로 승격할 때)
 *       node scripts/eval_golden.ts --case G03 # 한 케이스만
 *
 * ## 왜 이게 필요한가
 * 이 제품의 라이브 책 경로는 **텍스트 LLM 0콜**(ADR-0023)이고, 20페이지는 사람이 저작한
 * 프로즈를 런타임에 **조립**해 만든다. 조립에는 `%MID_ACT%` 같은 슬롯 치환과 `{주인공:이가}`
 * 조사 치환이 들어간다. 즉 **품질이 무너지는 지점은 생성이 아니라 조립**이고, 조립은
 * 아이의 선택 조합마다 다른 경로를 탄다.
 *
 * 기존 `companionBookProse.test.ts`가 48조합(theme×seed×goalPick)을 이미 돈다. 그러나
 * `companionBookSheet.ts:18`의 `playAnswers`는 **Q3(goal)만 두 갈래를 돌고 나머지 9턴은
 * 전부 첫 선택지**를 고른다. 그래서 아이가 **두 번째 동료**나 **두 번째 해결책**을 고른 책은
 * 지금까지 한 번도 검사된 적이 없다. 이 러너가 더하는 것이 정확히 그 축이다.
 *
 * ## 왜 답변 텍스트를 파일에 안 적나
 * 팔레트가 진실이기 때문이다. seed-cases.json에는 **축 좌표**만 있고, 실제 답변은 여기서
 * `renderAuthoredTurn` + `deriveGameStateV2`로 만든다 — 프로덕션과 같은 함수다.
 * 팔레트를 고치면 이 파일은 그대로 두고 **출력만 바뀐다.** 그게 회귀 감지의 핵심이다.
 *
 * ⚠️ 기록 모드가 기본인 이유: 감사 중에 도입한 게이트가 프로덕션을 막으면 감사가 사고를 낸 것이다.
 *    임계값(특히 A7 어절 수)이 편집장 판정으로 확정된 뒤에 --strict를 CI에 붙인다.
 */
import { readFileSync } from "node:fs";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { BEATS_SPROUT } from "../supabase/functions/_shared/prompts/companionBeats.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";

const HERO = "별이";
const CHILD = "민준";
const EXPECTED_PAGES = 20;

type Case = {
  id: string; theme: string; seed: number;
  goalPick: number; helperPick: number; solutionPick: number;
  rationale: string;
};
type Violation = { caseId: string; assertion: string; page?: number; detail: string };

const spec = JSON.parse(readFileSync(new URL("../evals/golden/seed-cases.json", import.meta.url), "utf8"));
const argv = process.argv.slice(2);
const strict = argv.includes("--strict");
const onlyIdx = argv.indexOf("--case");
const only = onlyIdx >= 0 ? argv[onlyIdx + 1] : null;

/** 프로덕션과 같은 함수로 아이 답변 10턴을 만든다. 픽은 q번호가 아니라 **비트 src**로 고른다(D6). */
function buildAnswers(c: Case): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, c.theme, c.seed);
    const t = renderAuthoredTurn({ q, theme: c.theme, seed: c.seed, childName: CHILD, heroName: HERO, state });
    const src = BEATS_SPROUT.find((b) => b.q === q)?.src;
    const want = src === "goal" ? c.goalPick : src === "helper" ? c.helperPick : src === "challenge" ? c.solutionPick : 0;
    const choices = t.choices ?? [];
    if (choices.length === 0) continue;
    const chosen = choices[Math.min(want, choices.length - 1)];
    answers.push({ question: t.questionBubble, answer: chosen.value, optionId: chosen.id });
  }
  return answers;
}

function runCase(c: Case): { violations: Violation[]; pages: number; helperLabel: string } {
  const v: Violation[] = [];
  const answers = buildAnswers(c);
  const state = deriveGameStateV2(answers, c.theme, c.seed);
  const out = buildAuthoredBookOutputs({
    theme: c.theme, variationSeed: c.seed, allAnswers: answers, heroName: HERO, childName: CHILD,
  });
  const rows = (out.outline20 ?? []) as Array<{ page?: number; storyText?: string }>;
  const body = rows.map((r) => r.storyText ?? "").join("\n");

  // A4 — 페이지 수
  if (rows.length !== EXPECTED_PAGES) {
    v.push({ caseId: c.id, assertion: "A4_page_count", detail: `${rows.length}장 (기대 ${EXPECTED_PAGES})` });
  }

  for (const r of rows) {
    const t = r.storyText ?? "";
    if (!t.trim()) continue;
    // A1 — 미치환 슬롯
    if (t.includes("%")) {
      v.push({ caseId: c.id, assertion: "A1_no_unreplaced_token", page: r.page, detail: t.slice(0, 90) });
    }
    // A2 — 미치환 조사 토큰
    if (t.includes("{주인공") || t.includes("{이름")) {
      v.push({ caseId: c.id, assertion: "A2_no_unreplaced_josa", page: r.page, detail: t.slice(0, 90) });
    }
    // A3 — 아이 유입 (ADR-0027)
    if (/(^|[^가-힣])네가\s/.test(t) || t.includes("네 덕분") || t.includes(CHILD)) {
      v.push({ caseId: c.id, assertion: "A3_no_child_reference", page: r.page, detail: t.slice(0, 90) });
    }
  }

  // A5 — 고른 동료가 본문에 있는가 (companionBook.ts:150-151이 고친 사고의 회귀 가드)
  const helperLabel = (state.helper ?? "").trim();
  if (helperLabel && !body.includes(helperLabel)) {
    v.push({ caseId: c.id, assertion: "A5_chosen_helper_present", detail: `고른 동료 "${helperLabel}"가 본문 0회` });
  }

  return { violations: v, pages: rows.length, helperLabel };
}

const cases: Case[] = (spec.cases as Case[]).filter((c) => !only || c.id === only);
const all: Violation[] = [];
const lines: string[] = [];

for (const c of cases) {
  try {
    const { violations, pages, helperLabel } = runCase(c);
    all.push(...violations);
    const mark = violations.length === 0 ? "PASS" : `FAIL(${violations.length})`;
    lines.push(
      `${mark.padEnd(8)} ${c.id}  ${c.theme}.s${c.seed} g${c.goalPick}/h${c.helperPick}/s${c.solutionPick}` +
      `  ${pages}p  동료="${helperLabel || "—"}"`,
    );
  } catch (e) {
    all.push({ caseId: c.id, assertion: "RUNNER_ERROR", detail: String((e as Error)?.message ?? e) });
    lines.push(`ERROR    ${c.id}  ${c.theme}.s${c.seed} — ${String((e as Error)?.message ?? e).slice(0, 80)}`);
  }
}

console.log(`\n=== golden set (저작 경로) — ${cases.length}건 ===\n`);
console.log(lines.join("\n"));

if (all.length > 0) {
  console.log(`\n--- 위반 ${all.length}건 ---`);
  const byAssertion = new Map<string, Violation[]>();
  for (const x of all) byAssertion.set(x.assertion, [...(byAssertion.get(x.assertion) ?? []), x]);
  for (const [a, xs] of byAssertion) {
    console.log(`\n[${a}] ${xs.length}건 — ${spec.assertions?.[a]?.check ?? ""}`);
    for (const x of xs.slice(0, 5)) {
      console.log(`  ${x.caseId}${x.page ? ` p${x.page}` : ""}: ${x.detail}`);
    }
    if (xs.length > 5) console.log(`  … 외 ${xs.length - 5}건`);
  }
} else {
  console.log("\n위반 0건.");
}

console.log(
  `\n요약: ${cases.length - new Set(all.map((x) => x.caseId)).size}/${cases.length} 케이스 통과, 위반 ${all.length}건` +
  `${strict ? "" : "  (기록 모드 — 차단하지 않음. CI 게이트로 쓰려면 --strict)"}\n`,
);

if (strict && all.length > 0) process.exit(1);
