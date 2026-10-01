# 책 뒤 4장 = 낱말놀이 2 → 토론 2 — 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 결제한 책의 뒤 4장을 「낱말놀이 2장(듣고 찾기 → 뜻 듣고 고르기) → 토론 2문항(소원 · 내 마음)」으로 바꾸고, 48권 토론 콘텐츠를 게이트로 지켜 10/14 전에 라이브한다.

**Architecture:** 기존 부록 리프 빌더(`buildAppendixLeaves`)는 **슬롯 수만 2로 접고** 그 뒤에 새 `buildTalkLeaves`가 토론 2리프를 잇는다(플래그 `VITE_BOOK_TALK`, OFF = 종전 4슬롯 부록 그대로). 토론 콘텐츠는 `src/content/talk/<theme>.ts` 정적 자료(권당 2문항)이고, 책의 분기(A/B)는 FE가 모르므로 **책 산문에 인용문이 실제로 있는 후보**를 골라 맞춘다. 오른쪽 페이지는 챗 말풍선 문법(§7.4)·별 트레일·`ReadAloudPlayer` 알약을 재사용하고, 왼쪽은 그 책의 실제 쪽 삽화(`ImagePage`)다.

**Tech Stack:** Vite + React 18 + TS · Tailwind v3 토큰 · node:test(lib) / vitest(components) · 기존 `useAppendixAudio`(generate-tts, 스토리 스코프 캐시) · CDP 하네스(`scripts/apx_sheet.mjs` 선례)

**Spec:** `docs/superpowers/specs/2026-10-01-book-talk-pages-design.md` (목업 v3.3 = 아티팩트 `62be1404`)

## Global Constraints

- 브랜치 `feat/book-talk-pages` (origin/main에서) · 커밋마다 브랜치 확인 별도 호출 · 푸시 **전** `git fetch origin && gh pr view --json state` (DEV-LESSONS M1 9번째)
- 플래그 `VITE_BOOK_TALK` 기본 **OFF** — OFF면 종전 부록 4슬롯과 **한 픽셀도 다르지 않다**(스냅샷 테스트로 잠근다)
- 책은 결제(챗 Q3) 뒤에만 생긴다 → 토론·낱말놀이 **잠금 없음**. 잠금 카드 분기는 OFF 경로에만
- **영어 책**(`storyData.language !== "ko"`)은 토론 리프 **0개** — 낱말놀이 2장만
- 디자인은 토큰·부품만: 말풍선 `bg-card border border-border rounded-[18px_18px_18px_5px]` · 별 트레일 `ProgressStars` · 읽어줄게 = `Button variant="default"` + lucide `Play` · 선택 `ring-2 ring-primary` · 아바타 `BrandFace` · **이모지 0 · 색 테두리 0 · 자동재생 0 · 질문 말풍선 재렌더 0**
- 아이 문장: 한 줄 ≤ 8어절 · ‘왜’ 0 · ‘~라고 말하며’ 0 · «» 0 · `ask`는 정확히 2줄 · 2문항 `scene.page` 증가 · 부모 도움말 ‘~합니다’체, 각 행 ≤ 72자 · 셋째 칩 「그 얘기도 좋아」로 시작 (스펙 §3.2~3.5. 수치는 컨트롤러 판정 R2 — 편집장 승인 기준형 magic s0A 실측 반영, 6어절/55자에서 상향)
- 책 대사 표기 = `“ ”` + `text-book-dialogue`(토큰 `--book-dialogue`), 한 줄 독립
- 소비자 문구 「낱말놀이 4장」 잔존 0 (페이월·결제 시트·ProductInfo·랜딩·pageStrip·스레드 6·10편)
- 치수: 데스크탑 리프(576px)에서 도움말 펼침 넘침 0 · 폰(371px) 접힘 넘침 0 — 하네스 시트로 실측, **판정은 눈**

## Review Focus

1. **A/B 분기 역판정 실패** — 같은 테마·배경의 A·B 후보 둘 다 인용문이 산문에 없을 때(저작 오타·산문 재저작) 토론 리프를 끼우면 그림과 말이 어긋난다 → Task 3 `resolveTalkBook` 테스트: 둘 다 불일치면 `null`, 플래그 ON이어도 **부록 4슬롯으로 폴백**(Task 7).
2. **이름 실린 문장이 전역 TTS 캐시로** — ①줄은 주인공 이름을 품는다. `scoped:false`로 재생하면 `q9/`에 이름이 앉는다(P0-4) → Task 5 테스트: 읽어줄게는 `play(text, { scoped: true })`만 호출, `storyId` 없으면 호출 0.
3. **플래그 OFF 회귀** — 슬롯 수 인자를 추가하면서 기본값이 바뀌면 OFF 책이 2장이 된다 → Task 2 테스트: `buildAppendixLeaves` 인자 없음 = 리프 수 종전과 동일(데스크탑 8·폰 4).
4. **react-pageflip 리프 배열에 falsy** — 토론이 빈 배열일 때 스프레드 없이 끼우면 크래시(부록 선례) → Task 7 코드는 `...(talkBook ? buildTalkLeaves(...) : [])`, 테스트는 리프 배열에 `null/undefined` 0.
5. **폰에서 도움말 펼침이 질문을 밀어 올린다** — 아이가 보던 말풍선이 사라져 보인다 → Task 5: 펼침 시 `scrollIntoView({block:"end"})`는 **도움말 컨테이너**에만, 말풍선 DOM 노드는 토글·칩 전후 **같은 노드**(테스트 `isSameNode`).

---

### Task 1: 플래그 `VITE_BOOK_TALK`

**Files:**
- Create: `src/lib/bookTalkFlag.ts`
- Test: `src/lib/bookTalkFlag.test.ts`

**Interfaces:**
- Produces: `isBookTalkEnabled(): boolean` — `"on" | "true" | "1"`만 ON (livingStageFlag와 같은 어휘)

- [ ] **Step 1: 실패 테스트**

```ts
// src/lib/bookTalkFlag.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBookTalkFlag } from "./bookTalkFlag.ts";

test("on/true/1만 켠다 — 나머지(빈 값·off·yes)는 전부 OFF", () => {
  for (const v of ["on", "TRUE", " 1 "]) assert.equal(parseBookTalkFlag(v), true, v);
  for (const v of ["", "off", "yes", undefined]) assert.equal(parseBookTalkFlag(v), false, String(v));
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test src/lib/bookTalkFlag.test.ts` → Expected: FAIL `Cannot find module`

- [ ] **Step 3: 구현**

```ts
// src/lib/bookTalkFlag.ts
/**
 * bookTalkFlag — 책 뒤 4장 「낱말놀이 2 → 토론 2」의 단일 스위치.
 * 🔴 OFF면 종전 부록 4슬롯과 **완전히 같아야 한다**. 기본 OFF.
 * 판정 어휘는 livingStageFlag·companionFlag와 같다(on/true/1).
 */
export const parseBookTalkFlag = (raw: unknown): boolean =>
  ["on", "true", "1"].includes(String(raw ?? "").trim().toLowerCase());

export const isBookTalkEnabled = (): boolean => parseBookTalkFlag(import.meta.env?.VITE_BOOK_TALK);
```

- [ ] **Step 4: 통과 확인** — Run: `node --test src/lib/bookTalkFlag.test.ts` → PASS
- [ ] **Step 5: Commit** — `git add src/lib/bookTalkFlag.ts src/lib/bookTalkFlag.test.ts && git commit -m "feat(talk): VITE_BOOK_TALK 플래그 — 기본 OFF"`

---

### Task 2: 부록을 슬롯 수로 접는다 (기본 4 = 종전 그대로)

**Files:**
- Modify: `src/lib/appendix/appendixJourney.ts:109` (`appendixSlotsFor`)
- Modify: `src/components/appendix/appendixPages.tsx:22-84` (`BuildAppendixLeavesArgs`에 `slotCount`), `:193`
- Modify: `src/lib/appendix/appendixBus.ts:104-112` (`markSlotSolved(slot, slotCount?)`)
- Test: `src/lib/appendix/appendixJourney.test.ts`, `src/components/appendix/appendixPages.test.tsx`

**Interfaces:**
- Produces: `appendixSlotsFor(language, slotCount = 4)` · `buildAppendixLeaves({ ..., slotCount?: 2 | 4 })` · `markSlotSolved(slot, slotCount = APPENDIX_SLOTS.length)`

- [ ] **Step 1: 실패 테스트 (lib)**

```ts
// src/lib/appendix/appendixJourney.test.ts — 기존 파일 끝에 추가
test("slotCount=2면 앞 두 장(듣고 찾기 → 뜻 알기)만 — 순서·정체 불변", () => {
  const two = appendixSlotsFor("ko", 2);
  assert.deepEqual(two.map((s) => s.index), [1, 2]);
  assert.deepEqual(two.map((s) => s.title), ["듣고 찾기", "뜻 알기"]);
  assert.deepEqual(appendixSlotsFor("en", 2).map((s) => s.title), ["Listen and find", "What it means"]);
  // 인자 없음 = 종전(4장) — 플래그 OFF 회귀 가드
  assert.equal(appendixSlotsFor("ko").length, 4);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test src/lib/appendix/appendixJourney.test.ts` → FAIL (인자 무시, length 4)

