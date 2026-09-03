# 로그인 벽을 페이월 안으로 — 구현 플랜 (v2)

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development` (권장) 또는
> `superpowers:executing-plans`. 체크박스(`- [ ]`)로 추적한다.

**Goal:** Q3 페이월을 켤 때 아이·부모가 만나는 벽을 하나로 만든다 — 채팅 진입 앞의 로그인 게이트를
걷고, 로그인을 Q3 페이월 안(부모 게이트 앞)으로 옮긴다.

**Architecture:** Q1~Q3은 서버에 아무것도 만들지 않는 **초안**(대화 = 기존 localStorage, 초상 =
IndexedDB dataURL). 로그인 왕복은 **앱 내부 착지 + 클라 내비게이션**으로 복원하고(토스와 같은 입구),
로그인 성공이 **유일한 플러시 트리거**다. 플러시가 끝난 뒤에만 결제 시트가 열린다.
**벽 제거는 서버가 게이트 ON임을 확인해 줄 때만** 일어난다(fail-closed).

**Tech Stack:** React 18 + TS · Vite · Supabase(Auth/Storage/RLS/Edge) · IndexedDB(신규, 라이브러리 없음) ·
`node --test`(순수) + vitest(컴포넌트)

**Spec:** [`../specs/2026-09-03-login-at-paywall.md`](../specs/2026-09-03-login-at-paywall.md) (v2)
**ADR:** [ADR-0053](../../decisions/0053-login-moves-into-the-paywall.md)

> **v2 개정** — design-reviewer가 v1 설계를 깨는 결함 셋을 찾았다: ⑴ 왕복 복원이 **작동하지 않는다**
> (하드 착지) ⑵ 플래그 앵커가 **반대쪽**에 있었다 ⑶ 무료 구간에서 **두 번째 유료 이미지**를 굽고
> 버린다. Phase 순서가 바뀌었다 — **Edge가 진실을 말하는 단계가 게이트 제거보다 앞**이다.

---

## Global Constraints

1. 🔴 **플래그 OFF ⇒ 라이브가 merge-base와 동일.** 브랜치 전체의 불변식.
2. 🔴 **새 env 0개.** 프런트 `VITE_CHAT_PAYWALL_Q3` **AND** 서버 확인 `chatPaywallOn`. 확인 전에는 벽 유지.
3. 🔴 **익명 세션을 되살리지 않는다** — `signInAnonymously` 호출부 계속 0건.
4. 🔴 **초상 dataURL을 localStorage/sessionStorage에 넣지 않는다**(`storyStorage.ts:61·70·83·97`).
5. 🔴 **`createInProgressStory`의 재사용 폐기를 되살리지 않는다**(`storyPersistence.ts:58-81`).
   플러시 멱등은 «만든 id를 기록해 재사용»으로 푼다.
6. **순수 판정 모듈은 supabase를 import하지 않는다** — `node --test`가 못 든다. 상대경로 import.
7. **소스 문자열로 잠긴 계약은 지우지 말고 좁힌다** — `chatEntryGate.test.ts:21` ·
   `clientFunnelWiring.test.ts:175-194` · `socialAuthFlow.test.ts:222`.
8. 한 브랜치 = 한 일. 보너스 발견은 「💡」 목록으로만.
9. 타입 게이트는 **`npm run typecheck`**. `--no-verify` 금지.
10. `Reviewed-by: reviewer (PASS)` 트레일러는 **회신 뒤에만**.

---

## File Structure

**신규 4** — `src/lib/draftMode.ts` · `draftPortrait.ts` · `draftFlush.ts` · `chatLoginReturn.ts`

**수정 14** — `chatEntryGate.ts` · `App.tsx` · `HomePage.tsx`(게이트 + warmup 수신) ·
`portraitGeneration.ts` · `StoryStudio.tsx` · `ChatPaywall.tsx` · `loginReturnTo.ts` · `Login.tsx` ·
`funnelClient.ts` · `_shared/clientFunnelStages.ts` · `_shared/rateLimit.ts` ·
`story-questions/index.ts` · `PrivacyPolicy.tsx`

---

## Phase 1 — 초안 보관소 (Task 1·2)

> **성공기준**: `npm test` 통과 · IndexedDB 없는 환경에서 모든 읽기 `null` · 런타임 동작 0(소비부는 Phase 3).

### Task 1: `draftMode.ts` — 순수 판정

**Files:** Create `src/lib/draftMode.ts` · Test `src/lib/draftMode.test.ts`
**Produces:** `resolveDraftMode({ authLoading, isLoggedIn, wallLifted }): "wait" | "draft" | "live"`

> ⚠️ v1의 인자 `paywallFlagOn`이 **`wallLifted`로 바뀌었다** — 프런트 플래그 하나가 아니라
> §2.5의 «플래그 AND 서버 확인» 결과를 받는다. 이름이 그 사실을 말해야 한다.

- [ ] **Step 1: 실패하는 테스트**

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { resolveDraftMode } from "./draftMode.ts";

test("세션 해석 중에는 판정하지 않는다", () => {
  assert.equal(resolveDraftMode({ authLoading: true, isLoggedIn: false, wallLifted: true }), "wait");
});
test("로그인했으면 어느 조합에서도 live (S8)", () => {
  for (const wallLifted of [true, false]) {
    assert.equal(resolveDraftMode({ authLoading: false, isLoggedIn: true, wallLifted }), "live");
  }
});
test("🔴 벽이 서 있으면 draft가 존재하지 않는다 (S11)", () => {
  assert.equal(resolveDraftMode({ authLoading: false, isLoggedIn: false, wallLifted: false }), "live");
});
test("벽이 걷혔고 비로그인 = draft", () => {
  assert.equal(resolveDraftMode({ authLoading: false, isLoggedIn: false, wallLifted: true }), "draft");
});
```

