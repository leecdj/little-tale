import { test, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { CoverPage } from "./BookPages";
import { THEATER_CAPTION, type TheaterPiece } from "@/lib/pieceTheater";
import { chatShellCopy } from "@/lib/chatShellCopy";

/**
 * [표지 대기] 표지는 **세 상태**가 있고 셋이 서로 다른 화면이어야 한다
 * (편집장 2026-10-07 — 「표지책도 빈 모양으로 두지 말고 … 생성중인 화면 있지, 원 circle 그거 넣자」).
 *
 *   ① 그림이 왔다            → 삽화 + 제목 + 바이라인
 *   ② 그림이 **오는 중**이다  → 쪽과 같은 대기 화면(조각 있으면 극장, 없으면 기존 로더)
 *   ③ 그림이 **영영 없다**    → 종전 글자 표지(제목 + 금색 선 두 줄 + 바이라인)
 *
 * 🔴 ②와 ③을 가르는 것이 이 파일의 전부다. 둘을 「URL이 없다」 하나로 묶으면 표지 생성에
 *    실패한 책·공유 뷰어에서 **영원히 도는 로더**가 된다(fail-silent) — 아이는 「곧 나온다」로
 *    읽고 기다리는데 아무것도 안 온다. 그래서 ②는 호출부가 `isGeneratingCover`를 **명시로 켤
 *    때만** 들어오고, 기본값은 ③이다.
 *
 * 배선(누가 그 깃발을 켜는가)은 `pieceTheaterWiring.test.ts` 배선⑥이 소스에서 쥔다.
 * 이 파일은 **렌더 결과**를 쥔다 — 두 자[尺]가 각자 다른 것을 본다.
 */
afterEach(cleanup);

const PIECES = [
  { id: "p1", artUrl: "/assets/choice-cards/a.webp", label: "별가루" },
  { id: "p2", artUrl: "/assets/choice-cards/b.webp", label: "토끼" },
] as unknown as TheaterPiece[];

/* 조각 극장이 섰는가 — `data-testid`가 없는 부품이라 **그 화면의 대기 문구**로 잡는다.
   클래스(`.animate-piece-tour`)보다 낫다: 연출을 갈아도 「조각들이 그림을 그리고 있어」가
   남는 한 이 자[尺]는 계속 옳다(기존 `PieceTheaterLoader.test.tsx`도 이 상수를 쓴다). */
const theaterStanding = (c: HTMLElement) => (c.textContent ?? "").includes(THEATER_CAPTION);

/* 기존 로더(`ImageGenLoader`)가 섰는가 — 단계 문구를 **베끼지 않고 상수에서 읽는다**.
   («스케치하는 중…»을 손으로 적었다가 틀렸다: 문구가 바뀌면 자[尺]만 조용히 거짓이 된다.) */
const legacyLoaderStanding = (c: HTMLElement) =>
  (c.textContent ?? "").includes(chatShellCopy("ko").sketching);

const textCoverStanding = (c: HTMLElement) =>
  !!c.querySelector("h2") && (c.querySelector("h2")?.textContent ?? "").includes("별빛 숲");

test("③ 기본값 — 대기를 안 켜면 종전 글자 표지다(공유 뷰어·샘플북·생성 실패 회귀 0)", () => {
  const { container } = render(<CoverPage title="별빛 숲" author="지호" />);
  expect(textCoverStanding(container)).toBe(true);
  expect(theaterStanding(container)).toBe(false);
  // 로더가 한 글자도 안 뜬다 — 「오지 않을 것」을 기다리게 만들지 않는다.
  expect(legacyLoaderStanding(container)).toBe(false);
});

test("② 오는 중 + 조각 있음 — 쪽과 같은 조각 극장이 선다", () => {
  const { container } = render(
    <CoverPage title="별빛 숲" author="지호" isGeneratingCover pieces={PIECES} theme="magic" />,
  );
  // 글자 표지는 물러난다 — 한 화면에 「기다리는 중」과 「완성된 표지」가 같이 서면 안 된다.
  expect(textCoverStanding(container)).toBe(false);
  expect(theaterStanding(container)).toBe(true);
});

test("② 오는 중 + 조각 0장 — 기존 로더로 폴백한다(DB 재열람·공유 경로와 같은 규칙)", () => {
  const { container } = render(<CoverPage title="별빛 숲" author="지호" isGeneratingCover />);
  expect(textCoverStanding(container)).toBe(false);
  expect(theaterStanding(container)).toBe(false);
  // 단계 문구가 도는 기존 로더가 섰다는 뜻.
  expect(legacyLoaderStanding(container)).toBe(true);
});

test("① 그림이 오면 대기 깃발이 켜져 있어도 삽화가 이긴다 — 늦게 꺼지는 깃발이 그림을 가리지 않는다", () => {
  /* 🔴 순서가 중요하다. `coverImageUrl`이 먼저 채워지고 `isGeneratingImage`가 한 박자 뒤에
     꺼지는 렌더가 실제로 있다(둘이 다른 setState다). 그때 대기 화면이 이기면 **그림이 왔는데도
     로더가 한 프레임 깜빡인다.** 그래서 분기 순서는 언제나 「그림 먼저」다. */
  const { container } = render(
    <CoverPage title="별빛 숲" author="지호" coverImageUrl="https://example.test/cover.webp" isGeneratingCover pieces={PIECES} />,
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe("https://example.test/cover.webp");
  expect(theaterStanding(container)).toBe(false);
});
