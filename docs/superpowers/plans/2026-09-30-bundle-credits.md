# 번들·이용권 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 결제 시트에서 1·3·5권을 고를 수 있게 하고, 남은 권수를 이용권으로 보관해 다음 이야기에서 자동으로 쓰이게 한다.

**Architecture:** 결제 원장(`payment_orders`)은 구조를 거의 건드리지 않는다 — 열 두 개(`credits_granted`, `product_key`)만 더하고 `story_id`의 NOT NULL만 푼다(법정 5년 보존 대상이라 파괴적 변경 금지). 잔량은 새 테이블 `story_credits`가 소유하고, service role만 쓴다. 페이월은 **잔량이 있으면 뜨지 않고** 서버가 이용권 1개를 차감해 그 책을 연다 — 아이 화면에는 재화가 단 한 곳도 노출되지 않는다.

**Tech Stack:** Supabase(Postgres + Edge Functions/Deno) · React 18 + TS · Toss 결제위젯 v2 · node:test(로직) + vitest(컴포넌트)

**Spec:** 아티팩트 「런칭 상품 계획」 <https://claude.ai/code/artifact/f88675f0-94d0-4b60-bcde-af961b95ea35> (본 계획은 그 문서의 가격·화면 판정을 그대로 구현한다)

## 🔴 개정 — 편집장 확정 (2026-10-06)

> 아래가 **본문보다 우선**한다. Task 3·4는 이 절로 **대체**되고, Task 6·7은 이 절에 맞춰 읽는다.

### 확정된 다섯

| | 결정 | 값 |
|---|---|---|
| A | 결제 시트 3단 선택 | **세로 카드 3장** — 권당 가격을 작게 붙인다. 기본 선택 1권 |
| B | 남은 권수 노출 | **책장 상단 한 줄** — 「남은 이야기 2권」. 🔴 코인 그림·반짝임·숫자 배지 금지 |
| C | 재화 이름 | **「남은 이야기 N권」** — 세계관 사물(별·씨앗) **금지**. 사물이 되면 네 살이 모으고 조른다 |
| D | 유효기간 | **365일**, 결제 건마다 따로 계산 |
| E | 번들 부분 사용 환불 | **미사용분만 환불** — 쓴 권수는 불가, 남은 권수 × 권당 단가 |

### 왜 스키마가 바뀌는가 — 잔량 하나로는 D·E를 못 센다

본문 Task 3은 `story_credits(user_id, balance, updated_at)`, 즉 **정수 하나**였다. 그런데:

- **D** — 「결제 건마다 1년」이면 만료일이 건별로 다르다. `balance` 하나에는 만료가 들어갈 자리가 없다
  (본문 Global Constraints의 `CREDIT_VALID_DAYS`는 **소비부가 0인 상수**였다 — orphan).
- **E** — 권당 단가가 상품마다 다르다(`bundle3` 7,900 · `bundle5` 6,900). 두 번 산 사람의
  남은 2권이 **어느 결제의 것인지** 모르면 환불액을 계산할 수 없다.

→ 잔량을 **스칼라가 아니라 «구매 건(lot)»의 합**으로 바꾼다. 이것이 이 개정의 전부다.

```sql
-- story_credit_lots: 이용권을 «구매 건 단위»로 보관한다.
--
-- 왜 합계 열 하나가 아닌가: 유효기간이 결제일 기준이고(D), 환불이 권당 단가로 계산되므로(E)
-- «언제 산 몇 권이 얼마짜리였나»를 건별로 알아야 한다. 합계만 두면 둘 다 계산 불가다.
-- 잔량 = 만료 안 된 lot 들의 remaining 합. 별도 캐시 열을 두지 않는다(두 진실 금지).
create table if not exists public.story_credit_lots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  order_id    uuid not null references public.payment_orders(id),
  product_key text not null,
  granted     integer not null check (granted > 0),
  remaining   integer not null check (remaining >= 0),
  unit_price_krw integer not null check (unit_price_krw > 0),
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now(),
  check (remaining <= granted)
);

-- 같은 주문으로 두 번 적립되면 공짜 책이 생긴다. 승인 재시도·웹훅 중복이 실재하는 경로다.
create unique index if not exists story_credit_lots_order_uniq
  on public.story_credit_lots(order_id);

-- 잔량 조회는 «안 만료되고 남은 것»만 본다 — 쓰는 쪽이 매번 이 조건을 다시 쓰지 않게 인덱스를 둔다.
create index if not exists story_credit_lots_user_live
  on public.story_credit_lots(user_id, expires_at) where remaining > 0;

-- 클라이언트 접근 0 — service role 전용(payment_orders 와 같은 패턴).
-- 잔량을 클라가 쓸 수 있으면 무료로 책을 여는 경로가 열린다.
alter table public.story_credit_lots enable row level security;

-- 결제 원장에 «몇 권짜리를 샀는가»를 남긴다. 기존 행은 null(단권 시절).
alter table public.payment_orders add column if not exists credits_granted integer;
alter table public.payment_orders add column if not exists product_key text;

-- 책장에서 번들만 사는 경우 story_id 가 없다. 제약 «완화»만 하므로 기존 행은 영향 없다.
-- 🔴 열을 지우지 않는다 — 기존 주문의 대상 식별이 사라지면 환불 응대가 불가능해진다.
alter table public.payment_orders alter column story_id drop not null;
```

### 차감 순서 — 먼저 만료될 것부터

`expires_at` 오름차순으로 쓴다. 늦게 산 것을 먼저 쓰면 **먼저 산 것이 만료돼 사라진다** — 손님이 손해본다.
같은 만료일이면 `created_at` 오름차순.

### 환불 계산 (E)

한 주문의 환불액 = `remaining × unit_price_krw`. 쓴 권수는 환불하지 않는다.
🔴 **단권(`single`) 주문에는 lot 이 없다** — 이용권을 적립하지 않고 그 책을 바로 열기 때문이다.
단권 환불은 현행 `REFUND-OPS.md` 기준 그대로 간다(이 절은 번들에만 적용).

### 아이 화면 불변식 (B·C)

- 잔량 문자열은 `src/lib/creditCopy.ts` 한 곳에서만 만든다. 거기에 **코인·별·씨앗·개수 배지** 어휘를 금지하는 테스트를 건다.
- 책장 상단 한 줄은 **평서문**이다. 아이콘·애니메이션·색 배지 금지(금지선 MON-P0-001).
- 챗·게임·책 화면에는 잔량을 **넘기지 않는다** — props 로도 가지 않게 한다.

---

## Global Constraints

