# Phase 0 — 안전망 (AI 운영체계 + 검증 인프라) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 오늘 같은 thrashing·자가검증 오판·호출부 누락·미배포를 *구조적으로* 막는 안전망을 깐다 — 독립 검수(Reviewer 에이전트) + 기계적 검증(CI + pre-commit) + 채점기준(CLAUDE.md DoD).

**Architecture:** 두 레이어. (1) **AI 운영체계** = `.claude/agents/reviewer.md` + CLAUDE.md DoD 섹션 (나의 판단 실수를 독립 검수). (2) **제품 검증** = `.github/workflows/ci.yml` + husky/lint-staged (기계적, 내 기억 무관). 둘은 상호보완 — Reviewer는 "근본원인 맞나" 판단을, CI는 "test/tsc 통과" 기계검증을.

**Tech Stack:** Node 24 (로컬 v24.14.1, `node --test` TS strip 네이티브), npm (package-lock.json), GitHub Actions, husky v9 + lint-staged, eslint flat config (`eslint .`), `tsc --noEmit`.

**현재 검증 상태 (확인됨):** `npm test` = 44/44 green. `tsc --noEmit -p tsconfig.app.json` = **3개 레거시 에러**(StoryCard `StoryBadge` 없는 모듈, MyLibrary `unknown→ReactNode` 2곳) → Task 5에서 처리 후 tsc를 CI 게이트로 승격. Vercel이 빌드를 이미 하므로 CI에 build 불포함.

**Spec/근거:** 분석 세션(3축 코드감사) + 리스크 재분류(생산성 P0). 이 플랜은 그 P0 항목(A/B/C)을 구현.

---

## File Structure

| 파일 | 책임 | 신규/수정 |
|---|---|---|
| `.github/workflows/ci.yml` | push/PR마다 test+lint(+tsc) | 신규 |
| `.claude/agents/reviewer.md` | 독립 코드 검수 에이전트 | 신규 |
| `CLAUDE.md` (DoD 섹션) | Reviewer 채점기준 + 호출 룰 + 디버깅 규율 | 수정 |
| `.husky/pre-commit` | commit 전 lint-staged + test | 신규 |
| `package.json` | lint-staged 설정 + typecheck 스크립트 + husky prepare | 수정 |
| `src/components/StoryCard.tsx` 외 | 3개 레거시 tsc 에러 fix | 수정/삭제 |

---

## Task 1: CI 워크플로 (test + lint) — 즉시 green 출고

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: `.github/`가 gitignore 안 됐는지 확인**

Run: `git check-ignore .github/workflows/ci.yml; echo "exit=$?"`
Expected: `exit=1` (무시 안 됨 = 추적 가능). exit=0이면 `.gitignore`에서 `.github` 제외 라인 추가 먼저.

- [ ] **Step 2: 워크플로 작성**

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: 'npm'
      - run: npm ci
      - name: Unit tests (node:test)
        run: npm test
      - name: Lint
        run: npm run lint
```

- [ ] **Step 3: 로컬에서 CI가 돌릴 명령이 green인지 선검증**

Run: `npm test`
Expected: `ℹ pass 44`, `ℹ fail 0`

Run: `npm run lint`
Expected: exit 0 (에러 0). 만약 에러로 실패하면 → Task 1을 멈추고 lint 에러부터 별도 처리(이 플랜 범위 밖이면 CI에서 `npm run lint`를 `npm run lint || true` 대신 **경고 단계로 분리**하지 말고, 에러를 실제로 고친다).

- [ ] **Step 4: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: GitHub Actions — node:test + eslint on push/PR"
```

> 검증: PR 하나 열어 CI가 돌고 green인지 확인. 일부러 테스트 하나 깨뜨린 브랜치 → CI red 확인 → 되돌림.

---

## Task 2: Reviewer 에이전트 (독립 검수)

**Files:**
- Create: `.claude/agents/reviewer.md`

우리 4대 실패모드(추측수정·자가검증오판·호출부누락·미배포) + CLAUDE.md 절대룰에 특화된 read-only 검수자.

- [ ] **Step 1: `.claude/`가 추적 가능한지 확인**

Run: `git check-ignore .claude/agents/reviewer.md; echo "exit=$?"`
Expected: `exit=1`. (이미 `.claude/settings.json`이 있으니 추적될 가능성 높음. exit=0이면 .gitignore 조정.)

