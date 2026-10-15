/**
 * englishLandingFirstScreen.test.tsx — **첫 화면 재편(2026-10-15 판정 1-C·3-A·4-A·5-A)이
 * 화면에서 실제로 그렇게 되는가.**
 *
 * 🔴 왜 이 파일이 필요한가 — 이번 작업의 핵심은 전부 «몇 곳에 있나»다:
 *    · 시연(`ChoiceDemo`)을 15분 버튼 **안에서 빼고** 새 칸으로 **옮겼다**(4-A). 옮긴 게 아니라
 *      **복사**하면 한 화면에 두 번 나오는데, 소스에 `<ChoiceDemo` 가 몇 번 적혔는지만 세는
 *      자[尺]는 그걸 못 본다 — 조건부 렌더면 적힌 횟수와 그려지는 횟수가 다르다.
 *    · `heroMeta` 는 **지웠다**. 상수만 지우고 렌더를 안 지우면 터지지만, 그 반대(렌더만 지우고
 *      상수가 남는다)는 조용하다 — 그래서 **화면에 없다**를 본다.
 *    이 리포가 반복해 온 사고가 정확히 이 축이다(DEV-LESSONS C30·C33 — «한 곳만 보기»).
 *
 * ⚠️ 문구 그 자체는 거의 안 쥔다. 편집장이 하루에도 몇 번 바꾸는 것이 문구고, 그걸 자[尺]로
 *    못 박으면 **문구를 고칠 때마다 빨개지는 가짜 가드**가 된다. 쥐는 것은 **구조**다 —
 *    띠가 본문 **일부**에만 걸릴 것, 시연이 **한 번만** 그려질 것, 지운 것이 **안 돌아올 것**.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EnglishLanding, L10_COPY } from "./EnglishLanding";

afterEach(cleanup);

const draw = () =>
  render(
    <MemoryRouter>
      <EnglishLanding openQuest={() => {}} openSample={() => {}} samples={[]} priceFace="default" />
    </MemoryRouter>,
  ).container;

describe("첫 화면 재편 — 판정 1-C·3-A·4-A·5-A", () => {
  /* 🔴 판정 4-A. 「시연을 꺼냈다」의 전부가 이 숫자다.
     ⚠️ 특정 시연 컴포넌트의 클래스(`.qh-choice-night`)로 세지 **않는다** — 2026-10-15 에
        `ChoiceDemo` → `ChatStageDemo` 로 갈아 끼우자 이 자[尺]가 «0개»를 보고 빨개졌는데,
        깨진 것은 **제품이 아니라 자[尺]**였다. 그래서 시연 뿌리마다 `data-demo` 를 달고
        **어떤 시연이든** 세게 했다. 다음에 또 갈아 끼워도 이 줄은 안 고친다. */
  it("시연은 화면에 **딱 한 번** 그려진다", () => {
    const c = draw();
    expect(c.querySelectorAll("[data-demo]").length).toBe(1);
  });

  /* 🔴 판정 4-A 의 나머지 반쪽 — 「새 칸에도 있고 버튼 안에도 있다」면 위 숫자는 2가 되지만,
     「버튼 안에만 있다」면 위 숫자는 여전히 1이다. 그래서 **자리**를 따로 본다. */
  it("시연은 15분 버튼 **밖**, 새 칸 **안**에 있다", () => {
    const c = draw();
    expect(c.querySelectorAll(".qh-way-together [data-demo]").length).toBe(0);
    expect(c.querySelectorAll(".qh-l10-demosec [data-demo]").length).toBe(1);
  });

  /* 🔴 판정 3-A — 새 칸은 히어로와 «두 가지 방법» **사이**다. 순서가 뒤집히면
     「약속 → 증거 → 고르기」가 「약속 → 고르기 → 증거」가 된다(그건 판정 3-B 다). */
  it("새 칸은 히어로 **뒤**, 「두 가지 방법」 **앞**에 온다", () => {
    const c = draw();
    const demo = c.querySelector(".qh-l10-demosec")!;
    const ways = c.querySelector(".qh-ways")!;
    expect(demo).toBeTruthy();
    expect(ways).toBeTruthy();
    // Node.DOCUMENT_POSITION_FOLLOWING = 4 — ways 가 demo **뒤**에 있다.
    expect(demo.compareDocumentPosition(ways) & 4).toBeTruthy();
  });

  /* 🔴 편집장 판정 «형광펜 띠» — 띠는 본문 **일부**에만 걸린다.
     문장 전체에 걸리면 강조가 아니라 배경이 되고, 아무 데도 안 걸리면 그냥 묻힌다. */
  it("후크의 띠는 **앞 토막에만** 걸린다 — 전부도 아니고 없지도 않다", () => {
    const c = draw();
    const hook = c.querySelector(".qh-l10-hook")!;
    const mark = hook.querySelector("mark");
    expect(mark).toBeTruthy();
    expect(mark!.textContent!.length).toBeGreaterThan(0);
    expect(mark!.textContent!.length).toBeLessThan(hook.textContent!.length);
    /* 띠 + 나머지 = 본문 전체. 한쪽만 고치고 다른 쪽을 잊으면 문장이 깨진다. */
    expect(hook.textContent).toBe(L10_COPY.bodyHook.join(""));
  });

  /* 🔴 지운 것이 **안 돌아온다**(판정 1-C · 편집장 «없애도 된다»).
     ⚠️ 「6가지 테마」는 문구가 아니라 **지운 줄**이라 여기서 쥔다 — 되살아나면 히어로가 다시
        늘어나고 첫 화면에서 버튼이 밀린다. */
  it("히어로에서 지운 두 줄은 돌아오지 않는다 — 한 줄 메타 · 「6가지 테마」", () => {
    const c = draw();
    expect(c.querySelector(".qh-l10-meta")).toBeNull();
    expect(c.querySelector(".qh-hero")!.textContent).not.toMatch(/6가지 테마/);
    /* 히어로 본문은 **한 줄**이다 — 두 줄로 돌아가면 버튼이 첫 화면 밖으로 밀린다(실측 759px). */
    expect(c.querySelectorAll(".qh-hero .qh-body").length).toBe(1);
  });

  /* 🔴 판정 1-C — 첫 화면의 주어가 아이다. 되돌아간 것을 **한 줄로** 알아채려는 가드다.
     ⚠️ 문구 전체가 아니라 **주어 한 덩어리**만 쥔다(편집장이 바꾸는 것은 뒷부분이다). */
  it("히어로가 「아이가」를 말한다 — 주어가 부모로 되돌아가지 않는다", () => {
    const hero = draw().querySelector(".qh-hero")!;
    expect(hero.textContent).toMatch(/아이가/);
  });
});
