import { test, expect, vi, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { TalkPage } from "./TalkPage";
import { MAGIC_TALK } from "@/content/talk/magic";

// ⚠️ vitest.config.ts는 globals:false — RTL 자동 cleanup(afterEach 전역 의존)이 등록되지
// 않는다(ParentGate.test.tsx와 같은 관례). 명시하지 않으면 한 파일 안 여러 render()가
// DOM에 쌓여 뒤 테스트의 getByRole이 "여러 개 찾음"으로 죽는다.
afterEach(cleanup);

/** ② 내 마음(self · p7) — 아래 단언들이 이 문항의 문구를 든다. 뒤장 4장 중 **4번째**다
 *  (낱말놀이 2장 뒤 속마음 질문 2장의 둘째 — 스펙 §12). */
const item = MAGIC_TALK[0].items[1];
/** 라이브 값 — §13.1로 속마음 질문이 뒤장 1·2이므로 ②(내 마음)는 **2 / 4**다. */
const base = { item, heroName: "토리", position: 2, total: 4, roomy: true, narrow: false, tts: { storyId: "s1", childName: "토리" }, variant: "desk" as const };
/** roomy:false — 아이패드 세로(narrow-desk, variant="desk")·폰 둘 다 이 축 하나로 묶인다
 *  (컨트롤러 R15 — 시트는 «기기»가 아니라 «리프 폭»으로 건다). */
const narrowBase = { ...base, roomy: false };

test("말풍선 둘 — ①서술 ②질문. 책 대사는 “ ” + 대사 색", () => {
  render(<TalkPage {...base} />);
  expect(screen.getByTestId("talk-say").textContent).toContain("토리 가슴이 쿵쾅쿵쾅 뛰었어.");
  expect(screen.getByTestId("talk-ask").textContent).toContain("언제 그래?");
});
/**
 * 🔴 **두 쪽 같은 배지**(스펙 §12 — 종류별 「우리 책 / 속마음 / 함께」는 UI에서 은퇴했다).
 * 종류(`kind`)는 저작·게이트의 내부 구분으로만 남고, 화면에서 이름은 하나다.
 */
test("쪽 배지는 두 문항 모두 「속마음 질문」 — 종류별 라벨은 UI에 없다", () => {
  const { container, unmount } = render(<TalkPage {...base} />);
  expect(container.textContent).toContain("속마음 질문");
  for (const retired of ["우리 책", "함께"]) {
    expect(container.textContent, `은퇴한 종류 배지가 남아 있다: ${retired}`).not.toContain(retired);
  }
  unmount();
  // ① 소원(wish)도 같은 배지다 — 종전엔 여기만 「우리 책」이었다.
  const wish = render(<TalkPage {...base} item={MAGIC_TALK[0].items[0]} position={1} />);
  expect(wish.container.textContent).toContain("속마음 질문");
  expect(wish.container.textContent).not.toContain("우리 책");
});
test("도움말은 접혀 있고, 펼치면 두 행 + 칩 3 — 질문 노드는 같은 노드", () => {
  render(<TalkPage {...base} />);
  const ask = screen.getByTestId("talk-ask");
  expect(screen.queryByTestId("talk-help-body")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  expect(screen.getByTestId("talk-help-body")).toBeTruthy();
  expect(screen.getAllByRole("button", { pressed: false }).length).toBeGreaterThanOrEqual(3);
  fireEvent.click(screen.getByRole("button", { name: "모른다고 하면" }));
  expect(screen.getByTestId("talk-follow").textContent).toContain("처음 가는 곳에 갈 때는 어때?");
  expect(screen.getByTestId("talk-follow").getAttribute("aria-live")).toBe("polite");
  expect(screen.getByTestId("talk-ask").isSameNode(ask)).toBe(true);
});

// 같은 파일 끝 — useAppendixAudio를 모킹
const play = vi.fn();
vi.mock("@/hooks/useAppendixAudio", () => ({ useAppendixAudio: () => ({ play }) }));
test("읽어줄게 = ①+② 한 번, scoped:true (이름 실린 문장은 전역 q9/ 금지 — P0-4)", () => {
  render(<TalkPage {...base} />);
  fireEvent.click(screen.getByRole("button", { name: /읽어줄게/ }));
  expect(play).toHaveBeenCalledTimes(1);
  expect(play.mock.calls[0][1]).toEqual({ scoped: true });
  expect(String(play.mock.calls[0][0])).toContain("언제 그래?");
});

// ── Task 14: roomy:false(폰·아이패드 세로) = 바텀시트 ──────────────────────

test("roomy:false — 손잡이를 누르면 talk-help-sheet가 뜬다(인라인 talk-help-body는 안 뜬다). 질문 말풍선은 같은 노드", () => {
  render(<TalkPage {...narrowBase} />);
  const ask = screen.getByTestId("talk-ask");
  expect(screen.queryByTestId("talk-help-sheet")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  expect(screen.getByTestId("talk-help-sheet")).toBeTruthy();
  expect(screen.queryByTestId("talk-help-body")).toBeNull();
  expect(screen.getByTestId("talk-ask").isSameNode(ask)).toBe(true);
});

/**
 * 🔴 **폰 종이는 `flex: 1 1 auto`다**(fix round 1). 그림 띠(`talkPages.tsx`의 `TALK_BAND_MAX`)가
 * 좁은 리프에서 자리를 양보하려면 종이의 «내용 높이»가 flex 계산에 들어와야 한다 — `flex-1`
 * (basis 0%)로 되돌리면 컨테이너에 부족분이 **생기지 않아** 띠 설정이 조용히 무효가 된다
 * (1차 시도 실측: 짧은 창 390 넘침 131px 불변). 그 짝을 여기서 잠근다.
 */
test("폰 종이는 flex:1 1 auto — basis 0%로 되돌리면 그림 띠의 양보가 죽는다", () => {
  render(<TalkPage {...base} roomy={false} variant="phone" />);
  const cls = screen.getByTestId("talk-page").className;
  expect(cls, `폰 종이에 [flex:1_1_auto]가 없다: ${cls}`).toContain("[flex:1_1_auto]");
  expect(cls.split(/\s+/), "flex-1(basis 0%)이 남아 있다").not.toContain("flex-1");
});

test("roomy:true — 시트는 한 번도 안 뜬다(576·1180 계약 — 종전 인라인만 존재)", () => {
  render(<TalkPage {...base} />);
  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  expect(screen.getByTestId("talk-help-body")).toBeTruthy();
  expect(screen.queryByTestId("talk-help-sheet")).toBeNull();
});

test("시트가 열린 동안 스크림·시트에 pointerdown을 쏘면 위로 안 올라간다(react-pageflip 책장 넘김 방지)", () => {
  const outerPointerDown = vi.fn();
  render(
    <div onPointerDown={outerPointerDown}>
      <TalkPage {...narrowBase} />
    </div>,
  );
  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  fireEvent.pointerDown(screen.getByTestId("talk-help-sheet"));
  expect(outerPointerDown).not.toHaveBeenCalled();
  fireEvent.pointerDown(screen.getByTestId("talk-help-sheet-scrim"));
  expect(outerPointerDown).not.toHaveBeenCalled();
});

test("배경 탭 → 닫힘 · 닫기 버튼 → 닫힘 · 칩 선택 상태는 닫았다 열어도 유지(부모가 읽던 자리를 잃지 않는다)", () => {
  render(<TalkPage {...narrowBase} />);
  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  fireEvent.click(screen.getByRole("button", { name: "모른다고 하면" }));
  expect(screen.getByTestId("talk-follow").textContent).toContain("처음 가는 곳에 갈 때는 어때?");

  fireEvent.click(screen.getByTestId("talk-help-sheet-scrim"));
  expect(screen.queryByTestId("talk-help-sheet")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  expect(screen.getByTestId("talk-follow").textContent).toContain("처음 가는 곳에 갈 때는 어때?");

  fireEvent.click(screen.getByRole("button", { name: "닫기" }));
  expect(screen.queryByTestId("talk-help-sheet")).toBeNull();
});

test("자동 열림 0 — 마운트 직후 시트도 인라인 도움말도 없다(roomy:false)", () => {
  render(<TalkPage {...narrowBase} />);
  expect(screen.queryByTestId("talk-help-sheet")).toBeNull();
  expect(screen.queryByTestId("talk-help-body")).toBeNull();
});
