# Pillar ① Immersion Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Q&A feel like "I'm building a story" (not a quiz) by removing the generic hardcoded praise, fixing the emotion-question contradiction, and adding cheap deterministic guards for hint quality and question-opener variety.

**Architecture:** Small surgical edits across one React page/component (praise removal) and the Deno edge-function prompt layer (emotion-opener removal, hint sanitizer, opener-variety exclusion). All new *logic* lives in **import-free pure TS modules** so it is unit-testable. The Deno edge files import those pure modules.

**Tech Stack:** Vite 5 + React 18 + TypeScript (frontend); Supabase Edge Functions (Deno) for prompt building; **Node's built-in test runner (`node --test`) with native TS type-stripping** for pure-logic unit tests. (NOTE: vitest was tried first but hangs after its RUN banner in this environment — pool/sandbox/Node-24 independent — so we use the zero-dependency `node:test` runner, which runs `.ts` files natively on Node 24/25 and imports sibling `./mod.ts` modules with explicit `.ts` extensions. Run all tests with `npm test`; run one file with `node --test path/to/file.test.ts`.)

**Spec:** `docs/superpowers/specs/2026-06-08-three-pillar-enforcement-design.md` — Pillar ① (C1.1, C1.2, C1.4, C1.5). **Note:** C1.3 (world-state digest) is intentionally implemented in the Pillar ② plan alongside the shared commitment registry to avoid building the same extraction twice.

**Branch:** `feat/pillar1-immersion` (create from `main`, not from the docs branch).

---

## File Structure

| File | Create/Modify | Responsibility |
|---|---|---|
| `package.json` | Modify | add `test`/`test:watch` scripts (`node --test`) — DONE in Task 0 |
| `src/components/ChatBubble.tsx` | Modify | remove `showPraise` prop + praise block |
| `src/pages/StoryStudio.tsx` | Modify | stop sending `showPraise`, drop prop from `Message` + render |
| `supabase/functions/_shared/prompts/questions.ts` | Modify | remove emotion openers; use opener-variety + supplement wiring |
| `supabase/functions/_shared/hintSanitizer.ts` | Create (pure) | strip protagonist name + ensure distinct hints |
| `supabase/functions/_shared/hintSanitizer.test.ts` | Create | `node:test` unit tests for hintSanitizer |
| `supabase/functions/story-hints/index.ts` | Modify | apply `sanitizeHints` before responding; add name-ban prompt rule |
| `supabase/functions/_shared/openerVariety.ts` | Create (pure) | derive already-used question openers from prior questions |
| `supabase/functions/_shared/openerVariety.test.ts` | Create | `node:test` unit tests for openerVariety |
| `supabase/functions/story-questions/index.ts` | Modify | pass `previousQuestions` into supplement ctx |

---

## Task 0: test runner setup (test foundation for all pillars) — ✅ DONE

**Outcome:** vitest was attempted but hangs after its RUN banner in this environment (reproduced across pools, sandbox on/off, vitest 2.x and 3.x). Switched to **Node's built-in `node --test`** runner, which runs `.ts` files natively (Node 24/25 type-stripping) and imports sibling `./mod.ts` modules — verified working (smoke test + 2-file import case both pass in <150ms). vitest removed from devDeps.

**Result (already committed, SHA 44c0722):**
- `package.json` scripts: `"test": "node --test"`, `"test:watch": "node --test --watch"`.
- No config file needed. `node --test` auto-discovers `**/*.test.ts` and excludes `node_modules`.
- Run all tests: `npm test`. Run one file: `node --test path/to/file.test.ts`.

**Convention for all later test files:** use `import { test } from "node:test"` + `import assert from "node:assert/strict"`, and import the module under test with its explicit `.ts` extension (e.g. `from "./hintSanitizer.ts"`).

---

## Task 1: C1.1 — Remove the hardcoded praise overlay

The next AI question's Expand sentence already weaves the child's answer into the story, so the generic "멋진 답변이야! 🎉" on every turn is redundant and reads as a teacher grading. Remove it. The user's answer bubble stands alone; the ✨ user avatar already provides a subtle non-verbal affirmation.

