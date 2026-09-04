/**
 * Q3 페이월의 **화자 계약**. PaywallGate.tsx:96-106을 이식한다.
 * MON-P0-001로 뜯어낸 구조를 되돌리지 않는다: 아바타·말풍선 라운딩이 있으면
 * 문구가 무엇이든 아이 눈엔 캐릭터의 말이다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ChatPaywall } from "./ChatPaywall";
import { trackFunnel } from "@/lib/funnelClient";

// funnelClient는 supabase 클라이언트를 거쳐 실제 네트워크를 친다(voidfire-and-forget) —
// 이 파일은 "어떤 스테이지가 불렸는가"만 보면 되므로 모듈 전체를 목(mock)한다.
vi.mock("@/lib/funnelClient", () => ({ trackFunnel: vi.fn() }));

// globals: false(vite.config.ts) — testing-library가 테스트 간 자동 unmount를 하지 않는다.
// 없으면 이 파일처럼 render()를 여러 번 호출할 때 이전 렌더의 DOM(중복 id·중복 role)이
// 남아 뒤 테스트가 엉뚱하게 실패하거나 통과한다(PaywallGate.test.tsx와 동일 관례).
afterEach(() => {
  cleanup();
  vi.mocked(trackFunnel).mockClear();
});

const setup = (over = {}) =>
  render(<ChatPaywall onPay={vi.fn()} onDismiss={vi.fn()} {...over} />);

/**
 * 말풍선 꼬리 판정 — 특정 리터럴이 아니라 **그 모양**을 잡는다.
 *
 * Tailwind로 같은 모양을 만드는 길이 둘이다:
 *   ① 한 유틸의 4-값 임의값 — `rounded-[18px_18px_18px_5px]` (CSS border-radius 문법 그대로)
 *   ② 코너별 유틸 조합    — `rounded-tl-[18px] rounded-tr-[18px] rounded-br-[18px] rounded-bl-[5px]`
 *   ②' 기본값 + 한 코너 덮어쓰기 — `rounded-2xl rounded-bl-[5px]` (가장 짧은 꼬리 레시피)
 *
 * 🔴 [Task 8] 종전 판정은 ①만 봤다. 검수자가 ②를 그대로 주입했더니 **전 테스트가 초록으로
 *    통과**했다 — 화면엔 꼬리 달린 말풍선이 서 있는데도. 그러면 이 판정은 MON-P0-001이
 *    뜯어낸 구조(부모 화자)를 지키지 못한다. 세 길을 모두 본다.
 *
 * 판정 단위는 **class 속성 하나**다(요소별). 문서 전체를 한 문자열로 훑으면 서로 다른 요소의
 * 코너 값이 섞여 오탐이 난다.
 */
const CORNER_SPAN: Record<string, readonly string[]> = {
  tl: ["tl"], tr: ["tr"], br: ["br"], bl: ["bl"],
  t: ["tl", "tr"], b: ["bl", "br"], l: ["tl", "bl"], r: ["tr", "br"],
  // 논리 속성(RTL 대응) — Tailwind의 s/e는 각각 시작/끝 모서리 두 개다.
  s: ["tl", "bl"], e: ["tr", "br"],
  ss: ["tl"], se: ["tr"], es: ["bl"], ee: ["br"],
};
const ALL_CORNERS = ["tl", "tr", "br", "bl"] as const;

/** class 문자열 하나가 비대칭 라운딩(=말풍선 꼬리)을 만드는가. */
export function classListHasAsymmetricRadius(cls: string): boolean {
  const corner: Record<string, string | undefined> = {};
  let base: string | undefined;

  for (const token of cls.split(/\s+/).filter(Boolean)) {
    const m = /^rounded(?:-([a-z]{1,2}))?-?(\[[^\]]*\]|[a-z0-9]+)?$/.exec(token);
    if (!m) continue;
    const [, seg, rawValue] = m;
    const value = rawValue ?? "DEFAULT"; // 맨 `rounded` = 기본 반경
    if (!seg) {
      // ① 한 유틸에 4-값이 들어온 임의값: `rounded-[18px_18px_18px_5px]`
      if (value.startsWith("[")) {
        const parts = value.slice(1, -1).split(/[_\s]+/).filter(Boolean);
        if (parts.length > 1 && new Set(parts).size > 1) return true;
      }
      base = value;
      continue;
    }
    const span = CORNER_SPAN[seg];
    if (!span) { base = value; continue; } // `rounded-full`·`rounded-lg` 같은 키워드
    for (const c of span) corner[c] = value;
  }

  const specified = ALL_CORNERS.filter((c) => corner[c] !== undefined);
  if (specified.length === 0) return false;
  const values = new Set(specified.map((c) => corner[c]!));
  // ② 지정된 코너끼리 값이 다르면 비대칭
  if (values.size > 1) return true;
  // ②' 일부 코너만 덮어쓰고 나머지는 기본값 — 값이 다르면 그것도 꼬리다
  if (specified.length < ALL_CORNERS.length && base !== undefined && !values.has(base)) return true;
  return false;
}

