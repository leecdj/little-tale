# Pillar ②-repair Quality Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the prose quality gate from "measure-and-ship-anyway" into "measure AND fix": after the 20 pages are generated and validated, collect the failing pages (+ register/copy-paste deviations), rewrite ONLY those pages in one targeted LLM call, and replace a page only if its score actually improved (never ship worse).

**Architecture:** `validatePages()` already scores every page and lists its issues, but `generate-story-pages` only logs the report. This plan adds a `pageRepair.ts` module whose pure helpers (select failing pages, build repair instructions, score-guarded merge) are unit-tested with `node --test`, plus two pure detectors (`registerChecker`, `copyPasteChecker`) that feed extra pages into the repair batch. The single extra LLM call and re-validation are wired in the edge handler. Peer-reviewed basis: targeted/selective refinement captures most of the gain at ~1.3–1.6× cost; a single revision step suffices.

**Tech Stack:** Supabase Edge Functions (Deno); OpenAI gpt-4o (`api.openai.com/v1/chat/completions`); `node:test` for pure-logic tests.

**Spec:** `docs/superpowers/specs/2026-06-08-three-pillar-enforcement-design.md` — Pillar ② items **C2.3 (batch repair), C2.4 (register checker), C2.5 (copy-paste checker), C2.6 (keep post-processors as detectors)**. (C2.0 outline reconciliation + C2.2 few-shot fix → `pillar2-prompt` plan; C2.1 Pass-1 enrichment → `pillar2-deep` plan.)

**Branch:** `feat/pillar2-repair-gate` (create from `main` AFTER Pillar ③-core is merged).

**Key existing types (do not redefine — import from `pageWriter.ts`):**
```ts
interface PageValidation { pageNumber: number; storyText: string; qualityScore: number; issues: string[]; /* + detail fields */ }
interface PagesValidationReport { totalPages: number; passedPages: number; averageScore: number; pages: PageValidation[]; globalIssues: string[]; }
function validatePages(pages: Array<{pageNumber:number; storyText:string}>, level: WriterLevel, ctx?): PagesValidationReport
```
Pass threshold is **60** (`qualityScore >= 60`).

---

## File Structure

| File | Create/Modify | Responsibility |
|---|---|---|
| `supabase/functions/_shared/pipeline/postProcessors/registerChecker.ts` | Create (pure) | detect dominant 존댓말/반말 register; flag deviating pages |
| `.../registerChecker.test.ts` | Create | `node:test` |
| `supabase/functions/_shared/pipeline/postProcessors/copyPasteChecker.ts` | Create (pure) | flag pages that verbatim-copy a child answer |
| `.../copyPasteChecker.test.ts` | Create | `node:test` |
| `supabase/functions/_shared/pipeline/pageRepair.ts` | Create (pure helpers) | selectFailingPages, buildRepairInstructions, mergeByScore |
| `.../pageRepair.test.ts` | Create | `node:test` |
| `supabase/functions/generate-story-pages/index.ts` | Modify | orchestrate: build batch → one LLM repair call → re-validate → score-guarded merge |

---

## Task 1: registerChecker (존댓말/반말 consistency) — pure + tested

A masterwork book keeps one register across all pages. Detect the dominant ending register and flag pages that deviate, so they join the repair batch.

**Files:**
- Create: `supabase/functions/_shared/pipeline/postProcessors/registerChecker.ts`
- Create: `supabase/functions/_shared/pipeline/postProcessors/registerChecker.test.ts`

- [ ] **Step 1: Write the failing test**

Create `registerChecker.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectRegister, findRegisterDeviations } from "./registerChecker.ts";

test("detectRegister classifies 존댓말 endings", () => {
  assert.equal(detectRegister("포포는 빛을 보았어요. 정말 예뻤지요."), "haeyo");
});
test("detectRegister classifies 반말 endings", () => {
  assert.equal(detectRegister("포포는 빛을 보았어. 정말 예뻤지."), "banmal");
});
test("detectRegister returns null when no clear ending", () => {
  assert.equal(detectRegister("반짝반짝 빛."), null);
});

test("findRegisterDeviations flags the minority-register pages", () => {
  const pages = [
    { pageNumber: 1, storyText: "포포는 걸었어요." },
    { pageNumber: 2, storyText: "포포는 웃었어요." },
    { pageNumber: 3, storyText: "포포는 달렸어." }, // 반말 deviation
  ];
  const dev = findRegisterDeviations(pages);
  assert.deepEqual(dev.map((d) => d.pageNumber), [3]);
  assert.equal(dev[0].dominant, "haeyo");
});

test("findRegisterDeviations returns [] when all pages agree", () => {
  const pages = [
    { pageNumber: 1, storyText: "포포는 걸었어요." },
    { pageNumber: 2, storyText: "포포는 웃었어요." },
  ];
  assert.deepEqual(findRegisterDeviations(pages), []);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test supabase/functions/_shared/pipeline/postProcessors/registerChecker.test.ts`
