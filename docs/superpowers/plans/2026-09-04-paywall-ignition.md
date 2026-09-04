# Q3 페이월 · 로그인 벽 — 통합 점화 플랜

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 플래그 뒤에 잠들어 있는 두 기능(ADR-0049 Q3 페이월 · ADR-0053 로그인 벽 이동)을 **한 배포 창에서 함께 켠다.**

**Architecture:** 두 기능은 플래그 한 쌍(`VITE_CHAT_PAYWALL_Q3` 프런트 · `CHAT_PAYWALL_Q3` Edge)을 공유한다. 코드는 이미 머지·배포돼 있고 이 플랜은 **점화 절차**다 — 남은 문구를 확정하고, 리허설로 전 경로를 실측하고, 프로덕션에서 켜고, 롤백 가능 상태를 확인한다.

**Tech Stack:** Supabase Edge(Deno) · React 18 + TS(Vite) · Vercel(프런트) · vitest / node:test

**Spec:** `docs/superpowers/specs/2026-08-30-chat-paywall-q3.md`(0049) + `docs/superpowers/specs/2026-09-03-login-at-paywall.md`(0053) — **둘 다** 읽는다.

## Global Constraints

- **플래그 OFF는 끝까지 현행과 동일.** Phase 4 전까지 라이브가 바뀌면 안 된다.
- **두 플래그는 한 창에서 함께 켠다.** 한쪽만 켜면 ⑴문구 ON·게이트 OFF = 심사 대상 페이지에 거짓 제공기간 ⑵게이트 ON·문구 OFF = 약관 8조②의 회사귀책 한정 소실. 근거 = 0049 스펙 §2.5 표.
- **로그인 벽 제거는 `frontFlag AND serverGateOn`**(fail-closed, `isWallLifted`). 이 불변식을 깨지 않는다.
- **신규 부모 대상 문구를 짓지 않는다** — 편집장 확정본만 쓴다. 미확정은 `_PENDING_EDITOR` 접미사로 남긴다.
- 403만 쓴다(402 = "AI 크레딧 부족" 점유).
- 브랜치 `feat/paywall-ignition`. main 직접 커밋·본인 머지 금지.
- 검증 = `npm run verify`.

## 실측 기준선 (2026-09-04, `a8eeb4d2`)

| 항목 | 실측값 |
|---|---|
| 서버 플래그 `CHAT_PAYWALL_Q3` | **미설정**(= OFF) — `supabase secrets list` 확인 |
| L6 이미지 레이트리밋 override | **없음** — `IMG_CHAR_RL_*` 시크릿 0건. **조치 불필요** |
| 점화 시 재배포 대상 | **5종** — chat-summary-titles · generate-story-pages · story-hints · story-questions · track-funnel |
| `_PENDING_EDITOR` 문자열 | **5종**(`paywallCopy.ts`) |
| ADR-0053 신규 사용자 문구 | **2종** — "잠시만요…"(세션 해석 중) · "로그인하고 이어서 만들기" |

> ⚠️ 재배포 대상이 8/31의 6종에서 **5종으로 줄었다**(`generate-tts` 이탈). Phase 2에서 **다시 잰다** — 목록을 여기서 베끼지 않는다.

---

## Phase 0 — 하나의 체크리스트 (문서만)

**목표:** 켜는 사람이 **문서 하나만** 읽으면 되게 한다. 지금은 「켤 때」 항목이 두 플랜에 흩어져 있어, 하나만 읽으면 절반을 빠뜨린다.

**성공기준**
1. 점화 항목이 **한 파일**에 모인다. 두 원본 플랜은 그 파일을 가리키기만 한다
2. 항목마다 **누가 하는가**(AI / 사람)와 **무엇으로 확인하는가**가 적혀 있다
3. L6는 실측 결과(override 없음)로 **닫힌 상태**로 기록된다 — 다시 조사하지 않게
4. 사람 몫이 `docs/PLAYTEST-QUEUE.md`에 절차까지 함께 들어간다
5. `npm run docs-lint` 통과

**멈춰도 안전한 이유:** 문서만. 코드 0줄.

### Task 1: 통합 점화 체크리스트