- [ ] **Step 3: 구현 (lib)**

```ts
// src/lib/appendix/appendixJourney.ts — appendixSlotsFor 교체
/**
 * 그 언어의 장들. `slotCount`로 앞에서 자른다 — 「낱말놀이 2 → 토론 2」(VITE_BOOK_TALK)는 2,
 * 종전 부록은 4(기본값 — 인자 없는 호출부는 한 글자도 안 바뀐다).
 */
export function appendixSlotsFor(language: "ko" | "en", slotCount = 4): readonly AppendixSlot[] {
  const all = language === "en" ? APPENDIX_SLOTS_EN : APPENDIX_SLOTS;
  return all.slice(0, Math.max(1, Math.min(all.length, slotCount)));
}
```

```ts
// src/lib/appendix/appendixBus.ts — markSlotSolved 시그니처
export function markSlotSolved(slot: number, slotCount: number = APPENDIX_SLOTS.length): void {
  if (state.solvedSlots.includes(slot)) return;
  state = { ...state, solvedSlots: [...state.solvedSlots, slot] };
  trackFunnel("appendix_slot_cleared");
  // 마지막 장까지 갔다 = 이 책의 낱말놀이가 하나의 여정으로 성립했다는 유일한 증거(2장이면 2장).
  if (state.solvedSlots.length >= slotCount) trackFunnel("appendix_finished");
  persist(boundStoryId);
  emit();
}
```

```tsx
// src/components/appendix/appendixPages.tsx — 인터페이스에 추가
  /**
   * 몇 장을 세우나. 「낱말놀이 2 → 토론 2」(VITE_BOOK_TALK)는 2, 종전은 4(기본).
   * 슬롯 3·4 분기는 그대로 둔다 — 플래그 OFF가 종전 그대로여야 한다.
   */
  slotCount?: 2 | 4;
```
```tsx
// buildAppendixLeaves 안 — `const slots = appendixSlotsFor(wordLanguage);` 를 바꾼다
  const slots = appendixSlotsFor(wordLanguage, slotCount);
```
(`slotCount` 를 구조분해 인자에 추가: `appendixEntry, lockedPageCount = 0, tts, slotCount = 4,`)
`SlotActivity`·`ParentTalkCard`·`ListenAndFind`가 부르는 `markSlotSolved(slot.index)`는 `markSlotSolved(slot.index, slots.length)`로 — `appendixPages.tsx`에서 `slots`를 prop으로 이미 내리고 있으므로 `SlotActivity`는 `slots.length`를 쓴다. `ListenAndFind`/`ParentTalkCard` 내부 호출은 `slotIndex`만 알므로 **`slotCount` prop을 추가**해 넘긴다(기본 4).

- [ ] **Step 4: 실패 테스트 (component)**

```tsx
// src/components/appendix/appendixPages.test.tsx — 추가
test("slotCount=2면 데스크탑 4리프·폰 2리프, 인자 없음은 종전(8·4)", () => {
  // 파일 상단의 SET(WORDS)·'지우'가 기존 테스트와 같은 픽스처다
  const base = { wordSet: SET(WORDS), authorName: '지우', pageSide: 576, hasPaid: true, onPayClick: () => {} };
  expect(buildAppendixLeaves({ ...base, mobileSpread: false, slotCount: 2 })).toHaveLength(4);
  expect(buildAppendixLeaves({ ...base, mobileSpread: true, pageSide: 371, slotCount: 2 })).toHaveLength(2);
  expect(buildAppendixLeaves({ ...base, mobileSpread: false })).toHaveLength(8);
  expect(buildAppendixLeaves({ ...base, mobileSpread: true, pageSide: 371 })).toHaveLength(4);
});
```

- [ ] **Step 5: 통과 확인** — Run: `node --test src/lib/appendix/appendixJourney.test.ts && npx vitest run src/components/appendix/appendixPages.test.tsx` → PASS. 전체: `npm test` → 종전 테스트(`APPENDIX_SLOTS.length === 4` 등) 그대로 PASS.
- [ ] **Step 6: Commit** — `git commit -am "feat(appendix): slotCount 인자 — 2장으로 접을 수 있게(기본 4, OFF 회귀 0)"`

---

### Task 3: 토론 콘텐츠 자료형 · 이름 치환 · 책 분기 역판정

**Files:**
- Create: `src/lib/talk/talkTypes.ts`, `src/lib/talk/fillHero.ts`, `src/lib/talk/resolveTalkBook.ts`
- Create: `src/content/talk/magic.ts`, `src/content/talk/index.ts`
- Test: `src/lib/talk/fillHero.test.ts`, `src/lib/talk/resolveTalkBook.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type TalkLine = ReadonlyArray<string | { q: string }>;
  interface TalkItem { n: 1|2; kind: "wish"|"self"|"other"; scene: { page: number }; say: readonly TalkLine[]; ask: readonly [TalkLine, TalkLine]; help: { learn: string; why: string }; follow: readonly [TalkFollow, TalkFollow, TalkFollow] }
  interface TalkBook { theme: string; background: string; branch: "A"|"B"; items: readonly [TalkItem, TalkItem] }
  fillHero(text: string, heroName: string): string          // {주인공} {주인공:이가} {주인공:이는} {주인공:을를} {주인공:이도}
  lineToText(line: TalkLine, heroName: string): string        // {q} → “q” 포함 평문 (TTS·게이트용)
  resolveTalkBook(args: { theme: string; background: string; pages: ReadonlyArray<{ number: number; content?: string }> }): TalkBook | null
  TALK_BOOKS: readonly TalkBook[]
  ```

- [ ] **Step 1: 자료형**

```ts
// src/lib/talk/talkTypes.ts
/** 책에서 나온 말은 {q}로 — 화면에선 “ ” + --book-dialogue 색, 한 줄 독립. */
export type TalkLine = ReadonlyArray<string | { q: string }>;
export type TalkFollowWhen = "바로 대답하면" | "모른다고 하면" | "다른 얘기를 하면";
export interface TalkFollow { when: TalkFollowWhen; say: string }
export interface TalkItem {
  n: 1 | 2;
  /** wish = 소원(도입 마법 장면) · self = 내 마음(위기 장면) · other = 예비(공감 장면, self 대신) */
  kind: "wish" | "self" | "other";
  scene: { page: number };
  /** 밀리 ① 서술 — 그 쪽 그림에 보이는 것만. 1~3줄, 줄 = 한 호흡 ≤ 8어절(연결어미로 이은 두 절은 한 호흡으로 센다) */
  say: readonly TalkLine[];
  /** 밀리 ② 질문 — 정확히 2줄: [경험 확인(예/아니오), 행동·장면] */
  ask: readonly [TalkLine, TalkLine];
  help: { learn: string; why: string };
  follow: readonly [TalkFollow, TalkFollow, TalkFollow];
}
export interface TalkBook {
  theme: string;
  /** 팔레트 배경 이름(= `appendixBackgroundsFor(theme)`의 원소) — 시드를 대신한다 */
  background: string;
  branch: "A" | "B";
  items: readonly [TalkItem, TalkItem];
}
```

- [ ] **Step 2: 실패 테스트 — fillHero**

```ts
// src/lib/talk/fillHero.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { fillHero, lineToText } from "./fillHero.ts";

test("받침에 따라 조사가 갈린다 — 토리/하늘", () => {
  assert.equal(fillHero("{주인공:이가} 웃었어.", "토리"), "토리가 웃었어.");
  assert.equal(fillHero("{주인공:이가} 웃었어.", "하늘"), "하늘이 웃었어.");
  assert.equal(fillHero("{주인공:이는} 별을 {주인공:을를} 봤어.", "토리"), "토리는 별을 토리를 봤어.");
  assert.equal(fillHero("{주인공:이도} 그래.", "하늘"), "하늘이도 그래.");
  assert.equal(fillHero("{주인공} 가슴", "토리"), "토리 가슴");
});
test("이름이 비면 토큰과 조사를 함께 지운다(«가 웃었어» 금지)", () => {
  assert.equal(fillHero("{주인공:이가} 웃었어.", ""), "웃었어.");
});
test("lineToText는 {q}를 “ ”로 감싼다", () => {
  assert.equal(lineToText(["그래서 ", { q: "“내 손, 마법 손!”" }, " 하고 외쳤어."], "토리"), "그래서 “내 손, 마법 손!” 하고 외쳤어.");
});
```

- [ ] **Step 3: 실패 확인** — `node --test src/lib/talk/fillHero.test.ts` → FAIL

- [ ] **Step 4: 구현 — fillHero**