- **가격은 서버가 정한다.** 프런트는 상품 키(`single`/`bundle3`/`bundle5`)만 보내고 금액을 보내지 않는다. 현행 계약(`create-payment-order/index.ts:18-19` "금액 = 서버 상수 … 재계산 금지")을 그대로 유지한다.
- **가격 3줄**: `single` 9,900 · `bundle3` 23,700 · `bundle5` 34,500 (원). 표기는 「저렴」이고 「할인」이 아니다. 취소선에는 반드시 「따로 사면」 레이블을 붙인다.
- **아이 화면 노출 0.** 잔량·차감·구매 UI를 `ChatPaywall`·챗 화면·책 화면 어디에도 두지 않는다. 금지선 = MON-P0-001(«아이에게 말 거는 시각 언어 전부»).
- **기본 선택은 1권.** 비싼 쪽을 기본값으로 미리 고르지 않는다(다크패턴 금지).
- **`payment_orders`는 파괴적 변경 금지** — 전자상거래법상 5년 보존 대상(`20260730150000_create_payment_orders.sql:9-14`). 열 추가와 제약 완화만 허용, 삭제·타입 변경 금지.
- **`confirm-payment`의 금액 대조를 약화하지 않는다.** `assessTossApiResult`(`_shared/paymentLedger.ts:82-91`)의 `status === "DONE"` + `totalAmount === ledger.amount` + `orderId === ledger.id` 3중 대조는 그대로 둔다.
- **머지 금지 조건**: 라이브 결제 1건 실측이 끝나기 전에는 main에 머지하지 않는다. 브랜치에 머문다.
- 🔴 **서비스 제공기간 표기는 이 브랜치에서 건드리지 않는다.** `SERVICE_DELIVERY_PERIOD_LABEL`(`src/lib/checkoutProduct.ts`)은 토스 심사가 직접 보는 값이고 카드사 심사가 진행 중이다. 변경은 심사 완료 후 별도 커밋(Task 8).
- **이용권 유효기간 상수는 한 곳에만 둔다** — `CREDIT_VALID_DAYS`. 기본 365. 🔴 12개월 **초과 금지**(토스 정책상 입점 불가), 6개월 초과 시 가상계좌 사용 불가(현재 가상계좌 계약 없음).

---

## File Structure

| 파일 | 책임 | 신규/수정 |
|---|---|---|
| `supabase/migrations/20260930120000_story_credits.sql` | 이용권 테이블 + `payment_orders` 열 2개 + NOT NULL 완화 | 신규 |
| `supabase/functions/_shared/pricing.ts` | 상품 카탈로그(키→금액·권수)의 단일 진실 | 수정 |
| `supabase/functions/_shared/pricing.test.ts` | 카탈로그 불변식(금액·권수·절약률) | 신규 |
| `supabase/functions/_shared/pricingSync.test.ts` | 서버↔프런트 가격 동기화 가드 확장 | 수정 |
| `supabase/functions/_shared/storyCredits.ts` | 잔량 조회·차감·지급 (순수 로직 + DB 헬퍼 분리) | 신규 |
| `supabase/functions/_shared/storyCredits.test.ts` | 차감 순수 로직 테스트 | 신규 |
| `supabase/functions/create-payment-order/index.ts` | `productKey` 수용 → 카탈로그로 금액 결정 | 수정 |
| `supabase/functions/confirm-payment/index.ts` | 승인 후 `credits_granted`만큼 이용권 적립 | 수정 |
| `supabase/functions/spend-credit/index.ts` | 이용권 1개 차감 → 그 story를 paid로 | 신규 |
| `src/lib/checkoutProduct.ts` | 프런트 상품 카탈로그(표시용 문자열 포함) | 수정 |
| `src/lib/checkoutProduct.test.ts` | 표시 문자열 불변식(「할인」 금지 등) | 수정 |
| `src/components/CheckoutSheet.tsx` | 3단 선택 UI | 수정 |
| `src/lib/creditCopy.ts` | 부모 화면 문구 상수(아이 어휘 금지 가드 대상) | 신규 |

---

## Task 1: 서버 상품 카탈로그

**Files:**
- Modify: `supabase/functions/_shared/pricing.ts`
- Test: `supabase/functions/_shared/pricing.test.ts` (신규)

**Interfaces:**
- Produces: `PRODUCTS: Record<ProductKey, {amount: number; books: number}>` · `type ProductKey = "single" | "bundle3" | "bundle5"` · `resolveProduct(key: unknown): {amount, books} | null` · `DIGITAL_STORY_PRICE_KRW`(기존 이름 유지 — `pricingSync.test.ts`와 하위 호환)

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
// supabase/functions/_shared/pricing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { PRODUCTS, resolveProduct, DIGITAL_STORY_PRICE_KRW } from "./pricing.ts";

test("카탈로그 금액·권수가 확정 스펙과 같다", () => {
  assert.equal(PRODUCTS.single.amount, 9900);
  assert.equal(PRODUCTS.single.books, 1);
  assert.equal(PRODUCTS.bundle3.amount, 23700);
  assert.equal(PRODUCTS.bundle3.books, 3);
  assert.equal(PRODUCTS.bundle5.amount, 34500);
  assert.equal(PRODUCTS.bundle5.books, 5);
});

test("단권 상수는 카탈로그와 같은 값을 가리킨다", () => {
  assert.equal(DIGITAL_STORY_PRICE_KRW, PRODUCTS.single.amount);
});

test("표시 %는 내림이라 과장이 아니다", () => {
  for (const key of ["bundle3", "bundle5"] as const) {
    const p = PRODUCTS[key];
    const sep = PRODUCTS.single.amount * p.books;
    const real = (sep - p.amount) / sep * 100;
    assert.ok(real >= p.displayPercent, `${key}: 표시 ${p.displayPercent}% > 실제 ${real.toFixed(1)}% — 과장 표기`);
  }
});