**Files:**
- Create: `docs/superpowers/plans/2026-09-04-paywall-ignition-checklist.md`
- Modify: `docs/superpowers/plans/2026-08-30-chat-paywall-q3.md`(「플래그를 켤 때」 절 → 포인터로 교체)
- Modify: `docs/superpowers/plans/2026-09-03-login-at-paywall.md`(L1~L7 표 → 포인터로 교체)
- Modify: `docs/PLAYTEST-QUEUE.md`(사람 몫 1건 추가)

- [ ] **Step 1: 두 원본에서 항목을 뽑아 표로 합친다**

원본 = 0049 플랜의 「플래그를 켤 때」 절 + 0053 플랜의 `L1`~`L7` 표(`:533-539`).
**항목을 지어내지 않는다** — 두 원본에 있는 것만 옮기고, 출처를 각 행에 남긴다.

합친 표의 열: `# | 항목 | 누가 | 확인법 | 출처`

- [ ] **Step 2: L6를 닫힌 상태로 기록한다**

실측했다: `supabase secrets list --project-ref your-project-ref`에 `IMG_CHAR_RL_IP_WINDOW_MAX`·`IMG_CHAR_RL_SUBJECT_MAX`가 **없다.** override가 걸려 있지 않으므로 Phase 2가 고친 코드 기본값이 그대로 이긴다.
→ `✅ 확인 완료(2026-09-04) — override 없음. 조치 불필요.`로 적고, **재조사하지 말 것**을 한 줄로 남긴다.

- [ ] **Step 3: 사람 몫을 PLAYTEST-QUEUE로 옮긴다**

L5(실기기 카카오 왕복)는 사람만 할 수 있다. `docs/PLAYTEST-QUEUE.md`에 **절차까지** 넣는다:
기기·경로(캐릭터 → Q1~Q3 → 페이월 → 카카오 로그인 → 챗 복귀)·성공 판정(로그인 후 **그 자리로** 돌아오는가, Q1로 튕기지 않는가)·실패 시 남길 것(스크린샷·기기·OS).

- [ ] **Step 4: 두 원본 플랜을 포인터로 바꾼다**

각 원본의 해당 절을 지우고 `→ 정본: docs/superpowers/plans/2026-09-04-paywall-ignition-checklist.md` 한 줄로 대체한다. **두 곳에 같은 목록이 살아 있으면 안 된다** — 어긋나는 순간 어느 쪽이 참인지 알 수 없다.

- [ ] **Step 5: 검증 + 커밋**

```bash
npm run docs-lint
git add docs/superpowers/plans/ docs/PLAYTEST-QUEUE.md
git commit -m "docs(점화): 두 체크리스트를 하나로 — 0049·0053 항목 병합 + L6 닫음"
```

---

## Phase 1 — 문구 확정 (편집장 판정 대기)

**목표:** 플래그를 켜는 순간 **부모가 읽는 모든 문장이 참**이 되게 한다.

🔴 **이 페이즈는 편집장 회신 없이 시작하지 않는다.** 신규 부모 대상 문구를 지어내는 순간 이 플랜의 Global Constraint를 어긴다.

**성공기준**
1. 플래그 OFF에서 렌더가 merge-base와 **문자 단위 동일**(테스트로 고정)
2. 플래그 ON에서 «결제 즉시 완성본 인도»를 주장하는 문장 **0건** — 결제 시트 제목·설명·가치목록·제공기간·CTA 전수
3. `_PENDING_EDITOR` 접미사 **0개** 남음
4. ADR-0053의 신규 문구 2종("잠시만요…"·"로그인하고 이어서 만들기")도 확정 상태
5. 초상 배치 판정이 코드에 반영되고, 아바타·말풍선 금지 계약 테스트가 계속 통과
6. `npm run verify` 통과

**멈춰도 안전한 이유:** 전부 플래그 뒤. OFF 렌더가 불변임을 테스트가 잠근다.

### Task 2: 결제 시트 문구 화면별 분기

