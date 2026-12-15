# Little Tale

**An AI picture-book service where a 4–8-year-old child co-writes their own storybook by chatting with an AI companion.** Live in Korea at [littletale.co.kr](https://littletale.co.kr), with paid checkout (Toss Payments).

**It failed as a business.** I built for months before checking whether strangers wanted it and would pay; I also built it partly to learn full-stack development. The lesson I carry into client work: check demand first, then build.

Case study (problem, decisions, results): [jueun-lee-portfolio.vercel.app/work/little-tale.html](https://jueun-lee-portfolio.vercel.app/work/little-tale.html) · Author: [Jueun Lee](https://jueun-lee-portfolio.vercel.app)

Built by one person, mostly through Claude Code, between March and October 2026. It started from a Lovable template (the first 155 commits are from Lovable's bot) and grew into a full product with payments, server-side paywall, child-safety rules and an evaluation harness.

> This is a public copy of a private working repository. History is real (5,300+ commits). Personal data (home address, personal phone, other people's emails) and keys were removed from every commit with `git filter-repo`; placeholders such as `[비공개 주소]`, `person1@example.com`, `your-project-ref` and `REDACTED_*` mark those spots. Most docs and commit messages are in Korean.

---

## What it does

1. The child picks a theme and a hero; an in-world companion asks ~10 short questions.
2. The child's answers are rewritten into picture-book prose (deterministic authored templates + LLM, checked by TypeScript validators).
3. Gemini draws a consistent character across pages; text-to-speech reads the book aloud.
4. A free preview, then an inline paywall. Full text and illustrations are delivered by the server only after payment is confirmed.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (Vite + React + TS)"]
    UI[Chat, preview, reader]
  end
  subgraph Supabase
    Auth[Auth]
    DB[(Postgres + RLS)]
    ST[(Storage)]
    EF[Edge Functions<br/>story-questions, story-hints,<br/>generate-story-pages, generate-images,<br/>generate-tts, create-payment-order,<br/>confirm-payment, toss-webhook ...]
  end
  UI -->|JWT| EF
  UI -->|RLS-scoped reads| DB
  EF --> DB
  EF --> ST
  EF -->|text| OpenAI[OpenAI]
  EF -->|images, vision| Gemini[Gemini]
  EF -->|TTS| TTS[TTS provider]
  UI -->|payment widget| Toss[Toss Payments]
  EF -->|verify amount + order| Toss
  Vercel[Vercel: static site + prerender] --> UI
```

- **Server owns money and content.** Prices come from server constants; `confirm-payment` checks order owner, amount and status against the server ledger before asking Toss, and grants credits from the ledger (see [ADR-0019](docs/decisions/0019-text-paywall-server-authority.md)).
- **RLS on every table**; payment tables have no client policies at all.

## Stack

React 18, TypeScript, Vite, Tailwind, shadcn/ui · Supabase (Postgres, RLS, Edge Functions on Deno, Storage, Auth incl. Kakao) · OpenAI (text), Gemini (images/vision), TTS · Toss Payments · Vercel · `node --test` + Vitest · GitHub Actions · Husky.

## Run it

```bash
cp .env.example .env.local   # fill in your own Supabase project + keys
npm ci
npm run dev
npm test                     # node --test (logic) + vitest (components)
npm run typecheck
npm run build                # vite build + SSR prerender
```

Edge Functions need their own secrets (`supabase secrets set ...`, names listed in `.env.example`). Tests do not hit the network; CI runs them with dummy env values.

---

## How I built this with Claude Code

Everything below is in this repo; follow the links.

**An operating contract, not a prompt.** [`CLAUDE.md`](CLAUDE.md) (≈170 lines, Korean) is loaded every session. It sets the order *Diagnose → Plan → Impact analysis → Implement → Verify*, forbids claiming "done" without evidence, tells the AI to disagree with me when evidence says I'm wrong, and fixes the final-report format: changes · impact · verified (with evidence) · not verified · remaining risk. It also holds a routing table (which doc to read for which task) and nine hard rules, e.g. never commit `.env`, deploy Edge Functions after changing them, change every model call site together.

**Makers and judges are separate agents.** [`.claude/agents/`](.claude/agents) has 9 sub-agents. None of them writes product code; they review or score it:

| Agent | Job |
|---|---|
| `reviewer` | Independent code review before merge (root cause, all call sites, evidence) |
| `design-reviewer` | Reviews one-way-door designs before implementation |
| `product-strategist` | Multi-angle review of pricing, funnel and priority decisions |
| `book-gen-judge` | Scores a generated book against a picture-book rubric |
| `book-gen-auditor` | Audits the generation pipeline (validators, repair flow, orphaned data) |
| `book-lens-korean` / `-causality` / `-slots` | Three narrow lenses on rewritten books: spoken Korean, cause and effect, template-slot fit |
| `dialogue-immersion-judge` | Scores child–AI chat transcripts for "story game, not interrogation" |

**Skills for repeat work.** [`.claude/skills/`](.claude/skills): `book-rewrite` (a theme rewrite pipeline: card pool → authoring → 3 lenses → gate), `companion-copy-review` (17 review principles extracted from my own edits), `game-design`, `spark` (idea generation), `dashboard`, `frontend` (verify UI changes in a real browser before calling them done).

**33 audit commands.** [`.claude/commands/audit/`](.claude/commands/audit): child-safety, privacy, security, monetization, ai-cost, ai-quality, accessibility, observability and more, each a repeatable review I can run on demand. Results land in [`docs/audits/`](docs/audits).

**Guardrails are code, not reminders.** When a rule kept being skipped, I stopped writing more rules and made a machine check:
- [`scripts/review_gate.ts`](scripts/review_gate.ts) — a `pre-push` hook blocks pushes that touch high-risk paths (payments, shared tokens, Edge responses) unless the commit carries `Reviewed-by: reviewer (PASS)` or an explicit, logged `Review-skip: <reason>`. It exists because one session shipped six PRs without review and the late review found a real hole. History has 353 `Reviewed-by` and 453 `Review-skip` trailers.
- [`scripts/demand_gate.ts`](scripts/demand_gate.ts) — blocks new feature folders unless [`docs/DEMAND-TESTS.md`](docs/DEMAND-TESTS.md) records a passed demand test ("market test before building").
- `scripts/branch_guard.ts` + Husky `pre-commit` (tests, docs-lint), and the same gates re-run in [CI](.github/workflows/ci.yml) so `--no-verify` cannot bypass them.
- `docs-lint` keeps `CLAUDE.md` under 300 lines.

**Evaluation.** 597 test files (6,379 `node:test` cases and 752 Vitest component tests), a deterministic book-corpus eval runner in [`littletale-evals/`](littletale-evals) (render locally, LLM only for scoring), golden cases in [`evals/golden/`](evals/golden), and content checkers (`npm run verify`: English word level, child-friendly Korean, chat shape, theme pipeline).

**Decisions are written down.** 72 ADRs in [`docs/decisions/`](docs/decisions), including ones that were later reversed. A short tour: [`docs/decisions.md`](docs/decisions.md). Repeated mistakes go to [`docs/DEV-LESSONS.md`](docs/DEV-LESSONS.md), not to AI memory, so every new session and clone sees them.

**Who did what.** 2,822 of 5,300 commits carry a `Co-Authored-By: Claude` trailer. I decided product, pricing and design, approved merges, and did what only a person can (real-device and child playtests, card payments, external consoles) — tracked in [`docs/PLAYTEST-QUEUE.md`](docs/PLAYTEST-QUEUE.md).

---

## 한국어 요약

**리틀테일**은 4~8세 아이가 AI 친구와 대화하며 자기만의 동화책을 직접 만드는 서비스입니다. [littletale.co.kr](https://littletale.co.kr)에서 실제로 운영 중이며 토스 결제가 붙어 있습니다. 2026년 3월 Lovable 템플릿으로 시작해 10월까지 혼자, 대부분 Claude Code로 만들었습니다.

- 이 저장소는 비공개 작업 저장소의 공개용 사본입니다. 커밋 이력(5,300개 이상)은 그대로 두고, 자택 주소·개인 전화번호·다른 사람 이메일·키는 모든 커밋에서 지웠습니다.
- Claude Code 활용: 작업 계약 `CLAUDE.md`, 판정 전용 에이전트 9개, 스킬 6개, 감사 명령 33개, 검수·수요 게이트(push 훅 + CI), 테스트 597개 파일, 결정 기록(ADR) 72개.
- 실행: `cp .env.example .env.local` → `npm ci` → `npm run dev`.

## License

No license file yet: all rights reserved until one is added.
