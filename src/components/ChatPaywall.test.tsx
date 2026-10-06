/**
 * Q3 페이월의 **화자 계약**. PaywallGate.tsx:96-106을 이식한다.
 * MON-P0-001로 뜯어낸 구조를 되돌리지 않는다: 아바타·말풍선 라운딩이 있으면
 * 문구가 무엇이든 아이 눈엔 캐릭터의 말이다.
 *
 * 🔴 [Fix round 4] 계약에 조항이 하나 늘었다 — **안내문을 말풍선 «표면»에 담지 않는다.**
 * 종전 세 조항(아바타·비대칭 라운딩·아이 호칭)을 전부 통과하고도 같은 인상이 났기 때문이다:
 * 꼬리 없는 둥근 채움 카드는 세 조항 어디에도 안 걸리면서 챗의 시각 가족 안에 그대로 남는다.
 * 판정기는 `readsAsChatSurface`이고, 그 판정기 자신도 시험받는다(아래).
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ChatPaywall } from "./ChatPaywall";
import { trackFunnel } from "@/lib/funnelClient";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";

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

/**
 * 조각 극장에 물릴 «아이가 고른 카드» 픽스처.
 * 실제 Q3 시점과 같은 3장 — `theaterPiecesFromMessages`가 내는 모양 그대로다.
 */
const PIECES = [
  { id: "adventure.start.1.a", label: "신발 끈 꽉 묶고 출발!" },
  { id: "adventure.explore.2.a", label: "살금살금 다가가자!" },
  { id: "adventure.goal.3.a", label: "반짝이는 보물을 찾자!" },
];

const setup = (over = {}) =>
  render(<ChatPaywall pieces={PIECES} onPay={vi.fn()} onDismiss={vi.fn()} {...over} />);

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

/**
 * 🔴 [Fix round 4] **말풍선 «표면» 판정 — 꼬리가 아니라 그릇을 본다.**
 *
 * `classListHasAsymmetricRadius`는 «꼬리»만 잡는다. 그런데 round 1~3의 안내 카드는 꼬리가
 * 없는데도 화면에서 말풍선으로 읽혔다(리허설 판정 B) — 챗의 발화체가 공유하는 최소 공통형이
 * 꼬리가 아니라 **「둥근 모서리 + 자기 채움」** 이기 때문이다. DESIGN §7.4·§7.5의 셋이
 * 전부 그 조합이다: AI 버블(`bg-card` + 4값 라운딩) · 사용자 버블(`bg-primary` + 4값 라운딩) ·
 * 힌트 카드(`bg-card rounded-2xl`). 둘 다 있으면 «떠 있는 말 덩어리»가 되고, 하나만 있으면
 * (줄만 있는 구획 · 각진 판) 그렇게 읽히지 않는다.
 *
 * 그래서 AND다 — OR로 넓히면 이 패널의 정당한 요소(부모 패널 자신, 환불 고지 알약, CTA 버튼)까지
 * 전부 위반으로 잡혀 판정이 쓸모없어진다. 이 판정기가 보는 것은 **안내문 하나**다.
 *
 * `rounded-none`은 «각지게 하겠다»는 명시라 둥근 것으로 세지 않는다.
 */
export function readsAsChatSurface(cls: string): boolean {
  const tokens = cls.split(/\s+/).filter(Boolean);
  const rounded = tokens.some((t) => /^rounded(-|$)/.test(t) && t !== "rounded-none");
  // 자기 배경을 갖는가. `bg-gradient-*`·`bg-cover` 같은 비-색상 유틸은 채움이 아니다.
  const filled = tokens.some((t) => /^bg-/.test(t) && !/^bg-(gradient|cover|contain|center|no-repeat|fixed|local|scroll|clip|origin|blend)/.test(t));
  return rounded && filled;
}