**Files:**
- Modify: `src/components/CheckoutSheet.tsx`(DialogTitle · DialogDescription)
- Modify: `src/lib/checkoutProduct.ts`(`CHECKOUT_VALUE_STACK`) — ⚠️ **정정(Fix round 1,
  2026-09-04)**: 이전 판은 `CHECKOUT_VALUE_LINE`이라 적었는데 틀렸다. "전체 공개"가 든 것은
  `CHECKOUT_VALUE_STACK`(`:152`)이고, `CHECKOUT_VALUE_LINE`(`:238`)은 "목소리 N종 낭독 · 링크
  공유 · 한 번 결제로 끝"이라 이 문제와 무관하다.
- Test: `src/lib/checkoutCopySplit.test.ts`(신규)

**Interfaces:**
- Consumes: `isChatPaywallCopyEnabled()` from `@/lib/chatPaywallFlag`
- Produces: 화면별 상수 2쌍 — 레거시(미리보기)는 **무조건** 현행 문장, 챗 페이월은 ON 문장

- [ ] **Step 1: 편집장 확정본을 상수로 옮긴다**

`paywallCopy.ts`의 CTA 분리와 **같은 패턴**을 쓴다: 레거시 화면은 플래그와 무관하게 현행 문장, `ChatPaywall` 경유만 새 문장.
이유는 0049 플랜 라운드 4의 근거 그대로 — 레거시 미리보기 화면은 **결제 즉시 완성본을 인도**하므로 현행 문장이 참이다.

- [ ] **Step 2: OFF 동결 테스트를 먼저 쓴다**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";