```ts
// src/lib/talk/fillHero.ts
import type { TalkLine } from "./talkTypes";
/** `_shared/koreanJosa.ts`의 FE 미러(부록 parentTalk.ts와 같은 관례 — 비한글은 받침형 폴백). */
function batchim(name: string): boolean {
  const c = name.charCodeAt(name.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return true;
  return (c - 0xac00) % 28 !== 0;
}
const PAIRS: Record<string, [string, string]> = { 이가: ["이", "가"], 이는: ["은", "는"], 을를: ["을", "를"], 이도: ["이도", "도"] };
export function fillHero(text: string, heroName: string): string {
  const name = heroName.trim();
  if (!name) return text.replace(/\{주인공(?::[가-힣]+)?\}\s*/g, "").replace(/\s{2,}/g, " ").trim();
  const b = batchim(name);
  return text.replace(/\{주인공(?::([가-힣]+))?\}/g, (_, key?: string) => {
    if (!key) return name;
    const pair = PAIRS[key];
    return pair ? name + (b ? pair[0] : pair[1]) : name;
  });
}
/** 한 줄 → 평문(TTS·게이트·테스트용). {q}는 저작 때 이미 “ ”를 품는다 — 여기서 덧씌우지 않는다. */
export function lineToText(line: TalkLine, heroName: string): string {
  return fillHero(line.map((p) => (typeof p === "string" ? p : p.q)).join(""), heroName);
}
```

- [ ] **Step 5: 통과 확인** — `node --test src/lib/talk/fillHero.test.ts` → PASS

- [ ] **Step 6: 콘텐츠 — 마법 s0A(목업 v3.3 그대로) + 레지스트리**

```ts
// src/content/talk/magic.ts
import type { TalkBook } from "@/lib/talk/talkTypes";
/** 마법 — 8권. 저작 규칙 = 스펙 §3.2~3.5, 게이트 = scripts/check_talk_content.ts. s0A가 기준형(목업 v3.3). */
export const MAGIC_TALK: readonly TalkBook[] = [
  {
    theme: "magic", background: "마법 숲", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공:이가} 별가루를 손에 모았더니 손이 반짝반짝 빛났어."], ["그래서 {주인공:이는} ", { q: "“내 손, 마법 손!”" }, " 하고 외쳤어."]],
        ask: [["너도 이런 마법 손이 있으면 좋겠어?"], ["마법 손으로 제일 먼저 뭘 하고 싶어?"]],
        help: {
          learn: "마법 손으로 하고 싶은 일이 곧 아이가 지금 가장 바라는 것입니다. 그것을 어떤 행동으로 말하는지 봅니다.",
          why: "첫 질문은 아이가 신나서 답하는 것으로 시작합니다. 마음이 열린 뒤에 감정을 물으면 훨씬 잘 나옵니다.",
        },
        follow: [
          { when: "바로 대답하면", say: "그걸 하면 누가 제일 좋아할까?" },
          { when: "모른다고 하면", say: "손을 이렇게 펴 봐. 뭐가 톡 튀어나올까?" },
          { when: "다른 얘기를 하면", say: "그 얘기도 좋아. 그것도 마법 손으로 할 수 있을까?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["별이 하늘까지 못 올라가서"], ["{주인공} 가슴이 쿵쾅쿵쾅 뛰었어."], ["나도 그렇게 가슴이 쿵쾅거릴 때가 있어."]],
        ask: [["너도 가슴이 쿵쾅쿵쾅 뛸 때가 있어?"], ["언제 그래?"]],
        help: {
          learn: "아이가 긴장하거나 걱정하는 때가 언제인지 알 수 있습니다. 감정 단어가 아직 적어서 아이는 ‘발표할 때’처럼 장면으로 답합니다.",
          why: "‘무서워?’는 예·아니오로 끝납니다. ‘언제 그래?’는 장면을 떠올리게 합니다. 아이는 감정보다 장면을 먼저 기억합니다.",
        },
        follow: [
          { when: "바로 대답하면", say: "그때 누가 옆에 와 주면 좋겠어?" },
          { when: "모른다고 하면", say: "처음 가는 곳에 갈 때는 어때?" },
          { when: "다른 얘기를 하면", say: "그 얘기도 좋아. 그때 가슴은 어땠어?" },
        ],
      },
    ],
  },
  // s0B · s1A~s3B 7권 — Task 12(저작 라운드)에서 같은 꼴로 추가. 게이트가 빈 권을 셈한다.
];
```
```ts
// src/content/talk/index.ts
import type { TalkBook } from "@/lib/talk/talkTypes";
import { MAGIC_TALK } from "./magic";
/** 테마 파일을 여기 모은다 — `resolveTalkBook`·게이트·TTS 씨딩이 전부 이 하나만 읽는다. */
export const TALK_BOOKS: readonly TalkBook[] = [...MAGIC_TALK];
```

- [ ] **Step 7: 실패 테스트 — resolveTalkBook**

```ts
// src/lib/talk/resolveTalkBook.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveTalkBook } from "./resolveTalkBook.ts";
import type { TalkBook } from "./talkTypes.ts";

const item = (q: string) => ({
  n: 1 as const, kind: "wish" as const, scene: { page: 1 },
  say: [[{ q }]], ask: [["너도 좋겠어?"], ["뭘 하고 싶어?"]] as const,
  help: { learn: "x", why: "y" },
  follow: [{ when: "바로 대답하면", say: "a" }, { when: "모른다고 하면", say: "b" }, { when: "다른 얘기를 하면", say: "그 얘기도 좋아. c" }] as const,
});
const A: TalkBook = { theme: "magic", background: "마법 숲", branch: "A", items: [item("“내 손, 마법 손!”"), { ...item("“반짝반짝, 켜져라!”"), n: 2, kind: "self", scene: { page: 7 } }] };
const B: TalkBook = { ...A, branch: "B", items: [item("“비눗방울 타고!”"), A.items[1]] };

test("산문에 인용문이 전부 있는 후보를 고른다 — 분기 역판정", () => {
  const pages = [{ number: 1, content: "토리는 “내 손, 마법 손!” 하고 외쳤어요." }, { number: 7, content: "“반짝반짝, 켜져라!”" }];
  assert.equal(resolveTalkBook({ theme: "magic", background: "마법 숲", pages }, [A, B])?.branch, "A");
});
test("둘 다 안 맞으면 null — 끼우지 않는다(그림·말 어긋남 방지)", () => {
  const pages = [{ number: 1, content: "전혀 다른 책" }];
  assert.equal(resolveTalkBook({ theme: "magic", background: "마법 숲", pages }, [A, B]), null);
});
test("테마·배경이 다르면 후보가 아니다", () => {
  const pages = [{ number: 1, content: "“내 손, 마법 손!” “반짝반짝, 켜져라!”" }];
  assert.equal(resolveTalkBook({ theme: "family", background: "마법 숲", pages }, [A, B]), null);
});
```

- [ ] **Step 8: 구현 — resolveTalkBook**

```ts
// src/lib/talk/resolveTalkBook.ts
import type { TalkBook } from "./talkTypes";
import { TALK_BOOKS } from "@/content/talk";

const quotesOf = (b: TalkBook): string[] =>
  b.items.flatMap((it) => [...it.say, ...it.ask].flatMap((ln) => ln.filter((p): p is { q: string } => typeof p !== "string").map((p) => p.q)));

/** “ ” 안쪽만 비교 — 산문 쪽은 따옴표 모양이 다를 수 있다(저작 JSON은 “ ”, 렌더는 그대로). */
const core = (q: string) => q.replace(/[“”"]/g, "").trim();

/**
 * 이 책이 48권 중 어느 것인가 — FE는 분기(A/B)를 모른다(`selectAppendixWords`가 책을 읽어 낱말을 고르는 것과 같은 이유).
 * 테마·배경이 같은 후보 중 **인용문이 전부 산문에 있는** 것을 고른다. 없으면 null — 호출부는 끼우지 않는다.
 */
export function resolveTalkBook(
  args: { theme: string; background: string; pages: ReadonlyArray<{ number: number; content?: string }> },
  books: readonly TalkBook[] = TALK_BOOKS,
): TalkBook | null {
  const prose = args.pages.map((p) => p.content ?? "").join("\n");
  const hits = books.filter((b) => b.theme === args.theme && b.background === args.background)
    .filter((b) => quotesOf(b).every((q) => prose.includes(core(q))));
  return hits.length === 1 ? hits[0] : null;
}
```

- [ ] **Step 9: 통과 확인** — `node --test src/lib/talk/` → PASS · `npm run typecheck` → 클린
- [ ] **Step 10: Commit** — `git add src/lib/talk src/content/talk && git commit -m "feat(talk): 자료형·이름 치환·분기 역판정 + 마법 s0A 콘텐츠"`

---

### Task 4: 저작 게이트 `scripts/check_talk_content.ts`

**Files:**
- Create: `scripts/check_talk_content.ts`
- Modify: `package.json` scripts (`"talk-content": "node scripts/check_talk_content.ts"`, `verify`에 `&& npm run talk-content` 추가)
- Test: `scripts/check_talk_content.test.ts`

**Interfaces:**
- Produces: `checkTalkBook(book: TalkBook, prose: string | null): string[]`(위반 목록, 빈 배열 = 통과) · CLI exit 1 if any

- [ ] **Step 1: 실패 테스트**