Expected: FAIL — cannot resolve `./registerChecker.ts`.

- [ ] **Step 3: Write the implementation**

Create `registerChecker.ts`:

```ts
/**
 * registerChecker.ts — pure helper (no runtime imports).
 * Korean storybooks should hold ONE register across all pages.
 * "haeyo" = 존댓말 (-어요/-지요/-았어요...), "banmal" = 반말 (-어/-지/-았어...).
 */

export type Register = "haeyo" | "banmal";

const HAEYO = /(?:어요|아요|에요|예요|지요|군요|네요|까요|세요|이에요)[.!?"']?\s*$/;
const BANMAL = /(?:[가-힣]어|[가-힣]아|[가-힣]지|[가-힣]야|[가-힣]대|[가-힣]네)[.!?"']?\s*$/;

function sentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

/** Dominant register of a single page's text, or null if undecidable. */
export function detectRegister(text: string): Register | null {
  let haeyo = 0, banmal = 0;
  for (const s of sentences(text)) {
    if (HAEYO.test(s)) haeyo++;
    else if (BANMAL.test(s)) banmal++;
  }
  if (haeyo === 0 && banmal === 0) return null;
  return haeyo >= banmal ? "haeyo" : "banmal";
}

export interface RegisterDeviation { pageNumber: number; dominant: Register; pageRegister: Register; }

/** Flags pages whose register differs from the book's dominant register. */
export function findRegisterDeviations(
  pages: Array<{ pageNumber: number; storyText: string }>,
): RegisterDeviation[] {
  const perPage = pages.map((p) => ({ pageNumber: p.pageNumber, reg: detectRegister(p.storyText) }));
  let haeyo = 0, banmal = 0;
  for (const p of perPage) { if (p.reg === "haeyo") haeyo++; else if (p.reg === "banmal") banmal++; }
  if (haeyo === 0 || banmal === 0) return []; // unanimous (or undecidable) → nothing to fix
  const dominant: Register = haeyo >= banmal ? "haeyo" : "banmal";
  return perPage
    .filter((p) => p.reg && p.reg !== dominant)
    .map((p) => ({ pageNumber: p.pageNumber, dominant, pageRegister: p.reg as Register }));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test supabase/functions/_shared/pipeline/postProcessors/registerChecker.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/pipeline/postProcessors/registerChecker.ts supabase/functions/_shared/pipeline/postProcessors/registerChecker.test.ts
git commit -m "feat(pillar2): registerChecker — flag 존댓말/반말 deviations (C2.4)"
```

---

## Task 2: copyPasteChecker (verbatim child-answer copy) — pure + tested

"I made a real book" dies if the prose verbatim-copies the child's answer. Flag pages that contain a long verbatim span from any child answer so they join the repair batch.

**Files:**
- Create: `supabase/functions/_shared/pipeline/postProcessors/copyPasteChecker.ts`
- Create: `supabase/functions/_shared/pipeline/postProcessors/copyPasteChecker.test.ts`

- [ ] **Step 1: Write the failing test**