/** 🔴 심사 대상 문장이다. OFF에서 이 값이 바뀌면 라이브가 바뀐 것이다. */
test("플래그 OFF에서 결제 시트 문구가 현행과 동일하다", async () => {
  const mod = await import("./checkoutProduct.ts");
  assert.equal(mod.CHECKOUT_VALUE_STACK.some((line) => line.includes("전체 공개")), true);
});
```

- [ ] **Step 3: 실패 확인 → 구현 → 통과 확인**

```bash
node --test src/lib/checkoutCopySplit.test.ts
```

- [ ] **Step 4: 커밋**

```bash
git add src/components/CheckoutSheet.tsx src/lib/checkoutProduct.ts src/lib/checkoutCopySplit.test.ts
git commit -m "content(점화): 결제 시트 문구를 화면별로 — 레거시는 현행, 챗 페이월은 진행 반영"
```

### Task 3: 대기 문구 확정 + 초상 배치

**Files:**
- Modify: `src/lib/paywallCopy.ts`(`_PENDING_EDITOR` 5종 → 확정명)
- Modify: `src/components/ChatPaywall.tsx`(초상 배치 · 신규 문구 2종)
- Test: `src/components/ChatPaywall.test.tsx`

- [ ] **Step 1: `_PENDING_EDITOR` 접미사를 걷어낸다**

편집장 확정본으로 값을 바꾸고 **상수명에서 `_PENDING_EDITOR`를 뗀다.** 호출부(`StoryStudio.tsx`·`ChatPaywall.tsx`)를 함께 고친다.

- [ ] **Step 2: 접미사 잔존 0건을 테스트로 잠근다**

```ts
test("점화 후 편집장 대기 문구가 남아 있지 않다", () => {
  const src = readFileSync("src/lib/paywallCopy.ts", "utf8");
  assert.doesNotMatch(src, /_PENDING_EDITOR/, "대기 접미사가 남았다 — 켜면 안 된다");
});
```

- [ ] **Step 3: 초상 배치를 판정대로 바꾼다**

계약은 유지한다 — 아바타 컴포넌트 금지 · 말풍선 비대칭 radius 금지 · 아이 호칭 금지. 기존 테스트가 그것을 강제하므로 **그 테스트를 고치지 않는다.**

- [ ] **Step 4: 검증 + 커밋**

```bash
npx vitest run src/components/ChatPaywall.test.tsx && npm run verify
git commit -am "content(점화): 대기 문구 5종 확정 + 초상 배치 (편집장 판정)"
```

---

## Phase 2 — 점화 선행조건

**목표:** 켜는 순간 함께 움직여야 하는 것들을 **미리 준비**한다.

**성공기준**
1. ~~`LEGAL_VERSION`이 점화 커밋에서 한 번만 범프된다~~ → 🔴 **정정(Fix round 1,
   2026-09-04, Task 4 구현 세션)**: 이 기준 자체가 폐기됐다. "점화 커밋에서 범프"는
   main 자동배포 때문에 성립할 수 없어(위 Phase 4 전제 조건 참고), 대신 `LEGAL_VERSION`·
   `LEGAL_EFFECTIVE_DATE`를 본문과 같은 플래그로 분기하는 **함수**로 바꿨다 — 범프라는
   행위 자체가 없어지고, 점화 당일엔 자리표시자 리터럴 두 줄만 실제 날짜로 바꾼다(그
   교체 자체도 저장 경로엔 즉시 반영되지 않는다 — `legalConsent.ts`의 단조성 가드가
   "이미 더 나중 버전에 동의한 기록"을 보호하므로, 값이 바뀌어도 기존에 기록된 더 강한
   동의를 덮어쓰지 않는다). 새 성공기준: **OFF에서 두 값이 문자 단위로 동일함**을
   `legalVersionIgnition.test.ts`가, **저장된 동의가 절대 역행하지 않음**을
   `legalConsentMonotonic.test.tsx`가 잠근다. ⚠️ **보강(Fix round 7)**: 이 기준이 «점화 당일 코드 조치가 없다»로 읽히면 안 된다 — 리터럴 두 줄 교체는 남아 있고 그건 **커밋·PR·사람 머지**를 거친다(체크리스트 그룹 3 #8).
2. 재배포 대상이 **`edge_deps.ts` 실행 결과**로 확정된다 — 이 문서의 5종을 베끼지 않는다
3. 롤백 절차가 **한 줄 명령**으로 적혀 있고, 롤백이 비대칭이 되는 시점(첫 결제)이 명시된다
4. `npm run verify` 통과

### Task 4: LEGAL_VERSION + 배포 목록 확정

**Files:**
- Modify: `src/lib/legalVersion.ts`
- Modify: `docs/superpowers/plans/2026-09-04-paywall-ignition-checklist.md`

- [x] **Step 1: 범프 사유를 확인한다 — 🔴 정정(2026-09-04, 이 Task 실행 세션): "지금 범프"가 아니라 "같은 플래그로 분기"로 결론남**

`legalVersion.ts`의 범프 목록에 «환불 조건 변경»이 있다. 0049가 약관 8조② 첫 항목을 **회사 귀책으로 한정**(사용자에게 불리) 하므로 해당한다.

이 Step은 원래 "시행일을 점화일로 적는다"(=지금 상수를 올린다)였는데, 이 문서를 쓴 세션과 별개로 **먼저 내려진 판단이 정반대**였다 — "점화(플래그를 켜는) 커밋에서만 올려야 한다. 지금 올리면 아직 아무도 못 보는 약관에 시행일을 미리 찍는 꼴". 둘이 부딪혀서, 실행 세션이 코드로 내려가 결론을 냈다: 이 저장소는 main 머지 즉시 Vercel이 **플래그와 무관하게** 자동 배포하므로, 지금 상수를 올리면 `/terms`가 옛 문안(플래그 OFF)인 채로 `hasAgreedToCurrentTerms()`만 재동의를 요구하는 사고가 난다 — 나중 판단(이 Step)이 틀렸다.

그렇다고 "점화 당일 별도 커밋"으로 그대로 미루는 것도 흠이 있었다 — 점화 체크리스트 그룹 4가 Phase 4를 환경변수·시크릿 전환 위주로 설계해 뒀는데, 거기에 코드 배포 단계를 새로 끼워 넣으면 이미 예민한 순서(문구 먼저 → 게이트 나중)에 타이밍 변수가 하나 더 생긴다.

🔴 **정정(Fix round 7, 2026-09-04 — 독립 검수 2건).** 위 문장의 괄호가 원래 "(새 git 커밋 없이)"였는데 **그건 성립할 수 없다.** 자리표시자 리터럴 두 줄을 실제 날짜로 바꾸는 것은 소스 변경이고, **Vercel은 git에서 빌드한다** — 커밋 없이 프로덕션 번들에 넣는 경로가 없다. 플래그-분기 설계가 실제로 없앤 것은 «커밋»이 아니라 «문안과 시행일이 서로 다른 순간에 바뀔 위험»이다. 절차 정본 = 체크리스트 그룹 3 #8.

**실제로 한 일**: `LEGAL_VERSION`·`LEGAL_EFFECTIVE_DATE`를 상수에서 `isChatPaywallCopyEnabled()`로 분기하는 **함수**로 바꿨다 — `/terms` 본문과 같은 스위치라 문안·시행일이 항상 같은 순간에 바뀐다. ⚠️ **정정(Fix round 7)**: 이 자리엔 "점화 당일 새 커밋이 필요 없다"가 붙어 있었는데 **틀렸다** — 리터럴 교체에는 커밋·PR·사람 머지가 필요하다(바로 위 정정 문단). ON 분기의 실제 날짜는 지금 지어내지 않았다(점화가 언제일지 이 시점엔 모른다) — 자리표시자(`PENDING_IGNITION_DATE`)를 넣고, 점화 당일 그 리터럴 두 줄만 바꾸도록 체크리스트 그룹 3 #8에 못박았다. 이유 전문·대가(틀렸을 때 무슨 일이 나는지)는 `src/lib/legalVersion.ts` 상단 주석, 가드 테스트는 `src/lib/legalVersionIgnition.test.ts`.

- [x] **Step 2: 배포 대상을 다시 잰다**

```bash
node scripts/edge_deps.ts \
  supabase/functions/_shared/chatPaywallGate.ts \
  supabase/functions/_shared/featureFlags.ts \
  supabase/functions/_shared/clientFunnelStages.ts \
  supabase/functions/story-questions/index.ts