```ts
// scripts/check_talk_content.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTalkBook } from "./check_talk_content.ts";
import { MAGIC_TALK } from "../src/content/talk/magic.ts";
import { readFileSync } from "node:fs";

const s0A = MAGIC_TALK[0];
const prose = (JSON.parse(readFileSync("docs/content/book-prose-candidates/magic-s0A-10p.json", "utf8")).pages as string[]).join("\n");

test("기준형 s0A는 0 위반", () => { assert.deepEqual(checkTalkBook(s0A, prose), []); });
test("‘왜’·«»·9어절·ask 3줄·도움말 ‘요’ 종결을 잡는다", () => {
  const bad = structuredClone(s0A);
  bad.items[0].ask = [["왜 그걸 골랐어?"], ["«이거» 하나 둘 셋 넷 다섯 여섯 일곱 어절이야"]];
  bad.items[0].help.why = "이렇게 하면 좋아요";
  const v = checkTalkBook(bad, prose);
  for (const key of ["왜", "«»", "8어절", "요 종결"]) assert.ok(v.some((m) => m.includes(key)), key + " 미탐지: " + v.join(" | "));
});
test("쪽 번호가 안 늘면 위반 · 인용문이 산문에 없으면 위반", () => {
  const bad = structuredClone(s0A);
  bad.items[1].scene.page = 1;
  bad.items[0].say = [[{ q: "“없는 말”" }]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("쪽 순서")));
  assert.ok(v.some((m) => m.includes("인용문")));
});
```

- [ ] **Step 2: 실패 확인** — `node --test scripts/check_talk_content.test.ts` → FAIL

- [ ] **Step 3: 구현**

```ts
// scripts/check_talk_content.ts
/**
 * 토론 콘텐츠 게이트 — 스펙 §3.5. `npm run talk-content` · `npm run verify`에 편입.
 * 수치는 편집장 승인 기준형(magic s0A) 실측 예산이다(한 줄 ≤ 8어절 · 도움말 행 ≤ 72자 · 칩 ≤ 30자).
 */
import { readFileSync, existsSync } from "node:fs";
import { TALK_BOOKS } from "../src/content/talk/index.ts";
import { lineToText } from "../src/lib/talk/fillHero.ts";
import { appendixBackgroundsFor, appendixThemes } from "../src/lib/appendix/wordDictionary.ts";
import type { TalkBook, TalkLine } from "../src/lib/talk/talkTypes.ts";

const HERO = "토리";
const EMOJI = /\p{Extended_Pictographic}/u;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const core = (q: string) => q.replace(/[“”"]/g, "").trim();

export function checkTalkBook(book: TalkBook, prose: string | null): string[] {
  const v: string[] = [];
  const at = (n: number, m: string) => v.push(`${book.theme}/${book.background}/${book.branch} 문항${n}: ${m}`);
  if (book.items.length !== 2) v.push(`${book.theme}/${book.background}/${book.branch}: 문항 수 ${book.items.length} ≠ 2`);
  if (book.items[0]?.kind !== "wish") at(1, "kind는 wish");
  if (!["self", "other"].includes(book.items[1]?.kind ?? "")) at(2, "kind는 self 또는 other");
  if (!(book.items[0]?.scene.page < book.items[1]?.scene.page)) at(2, `쪽 순서 — ${book.items[0]?.scene.page} → ${book.items[1]?.scene.page}`);
  for (const it of book.items) {
    const childLines: TalkLine[] = [...it.say, ...it.ask];
    for (const ln of childLines) {
      const t = lineToText(ln, HERO);
      if (words(t) > 8) at(it.n, `8어절 초과(${words(t)}): ${t}`);
      if (/왜/.test(t)) at(it.n, `‘왜’ 금지: ${t}`);
      if (/라고 말하며/.test(t)) at(it.n, `글말 연결어미: ${t}`);
      if (/[«»]/.test(t)) at(it.n, `«» 금지: ${t}`);
      if (EMOJI.test(t)) at(it.n, `이모지: ${t}`);
    }
    if (it.ask.length !== 2) at(it.n, `ask는 2줄(${it.ask.length})`);
    if (!/(있어|좋겠어|볼래)\?$/.test(lineToText(it.ask[0], HERO))) at(it.n, `ask 첫 줄은 경험 확인 꼴: ${lineToText(it.ask[0], HERO)}`);
    if (it.kind !== "wish") {
      const last = lineToText(it.say[it.say.length - 1], HERO);
      if (!/^나도 /.test(last)) at(it.n, `마지막 서술 줄은 「나도 ~」 다리: ${last}`);
    }
    for (const [k, t] of Object.entries(it.help)) {
      if (t.length > 72) at(it.n, `도움말 ${k} 72자 초과(${t.length})`);
      if (/요[.!?]?$/.test(t.trim())) at(it.n, `도움말 ${k} 요 종결 — 합니다체로: ${t}`);
    }
    const whens = it.follow.map((f) => f.when).join("|");
    if (whens !== "바로 대답하면|모른다고 하면|다른 얘기를 하면") at(it.n, `칩 라벨 고정 위반: ${whens}`);
    for (const f of it.follow) if (f.say.length > 30) at(it.n, `칩 30자 초과: ${f.say}`);
    if (!it.follow[2].say.startsWith("그 얘기도 좋아")) at(it.n, `셋째 칩은 「그 얘기도 좋아」로 시작`);
    if (prose !== null) {
      for (const ln of childLines) for (const p of ln) {
        if (typeof p !== "string" && !prose.includes(core(p.q))) at(it.n, `인용문이 산문에 없음: ${p.q}`);
      }
    }
  }
  return v;
}

/** 배경 → 시드 인덱스(팔레트 순서) → 산문 파일 `docs/content/book-prose-candidates/<theme>-s<seed><branch>-10p.json` */
export function proseFor(book: TalkBook): string | null {
  const seed = appendixBackgroundsFor(book.theme).indexOf(book.background);
  if (seed < 0) return null;
  const path = `docs/content/book-prose-candidates/${book.theme}-s${seed}${book.branch}-10p.json`;
  if (!existsSync(path)) return null;
  return (JSON.parse(readFileSync(path, "utf8")).pages as string[]).join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const violations: string[] = [];
  for (const b of TALK_BOOKS) {
    const prose = proseFor(b);
    if (prose === null) violations.push(`${b.theme}/${b.background}/${b.branch}: 산문 파일 없음(배경 이름 또는 시드 확인)`);
    violations.push(...checkTalkBook(b, prose));
  }
  // 저작 진행판 — 테마별 몇 권이 들어왔나(미착수는 결함이 아니라 «아직»)
  for (const theme of appendixThemes()) {
    const have = TALK_BOOKS.filter((b) => b.theme === theme).length;
    console.log(`${theme.padEnd(10)} ${have}/8`);
  }
  if (violations.length) { console.error(violations.join("\n")); process.exit(1); }
  console.log(`talk-content: ${TALK_BOOKS.length}권 · 위반 0`);
}
```

- [ ] **Step 4: 통과 확인** — `node --test scripts/check_talk_content.test.ts && node scripts/check_talk_content.ts` → PASS, `magic 1/8 … talk-content: 1권 · 위반 0`
- [ ] **Step 5: package.json** — `"talk-content": "node scripts/check_talk_content.ts"` 추가, `verify` 끝에 `&& npm run talk-content`. Run `npm run talk-content` → 0.
- [ ] **Step 6: Commit** — `git add scripts/check_talk_content.ts scripts/check_talk_content.test.ts package.json && git commit -m "feat(talk): 저작 게이트 check_talk_content — verify 편입"`

---

### Task 5: 오른쪽 종이 `TalkPage`

**Files:**
- Create: `src/components/talk/TalkPage.tsx`
- Test: `src/components/talk/TalkPage.test.tsx`, `src/components/talk/talkSilence.test.tsx`

**Interfaces:**
- Consumes: `TalkItem`, `fillHero`/`lineToText`(Task 3), `useAppendixAudio`(`@/hooks/useAppendixAudio`), `BrandFace`, `ProgressStars`, `Button`, lucide `Play`/`ChevronDown`/`CornerDownRight`
- Produces: `TalkPage({ item, heroName, position, total, roomy, narrow, tts, variant: "desk" | "phone" })` — `position`은 뒤 4장 중 몇 번째(3·4)

- [ ] **Step 1: 실패 테스트 — 구조·정적성**

