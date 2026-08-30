/**
 * Terms.tsx의 Q3 페이월 변형(ON/OFF) 검증 — [Fix round 1 · Finding 1].
 *
 * `legalDocs.test.ts`는 Terms.tsx를 **소스 텍스트**로 읽어 정규식을 돌린다. 삼항 분기가 생긴
 * 뒤로 그 방식은 두 변형을 구분하지 못한다 — 파일 안에 ON/OFF 리터럴이 **둘 다** 그대로
 * 있어서, 어느 쪽이 실제로 렌더되든 정규식이 통과해 버린다. 실제로 8조① 시험 사용 안내
 * 문단(ON/OFF 두 갈래를 감싼 `<p>` 전체)을 통째로 지워도 `legalDocs.test.ts`의 기존 23개
 * 테스트가 전부 통과했다(독립 검수자 발견).
 *
 * 그래서 여기서는 플래그를 각각 고정해 **실제로 렌더**하고, 렌더된 텍스트에 법정 요건이
 * 남아 있는지를 변형별로 확인한다. `vi.doMock` + 동적 import를 쓰는 이유는 ON/OFF를 같은
 * 파일 안에서 각각 다른 값으로 목(mock)해야 하기 때문이다(정적 `vi.mock`는 파일당 한 번뿐).
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

afterEach(() => {
  cleanup();
  vi.doUnmock("@/lib/chatPaywallFlag");
  vi.resetModules();
});

/** Terms.tsx를 플래그 고정값으로 새로 import해서 렌더한 뒤 본문 텍스트를 돌려준다. */
async function renderTermsText(on: boolean): Promise<string> {
  vi.doMock("@/lib/chatPaywallFlag", () => ({ isChatPaywallCopyEnabled: () => on }));
  const { default: Terms } = await import("./Terms");
  const { container } = render(
    <MemoryRouter>
      <Terms />
    </MemoryRouter>,
  );
  return container.textContent ?? "";
}

describe("Terms.tsx — Q3 페이월 변형별 법정 요건 (실렌더)", () => {
  for (const on of [false, true] as const) {
    const label = on ? "ON" : "OFF";

    it(`(${label}) 필수 3패턴 — 17조 제2항 제5호 · 청약철회가 제한 · 전액 환불`, async () => {
      const text = await renderTermsText(on);
      expect(text).toMatch(/제17조 제2항 제5호/);
      expect(text).toMatch(/청약철회가 제한/);
      expect(text).toMatch(/전액 환불/);
    });
  }

  /**
   * 🔴 이 두 테스트가 진짜 게이트다 — 위 3패턴은 8조①의 법 인용 문단(분기 밖)에 있어서
   * ON 블록을 통째로 지워도 안 깨진다. "시험 사용 안내 문장 자체가 각 변형에 남아 있는가"는
   * 오직 이 두 테스트만 본다.
   */
  it("(OFF) 시험 사용 안내(요건③)가 '무료 미리보기를 제공'으로 렌더된다", async () => {
    const text = await renderTermsText(false);
    expect(text).toMatch(/완성될 동화책의 내용을 확인할 수 있도록\s*무료 미리보기를 제공/);
  });

  it("(ON) 시험 사용 안내(요건③)가 사라지지 않는다 — '이야기 만들기 대화의 앞부분을 무료로 제공'", async () => {
    const text = await renderTermsText(true);
    expect(text).toMatch(/서비스의 내용을 확인할 수 있도록\s*이야기 만들기 대화의 앞부분을 무료로 제공/);
  });

  /**
   * [Finding 2와 겹치는 보강] OFF 변형은 가맹 심사가 끝날 때까지 오늘 라이브와 바이트
   * 단위로 같아야 한다. 8조 서두 문장 전체를 고정해 둔다.
   */
  it("(OFF) 8조 서두 문장이 오늘 라이브와 같다 — 결제대행사 심사 기간 동결", async () => {
    const text = await renderTermsText(false);
    expect(text).toContain(
      "서비스가 제공하는 동화책은 디지털 콘텐츠이며, 결제가 완료되는 즉시 이용자에게 전체 콘텐츠의 열람 권한이 부여되어 제공이 개시됩니다.",
    );
  });

  it("(ON) 8조 서두 문장이 '남은 이야기 만들기와 완성될 동화책 전체'를 말한다", async () => {
    const text = await renderTermsText(true);
    expect(text).toContain(
      "서비스가 제공하는 동화책은 디지털 콘텐츠이며, 결제가 완료되는 즉시 이용자에게 남은 이야기 만들기와 완성될 동화책 전체의 이용 권한이 부여되어 제공이 개시됩니다.",
    );
  });
});