```
출력을 체크리스트에 **그대로** 붙인다. 8/31에 6종이던 것이 9/04에 5종이 됐다 — 목록은 시간이 지나면 틀린다.

**2026-09-04 재실행 결과(이 Task 세션)**: `chat-summary-titles` · `generate-story-pages` · `story-hints` · `story-questions` · `track-funnel` (5종, 9/04 최초 실측과 동일값). 체크리스트 그룹 4 #11에 그대로 붙였다 — 그래도 점화 당일 재측정 지시는 유지한다(같은 값이 나온 것은 우연이지 보장이 아니다).

- [x] **Step 3: 커밋**

실제 커밋 메시지는 위 계획 문구("범프")와 다르다 — Step 1에서 정정된 대로 범프가 아니라
플래그-분기 함수로 바꿨기 때문(이후 CRITICAL 리뷰 수정이 추가 커밋으로 이어졌고, 리베이스로 SHA가 바뀌었다 — 정확한 커밋은 `git log`가 진실이다).
당초 계획한 아래 명령은 실행하지 않았다 — 실제 커밋 이력이 진실이다(`git log`).

---

## Phase 3 — 리허설 (로컬, 두 플래그 ON)

**목표:** 프로덕션에서 처음 보는 일이 없게 한다. **여기서 못 본 것은 라이브에서 본다.**

**성공기준** — 두 스펙의 기준을 합쳐 전수
1. **비로그인**으로 Q1~Q3 완주, 리빌 편지에 초상이 뜬다 (0053 S2)
2. Q4 요청은 **로그인 여부와 무관하게 403** (0053 S4 · curl)
3. 페이월 → 로그인 → **챗 그 자리로 복귀** (0053 S5)
4. 저장 성공 전에는 **결제 시트가 열리지 않는다** (0053 S6)
5. 부모 게이트 오답이면 결제 버튼이 **DOM에 없다** (0049)
6. 새로고침해도 페이월 유지, 오프라인에서 폴백 카드로 진행되지 않는다 (0049)
7. 결제 완료 → **새로고침 없이** Q4가 이어진다 (0049)
8. **프런트 ON + Edge OFF에서 로그인 벽이 유지된다** (0053 S11)
9. 두 플래그를 끄면 전부 현행 동작 (0049·0053 S1)
10. 무료 구간에서 굽는 유료 이미지는 **주인공 초상 1장뿐** (0053 S10 · DevTools 호출 수)

**멈춰도 안전한 이유:** 로컬 전용. 프로덕션 무변경.

### Task 5: 리허설 수행과 증거 수집

**Files:**
- Create: `docs/superpowers/plans/2026-09-04-ignition-rehearsal.md`(결과 기록)

- [ ] **Step 1: 로컬에서 두 플래그를 켠다**

프런트는 `.env`에 `VITE_CHAT_PAYWALL_Q3=on`. Edge 게이트는 로컬 Supabase가 없으면 **curl로 프로덕션 함수를 직접 치지 않는다**(프로덕션 상태를 바꾸지 않으므로 안전하지만, 게이트 ON 상태는 재현 불가). 재현 불가한 축은 **재현 불가라고 적는다** — 통과했다고 적지 않는다.

- [ ] **Step 2: 성공기준 1~10을 하나씩 확인하고 증거를 남긴다**

각 항목에 `✅ 통과(증거)` / `🔴 실패(증상)` / `⚠️ 재현 불가(이유)` 셋 중 하나. 스크린샷은 워크트리에 저장하고 경로를 적는다.

- [ ] **Step 3: 실패가 있으면 여기서 멈춘다**

Phase 4로 넘어가지 않는다. 실패는 수정 → 재리허설.

- [ ] **Step 4: 커밋**

```bash
git add docs/superpowers/plans/2026-09-04-ignition-rehearsal.md
git commit -m "docs(점화): 리허설 결과 — 성공기준 10건 판정"
```

---

## 🧑 사람 게이트 — 여기서 AI가 멈춘다

**L5: 실기기 카카오 로그인 왕복.** 0053 문서가 «H4의 유일한 미검증 축»이라 적었다.
절차는 `docs/PLAYTEST-QUEUE.md`(Phase 0에서 등재). **편집장 통과 없이 Phase 4로 가지 않는다.**

---

## Phase 4 — 점화 (프로덕션)

**목표:** 두 플래그를 한 창에서 켜고, 켜진 것을 **동작으로** 확인하고, 롤백 가능 상태를 유지한다.

🔴 **이 페이즈는 라이브를 바꾼다. 착수 직전 편집장의 «지금 켜라» 승인을 다시 받는다** — 플랜 승인이 점화 승인이 아니다.

> 🔴 **순서의 권위는 이 문서가 아니다 — [`2026-09-04-paywall-ignition-checklist.md`](2026-09-04-paywall-ignition-checklist.md)** (그룹 3 #8 · 그룹 4 #11~#14 · 「🔙 롤백」)**가 정본이다.**
> 이 문단은 지어낸 규칙이 아니라 **실제로 난 사고를 막는 장치**다: Fix round 1이 체크리스트에서
> 켜는 순서를 반전시켰는데(«Edge 먼저»는 옛 카피가 뜬 화면에서 부모가 진짜로 ₩9,900을 낸다),
> 이 플랜의 `:109`·`:130`·`:188`만 따라 정정되고 **아래 Phase 4는 옛 순서인 채로 남아 있었다.**
> 하필 체크리스트 11번 행이 `edge_deps` 명령을 가지러 운영자를 **이 문서로 보낸다** — 켜는
> 한복판에 틀린 순서를 펴 놓는 셈이었다(2026-09-04 독립 검수 2건이 동시에 지목).
> 아래 Task 6은 그 정정을 반영했지만, **두 문서가 또 갈라지면 체크리스트를 따른다.**

🔴 **전제 조건 — 이 점화는 런칭 전에만 값싸다(편집장 판정, 2026-09-04).** 8조②를 회사 귀책으로 좁히는 것은 이용자에게 불리한 개정이라 약관 3조가 "30일 전 공지 + 재동의"를 요구하는데, 이 저장소엔 그 공지를 게시할 실제 수단이 없다(배너·이메일 발송 함수 0건). 지금은 문제가 안 된다 — `profiles` 8행·`payment_status='paid'` 2행이 **전부 편집장 본인의 테스트 계정**(결제대행사 등록용 `person8@example.com` 포함)이라 약관 3조가 지키려는 "이용자"가 0명이기 때문이다. **이 면제는 외부 유저가 0인 동안만 유효하다** — 런칭 후 실제 이용자 한 명이라도 현재 약관에 동의한 순간, 이 조건이 없어지고 30일 공지(그리고 그걸 게시할 수단부터 신규 구축)가 하드 게이트로 돌아온다. 그러므로 **점화는 런칭 전에 끝내는 쪽이 비용이 0에 가깝다** — 상세 판정·재확인 쿼리는 정본 체크리스트 그룹 3 #10.

**성공기준**
1. 프런트 재배포와 Edge 시크릿 설정이 **같은 작업 창**에서, **프런트 먼저** 끝난다
2. 켠 뒤 육안 대조 3곳 — `/product` · 결제 시트 · `/terms` 8조가 **모두 새 모델**을 서술
3. 라이브 챗에서 Q1~Q3 진행 · Q4에서 페이월 · 부모 게이트 동작
4. 미결제 Q4가 **403**임을 curl로 실측
5. 롤백이 **한 줄로** 가능함을 확인(실행하지는 않음)
6. 퍼널 새 스테이지가 서버에 **수용**된다(400 아님)
7. 🔴 **배포된 번들에 `PENDING_IGNITION_DATE`가 0건**이고, 그 번들이 **ON으로 빌드된 것**임이
   마커로 확인된다(아래 Step 1 ②·③ · 체크리스트 그룹 3 #8 · 그룹 5 #15)

### Task 6: 점화와 라이브 실측

- [ ] **Step 1: 배포 (한 창에서, 순서 고정 — 🔴 정정 2026-09-04)**

> 🔴 **이 Step은 순서가 반대로 적혀 있었다(Fix round 1이 체크리스트만 고치고 여기를 놓쳤다).**
> 옛 판은 ①Edge 재배포 → ②`secrets set` → ③프런트였다. 그 순서는 시크릿을 켠 순간부터
> Vercel 빌드가 끝날 때까지 몇 분 동안, **구 카피**("결제와 동시에 전체 동화책이 열려요")가
> 뜬 결제 시트에서 부모가 **실제로 ₩9,900을 낸다** — 책은 한 줄도 안 써졌다.
> 근거·반증 전문 = 체크리스트 그룹 4 #14.

**① 코드 조치 — 자리표시자를 실제 날짜로 (커밋·PR·사람 머지가 필요하다)**

🔴 **이 저장소의 여러 문서가 "Phase 4는 새 커밋이 필요 없다"고 적었는데 그건 틀렸다.**
`legalVersion.ts`의 `LEGAL_VERSION_Q3`·`LEGAL_EFFECTIVE_DATE_Q3` 두 리터럴을 그날 날짜로
바꾸는 것은 **소스 변경**이고, **Vercel은 git에서 빌드한다** — 커밋 없이 프로덕션 번들에
넣는 경로는 없다. 절차·차단 게이트 전문은 체크리스트 **그룹 3 #8**. 요약:

```
리터럴 2줄 교체 → 브랜치 → PR → 🧑 사람이 머지(자기 머지 금지, 절대룰 #9)
  → Vercel 배포 READY 대기 → 배포된 번들 검증(아래 ③) → 그다음에만 ④
```

**② 프런트 스위치 — Vercel `VITE_CHAT_PAYWALL_Q3` ON + 재배포**

⚠️ `VITE_`는 **번들에 박힌다** — 환경변수만 바꾸고 재배포하지 않으면 안 켜진다.
①의 머지 배포와 ②를 한 배포로 합쳐도 된다(환경변수를 먼저 등록해 두면 그 빌드가 ON으로
구워진다). 어느 쪽이든 **③을 통과하기 전에는 ④로 가지 않는다.**

**③ 배포된 번들 검증 — 🔴 이걸 통과해야 다음 줄로 간다**

명령은 여기 복제하지 않는다(드리프트) — **정본 = 체크리스트 「🔬 번들 판별 2줄」 절**
(그룹 5 표 바로 아래). 🔴 **정정(Fix round 8, 2026-09-05)** — 이전 판은 여기서도 3마커
표를 그대로 복제하고 있었는데, 그 ①(ON 마커)이 `VITE_COMPANION_CHAT`(프로덕션에서 이미
켜져 있다)과 같은 관용구를 써서 우리 플래그와 무관하게 설 수 있었다 — 뺐다. 두 값의
기대치만 옮겨 적는다:

| | 기대 | 아니면 |
|---|---|---|
| ① 인라인된 이름 마커(`VITE_CHAT_PAYWALL_Q3)??""`) | **0** | 프런트가 아직 OFF로 빌드돼 있거나 옛 번들을 보고 있다 — Vercel 환경변수·READY 상태를 확인. Edge 시크릿을 켜지 않는다 |
| ② `PENDING_IGNITION_DATE` | **0** | ①(리터럴 교체)이 배포에 안 실렸다 — **점화 중단** |

🔴 **"번들에서 ON 문장을 grep한다"는 예전 방법은 거짓 통과한다** — Vite는 꺼진 분기를
tree-shake하지 않아 ON 문구도 `PENDING_IGNITION_DATE`도 **OFF 번들에 그대로 있다**
(2026-09-04 두 방향 빌드로 실측). 왜 이 마커여야 하는지·재현법은 그 절에 있다.

**④ Edge — 재배포 후 마지막 스위치**

```bash
# ④-1 Edge 재배포 (시크릿이 아직 꺼져 있으니 무해한 준비 작업)
node scripts/edge_deps.ts \
  supabase/functions/_shared/chatPaywallGate.ts \
  supabase/functions/_shared/featureFlags.ts \
  supabase/functions/_shared/clientFunnelStages.ts \
  supabase/functions/story-questions/index.ts     # 목록을 그날 다시 잰다 — 베끼지 않는다