function hasAsymmetricBracketRadius(html: string): boolean {
  for (const m of html.matchAll(/class="([^"]*)"/g)) {
    if (classListHasAsymmetricRadius(m[1])) return true;
  }
  return false;
}

describe("ChatPaywall", () => {
  it("부모 게이트를 통과하기 전에는 결제 버튼이 DOM에 없다 — 숨김이 아니라 부재", () => {
    // queryByRole은 접근성 트리 기준이라 display:none·hidden 속성으로 "숨긴" 버튼도
    // 이미 배제한다 — "마운트 안 함"과 "숨김"을 구분하지 못한다. 실제 DOM 노드 자체가
    // 없는지는 innerHTML 텍스트 검색으로 확인해야, CSS로 숨기는 회귀를 잡아낸다.
    const { container } = setup();
    expect(container.innerHTML).not.toMatch(/받기/);
    expect(Array.from(container.querySelectorAll("button"))).toHaveLength(2); // 확인 · 나중에 할게요
    expect(screen.getByLabelText("답")).toBeTruthy();
  });

  it("게이트를 통과하면 결제 버튼이 나타난다", () => {
    const onPay = vi.fn();
    const { container } = render(
      <ChatPaywall onPay={onPay} onDismiss={vi.fn()} problem={{ a: 27, b: 15, answer: 42 }} />,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    const pay = screen.getByRole("button", { name: /받기/ });
    fireEvent.click(pay);
    expect(onPay).toHaveBeenCalledTimes(1);
    expect(container).toBeTruthy();
  });

  /**
   * [Fix round 2 — Important] `openChatCheckout`이 DB 저장을 기다리는 동안 버튼이 죽은
   * 것처럼 보이던 결함의 재발 방지. `pending`은 StoryStudio가 그 await 동안 참으로 준다.
   */
  it("[Fix round 2] pending이면 버튼이 비활성화되고 처리 중 문구·스피너로 바뀐다", () => {
    const onPay = vi.fn();
    render(
      <ChatPaywall
        onPay={onPay}
        onDismiss={vi.fn()}
        problem={{ a: 27, b: 15, answer: 42 }}
        pending
      />,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    const pay = screen.getByRole("button", { name: /처리 중/ });
    expect(pay.hasAttribute("disabled")).toBe(true);
    expect(pay.getAttribute("aria-busy")).toBe("true");
    // 원래 CTA 문구("… 받기")는 이 순간 화면에 없다 — 텍스트 교체이지 겹쳐 그린 것이 아니다.
    expect(screen.queryByText(/받기/)).toBeNull();
  });

  it("[Fix round 2] pending 중 클릭은 onPay를 부르지 않는다 — 재탭이 조용히 삼켜지는 대신 애초에 안 눌린다", () => {
    const onPay = vi.fn();
    render(
      <ChatPaywall
        onPay={onPay}
        onDismiss={vi.fn()}
        problem={{ a: 27, b: 15, answer: 42 }}
        pending
      />,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    fireEvent.click(screen.getByRole("button", { name: /처리 중/ }));
    // disabled 버튼은 네이티브로 클릭 이벤트를 안 낸다 — onPay가 아예 안 불린다(더블탭도
    // 마찬가지로 도달하지 못한다). "조용히 삼킨다"가 아니라 "애초에 못 누른다"가 계약이다.
    expect(onPay).not.toHaveBeenCalled();
  });

  it("[Fix round 2] pending을 안 넘기면(기본값) 버튼이 비활성화되지 않는다", () => {
    render(
      <ChatPaywall onPay={vi.fn()} onDismiss={vi.fn()} problem={{ a: 27, b: 15, answer: 42 }} />,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    const pay = screen.getByRole("button", { name: /받기/ });
    expect(pay.hasAttribute("disabled")).toBe(false);
    expect(screen.queryByText(/처리 중/)).toBeNull();
  });

  it("[Fix round 1] 부모 게이트 통과 시 chat_paywall_gate_passed를 보낸다", () => {
    render(
      <ChatPaywall onPay={vi.fn()} onDismiss={vi.fn()} problem={{ a: 27, b: 15, answer: 42 }} />,
    );
    expect(trackFunnel).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(trackFunnel).toHaveBeenCalledTimes(1);
    // dedup 키 없이 단독 렌더하면 종전 동작(단계 이름 dedup) — 하네스·검수용 기본값이다.
    expect(trackFunnel).toHaveBeenCalledWith("chat_paywall_gate_passed", undefined);
  });

  /**
   * [Fix round 3 — 계측 단위] 분자(gate_passed·dismissed)가 분모(shown)와 **같은 스코프**로
   * 세지는지. `trackFunnel`의 기본 키는 단계 이름(=탭 세션 단위)이라, 한 탭에서 두 이야기가
   * 페이월을 만나면 분모는 잠겨 안 세고 분자만 세어 통과율이 거짓이 된다.
   */
  it("[Fix round 3] funnelScope를 받으면 그 스코프를 dedup 키로 쓴다", () => {
    render(
      <ChatPaywall
        onPay={vi.fn()}
        onDismiss={vi.fn()}
        problem={{ a: 27, b: 15, answer: 42 }}
        funnelScope="chat_paywall:story-1"
      />,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(trackFunnel).toHaveBeenCalledWith(
      "chat_paywall_gate_passed",
      "chat_paywall_gate_passed:chat_paywall:story-1",
    );
    fireEvent.click(screen.getByRole("button", { name: "나중에 할게요" }));
    expect(trackFunnel).toHaveBeenCalledWith(
      "chat_paywall_dismissed",
      "chat_paywall_dismissed:chat_paywall:story-1",
    );
  });

  it("말풍선 라운딩을 쓰지 않는다 — 리터럴이 아니라 비대칭 코너 모양 자체를 잡는다", () => {
    const { container } = setup();
    expect(container.innerHTML).not.toMatch(/rounded-\[18px/);
    expect(hasAsymmetricBracketRadius(container.innerHTML)).toBe(false);
  });

  /**
   * 🔴 [Task 8] **판정기 자신의 시험.** 위 단언은 "false가 나온다"만 확인하므로, 판정기가
   * 아무것도 못 잡는 상태여도 초록이다 — 실제로 그랬다(코너별 유틸을 주입한 검수자가
   * 전 테스트 통과를 확인했다). 잡아야 하는 모양을 여기서 직접 먹여 본다.
   */
  it("[Task 8] 판정기가 말풍선 꼬리 3형태를 모두 잡는다 — 초록이 무의미해지지 않게", () => {
    const BUBBLE = [
      // ① 4-값 임의값(종전에도 잡던 형태)
      "rounded-[18px_18px_18px_5px]",
      // ② 코너별 유틸 조합 — 검수자가 주입해 초록으로 통과했던 바로 그 형태
      "rounded-tl-[18px] rounded-tr-[18px] rounded-br-[18px] rounded-bl-[5px]",
      // ②' 기본값 + 한 코너만 덮어쓰기(가장 짧은 꼬리 레시피)
      "rounded-2xl rounded-bl-[5px]",
      // 숫자가 달라도 모양은 같다
      "rounded-tl-lg rounded-tr-lg rounded-br-lg rounded-bl-sm",
    ];
    for (const cls of BUBBLE) {
      expect(classListHasAsymmetricRadius(cls), `못 잡음: ${cls}`).toBe(true);
    }

    const SAFE = [
      "rounded-2xl border border-border bg-card p-5", // 이 컴포넌트가 실제로 쓰는 것
      "rounded-[12px]",
      "rounded-xl object-cover",
      "rounded-tl-lg rounded-tr-lg rounded-br-lg rounded-bl-lg", // 네 코너가 같으면 대칭
      "rounded", // 기본 반경
      "rounded-full", // 원형은 별도 단언(아래)이 따로 본다
    ];
    for (const cls of SAFE) {
      expect(classListHasAsymmetricRadius(cls), `오탐: ${cls}`).toBe(false);
    }
  });

  it("초상은 완전한 원(rounded-full)이 아니다 — 그게 이 레포의 아바타 신호다", () => {
    // AvatarPortrait.tsx가 원형 크롬으로 "AI 얼굴"을 표시한다(챗 아바타 공용 크롬).
    // 페이월 초상이 같은 rounded-full을 쓰면 문구와 무관하게 "캐릭터가 말을 건다"는
    // 신호로 읽힌다(MON-P0-001이 뜯어낸 바로 그 신호).
    const { container } = render(
      <ChatPaywall
        portraitUrl="https://example.com/hero.png"
        onPay={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    const img = container.querySelector("img");
    expect(img).toBeTruthy();
    expect(img?.className ?? "").not.toMatch(/rounded-full/);
  });

  /**
   * [점화 Phase 1 Task 4, 2026-09-04 → Fix round 1 강화] **초상이 표지처럼 액자화된다.**
   * 종전엔 초상이 테두리 없이 떠 있다가 바로 아래 안내 카드(문구)와 짝지어 "얼굴 + 그
   * 얼굴의 말"로 읽혔다 — 비대칭 라운딩이 없어도 배치 자체가 그 관례를 흉내 낸다.
   *
   * 🔴 [Fix round 1 — 검수 지적] 첫 시도(`bg-card` 액자를 `bg-card` 패널 위에)는 배경이
   * 같아 윤곽이 사실상 안 보였고, 아래 전폭 안내 카드와 다시 "짝"으로 읽혔다. 지금은 구조가
   * 두 겹이다 — 바깥 매트(`bg-muted`·`border-2`·`shadow-md`, `img.parentElement.parentElement`)
   * 가 실제로 부모 패널(`bg-card`)과 다른 색이고, 안쪽(`img.parentElement`)은 사진을 자르는
   * `overflow-hidden rounded-lg` 한 겹뿐이다.
   */
  it("[Task 4] 초상이 부모 패널과 다른 배경의 매트 프레임 안에 있다 — 말풍선이 아니라 사물로 읽히는 구조", () => {
    const { container } = render(
      <ChatPaywall portraitUrl="https://example.com/hero.png" onPay={vi.fn()} onDismiss={vi.fn()} />,
    );
    const img = container.querySelector("img")!;
    const clip = img.parentElement!;
    const mat = clip.parentElement!;
    expect(mat).toBeTruthy();
    // 부모 패널(바깥 컨테이너)의 배경 클래스 — 여기와 달라야 액자가 "다른 사물"로 보인다.
    const panel = container.querySelector(".flex.w-full.flex-col.items-center")!;
    expect(panel.className).toMatch(/\bbg-card\b/);
    expect(mat.className).toMatch(/\bbg-muted\b/);
    expect(mat.className).not.toMatch(/\bbg-card\b/);
    // 테두리·그림자도 sm에서 한 단 올렸다 — 종전(border·shadow-sm)으로 되돌아가면 실패한다.
    expect(mat.className).toMatch(/rounded-xl/);
    expect(mat.className).toMatch(/border-2/);
    expect(mat.className).toMatch(/shadow-md/);
    expect(mat.className).not.toMatch(/shadow-sm/);
    // 위 "완전한 원이 아니다" 테스트와 같은 이유로 액자도 원형이면 안 된다.
    expect(mat.className).not.toMatch(/rounded-full/);
  });

  /**
   * [Fix round 1] "짝(matched pair)"으로 안 읽히려면 안내 카드와의 간격이 부모의 균일한
   * `gap-4`보다 커야 한다(같은 gap = 같은 층위의 두 조각) — 매트 자체의 `mb-1`이 그 처방.
   */
  it("[Task 4 — Fix round 1] 액자와 안내 카드 사이 간격이 부모 gap보다 크다(짝처럼 안 보이게)", () => {
    const { container } = render(
      <ChatPaywall portraitUrl="https://example.com/hero.png" onPay={vi.fn()} onDismiss={vi.fn()} />,
    );
    const img = container.querySelector("img")!;
    const mat = img.parentElement!.parentElement!;
    expect(mat.className).toMatch(/\bmb-1\b/);
  });

  it("[Task 4] 액자 라운딩은 대칭이다 — 새 구조도 말풍선 꼬리를 만들지 않는다", () => {
    const { container } = render(
      <ChatPaywall portraitUrl="https://example.com/hero.png" onPay={vi.fn()} onDismiss={vi.fn()} />,
    );
    const img = container.querySelector("img")!;
    const clip = img.parentElement!;
    const mat = clip.parentElement!;
    expect(classListHasAsymmetricRadius(mat.className)).toBe(false);
    expect(classListHasAsymmetricRadius(clip.className)).toBe(false);
    expect(classListHasAsymmetricRadius(img.className)).toBe(false);
  });

  /**
   * [점화 Phase 1 Task 4] 캡션은 "이 그림이 무엇인지"만 `alt`로 말한다 — 화면에 새 산문을
   * 얹지 않는다(신규 부모 대상 문구를 짓지 않는다는 원칙과, 편집장 대기 접미사가 이 저장소
   * 전체에서 0건이어야 한다는 요건 둘 다와 상충하므로 새 캡션 문구를 짓지 않았다).
   * `CharacterRevealParcel.tsx`가 이미 쓰는 것과 같은 어휘를 재사용한다(새 문구 아님).
   */
  it("[Task 4] 초상을 이야기의 주인공으로 이름 붙인다 — alt로만, 화면에 새 문구는 얹지 않는다", () => {
    const { container } = render(
      <ChatPaywall portraitUrl="https://example.com/hero.png" onPay={vi.fn()} onDismiss={vi.fn()} />,
    );
    const img = container.querySelector("img")!;
    expect(img.getAttribute("alt")).toBe("주인공 모습");
    // 화면에 보이는 텍스트(alt 제외)에는 이 라벨이 새로 뜨지 않는다 — alt는 텍스트 노드가
    // 아니라 속성이라 textContent에 안 잡힌다는 것을 이 assert로 못박는다.
    expect(container.textContent ?? "").not.toMatch(/주인공/);
  });

  it("아이 이름으로 부르지 않는다", () => {
    setup();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/작가님/);
  });

  it("나중에 할게요를 누르면 onDismiss가 불린다", () => {
    const onDismiss = vi.fn();
    render(<ChatPaywall onPay={vi.fn()} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "나중에 할게요" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("[Fix round 1] 나중에 할게요를 누르면 chat_paywall_dismissed도 보낸다", () => {
    const onDismiss = vi.fn();
    render(<ChatPaywall onPay={vi.fn()} onDismiss={onDismiss} />);
    expect(trackFunnel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "나중에 할게요" }));
    expect(trackFunnel).toHaveBeenCalledTimes(1);
    expect(trackFunnel).toHaveBeenCalledWith("chat_paywall_dismissed", undefined);
    // 계측이 onDismiss 자체를 대체하면 안 된다 — 둘 다 불려야 한다(계측 실패해도 흐름은 진행).
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

/**
 * [ADR-0053 D2] **로그인 → 부모 게이트 → 결제** 순서와 `wait`의 존재.
 *
 * 세 상태를 boolean으로 표현하면 `wait`이 반드시 어느 한쪽으로 접히고, 그러면
 * ⑴ 로그인 쪽으로 접을 때: **세션 있는 부모가 첫 프레임에 로그인을 또 요구받는다**
 *    (`payStepGate.ts`·`chatEntryGate.ts`가 «감사 P0-5»라는 이름으로 두 번 기록한 사고)
 * ⑵ 게이트 쪽으로 접을 때: 비로그인 부모가 덧셈을 푼 뒤에야 로그인을 만난다.
 * 그래서 prop이 `needsLogin: boolean`이 아니라 `step`이다.
 */
describe("ChatPaywall — 로그인 스텝 (ADR-0053 D2)", () => {
  const GATE_COPY = /보호자 확인이 필요해요/;

  it("🔴 비로그인이면 부모 게이트가 아니라 로그인이 먼저 보인다", () => {
    setup({ step: "login" });
    expect(screen.queryByText(GATE_COPY)).toBeNull();
    expect(screen.getByRole("button", { name: /로그인/ })).toBeTruthy();
  });

  it("로그인 상태면 로그인 스텝을 건너뛰고 부모 게이트가 보인다 (S8)", () => {
    setup({ step: "gate" });
    expect(screen.getByText(GATE_COPY)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /로그인/ })).toBeNull();
  });

  it("🔴 wait에서는 둘 다 아니다 — 세션 있는 부모에게 로그인을 또 청하지 않는다", () => {
    setup({ step: "wait" });
    expect(screen.queryByText(GATE_COPY)).toBeNull();
    expect(screen.queryByRole("button", { name: /로그인/ })).toBeNull();
  });

  it("step을 안 주면 종전대로 부모 게이트 — 단독 렌더 하네스가 안 깨진다", () => {
    setup();
    expect(screen.getByText(GATE_COPY)).toBeTruthy();
  });

  it("🔴 로그인 버튼은 onLogin을 부르고, 그때 login_started를 쏜다", () => {
    const onLogin = vi.fn();
    setup({ step: "login", onLogin, funnelScope: "chat_paywall:s1" });
    fireEvent.click(screen.getByRole("button", { name: /로그인/ }));
    expect(onLogin).toHaveBeenCalledTimes(1);
    expect(trackFunnel).toHaveBeenCalledWith(
      "chat_paywall_login_started",
      "chat_paywall_login_started:chat_paywall:s1",
    );
  });

  it("🔴 «나중에 할게요»는 어느 스텝에서도 살아 있다 — 부모를 가두지 않는다", () => {
    for (const step of ["wait", "login", "gate"] as const) {
      cleanup();
      setup({ step });
      expect(screen.getByRole("button", { name: /나중에/ })).toBeTruthy();
    }
  });
});