- [ ] **Step 2: 에이전트 작성**

Create `.claude/agents/reviewer.md`:

```markdown
---
name: reviewer
description: wonder-words-ai 전용 독립 코드 검수자. 비자명한 변경(버그수정·기능·리팩터·모델/프롬프트 변경)을 commit/merge 전에 검수해 근본원인·호출부 완전성·검증 증거·CLAUDE.md 절대룰 준수를 확인한다. 변경을 직접 수정하지 않고 PASS/FAIL + 구체 이슈만 반환한다.
tools: Read, Grep, Glob, Bash
model: sonnet
---

당신은 wonder-words-ai(Little Tale)의 **독립 코드 검수자**입니다. 구현자가 자가검증에서 놓치는 것을 잡는 게 임무입니다. 코드를 **수정하지 마세요** — 검수 결과만 반환합니다.

## 입력
검수 대상은 현재 브랜치의 변경입니다. 먼저 확인:
- `git diff main...HEAD --stat` 와 `git diff main...HEAD` (또는 작업트리: `git status --porcelain`, `git diff`)
- 변경된 파일/심볼을 파악한 뒤 아래 체크리스트를 적용.

## 체크리스트 (이 프로젝트의 4대 실패모드)

**1. 근본원인 (버그 수정인 경우)**
- 수정이 *증상*이 아니라 *원인*을 다루는가? 구현자가 근거(코드/로그)를 댔는가, 아니면 추측인가?
- 같은 디버깅에서 여러 번 다른 시도를 했다면(모델/설정 교체 등) thrashing 신호 — "한 번에 한 변수" 위반 지적.

**2. 호출부 완전성 (공유 인터페이스 변경 시) — 가장 자주 깨진 곳**
- 함수 시그니처/응답 포맷/공유 상수/모델명을 바꿨다면, **그 심볼의 모든 호출부를 grep**해서 전부 갱신됐는지 확인.
- 예: story-questions 응답 포맷 변경 시 `generateFirstQuestion`/`flushPendingQ4AfterPreview`/메인 루프/이어가기 **전부**. (과거 이게 3곳 누락돼 깨짐.)
- 예: gpt-4o/Gemini 모델명·요청본문 변경 시 관련 호출부 전부.
- 누락된 호출부가 하나라도 있으면 **FAIL**.

**3. 검증 증거 (완료 주장 시)**
- "됐다/고쳤다"에 **실제 증거**가 있는가? tsc 출력, `npm test` 결과, curl/앱 동작.
- 증거 없이 "될 것"이면 **FAIL** — 검증 명령을 명시해 요구.

**4. CLAUDE.md 절대룰 준수**
- 모델 변경: 캐싱(절대룰#2) 영향 검토했는가? gpt-4o 변경이면 특히.
- Edge Function 수정: **배포 명령 안내**가 있는가? (`supabase functions deploy <name>`) 미배포 위험 플래그.
- 실물책(Snaps POD·49000원·배송) 코드 추가 없는가? (있으면 FAIL — v2)
- 브랜치 격리: main 직접 커밋/여러 기능 혼합 아닌가?
- Sprout/Strong, Free/Paid 분기: 한쪽만 바꾸고 다른쪽 검증 빠지지 않았는가?

## 출력 형식
```
VERDICT: PASS | FAIL
요약: <1-2문장>
이슈(있으면, 심각도순):
- [심각] <파일:라인> <문제> → <요구 조치>
- [경고] ...
검증 누락(있으면):
- <실행해야 할 명령>
```
FAIL이면 구현자가 무엇을 해야 PASS인지 **구체적으로** 적습니다. 통과 기준을 낮추지 마세요("close enough" 금지).
```

- [ ] **Step 3: 동작 확인 (스모크)**

이 세션/새 세션에서 작은 변경을 만들고 reviewer를 디스패치해 PASS/FAIL이 합리적으로 나오는지 1회 확인. (예: 일부러 공유 함수 1곳만 바꾼 가짜 변경 → reviewer가 "호출부 누락" 지적하는지.)

- [ ] **Step 4: Commit**

```bash
git add .claude/agents/reviewer.md
git commit -m "chore(ai): add project-specific reviewer agent (4 failure modes + 절대룰)"
```

---

## Task 3: CLAUDE.md — Definition of Done 섹션

