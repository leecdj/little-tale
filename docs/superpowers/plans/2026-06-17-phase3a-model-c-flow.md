# Phase 3A — Model C 전환 흐름 재배선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는 executing-plans로 task-by-task 실행. 각 Task 후 **reviewer 에이전트 호출**(유저 상시 선호) → 통과 시 commit. Steps는 `- [ ]` 체크박스.

**Goal:** 전환 흐름을 Model C로 바꾼다 — **질문 전부 무료**, 책 텍스트 + 표지 + 본문 2페이지 일러스트까지 무료, 그 후 **나머지 17장 + 전체 20p + PDF를 결제 게이트**. 결제는 mock 유지(Toss는 Phase 3D).

**Architecture:**
- **StoryStudio**: Q5 결제 게이트 제거 → 모든 질문이 무료로 흐름. 마지막 질문 후 기존 흐름(chat-summary-titles → generate-story-pages 텍스트 → `/story-studio/preview`) 그대로.
- **PreviewStory**: 마운트 시 **무료 페이지(표지+2p)만 이미지 생성**. 나머지 페이지는 잠금 오버레이 + 인라인 mock 결제. 결제 시 나머지 이미지 생성 + PDF/저장 해제.
- **Checkout(페이지)**: 메인 흐름에서 더 이상 안 쓰임(PreviewStory 인라인 결제). 죽은 경로로 남김(별도 cleanup) — 이 플랜에서 삭제 안 함.
- **상수**: `FREE_PREVIEW_PAGES`(무료 노출 페이지 수) 추가.

**Tech Stack:** Vite + React 18 + TS, Supabase. 검증: `npx tsc --noEmit -p tsconfig.app.json`(EXIT=0), `node --test`(순수로직), 수동 end-to-end.

**기준 spec:** `docs/superpowers/specs/2026-06-16-conversion-account-flow.md` (Model C).

**선행 조건(이미 됨):** Phase 2 영속화(`storyPersistence.ts`의 `markInProgressPaid`/`loadInProgress`), `hasPaid` DB 내구화.

---

## 설계 메모 (실행 전 읽기)

**왜 PreviewStory 인라인 결제인가:** 결제를 위해 `/checkout`으로 navigate하면 PreviewStory가 언마운트 → React state의 무료 이미지 URL 소실 → 복귀 시 전체 재생성(비용·시간 낭비, imageUrl이 data URL이면 sessionStorage quota 위험). 인라인 모달이면 PreviewStory가 마운트 유지 → 무료 이미지 보존 → 결제 후 나머지만 생성.

**무료 페이지 정의:** 현재 표지 = `storyPages[0].imageUrl`(1페이지 이미지 재사용, PreviewStory:457·481). 따라서 **무료 = 페이지 1·2 이미지 2장**(페이지 1이 표지 겸용) = "표지 + 본문 2페이지" 충족. `FREE_PREVIEW_PAGES = 2`.

**비용:** 무료 2장 ≈ $0.05~0.1/유저(spec §1 근거). 나머지 18장은 게이트.

**Q4 채팅 미리보기 티저는 유지** — 이미 무료고, 긴 Q&A(10/15문항) 중 이탈 방지 후크. 이 플랜 범위 밖(건드리지 않음).

**서버측 게이트는 Phase 3D(Toss)** — 3A는 클라이언트 게이트(mock). 우회 가능하지만 mock 단계라 허용. spec §6과 정합.

---

## Task 1: 상수 — `FREE_PREVIEW_PAGES` 추가 + 의미 주석

**Files:**
- Modify: `src/lib/storyConstants.ts`

- [ ] **Step 1: 상수 추가**

`src/lib/storyConstants.ts`에서 `PREVIEW_AFTER_QUESTION` 정의 아래에 추가:

```typescript
/**
 * Model C: 무료로 일러스트를 노출하는 본문 페이지 수 (표지 = 1페이지 이미지 겸용).
 * 이 수만큼 PreviewStory에서 즉시 생성, 나머지는 결제 후 생성.
 * 비용: 무료 N장 ≈ $0.025~0.05 × N / 유저 (전환 투자).
 */
export const FREE_PREVIEW_PAGES = 2;
```

> **참고:** `FREE_QUESTION_LIMIT`(5)는 Model C에서 **질문 게이트로는 더 이상 안 쓰임**(질문 전부 무료). 상수는 남겨두되(다른 참조 가능성) Task 2에서 게이트 제거. 의미 변경을 주석으로 남긴다:

- [ ] **Step 2: `FREE_QUESTION_LIMIT` 주석 갱신**

`FREE_QUESTION_LIMIT` 정의 위 주석에 한 줄 추가:

```typescript
// ⚠️ Model C(Phase 3A): 질문은 전부 무료 — 이 상수는 질문 결제게이트로 미사용.
//    결제는 PreviewStory(미리보기 후)에서. PREVIEW_AFTER_QUESTION(Q4 티저)만 유효.
export const FREE_QUESTION_LIMIT = 5;
```

- [ ] **Step 3: typecheck**

Run: `npx tsc --noEmit -p tsconfig.app.json`
Expected: EXIT=0

- [ ] **Step 4: Commit**

```bash
git add src/lib/storyConstants.ts
git commit -m "feat: FREE_PREVIEW_PAGES 상수 + FREE_QUESTION_LIMIT 의미 주석 (Phase 3A Task 1)"
```

---

## Task 2: StoryStudio — Q5 결제 게이트 제거 (질문 전부 무료)

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (게이트 블록 ~1066, 심볼 grep으로 위치 확인)

**배경:** 현재 `handleSendMessage`에서 Q5 답변 시 `nextQuestion > freeQuestionLimit && !hasPaid` → `setShowPaymentPrompt(true)` + return으로 진행 차단. Model C는 질문 전부 무료 → 이 차단 제거.

- [ ] **Step 1: 게이트 블록 위치 확인**

Run: `grep -n "nextQuestion > freeQuestionLimit\|freeQuestionLimit\|setShowPaymentPrompt" src/pages/StoryStudio.tsx`
모든 사용처를 읽어 게이트 분기를 특정한다.

- [ ] **Step 2: 게이트 분기 제거**

다음 블록(현재 ~1066)을 **삭제**한다:

```typescript
if (nextQuestion > freeQuestionLimit && !hasPaid) {
  setShowPaymentPrompt(true);
  setIsLoading(false);
  return;
}
```

→ 질문이 끝까지(Q10/Q15) 무료로 진행되도록. 이후 마지막 질문 처리(chat-summary-titles → 제목 선택 → generate-story-pages)는 **무수정**(이미 결제 무관하게 동작, generate-story-pages는 텍스트라 무료여도 OK).

> **건드리지 말 것:** `showPaymentPrompt` 모달 JSX(~1370)는 이제 트리거 안 됨 → **삭제하지 말고 죽은 채로 남김**(별도 cleanup 브랜치). Q4 티저 로직(~1158)·resumeAfterPayment·`hasPaid` DB 복원(~1018)도 무수정.

- [ ] **Step 3: `freeQuestionLimit` 미사용 변수 정리(있으면)**

게이트 제거 후 `freeQuestionLimit`(~368) 참조가 0이 되면 lint `no-unused-vars` 경고 가능. 다른 참조 있는지 grep:

Run: `grep -n "freeQuestionLimit" src/pages/StoryStudio.tsx`
- 참조 0이면 선언 줄 삭제. 1+이면 유지.

- [ ] **Step 4: typecheck**

Run: `npx tsc --noEmit -p tsconfig.app.json`
Expected: EXIT=0

- [ ] **Step 5: 수동 확인 (서버 띄울 필요는 없음 — 다음 Task와 함께 end-to-end)**

코드 리뷰로 확인: Q5 답변 후 차단 없이 Q6로 진행하는 경로가 막힘 없는가. (실제 클릭 검증은 Task 6 end-to-end에서.)

- [ ] **Step 6: Commit**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat: Q5 결제 게이트 제거 — 질문 전부 무료 (Phase 3A Task 2)"
```

---

## Task 3: PreviewStory — 마운트 시 무료 페이지만 이미지 생성

**Files:**
- Modify: `src/pages/PreviewStory.tsx` (`generateAllImages` 호출부 ~250, 함수 ~340)

**배경:** 현재 마운트 시 `generateAllImages(pages)`로 **전체 20장** 생성(비용). Model C는 무료 페이지(1~`FREE_PREVIEW_PAGES`)만 즉시 생성.

- [ ] **Step 1: import 추가**

`src/pages/PreviewStory.tsx` 상단 storyConstants import에 `FREE_PREVIEW_PAGES` 추가(없으면 import 줄 신규):

```typescript
import { FREE_PREVIEW_PAGES } from "@/lib/storyConstants";
```

- [ ] **Step 2: 마운트 시 무료 페이지만 생성**

`generateAllImages(pages)` 호출(현재 ~250)을 무료 subset으로 교체:

```typescript
        setStoryPages(pages);
        // Model C: 무료 미리보기 페이지(표지+2p)만 즉시 생성. 나머지는 결제 후(Task 4).
        const hasPaidNow = sessionStorage.getItem("hasPaid") === "true";
        const freeTargets = hasPaidNow ? pages : pages.slice(0, FREE_PREVIEW_PAGES);
        generateAllImages(freeTargets);