Create `copyPasteChecker.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { findCopyPastePages } from "./copyPasteChecker.ts";

test("flags a page that contains a long verbatim child answer", () => {
  const pages = [{ pageNumber: 5, storyText: "별이는 다리를 건너서 큰 성으로 갔어요." }];
  const answers = ["다리를 건너서 큰 성으로"];
  const flagged = findCopyPastePages(pages, answers, 8);
  assert.deepEqual(flagged.map((f) => f.pageNumber), [5]);
});

test("does not flag when only short fragments overlap", () => {
  const pages = [{ pageNumber: 1, storyText: "별이는 환하게 웃었어요." }];
  const answers = ["웃었어"];
  assert.deepEqual(findCopyPastePages(pages, answers, 8), []);
});

test("ignores empty answers", () => {
  const pages = [{ pageNumber: 1, storyText: "별이는 걸었어요." }];
  assert.deepEqual(findCopyPastePages(pages, ["", "  "], 8), []);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test supabase/functions/_shared/pipeline/postProcessors/copyPasteChecker.test.ts`
Expected: FAIL — cannot resolve `./copyPasteChecker.ts`.

- [ ] **Step 3: Write the implementation**

Create `copyPasteChecker.ts`:

```ts
/**
 * copyPasteChecker.ts — pure helper (no runtime imports).
 * Flags a page when its storyText contains a verbatim run of >= minRunChars
 * Korean characters taken directly from a child's answer. The goal is to catch
 * "answer pasted into the narrative", not natural short-word reuse.
 */

function normalize(s: string): string {
  return s.replace(/[\s.,!?"'’”“]/g, "");
}

/** Longest common verbatim substring length (on normalized text). */
function longestCommonRun(a: string, b: string): number {
  if (!a || !b) return 0;
  const dp = new Array(b.length + 1).fill(0);
  let best = 0;
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : 0;
      if (dp[j] > best) best = dp[j];
      prev = tmp;
    }
  }
  return best;
}

export interface CopyPasteFlag { pageNumber: number; runLength: number; }

export function findCopyPastePages(
  pages: Array<{ pageNumber: number; storyText: string }>,
  childAnswers: string[],
  minRunChars = 10,
): CopyPasteFlag[] {
  const answers = childAnswers.map(normalize).filter((a) => a.length >= minRunChars);
  const flags: CopyPasteFlag[] = [];
  for (const page of pages) {
    const text = normalize(page.storyText);
    let worst = 0;
    for (const ans of answers) {
      const run = longestCommonRun(text, ans);
      if (run > worst) worst = run;
    }
    if (worst >= minRunChars) flags.push({ pageNumber: page.pageNumber, runLength: worst });
  }
  return flags;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test supabase/functions/_shared/pipeline/postProcessors/copyPasteChecker.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/pipeline/postProcessors/copyPasteChecker.ts supabase/functions/_shared/pipeline/postProcessors/copyPasteChecker.test.ts
git commit -m "feat(pillar2): copyPasteChecker — flag verbatim child-answer copies (C2.5)"
```

---

## Task 3: pageRepair pure helpers (select / instructions / score-guarded merge)

The critical invariant — **never replace a page with a lower-scoring rewrite** — lives here and must be unit-tested.

**Files:**
- Create: `supabase/functions/_shared/pipeline/pageRepair.ts`
- Create: `supabase/functions/_shared/pipeline/pageRepair.test.ts`

- [ ] **Step 1: Write the failing test**

Create `pageRepair.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { selectRepairTargets, buildRepairInstructions, mergeByScore } from "./pageRepair.ts";

test("selectRepairTargets unions failing-score pages with extra flagged page numbers", () => {
  const report = {
    pages: [
      { pageNumber: 1, storyText: "a", qualityScore: 90, issues: [] },
      { pageNumber: 2, storyText: "b", qualityScore: 40, issues: ["Quote 없음"] },
      { pageNumber: 3, storyText: "c", qualityScore: 80, issues: [] },
    ],
  };
  const targets = selectRepairTargets(report, 60, [3], ["register: page 3 반말"]);
  assert.deepEqual(targets.map((t) => t.pageNumber).sort(), [2, 3]);
  const p3 = targets.find((t) => t.pageNumber === 3)!;
  assert.ok(p3.issues.some((i) => i.includes("register")));
});

test("selectRepairTargets returns [] when nothing fails or is flagged", () => {
  const report = { pages: [{ pageNumber: 1, storyText: "a", qualityScore: 90, issues: [] }] };
  assert.deepEqual(selectRepairTargets(report, 60, [], []), []);
});

test("buildRepairInstructions lists each page with its issues", () => {
  const text = buildRepairInstructions([
    { pageNumber: 2, storyText: "원본2", issues: ["Quote 없음", "시각 묘사만"] },
  ]);
  assert.ok(text.includes("2"));
  assert.ok(text.includes("Quote 없음"));
  assert.ok(text.includes("원본2"));
});

test("mergeByScore replaces only when the rewrite scores higher", () => {
  const originals = [
    { pageNumber: 2, storyText: "원본2", score: 40 },
    { pageNumber: 3, storyText: "원본3", score: 55 },
  ];
  const repaired = [
    { pageNumber: 2, storyText: "수정2", score: 80 }, // improved → replace
    { pageNumber: 3, storyText: "수정3", score: 50 }, // worse → keep original
  ];
  const { pages, replaced } = mergeByScore(originals, repaired);
  assert.deepEqual(replaced, [2]);
  assert.equal(pages.find((p) => p.pageNumber === 2)!.storyText, "수정2");
  assert.equal(pages.find((p) => p.pageNumber === 3)!.storyText, "원본3");
});

test("mergeByScore keeps original when a repaired page is missing", () => {
  const originals = [{ pageNumber: 2, storyText: "원본2", score: 40 }];
  const { pages, replaced } = mergeByScore(originals, []);
  assert.deepEqual(replaced, []);
  assert.equal(pages[0].storyText, "원본2");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test supabase/functions/_shared/pipeline/pageRepair.test.ts`