describe("ChatPaywall", () => {
  /**
   * 🔴 [2026-09-16 편집장 지시 · 결정 6] **여기 있던 두 테스트가 뒤집혔다.**
   *
   * 옛 계약: 「부모 게이트를 통과하기 전에는 결제 버튼이 DOM에 없다」.
   * 그 계약 때문에 부모가 이 화면에서 처음 보는 것이 «17 + 63 =»이었고,
   * **가격도 CTA도 덧셈을 풀기 전에는 DOM에 없었다**(실측 2026-09-15).
   * 무엇을 사는지 모르는 채로 시험을 치는 화면이었다.
   *
   * 새 계약: **무엇을 받는지 → 얼마인지 → 누르면 그때 어른 확인.**
   * ⚠️ 어른 확인이 **없어진 것이 아니다** — `CheckoutSheet`로 옮겨갔고 거기서도
   *    **곱셈구구**다(꾹 누르기 아님 · ADR-0056). 그 계약은 `chatPaywallFlow.test.tsx`가 잠근다.
   */
  it("🔴 가격과 CTA가 첫 화면에 있다 — 덧셈을 풀기 전에도", () => {
    const { container } = setup();
    // 가격: CTA 라벨에 금액이 박혀 있다
    expect(container.innerHTML).toMatch(/받기/);
    expect(screen.getByRole("button", { name: /받기/ })).toBeTruthy();
    // 무엇이 포함되는지: 가치 스택이 함께 선다
    expect(container.textContent ?? "").toMatch(/페이지/);
    // 그리고 이 화면엔 부모 게이트가 없다 — 그건 결제 버튼 뒤로 갔다
    expect(screen.queryByLabelText("답")).toBeNull();
    expect(container.textContent ?? "").not.toMatch(/보호자 확인이 필요해요/);
  });

  it("결제 버튼을 누르면 onPay가 불린다 — 중간 관문 없이", () => {
    const onPay = vi.fn();
    setup({ onPay });
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    expect(onPay).toHaveBeenCalledTimes(1);
  });

  /**
   * [Fix round 2 — Important] `openChatCheckout`이 DB 저장을 기다리는 동안 버튼이 죽은
   * 것처럼 보이던 결함의 재발 방지. `pending`은 StoryStudio가 그 await 동안 참으로 준다.
   */
  it("[Fix round 2] pending이면 버튼이 비활성화되고 처리 중 문구·스피너로 바뀐다", () => {
    const onPay = vi.fn();
    render(
      <ChatPaywall
        pieces={PIECES}
        onPay={onPay}
        onDismiss={vi.fn()}
       
        pending
      />,
    );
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
        pieces={PIECES}
        onPay={onPay}
        onDismiss={vi.fn()}
       
        pending
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /처리 중/ }));
    // disabled 버튼은 네이티브로 클릭 이벤트를 안 낸다 — onPay가 아예 안 불린다(더블탭도
    // 마찬가지로 도달하지 못한다). "조용히 삼킨다"가 아니라 "애초에 못 누른다"가 계약이다.
    expect(onPay).not.toHaveBeenCalled();
  });

  it("[Fix round 2] pending을 안 넘기면(기본값) 버튼이 비활성화되지 않는다", () => {
    render(
      <ChatPaywall pieces={PIECES} onPay={vi.fn()} onDismiss={vi.fn()} />,
    );
    const pay = screen.getByRole("button", { name: /받기/ });
    expect(pay.hasAttribute("disabled")).toBe(false);
    expect(screen.queryByText(/처리 중/)).toBeNull();
  });

  it("[계측 2026-09-16] 결제하기를 누르면 chat_paywall_gate_passed를 보낸다 — 의미가 «CTA 탭»으로 바뀌었다", () => {
    render(
      <ChatPaywall pieces={PIECES} onPay={vi.fn()} onDismiss={vi.fn()} />,
    );
    expect(trackFunnel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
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
        pieces={PIECES}
        onPay={vi.fn()}
        onDismiss={vi.fn()}
       
        funnelScope="chat_paywall:story-1"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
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

  /**
   * 🔴 [2026-09-16 편집장 재판정] 여기 있던 **초상 액자 테스트 5개**와, 그 뒤 한 라운드
   * 존재했던 **조각 극장 테스트 4개**를 모두 걷었다.
   *
   * 경위: ①액자를 빼고 «아직 안 켜진 조각 극장»(공전·별가루·꺼진 심장)을 세웠다가
   * ②편집장이 금지선을 **«아이에게 말 거는 시각 언어 전부»**로 확정하면서 그 극장이
   * 액자보다 **더 큰 후퇴**임이 드러나 걷어냈다. 지금 서 있는 것은 아이가 고른 카드를
   * **정지한 채** 한 줄로 놓는 `PaywallChosenCards`다. 근거 원문은 그 파일 주석과
   * `docs/audits/patches/MON-P0-001.md`의 기각 판례.
   *
   * 아래 셋이 그 결정을 잠근다. 옛 계약 중 **아바타 신호 금지**(원형·비대칭 라운딩)는
   * 대상만 초상→카드로 바뀌어 그대로 살아 있다.
   */
  it("[증거 줄] 카드는 원형도 비대칭 라운딩도 아니다 — 아바타 신호 금지는 대상만 바뀌어 유지된다", () => {
    const { container } = setup();
    const imgs = Array.from(container.querySelectorAll("img"));
    expect(imgs.length).toBeGreaterThan(0); // 픽스처 3장이 실제로 렌더됐다
    for (const img of imgs) {
      expect(img.className).not.toMatch(/rounded-full/);
      expect(classListHasAsymmetricRadius(img.className), img.className).toBe(false);
    }
  });

  /**
   * 🔴 **이 줄은 움직이지 않는다.** 그것이 계약의 전부다.
   *
   * 공전·별가루·반짝임·박동은 전부 **아이의 보상 어휘**다. 화자가 없어도 그걸 결제 화면에
   * 놓으면 **수신자가 아이**가 되고, 그것이 MON-P0-001이 금지한 축이다
   * ("시각 언어가 화자를 결정한다"). 한 라운드 동안 실제로 그 극장이 여기 서 있었으므로,
   * 되돌아가는 것을 이 테스트가 막는다.
   *
   * 🔴 **초판은 대리 지표였다**(검수 돌연변이로 반증, 2026-09-16): `animate-piece-*` 같은
   *    **이름 목록**을 금지했더니 목록에 없는 새 이름(`animate-card-shimmer`)이 **초록으로
   *    통과**했다. 그래서 «무엇을 금지할지»를 세지 않고 **«이 줄 안에 애니메이션이 있는가»**를
   *    본다 — 범용 `/\banimate-/`.
   *    스코프를 `data-testid="chosen-cards"`로 좁히는 이유: 같은 패널의 결제 대기 스피너
   *    (`Loader2`의 `animate-spin`)는 **정당한** 애니메이션이라 패널 전체에 걸면 오탐이 난다.
   */
  it("🔴 [증거 줄] 움직이지 않는다 — 이 줄 안에 애니메이션이 하나도 없다(이름 불문)", () => {
    const { container } = setup();
    const strip = container.querySelector('[data-testid="chosen-cards"]');
    expect(strip, "증거 줄을 못 찾았다 — data-testid가 사라지면 이 가드는 아무것도 안 잰다").toBeTruthy();
    const animated = Array.from(strip!.querySelectorAll("*")).filter((el) =>
      /\banimate-/.test(el.className?.toString() ?? ""),
    );
    expect(
      animated.map((el) => el.className.toString()),
      "이 줄에 애니메이션이 있으면 수신자가 아이가 된다(MON-P0-001 기각 판례)",
    ).toEqual([]);
    expect(/\banimate-/.test(strip!.className.toString()), strip!.className.toString()).toBe(false);

    // 진행 상태로도 읽히면 안 된다 — 여기는 결제 결정 화면이지 대기 화면이 아니다.
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.querySelector("[aria-live]")).toBeNull();
  });

  /**
   * 카드가 0장인 경우(카드 아닌 턴만으로 Q3에 닿거나, 복원 경로에서 `hintCard` 유실) —
   * 빈 칸만 있는 줄은 «로딩»으로 읽히므로 띠 자체를 그리지 않는다.
   * ⚠️ 그러면 이 패널의 시각 자산이 0이 된다(순수 텍스트 영수증). 그래서 `pieces`를
   *    **필수 prop**으로 뒀다 — 호출부가 모르고 지나칠 수 없게.
   */
  it("[증거 줄] 카드가 0장이면 띠를 그리지 않는다 — 빈 칸 줄은 «로딩»으로 읽힌다", () => {
    const { container } = setup({ pieces: [] });
    expect(container.querySelectorAll("img")).toHaveLength(0);
    // 그래도 패널 본체는 산다(안내문·CTA 경로가 죽으면 안 된다)
    expect(container.textContent ?? "").toMatch(/무료 체험/);
  });

  /**
   * 🔴 [Fix round 4] **화자 계약의 넷째 조항 — 안내문은 말풍선 계열 «표면»이 아니다.**
   *
   * 왜 새 조항이 필요했나: round 1~3은 기존 세 조항(아바타 없음·비대칭 라운딩 없음·
   * 아이 호칭 없음)을 **전부 통과하면서** 같은 인상을 냈다. 리허설이 실챗에서 찍은 화면이
   * 이유를 보여준다(`rehearsal-shots/on-09-paywall-in-chat-live.png`) — 이 패널 바로 위가
   * 밀리의 진짜 아바타 + 진짜 말풍선이고, 안내문은 **둥근 모서리 · 자기 채움 · 가운데 정렬**
   * 카드 안에 앉아 있었다. 꼬리만 없을 뿐 «말을 담는 그릇»의 표준형이라, 여섯 살은 그것을
   * 한 번 더 온 밀리의 말로 읽는다.
   *
   * 그래서 잠그는 것은 문구가 아니라 **표면**이다. 「둥글다 AND 자기 배경이 있다」가
   * 이 리포에서 말풍선·힌트 카드가 공유하는 최소 공통형이다(DESIGN §7.4·§7.5).
   */
  const NOTICE = /여기까지가 무료 체험이에요/;

  it("[Task 4 · round 4] 안내문이 말풍선 계열 표면이 아니다 — 둥근 채움 카드·가운데 정렬 금지", () => {
    render(<ChatPaywall pieces={PIECES} onPay={vi.fn()} onDismiss={vi.fn()} />);
    const notice = screen.getByText(NOTICE);
    expect(readsAsChatSurface(notice.className), `말풍선 표면: ${notice.className}`).toBe(false);
    // 발화는 가운데로 모이고 고지는 왼쪽에 붙는다 — 정렬도 화자 신호다.
    expect(notice.className).not.toMatch(/\btext-center\b/);
    expect(notice.className).toMatch(/\btext-left\b/);
    // 전폭 가로줄 — 말풍선은 담는 그릇의 벽에 닿지 않는다. 닿는 순간 «화면의 한 구획»이다.
    expect(notice.className).toMatch(/\bborder-y\b/);
    expect(notice.className).toMatch(/-mx-5/);
  });

  /**
   * 🔴 **판정기 자신의 시험.** 위 단언은 "false가 나온다"만 보므로, 판정기가 아무것도 못 잡는
   * 상태여도 초록이다 — `classListHasAsymmetricRadius`가 실제로 그랬던 사건(Task 8)과 같은
   * 함정이다. 되돌아가면 안 되는 **그 실제 클래스 문자열**을 직접 먹여 본다.
   */
  it("[Task 4 · round 4] 판정기가 round 3까지의 실제 배치와 챗 버블을 모두 잡는다", () => {
    const BUBBLE_SURFACE = [
      // round 1~3의 안내 카드 — 이것이 «되돌아가면 실패해야 하는» 바로 그 문자열이다.
      "w-full rounded-2xl border border-border bg-background px-3.5 py-2.5 text-center text-sm leading-snug text-ink break-keep",
      // DESIGN §7.4 AI 말풍선
      "bg-card border border-border rounded-[18px_18px_18px_5px] p-3.5 shadow-sm",
      // DESIGN §7.4 사용자 말풍선
      "bg-primary text-white rounded-[20px_20px_6px_20px]",
      // DESIGN §7.5 힌트 카드
      "w-[173px] self-end overflow-hidden rounded-2xl border-2 bg-card shadow-lg",
    ];
    for (const cls of BUBBLE_SURFACE) {
      expect(readsAsChatSurface(cls), `못 잡음: ${cls}`).toBe(true);
    }

    const SAFE = [
      // round 4가 실제로 쓰는 것 — 라운딩도 채움도 없다.
      "-mx-5 self-stretch border-y border-border px-5 py-3.5 text-left text-sm leading-relaxed text-ink break-keep",
      "border-y border-border px-5 py-3", // 줄만 있는 구획
      "rounded-2xl px-4 py-2", // 둥글기만 하고 채움이 없으면 «면»이 아니다
      "bg-card px-4 py-2", // 채워도 각지면 카드가 아니라 판이다
      "rounded-none bg-card p-3", // 명시적 각짐
    ];
    for (const cls of SAFE) {
      expect(readsAsChatSurface(cls), `오탐: ${cls}`).toBe(false);
    }
  });

  it("아이 이름으로 부르지 않는다", () => {
    setup();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/작가님/);
  });

  it("나중에 할게요를 누르면 onDismiss가 불린다", () => {
    const onDismiss = vi.fn();
    render(<ChatPaywall pieces={PIECES} onPay={vi.fn()} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "나중에 할게요" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("[Fix round 1] 나중에 할게요를 누르면 chat_paywall_dismissed도 보낸다", () => {
    const onDismiss = vi.fn();
    render(<ChatPaywall pieces={PIECES} onPay={vi.fn()} onDismiss={onDismiss} />);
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
 * ⑵ 게이트 쪽으로 접을 때: 비로그인 부모가 어른 확인을 통과한 뒤에야 로그인을 만난다.
 * 그래서 prop이 `needsLogin: boolean`이 아니라 `step`이다.
 */
describe("ChatPaywall — 로그인 스텝 (ADR-0053 D2)", () => {
  const GATE_COPY = /보호자 확인이 필요해요/;

  it("🔴 비로그인이면 부모 게이트가 아니라 로그인이 먼저 보인다", () => {
    setup({ step: "login" });
    expect(screen.queryByText(GATE_COPY)).toBeNull();
    expect(screen.getByRole("button", { name: /로그인/ })).toBeTruthy();
  });

  /**
   * [2026-09-16] 기준이 «부모 게이트 문구»에서 «결제 CTA»로 바뀌었다 — 게이트가 시트로 갔다.
   * 이 테스트가 재는 것은 그대로다: 로그인한 부모에게 로그인을 또 청하지 않는다.
   */
  it("로그인 상태면 로그인 스텝을 건너뛰고 결제 CTA가 보인다 (S8)", () => {
    setup({ step: "gate" });
    expect(screen.getByRole("button", { name: /받기/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /로그인/ })).toBeNull();
  });

  it("🔴 wait에서는 둘 다 아니다 — 세션 있는 부모에게 로그인을 또 청하지 않는다", () => {
    setup({ step: "wait" });
    expect(screen.queryByText(GATE_COPY)).toBeNull();
    expect(screen.queryByRole("button", { name: /로그인/ })).toBeNull();
  });

  it("step을 안 주면 종전대로 결제 단계 — 단독 렌더 하네스가 안 깨진다", () => {
    setup();
    expect(screen.getByRole("button", { name: /받기/ })).toBeTruthy();
  });

  /**
   * 🔴 [검수 지적 2026-10-06] **가격이 실제로 화면에 떠야 한다** — 소스에 있는 것과 다르다.
   *
   * 이 줄이 생긴 사고: 결제 벽의 버튼이 로그인 여부로 갈리는데 **비로그인 쪽에만 금액이
   * 없었다.** 그래서 부모가 얼마인지 모르는 채 카카오 로그인부터 해야 했고, 그 화면 글자
   * 전체에서 `9,900` 검색 결과가 **0건**이었다(라이브 실측). 편집장이 목업 셋을 보고
   * 「안 2 — 버튼 위 한 줄」을 골라 메웠다.
   *
   * ⚠️ 그 가드가 `priceBeforeLogin.test.ts`에 있는데 그건 **소스 문자열 검사**다
   *    (`WALL.indexOf`·`branch.includes`). 분기가 바뀌어 이 줄이 **안 그려져도** 소스엔
   *    그대로 남아 무음 통과한다. 그래서 이 한 줄이 따로 있다: 렌더된 DOM 에 실제로 있는지.
   *    (같은 분업 원칙 = `check_child_korean.ts` 머리 주석 "소스 쪽은 늘어나는 것,
   *    렌더 쪽은 실제로 뜨는 것")
   *
   * 🔴 **이 테스트가 못 보는 것을 적어 둔다**(프록시로 착각하지 않도록): CSS 로 가려지는
   *    경우(`className="hidden"`·`display:none`)는 여기서 **잡히지 않는다.** jsdom 에는
   *    Tailwind 가 컴파일돼 들어오지 않아 `hidden` 클래스가 실제 `display:none` 을 만들지
   *    않고, 이 리포엔 `toBeVisible()`(jest-dom)도 없다. 그 축의 증거는 **브라우저 실측**
   *    뿐이다(360px 캡처, 2026-10-06). 여기에 computed-style 단언을 더하면 jsdom 에서
   *    항상 통과하는 **거짓 가드**가 된다 — 그래서 일부러 안 넣는다.
   *
   * 🔴 숫자를 여기 박지 않는다 — `DIGITAL_PRICE_LABEL`에서 온다. 가격이 바뀌는 날
   *    이 테스트만 옛 가격을 지키면 가드가 거짓이 된다.
   */
  it("🔴 비로그인 스텝에도 가격이 **렌더된다** — 모르는 채 계정부터 만들게 하지 않는다", () => {
    setup({ step: "login" });
    expect(screen.getByText(new RegExp(DIGITAL_PRICE_LABEL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))).toBeTruthy();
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

  /**
   * 🔴 [폭 상한 2026-09-15 편집장] 이 컴포넌트엔 반응형 분기가 **없다** — 폭이 전부 부모
   * (챗 입력 영역 래퍼 `max-w-2xl lg:max-w-4xl`)에서 온다. 그래서 상한을 스스로 안 가지면
   * 데스크탑에서 **864px**이 되고, 결제 버튼이 버튼이 아니라 코랄 «띠»로 읽힌다
   * (실측 2026-09-15: 1200×687에서 화면 폭의 72%·면적의 42%를 흰 면으로 덮었다).
   *
   * ⚠️ 고칠 자리를 부모 래퍼로 착각하지 말 것 — 그 컨테이너는 선택지 카드와 공유라
   *    거기를 좁히면 카드도 같이 좁아진다. 그래서 상한은 **여기**에 있어야 한다.
   */
  it("🔴 패널이 스스로 폭 상한을 가진다 — 없으면 데스크탑에서 864px 띠가 된다", () => {
    const { container } = setup();
    const panel = container.firstElementChild as HTMLElement;
    expect(panel).toBeTruthy();
    expect(panel.className).toMatch(/\bmax-w-md\b/);
    expect(panel.className).toMatch(/\bmx-auto\b/);
  });

  it("🔴 «나중에 할게요»는 어느 스텝에서도 살아 있다 — 부모를 가두지 않는다", () => {
    for (const step of ["wait", "login", "gate"] as const) {
      cleanup();
      setup({ step });
      expect(screen.getByRole("button", { name: /나중에/ })).toBeTruthy();
    }
  });
});