```tsx
// src/components/talk/TalkPage.test.tsx
import { test, expect } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { TalkPage } from "./TalkPage";
import { MAGIC_TALK } from "@/content/talk/magic";

const item = MAGIC_TALK[0].items[1];
const base = { item, heroName: "토리", position: 4, total: 4, roomy: true, narrow: false, tts: { storyId: "s1", childName: "토리" }, variant: "desk" as const };

test("말풍선 둘 — ①서술 ②질문. 책 대사는 “ ” + 대사 색", () => {
  render(<TalkPage {...base} />);
  expect(screen.getByTestId("talk-say").textContent).toContain("토리 가슴이 쿵쾅쿵쾅 뛰었어.");
  expect(screen.getByTestId("talk-ask").textContent).toContain("언제 그래?");
});
test("도움말은 접혀 있고, 펼치면 두 행 + 칩 3 — 질문 노드는 같은 노드", () => {
  render(<TalkPage {...base} />);
  const ask = screen.getByTestId("talk-ask");
  expect(screen.queryByTestId("talk-help-body")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  expect(screen.getByTestId("talk-help-body")).toBeTruthy();
  expect(screen.getAllByRole("button", { pressed: false }).length).toBeGreaterThanOrEqual(3);
  fireEvent.click(screen.getByRole("button", { name: "모른다고 하면" }));
  expect(screen.getByTestId("talk-follow").textContent).toContain("처음 가는 곳에 갈 때는 어때?");
  expect(screen.getByTestId("talk-ask").isSameNode(ask)).toBe(true);
});
```

- [ ] **Step 2: 실패 테스트 — 읽어줄게는 스코프 재생만**

```tsx
// 같은 파일 끝 — useAppendixAudio를 모킹
import { vi } from "vitest";
const play = vi.fn();
vi.mock("@/hooks/useAppendixAudio", () => ({ useAppendixAudio: () => ({ play }) }));
test("읽어줄게 = ①+② 한 번, scoped:true (이름 실린 문장은 전역 q9/ 금지 — P0-4)", () => {
  render(<TalkPage {...base} />);
  fireEvent.click(screen.getByRole("button", { name: /읽어줄게/ }));
  expect(play).toHaveBeenCalledTimes(1);
  expect(play.mock.calls[0][1]).toEqual({ scoped: true });
  expect(String(play.mock.calls[0][0])).toContain("언제 그래?");
});
```
(⚠️ `vi.mock`은 파일 최상단으로 호이스팅된다 — 두 테스트 블록을 한 파일에 두면 첫 테스트도 모킹을 쓴다. 상관없다: 첫 테스트는 소리를 안 누른다.)

- [ ] **Step 3: 실패 테스트 — 소스 게이트(자동재생·효과 0)**

```tsx
// src/components/talk/talkSilence.test.tsx
import { test, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
/** 부록 `appendixSilence.test.tsx`와 같은 계약 — 토론 종이는 손대기 전에 움직이지도 말하지도 않는다. */
const DIR = "src/components/talk";
const BANNED = [/autoPlay/, /auto:\s*true/, /animate-(pulse|bounce|twinkle|bob|wiggle)/, /setInterval/, /animate-pop[^\s"']*\s*["']?\s*\}/];
test("토론 소스에 자동재생·맥동·낱말 등장 흔적 0", () => {
  for (const name of readdirSync(DIR)) {
    if (!/\.tsx?$/.test(name) || name.includes(".test.")) continue;
    const text = readFileSync(join(DIR, name), "utf8");
    for (const re of BANNED) expect(text, `${name}: ${re}`).not.toMatch(re);
  }
});
test("질문 말풍선에 글자 단위 span 등장(낱말 차르륵) 없음", () => {
  const text = readFileSync(join(DIR, "TalkPage.tsx"), "utf8");
  expect(text).not.toMatch(/split\(\/\\s/);
});
```

- [ ] **Step 4: 구현**

```tsx
// src/components/talk/TalkPage.tsx
import { useEffect, useRef, useState } from "react";
import { ChevronDown, CornerDownRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandFace } from "@/components/ui/BrandFace";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { useAppendixAudio, type AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { fillHero, lineToText } from "@/lib/talk/fillHero";
import type { TalkItem, TalkLine } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";

export interface TalkPageProps {
  item: TalkItem;
  heroName: string;
  /** 뒤 4장 중 몇 번째인가(낱말놀이 2 뒤라 3·4) — 별 트레일 */
  position: number;
  total: number;
  roomy: boolean;
  narrow: boolean;
  tts: AppendixTtsScope;
  variant: "desk" | "phone";
  className?: string;
}

/** 한 줄 = 한 호흡(책 본문 조판과 같은 규칙). {q}는 “ ” + 대사 색으로 독립한다. */
function Lines({ lines, heroName, className }: { lines: readonly TalkLine[]; heroName: string; className?: string }) {
  return (
    <>
      {lines.map((ln, i) => (
        <span key={i} className={cn("block", i > 0 && "mt-[0.2em]", className)}>
          {ln.map((p, j) =>
            typeof p === "string"
              ? <span key={j}>{fillHero(p, heroName)}</span>
              : <span key={j} className="font-semibold text-book-dialogue">{fillHero(p.q, heroName)}</span>,
          )}
        </span>
      ))}
    </>
  );
}

/**
 * 토론 오른쪽 종이 — 밀리가 ①말해 주고 ②묻는다. 움직이는 것은 도움말 펼침 한 덩어리뿐(`animate-pop` 1회).
 * 🔴 질문 말풍선은 어떤 상태 변화에도 다시 그리지 않는다 — 상태는 도움말·칩에만 있다.
 * 🔴 읽어줄게는 ①+②를 **스코프 재생**한다 — ①에 주인공 이름이 실려 전역 q9/에 못 앉는다(P0-4).
 */
export function TalkPage({ item, heroName, position, total, roomy, narrow, tts, variant, className }: TalkPageProps) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const { play } = useAppendixAudio(true, tts);
  const phone = variant === "phone";
  const helpRef = useRef<HTMLDivElement | null>(null);
  /* 폰은 펼치면 도움말이 아래로 자란다 — 도움말 컨테이너만 보이게 끌어올린다(질문 노드는 그대로). 사용자 탭의 결과라 자동재생이 아니다. */
  useEffect(() => { if (open && phone) helpRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [open, phone]);
  const readText = [...item.say, ...item.ask].map((ln) => lineToText(ln, heroName)).join(" ");
  const kindLabel = item.kind === "wish" ? "우리 책" : "속마음";

  return (
    <div
      data-testid="talk-page"
      className={cn(
        "flex min-h-0 flex-col overflow-x-hidden overflow-y-auto font-sans",
        phone ? "relative z-[1] -mt-[26px] flex-1 gap-1 rounded-t-[18px] bg-paper px-4 pt-2.5 pb-1 shadow-[0_-8px_20px_rgba(0,0,0,0.08)]" : "h-full gap-2.5 px-8 pt-5 pb-4",
        className,
      )}
    >
      {!phone && (
        <div className="flex items-center justify-between">
          <ProgressStars total={total} current={position} />
          <span className="text-xs font-semibold text-muted-foreground">{kindLabel}</span>
        </div>
      )}
      <div className="flex items-start gap-2.5">
        <BrandFace size={phone ? 36 : 48} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="pl-1 text-xs font-semibold text-muted-foreground">밀리</span>
          <div data-testid="talk-say" className={cn("rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep text-foreground/90", phone ? "px-2.5 py-1.5 text-[13.5px] leading-[1.38]" : "px-4 py-3 text-base leading-relaxed")}>
            <Lines lines={item.say} heroName={heroName} />
          </div>
          <div data-testid="talk-ask" className={cn("rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep font-medium", phone ? "px-2.5 py-1.5 text-[15px] leading-[1.45]" : "px-4 py-3 text-[19px] leading-relaxed")}>
            <Lines lines={item.ask} heroName={heroName} />
          </div>
          <Button type="button" variant="default" size="sm" className={cn("self-start rounded-full font-extrabold", phone ? "h-[26px] px-3 text-[13px]" : "h-9 px-3.5")} onClick={() => void play(readText, { scoped: true })}>
            <Play aria-hidden /> 읽어줄게
          </Button>
        </div>
      </div>

      <div ref={helpRef} className={cn("mt-auto flex flex-col border-t border-border/60 pt-1", phone ? "gap-1.5" : "gap-2")}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn("flex w-full items-center justify-between rounded-xl px-1 text-left text-sm font-semibold text-muted-foreground", phone ? "min-h-8" : "min-h-10")}
        >
          <span>부모님을 위한 도움말</span>
          <ChevronDown aria-hidden className={cn("h-[18px] w-[18px] transition-transform duration-200", open && "rotate-180")} />
        </button>
        {open && (
          <div data-testid="talk-help-body" className="flex flex-col gap-2">
            <div className="animate-pop flex flex-col px-1">
              {([["알 수 있는 것", item.help.learn], ["묻는 이유", item.help.why]] as const).map(([lbl, text], i) => (
                <div key={lbl} className={cn("grid grid-cols-[5.4em_1fr] items-start gap-x-3.5 py-[5px]", i > 0 && "border-t border-border/70")}>
                  <span className="pt-[3px] text-xs font-semibold tracking-wide text-muted-foreground">{lbl}</span>
                  <p className={cn("m-0 break-keep leading-normal text-foreground", phone ? "text-[13px]" : "text-[13.5px]")}>{text}</p>
                </div>
              ))}
            </div>
            <div className="animate-pop flex flex-wrap gap-1.5 [animation-delay:60ms]">
              {item.follow.map((f, i) => (
                <button key={f.when} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)}
                  className={cn("rounded-full border border-border/60 bg-card font-semibold text-foreground transition-transform active:scale-[0.96]", phone ? "h-8 px-2.5 text-[13px]" : "h-9 px-3.5 text-sm", picked === i && "ring-2 ring-primary")}>
                  {f.when}
                </button>
              ))}
            </div>
            {picked !== null && (
              <div data-testid="talk-follow" className={cn("flex items-start gap-2 px-1 break-keep text-foreground", phone ? "text-sm" : "text-base")}>
                <CornerDownRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{fillHero(item.follow[picked].say, heroName)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
```
`text-book-dialogue`·`bg-paper`가 Tailwind 토큰으로 있는지 확인(`grep -n "book-dialogue\|paper" tailwind.config.ts`) — 없으면 `text-[hsl(var(--book-dialogue))]`로 쓴다(새 hex 금지).

