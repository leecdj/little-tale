# Key decisions — a 5-minute tour

The full record is 72 ADRs in [`decisions/`](decisions/) (Korean). An ADR is written only for one-way decisions; when a decision changes, a new ADR supersedes the old one and the old one stays. These eight show how the product and the way I work with AI changed over time.

| # | Decision | Why | Status |
|---|---|---|---|
| [0001](decisions/0001-companion-single-structured-call.md) → [0002](decisions/0002-companion-choice-based-pixar.md) | Merge question + answer-hint generation into one structured LLM call, then go further: the child only taps choices, and a fixed story-beat schedule guarantees the arc | A judge agent scored the first redesign 3.6/10. The chat swung between "empty open questions" and "A or B menus", and two separate LLM calls let question and hints drift apart | 0001 superseded by 0002 |
| [0013](decisions/0013-single-sprout-level-for-all-ages.md) | One reading level for all 4–8-year-olds; drop the level picker | The picker added funnel friction, and keeping two levels doubled authoring and QA. Old branch code is parked, not deleted | Accepted |
| [0019](decisions/0019-text-paywall-server-authority.md) | The server keeps the book text and delivers it only after payment | A security audit found the full book was generated before payment and readable in DevTools, and a page-generation function could be called without auth | Accepted |
| [0026](decisions/0026-login-before-chat-entry.md) → [0031](decisions/0031-anonymous-removed-db-single-source.md) | Require login at chat start, then remove anonymous sessions entirely so the database is the single source of truth for books | Paid books on anonymous accounts could be lost. Before launch, all 490 anonymous accounts were test data, so removal broke nothing | Accepted |
| [0059](decisions/0059-is-admin-allows-the-server-key.md) → [0066](decisions/0066-the-planner-writes-behind-a-second-gate.md) | Let the server key pass `is_admin()` for read-only admin reports, with a written condition: no write function may sit behind that gate. When a write table was needed, it got RLS only, no SECURITY DEFINER writer | The ops AI needed to read admin metrics. 0066 honours the condition that 0059 wrote down for later | Accepted |
| [0068](decisions/0068-one-free-book-per-account.md) → [0072](decisions/0072-low-price-instead-of-a-free-book.md) | Give one free book per account, then reverse it 12 days later: no free book, lower single price, stop selling bundles | One paid order says more about demand than ten free claims. Reversal was cheap because nobody had received a free book yet | 0068 superseded by 0072 |

## Decisions that became code

Some rules kept failing as written guidance, so they became checks that block a push:

- **Review before push** — [`scripts/review_gate.ts`](../scripts/review_gate.ts). The rule "non-trivial changes go through the reviewer agent" was already in `CLAUDE.md`, yet one session shipped six PRs without review, and the late review found a rate-limit change that could silence the payment-recovery webhook. The fix was to block by file path, not by my judgement of "is this small?".
- **Demand before building** — [`scripts/demand_gate.ts`](../scripts/demand_gate.ts) reads [`DEMAND-TESTS.md`](DEMAND-TESTS.md) and blocks new feature folders without a passed test.
- **Lessons go in the repo, not in AI memory** — [`DEV-LESSONS.md`](DEV-LESSONS.md), so every session and every clone sees them.
