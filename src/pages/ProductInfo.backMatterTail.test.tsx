/**
 * ProductInfo.tsx(`/product`)의 「상품 구성」 줄 — `VITE_BOOK_TALK` 실렌더 검증.
 *
 * ## 왜 필요했나 (Fix round 1 — 독립 검수 지적, 2026-10-01)
 *
 * Task 9에서 이 줄을 "아이가 만든 동화책 1권(본문 N장 + 삽화 N장 + 낱말놀이 부록
 * {APPENDIX_PAGE_COUNT}장)"의 두 줄짜리 하드코딩에서 "...+ {backMatterTail(isBookTalkEnabled())})"
 * 한 줄로 바꿨다. 그런데 `backMatterCopy.test.ts`는 `backMatterTail()` 함수 자체만 재고,
 * `ProductInfo.q3Variant.test.tsx`는 「서비스 제공기간」 칸(`SERVICE_DELIVERY_PERIOD_DETAIL`)만
 * 잰다 — 그 파일 머리 주석이 스스로 경고하듯 **상수 테스트는 `<Row>`가 통째로 지워져도
 * 못 잡는다**. 즉 "상품 구성" 줄이 실제로 무엇을 렌더하는지 재는 테스트가 **하나도 없었다**
 * — `/product`는 결제대행사 심사가 직접 여는 URL이라 그 칸이 비는 것은 싼 결함이 아니다.
 *
 * `Terms.q3Variant.test.tsx` / `ProductInfo.q3Variant.test.tsx`와 같은 패턴을 그대로 쓴다 —
 * `vi.doMock("@/lib/bookTalkFlag", …)` + `vi.resetModules` + 동적 import로 플래그를 OFF/ON
 * 각각 고정해 실제로 렌더한 뒤 **그 줄의 전체 텍스트**를 정확히 비교한다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

/** §11의 폐기된 이름 — 리터럴로 적지 않는다(`backMatterCopy.test.ts`의 래칫이 소스를 훑는다). */
const RETIRED_NAME = ["이야기", "나누기"].join(" ");

afterEach(() => {
  cleanup();
  vi.doUnmock("@/lib/bookTalkFlag");
  vi.resetModules();
});

/** ProductInfo를 VITE_BOOK_TALK 고정값으로 새로 import해서 렌더한 뒤 본문 텍스트를 돌려준다. */
async function renderProductText(on: boolean): Promise<string> {
  vi.doMock("@/lib/bookTalkFlag", () => ({ isBookTalkEnabled: () => on }));
  const { default: ProductInfo } = await import("./ProductInfo");
  const { container } = render(
    <MemoryRouter>
      <ProductInfo />
    </MemoryRouter>,
  );
  return container.textContent ?? "";
}

describe("/product — 「상품 구성」 줄의 VITE_BOOK_TALK 변형 (실렌더, 결제대행사 심사 URL)", () => {
  /**
   * 🔴 OFF는 오늘 라이브다 — Task 9 전 리터럴과 **byte-identical**이어야 한다. 이 문장이
   * 조금이라도 바뀌면(공백 하나, `+` 하나) 심사 중인 상품 페이지가 바뀐 것이다.
   */
  it("(OFF) 상품 구성이 오늘 문구 그대로다 — 「낱말놀이 부록 4장」, byte-identical", async () => {
    const text = await renderProductText(false);
    expect(text).toContain(
      "아이가 만든 동화책 1권(본문 10장 + 삽화 10장 + 낱말놀이 부록 4장) · 목소리 낭독 · 링크 공유 · 내 책장 보관",
    );
    expect(text).not.toContain(RETIRED_NAME);
    expect(text).not.toContain("속마음 질문");
  });

  /**
   * 🔴 이쪽이 이 파일의 존재 이유다 — ON일 때 실제 DOM 텍스트가 「낱말놀이 부록 2장 +
   * 속마음 질문 2장」을 말하는지. `backMatterTail()` 단위 테스트만으로는 호출부(JSX 한 줄
   * 재배치)가 실제로 그 값을 그 자리에 꽂는지까지는 못 본다.
   * (스펙 §12 — 뒤 4장은 낱말놀이 2 + 속마음 질문 2이고, 3·4장의 이름은 「속마음 질문」
   * 하나다. §11의 옛 이름은 폐기됐으므로 어느 상태에서도 뜨지 않는다.)
   */
  /* [2026-10-09 편집장] ON 뒤장 = 속마음 질문 2장뿐 — 상품 구성에서도 낱말놀이 부록이 빠진다. */
  it("(ON) 상품 구성이 「속마음 질문 2장」으로 바뀐다(낱말놀이 부록 없음)", async () => {
    const text = await renderProductText(true);
    expect(text).toContain(
      "아이가 만든 동화책 1권(본문 10장 + 삽화 10장 + 속마음 질문 2장) · 목소리 낭독 · 링크 공유 · 내 책장 보관",
    );
    expect(text).not.toContain(RETIRED_NAME);
  });
});