- [ ] **Step 5: 통과 확인** — `npx vitest run src/components/talk` → PASS 3파일 · `npm run typecheck` 클린
- [ ] **Step 6: Commit** — `git add src/components/talk && git commit -m "feat(talk): TalkPage — 두 말풍선·읽어줄게(스코프)·접힌 도움말·칩, 자동재생 0"`

---

### Task 6: 왼쪽 종이와 리프 조립 `buildTalkLeaves`

**Files:**
- Create: `src/components/talk/talkPages.tsx`
- Test: `src/components/talk/talkPages.test.tsx`

**Interfaces:**
- Consumes: `TalkPage`(Task 5), `ImagePage`(`@/components/book/BookPages`), `PAGE_SHELL`(`@/components/book/BookPages`), `useFlipIsolation`(`@/hooks/useFlipIsolation`), `isRoomyPage`(`@/lib/appendix/pageSize`), `TalkBook`
- Produces:
  ```ts
  buildTalkLeaves(args: {
    book: TalkBook; heroName: string; mobileSpread: boolean; pageSide: number;
    pages: ReadonlyArray<{ number: number; imageUrl?: string; isGeneratingImage?: boolean }>;
    tts: AppendixTtsScope; backOffset: number;   // 앞에 선 낱말놀이 장수(=2) — 별 트레일 자리
    backTotal: number;                           // 뒤 4장
  }): ReactElement[]
  ```

- [ ] **Step 1: 실패 테스트**

```tsx
// src/components/talk/talkPages.test.tsx
import { test, expect } from "vitest";
import { buildTalkLeaves } from "./talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";

const pages = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, imageUrl: `/img/${i + 1}.webp` }));
const base = { book: MAGIC_TALK[0], heroName: "토리", pageSide: 576, pages, tts: { storyId: "s1", childName: "토리" }, backOffset: 2, backTotal: 4 };

test("데스크탑 = 문항당 2리프(왼 삽화·오른 토론) → 4, 폰 = 문항당 1리프 → 2", () => {
  expect(buildTalkLeaves({ ...base, mobileSpread: false })).toHaveLength(4);
  expect(buildTalkLeaves({ ...base, mobileSpread: true })).toHaveLength(2);
});
test("리프 배열에 falsy 없음(react-pageflip cloneElement(null) 크래시 방지)", () => {
  for (const leaf of buildTalkLeaves({ ...base, mobileSpread: false })) expect(leaf).toBeTruthy();
});
test("왼쪽 삽화는 scene.page의 그림 — 1쪽·7쪽", () => {
  const leaves = buildTalkLeaves({ ...base, mobileSpread: false });
  expect(JSON.stringify(leaves[0].props)).toContain("/img/1.webp");
  expect(JSON.stringify(leaves[2].props)).toContain("/img/7.webp");
});
```

- [ ] **Step 2: 실패 확인** — `npx vitest run src/components/talk/talkPages.test.tsx` → FAIL

- [ ] **Step 3: 구현**

```tsx
// src/components/talk/talkPages.tsx
import { forwardRef, type ReactElement } from "react";
import { ImagePage, PAGE_SHELL } from "@/components/book/BookPages";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import type { AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { isRoomyPage } from "@/lib/appendix/pageSize";
import type { TalkBook } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";
import { TalkPage } from "./TalkPage";

export interface BuildTalkLeavesArgs {
  book: TalkBook;
  heroName: string;
  mobileSpread: boolean;
  /** 리프 한 변 px — 부록과 같은 축(`leafShortSide`). 뷰포트로 나누지 않는다. */
  pageSide: number;
  pages: ReadonlyArray<{ number: number; imageUrl?: string; isGeneratingImage?: boolean }>;
  tts: AppendixTtsScope;
  /** 앞에 선 뒤장 수(낱말놀이 2) — 별 트레일에서 토론은 3·4번째 */
  backOffset: number;
  backTotal: number;
}

/**
 * 토론 리프. 데스크탑 = 왼쪽 그 책의 쪽 삽화(`ImagePage` 그대로) · 오른쪽 `TalkPage`.
 * 폰 = 한 리프: 그림 띠(140px) 위로 종이 카드가 올라온다(목업 v3.3).
 * ⚠️ 반환 배열에 falsy가 섞이면 react-pageflip이 크래시한다(부록 선례) — 항상 요소만.
 */
export function buildTalkLeaves({ book, heroName, mobileSpread, pageSide, pages, tts, backOffset, backTotal }: BuildTalkLeavesArgs): ReactElement[] {
  const roomy = isRoomyPage(pageSide);
  const narrow = pageSide < 340;
  return book.items.flatMap((item, i) => {
    const page = pages.find((p) => p.number === item.scene.page) ?? { number: item.scene.page };
    const position = backOffset + i + 1;
    if (!mobileSpread) {
      return [
        <ImagePage key={`talk-img-${item.n}`} page={page} />,
        <TalkLeaf key={`talk-${item.n}`}>
          <TalkPage item={item} heroName={heroName} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="desk" />
        </TalkLeaf>,
      ];
    }
    return [
      <TalkLeaf key={`talk-m-${item.n}`}>
        <div className="relative h-[140px] shrink-0 overflow-hidden bg-muted">
          {page.imageUrl && <img src={page.imageUrl} alt="" className="h-full w-full object-cover" />}
          <span className="absolute right-3 top-2.5 rounded-full bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            {item.kind === "wish" ? "우리 책" : "속마음"} · {position}/{backTotal}
          </span>
        </div>
        <TalkPage item={item} heroName={heroName} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="phone" />
      </TalkLeaf>,
    ];
  });
}

/** react-pageflip 계약: 리프는 forwardRef 필수. 눌림은 안쪽 셸에서 격리(`useFlipIsolation`) — 부록 `MobileAppendixLeaf`와 같다. */
const TalkLeaf = forwardRef<HTMLDivElement, { children: React.ReactNode }>(({ children }, ref) => {
  const inner = useFlipIsolation<HTMLDivElement>();
  return (
    <div ref={ref} className="book-page h-full font-sans">
      <div ref={inner} className={cn(PAGE_SHELL, "flex h-full flex-col")}>{children}</div>
    </div>
  );
});
TalkLeaf.displayName = "TalkLeaf";
```

- [ ] **Step 4: 통과 확인** — `npx vitest run src/components/talk` → PASS · typecheck 클린
- [ ] **Step 5: Commit** — `git add src/components/talk/talkPages.tsx src/components/talk/talkPages.test.tsx && git commit -m "feat(talk): buildTalkLeaves — 데스크탑 2리프/폰 1리프, 왼쪽은 그 책의 쪽 삽화"`

---

### Task 7: 책에 배선 — `PreviewStory` · 진행 바 · 폴백

**Files:**
- Modify: `src/pages/PreviewStory.tsx:3440-3466` (리프 조립), `:2799-2852` (진행 바·퍼널), 상단 import
- Modify: `src/lib/pageStrip.ts:50-100` (`talkCount` 입력, `kind:"talk"` 칸), `src/components/book/PageStrip.tsx:63,100` (라벨·점프)
- Modify: `src/lib/funnelClient.ts:96-98` (`talk_opened` 스테이지)
- Test: `src/lib/pageStrip.test.ts`(기존 파일에 추가), `src/lib/appendix/appendixFunnelWiring.test.ts`(토론 스테이지 소스 가드 추가)

**Interfaces:**
- Consumes: `isBookTalkEnabled`, `resolveTalkBook`, `buildTalkLeaves`, `buildAppendixLeaves({slotCount})`
- Produces: `StripInput.talkCount?: number` · `StripCell { kind: "talk"; page: number; slot: number }` · 퍼널 스테이지 `"talk_opened"`

- [ ] **Step 1: 실패 테스트 — pageStrip**

```ts
// src/lib/pageStrip.test.ts — 추가
test("talkCount=2면 낱말놀이 칸 뒤에 토론 칸 2개, 쪽 번호 단조 증가", () => {
  const cells = buildStrip({ storyPageCount: 10, freePreviewPages: 10, hasPaid: true, appendixCount: 2, appendixEntry: 11, talkCount: 2 });
  const tail = cells.slice(-4);
  assert.deepEqual(tail.map((c) => c.kind), ["appendix", "appendix", "talk", "talk"]);
  assert.deepEqual(tail.map((c) => c.page), [11, 12, 13, 14]);
});
```