test("resolveProduct는 모르는 키를 null로 거절한다", () => {
  assert.equal(resolveProduct("bundle99"), null);
  assert.equal(resolveProduct(undefined), null);
  assert.equal(resolveProduct(""), null);
  assert.deepEqual(resolveProduct("single"), PRODUCTS.single);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test supabase/functions/_shared/pricing.test.ts`
Expected: FAIL — `PRODUCTS` export 없음

- [ ] **Step 3: 최소 구현**

```ts
// supabase/functions/_shared/pricing.ts — 기존 주석 블록은 보존하고 아래를 더한다
export type ProductKey = "single" | "bundle3" | "bundle5";

/**
 * 상품 카탈로그 — 금액과 권수의 단일 진실.
 * displayPercent는 «내림» 값이다(실제 20.2%→20, 30.3%→30). 올림 금지: 표시가 실제보다
 * 크면 과장 표기가 된다. pricing.test.ts가 이 방향을 강제한다.
 */
export const PRODUCTS = {
  single:  { amount: 9900,  books: 1, displayPercent: 0 },
  bundle3: { amount: 23700, books: 3, displayPercent: 20 },
  bundle5: { amount: 34500, books: 5, displayPercent: 30 },
} as const;

/** 하위 호환 — 기존 호출부와 pricingSync.test.ts가 이 이름을 읽는다. */
export const DIGITAL_STORY_PRICE_KRW = PRODUCTS.single.amount;

/** 클라이언트가 보낸 키를 신뢰하지 않고 카탈로그로만 해소한다. */
export function resolveProduct(key: unknown): (typeof PRODUCTS)[ProductKey] | null {
  if (typeof key !== "string") return null;
  return (PRODUCTS as Record<string, (typeof PRODUCTS)[ProductKey]>)[key] ?? null;
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test supabase/functions/_shared/pricing.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/pricing.ts supabase/functions/_shared/pricing.test.ts
git commit -m "feat(결제): 서버 상품 카탈로그 — 1·3·5권 금액과 권수를 한 곳에"
```

---

## Task 2: 프런트 카탈로그 + 동기화 가드 확장

**Files:**
- Modify: `src/lib/checkoutProduct.ts`
- Modify: `supabase/functions/_shared/pricingSync.test.ts`
- Create: `src/lib/creditCopy.ts`

**Interfaces:**
- Consumes: Task 1의 `ProductKey`
- Produces: `CHECKOUT_OPTIONS: ReadonlyArray<{key: ProductKey; label: string; price: number; books: number; perBook: number; separate: number; saved: number; percent: number; caption?: string}>` · `CREDIT_COPY`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
// supabase/functions/_shared/pricingSync.test.ts — 기존 테스트는 그대로 두고 아래를 더한다
test("서버 카탈로그 == 프런트 카탈로그 (3줄 전부)", () => {
  const server = readFileSync(join(here, "pricing.ts"), "utf8");
  const client = readFileSync(join(here, "../../../src/lib/checkoutProduct.ts"), "utf8");

  for (const [key, expected] of [["single", 9900], ["bundle3", 23700], ["bundle5", 34500]] as const) {
    const s = server.match(new RegExp(`${key}:\\s*\\{\\s*amount:\\s*(\\d+)`))?.[1];
    const c = client.match(new RegExp(`key:\\s*"${key}"[\\s\\S]{0,200}?price:\\s*(\\d+)`))?.[1];
    assert.equal(s, String(expected), `서버 ${key} 금액이 ${expected}가 아니다`);
    assert.equal(c, String(expected), `프런트 ${key} 표시가가 ${expected}가 아니다`);
  }
});

test("프런트 문구에 「할인」이 없다 — 상시 가격이라 할인이 아니다", () => {
  const client = readFileSync(join(here, "../../../src/lib/checkoutProduct.ts"), "utf8");
  const copy = readFileSync(join(here, "../../../src/lib/creditCopy.ts"), "utf8");
  for (const [name, src] of [["checkoutProduct", client], ["creditCopy", copy]] as const) {
    const lines = src.split("\n").filter((l) => !l.trim().startsWith("*") && !l.trim().startsWith("//"));
    assert.ok(!lines.join("\n").includes("할인"), `${name}.ts에 「할인」 표기 — 「저렴」을 쓸 것`);
  }
});

test("취소선 금액에는 「따로 사면」 레이블이 붙는다", () => {
  const client = readFileSync(join(here, "../../../src/lib/checkoutProduct.ts"), "utf8");
  assert.ok(client.includes("따로 사면"), "낱권 합계 표기에 레이블이 없다 — 판 적 없는 가격으로 오인된다");
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test supabase/functions/_shared/pricingSync.test.ts`
Expected: FAIL — `creditCopy.ts` 없음 / `CHECKOUT_OPTIONS` 없음

- [ ] **Step 3: 최소 구현**

🔴 **주의**: 기존 동기화 테스트가 `client.match(/price:\s*(\d+)/)`로 **파일에서 처음 나오는 `price:`** 를 읽는다. `DIGITAL_STORY_PRODUCT.price`(9900)가 계속 첫 번째로 오도록 `CHECKOUT_OPTIONS`를 그 **아래**에 둘 것.

```ts
// src/lib/checkoutProduct.ts — DIGITAL_STORY_PRODUCT 정의 "아래"에 추가
export type ProductKey = "single" | "bundle3" | "bundle5";

const SINGLE = DIGITAL_STORY_PRODUCT.price; // 9900

/**
 * 결제 시트 3단 선택지. 금액은 서버 카탈로그(_shared/pricing.ts)와 같아야 하고
 * pricingSync.test.ts가 CI에서 강제한다.
 *
 * 🔴 「할인」이라 쓰지 않는다 — 상시 가격이라 할인이 아니다. 「저렴」.
 * 🔴 separate(낱권 합계)에는 반드시 「따로 사면」 레이블을 붙인다 — 레이블 없이 취소선만
 *    그으면 «그 값에 판 적 있다»는 인상을 준다(그런 적 없다).
 */
export const CHECKOUT_OPTIONS = [
  { key: "single" as const, label: "이 책 1권", price: SINGLE, books: 1,
    perBook: SINGLE, separate: 0, saved: 0, percent: 0, caption: "지금 만든 이야기" },
  { key: "bundle3" as const, label: "3권 묶음", price: 23700, books: 3,
    perBook: 7900, separate: SINGLE * 3, saved: SINGLE * 3 - 23700, percent: 20,
    caption: "가장 많이 고르는 묶음" },
  { key: "bundle5" as const, label: "5권 묶음", price: 34500, books: 5,
    perBook: 6900, separate: SINGLE * 5, saved: SINGLE * 5 - 34500, percent: 30,
    caption: "네 권 값으로 다섯 권" },
] as const;

/** 기본 선택 — 🔴 번들로 바꾸지 말 것(기본값 효과 악용 = 다크패턴). */
export const DEFAULT_PRODUCT_KEY: ProductKey = "single";

/** 취소선 옆에 반드시 따라붙는 레이블. */
export const SEPARATE_PRICE_LABEL = "따로 사면";
```

```ts
// src/lib/creditCopy.ts (신규)
/**
 * 이용권 문구 — **부모에게만** 보이는 화면의 것이다.
 *
 * 🔴 아이 화면(챗·책·게임)에는 이 문자열이 단 하나도 나타나지 않는다. 금지선은
 * MON-P0-001 «아이에게 말 거는 시각 언어 전부»이고, 「사탕」·「젤리」 같은 아이 보상
 * 어휘는 이름 자체가 위반이다. 건조하게 «이야기 N권»으로만 쓴다.
 */
export const CREDIT_COPY = {
  /** 결제 시트 하단 안내 */
  sheetNote: "남은 권수는 다음 이야기를 만들 때 자동으로 쓰입니다",
  /** 책장 헤더 잔량 */
  balance: (n: number) => `남은 이야기 ${n}권`,
  /** 잔량 0 */
  empty: "남은 이야기가 없어요",
} as const;
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test supabase/functions/_shared/pricingSync.test.ts && npm run typecheck`
Expected: PASS (4 tests) · typecheck 클린

- [ ] **Step 5: 커밋**

```bash
git add src/lib/checkoutProduct.ts src/lib/creditCopy.ts supabase/functions/_shared/pricingSync.test.ts
git commit -m "feat(결제): 프런트 3단 카탈로그 + 「할인」 금지·「따로 사면」 레이블 가드"
```

---

## Task 3: 이용권 스키마

**Files:**
- Create: `supabase/migrations/20260930120000_story_credits.sql`

**Interfaces:**
- Produces: 테이블 `story_credits(user_id, balance, updated_at)` · `payment_orders.credits_granted int null` · `payment_orders.product_key text null` · `payment_orders.story_id` NOT NULL 해제

- [ ] **Step 1: 마이그레이션을 쓴다**

```sql
-- story_credits: 이용권 잔량 원장 (번들 구매로 적립, 책 열 때 차감)
--
-- 왜 payment_orders에 넣지 않나: 그 표는 전자상거래법상 5년 보존 대상이라 잔량처럼
-- 자주 바뀌는 값을 섞으면 «결제 사실»과 «현재 상태»가 한 행에 엉킨다. 결제는 불변
-- 기록, 잔량은 가변 상태 — 분리한다.
create table if not exists public.story_credits (
  user_id uuid primary key,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

-- 클라이언트 접근 0 — service role 전용(payment_orders와 같은 패턴).
-- 잔량을 클라가 쓸 수 있으면 무료로 책을 여는 경로가 열린다.
alter table public.story_credits enable row level security;

-- 결제 원장에 «몇 권짜리를 샀는가»를 남긴다. 기존 행은 null(단권 시절).
alter table public.payment_orders add column if not exists credits_granted integer;
alter table public.payment_orders add column if not exists product_key text;

-- 책장에서 번들만 사는 경우 story_id가 없다. 제약 «완화»만 하므로 기존 행은 영향 없다.
-- 🔴 열을 지우지 않는다 — 기존 주문의 대상 식별이 사라지면 환불 응대가 불가능해진다.
alter table public.payment_orders alter column story_id drop not null;
```

- [ ] **Step 2: 적용 전 소비부를 확인한다**

Run:
```bash
grep -rn "story_id" --include="*.sql" supabase/migrations/ | grep -i "payment_orders\|join\|not null"
grep -rn "row.story_id\|\.story_id" --include="*.ts" supabase/functions/ | grep -v "\.test\."
```
Expected: `story_id`가 null일 수 있음을 모르는 소비부 목록. 각각 Task 5에서 가드한다.

- [ ] **Step 3: 적용한다**

Run: `npx supabase db push --project-ref your-project-ref`
Expected: 마이그레이션 1건 적용. 🔴 실패 시 비밀번호는 `.env`의 `SUPABASE_DB_PASSWORD`.

- [ ] **Step 4: 실제로 들어갔는지 확인한다**

Run:
```bash
npx supabase db push --project-ref your-project-ref --dry-run
```
Expected: "no schema changes" — 이미 적용됐다는 뜻. CLI 성공 메시지만으로 판정하지 않는다.

- [ ] **Step 5: 커밋**

```bash
git add supabase/migrations/20260930120000_story_credits.sql
git commit -m "feat(결제): 이용권 원장 테이블 + 주문에 상품키·적립권수"
```

---

## Task 4: 이용권 차감 순수 로직

**Files:**
- Create: `supabase/functions/_shared/storyCredits.ts`
- Test: `supabase/functions/_shared/storyCredits.test.ts`

**Interfaces:**
- Produces: `creditsToGrant(books: number): number` · `canSpend(balance: number): boolean` · `nextBalance(balance: number, delta: number): number`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { creditsToGrant, canSpend, nextBalance } from "./storyCredits.ts";

test("지금 여는 책 한 권은 이용권으로 적립하지 않는다", () => {
  assert.equal(creditsToGrant(1), 0);   // 단권 = 이 책만
  assert.equal(creditsToGrant(3), 2);   // 3권 = 이 책 + 2
  assert.equal(creditsToGrant(5), 4);
});

test("잔량 0이면 쓸 수 없다", () => {
  assert.equal(canSpend(0), false);
  assert.equal(canSpend(1), true);
});

test("잔량은 0 아래로 내려가지 않는다", () => {
  assert.equal(nextBalance(1, -1), 0);
  assert.equal(nextBalance(0, -1), 0);
  assert.equal(nextBalance(2, +3), 5);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test supabase/functions/_shared/storyCredits.test.ts`
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 최소 구현**

```ts
// supabase/functions/_shared/storyCredits.ts
/**
 * 이용권 산술 — DB를 모르는 순수 함수만 둔다(테스트 가능성).
 *
 * 🔴 «지금 여는 책»은 적립하지 않는다. 3권 묶음은 «이 책 + 이용권 2»다.
 *    적립을 3으로 하면 결제한 책도 이용권을 먹어 한 권을 잃는다.
 */
export function creditsToGrant(books: number): number {
  return Math.max(0, Math.floor(books) - 1);
}

export function canSpend(balance: number): boolean {
  return Number.isFinite(balance) && balance >= 1;
}

export function nextBalance(balance: number, delta: number): number {
  return Math.max(0, balance + delta);
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test supabase/functions/_shared/storyCredits.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/storyCredits.ts supabase/functions/_shared/storyCredits.test.ts
git commit -m "feat(결제): 이용권 산술 — 지금 여는 책은 적립 대상이 아니다"
```

---

## Task 5: 주문 생성이 상품 키를 받는다

**Files:**
- Modify: `supabase/functions/create-payment-order/index.ts`

**Interfaces:**
- Consumes: `resolveProduct`(Task 1) · `creditsToGrant`(Task 4)
- Produces: 응답에 `amount`(서버 결정) 유지 + 원장에 `product_key`·`credits_granted` 기록

- [ ] **Step 1: 현행 계약을 읽는다**

Run: `sed -n '1,60p;100,180p' supabase/functions/create-payment-order/index.ts`
Expected: `DIGITAL_STORY_PRICE_KRW`를 쓰는 4지점(112·126·159·173행)과 기존 pending 재사용 분기를 파악.

- [ ] **Step 2: 실패하는 테스트를 쓴다**

```ts
// supabase/functions/_shared/createOrderProduct.test.ts (신규)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";

const src = readFileSync("supabase/functions/create-payment-order/index.ts", "utf8");

test("클라이언트가 보낸 금액을 쓰지 않는다", () => {
  assert.ok(!/body\.amount|payload\.amount/.test(src), "요청 바디의 amount를 읽는다 — 금액 위조 경로");
});

test("금액은 resolveProduct로만 정해진다", () => {
  assert.ok(src.includes("resolveProduct"), "카탈로그를 거치지 않는다");
});

test("모르는 상품키는 400으로 거절한다", () => {
  assert.ok(/resolveProduct[\s\S]{0,200}?400/.test(src), "미해소 키에 대한 400 분기가 없다");
});

test("적립 권수를 원장에 기록한다", () => {
  assert.ok(src.includes("credits_granted"), "원장에 적립 권수가 안 남는다 — 승인 시 몇 권을 줄지 모른다");
});
```

- [ ] **Step 3: 실패를 확인한다**

Run: `node --test supabase/functions/_shared/createOrderProduct.test.ts`
Expected: FAIL 3건(`resolveProduct`·400·`credits_granted` 없음)

- [ ] **Step 4: 구현한다**

`DIGITAL_STORY_PRICE_KRW`를 쓰는 4지점을 `product.amount`로 바꾸고, 함수 상단에 해소 분기를 넣는다:

```ts
import { resolveProduct } from "../_shared/pricing.ts";
import { creditsToGrant } from "../_shared/storyCredits.ts";

// …기존 body 파싱 뒤
const product = resolveProduct(body?.productKey ?? "single");
if (!product) {
  return errorResponse("unknown product", 400);
}
// 🔴 body.amount는 읽지 않는다 — 금액의 진실은 카탈로그뿐이다.
```

원장 insert에 두 열을 더한다:

```ts
{
  amount: product.amount,
  product_key: body?.productKey ?? "single",
  credits_granted: creditsToGrant(product.books),
  // …기존 필드 유지
}
```

🔴 **기존 pending 재사용 분기**(`.eq("amount", DIGITAL_STORY_PRICE_KRW)`, 112행)는 `.eq("amount", product.amount)` + `.eq("product_key", …)`로 바꾼다 — 안 바꾸면 1권 주문을 3권 주문으로 재사용해 **2권을 공짜로 준다.**

- [ ] **Step 5: 통과를 확인한다**

Run: `node --test supabase/functions/_shared/createOrderProduct.test.ts && npm run test:logic`
Expected: PASS (4 tests) · 로직 전체 5,594+ 통과

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/create-payment-order/index.ts supabase/functions/_shared/createOrderProduct.test.ts
git commit -m "feat(결제): 주문이 상품키를 받는다 — 금액은 여전히 서버 카탈로그가 정한다"
```

---

## Task 6: 승인 시 이용권 적립

**Files:**
- Modify: `supabase/functions/confirm-payment/index.ts`

**Interfaces:**
- Consumes: 원장의 `credits_granted`
- Produces: 승인 성공 시 `story_credits.balance += credits_granted`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
// supabase/functions/_shared/confirmGrantsCredits.test.ts (신규)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";

const src = readFileSync("supabase/functions/confirm-payment/index.ts", "utf8");

test("3중 대조는 그대로다 — 약화 금지", () => {
  assert.ok(src.includes("assessTossApiResult"), "금액·상태·주문번호 대조가 사라졌다");
});

test("적립은 원장이 confirmed가 된 뒤에만 일어난다", () => {
  const confirmedAt = src.indexOf('status: "confirmed"');
  const grantAt = src.indexOf("story_credits");
  assert.ok(confirmedAt > 0 && grantAt > confirmedAt,
    "이용권 적립이 원장 확정보다 앞선다 — 승인 실패한 결제가 이용권을 준다");
});

test("원장의 credits_granted를 읽는다 — 클라 주장이 아니다", () => {
  assert.ok(/row\.credits_granted|credits_granted/.test(src), "적립 권수의 출처가 원장이 아니다");
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test supabase/functions/_shared/confirmGrantsCredits.test.ts`
Expected: FAIL 2건(`story_credits` 미등장)

- [ ] **Step 3: 구현한다**

`payment_status='paid'` 마킹(196행) **뒤**에, 원장 확정이 끝난 지점에서:

```ts
// 🔴 순서가 계약이다 — 원장이 confirmed가 된 뒤에만 적립한다.
//    앞서면 승인 실패한 결제가 이용권을 주고, 그건 되돌릴 방법이 없다.
const grant = typeof row.credits_granted === "number" ? row.credits_granted : 0;
if (grant > 0) {
  const { error: creditErr } = await admin.rpc("grant_story_credits", {
    p_user_id: row.user_id,
    p_delta: grant,
  });
  // 적립 실패가 결제를 무르지는 않는다(돈은 이미 승인됐다). 로그로 남기고 수동 보정한다.
  if (creditErr) l.error("credit grant failed", row.id, creditErr.message);
}
```

마이그레이션에 원자적 증감 RPC를 더한다(`20260930120000_story_credits.sql`에 추가):

```sql
-- 동시 요청에서도 잔량이 어긋나지 않게 upsert + 증감을 한 문장으로.
create or replace function public.grant_story_credits(p_user_id uuid, p_delta integer)
returns integer language plpgsql security definer as $$
declare v integer;
begin
  insert into public.story_credits (user_id, balance)
  values (p_user_id, greatest(0, p_delta))
  on conflict (user_id) do update
    set balance = greatest(0, public.story_credits.balance + p_delta),
        updated_at = now()
  returning balance into v;
  return v;
end $$;

revoke all on function public.grant_story_credits(uuid, integer) from public, anon, authenticated;
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test supabase/functions/_shared/confirmGrantsCredits.test.ts && npm run test:logic`
Expected: PASS (3 tests) · 로직 전체 통과

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/confirm-payment/index.ts supabase/migrations/20260930120000_story_credits.sql supabase/functions/_shared/confirmGrantsCredits.test.ts
git commit -m "feat(결제): 승인 뒤 이용권 적립 — 원장 확정 다음에만"
```

---

## Task 7: 이용권으로 책 열기

**Files:**
- Create: `supabase/functions/spend-credit/index.ts`
- Modify: `supabase/config.toml` (함수 등록)

**Interfaces:**
- Consumes: `canSpend`(Task 4) · `story_credits`
- Produces: `POST /spend-credit {storyId}` → 잔량 1 차감 + 그 story `payment_status='paid'`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
// supabase/functions/_shared/spendCreditWiring.test.ts (신규)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "fs";

const p = "supabase/functions/spend-credit/index.ts";

test("함수가 존재한다", () => assert.ok(existsSync(p)));

test("소유권을 확인한다 — 남의 책을 열 수 없다", () => {
  const src = readFileSync(p, "utf8");
  assert.ok(src.includes("user_id"), "소유자 대조가 없다");
});

test("차감과 마킹이 같은 RPC 안에서 일어난다", () => {
  const src = readFileSync(p, "utf8");
  assert.ok(src.includes("spend_story_credit"),
    "차감과 열기가 분리돼 있다 — 사이에서 실패하면 이용권만 사라진다");
});

test("config.toml에 등록됐다", () => {
  assert.ok(readFileSync("supabase/config.toml", "utf8").includes("spend-credit"),
    "등록 안 된 함수는 배포되지 않는다");
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test supabase/functions/_shared/spendCreditWiring.test.ts`
Expected: FAIL 4건

- [ ] **Step 3: 원자적 RPC를 더한다** (같은 마이그레이션 파일)

```sql
-- 차감과 열기를 한 트랜잭션으로. 나뉘면 «이용권은 사라졌는데 책은 안 열림»이 생긴다.
create or replace function public.spend_story_credit(p_user_id uuid, p_story_id uuid)
returns boolean language plpgsql security definer as $$
declare v integer;
begin
  update public.story_credits
     set balance = balance - 1, updated_at = now()
   where user_id = p_user_id and balance >= 1
  returning balance into v;
  if v is null then return false; end if;

  update public.stories
     set payment_status = 'paid', last_saved_at = now()
   where id = p_story_id and user_id = p_user_id and payment_status <> 'paid';
  if not found then
    raise exception 'story not owned or already paid';  -- 롤백 → 이용권도 복구
  end if;
  return true;
end $$;

revoke all on function public.spend_story_credit(uuid, uuid) from public, anon, authenticated;
```

- [ ] **Step 4: Edge 함수를 쓴다**

```ts
// supabase/functions/spend-credit/index.ts
/**
 * 이용권 1개로 책 한 권을 연다.
 *
 * 🔴 아이 화면은 이 함수를 «보여주지» 않는다 — 잔량이 있으면 페이월이 아예 안 뜨고
 *    프런트가 조용히 이 함수를 부른다. 아이에게 «썼어요»를 말하지 않는다.
 * 🔴 차감과 열기는 spend_story_credit RPC 안에서 원자적이다. 나누면 이용권만 사라진다.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";
// …기존 함수들과 같은 CORS·인증 헤더 패턴을 그대로 따를 것

// 유저 JWT로 본인 확인 → service role로 RPC 호출
const { data, error } = await admin.rpc("spend_story_credit", {
  p_user_id: user.id,
  p_story_id: storyId,
});
if (error || data !== true) return errorResponse("no credit", 402);
return jsonResponse({ ok: true });
```

- [ ] **Step 5: 통과를 확인한다**

Run: `node --test supabase/functions/_shared/spendCreditWiring.test.ts && npm run test:logic && npm run typecheck`
Expected: PASS · 전체 통과

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/spend-credit/ supabase/config.toml supabase/migrations/20260930120000_story_credits.sql supabase/functions/_shared/spendCreditWiring.test.ts
git commit -m "feat(결제): 이용권으로 책 열기 — 차감과 열기를 한 트랜잭션으로"
```

---

## Task 8: 결제 시트 3단 선택 UI

**Files:**
- Modify: `src/components/CheckoutSheet.tsx`
- Test: `src/components/CheckoutSheet.test.tsx`

**Interfaces:**
- Consumes: `CHECKOUT_OPTIONS`·`DEFAULT_PRODUCT_KEY`·`SEPARATE_PRICE_LABEL`(Task 2)
- Produces: 선택 상태를 `createPaymentOrder({productKey})`로 전달

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```tsx
test("기본 선택은 1권이다 — 번들을 미리 고르지 않는다", () => {
  render(<CheckoutSheet open variant="chatPaywall" {...base} />);
  expect(screen.getByRole("radio", { name: /이 책 1권/ })).toBeChecked();
  expect(screen.getByRole("radio", { name: /3권 묶음/ })).not.toBeChecked();
});

test("취소선 금액에는 「따로 사면」이 붙는다", () => {
  render(<CheckoutSheet open variant="chatPaywall" {...base} />);
  expect(screen.getByText(/따로 사면 29,700원/)).toBeInTheDocument();
});

test("「할인」이라는 낱말이 화면에 없다", () => {
  const { container } = render(<CheckoutSheet open variant="chatPaywall" {...base} />);
  expect(container.textContent).not.toMatch(/할인/);
  expect(container.textContent).toMatch(/20% 저렴/);
});

test("선택을 바꾸면 CTA 금액이 따라온다", async () => {
  render(<CheckoutSheet open variant="chatPaywall" {...base} />);
  await userEvent.click(screen.getByRole("radio", { name: /3권 묶음/ }));
  expect(screen.getByRole("button", { name: /23,700원 결제하기/ })).toBeInTheDocument();
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/components/CheckoutSheet.test.tsx`
Expected: FAIL — 라디오 없음

- [ ] **Step 3: 구현한다**

`ParentGate` 통과 뒤 영역에 라디오 그룹을 넣는다. 🔴 `variant`에 따른 게이트 분기(`chatPaywall` → `ParentGate` 곱셈구구 / 아니면 `ParentalGate` 홀드)는 **건드리지 않는다** — 통일하면 5개 테스트가 빨개진다(`paywall-panel-round5` 기록).

- [ ] **Step 4: 통과를 확인한다**

Run: `npx vitest run src/components/CheckoutSheet.test.tsx && npm run typecheck`
Expected: PASS (4 tests)

- [ ] **Step 5: 브라우저 실측**

`frontend` 스킬 절차로 3단 선택·금액 갱신·게이트 순서를 캡처한다. UI 변경은 브라우저 증거가 필수다.

- [ ] **Step 6: 커밋**

```bash
git add src/components/CheckoutSheet.tsx src/components/CheckoutSheet.test.tsx
git commit -m "feat(결제): 시트에 1·3·5권 선택 — 기본은 1권"
```

---

## Task 9: 페이월 우회 — 잔량이 있으면 뜨지 않는다

> 🔴 **초안이 틀렸다(2026-10-06 다른 세션 설계검토 [심각]).** 아래는 교정본이다.
>
> 초안은 `shouldShowPaywall({dbStoryId, creditBalance})` 였고 두 겹의 혼동이 있었다:
>
> **① `creditBalance === null` 이 두 가지를 뜻했다.** 「조회 중」(로그인됨·곧 도착)과
>    「세션이 없어 **영원히 안 옴**」이 같은 값이다. 초안은 둘 다 **벽을 안 띄우게** 했는데,
>    비로그인은 잔량이 영영 null 이므로 **벽이 영영 안 뜬다.**
>
> **② 「시트를 열어도 되나」를 「벽을 보여줄까」 판정에 썼다.** `canOpenChatCheckout(dbStoryId)` 는
>    **결제 시트**를 여는 관문이다(그 파일 주석: DB row 없이 열면 결제가 엉뚱한 책에 붙는다).
>    벽 **카드**를 그리는 것과는 다른 질문인데 초안이 둘을 한 함수에 묶었다.
>
> 합치면: **서버는 Q5 를 403 으로 막는데 프런트는 벽을 안 띄운다** → 아이가 다음 질문도 못 받고
> 벽도 못 보는 화면에 앉는다. 그리고 ADR-0053 **D1**(「페이월 카드 자체는 로그인 없이 보인다 —
> 그래야 `chat_paywall_shown` 이 전원에게 잡힌다」)을 정면으로 어긴다. 퍼널 분모가
> 비로그인에서 통째로 빠져 **전환율이 실제보다 좋아 보인다.**
>
> 같은 모양의 사고가 같은 날 있었다 — PR #1554 는 `resolveChildProfileId` 의 「모르겠다」를
> 「없다」로 렌더해 **결제한 책을 사라지게** 했다. 여기는 반대 방향(「모르겠다」를 「있다」로)이지만
> 축은 같다: **3상태를 2상태로 눌렀다.**

**Files:**
- Modify: `src/lib/chatCheckoutGate.ts` (벽 판정 **추가** — `canOpenChatCheckout` 은 **그대로 둔다**)
- Modify: 페이월 호출부 (`StoryStudio`)
- Test: `src/lib/chatCheckoutGate.test.ts`

**Interfaces:**
- Produces: `type CreditBalance = number | "loading" | "unavailable"` · `shouldShowPaywall(s: { creditBalance: CreditBalance }): boolean`
- 🔴 `shouldShowPaywall` 은 **`dbStoryId` 를 받지 않는다.** 벽 카드는 DB row 와 무관하게 뜬다(D1).
  시트를 여는 순간에만 `canOpenChatCheckout(dbStoryId)` 가 따로 판정한다 — **두 관문은 분리한다.**

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
test("잔량이 있으면 벽을 안 띄운다", () => {
  expect(shouldShowPaywall({ creditBalance: 1 })).toBe(false);
  expect(shouldShowPaywall({ creditBalance: 3 })).toBe(false);
});

test("잔량이 0이면 벽을 띄운다", () => {
  expect(shouldShowPaywall({ creditBalance: 0 })).toBe(true);
});

test("조회 중이면 안 띄운다 — 떴다 닫히면 아이 화면이 깜빡인다", () => {
  expect(shouldShowPaywall({ creditBalance: "loading" })).toBe(false);
});

test("🔴 잔량을 받을 수 없으면(비로그인) **띄운다** — 서버가 어차피 403으로 막는다", () => {
  // 안 띄우면 아이는 다음 질문도 못 받고 벽도 못 보는 화면에 갇힌다.
  // 그리고 ADR-0053 D1: 페이월 카드는 로그인 없이 보여야 chat_paywall_shown이 전원에게 잡힌다.
  expect(shouldShowPaywall({ creditBalance: "unavailable" })).toBe(true);
});
```

- [ ] **Step 2~4**: 실패 확인 → 구현 → 통과 확인

```ts
/**
 * 잔량의 세 상태를 **구분**한다 — 두 개로 누르면 하나가 다른 하나로 둔갑한다.
 *
 *   number        조회가 끝났다. 0이면 벽, 1 이상이면 조용히 차감
 *   "loading"     로그인돼 있고 조회 중 — **곧 온다.** 기다린다(깜빡임 방지)
 *   "unavailable" 세션이 없어 **영영 안 온다** — 벽을 띄운다
 *
 * 🔴 `"unavailable"` 을 「잔량 있음」으로 읽으면 **아이가 막힌 화면에 갇힌다.**
 *    fail-open 이 아니다 — 서버(`chatPaywallGate`)가 어차피 403 으로 막으므로
 *    여기서 벽을 띄우는 것은 **이미 막힌 사실을 화면에 말해 주는 것**뿐이다.
 */
export function shouldShowPaywall(s: { creditBalance: CreditBalance }): boolean {
  if (s.creditBalance === "loading") return false;
  if (s.creditBalance === "unavailable") return true;
  return s.creditBalance < 1;
}
```

- [ ] **Step 5: 호출부가 세 상태를 실제로 구분하는지 가드**

잔량 훅이 비로그인에서 `"unavailable"` 을 돌려주는지(`null` 로 뭉개지 않는지) 배선 테스트로 잠근다 —
순수 함수만 맞고 호출부가 `null` 을 넘기면 **타입은 통과하는데 같은 사고가 난다.**

- [ ] **Step 6: 커밋**

```bash
git commit -am "feat(결제): 이용권이 남아 있으면 페이월이 뜨지 않는다"
```

---

## Task 10: 팔로워 50명 무료 증정 경로

**Files:**
- Create: `scripts/grant_credits.ts`
- Test: `scripts/grant_credits.test.ts`

**Interfaces:**
- Consumes: `grant_story_credits` RPC(Task 6)
- Produces: 이메일 목록 → 계정별 이용권 1개 지급 (멱등)

> 증정은 **새 결제 경로가 아니다** — Task 6의 RPC를 관리자가 부르는 것뿐이다. 그래서 Edge 함수도,
> UI도 만들지 않는다. 받은 사람은 잔량 1이 생겨 **잠금 화면을 아예 만나지 않는다**(Task 9).

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEmails, alreadyGranted } from "./grant_credits.ts";

test("이메일 목록을 정규화한다 — 공백·대소문자·중복", () => {
  assert.deepEqual(
    parseEmails(" A@x.com\nb@x.com\n a@x.com \n\n"),
    ["a@x.com", "b@x.com"],
  );
});

test("같은 이벤트로 두 번 주지 않는다", () => {
  const prior = [{ user_id: "u1", note: "follower-50" }];
  assert.equal(alreadyGranted(prior, "u1", "follower-50"), true);
  assert.equal(alreadyGranted(prior, "u2", "follower-50"), false);
  assert.equal(alreadyGranted(prior, "u1", "other-event"), false);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test scripts/grant_credits.test.ts`
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 구현한다**

```ts
// scripts/grant_credits.ts
/**
 * 이벤트 증정 — 이메일 목록을 받아 계정마다 이용권 1개를 넣는다.
 *
 * 🔴 멱등이어야 한다. 목록을 두 번 돌려도 두 배로 주면 안 된다 — 지급 이력을
 *    note로 남기고 같은 (user, note) 조합은 건너뛴다.
 * 🔴 결제가 아니다. payment_orders에 행을 만들지 않는다 — 매출로 잡히면 지표가 오염된다.
 *
 * 사용: npx tsx scripts/grant_credits.ts emails.txt follower-50
 */
export function parseEmails(raw: string): string[] {
  const seen = new Set<string>();
  for (const line of raw.split("\n")) {
    const e = line.trim().toLowerCase();
    if (e) seen.add(e);
  }
  return [...seen];
}

export function alreadyGranted(
  prior: ReadonlyArray<{ user_id: string; note: string }>,
  userId: string,
  note: string,
): boolean {
  return prior.some((p) => p.user_id === userId && p.note === note);
}
```

지급 이력 표를 같은 마이그레이션에 더한다:

```sql
-- 증정 이력 — 멱등성의 근거. 결제가 아니므로 payment_orders와 분리한다.
create table if not exists public.credit_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  note text not null,
  amount integer not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, note)
);
alter table public.credit_grants enable row level security;
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test scripts/grant_credits.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: 커밋**

```bash
git add scripts/grant_credits.ts scripts/grant_credits.test.ts supabase/migrations/20260930120000_story_credits.sql
git commit -m "feat(이벤트): 이용권 증정 스크립트 — 멱등, 매출로 잡히지 않는다"
```

---

## Task 11: 제공기간 표기와 약관 — **뒤집혔다 (2026-10-06 토스 회신)**

> 🔴 **이 Task의 첫 항목은 이제 「하지 말 것」이다.** 토스 1:1 문의 회신(2026-10-06):
> *"**동일하시다면** 별도 검토 없이 판매 가능하실 것으로 사료됩니다."* ·
> *"검토 필요하다면 담당자 확인 수준"* · *"추가 설정하실 것은 없습니다"*
>
> 즉 **재심사 없이 런칭일 동시 출시가 열렸는데, 그 조건이 「제공기간 표기가 기존과 동일할 것」이다.**
> 라벨을 번들용으로 바꾸는 순간 그 조건이 깨지고 우리가 받은 답이 무효가 된다.
>
> 우리가 제시해 받아들여진 논리: 묶음도 **결제와 동시에 N권분 권한이 전부** 부여되고 그 뒤에
> 추가로 제공되는 것이 없다 → 제공기간은 「결제 즉시」로 **동일**하다. 180일은 제공기간이 아니라
> **이미 제공된 권한의 사용 기한**이다(단권의 「다시 읽기 무제한」을 제공기간으로 적지 않는 것과 같다).

- [x] ~~`SERVICE_DELIVERY_PERIOD_LABEL`을 번들에 맞게 재작성~~ → 🔴 **금지.** 단권·묶음 **모두 「결제 즉시」로 동일하게 유지**한다. `deliveryPeriodLock.test.ts`가 이 값이 플래그를 타지 않는지 잠근다.
- [ ] 유효기간 180일은 **제공기간란이 아니라** 상품 설명·약관에만 적는다
- [x] 약관 제7조 ④(묶음이 주는 것)·제8조 ④(묶음 환불) — 플래그 뒤에 추가 완료
- [x] `CREDIT_VALID_DAYS` = **180** 확정(편집장 승인 2026-10-06 · 1차의 365를 덮음)
- [ ] 이용정보 › 계좌이체 › 에스크로 → 미사용으로 변경
- [ ] 🔴 **`/product`(`ProductInfo.tsx`)에 묶음 고지** — 그 파일 주석이 *"결제대행사가 직접 심사하는 상품 페이지"*라고 못박고 있는데 이 계획에 빠져 있었다(2026-10-06 검수 [경고]). 묶음 가격·유효기간 180일·환불 기준을 **플래그 뒤에** 넣는다. 🔴 제공기간 표기는 건드리지 않는다(위 첫 항목).

---

## 🔄 전제가 바뀐 것 (다른 세션 알림 2026-10-06)

- 🔴 **무료 구간이 Q1~Q3 → Q1~Q4로 넓어졌다**(ADR-0063 · `CHAT_PAYWALL_FIRST_PAID_Q` 4→5, Edge 6종 배포 완료·라이브 실측 Q4 200/Q5 403). 본문에 「Q3 페이월」로 적힌 문장은 **낡았다** — Task 9(페이월 우회)를 짤 때 그 상수를 다시 읽을 것. 숫자를 여기 복제하지 않는다.
- 🔴 **`libraryCardKind`에 `chatUnfinishedBy`가 생겼다**(PR #1554 머지). `paid`를 「챗이 끝났다」로 읽어 **중간에 결제한 사람의 이어하기 카드가 사라지던** 결함을 고친 것이다. **묶음·이용권은 「결제했지만 아직 안 쓴」 상태를 훨씬 더 많이 만든다** — 책장 작업(B2 한 줄) 전에 그 판정을 반드시 읽고 간다.
- [ ] ~~하루 다회 구매 제한~~ → 토스 답변 5번은 **1일 한도 요구가 아니라 등록 최고가액 1,000만원**이었다. 우리 최대 34,500원과 무관 — **요구 근거 없음**. 자체 판단으로 넣을 수는 있으나 지금은 넣지 않는다.

---

## 검증 (DoD)

- [ ] `npm run verify` — test(로직 5,594+ / UI 451+) · typecheck · docs-lint 전부 통과
- [ ] `node scripts/edge_deps.ts supabase/functions/_shared/pricing.ts supabase/functions/_shared/storyCredits.ts` 로 전이 의존 함수 전수 확인 후 배포
- [ ] 배포는 `--project-ref your-project-ref` 필수 (worktree엔 링크가 없다)
- [ ] 배포 후 `supabase functions list`로 업로드 확인 — CLI 성공은 증거가 아니다
- [ ] reviewer 에이전트 통과 + 커밋 트레일러 `Reviewed-by: reviewer (PASS)`
- [ ] 🔴 **머지는 라이브 결제 1건 실측 뒤에만**

## 남은 결정 (편집장)

1. **이용권 유효기간** — 365일 vs 180일. 토스 상한이 12개월이라 365는 경계선이고, 180일이면 가상계좌 여지도 남는다.
2. **책장 구매 진입점** — 이 계획은 결제 시트만 다룬다. 책장 카드(번들 «주 무대»)와 잔량 표시는 별도 계획으로 뺐다. 이번에 넣을지 판단 필요.

## 자가검토 기록

- **스펙 대조**: 가격 3줄(T1·T2) · 3단 선택·기본 1권(T8) · 아이 화면 0(T2 문구 가드 + T9 우회) · 이용권 기한(전역 제약 + T11) · 쿠폰 없음(구현 안 함) · 50명 증정(T10). **초안에서 증정이 빠져 있어 T10으로 보강했다.**
- **얇은 지점(실행 시 보강 필요)**: T7 Step 4의 CORS·인증 헤더는 기존 함수 패턴을 복사해야 하고 코드가 계획에 없다 · T8 Step 3에 라디오 그룹 코드가 없다 · T9는 스텝을 압축했다. 실행자는 이 셋에서 기존 파일을 먼저 읽을 것.
- **미검증 가정**: `stories.payment_status`를 RPC에서 직접 UPDATE해도 RLS가 막지 않는지(`security definer`라 통과할 것으로 보나 실측 전) · admin 계기판 RPC들이 `payment_orders.story_id` null을 견디는지(T3 Step 2에서 확인).