- [ ] **Step 2:** `node --test src/lib/draftMode.test.ts` → FAIL
- [ ] **Step 3: 구현** — 주석에 ⑴ ADR-0031 §5가 지운 것과의 차이(저장 축의 침묵을 초안이 없앤다)
      ⑵ `wait`을 건너뛰면 **로그인 사용자가 초안으로 강등**된다는 것을 남긴다.

```ts
export type DraftMode = "wait" | "draft" | "live";
export function resolveDraftMode(input: {
  authLoading: boolean; isLoggedIn: boolean;
  /** §2.5 — 프런트 플래그 **AND** 서버가 게이트 ON이라고 확인해 준 값. 둘 중 하나라도 없으면 false. */
  wallLifted: boolean;
}): DraftMode {
  if (input.authLoading) return "wait";
  if (input.isLoggedIn) return "live";
  return input.wallLifted ? "draft" : "live";
}
```

- [ ] **Step 4:** PASS 확인 → **Step 5: 커밋** `feat(draft): 초안/라이브 순수 판정 (ADR-0053)`

### Task 2: `draftPortrait.ts` — IndexedDB 한 슬롯

**Files:** Create `src/lib/draftPortrait.ts` · Test `src/lib/draftPortrait.test.tsx`
**Produces:** `pickDraftPortrait`(순수) · `saveDraftPortrait` · `loadDraftPortrait` · `clearDraftPortrait` ·
`interface DraftPortrait { localStoryId; dataUrl; characterUuid; styleIdx; appearance?; savedAt }`

- [ ] **Step 1: 테스트** — 순수 판정(`pickDraftPortrait`)만 본다: 같은 이야기면 반환 / **다른
      이야기면 null(H15)** / 레코드 없으면 null / dataURL 아니면 버린다.
- [ ] **Step 2:** `npx vitest run src/lib/draftPortrait.test.tsx` → FAIL
- [ ] **Step 3: 구현** — I/O는 얇게(`open`/`put`/`get`/`delete`), 실패는 전부 `null`/`false`.
      주석에 **localStorage가 아닌 이유**(`storyStorage.ts:61·70·83·97` + 2026-07-08 quota 사고)와
      **Blob이 아닌 이유**(업로드·`<img src>` 양쪽이 dataURL을 받는다)를 남긴다.
- [ ] **Step 4:** PASS · `npm run typecheck` exit 0 → **Step 5: 커밋**
      `feat(draft): 초안 초상 IndexedDB 슬롯 (ADR-0053 §2.2)`

---

## Phase 2 — 서버가 진실을 말한다 + 레이트리밋 (Task 3·4)

> 🔴 **이 Phase가 게이트 제거보다 먼저다.** 순서가 뒤집히면 「벽은 걷혔는데 서버는 안 막는」
> 창이 생긴다. Edge 변경이므로 **머지 후 배포 대상**(`story-questions`).
> **성공기준**: `chatPaywallOn`이 응답에 실린다(curl) · 레이트리밋 상수의 근거 주석이 IP 축을 기준으로 다시 쓰였다.

### Task 3: `story-questions`가 게이트 상태를 실어 보낸다

**Files:** Modify `supabase/functions/story-questions/index.ts:342` · Test `.../chatPaywallEcho.test.ts`

- [ ] **Step 1: 테스트** — 응답 조립부가 `chatPaywallOn`을 **항상** 싣는지(값과 무관하게 키 존재).

```ts
test("🔴 게이트 상태를 응답에 싣는다 — 프런트가 Edge 시크릿을 알 방법이 이것뿐이다", () => {
  const src = readFileSync("supabase/functions/story-questions/index.ts", "utf8");
  assert.match(src, /chatPaywallOn:\s*isChatPaywallQ3Enabled\(\)/);
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** `:342` 응답 객체에 한 줄 추가 — `coverHelpee`와 **같은 순수 추가 패턴**이라
      구 프런트는 무시하고 배포 순서에 무관하다.

```ts
        // [ADR-0053 §2.5] 게이트의 유일한 진실은 Edge 시크릿이고 프런트는 그것을 모른다.
        // 프런트 문구 플래그에 로그인 벽을 묶으면 「VITE_ ON + Edge OFF」가 한 번의 실수로
        // 만들어진다(무인증 1인 268원). 그래서 서버가 말해 주고, 프런트는 확인 전까지 벽을 유지한다.
        chatPaywallOn: isChatPaywallQ3Enabled(),