- [ ] **Step 2: 구현 — pageStrip**

```ts
// src/lib/pageStrip.ts — StripCell 유니온에 추가
  | { kind: "talk"; page: number; slot: number }
// StripInput에 추가
  /** 토론 칸 수(「낱말놀이 2 → 토론 2」면 2). 낱말놀이 칸 **뒤**에 선다. */
  talkCount?: number;
// buildStrip — appendix 블록 바로 뒤에 추가
  const talkCount = Math.max(0, input.talkCount ?? 0);
  if (talkCount > 0 && input.appendixEntry !== undefined) {
    const start = input.appendixEntry + appendixCount;
    for (let s = 1; s <= talkCount; s++) cells.push({ kind: "talk", page: start + s - 1, slot: s });
  }
```
`PageStrip.tsx`: 라벨 prop `talkLabel = "이야기해요"` 추가, `kind === "talk"` 칸은 appendix 칸과 같은 모양·같은 `onJump(cell.page)`. `activeCellIndex`는 `page` 단조 증가에 기대므로 추가 수정 없음.

- [ ] **Step 3: 퍼널 스테이지** — `funnelClient.ts` 유니온에 `| 'talk_opened'` 추가. `appendixFunnelWiring.test.ts`에 소스 가드 한 줄: `preview.includes('trackFunnel("talk_opened")')` (PreviewStory가 토론 첫 쪽 도달 시 쏜다).

- [ ] **Step 4: PreviewStory 배선**

```tsx
// import
import { isBookTalkEnabled } from "@/lib/bookTalkFlag";
import { resolveTalkBook } from "@/lib/talk/resolveTalkBook";
import { buildTalkLeaves } from "@/components/talk/talkPages";

// appendixWords 바로 아래
/**
 * 토론 2문항 — 「낱말놀이 2 → 토론 2」(VITE_BOOK_TALK). 한국어 책에서만, 그리고 이 책의
 * 분기를 산문 인용문으로 역판정해 **맞는 후보가 하나일 때만** 끼운다(resolveTalkBook).
 * 못 맞추면 null → 종전 부록 4슬롯으로 폴백(책 길이가 안 바뀐다).
 */
const talkBook = useMemo(() => {
  if (!isBookTalkEnabled() || bookLang !== "ko") return null;
  const theme = typeof storyData?.theme === "string" ? storyData.theme : "";
  const background = backgroundFromFactPack(storyData?.factPack);
  // 본문이 다 오기 전엔 판정하지 않는다 — appendixWords의 `whole`과 같은 규칙(앞부분만 보면 분기를 잘못 고른다)
  if (!theme || !background || storyPages.length < STORYBOOK_PAGE_COUNT) return null;
  return resolveTalkBook({ theme, background, pages: storyPages });
}, [storyData?.theme, storyData?.factPack, storyPages, bookLang]);
const appendixSlotCount: 2 | 4 = talkBook ? 2 : 4;
```

```tsx
// 리프 조립 — 부록 호출에 slotCount 추가, 그 뒤에 토론
                    ...(hasAppendix
                      ? buildAppendixLeaves({ /* 기존 인자 그대로 */ slotCount: appendixSlotCount })
                      : []),
                    /* 토론 2문항 — 낱말놀이 뒤, 뒤표지 앞. 책이 대화로 끝난다(스펙 §4). */
                    ...(hasAppendix && talkBook
                      ? buildTalkLeaves({
                          book: talkBook,
                          heroName: characterName,
                          mobileSpread,
                          pageSide: leafShortSide(bookWidth, bookHeight),
                          pages: displayPages,
                          tts: { storyId: sessionStorage.getItem("dbStoryId"), childName: authorName },
                          backOffset: appendixSlotCount,
                          backTotal: appendixSlotCount + 2,
                        })
                      : []),
```
진행 바(`PageStrip` 호출): `appendixCount={appendixSlotCount}` · `talkCount={talkBook ? 2 : 0}`. 퍼널: `readStoryPage >= appendixEntryPage(STORYBOOK_PAGE_COUNT) + appendixSlotCount && talkBook` 일 때 `trackFunnel("talk_opened")` 1회(appendix_opened와 같은 가드 패턴).

- [ ] **Step 5: 통과 확인** — `npm test && npm run typecheck` → PASS. 로컬 `npm run dev` + `.env.local`에 `VITE_BOOK_TALK=on`으로 결제 책(마법 s0A) 열어 **뒤 4장 = 듣고 찾기 · 뜻 알기 · 토론 1 · 토론 2** 확인(CDP 스크린샷 2장 — 데스크탑·폰). OFF로 재기동 → 종전 4장 그대로.
- [ ] **Step 6: Commit** — `git commit -am "feat(talk): PreviewStory 배선 — 낱말놀이 2 → 토론 2, 진행 바 talk 칸, talk_opened"`

---

### Task 8: 하네스 시트 `scripts/talk_sheet.mjs` + DesignPreview 토론 절

**Files:**
- Modify: `src/pages/DesignPreview.tsx:520-560` (부록 QA 절 옆에 「토론 2장 — 실물 QA」 절: 마법 s0A 콘텐츠로 `buildTalkLeaves` 렌더, 뷰포트 알약 재사용)
- Create: `scripts/talk_sheet.mjs` (apx_sheet.mjs 복제 — SLOTS를 `["토론 1 · 소원", "토론 2 · 내 마음"]`, 상태 2종(접힘·펼침+칩) × 치수 6 = 24컷, 각 컷에 `scrollHeight - clientHeight` 수치 곁들임)

- [ ] **Step 1: DesignPreview 절** — 기존 「부록 4장 — 실물 QA」 절 바로 아래, 같은 뷰포트 알약을 쓰는 절을 추가하고 알약 라벨을 `토론 1 · 소원` / `토론 2 · 내 마음`으로 — `talk_sheet.mjs`의 `SLOTS`와 **같은 글자**.
- [ ] **Step 2: 시트 스크립트** — `apx_sheet.mjs`를 복사해 상수 3개만 바꾼다(`SLOTS`, 기본 out `/tmp/talk-sheet`, 컷마다 도움말 토글 클릭 후 둘째 컷). 넘침 수치는 `document.querySelector('[data-testid="talk-page"]')`의 `scrollHeight - clientHeight`.
- [ ] **Step 3: 실측** — `npm run dev` → `node scripts/talk_sheet.mjs --out /tmp/talk/after` → 데스크탑 1440·노트북 1180 펼침 넘침 0, 아이폰 390·좁은 폰 320 접힘 넘침 0. 시트 html을 편집장 아티팩트로 발행(판정은 눈).
- [ ] **Step 4: Commit** — `git add scripts/talk_sheet.mjs src/pages/DesignPreview.tsx && git commit -m "chore(talk): 하네스 시트 — 2문항 × 2상태 × 6치수"`

---

### Task 9: 소비자 문구 전수 — 「낱말놀이 4장」 → 「낱말놀이 2장 + 이야기 나누기 2장」

**Files:**
- Modify: `src/lib/checkoutProduct.ts:198,305-306` · `src/components/PaywallGate.tsx:187-189` · `src/pages/ProductInfo.tsx:59` · `src/lib/bookShellCopy.ts:62` 부근 · `src/pages/HomePage.tsx`(APPENDIX_PAGE_COUNT 사용처) · `src/components/sample/SampleBookViewer.tsx:188,350`
- Test: `src/lib/checkoutProduct.test.ts`(문구 스냅샷 갱신), 새 `src/lib/backMatterCopy.test.ts`

**Interfaces:**
- Produces: `src/lib/backMatterCopy.ts` — `backMatterParen(flagOn: boolean): string` = ON `(본문 10장 + 낱말놀이 2장 + 이야기 나누기 2장)` / OFF 종전 문구. 모든 문구가 **이 하나**를 읽는다(세 곳이 세 값이 되지 않게).

- [ ] **Step 1: 실패 테스트**

```ts
// src/lib/backMatterCopy.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { backMatterParen, backMatterItems } from "./backMatterCopy.ts";
test("ON = 낱말놀이 2 + 이야기 나누기 2 · OFF = 종전 낱말놀이 4", () => {
  assert.match(backMatterParen(true), /낱말놀이.2장.+이야기 나누기.2장/);
  assert.match(backMatterParen(false), /낱말놀이.4장/);
  assert.equal(backMatterItems(true).length, 2);
});
test("소비자 문구 어디에도 「낱말놀이 4장」이 ON 상태로 남지 않는다 — 소스 가드", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["src/components/PaywallGate.tsx", "src/pages/ProductInfo.tsx", "src/lib/checkoutProduct.ts"]) {
    assert.ok(!/낱말놀이\s*4장/.test(readFileSync(f, "utf8")), `${f}: 하드코딩 「낱말놀이 4장」`);
  }
});
```

- [ ] **Step 2: 구현**