**Files:**
- Modify: `src/components/ChatBubble.tsx:10,19,63-67`
- Modify: `src/pages/StoryStudio.tsx:35,1016,1716`

- [ ] **Step 1: Remove the praise block and prop from ChatBubble**

In `src/components/ChatBubble.tsx`, delete the `showPraise?: boolean;` line from the interface (line 10), delete `showPraise = false,` from the destructured params (line 19), and delete the entire praise block (lines 63-67):

```tsx
        {showPraise && !isAI && (
          <div className="flex items-center gap-1.5 px-1 animate-scale-in justify-end">
            <span className="text-xs font-medium text-primary">멋진 답변이야! 🎉</span>
          </div>
        )}
```

- [ ] **Step 2: Stop passing showPraise from StoryStudio**

In `src/pages/StoryStudio.tsx`:
- Line 1016 — change `const userMessage = { text: textToSend, isAI: false, showPraise: true };` to:

```tsx
    const userMessage = { text: textToSend, isAI: false };
```

- Line 1716 — delete the `showPraise={msg.showPraise}` prop line from the `<ChatBubble ... />` render.
- Line 35 — delete `showPraise?: boolean;` from the `Message` interface.

- [ ] **Step 3: Verify no dangling references**

Run: `grep -rn "showPraise" src/`
Expected: no matches.

- [ ] **Step 4: Verify the build passes**

Run: `npm run build`
Expected: build succeeds, no TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/ChatBubble.tsx src/pages/StoryStudio.tsx
git commit -m "feat(pillar1): remove generic hardcoded praise (narrative carries acknowledgment)"
```

---

## Task 2: C1.4 — Remove the EMOTION-opener contradiction

The intent matrix removed EMOTION (questions stay action/theme-focused), but `getQuestionPatternRules` still *recommends* feeling-openers — the contradiction that lets emotion questions regress at Q9/Q10.

**Files:**
- Modify: `supabase/functions/_shared/prompts/questions.ts:363,374`

- [ ] **Step 1: Delete the sprout emotion opener (line 363)**

In `getQuestionPatternRules`, in the sprout branch, delete this bullet line:

```
  · "어떤 기분이야?" (감정 유도)
```

- [ ] **Step 2: Delete the strong emotion opener (line 374)**

In the strong branch, delete this bullet line:

```
  · "그 순간 어떤 마음이?" (감정 유도)
```

- [ ] **Step 3: Verify both emotion openers are gone**

Run: `grep -n "감정 유도" supabase/functions/_shared/prompts/questions.ts`
Expected: no matches.

- [ ] **Step 4: Verify the file still type-checks (no syntax break)**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -c "questions.ts"`
Expected: `0` (no new errors introduced in questions.ts).

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/prompts/questions.ts
git commit -m "fix(pillar1): remove emotion-opener that contradicted EMOTION-removed intent matrix (C1.4)"
```

---

## Task 3: C1.2 — Hint sanitizer (protagonist-name strip + distinct pair)

Hints must not leak the protagonist's name (breaks immersion) and the two hints must be genuinely different. Implement as a pure module, unit-test it, then wire it into the response path.

**Files:**
- Create: `supabase/functions/_shared/hintSanitizer.ts`
- Create: `supabase/functions/_shared/hintSanitizer.test.ts`
- Modify: `supabase/functions/story-hints/index.ts:513-535`
- Modify: `supabase/functions/story-hints/index.ts` (prompt rule near line 424)

- [ ] **Step 1: Write the failing test**

Create `supabase/functions/_shared/hintSanitizer.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeHints, stripCharacterName } from "./hintSanitizer.ts";

test("stripCharacterName removes the name with a Korean subject particle", () => {
  assert.equal(stripCharacterName("별이가 다리를 건너", "별이"), "다리를 건너");
});
test("stripCharacterName removes a bare name occurrence", () => {
  assert.equal(stripCharacterName("루비 옆으로 가봐", "루비"), "옆으로 가봐");
});
test("stripCharacterName returns input unchanged when name is absent", () => {
  assert.equal(stripCharacterName("숲으로 가볼래", "별이"), "숲으로 가볼래");
});
test("stripCharacterName returns input unchanged when name is empty/undefined", () => {
  assert.equal(stripCharacterName("숲으로 가볼래", ""), "숲으로 가볼래");
  assert.equal(stripCharacterName("숲으로 가볼래", undefined), "숲으로 가볼래");
});