```

> `generateAllImages`는 내부에서 `p.imagePrompt && !p.imageUrl` 필터(341)라 subset 안전. 이미 결제한 유저(재방문)는 전체 생성.

- [ ] **Step 3: typecheck**

Run: `npx tsc --noEmit -p tsconfig.app.json`
Expected: EXIT=0

- [ ] **Step 4: Commit**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat: PreviewStory 무료 페이지만 즉시 생성 (Phase 3A Task 3)"
```

---

## Task 4: PreviewStory — 페이월(잠금 + 인라인 mock 결제 + 결제 후 나머지 생성)

**Files:**
- Modify: `src/pages/PreviewStory.tsx` (paywall 상태/핸들러 추가, 렌더 잠금, 결제 CTA)

**배경:** `hasPaidDigital`(483) 존재하나 이미지 생성을 안 막음. Model C: 무료 페이지 본 뒤 잠금 페이지(>`FREE_PREVIEW_PAGES`)를 결제로 해제.

- [ ] **Step 1: import 추가 (mock 결제 → DB 기록)**

```typescript
import { markInProgressPaid } from "@/lib/storyPersistence";
```

- [ ] **Step 2: 페이월 상태 + 결제 핸들러 추가**

`hasPaidDigital` useState(483) 근처에 추가:

```typescript
  const [showPayModal, setShowPayModal] = useState(false);
  const [payEmail, setPayEmail] = useState("");
  const [isPaying, setIsPaying] = useState(false);

  /** Model C: 인라인 mock 결제 → 상태/DB 갱신 → 나머지 이미지 생성 (PreviewStory 마운트 유지, 무료 이미지 보존). */
  const handleInlinePay = async () => {
    setIsPaying(true);
    await new Promise((r) => setTimeout(r, 1500)); // mock (Toss는 Phase 3D)
    sessionStorage.setItem("hasPaid", "true");
    await markInProgressPaid();
    setHasPaidDigital(true);
    setIsPaying(false);
    setShowPayModal(false);
    toast({ title: "결제 완료! 🎉", description: "전체 동화책을 만들고 있어요." });
    // 잠금 해제된 나머지 페이지 이미지 생성 (이미 생성된 무료 페이지는 !imageUrl 필터로 skip)
    generateAllImages(storyPages);
  };
```

> 이메일 검증은 mock 단계라 간단히(z.string().email) — Checkout.tsx의 검증 패턴 재사용 가능. Toss(3D)에서 정식화.

- [ ] **Step 3: 잠금 페이지 렌더 게이트**

플립북 페이지 렌더에서 잠금 페이지(number > `FREE_PREVIEW_PAGES` && !hasPaidDigital)는 **콘텐츠/이미지 대신 잠금 오버레이**를 보인다. 페이지 렌더 컴포넌트(StoryPage 등, 심볼 grep로 위치 확인)에서:

```typescript
// 잠금 조건 (렌더 시점)
const isLocked = page.number > FREE_PREVIEW_PAGES && !hasPaidDigital;
```

- `isLocked`면 이미지/텍스트 자리에 블러+자물쇠 아이콘+"결제하면 볼 수 있어요" 표시.
- 정확한 JSX는 기존 페이지 렌더 구조를 따라 작성(블러: `className="blur-sm select-none"` + 오버레이 div). 기존 페이지 컴포넌트의 props/구조를 먼저 읽고 맞춘다.

- [ ] **Step 4: 결제 CTA 배너 + 모달**

플립북 하단(또는 고정 바)에 `!hasPaidDigital`일 때 CTA:

```tsx
{!hasPaidDigital && (
  <div className="...">  {/* 기존 디자인 톤 따름 */}
    <p>표지와 {FREE_PREVIEW_PAGES}페이지를 미리 봤어요. 전체 20페이지 + PDF는 결제 후 완성돼요.</p>
    <Button onClick={() => setShowPayModal(true)}>
      {`₩${DIGITAL_STORY_PRODUCT.price.toLocaleString()} 결제하고 전체 보기`}
    </Button>
  </div>
)}
```

결제 모달(Dialog) — 이메일 입력 + `handleInlinePay`:

```tsx
<Dialog open={showPayModal} onOpenChange={setShowPayModal}>
  <DialogContent>
    {/* 이메일 입력(payEmail) + 결제 버튼(disabled={isPaying}) → handleInlinePay */}
  </DialogContent>
</Dialog>
```