```

- [ ] **Step 4:** `node --test` PASS · `npm run typecheck` exit 0
- [ ] **Step 5: 커밋** `feat(paywall): story-questions가 게이트 상태를 응답에 싣는다 (ADR-0053 §2.5)`

### Task 4: `img-char` 레이트리밋을 IP 축 기준으로 다시 정한다

**Files:** Modify `supabase/functions/_shared/rateLimit.ts:496-508` · Test `.../rateLimit.test.ts`

🔴 **왜 체크리스트가 아니라 여기인가** — `:30-33`이 **실제 사고**를 기록한다: *"실측(2026-07-30):
`ipday:img-char:<한 사용자 IP>` 카운트 32 → 한도 20 초과로 429. 캐릭터 생성·미리보기 이미지가
그 IP에서 전부 죽었다."* 그리고 `:34-36`이 *"채팅 진입 로그인(ADR-0026)이 라이브라 … 그래서
축을 계정으로 옮긴다"* — **이 브랜치가 그 전제를 지운다.** 미루면 「켜는 순간 = CGNAT 429가
처음 관측되는 순간」이 된다.

- [ ] **Step 1: 테스트** — 상수의 근거 주석이 **IP 축을 기준으로** 다시 쓰였는지 + 값이 올랐는지.

```ts
test("🔴 무세션 IP 축에서 CGNAT 한 가족이 첫 초상에서 막히지 않는다", () => {
  // 권당 요청 3~10건(같은 파일 주석). CGNAT 뒤 «오늘 이 IP로 들어온 가족» 수를 N이라 할 때
  // story(일일) 한도는 N × 3 이상이어야 한다. 로그인 축일 때의 60은 N=20을 못 넘긴다.
  assert.ok(CHARACTER_IMAGE_LIMITS_DEFAULT.story >= 300);
  assert.ok(CHARACTER_IMAGE_LIMITS_DEFAULT.global >= 1200); // 비용 천장은 그대로
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: 값과 근거를 다시 쓴다** — `story`(일일)를 IP 축 기준으로 올리고, **global은 유지**
      한다(그쪽이 진짜 비용 천장이고 시크릿으로 조인다). 주석에 «ADR-0053이 ADR-0026 전제를
      지웠다 → 축이 계정에서 IP로 되돌아간다»를 명시.
- [ ] **Step 4:** `npm test` PASS
- [ ] **Step 5: 커밋** `fix(ratelimit): 로그인 벽 제거에 맞춰 img-char 한도를 IP 축 기준 재산정 (ADR-0053 §2.9)`

---

## Phase 3 — 초상이 세션 없이 산다 (Task 5·6)

> **성공기준 (S2·S3·S10)**: 비로그인 리빌에 초상 · **새로고침 후 같은 초상** ·
> **`generate-character-images` 호출 수 = 1**(DevTools). 앞의 둘은 CDP 스크린샷.

### Task 5: `portraitGeneration.ts` — 명시적 `allowDraft`

**Files:** Modify `src/lib/portraitGeneration.ts:26-43` · Test `src/lib/portraitGeneration.test.tsx`

🔴 **`userId == null`을 draft로 읽지 않는다**(검토 R-E). 지금은 `getSession()`이 토큰 갱신 창에서
일시적으로 null이면 **throw**하고 리빌이 Q2로 밀린다. null을 draft로 읽으면 **로그인 사용자도
조용히 dataURL로 굳고**, 그 값은 로컬 저장에서 지워지며 앵커로도 못 쓴다 — 시끄러운 실패가
조용한 실패가 된다(S8 위반).

- [ ] **Step 1: 테스트**

```tsx
it("세션이 있으면 업로드 결과", () => {
  expect(resolvePortraitOutcome({ allowDraft: false, userId: "u1",
    uploaded: { ok: true, publicUrl: "https://x/p.webp" }, dataUrl: "data:,A" }))
    .toEqual({ url: "https://x/p.webp", pending: false });
});
it("🔴 allowDraft면 세션 없어도 dataURL", () => {
  expect(resolvePortraitOutcome({ allowDraft: true, userId: null, uploaded: null, dataUrl: "data:,A" }))
    .toEqual({ dataUrl: "data:,A", pending: true });
});
it("🔴 allowDraft가 아니면 세션 부재는 여전히 throw — 조용한 강등 금지 (S8)", () => {
  expect(() => resolvePortraitOutcome({ allowDraft: false, userId: null, uploaded: null, dataUrl: "data:,A" }))
    .toThrow();
});
it("🔴 로그인 사용자의 업로드 실패도 여전히 throw", () => {
  expect(() => resolvePortraitOutcome({ allowDraft: true, userId: "u1",
    uploaded: { ok: false, error: "x" }, dataUrl: "data:,A" })).toThrow();
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: 구현** — `generatePortrait(character, uuid, styleIdx, opts?: { allowDraft?: boolean })`.
      세션이 있으면 **allowDraft와 무관하게** 업로드하고, 실패는 throw.
- [ ] **Step 4: 호출부 전수** — `grep -rn "generatePortrait" src --include="*.ts*" | grep -v test`
      → `StoryStudio.tsx:819`·`:1463` 둘. 둘 다 Task 6에서 함께 고친다.
- [ ] **Step 5:** PASS · typecheck exit 0 → **Step 6: 커밋**
      `feat(draft): 초상 생성에 명시적 allowDraft 분기 (ADR-0053 §2.6)`

### Task 6: StoryStudio — 초안 저장·복원(**4지점**) + 프리페치 억제

**Files:** Modify `src/pages/StoryStudio.tsx:743-763`(patch) · `:805-829`(생성) · `:1463`(재생성) ·
`:2301`·`:2888`(프리페치) · Test `src/pages/draftPortraitWiring.test.tsx`

- [ ] **Step 1: 테스트 — 세 계약**

```tsx
it("🔴 초상 복원이 4지점을 덮는다 — 하나 빠지면 편지만/아바타만 빈다", () => {
  // storyStorage가 dataURL을 4곳에서 벗긴다(:61 :70 :83 :97). patchPortraitUrl은 셋만 덮는다.
  expect(src).toMatch(/portraitUrl.*messages|messages.*portraitUrl/);
});
it("초안 초상을 저장하고 복원한다", () => {
  expect(src).toMatch(/saveDraftPortrait\(/);
  expect(src).toMatch(/loadDraftPortrait\(/);
});
it("🔴 draft에서는 조연 초상을 굽지 않는다 (S10 · 절대룰 #8)", () => {
  // coverHelpee 프리페치는 PORTRAIT_PREFETCH_AFTER_QUESTION 게이트 **밖**이라 Q3에 발동한다.
  // 세션이 없으면 helperPortrait가 이미지를 다 구운 뒤 null을 반환하고(돈은 쓰고 결과는 버림),
  // 그 null promise가 캐시되어 PreviewStory의 `??` 폴백을 무력화한다.
  expect(src).toMatch(/draftMode !== "draft"[\s\S]{0,120}coverHelpee|coverHelpee[\s\S]{0,120}draftMode !== "draft"/);
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: `patchPortraitUrl`에 4번째 지점을 더한다** — `messages[].portraitUrl`.

```ts
    // 🔴 [ADR-0053 §2.2] 네 번째 지점. 로컬 저장분은 `stripDataUrlPortraits`가 이 필드의
    //    dataURL을 벗겨내므로(sessionHandoff.ts:34), 복원 때 여기를 안 덮으면
    //    **리빌 편지 그림만 빈 채** 나머지는 멀쩡해 보인다(S3의 실제 실패 모양).
    setMessages((prev) => prev.map((m) => (m.portraitUrl ? { ...m, portraitUrl: url } : m)));
```

- [ ] **Step 4: 생성부**(`:819`) — `allowDraft: draftMode === "draft"`를 넘기고, `pending`이면
      `saveDraftPortrait`. **재생성부**(`:1463`)도 같은 형태로.
- [ ] **Step 5: 마운트 복원** — 로컬 저장분으로 이어할 때 초상이 비어 있으면 `loadDraftPortrait` →
      `patchPortraitUrl`(4지점) + `portraitUuidRef`·`portraitStyleIdxRef` 복구.
- [ ] **Step 6: 프리페치 억제**(`:2301`·`:2888`) — `if (draftMode !== "draft" && data.coverHelpee)`.
      주석에 **왜**(돈 쓰고 버림 + 캐시 오염 + 절대룰 #8)를 남긴다.
- [ ] **Step 7:** vitest PASS · typecheck exit 0
- [ ] **Step 8: 🔴 브라우저 실측 (S2·S3·S10)** — `frontend` 스킬 절차로. 플래그 ON dev(8090),
      로그아웃 상태: ① Q1 리빌 초상 스크린샷 ② **새로고침 후** 같은 초상 스크린샷
      ③ DevTools Network에서 `generate-character-images` **호출 수 = 1** 캡처.
- [ ] **Step 9: 커밋** `feat(draft): 초안 초상 4지점 복원 + draft에서 조연 프리페치 억제 (ADR-0053)`

---

## Phase 4 — 게이트를 걷는다 (Task 7·8)

> **성공기준 (S1·S4·S11)**: 플래그 OFF는 오늘과 동일(테스트 잠금) · Q4는 403(curl) ·
> **`VITE_` ON + 서버 미확인이면 벽 유지**(테스트).

### Task 7: `chatEntryGate.ts` — 잠긴 계약을 **좁힌다**

**Files:** Modify `src/lib/chatEntryGate.ts` · **`src/lib/chatEntryGate.test.ts:21`**

🔴 **선행 경고** — `:21`의 「[무장해제] 어떤 입력으로도 비로그인 사용자가 통과하지 못한다
(ADR-0031 §5)」가 인자를 전수 순회해 계약으로 잠가 뒀다. **깨지는 것이 정상**이고,
ADR-0031이 `emailSignupWiring.test.ts`에서 겪은 자리와 같다. **지우지 말고 좁힌다.**

- [ ] **Step 1: 테스트 교체**

```ts
test("🔴 [무장해제] 벽이 서 있으면 어떤 입력으로도 비로그인은 통과하지 못한다", () => {
  // ADR-0031 §5의 가드를 **지우지 않고 좁힌다.** ADR-0053이 여는 것은 wallLifted 한 쪽뿐.
  const decisions = new Set<string>();
  for (const authLoading of [true, false]) {
    decisions.add(resolveChatEntryGate({ authLoading, isLoggedIn: false, wallLifted: false }));
  }
  assert.ok(!decisions.has("proceed"));
});
test("🔴 벽이 걷히면 비로그인도 통과 — 그 앞은 초안이다", () => {
  assert.equal(resolveChatEntryGate({ authLoading: false, isLoggedIn: false, wallLifted: true }), "proceed");
});
test("로그인 사용자는 어느 조합에서도 통과 (S8)", () => {
  for (const wallLifted of [true, false]) {
    assert.equal(resolveChatEntryGate({ authLoading: false, isLoggedIn: true, wallLifted }), "proceed");
  }
});
```

- [ ] **Step 2:** FAIL 확인 → **Step 3: 구현**(`wallLifted ? "proceed" : "login"`).
      파일 상단의 「게이트는 조건 없이 켜져 있다」 블록을 **지우지 말고** ADR-0053 문단을 덧붙인다 —
      ADR-0031 §5가 왜 지웠는지, 왜 지금은 되살려도 되는지, **되살리는 쪽에 입증 책임이 있다**는 것.
- [ ] **Step 4:** PASS → **Step 5: 커밋** `feat(gate): 챗 진입 게이트에 wallLifted 인자 (ADR-0053)`

### Task 8: `wallLifted` 계산 — 프런트 플래그 **AND** 서버 확인

**Files:** Create `src/lib/wallLifted.ts` · Modify `src/App.tsx:163-176` ·
`src/pages/HomePage.tsx:139-150`(warmup 수신) · `:207-215`(게이트) · Test `src/lib/wallLifted.test.ts`

- [ ] **Step 1: 테스트 (S11)**

```ts
test("🔴 프런트 플래그만으로는 벽이 안 걷힌다 — 서버 확인이 있어야 한다 (S11)", () => {
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: null }), false);   // 미확인
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: false }), false);  // Edge OFF
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: true }), false);  // 문구 OFF
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: true }), true);
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: 구현** — `isWallLifted`(순수) + `readServerGateOn()`/`rememberServerGateOn(v)`
      (sessionStorage 캐시, 파싱 실패는 `null`).
- [ ] **Step 4: warmup 수신** — `HomePage.tsx:139-150`이 지금은 *"warmup 응답 무시"*다.
      응답 JSON에서 `chatPaywallOn`을 읽어 `rememberServerGateOn`. 실패는 무시(벽 유지).
- [ ] **Step 5: 게이트 배선** — `App.tsx`·`HomePage.tsx` 둘 다
      `wallLifted: isWallLifted({ frontFlag: isChatPaywallCopyEnabled(), serverGateOn: readServerGateOn() })`.
      `chat_gate_blocked`는 **`gate === 'login'`일 때만** 발화하도록 유지.
- [ ] **Step 6:** `npm test` PASS · typecheck exit 0
- [ ] **Step 7: 🔴 실측 (S4)** — Edge 게이트 ON 환경에서 무세션 q=4 호출이 **403**인지 curl.
- [ ] **Step 8: 커밋** `feat(gate): 벽 제거는 서버 확인이 있을 때만 (ADR-0053 §2.5)`

---

## Phase 5 — 왕복과 플러시 (Task 9·10·11)

> **성공기준 (S5·S6·S7)**: 로그인 왕복 후 **챗 그 자리 복귀** · 플러시 전 결제 시트 안 열림 ·
> 실패 시 초안 보존 **+ 재시도가 row를 늘리지 않음**.

### Task 9: 왕복 복원 — **앱 내부 착지 + 클라 내비게이션**

**Files:** Create `src/lib/chatLoginReturn.ts` · Modify `src/lib/loginReturnTo.ts:36-50` ·
`src/pages/Login.tsx` · Test `src/lib/chatLoginReturn.test.ts` · `src/lib/loginReturnTo.test.ts`

🔴 **v1 설계는 작동하지 않는다.** `/story-studio/<savedId>`는 하드 착지이고 ⑴ `useParams` 0건
⑵ `storyResume.ts:20-22`가 `locationKey==='default'`를 무조건 무시 ⑶ `location.state` 없음.
`StoryStudio.tsx:3163-3182`가 이 함정을 **이미 기록**해 뒀다. 토스가 되는 이유는 마커가 아니라
**앱 내부 착지 + `navigate(..., { state: { resumeStory } })`**다(`PaymentSuccess.tsx:104-117`).

- [ ] **Step 1: 마커 테스트** — 왕복 + 손상·구버전·타입불일치는 전부 `null`(`chatPayReturn.ts` 규율).
- [ ] **Step 2: 의도 테스트 (H22)**

```ts
test("🔴 챗 복귀 로그인은 «책 보러 온 사람»이 아니다", () => {
  assert.equal(classifyLoginIntent("/login?chat-return=1", CHAT_ENTRY_RETURN_TO), "chat-return");
});
```

- [ ] **Step 3: 구현** — `returnTo`를 **`/login?chat-return=1`**로 둔다(카카오 `redirectTo`가
      `${origin}${returnTo}`라 착지가 앱 내부가 된다). `classifyLoginIntent`에 `"chat-return"` 추가 +
      `Login.tsx`의 문구 분기에 그 케이스.
- [ ] **Step 4: 착지 처리** — `Login.tsx` 마운트에서 «세션 있음 + 마커 있음»이면 로컬 저장분을 읽어

```ts
  // [ADR-0053 §2.4] PaymentSuccess.tsx:104-117과 **같은 입구**다 — 하드 착지에서는 URL도
  // location.state도 자동복원 마커도 못 쓰므로(storyResume.ts:20-22), 앱 안에 내려앉은 뒤
  // 클라 내비게이션으로 이야기를 실어 보내는 것이 이 리포에서 유일하게 실재하는 복원 경로다.
  navigate("/story-studio/new", { replace: true, state: { resumeStory: saved, /* character·theme·language */ } });
```

- [ ] **Step 5:** `npm test` PASS · typecheck exit 0
- [ ] **Step 6: 커밋** `feat(draft): 로그인 왕복을 앱 내부 착지 + 클라 내비게이션으로 복원 (ADR-0053 §2.4)`

### Task 10: ~~`draftFlush.ts`~~ — **취소됨(구현 중 확인)**

🔴 만들었다가 지웠다. `openChatCheckout`이 이미 이 순서를 갖고 있다 —
`await saveProgressToDb()`(row 재사용 + 매핑 보정 + 저장, `creatingDbRef` 가드 안) →
`canOpenChatCheckout` fail-closed → `setCheckoutOpen`. H17도 `dbStoryIdRef`를 생성 직후
채우는 것으로 이미 성립한다. 새 모듈을 얹으면 같은 순서가 두 곳에서 각자 늙는다.
이 브랜치가 실제로 더하는 것은 **«초안 초상 업로드»를 그 순서의 2번 자리에 끼우는 것**뿐이고,
그건 Task 11에 들어갔다. 아래 원안은 기록으로 남긴다.

<details><summary>원안(폐기)</summary>

### ~~Task 10: `draftFlush.ts` — 순서 + 재시도가 row를 늘리지 않는다~~

**Files:** Create `src/lib/draftFlush.ts` · Test `src/lib/draftFlush.test.ts`
**Produces:** `flushDraft(io): Promise<FlushResult>` · `FlushStage = "profile"|"upload"|"row"|"save"`

- [ ] **Step 1: 테스트**

```ts
test("🔴 순서가 계약 — 앞이 실패하면 뒤를 부르지 않는다", async () => { /* profile 실패 → called === ["profile"] */ });
test("🔴 row 성공 + save 실패 시 만든 id를 돌려준다 — 재시도가 재사용해 row를 늘리지 않는다 (S7)", async () => {
  const r = await flushDraft({ ...ok, createRow: async () => "row1", saveProgress: async () => false });
  assert.deepEqual(r, { ok: false, stage: "save", dbStoryId: "row1" });
});
test("🔴 초안 삭제·시트 개방은 이 함수가 하지 않는다", () => {
  assert.ok(!/clearDraftPortrait|setCheckoutOpen/.test(readFileSync("src/lib/draftFlush.ts", "utf8")));
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: 구현** — 실패 결과에도 `dbStoryId?`를 실어 보낸다(호출부가 기록해 다음 시도가 재사용).
      주석에 **`createInProgressStory`의 재사용 폐기를 되살리지 않는다**는 것을 명시.
- [ ] **Step 4:** PASS → **Step 5: 커밋** `feat(draft): 플러시 순서 + 재시도 안전 (ADR-0053 §2.3)`

</details>

### Task 11: `ChatPaywall` 로그인 스텝(+`wait`) + StoryStudio 플러시

**Files:** Modify `src/components/ChatPaywall.tsx:92-110` · `src/pages/StoryStudio.tsx` ·
Test `src/components/chatPaywallLoginStep.test.tsx`

- [ ] **Step 1: 테스트 — D2 순서와 `wait`**

```tsx
it("🔴 비로그인이면 부모 게이트가 아니라 로그인이 먼저다 (D2)", () => { /* 덧셈 문구 없음 */ });
it("로그인 상태면 로그인 스텝을 건너뛰고 부모 게이트 (S8)", () => { /* 덧셈 문구 있음 */ });
it("🔴 wait에서는 둘 다 아니다 — 세션 있는 부모에게 로그인을 또 청하지 않는다 (감사 P0-5)", () => {
  render(<ChatPaywall step="wait" ... />);
  expect(screen.queryByText(/보호자 확인이 필요해요/)).toBeNull();
  expect(screen.queryByRole("button", { name: /로그인/ })).toBeNull();
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: `ChatPaywall`** — prop을 `needsLogin: boolean`이 아니라 **`step: "wait"|"login"|"gate"`**로
      받는다(3상태를 boolean으로 표현하면 `wait`이 반드시 어느 한쪽으로 접힌다).
      `step`은 `resolveDraftMode`에서 유도한다 — **Task 1 모듈의 유일한 소비부**(orphan 방지).
- [ ] **Step 4: 플러시 실행부** — `creatingDbRef` 가드 **안에서** 돈다(`storyPersistence.ts:78-80`).

```ts
  const runFlush = async (): Promise<boolean> => {
    if (creatingDbRef.current) return false;         // 🔴 R-B: 중복 발화(토큰 갱신·탭 복귀) 차단
    creatingDbRef.current = true;
    try {
      const r = await flushDraft({
        ensureProfile: () => ensureChildProfileForCurrentUser(),
        uploadPortrait: async () => { /* loadDraftPortrait → uploadPortraitToStorage → patchPortraitUrl(4지점) */ },
        // 🔴 [H17] 만든 id가 있으면 재사용. `createInProgressStory`의 재사용 폐기는 건드리지 않는다.
        createRow: async () => dbStoryIdRef.current ?? (await createInProgressStory(buildProgressPayload())),
        saveProgress: async (id) => { await dbSaveProgress(id, buildProgressPayload()); return true; },
      });
      if (r.dbStoryId) dbStoryIdRef.current = r.dbStoryId;   // 실패해도 기록 → 재시도가 늘리지 않는다
      if (!r.ok) { toast({ title: "잠깐만요", description: "이야기를 저장하지 못했어요. 다시 시도해 주세요." }); return false; }
      await clearDraftPortrait();                             // 🔴 성공 뒤에만
      return true;
    } finally { creatingDbRef.current = false; }
  };
```

- [ ] **Step 5:** 결제 시트 개방을 `runFlush()`가 true를 준 뒤로 옮긴다(S6).
- [ ] **Step 6:** vitest PASS · typecheck exit 0
- [ ] **Step 7: 🔴 브라우저 실측 (S5·S6)** — 비로그인 Q3 → 페이월 → 로그인 왕복 → **그 자리 복귀** →
      부모 게이트 → 결제 시트. Network에서 `stories` INSERT 200이 **시트 열리기 전**인 것을 캡처.
- [ ] **Step 8: 커밋** `feat(paywall): 페이월 로그인 스텝 + 초안 플러시 (ADR-0053 D2·§2.3)`

---

## Phase 6 — 계측·법정문서 (Task 12·13)

> **성공기준 (S9)**: 새 스테이지가 서버 화이트리스트에 존재(orphan 0) · `npm run verify` exit 0.

### Task 12: 스테이지 2종 추가 · 2종 은퇴 · 분모 이중계수 수정

**Files:** `src/lib/funnelClient.ts` · `_shared/clientFunnelStages.ts` · `StoryStudio.tsx:715-725`

- [ ] **Step 1: orphan 테스트** — `chat_paywall_login_started`·`chat_paywall_login_done`이
      **서버 화이트리스트에** 있는지(`clientFunnelWiring.test.ts` 확장, 기존 계약은 유지).
- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: 양쪽에 추가.** 의미 — `login_started / chat_paywall_shown` = **로그인 요구가 먹는 비용**,
      `login_done / login_started` = 왕복 완주율. 이 둘이 없으면 «벽을 하나로 합친 것이 이득이었나»를
      영원히 못 가린다.
- [ ] **Step 4: 은퇴 2종** — `chat_gate_blocked` **+ `chat_gate_returned`**(`StoryStudio.tsx:529`).
      주석만 달고 **쿼리는 그대로**(`adminDashboard.ts:326`·`DASHBOARD.md:37-38,70`이 과거 구간을 읽는다).
- [ ] **Step 5: H21 — 분모 이중계수** — `chatPaywallFunnelScopeRef`는 ref라 리로드에서 사라지는데
      dedup 키는 sessionStorage라 살아남는다 → 왕복 후 `shown`이 새 키로 한 번 더 오른다.
      **스코프를 sessionStorage로 승격**해 왕복을 건너 같은 값이 되게 한다.
- [ ] **Step 6:** `npm test` PASS → **Step 7: 커밋** `feat(metrics): 페이월 로그인 계측 + 왕복 분모 수정 (ADR-0053)`

### Task 13: 처리방침 — 수집 시점·계정 주체

**Files:** `src/pages/PrivacyPolicy.tsx:58`(제2조) · `:219`(제8조) · `src/lib/legalDocs.test.ts`

- [ ] **Step 1:** 플래그 ON 문안을 만든다. ⚠️ **전송 시점은 안 바뀐다** — Q1~Q3도 아이 이름을
      `story-questions`에 보낸다(`story-questions/index.ts:145`). 바뀌는 것은 **저장 시점**뿐이므로
      «수집을 미룬다»가 아니라 «계정에 연결되는 시점»으로 쓴다.
- [ ] **Step 2:** 제8조 «계정 개설과 결제는 보호자가 수행하는 것을 전제» — D2에서 **아이 탭으로
      계정이 설 수 있다**(R3, 편집장 고지·수용). 문장을 사실에 맞춘다.
- [ ] **Step 3:** ⚠️ `legalDocs.test.ts`는 문장의 **존재만** 본다 — 초록불이 사실의 증거가 아니다.
      대조 문자열을 갱신한다.
- [ ] **Step 4:** `npm run verify` exit 0 → **Step 5: 커밋**
      `docs(legal): 수집 시점·계정 주체 문안 (ADR-0053 H11)`

---

## Phase 7 — 종결

- [ ] **Step 1:** `npm run verify` exit 0 (기준선 2026-09-03 15:46 = exit 0과 대조). 출력 첨부.
- [ ] **Step 2: S1 실측** — `VITE_CHAT_PAYWALL_Q3` 미설정 프로덕션 빌드에서 챗 진입이
      **로그인 화면으로 튕기는지**(= 오늘과 동일) 스크린샷.
- [ ] **Step 3: 절대룰 자가점검** — `grep -rn "signInAnonymously" src/` → 0건 ·
      `grep -rEn "['\"]gpt-" supabase/functions/` 변화 0 · `.env` 미스테이징.
- [ ] **Step 4: reviewer 스폰** — 스펙 v2·플랜 v2·ADR을 함께. **PASS 회신 전 트레일러 금지.**
- [ ] **Step 5: PLAYTEST-QUEUE** — 🔴 **실기기 카카오 왕복**(iOS Safari·인앱 브라우저에서
      sessionStorage 생존)을 절차까지 써서 넣는다. AI가 못 하는 유일한 항목이다.
- [ ] **Step 6: BACKLOG 갱신 + `docs/history/sprint-log/` 조각 파일 1개.**
- [ ] **Step 7: PR** — 본문에 «플래그 OFF로 머지, 켜는 것은 별건» 명시.

---

## 🔑 플래그를 켤 때 — 이 브랜치가 더하는 항목

정본 = `2026-08-30-chat-paywall-q3.md`의 「플래그를 켤 때」. **아래를 더한다.**

| # | 항목 | 왜 |
|---|---|---|
| L1 | ~~레이트리밋 재산정~~ → **Phase 2 Task 4로 당겼다** | 미루면 「켜는 순간 = CGNAT 429 첫 관측」 |
| L2 | **`story-questions` 재배포** | `chatPaywallOn` 에코가 없으면 프런트가 벽을 **영원히 유지**한다(fail-closed라 안전하지만 기능이 안 켜진다) |
| L3 | **`track-funnel` 재배포** — 새 스테이지 2종 | 화이트리스트에 없으면 400으로 버려진다 |
| L4 | **처리방침 개정 공지 + `LEGAL_VERSION` 범프** | Q3 약관 개정과 **같은 창** |
| L5 | **실기기 카카오 왕복 PLAYTEST 통과** | H4의 유일한 미검증 축 |
| L6 | **Supabase 시크릿 `IMG_CHAR_RL_IP_WINDOW_MAX`·`IMG_CHAR_RL_SUBJECT_MAX` 기존 override 확인·해제** | Phase 2가 고친 것은 **코드 기본값**이다. 시크릿 override가 걸려 있으면 그 값이 이기고 CGNAT 429가 그대로 난다 — 커밋 메시지가 "체크리스트에서 확인한다"고 약속해 놓고 정작 항목이 없었다(검수 지적 2026-09-03) |
| L7 | **이미 열린 탭은 롤백을 못 본다는 것을 알고 끈다** | `wallLifted` 캐시 갱신 지점이 홈 warmup 하나뿐이라, 챗 중인 탭은 Edge를 꺼도 그 세션 동안 벽 없이 돈다. 런칭 전에는 무해(그런 탭 0개) — 유저가 생긴 뒤엔 갱신 지점을 챗 턴 응답으로 넓힌 뒤에 끈다 |

🔴 켜는 순서: **Edge(`CHAT_PAYWALL_Q3`) → 프런트(`VITE_CHAT_PAYWALL_Q3`)**. §2.5의 fail-closed
덕에 이 순서면 중간 상태가 «오늘»이다. 반대로 하면 문구만 바뀐 창이 생긴다.

---

## 💡 보너스 발견 (이 브랜치에서 고치지 않는다)

- `profileId()`가 auth가 아니라 localStorage를 본다(`storyPersistence.ts:51-53`) — 세션 만료 시
  `saveProgress`가 RLS 0행으로 조용히 실패한다. **오늘의 결함**이고 이 브랜치가 악화시키지 않는다.
- `useAuth`가 컨텍스트가 아니라 컴포넌트별 상태 — 마운트마다 `getSession()` + 구독이 하나씩.
- `_PENDING_EDITOR` 문구(`StoryStudio.tsx:3205-3212`)가 초안 모드에선 **표준 출구**가 된다(R6).