test("sanitizeHints strips name from each hint", () => {
  assert.deepEqual(
    sanitizeHints(["별이가 다리를 건너", "별이 옆으로"], "별이"),
    ["다리를 건너", "옆으로"],
  );
});
test("sanitizeHints replaces an identical second hint with a non-empty distinct fallback", () => {
  const out = sanitizeHints(["별이가 가봐", "별이 가봐"], "별이");
  assert.equal(out.length, 2);
  assert.notEqual(out[0], out[1]);
  assert.ok(out[1].length > 0);
});
test("sanitizeHints never returns an empty string", () => {
  const out = sanitizeHints(["별이", "별이"], "별이");
  assert.ok(out.every((h) => h.trim().length > 0));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test supabase/functions/_shared/hintSanitizer.test.ts`
Expected: FAIL — cannot resolve `./hintSanitizer.ts` (module not found).

- [ ] **Step 3: Write the pure implementation**

Create `supabase/functions/_shared/hintSanitizer.ts` (no runtime imports — keep it pure so vitest can load it):

```ts
/**
 * hintSanitizer.ts — pure helpers (no Deno/runtime imports).
 * Strips the protagonist's name from hints (immersion) and guarantees
 * the two returned hints are distinct and non-empty.
 */

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const JOSA = "이가|가|이는|는|은|이|를|을|에게|한테|와|과|이랑|랑|도|만|의";

export function stripCharacterName(hint: string, name?: string): string {
  const n = (name ?? "").trim();
  if (!n) return hint;
  const pattern = new RegExp(`${escapeRegExp(n)}(${JOSA})?`, "g");
  return hint.replace(pattern, "").replace(/\s{2,}/g, " ").trim();
}

const DISTINCT_FALLBACKS = ["다른 길로 가볼래", "잠깐 멈춰서 살펴봐"];

export function sanitizeHints(hints: string[], name?: string): string[] {
  const stripped = hints.map((h) => stripCharacterName(h, name));
  const result: string[] = [];
  for (let i = 0; i < 2; i++) {
    let h = (stripped[i] ?? "").trim();
    if (!h || result.includes(h)) {
      // pick the first fallback not already used
      h = DISTINCT_FALLBACKS.find((f) => !result.includes(f)) ?? DISTINCT_FALLBACKS[i % 2];
    }
    result.push(h);
  }
  return result;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test supabase/functions/_shared/hintSanitizer.test.ts`
Expected: PASS — all assertions green.

- [ ] **Step 5: Wire sanitizeHints into the response path**

In `supabase/functions/story-hints/index.ts`, add the import at the top with the other `_shared` imports:

```ts
import { sanitizeHints } from "../_shared/hintSanitizer.ts";
```

At the final success path (around lines 522-535), apply sanitize using the already-available `character`:

```ts
    const { hintsList, hintType } = parseHintsFromModelContent(/* existing args */);
    const safeHints = sanitizeHints(hintsList, character?.name);
    const hints = `1. ${safeHints[0]}\n2. ${safeHints[1]}`;
    console.log("story-hints:", hintType, safeHints);
    return successResponse({ hints, hintsList: safeHints, hintType });
```

And at the earlier cached/pair return (around lines 513-515), wrap the pair likewise:

```ts
      const safePair = sanitizeHints([...pair], character?.name);
      return successResponse({
        hints: `1. ${safePair[0]}\n2. ${safePair[1]}`,
        hintsList: safePair,
        hintType,
      });
```

- [ ] **Step 6: Add the prompt-level name-ban rule**

In `supabase/functions/story-hints/index.ts`, in the hint-generation prompt near the duplicate-hint block (around line 424), append a rule line:

```
## ⚠️ 주인공 이름 금지
힌트에는 주인공 이름을 절대 넣지 마세요. (예: "루비가 ~" ❌ → "~" ✅)
힌트는 아이가 말하거나 고를 짧은 행동·묘사이며, 이름 없이 자연스러워야 합니다.
```

- [ ] **Step 7: Verify build of the edge bundle is import-valid**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -cE "hintSanitizer|story-hints"`
Expected: `0` new errors. (Note: Deno `.ts` imports may already be excluded from the frontend tsconfig; if so, this returns 0 trivially — that is acceptable, the vitest test in Step 4 is the real guard.)

- [ ] **Step 8: Commit**

```bash
git add supabase/functions/_shared/hintSanitizer.ts supabase/functions/_shared/hintSanitizer.test.ts supabase/functions/story-hints/index.ts
git commit -m "feat(pillar1): hint sanitizer — strip protagonist name + distinct hints (C1.2)"
```

---

## Task 4: C1.5 — Used-opener exclusion list (real anti-monotony)

"Don't repeat 어떤 ~일까? 3+ times" is uncheckable inside a single stateless call. Instead, derive the opener types already used this session from prior questions and inject a per-turn exclusion list.

**Files:**
- Create: `supabase/functions/_shared/openerVariety.ts`
- Create: `supabase/functions/_shared/openerVariety.test.ts`
- Modify: `supabase/functions/_shared/prompts/questions.ts:1156-1166` (ctx type) and `1168-1228` (supplement)
- Modify: `supabase/functions/story-questions/index.ts` (pass previousQuestions)

- [ ] **Step 1: Write the failing test**

Create `supabase/functions/_shared/openerVariety.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyOpener, deriveUsedOpeners, buildOpenerExclusion } from "./openerVariety.ts";

test("classifyOpener classifies 어떤", () => {
  assert.equal(classifyOpener("어떤 동물을 만났을까?"), "어떤");
});
test("classifyOpener classifies 어디", () => {
  assert.equal(classifyOpener("어디로 가볼까?"), "어디");
});
test("classifyOpener returns null for an unrecognized opener", () => {
  assert.equal(classifyOpener("별이는 길을 걸었어."), null);
});

test("deriveUsedOpeners collects distinct opener types from prior questions", () => {
  assert.deepEqual(
    deriveUsedOpeners(["어떤 동물을 만났을까?", "어떤 소리가 들렸을까?", "어디로 가볼까?"]),
    ["어떤", "어디"],
  );
});

test("buildOpenerExclusion bans an opener used 2+ times", () => {
  const text = buildOpenerExclusion(["어떤 동물을?", "어떤 소리가?", "어디로?"]);
  assert.ok(text.includes("어떤"));
});
test("buildOpenerExclusion returns empty string when nothing repeats", () => {
  assert.equal(buildOpenerExclusion(["어떤 동물을?", "어디로?"]), "");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test supabase/functions/_shared/openerVariety.test.ts`
Expected: FAIL — cannot resolve `./openerVariety.ts` (module not found).

- [ ] **Step 3: Write the pure implementation**

Create `supabase/functions/_shared/openerVariety.ts`:

```ts
/**
 * openerVariety.ts — pure helpers (no runtime imports).
 * Detects question-opener types from prior question texts so we can
 * pass a per-turn exclusion list and break the "어떤 ~일까?" monotony.
 */

const OPENERS: Array<{ key: string; markers: string[] }> = [
  { key: "어떤", markers: ["어떤"] },
  { key: "어디", markers: ["어디"] },
  { key: "누구", markers: ["누구", "누가"] },
  { key: "왜", markers: ["왜"] },
  { key: "어떻게", markers: ["어떻게"] },
  { key: "만약", markers: ["만약"] },
  { key: "그다음", markers: ["그 다음", "그다음", "다음에는", "다음엔"] },
  { key: "무엇", markers: ["무엇", "뭘", "뭐"] },
];

export function classifyOpener(question: string): string | null {
  const q = question.trim();
  for (const o of OPENERS) {
    if (o.markers.some((m) => q.includes(m))) return o.key;
  }
  return null;
}

export function deriveUsedOpeners(questions: string[]): string[] {
  const seen: string[] = [];
  for (const q of questions) {
    const k = classifyOpener(q);
    if (k && !seen.includes(k)) seen.push(k);
  }
  return seen;
}

/** Returns a prompt line banning any opener already used 2+ times, else "". */
export function buildOpenerExclusion(questions: string[]): string {
  const counts = new Map<string, number>();
  for (const q of questions) {
    const k = classifyOpener(q);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const overused = [...counts.entries()].filter(([, n]) => n >= 2).map(([k]) => k);
  if (overused.length === 0) return "";
  return `**이미 ${overused.join(", ")} 도입어를 충분히 썼습니다. 이번 질문은 다른 도입어로 시작하세요.**`;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test supabase/functions/_shared/openerVariety.test.ts`
Expected: PASS.

- [ ] **Step 5: Add `previousQuestions` to the supplement context type**

In `supabase/functions/_shared/prompts/questions.ts`, extend `StoryQuestionUserSuppleContext` (lines 1156-1166) with an optional field:

```ts
  answerEndingType?: AnswerEndingType;
  /** prior question texts, used to derive an opener-exclusion line */
  previousQuestions?: string[];
```

- [ ] **Step 6: Inject the exclusion line in buildQuestionUserSupplements**

Add the import near the top of `questions.ts`:

```ts
import { buildOpenerExclusion } from "../openerVariety.ts";
```

In `buildQuestionUserSupplements`, before the final `return`, add:

```ts
  if (!ctx.isFirstQuestion && ctx.previousQuestions && ctx.previousQuestions.length > 0) {
    const exclusion = buildOpenerExclusion(ctx.previousQuestions);
    if (exclusion) parts.push(exclusion);
  }
```

- [ ] **Step 7: Pass previousQuestions from the edge handler**

In `supabase/functions/story-questions/index.ts`, where the `StoryQuestionUserSuppleContext` object is built for `buildQuestionUserSupplements(...)`, add:

```ts
    previousQuestions: previousAnswers.map((a) => a.question),
```

(`previousAnswers` is already destructured from the request body in this handler.)

- [ ] **Step 8: Run all unit tests**

Run: `npm test`
Expected: PASS — hintSanitizer + openerVariety suites green.

- [ ] **Step 9: Verify no type break**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -cE "questions.ts|story-questions"`
Expected: `0` new errors.

- [ ] **Step 10: Commit**

```bash
git add supabase/functions/_shared/openerVariety.ts supabase/functions/_shared/openerVariety.test.ts supabase/functions/_shared/prompts/questions.ts supabase/functions/story-questions/index.ts
git commit -m "feat(pillar1): per-turn opener-exclusion list to break question monotony (C1.5)"
```

---

## Final Verification & Deploy Notes

- [ ] **Run the full test suite**

Run: `npm test`
Expected: PASS — all suites.

- [ ] **Build the frontend**

Run: `npm run build`
Expected: success.

- [ ] **Manual smoke (digital flow):** start `npm run dev`, run one Sprout session: confirm (a) no "멋진 답변이야!" appears after answers, (b) no emotion questions ("기분/마음이 어때") appear, (c) hints never contain the character's name, (d) repeated "어떤 ~?" openers taper off across the session.

- [ ] **Deploy (after merge to `main` — NOT from the feature branch):**

```bash
supabase functions deploy story-hints
supabase functions deploy story-questions
```

(Per CLAUDE.md: deploy only after the user merges to main; never `supabase functions deploy` from a feature branch.)

- [ ] **Update CLAUDE.md:** mark hardcoded-praise bug (ChatBubble.tsx:65) as resolved; note EMOTION-opener contradiction fixed; add `hintSanitizer.ts` / `openerVariety.ts` to the `_shared/` inventory.

---

## Out of Scope (this plan)
- C1.3 world-state digest → Pillar ② plan (shared with commitment registry).
- Cross-turn hint-text dedup that requires the client to send previously-shown hints → small follow-up; current prompt already dedupes vs prior answers and the new sanitizer guarantees the in-turn pair is distinct.
- Any image/prose/authorship work → Pillars ②③④.