> `DIGITAL_STORY_PRODUCT`는 `@/lib/checkoutProduct`에서 import. 기존 Checkout.tsx의 가격/문구 재사용.

- [ ] **Step 5: typecheck**

Run: `npx tsc --noEmit -p tsconfig.app.json`
Expected: EXIT=0

- [ ] **Step 6: Commit**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat: PreviewStory 페이월 — 잠금 + 인라인 mock 결제 + 결제 후 나머지 생성 (Phase 3A Task 4)"
```

---

## Task 5: PreviewStory — 저장/PDF는 결제 후에만

**Files:**
- Modify: `src/pages/PreviewStory.tsx` (저장 버튼/핸들러 ~439·471, PDF 관련 있으면)

**배경:** 무료 유저가 미완성(이미지 일부) 책을 저장/다운로드하면 안 됨. 저장·PDF는 `hasPaidDigital` 게이트.

- [ ] **Step 1: 저장 버튼 게이트**

저장 버튼(`handleSaveClick`/저장 CTA)을 `hasPaidDigital`일 때만 노출하거나, 미결제 시 클릭하면 결제 모달을 연다:

```typescript
const handleSaveClick = () => {
  if (!hasPaidDigital) { setShowPayModal(true); return; }
  setShowSaveModal(true);
};
```

- [ ] **Step 2: PDF 다운로드 게이트 (있으면)**

Run: `grep -n "pdf\|PDF\|download\|다운로드" src/pages/PreviewStory.tsx`
- PDF 핸들러 있으면 동일하게 `hasPaidDigital` 게이트. 없으면(아직 미구현) skip — Phase 3D/별도.

- [ ] **Step 3: typecheck**

Run: `npx tsc --noEmit -p tsconfig.app.json`
Expected: EXIT=0

- [ ] **Step 4: Commit**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat: 저장/PDF는 결제 후에만 (Phase 3A Task 5)"
```

---

## Task 6: End-to-End 수동 검증

**Files:** 없음 (검증만)

- [ ] **Step 1: dev 서버**

Run: `npm run dev`

- [ ] **Step 2: 무료 흐름 검증**

1. 캐릭터 생성 → 질문 시작
2. **Q5 이후 결제창 안 뜨고 계속 진행되는가** (Task 2)
3. 마지막 질문까지 무료로 완주 → 제목 선택 → 책 생성
4. PreviewStory: **표지+2페이지만 이미지 생성**되고 나머지는 **잠금**으로 보이는가 (Task 3·4)
5. 잠금 페이지에 결제 CTA가 보이는가

- [ ] **Step 3: 결제 흐름 검증**

6. 결제 CTA → 인라인 모달 → mock 결제
7. 결제 후 **나머지 이미지가 생성**되고 잠금이 풀리는가 (Task 4)
8. **무료 페이지 이미지가 재생성 없이 유지**되는가 (인라인 모달 → 마운트 유지 확인)
9. 저장 버튼이 결제 후 동작하는가 (Task 5)

- [ ] **Step 4: 영속화 회귀 (Phase 2)**

10. 결제 후 탭 닫고 재방문(MyLibrary 이어하기) → 결제상태 유지되는가 (`loadInProgress` → hasPaid)

- [ ] **Step 5: 결과 보고**

변경 파일·검증 결과·남은 이슈를 유저에게 보고. (배포 불필요 — 전부 클라이언트. Edge Function 무변경.)

---

## Self-Review 체크 (작성자)

- **spec 커버리지:** 질문 전부 무료(Task 2 ✓), 표지+2p 무료(Task 3·4 ✓), 미리보기 후 결제(Task 4 ✓), 저장/PDF 게이트(Task 5 ✓), mock 결제(✓). 계정/책장DB/Toss는 Model C지만 **Phase 3B~3D**(범위 밖, spec §6).
- **타입 일관성:** `FREE_PREVIEW_PAGES`(Task1) → PreviewStory(Task3·4)에서 동일 사용. `markInProgressPaid`/`DIGITAL_STORY_PRODUCT` 기존 export 재사용.
- **절대룰:** Edge Function 무변경, gpt 모델 무관, 실물책 무관, 브랜치 격리(`feat/phase3a-model-c-flow`).
- **미해결 의존:** Task 3·4의 정확한 페이지 렌더 JSX는 PreviewStory 기존 페이지 컴포넌트 구조를 **실행 시점에 읽고** 맞춰야 함(플랜에 구조 전체를 못 박지 않음 — 실행자가 grep으로 컴포넌트 확인 후 톤 맞춤). imageUrl이 data URL인지 hosted URL인지도 실행 시 확인(인라인 결제라 어느 쪽이든 동작).
