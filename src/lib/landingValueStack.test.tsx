import { describe, it, expect, vi, afterEach } from "vitest";

/**
 * 랜딩 «한 권에 담기는 것» — **플래그 ON 모양**을 재는 자(2026-10-07 확정).
 *
 * ## 왜 `checkoutProduct.test.ts`가 아니라 여기인가
 *
 * 그 파일은 `node --test`라 `import.meta.env`가 언제나 undefined다 — 즉 **라이브 상태를 못
 * 만든다**(`VITE_BOOK_TALK`·`VITE_CHAT_PAYWALL_Q3` 둘 다 OFF로만 돈다). 그런데 랜딩에서
 * 실제로 부모가 읽는 줄은 ON 모양이고, 이 정리의 목적 자체가 **랜딩과 챗 페이월이 같은
 * 약속을 하는 것**이라 그 일치는 ON에서만 성립한다. 그래서 `vi.stubEnv` + `vi.resetModules`로
 * 모듈을 다시 읽는 vitest가 필요하다(`LANDING_VALUE_STACK`은 모듈 로드 시점에 조립되는
 * 상수라, 켜고 나서 **다시 import**하지 않으면 OFF 값이 그대로 남는다 —
 * `chatPaywallFlow.test.tsx`가 쓰는 것과 같은 수법).
 *
 * ⚠️ 파일 확장자가 `.tsx`인 이유도 그것이다 — 이 리포는 `*.test.ts`를 node, `*.test.tsx`를
 *    vitest가 가져간다(CLAUDE.md 「자주 쓰는 명령」). JSX는 한 줄도 없다.
 */
describe("랜딩 가치 스택 (플래그 ON)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /**
   * 🔴 **두 화면이 한 글자까지 같아야 한다.** 랜딩이 결제 벽보다 한 줄(공유)을 더 말하던
   *    상태가 2026-10-06~10-07 사이의 간극이었고, 그 간극을 닫은 것이 이 정리다. 한쪽만
   *    고치면 여기가 붉어진다 — 그게 이 테스트의 전부다.
   * ⚠️ 첫 줄까지 같다. 종전엔 랜딩 첫 줄이 「본문 N페이지 + 삽화 N장」으로 따로 있었는데,
   *    챗 페이월의 「동화책 N쪽, 그림 N장」에는 결제 접미가 없어 랜딩에서도 그대로 참이다.
   */
  it("랜딩 = 챗 페이월 값 목록 (문자열까지 같다)", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BOOK_TALK", "on");
    const mod = await import("@/lib/checkoutProduct");

    expect(mod.LANDING_VALUE_STACK).toEqual(mod.CHECKOUT_VALUE_STACK_CHAT_PAYWALL);
    expect(mod.LANDING_VALUE_STACK).toHaveLength(4);
  });

  /**
   * ON에서 부록 줄이 실제로 «낱말놀이 2쪽, 속마음 질문 2쪽»인가 — 라이브에서 부모가 읽는 줄이다.
   * 숫자는 상수에서 읽는다(여기 박으면 분량이 바뀌는 날 이 테스트만 옛 수를 지킨다).
   * 안쪽 공백은 NBSP라 `\s*`로 잰다.
   */
  /* [2026-10-09 편집장 «실제 책에서도 낱말 부록 2장은 없앤다»] ON 부록 줄 = «속마음 질문 2쪽»뿐. */
  it("부록 줄이 ON 모양이다 — 속마음 질문 N쪽(낱말놀이 없음)", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_BOOK_TALK", "on");
    const { LANDING_VALUE_STACK } = await import("@/lib/checkoutProduct");
    const { TALK_SLOTS } = await import("@/lib/storyConstants");

    expect(LANDING_VALUE_STACK.join(" / ")).toMatch(new RegExp(`속마음\\s*질문\\s*${TALK_SLOTS}쪽`));
    expect(LANDING_VALUE_STACK.join(" / ")).not.toMatch(/낱말놀이/);
    expect(LANDING_VALUE_STACK).toHaveLength(4);
  });

  /**
   * 🔴 **랜딩은 결제 롤아웃 플래그를 타지 않는다.** `CHECKOUT_VALUE_STACK_REST_CHAT_PAYWALL`은
   *    `isChatPaywallCopyEnabled()` 뒤에 있어 OFF면 옛 여섯 줄로 돌아가는데, 랜딩은 누구나
   *    보는 공개 페이지라 Q3 게이트를 끄는 날 카피가 되돌아가면 안 된다. 그 비대칭이
   *    의도된 것임을 여기서 잠근다 — `LANDING_VALUE_STACK_REST`에 플래그를 붙이면 붉어진다.
   */
  it("Q3 문구 플래그를 꺼도 랜딩은 네 줄 그대로다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    vi.stubEnv("VITE_BOOK_TALK", "on");
    const { LANDING_VALUE_STACK, CHECKOUT_VALUE_STACK_CHAT_PAYWALL } = await import("@/lib/checkoutProduct");

    expect(LANDING_VALUE_STACK).toHaveLength(4);
    expect(LANDING_VALUE_STACK.join(" / ")).not.toMatch(/링크|—/);
    /* 대조군 — 같은 환경에서 챗 페이월 쪽은 **플래그를 타서** 옛 모양으로 돌아간다.
       둘이 여기서도 같아지면 랜딩에 플래그가 붙었거나 챗 페이월에서 플래그가 빠진 것이다. */
    expect(CHECKOUT_VALUE_STACK_CHAT_PAYWALL.join(" / ")).toMatch(/링크 하나로/);
  });
});
