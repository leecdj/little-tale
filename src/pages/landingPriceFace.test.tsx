/**
 * landingPriceFace.test.tsx — **돌아온 부모가 실제로 무엇을 읽는가**. (2026-10-15 편집장 판정 ⑹-A)
 *
 * `freeBookMeasureWiring.test.ts` 는 소스 **모양**을 쥔다(식이 두 곳으로 갈리는 것을 막는다).
 * 여기서 보는 것은 **행동**이다 — 모양이 맞아도 화면에 안 뜰 수 있다.
 *
 * 🔴 **왜 이 파일이 필요한가**: `used`·`paid` 얼굴은 **로그인한 계정에만** 뜬다. 로컬에는
 *    Supabase 가 없어 브라우저로는 `default` 하나밖에 못 본다 — 나머지 둘을 눈으로 본 적이
 *    없는 채로 「고쳤다」고 적는 것이 이 리포가 반복해 온 사고다. `EnglishLanding` 은
 *    얼굴을 **prop 으로** 받으므로(판정 ⑹ 의 설계) 여기서 세 얼굴을 다 그려 볼 수 있다.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EnglishLanding } from "./EnglishLanding";
import { landingPriceFace, landingCtaFace } from "@/lib/freeBook";

/**
 * 🪦 [2026-10-26 · ADR-0072] 무료 한 권 스위치(`FREE_BOOK_OFFERED`)는 **꺼져 있다**. 이 파일은 두 모드를 다 잰다:
 *   · 꺼짐(실제) — 어떤 답이 와도 얼굴은 `paid`, CTA 는 `neutral`
 *   · 켜짐(휴면 경로) — 스위치를 다시 켤 때 ADR-0068 의 판정식이 그대로 살아 있는지
 * 스위치는 모듈 상수라 getter 로 갈아 끼운다(`vi.hoisted` — mock 팩토리는 파일 맨 위로 끌어올려진다).
 */
const sw = vi.hoisted(() => ({ offered: false }));
vi.mock("@/lib/freeBookOffered", async (orig) => {
  const real = await orig<typeof import("@/lib/freeBookOffered")>();
  return { ...real, get FREE_BOOK_OFFERED() { return sw.offered; } };
});

beforeEach(() => { sw.offered = false; });
afterEach(cleanup);

describe("🪦 ADR-0072 — 스위치가 꺼져 있으면 누구에게나 «돈을 낸 부모» 얼굴이다", () => {
  it("어떤 서버 답이 와도 가격 얼굴은 paid · CTA 는 neutral", () => {
    for (const o of ["loading", "unavailable", { eligible: true, reason: null, storyId: null }, { eligible: false, reason: "already_granted", storyId: null }, { eligible: false, reason: "retired", storyId: null }] as const) {
      for (const may of [true, false]) {
        expect(landingPriceFace(o, may), JSON.stringify(o)).toBe("paid");
      }
    }
    for (const f of ["default", "pending", "used", "paid"] as const) expect(landingCtaFace(f)).toBe("neutral");
  });
});

const offer = (reason: string | null, eligible = false) => ({ eligible, reason, storyId: null });