Expected: FAIL — cannot resolve `./pageRepair.ts`.

- [ ] **Step 3: Write the implementation**

Create `pageRepair.ts`:

```ts
/**
 * pageRepair.ts — pure helpers for the batch quality-repair gate.
 * No runtime imports: the LLM call and re-validation are performed by the
 * edge handler, which feeds scores back into mergeByScore. The "never ship
 * worse" invariant lives in mergeByScore and is unit-tested.
 */

export interface RepairTarget { pageNumber: number; storyText: string; issues: string[]; }

interface MinimalReport {
  pages: Array<{ pageNumber: number; storyText: string; qualityScore: number; issues: string[] }>;
}

/**
 * Union of (a) pages scoring below threshold and (b) extra flagged page numbers
 * (register/copy-paste). extraIssues are appended to whatever page they mention,
 * matched by inclusion of the page number is NOT assumed — they are attached to
 * every extra-flagged page uniformly via extraFlagIssues.
 */
export function selectRepairTargets(
  report: MinimalReport,
  threshold: number,
  extraFlaggedPageNumbers: number[],
  extraIssues: string[],
): RepairTarget[] {
  const byNumber = new Map<number, RepairTarget>();
  for (const p of report.pages) {
    if (p.qualityScore < threshold) {
      byNumber.set(p.pageNumber, { pageNumber: p.pageNumber, storyText: p.storyText, issues: [...p.issues] });
    }
  }
  for (const pn of extraFlaggedPageNumbers) {
    const src = report.pages.find((p) => p.pageNumber === pn);
    if (!src) continue;
    const existing = byNumber.get(pn) ?? { pageNumber: pn, storyText: src.storyText, issues: [...src.issues] };
    for (const ei of extraIssues) if (!existing.issues.includes(ei)) existing.issues.push(ei);
    byNumber.set(pn, existing);
  }
  return [...byNumber.values()].sort((a, b) => a.pageNumber - b.pageNumber);
}

export function buildRepairInstructions(targets: RepairTarget[]): string {
  return targets
    .map((t) =>
      `── 페이지 ${t.pageNumber} ──\n` +
      `문제: ${t.issues.join(", ") || "품질 미달"}\n` +
      `현재 글:\n${t.storyText}`,
    )
    .join("\n\n");
}

export function mergeByScore(
  originals: Array<{ pageNumber: number; storyText: string; score: number }>,
  repaired: Array<{ pageNumber: number; storyText: string; score: number }>,
): { pages: Array<{ pageNumber: number; storyText: string }>; replaced: number[] } {
  const repairedByNum = new Map(repaired.map((r) => [r.pageNumber, r]));
  const replaced: number[] = [];
  const pages = originals.map((o) => {
    const r = repairedByNum.get(o.pageNumber);
    if (r && r.score > o.score) {
      replaced.push(o.pageNumber);
      return { pageNumber: o.pageNumber, storyText: r.storyText };
    }
    return { pageNumber: o.pageNumber, storyText: o.storyText };
  });
  return { pages, replaced };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test supabase/functions/_shared/pipeline/pageRepair.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/pipeline/pageRepair.ts supabase/functions/_shared/pipeline/pageRepair.test.ts
git commit -m "feat(pillar2): pageRepair pure helpers — select, instructions, score-guarded merge (C2.3 core)"
```

