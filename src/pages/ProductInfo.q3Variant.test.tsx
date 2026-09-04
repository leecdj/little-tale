/**
 * ProductInfo.tsx(`/product`)의 Q3 페이월 변형(ON/OFF) 실렌더 검증 —
 * [Fix round 3, 2026-09-04 · 독립 검수 반영].
 *
 * ## 왜 필요했나
 *
 * `SERVICE_DELIVERY_PERIOD_DETAIL`(`checkoutProduct.ts:79`)은 플래그로 문장을 갈아탄다.
 * 그런데 이 상수의 **ON 분기가 실제 화면에 어떻게 렌더되는지**를 재는 테스트가 하나도
 * 없었다 — `checkoutCopySplit.test.ts`는 상수 값·소스 정규식만 보고, 그 방식은
 * `Terms.q3Variant.test.tsx` 상단이 적어 둔 바로 그 함정에 빠진다(ON/OFF 리터럴이 파일에
 * 둘 다 있으니, `<Row label="서비스 제공기간">` 전체를 지워도 상수 테스트는 전부 통과한다).
 *
 * 하필 `/product`는 **결제대행사 심사가 직접 여는 URL**이다(파일 상단 주석: "심사에
 * 제출할 주소"). 전자상거래법 13조가 요구하는 «서비스 제공기간» 칸이 점화 순간 어떤
 * 문장을 말하는지는, 상수가 아니라 **렌더된 화면**으로 잠가야 한다.
 *
 * ## 방법
 *
 * `Terms.q3Variant.test.tsx`와 같은 패턴 — `vi.doMock` + `vi.resetModules` + 동적 import로
 * 플래그를 ON/OFF 각각 고정해 실제로 렌더한다. `checkoutProduct.ts`가 **모듈 로드 시점에**
 * `isChatPaywallCopyEnabled()`를 평가하므로(상수 초기화), `resetModules` 없이 정적 목을
 * 쓰면 한 방향밖에 못 잰다.
 *
 * ## 홈(`HomePage.tsx`)은 왜 여기 없나 — 💡 보너스 발견(2026-09-04)
 *
 * 검수 지적은 "«/product`와 홈»의 ON 분기를 재는 렌더 테스트가 없다"였는데, 실제로
 * 코드를 열어 보니 **홈은 이 상수를 렌더하지 않는다**: `HomePage.tsx:15-16`이
 * `SERVICE_DELIVERY_PERIOD_DETAIL`·`_LABEL`을 import하지만 파일 어디에서도 쓰지 않는다
 * (`grep -n "SERVICE_DELIVERY" src/pages/HomePage.tsx` → import 두 줄이 전부).
 * `noUnusedLocals: false`(tsconfig.app.json:17)라 typecheck도 안 잡는다. 즉 이 상수의
 * 살아 있는 소비처는 `/product` 하나뿐이다 — 점화 체크리스트 그룹 4 #14의 안전 논거가
 * "`CheckoutSheet.tsx:420`과 HomePage가 그대로 읽는다"고 적은 것은 **두 곳 다 낡았다**
 * (시트는 `_LEGACY`/`_CHAT_PAYWALL`로 갈라졌고, 홈은 애초에 안 읽는다). 그 정정은
 * 체크리스트 14번 행에 남겼다.
 *
 * 홈에도 플래그로 갈리는 «제공 모델» 문장이 하나 있긴 하다 — FAQ 답변
 * (`HomePage.tsx:1168-1169`). 그건 이 상수와 다른 문자열이라 여기서 재지 않는다.
 * 홈 전체를 렌더하려면 오디오·인증·퍼널·샘플북까지 목을 쌓아야 하는데, 그 비용으로 사는
 * 것이 «FAQ 한 문장»이라 지금은 값을 못 한다(심사가 보는 칸은 `/product`다). 죽은 import를
 * 지우는 것도 이 브랜치 밖 — 점화와 무관한 정리라 별건으로 남긴다(작업 원칙 5).
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

afterEach(() => {
  cleanup();
  vi.doUnmock("@/lib/chatPaywallFlag");
  vi.resetModules();
});

/** ProductInfo를 플래그 고정값으로 새로 import해서 렌더한 뒤 본문 텍스트를 돌려준다. */
async function renderProductText(on: boolean): Promise<string> {
  vi.doMock("@/lib/chatPaywallFlag", () => ({ isChatPaywallCopyEnabled: () => on }));
  const { default: ProductInfo } = await import("./ProductInfo");
  const { container } = render(
    <MemoryRouter>
      <ProductInfo />
    </MemoryRouter>,
  );
  return container.textContent ?? "";
}

describe("/product — 서비스 제공기간 칸의 Q3 변형 (실렌더, 결제대행사 심사 URL)", () => {
  /**
   * 🔴 OFF는 오늘 라이브다. 이 문장이 바뀌면 심사 중인 페이지가 바뀐 것이다 —
   * 점화 플랜 Global Constraint("플래그 OFF는 끝까지 현행과 동일")의 렌더 쪽 자물쇠.
   */
  it("(OFF) 제공기간이 오늘 라이브 문장 그대로다 — 「결제와 동시에 전체 동화책이 열려요」", async () => {
    const text = await renderProductText(false);
    expect(text).toContain(
      "결제와 동시에 전체 동화책이 열려요. 삽화 생성까지 통상 5분 이내에 완료됩니다.",
    );
    expect(text).not.toContain("남은 이야기가 모두 열려요");
  });

  /**
   * 🔴 이쪽이 이 파일의 존재 이유다 — 점화 순간 이 칸이 **새 제공 모델**을 말하는지.
   * 결제 시점에 책이 아직 없다는 사실이 이 문장에 반영되지 않으면, 심사가 보는 상품
   * 페이지가 실제 제공물과 다른 것을 약속한다(그 자체가 반려 사유).
   */
  it("(ON) 제공기간이 새 모델 문장으로 바뀐다 — 「결제와 동시에 남은 이야기가 모두 열려요」", async () => {
    const text = await renderProductText(true);
    expect(text).toContain(
      "결제와 동시에 남은 이야기가 모두 열려요. 이야기를 마치면 동화책이 완성되고, " +
        "삽화 생성까지 통상 5분 이내에 완료됩니다.",
    );
    expect(text).not.toContain("결제와 동시에 전체 동화책이 열려요");
  });

  /**
   * 라벨(`SERVICE_DELIVERY_PERIOD_LABEL` = "결제 즉시")은 **두 변형 어디서도 안 바뀐다**
   * — `checkoutProduct.ts:39-48`의 🔒 코디네이터 판정("되돌리지 않는 결정, 다음 스윕에서
   * 다시 열지 말 것")을 렌더로 잠근다. 상수 테스트가 아니라 여기서 재는 이유는 위와 같다.
   */
  it("(ON·OFF 공통) 제공기간 라벨 「결제 즉시」는 두 변형 모두에서 그대로다", async () => {
    expect(await renderProductText(false)).toContain("결제 즉시");
    cleanup();
    vi.doUnmock("@/lib/chatPaywallFlag");
    vi.resetModules();
    expect(await renderProductText(true)).toContain("결제 즉시");
  });
});