describe("[휴면 · 스위치 ON] landingPriceFace — 모르는 것을 「없다」로 접지 않는다", () => {
  beforeEach(() => { sw.offered = true; });
  it("계정이 **없다고 확인되면** 기다리지 않는다 — 바로 처음 온 부모로 본다", () => {
    expect(landingPriceFace("loading", false)).toBe("default");
    expect(landingPriceFace("unavailable", false)).toBe("default");
  });
  /* 🔴 [편집장 2026-10-15] 첫 페인트 깜박임 — 계정이 **있을 수 있으면** 약속하지 않는다.
     ⚠️ 「모른다(세션 읽는 중)」도 여기다. 초판은 그걸 「없다」로 접었고, 로그인한 돌아온
        부모가 첫 **332ms 를 거짓으로** 읽었다(브라우저 실측). 고친 뒤 0ms 다. */
  it("계정이 있을 수 있으면 기다린다(pending)", () => {
    expect(landingPriceFace("loading", true)).toBe("pending");
  });
  /* ⚠️ 조회 **실패**는 기다리지 않는다 — 답이 영영 안 온다. 영원히 빈 칸이 되면 안 된다. */
  it("조회가 실패하면 기다리지 않는다 — 낙관적으로 연다", () => {
    expect(landingPriceFace("unavailable", true)).toBe("default");
  });
  it("자격이 있으면 처음 온 부모다", () => {
    expect(landingPriceFace(offer(null, true), true)).toBe("default");
  });
  it("무료를 이미 쓴 부모와 돈을 낸 부모를 **가른다**", () => {
    expect(landingPriceFace(offer("already_granted"), true)).toBe("used");
    /* 🔴 여기를 `used` 로 접으면 산 사람에게 「받으셨어요」가 뜬다 — 받은 적이 없다. */
    expect(landingPriceFace(offer("has_paid_book"), true)).toBe("paid");
  });
});

const renderAt = (priceFace: "default" | "pending" | "used" | "paid") =>
  render(
    <MemoryRouter>
      <EnglishLanding openQuest={() => {}} openSample={() => {}} samples={[]} priceFace={priceFace} />
    </MemoryRouter>,
  );