---

## Task 4: Wire the batch repair into generate-story-pages

One extra gpt-4o call rewrites only the targeted pages; re-validate; score-guarded merge; report reflects post-repair.

**Files:**
- Modify: `supabase/functions/generate-story-pages/index.ts` (imports; after the `validatePages` block at ~line 183, before `responseData` at ~line 185)

- [ ] **Step 1: Add imports**

Near the existing `import { validatePages } ...` (line 24), add:

```ts
import { selectRepairTargets, buildRepairInstructions, mergeByScore } from "../_shared/pipeline/pageRepair.ts";
import { findRegisterDeviations } from "../_shared/pipeline/postProcessors/registerChecker.ts";
import { findCopyPastePages } from "../_shared/pipeline/postProcessors/copyPasteChecker.ts";
```

- [ ] **Step 2: Insert the repair orchestration**

Immediately AFTER the `console.log('Pages validation:', ...)` block (ends ~line 183) and BEFORE `// Legacy compatibility` (~line 185), insert:

```ts
    // Sprint ②-repair — batch quality repair: rewrite only failing/flagged pages, merge if improved.
    if (validationReport && Array.isArray(result.pages)) {
      const normPages = result.pages.map((p: { pageNumber?: number; storyText: string }, idx: number) => ({
        pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : idx + 1,
        storyText: p.storyText ?? "",
      }));

      // Extra detectors feed the same batch.
      // effectiveAnswers (line ~69) = allAnswers ?? answers ?? [] — the normalized child Q&A list.
      const childAnswers: string[] = Array.isArray(effectiveAnswers)
        ? effectiveAnswers.map((a: { answer?: string }) => String(a?.answer ?? ""))
        : [];
      const regDevs = findRegisterDeviations(normPages);
      const copyFlags = findCopyPastePages(normPages, childAnswers);
      const extraPageNumbers = [...new Set([...regDevs.map((d) => d.pageNumber), ...copyFlags.map((c) => c.pageNumber)])];
      const extraIssues: string[] = [];
      if (regDevs.length) extraIssues.push(`어미 통일 필요(다른 페이지와 같은 존댓말/반말로)`);
      if (copyFlags.length) extraIssues.push(`아이 답변을 그대로 복붙하지 말고 그림책 산문으로 재창작`);

      const targets = selectRepairTargets(validationReport, 60, extraPageNumbers, extraIssues);

      if (targets.length > 0) {
        console.log(`[repair] targeting ${targets.length} pages:`, targets.map((t) => t.pageNumber));
        try {
          const repairSystem =
            `당신은 한국 그림책 편집자입니다. 아래 페이지들만 각 "문제"를 해결하도록 다시 써주세요. ` +
            `다른 페이지·캐릭터·줄거리·연속성은 그대로 두고, 해당 페이지의 storyText만 ${storyLevel} 규칙에 맞춰 명작 수준으로 고쳐주세요. ` +
            `아이 답변을 그대로 복사하지 말고, 의성어/감각/대사/페이지 끝 hook을 자연스럽게 살리세요. ` +
            `JSON만 출력: {"pages":[{"pageNumber":N,"storyText":"..."}]}`;
          const repairUser = buildRepairInstructions(targets);

          const repairResp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${OPENAI_API_KEY}` },
            timeoutMs: 60_000,
            body: JSON.stringify({
              model: "gpt-4o",
              messages: [
                { role: "system", content: repairSystem },
                { role: "user", content: repairUser },
              ],
              response_format: { type: "json_object" },
              temperature: 0.7,
            }),
          });

          if (repairResp.ok) {
            const repairData = await repairResp.json();
            const parsed = JSON.parse(repairData.choices?.[0]?.message?.content ?? "{}");
            const rewritten: Array<{ pageNumber: number; storyText: string }> = Array.isArray(parsed.pages)
              ? parsed.pages.filter((p: { pageNumber?: number; storyText?: string }) =>
                  typeof p?.pageNumber === "number" && typeof p?.storyText === "string")
              : [];

            if (rewritten.length > 0) {
              // Re-validate ONLY the rewritten pages and the originals they'd replace.
              const reReport = validatePages(rewritten, storyLevel as WriterLevel);
              const originalsForMerge = targets.map((t) => ({
                pageNumber: t.pageNumber,
                storyText: t.storyText,
                score: validationReport!.pages.find((p) => p.pageNumber === t.pageNumber)?.qualityScore ?? 0,
              }));
              const repairedForMerge = rewritten.map((r) => ({
                pageNumber: r.pageNumber,
                storyText: r.storyText,
                score: reReport.pages.find((p) => p.pageNumber === r.pageNumber)?.qualityScore ?? 0,
              }));
              const { pages: mergedTargets, replaced } = mergeByScore(originalsForMerge, repairedForMerge);

              // Apply merged storyText back onto result.pages.
              for (const m of mergedTargets) {
                const idx = result.pages.findIndex((p: { pageNumber?: number }, i: number) =>
                  (typeof p.pageNumber === "number" ? p.pageNumber : i + 1) === m.pageNumber);
                if (idx >= 0) result.pages[idx].storyText = m.storyText;
              }
              console.log(`[repair] replaced ${replaced.length} pages:`, replaced);

              // Recompute the report so the response reflects post-repair quality.
              validationReport = validatePages(
                result.pages.map((p: { pageNumber?: number; storyText: string }, idx: number) => ({
                  pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : idx + 1,
                  storyText: p.storyText ?? "",
                })),
                storyLevel as WriterLevel,
              );
              console.log(`[repair] post-repair avg: ${validationReport.averageScore.toFixed(1)}, passed: ${validationReport.passedPages}/${validationReport.totalPages}`);
            }
          } else {
            console.warn(`[repair] LLM call failed (${repairResp.status}); shipping original pages.`);
          }
        } catch (e) {
          console.warn("[repair] error; shipping original pages:", e instanceof Error ? e.message : String(e));
        }
      }
    }