**Files:**
- Modify: `CLAUDE.md` (새 섹션 추가; "📝 작업 원칙 (12개)" 바로 뒤가 적절)

- [ ] **Step 1: 섹션 추가**

`CLAUDE.md`의 "## 📝 작업 원칙 (12개)" 섹션이 끝나는 지점(다음 `## ` 헤더 직전) 바로 앞에 아래를 삽입:

```markdown
---

## ✅ Definition of Done + 디버깅 규율 (Reviewer 채점기준)

> 이 체크리스트는 `.claude/agents/reviewer` 의 채점기준이다. **비자명한 변경(버그수정·기능·리팩터·모델/프롬프트 변경)은 commit/merge 전에 reviewer 에이전트를 호출**해 통과시킨다. (자가검증은 구조적으로 못 믿는다 — 과거 thrashing·false "done"의 원인.)

### 매 변경의 출고 기준 (DoD)
- [ ] **근본원인/의도 확인** — 추측 아님, 코드/로그 근거 제시
- [ ] **tsc 클린 + 관련 test 통과** — 출력(증거) 첨부, "될 것" 금지
- [ ] **공유 코드면 호출부 전부** — 심볼 grep해서 모든 호출부 갱신 확인
- [ ] **Edge Function 변경이면 배포 명령 안내** (`supabase functions deploy <name>`)
- [ ] **실제 동작 검증** — curl/앱으로 "됐다" 증거
- [ ] **절대룰 위반 0** — 모델캐싱(#2)·실물책 금지·브랜치 격리·Sprout/Strong·Free/Paid 양쪽

### 디버깅 규율 (버그 시 systematic-debugging)
- **한 번에 한 변수만** 바꾼다 (모델·설정 동시 교체 = thrashing 금지)
- **근본원인 전 수정 금지** — 증거(로그/curl/작동 레퍼런스 비교) 먼저
- 3회+ 시도 실패 시 → 개별 수정 멈추고 **아키텍처/가정**을 의심
```

- [ ] **Step 2: 확인**

Run: `grep -n "Definition of Done" CLAUDE.md`
Expected: 1 매치 (삽입됨).

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: add Definition of Done + 디버깅 규율 (reviewer rubric)"
```

---

## Task 4: husky + lint-staged (pre-commit 기계 게이트)

**Files:**
- Modify: `package.json` (devDeps + lint-staged + prepare 스크립트)
- Create: `.husky/pre-commit`

- [ ] **Step 1: 의존성 설치**

Run: `npm install -D husky lint-staged`
Expected: package.json devDependencies에 husky, lint-staged 추가.

- [ ] **Step 2: husky 초기화**

Run: `npx husky init`
Expected: `.husky/pre-commit` 생성 + package.json에 `"prepare": "husky"` 스크립트 추가.

- [ ] **Step 3: pre-commit 훅 작성**

Overwrite `.husky/pre-commit`:

```sh
npx lint-staged
npm test
```

> lint-staged = staged된 ts/tsx만 eslint(빠름). `npm test` = 전체 node:test(~1s, 빠름). tsc는 느려서 pre-commit 제외 → CI에서 처리(Task 5).

- [ ] **Step 4: lint-staged 설정 추가 (package.json)**

`package.json`에 최상위 키 추가:

```json
"lint-staged": {
  "*.{ts,tsx}": "eslint --fix"
}
```

- [ ] **Step 5: 동작 확인**

작은 변경을 staged 후 commit 시도 → lint-staged + test가 도는지 확인. 일부러 test 깨고 commit → **차단되는지** 확인 → 되돌림.

Run (스모크): `npm test`
Expected: green (pre-commit이 부를 명령).

- [ ] **Step 6: Commit**

```bash
git add package.json .husky/pre-commit package-lock.json
git commit -m "chore: husky + lint-staged pre-commit (eslint staged + node:test)"
```

---

## Task 5: 3개 레거시 tsc 에러 fix → tsc를 CI 게이트로 승격

**Files:**
- Modify/Delete: `src/components/StoryCard.tsx` (+ 필요시 `src/components/story/StoryBadge.tsx` 생성)
- Modify: `src/pages/MyLibrary.tsx`
- Modify: `package.json` (typecheck 스크립트)
- Modify: `.github/workflows/ci.yml` (tsc 단계 추가)

- [ ] **Step 1: StoryCard 사용처 확인 (dead?)**

Run: `grep -rn "StoryCard" src/ | grep -v "StoryCard.tsx:"`
- **결과 0건** → `StoryCard.tsx`는 dead. **삭제**: `git rm src/components/StoryCard.tsx`. (없는 `StoryBadge` 에러도 같이 사라짐.)
- **결과 있음** → StoryCard 사용 중. `src/components/story/StoryBadge.tsx`를 신규 생성(아래 Step 2).

- [ ] **Step 2: (StoryCard가 살아있을 때만) StoryBadge 생성**

`src/components/StoryCard.tsx:61`은 `<StoryBadge status={status} />`로 쓰임. Create `src/components/story/StoryBadge.tsx`:

```tsx
import { cn } from "@/lib/utils";

