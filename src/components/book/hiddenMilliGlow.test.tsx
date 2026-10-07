import { test, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { HiddenMilli } from "./HiddenMilli";
import type { MilliSpot } from "@/lib/hiddenMilli";

/**
 * [숨은 밀리] **움직임은 두 몸이 따로 쓴다** — 이 파일이 그 둘을 가른다.
 *
 *   밀리(스프라이트): 찾기 **전**엔 안 움직인다(움직이면 그게 곧 정답 표시다).
 *   안내 문구(캡션):  찾기 **전**에만 숨 쉰다. 그건 정답 표시가 아니라 **부름**이고,
 *                     밝은 삽화 위에서 「찾아라!」가 묻히지 않게 하는 장치다.
 *
 * 🔴 왜 자[尺]가 필요한가 (편집장 2026-10-07 「잘 읽히는데 tap하면 계속 반짝반짝 효과가
 *    들어가서 복잡해 보여」): 캡션의 `milli-hint-glow`는 `infinite`인데 `found`와 **무관하게**
 *    걸려 있었다. 그래서 잡는 순간 한 쪽에서 움직이는 것이 넷이 됐고(튀는 밀리·금빛
 *    드롭섀도·금빛 세 알·캡션 맥동) 앞의 셋만 1회로 끝났다.
 *    고친 뒤에도 이 회귀를 잡아 줄 자[尺]가 없다는 것이 검수 지적이었다 — 이 파일이 그것이다.
 *
 * ⚠️ jsdom은 레이아웃을 안 재지만 **클래스는 정확히 읽는다**. 이 계약은 「어떤 클래스가
 *    붙는가」라서 jsdom으로 충분하다(맥동의 «모양»은 index.css의 키프레임 소관).
 */
afterEach(cleanup);

const SPOT: MilliSpot = { xPct: 50, yPct: 50, sizePct: 9, rotateDeg: 0, pose: "wave" } as MilliSpot;

const caption = (c: HTMLElement) =>
  [...c.querySelectorAll("span")].find((s) => /찾아라|잡혔/.test(s.textContent ?? "") && s.children.length === 0)!;

const sprite = (c: HTMLElement) => c.querySelector("img")!;

test("🔴 찾기 전 — 캡션은 숨 쉬고(부름), 밀리는 안 움직인다(정답 누설 금지)", () => {
  const { container } = render(<HiddenMilli spot={SPOT} found={false} onFound={() => {}} language="ko" />);
  expect(caption(container).className).toContain("animate-milli-hint-glow");
  // 스프라이트가 움직이면 아이가 «어디 있는지»를 그 움직임으로 알아 버린다.
  expect(sprite(container).className).not.toContain("animate-milli-found");
});

test("🔴 잡은 뒤 — 캡션 맥동이 멎는다(편집장 2026-10-07). 이 줄이 빠지면 영영 반짝인다", () => {
  const { container } = render(<HiddenMilli spot={SPOT} found onFound={() => {}} language="ko" />);
  expect(caption(container).className).not.toContain("animate-milli-hint-glow");
  // 대신 **밀리 쪽**이 한 번 튄다 — 움직임의 주인이 캡션에서 스프라이트로 넘어간 것이다.
  expect(sprite(container).className).toContain("animate-milli-found");
});

test("🔴 맥동이 멎어도 금빛 정지 그림자는 남는다 — 「앗 잡혔다!」가 밝은 눈·낙엽 위에서 묻히면 안 된다", () => {
  const { container } = render(<HiddenMilli spot={SPOT} found onFound={() => {}} language="ko" />);
  const cls = caption(container).className;
  /* 정지 금빛(`0_0_10px_rgba(255,214,102,.55)`)과 네 방향 어두운 테두리는 애니메이션과 **별개**로
     클래스에 박혀 있다. 맥동을 끄면서 이걸 같이 걷으면 흰 글자가 밝은 배경에 묻힌다
     — 상자를 되살리는 것은 2026-09-17 판정(「문구가 진해서 동화책 이미지를 죽인다」)에 어긋난다. */
  expect(cls).toContain("255,214,102");
  expect(cls).toContain("rgba(0,0,0,.6)");
});

test("문구 자체는 상태를 따라 바뀐다 — 색이 아니라 말·빛·소리가 상태를 나른다", () => {
  const { container: before } = render(<HiddenMilli spot={SPOT} found={false} onFound={() => {}} language="ko" />);
  const b = caption(before).textContent ?? "";
  cleanup();
  const { container: after } = render(<HiddenMilli spot={SPOT} found onFound={() => {}} language="ko" />);
  expect(caption(after).textContent).not.toBe(b);
});

test("찾기 전 탭은 onFound 를 부르고, 찾은 뒤 탭은 아무 일도 안 한다(두 번 세지 않는다)", () => {
  let n = 0;
  const { container, rerender } = render(
    <HiddenMilli spot={SPOT} found={false} onFound={() => { n += 1; }} language="ko" />,
  );
  fireEvent.click(container.querySelector("button")!);
  expect(n).toBe(1);
  rerender(<HiddenMilli spot={SPOT} found onFound={() => { n += 1; }} language="ko" />);
  fireEvent.click(container.querySelector("button")!);
  expect(n).toBe(1);
});