```ts
// src/lib/backMatterCopy.ts
import { STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT } from "@/lib/storyConstants";
const NB = "\u00a0";
/** 페이월 괄호·결제 시트·ProductInfo가 전부 여기 하나를 읽는다 — 세 곳이 세 값이 되지 않게. */
export function backMatterParen(flagOn: boolean): string {
  return flagOn
    ? `(본문${NB}${STORYBOOK_PAGE_COUNT}장${NB}+${NB}낱말놀이${NB}2장${NB}+${NB}이야기${NB}나누기${NB}2장)`
    : `(본문${NB}${STORYBOOK_PAGE_COUNT}장${NB}+${NB}낱말놀이${NB}${APPENDIX_PAGE_COUNT}장)`;
}
/** 결제 시트 항목 — 「이 책 전용」 표현 규칙(checkoutProduct.ts 머리 주석)은 그대로. */
export function backMatterItems(flagOn: boolean): string[] {
  return flagOn
    ? ["낱말놀이 2장 — 이 책 전용 낱말", "함께 이야기해요 2장 — 아이 속마음을 묻는 질문"]
    : [`교육 부록 낱말놀이 ${APPENDIX_PAGE_COUNT}장 — 이 책 전용`];
}
```
`checkoutProduct.ts`: `CHECKOUT_VOLUME_PAREN = backMatterParen(isBookTalkEnabled())`, 결제 시트 항목 배열에 `...backMatterItems(isBookTalkEnabled())`. `PaywallGate`·`ProductInfo`는 `CHECKOUT_VOLUME_PAREN`을 읽게(ProductInfo의 하드코딩 줄을 그 상수로). `SampleBookViewer`는 `appendixCount={talkBook ? 2 : APPENDIX_PAGE_COUNT}` + `talkCount={talkBook ? 2 : 0}`(샘플북 마법 s0A는 `resolveTalkBook`이 맞는다 — 맞으면 토론 리프도 끼운다).
- [ ] **Step 3: 통과 확인** — `npm test` (checkoutProduct 스냅샷 갱신 포함) · 로컬 ON에서 페이월 괄호 문구 캡처
- [ ] **Step 4: Commit** — `git commit -am "feat(talk): 소비자 문구 단일 소스 backMatterCopy — 낱말놀이 2 + 이야기 나누기 2"`

---

### Task 10: 랜딩 시연 — 낱말놀이 2비트 → 토론 2비트

**Files:**
- Modify: `src/lib/appendixDemoBeats.ts:161-171` (`DEMO_BEATS` → `[듣고 찾기, 뜻 알기, 토론 1, 토론 2]`, 토론 비트는 `MAGIC_TALK[0].items`를 읽는다 — 단일 소스), `src/lib/appendixDemoBeats.en.ts`(영어는 낱말놀이 2비트만), `src/components/AppendixDemo.tsx`(비트 3·4를 `TalkPage` 축소판으로 — 도움말 접힘 상태만, 자동 교대 규율 그대로)
- Test: `src/components/AppendixDemo.test.tsx`(비트 수·제목), `src/lib/appendixDemoBeats.test.ts`(토론 비트 문구가 콘텐츠와 같다)

- [ ] **Step 1: 실패 테스트**

```ts
// src/lib/appendixDemoBeats.test.ts — 추가
test("시연 비트 = 듣고 찾기 · 뜻 알기 · 토론 1 · 토론 2 — 토론 문구는 콘텐츠 단일 소스", () => {
  assert.deepEqual(DEMO_BEATS.map((b) => b.title), ["듣고 찾기", "뜻 알기", "함께 이야기해요", "함께 이야기해요"]);
  assert.equal(DEMO_BEATS[2].talk, MAGIC_TALK[0].items[0]);
});
```

- [ ] **Step 2: 구현** — `DemoBeat`에 `talk?: TalkItem` 추가; `AppendixDemo`가 `beat.talk`이면 오른쪽 종이에 `<TalkPage item={beat.talk} heroName="토리" position={3|4} total={4} roomy narrow={false} tts={{}} variant="desk" />`, 왼쪽 종이에 `/assets/sample-books/magic-s0A/p01.webp`·`p07.webp`. 시연 규율(자동 교대·reduced-motion 정지·언어 스위치)은 기존 코드 경로 그대로 — 비트 배열만 바뀐다.
- [ ] **Step 3: 통과 확인** — `npx vitest run src/components/AppendixDemo.test.tsx src/lib/appendixDemoBeats.test.ts` · 랜딩 로컬 캡처(데스크탑·폰) — `frontend` 스킬 체크
- [ ] **Step 4: Commit** — `git commit -am "feat(landing): 부록 시연 = 낱말놀이 2비트 → 토론 2비트"`

---

### Task 11: 문서 — ADR · DASHBOARD · PRODUCT · theme-pipeline · BACKLOG · 스레드 6·10편

**Files:**
- Create: `docs/decisions/00NN-back-matter-wordplay-2-talk-2.md` (NN = `ls docs/decisions | tail -1` + 1, 작성 직전 `git fetch` 후 확인 — ADR 번호 충돌 재발 금지)
- Modify: `docs/DASHBOARD.md:565-575` (부록 쿼리에 `talk_opened` 열 추가, 「네장전부완주」→「두장완주」), `docs/PRODUCT.md`(부록 설명), `docs/content/theme-pipeline.md`(「부록」 단계에 「토론 2문항 저작 → `npm run talk-content`」), `docs/BACKLOG.md`
- Marketing repo: `output/threads/…6편`·`…10편` 본문의 「낱말놀이 4장」 → 「낱말놀이 2장 + 아이 속마음을 묻는 질문 2개」(게시 전 — 10/7·10/13)

- [ ] **Step 1: ADR** — 템플릿(`docs/decisions/_template.md`) 그대로. Context = 스펙 §1 표 요약 · Decision = 뒤 4장 구성·순서·플래그 · Consequences = 글자 쌓기·질문하기 은퇴, 영어 토론 후속, 영상 범위 밖.
- [ ] **Step 2: DASHBOARD 쿼리** — `SUM(CASE WHEN stage = 'talk_opened' THEN count ELSE 0 END) AS 토론도달` 추가. `launchCriticalGuards.test.ts`·`budgetAlarm.test.ts`가 참조하는 스테이지 이름이 바뀌지 않았는지 `npm test`로 확인.
- [ ] **Step 3: 스레드** — 마케팅 리포 두 편 `post.md` 수정 후 `python3 scripts/check-threads-readable.py` 통과.
- [ ] **Step 4: Commit(둘)** — 제품 리포 `docs(talk): ADR·대시보드·제품 문서` / 마케팅 리포 `content(threads): 6·10편 뒤 4장 문구`

---

### Task 12: 48권 저작 라운드 (콘텐츠 — 코드 아님)

**Files:**
- Modify: `src/content/talk/{magic,family,adventure,friendship,growth,nature}.ts`
- Tool: `scripts/check_talk_content.ts`(Task 4) · 편집장 검수 = `copydesk` 규격 편집판 아티팩트(권 단위 격리, 문항마다 **그 쪽 샘플 그림을 옆에**)

- [ ] **Step 1: 장면 매핑표** — 테마별로 `public/assets/sample-books/`와 산문 JSON을 보며 권마다 (도입 마법 쪽, 위기 쪽, 예비 공감 쪽)를 뽑아 `docs/content/talk-scene-map.md` 표로(48행). 그림에 감정이 안 보이는 위기 쪽은 예비로 바꾸고 사유를 적는다.
- [ ] **Step 2: 마법 8권** — s0A 꼴로 7권 추가 → `npm run talk-content` 0 위반 → 편집판 아티팩트(문항 4칸 × 8권 = 32행, 각 행에 그림·①·②·도움말·칩 3) → 회신 적용 → 다시 게이트.
- [ ] **Step 3: 나머지 5테마** — 테마당 하루, 같은 루프. 테마 끝날 때마다 커밋 `content(talk): <theme> 8권`.
- [ ] **Step 4: 아이 1명 실플레이(PLAYTEST-QUEUE)** — 마법 s0A로 토론 2장을 실제로 묻고 어느 칩을 썼는지 기록. 사람 몫은 이 한 항목.

---

### Task 13: 마감 — 플래그 ON · 배포 · 라이브 실측

- [ ] **Step 1: 전체 게이트** — `npm run verify` 초록(talk-content 포함) · `npm run typecheck` · `talk_sheet` 넘침 0
- [ ] **Step 2: reviewer** — 비자명 변경이므로 reviewer 에이전트 1회(PASS 트레일러는 회신 **뒤에**) → PR → 편집장 머지
- [ ] **Step 3: 플래그** — Vercel Preview env `VITE_BOOK_TALK=on`으로 먼저 판정(미리보기 링크), 그다음 Production env ON → 재배포(VITE_는 번들에 박힌다)
- [ ] **Step 4: 라이브 실측** — 결제 책 1권: 뒤 4장 순서·읽어줄게(네트워크 탭에서 generate-tts가 `{storyId}/` 스코프로 가는지)·진행 바 칸 4·페이월 괄호 문구. 결과를 BACKLOG 종결 분류(merge)로.