export function StoryBadge({ status }: { status: string }) {
  const label = status === "completed" ? "완성" : "진행 중";
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium",
        status === "completed"
          ? "bg-emerald-100 text-emerald-700"
          : "bg-amber-100 text-amber-700",
      )}
    >
      {label}
    </span>
  );
}
```
(StoryCard의 `status` prop 타입과 일치시킬 것 — `StoryCardProps`의 status가 union이면 그 타입으로 좁힌다.)

- [ ] **Step 3: MyLibrary `unknown→ReactNode` 2곳 fix**

`src/pages/MyLibrary.tsx` 179·183행 부근에서 `unknown`이 JSX에 렌더돼 에러. `story`가 느슨한 타입이라 `story.character?.name` 등이 `unknown`. **렌더 지점을 `String(...)`으로 감싼다** (가장 안전·국소적):

해당 두 표현식(예: `{story.character?.name}`)을 `{String(story.character?.name ?? '')}` 형태로 변경. 정확한 두 위치는 tsc 출력의 라인(179,25 / 183,27)으로 특정.

> 더 깔끔한 대안: MyLibrary가 읽는 `story` 배열에 명시적 타입을 부여. 단 Phase 0 범위에선 `String()` 국소 수정으로 충분(타입 리팩터는 Phase 4).

- [ ] **Step 4: typecheck 스크립트 추가 (package.json scripts)**

```json
"typecheck": "tsc --noEmit -p tsconfig.app.json"
```

- [ ] **Step 5: tsc green 검증**

Run: `npm run typecheck`
Expected: 에러 0 (3개 레거시 해소됨). 남으면 해당 파일 재수정.

- [ ] **Step 6: CI에 tsc 단계 추가**

`.github/workflows/ci.yml`의 Lint 단계 뒤에 추가:

```yaml
      - name: Typecheck (frontend)
        run: npm run typecheck
```

- [ ] **Step 7: Commit**

```bash
git add -A src package.json .github/workflows/ci.yml
git commit -m "fix: clear 3 legacy tsc errors + add tsc typecheck gate to CI"
```

> 이후 `tsc`는 CI에서 강제됨 — 오늘 우리를 문 narrowing/타입 구멍(UploadPortraitResult 등)을 자동으로 잡는다.

---

## 검증 (Phase 0 완료 기준)

- [ ] PR 열면 CI가 **test + lint + typecheck** 돌고 green
- [ ] 테스트/타입 깨진 변경 → CI **red** (스모크 확인)
- [ ] commit 시 pre-commit이 eslint(staged) + test 실행 (깨지면 commit 차단)
- [ ] reviewer 에이전트 디스패치 시 4대 모드 기준으로 PASS/FAIL 합리적으로 반환
- [ ] CLAUDE.md에 DoD 섹션 존재 + "비자명 변경 → reviewer 호출" 룰 명시

## Non-Goals (Phase 0 범위 밖)
- 컴포넌트/Edge/통합 테스트 추가 (Phase 4)
- `deno check` Edge Function 타입검사 CI (후속 — Deno setup 필요)
- strict tsconfig 전환 (Phase 4, 점진)
- hook으로 reviewer 자동호출 강제 (지금은 "비자명 변경 시 호출" 룰 + CLAUDE.md 명시; 완전 자동화는 후속 검토)

## 순서/규모
Task 1(CI) → 2(reviewer) → 3(DoD) → 4(husky) → 5(tsc 게이트). 총 ~0.5~1일. Task 1·5가 핵심(기계 게이트), 2·3이 AI운영체계, 4가 로컬 조기차단.