describe("본 주소의 기본 랜딩이 세 부모에게 다른 진실을 말한다", () => {
  it("🪦 [ADR-0072] 처음 온 부모 — 무료 한 권을 약속하지 않고 값과 미리보기를 말한다", () => {
    renderAt("default");
    const body = document.body.textContent ?? "";
    expect(body).not.toMatch(/첫 권|끝까지 무료|끝까지 다 열려요|다음 책부터/);
    expect(screen.getAllByText(/필요할 때 한 권씩이에요/).length).toBeGreaterThan(0);
    expect(document.querySelector('.qh-l10-price-line')?.textContent ?? "").toMatch(/^한 권 ₩6,900 · 구독 없음$/);
    expect(screen.getAllByText(/미리보기 무료 · 카드 등록 없이/).length).toBeGreaterThan(0);
  });

  it("무료를 이미 쓴 부모 — 「무료」를 다시 약속하지 않는다", () => {
    renderAt("used");
    expect(screen.queryByText(/첫 권은 끝까지 무료예요/)).toBeNull();
    expect(screen.getAllByText(/한 권은 이미 받으셨어요/).length).toBeGreaterThan(0);
    /* 🔴 [2026-10-15 판정 2-ㄱ] 값 줄에서 「이 책부터」를 걷었다(랜딩에는 「이 책」이 없다).
       종전 관측점 `/이 책부터 한 권/` 은 그 글자에 묶여 있었다 — **지키려던 것은 글자가 아니라
       「default 줄이 아니라 used 줄이 그려졌나」**이므로, 두 줄을 가르는 것으로 다시 잰다.
       default = 「**다음 책부터** 한 권 …」 · used·paid = 「한 권 …」. */
    const usedLine = document.querySelector('.qh-l10-price-line')!.textContent ?? "";
    expect(usedLine).toMatch(/한 권 ₩/);           // 줄이 실제로 그려졌다(빈 줄이면 아래가 공짜 초록)
    expect(usedLine).not.toMatch(/다음 책/);        // default 줄이 아니다
    expect(usedLine).not.toMatch(/이 책부터/);      // 판정 2-ㄱ 이 되돌아오지 않았다
    /* 제목의 「이 책부터 결제」는 **유지**가 판정이다(3-ㄱ) — 그 자리에서는 참이다. */
    expect(screen.getAllByText(/이 책부터 결제/).length).toBeGreaterThan(0);
    /* CTA 캡션도 같이 바뀐다 — 안 그러면 제목만 고치고 캡션에 거짓이 남는다. */
    expect(screen.queryByText(/끝까지 다 열려요 · 카드 등록 없이/)).toBeNull();
    /* 🔴 **라벨도 본다**(2026-10-15 검수 [경고]) — 종전엔 캡션만 봐서, 라벨이 돌아온 부모에게
       「첫 권 무료로…」라고 말해도 행동 테스트가 초록이었다. */
    expect(screen.queryByText(/첫 권 무료로 영어 동화 만들기/)).toBeNull();
    expect(screen.getAllByText(/우리 아이 영어 동화 만들기/).length).toBeGreaterThan(0);
  });

  /* 🔴 [편집장 2026-10-15] 계정이 있는데 아직 모르는 구간 — **약속을 읽을 수 없어야** 한다. */
  it("아직 모르는 동안 — 약속이 화면에 **읽히지 않는다**(자리는 지킨다)", () => {
    renderAt("pending");
    const sec = document.querySelector('[data-seen="price"]')!;
    const claim = sec.querySelector('.qh-h2')!.closest('[aria-busy]')!;
    expect(claim).toBeTruthy();
    expect(claim.getAttribute("aria-busy")).toBe("true");
    expect(claim.className).toContain("invisible");
    /* 자리를 **지운** 게 아니라 **감춘** 것이다 — 지우면 답이 오며 아래가 밀린다. */
    expect(claim.textContent).toMatch(/필요할 때 한 권씩이에요/); // [ADR-0072] 감춘 자리의 글도 이제 약속이 아니다
    /* CTA 캡션은 감추지 않는다 — 「미리보기 무료」는 누구에게나 참이라 거짓이 아니다. */
    expect(screen.getAllByText(/미리보기 무료 · 카드 등록 없이/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/끝까지 다 열려요 · 카드 등록 없이/)).toBeNull();
  });

  it("처음부터 돈을 낸 부모 — 「받으셨어요」도 「무료」도 말하지 않는다", () => {
    renderAt("paid");
    expect(screen.queryByText(/첫 권은 끝까지 무료예요/)).toBeNull();
    /* 🔴 받은 적이 없다 — 샀다. 이 거짓이 가장 비싸다(이미 돈을 낸 사람이 듣는 말이다). */
    expect(screen.queryByText(/한 권은 이미 받으셨어요/)).toBeNull();
    /* 🔴 [2026-10-15 판정 1-ㄱ] 「이 책부터 한 권씩이에요」 → 「**필요할 때** 한 권씩이에요」. */
    expect(screen.getAllByText(/필요할 때 한 권씩이에요/).length).toBeGreaterThan(0);
    /* 🔴 시점이 **하나**다 — 돈을 낸 부모에게 「다음 책」은 거짓이다(그는 **이** 책에 값을 낸다).
       ⚠️ **가격 절 안에서만** 본다 — FAQ 는 얼굴과 무관하게 값을 말하고
          그건 참이다. 화면 전체를 보면 그 참된 문장에 걸려 빨개진다(초판이 그랬다). */
    const sec = document.querySelector('[data-seen="price"]')!;
    /* ⚠️ 절 **전체**를 보면 안 된다 — 그 안에 FAQ 가 들어 있고, FAQ 의 「다음 책부터 ₩9,900」은
       얼굴과 무관하게 **참**이다. 시점이 섞이면 안 되는 것은 **제목과 가격 줄**이다. */
    const title = sec.querySelector('.qh-h2')?.textContent ?? "";
    const line = sec.querySelector('.qh-l10-price-line')?.textContent ?? "";
    /* 🔴 종전엔 `toMatch(/이 책부터/)` 가 양(陽)의 단정이었는데 **그 글자를 걷었다.** 음(陰)만
       남기면 제목·줄이 통째로 사라져도 초록이다(공짜 초록 — C28 의 그 함정). 그래서 둘이
       **실제로 그려졌는지**를 양으로 먼저 잡고, 그 위에 시점 금칙을 건다. */
    expect(title).toMatch(/필요할 때 한 권씩이에요/);
    expect(line).toMatch(/한 권 ₩/);
    expect(`${title} ${line}`).not.toMatch(/다음 책/);
    expect(line).not.toMatch(/이 책부터/);
  });
});