supabase functions deploy <출력된 각각> --project-ref your-project-ref

# ④-2 마지막 스위치 — 여기서 처음으로 돈이 걸린다
supabase secrets set CHAT_PAYWALL_Q3=on --project-ref your-project-ref
```

- [ ] **Step 2: 라이브 실측 (성공기준 2~6)**

```bash
# 미결제 Q4 → 403
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  "https://your-project-ref.supabase.co/functions/v1/story-questions" \
  -H "Content-Type: application/json" -H "apikey: $KEY" \
  -d '{"previousAnswers":[…],"currentQuestionNumber":4,"character":{"name":"토끼"},"storyTheme":"adventure"}'
# 기대: 403
```

- [ ] **Step 3: 롤백 절차를 확인하고 기록한다**

```bash
supabase secrets unset CHAT_PAYWALL_Q3 --project-ref your-project-ref   # 게이트
# + Vercel VITE_CHAT_PAYWALL_Q3 제거 후 재배포                                 # 문구
```
⚠️ **둘을 함께** 되돌린다 — 한쪽만 되돌리면 0049 스펙 §2.5 표의 두 줄 중 하나로 들어간다.
⚠️ 이미 열린 탭은 롤백을 즉시 못 본다(0053 L7) — 런칭 전이라 무해.

- [ ] **Step 4: 보고**

`[변경]` `[영향]` `[검증 완료(증거)]` `[검증 못한 것]` `[남은 위험]` 형식.

---

## 롤백이 비대칭이 되는 지점

**Q3에서 결제가 1건이라도 발생한 뒤에는** 그 사용자를 미리보기 경로로 되돌릴 수 없다.
런칭 전(실사용자 0)에는 대칭이다. **점화 시점이 런칭 전이어야 하는 이유가 이것이다.**

🔴 **비대칭은 하나가 아니다(보강 2026-09-04).** 두 번째 축은 **결제하지 않은 유저에게도**
걸린다 — ON에서 약관에 동의한 유저는 `terms_version`에 점화일이 박히고, 롤백해도 그 값은
단조성 가드가 지켜서 안 내려간다. 그래서 `hasAgreedToCurrentTerms()`가 **영구히** false가
되어 그 유저는 결제할 때마다 동의 체크박스를 다시 본다(회복 경로 = 재점화뿐).
전문·근거 = 정본 체크리스트의 「🔙 롤백」 절 + `src/lib/legalConsent.ts` 상단 주석.
**롤백 절차의 권위도 이 문서가 아니라 그 절이다.**