```

(`effectiveAnswers` (line ~69), `OPENAI_API_KEY` (line ~76), `fetchWithRetry` (import line 18), `storyLevel` (line ~60), `WriterLevel` are already in scope/imported in this handler. `validationReport` is declared with `let` at line 168 — reassignment is allowed.)

- [ ] **Step 3: Verify the wiring compiles structurally**

Run: `grep -n "selectRepairTargets\|mergeByScore\|findRegisterDeviations\|findCopyPastePages\|\\[repair\\]" supabase/functions/generate-story-pages/index.ts`
Expected: imports + usage + log lines present.

- [ ] **Step 4: Run the full pure-test suite**

Run: `npm test`
Expected: PASS — all pillar ①/③/② suites green (register 5 + copyPaste 3 + pageRepair 5 new).

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/generate-story-pages/index.ts
git commit -m "feat(pillar2): wire batch quality-repair gate into generate-story-pages (C2.3)"
```

---

## Final Verification & Deploy Notes

- [ ] **Run all pure tests**

Run: `npm test`
Expected: PASS.

- [ ] **Manual smoke (after deploy):** generate one book that previously had a low-scoring page; confirm logs show `[repair] targeting ...`, `[repair] replaced ...`, and `post-repair avg` ≥ pre-repair avg. Confirm a page is never replaced by a worse one (score-guarded).

- [ ] **Deploy (after merge to `main`):**

```bash
supabase functions deploy generate-story-pages
```

- [ ] **Update CLAUDE.md:** mark the "validationReport logging-only / quality gate theater" issue resolved; note `pageRepair.ts`, `registerChecker.ts`, `copyPasteChecker.ts`; note the repair adds ~1 LLM call only when pages fail.

---

## Out of Scope (separate follow-on plans)
- **C2.0** outline reconciliation (spreads vs outline20) + **C2.2** few-shot homogenization fix → `pillar2-prompt` plan.
- **C2.1** Pass-1 enrichment (tension curve + but/therefore + commitment registry) → `pillar2-deep` plan.
- The 5 existing post-processors stay as detectors (C2.6) — unchanged here; their output already feeds `validatePages` issues which now drive repair.
