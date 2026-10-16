import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PaywallCtaPanel } from "@/components/PaywallGate";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";

/**
 * 잠긴 미리보기 큰 버튼의 **세 얼굴** — 실제로 그려 본다.
 *
 * 🔴 소스 정규식(`lockedFreeCtaWiring.test.ts`)은 **배선**을 쥐고, 이 파일은 **그려진 글자**를
 *    쥔다. 둘 다 필요하다 — 배선만 보면 분기가 있는데 글자가 틀린 경우를 놓치고, 글자만 보면
 *    분기 순서가 바뀐 것을 놓친다.
 *
 * ⚠️ 잠긴 미리보기 **화면 전체**는 로컬에서 못 띄운다(세션에 초안이 없으면 `/my-library` 로
 *    튕기고, 초안을 만들려면 Supabase 가 필요한데 이 환경은 더미다). 그래서 패널만 띄운다 —
 *    실화면 확인은 배포 뒤 사람 몫이다(`PLAYTEST-QUEUE`).
 */
/* ⚠️ 이 리포의 vitest 설정에 auto-cleanup 이 없다 — 안 치우면 앞 테스트의 DOM 이 남아
   「Found multiple elements」로 **엉뚱한 실패**가 난다(초판이 그랬다). */
afterEach(cleanup);

const base = { authorName: "Mina", storyTitle: "숲", freePages: 3, totalPages: 10, onPayClick: () => {} };

describe("잠긴 미리보기 큰 버튼 — 부모마다 참인 말이 다르다", () => {
  it("비로그인 — 무료를 **낙관적으로** 약속하고, 가격은 다음 책 값으로 작게 내려간다", () => {
    render(<PaywallCtaPanel {...base} freeFace="login" />);
    expect(screen.getByText(/카카오로 로그인하고 끝까지 무료로 보기/)).toBeTruthy();
    /* 🔴 Aside 가 잡은 그 화면이 되돌아오지 않는다. */
    expect(screen.queryByText(/전체 동화책 받기/)).toBeNull();
    /* 가격은 사라지지 않는다 — **다음 책의 값**으로 작게 남는다. */
    expect(screen.getByText(new RegExp(`다음 책부터 한 권 ${DIGITAL_PRICE_LABEL}`))).toBeTruthy();
    /* 🔴 「한 번 결제」는 이 책에 결제가 없으므로 거짓이다. */
    expect(screen.queryByText(/한 번 결제/)).toBeNull();
  });

  it("로그인 + 자격 있음 — 「카카오로 로그인하고」를 뺀다(이미 로그인했다)", () => {
    render(<PaywallCtaPanel {...base} freeFace="free" />);
    expect(screen.getByText(/^끝까지 무료로 보기$/)).toBeTruthy();
    expect(screen.queryByText(/카카오로 로그인하고/)).toBeNull();
    expect(screen.getByText(new RegExp(`다음 책부터 한 권 ${DIGITAL_PRICE_LABEL}`))).toBeTruthy();
  });

  it("🔴 자격이 없거나 모를 때 — 무료를 **말하지 않는다**(못 지킬 약속을 안 한다)", () => {
    render(<PaywallCtaPanel {...base} freeFace="none" />);
    /* 이미 무료를 쓴 부모에게 「끝까지 무료」를 보이면 누른 뒤 402 로 되돌려야 한다 —
       10-15 검수가 「돈 새는 경로」로 잡은 것과 같은 종류다. */
    expect(screen.queryByText(/끝까지 무료로 보기/)).toBeNull();
    expect(screen.getByText(new RegExp(`전체 동화책 받기 · ${DIGITAL_PRICE_LABEL}`))).toBeTruthy();
    expect(screen.getByText(/한 번 결제/)).toBeTruthy();
  });

  it("기본값은 'none' — 얼굴을 안 넘긴 호출부가 실수로 무료를 약속하지 않는다", () => {
    render(<PaywallCtaPanel {...base} />);
    expect(screen.queryByText(/끝까지 무료로 보기/)).toBeNull();
  });
});
