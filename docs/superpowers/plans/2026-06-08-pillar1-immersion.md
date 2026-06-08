# Pillar ① Immersion Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Q&A feel like "I'm building a story" (not a quiz) by removing the generic hardcoded praise, fixing the emotion-question contradiction, and adding cheap deterministic guards for hint quality and question-opener variety.

**Architecture:** Small surgical edits across one React page/component (praise removal) and the Deno edge-function prompt layer (emotion-opener removal, hint sanitizer, opener-variety exclusion). All new *logic* lives in **import-free pure TS modules** so it is unit-testable with vitest under the existing Vite toolchain — no Deno install needed. The Deno edge files import those pure modules.

**Tech Stack:** Vite 5 + React 18 + TypeScript (frontend); Supabase Edge Functions (Deno) for prompt building; vitest (new) for pure-logic unit tests.

**Spec:** `docs/superpowers/specs/2026-06-08-three-pillar-enforcement-design.md` — Pillar ① (C1.1, C1.2, C1.4, C1.5). **Note:** C1.3 (world-state digest) is intentionally implemented in the Pillar ② plan alongside the shared commitment registry to avoid building the same extraction twice.

**Branch:** `feat/pillar1-immersion` (create from `main`, not from the docs branch).

---

## File Structure

| File | Create/Modify | Responsibility |
|---|---|---|
| `vitest.config.ts` | Create | vitest config; only picks up `*.test.ts` files |
| `package.json` | Modify | add `vitest` devDep + `test` script |
| `src/components/ChatBubble.tsx` | Modify | remove `showPraise` prop + praise block |
| `src/pages/StoryStudio.tsx` | Modify | stop sending `showPraise`, drop prop from `Message` + render |
| `supabase/functions/_shared/prompts/questions.ts` | Modify | remove emotion openers; use opener-variety + supplement wiring |
| `supabase/functions/_shared/hintSanitizer.ts` | Create (pure) | strip protagonist name + ensure distinct hints |
| `supabase/functions/_shared/hintSanitizer.test.ts` | Create | vitest unit tests for hintSanitizer |
| `supabase/functions/story-hints/index.ts` | Modify | apply `sanitizeHints` before responding; add name-ban prompt rule |
| `supabase/functions/_shared/openerVariety.ts` | Create (pure) | derive already-used question openers from prior questions |
| `supabase/functions/_shared/openerVariety.test.ts` | Create | vitest unit tests for openerVariety |
| `supabase/functions/story-questions/index.ts` | Modify | pass `previousQuestions` into supplement ctx |

---

## Task 0: vitest setup (test foundation for all pillars)

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `supabase/functions/_shared/__smoke__.test.ts` (temporary smoke test, deleted in Step 6)

- [ ] **Step 1: Add vitest devDependency and test script**

Edit `package.json` — add to `"scripts"`:

```json
    "test": "vitest run",
    "test:watch": "vitest"
```

Then install:

```bash
npm install -D vitest@^2.1.9
```

- [ ] **Step 2: Create vitest config that only runs *.test.ts (never Deno runtime files)**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Only treat explicit *.test.ts / *.spec.ts as tests.
    // Deno edge-function runtime files must never be collected.
    include: ["**/*.{test,spec}.ts"],
    environment: "node",
    globals: false,
  },
});
```

- [ ] **Step 3: Add a smoke test to prove the runner works**

Create `supabase/functions/_shared/__smoke__.test.ts`:

```ts
import { describe, it, expect } from "vitest";

describe("vitest smoke", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 4: Run the smoke test**

Run: `npm test`
Expected: PASS — 1 test file, 1 passed.

- [ ] **Step 5: Confirm vitest did NOT try to run Deno files**

Run: `npm test 2>&1 | grep -c "Deno is not defined"`
Expected: `0` (no Deno-runtime collection errors).

- [ ] **Step 6: Delete the smoke test and commit setup**

```bash
rm supabase/functions/_shared/__smoke__.test.ts
git add package.json package-lock.json vitest.config.ts
git commit -m "chore: add vitest for pure-logic unit tests"
```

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
import { describe, it, expect } from "vitest";
import { sanitizeHints, stripCharacterName } from "./hintSanitizer.ts";

describe("stripCharacterName", () => {
  it("removes the name with a Korean subject particle", () => {
    expect(stripCharacterName("별이가 다리를 건너", "별이")).toBe("다리를 건너");
  });
  it("removes a bare name occurrence", () => {
    expect(stripCharacterName("루비 옆으로 가봐", "루비")).toBe("옆으로 가봐");
  });
  it("returns input unchanged when name is absent", () => {
    expect(stripCharacterName("숲으로 가볼래", "별이")).toBe("숲으로 가볼래");
  });
  it("returns input unchanged when name is empty/undefined", () => {
    expect(stripCharacterName("숲으로 가볼래", "")).toBe("숲으로 가볼래");
    expect(stripCharacterName("숲으로 가볼래", undefined)).toBe("숲으로 가볼래");
  });
});

describe("sanitizeHints", () => {
  it("strips name from each hint", () => {
    expect(sanitizeHints(["별이가 다리를 건너", "별이 옆으로"], "별이"))
      .toEqual(["다리를 건너", "옆으로"]);
  });
  it("replaces a second hint that became identical to the first with a non-empty distinct fallback", () => {
    const out = sanitizeHints(["별이가 가봐", "별이 가봐"], "별이");
    expect(out).toHaveLength(2);
    expect(out[0]).not.toBe(out[1]);
    expect(out[1].length).toBeGreaterThan(0);
  });
  it("never returns an empty string", () => {
    const out = sanitizeHints(["별이", "별이"], "별이");
    expect(out.every((h) => h.trim().length > 0)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- hintSanitizer`
Expected: FAIL — cannot resolve `./hintSanitizer.ts`.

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

Run: `npm test -- hintSanitizer`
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
import { describe, it, expect } from "vitest";
import { classifyOpener, deriveUsedOpeners, buildOpenerExclusion } from "./openerVariety.ts";

describe("classifyOpener", () => {
  it("classifies 어떤", () => {
    expect(classifyOpener("어떤 동물을 만났을까?")).toBe("어떤");
  });
  it("classifies 어디", () => {
    expect(classifyOpener("어디로 가볼까?")).toBe("어디");
  });
  it("returns null for an unrecognized opener", () => {
    expect(classifyOpener("별이는 길을 걸었어.")).toBeNull();
  });
});

describe("deriveUsedOpeners", () => {
  it("collects distinct opener types from prior questions", () => {
    const used = deriveUsedOpeners([
      "어떤 동물을 만났을까?",
      "어떤 소리가 들렸을까?",
      "어디로 가볼까?",
    ]);
    expect(used).toEqual(["어떤", "어디"]);
  });
});

describe("buildOpenerExclusion", () => {
  it("bans an opener used 2+ times", () => {
    const text = buildOpenerExclusion([
      "어떤 동물을?",
      "어떤 소리가?",
      "어디로?",
    ]);
    expect(text).toContain("어떤");
  });
  it("returns empty string when nothing repeats", () => {
    expect(buildOpenerExclusion(["어떤 동물을?", "어디로?"])).toBe("");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- openerVariety`
Expected: FAIL — cannot resolve `./openerVariety.ts`.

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

Run: `npm test -- openerVariety`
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
