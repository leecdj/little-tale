import { test, expect, vi, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { TalkPage } from "./TalkPage";
import { MAGIC_TALK } from "@/content/talk/magic";
import { lineToText } from "@/lib/talk/fillHero";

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
/* 🔴 기대 문장을 **손으로 박지 않는다**. 이 파일이 지키는 것은 «그려지는가»지 «무슨
   문장인가»가 아니다 — 저작이 한 번 바뀔 때마다 세 단언이 깨져, 멀쩡한 저작 변경이
   빨간 테스트로 돌아왔다(2026-10-06). 같은 항목에서 뽑으면 가드는 그대로다:
   말풍선이 줄을 빠뜨리면 여전히 떨어진다. */
const SAY = lineToText(item.say[item.say.length - 1], "토리");
const ASK = lineToText(item.ask[1], "토리");

test("말풍선 둘 — ①서술 ②질문. 책 대사는 “ ” + 대사 색", () => {
  render(<TalkPage {...base} />);
  expect(screen.getByTestId("talk-say").textContent).toContain(SAY);
  expect(screen.getByTestId("talk-ask").textContent).toContain(ASK);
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
/* ── §13.3 하나의 시스템 — 진행 기호는 낱말놀이와 같은 것 하나 ──────────────── */

/**
 * 🔴 **별 트레일이 은퇴했다**(스펙 §13.3 · 편집장 2026-10-02 「하나 시스템으로 보이게」).
 *
 * 트레일은 낱말놀이 쪽 마크·읽기 위치 바 칸·여정 레일이 공유하는 조각색 점+숫자 규칙 밖에서
 * 네 번째 기호를 만든 것이었다. `ProgressStars`는 코드에 남지만(책 만들기 흐름이 쓴다) **이
 * 지면에서는** 한 번도 서지 않는다 — `role="progressbar"`가 그 존재의 자[尺]다.
 */
test("별 트레일 0 — 이 지면에 progressbar가 없다(§13.3 은퇴)", () => {
  const { container } = render(<TalkPage {...base} />);
  expect(container.querySelectorAll('[role="progressbar"]'), "별 트레일이 남아 있다").toHaveLength(0);
  // 폰 변형에도 없다(애초에 없었다 — 되살아나지 않는 것을 잠근다).
  cleanup();
  const phone = render(<TalkPage {...base} roomy={false} variant="phone" />);
  expect(phone.container.querySelectorAll('[role="progressbar"]')).toHaveLength(0);
});

/**
 * 기호의 **문법**은 낱말놀이와 한 벌이다 — 「<절 이름> N / 총」 + 조각색 점, **상단 왼쪽**.
 * 분자가 2이므로 점 색은 `pieceColor(1)` = `--peach`(스트립의 2번째 칸과 같은 색).
 */
/**
 * 🔴 [자리 이동 2026-10-07 · A안] **하단 가운데 → 상단 왼쪽.** 편집장 「1,2,3,4, 부록을
 *    부록 데모처럼 왼쪽에 상단 그렇게 보이게 하라」.
 *
 * 2026-08-14에 상단 왼쪽 → 하단 가운데로 내렸던 것을 되돌린 것이다(그때 근거는 「본문 쪽수가
 * 하단인데 부록만 상단이라 한 책에 두 문법」이었고, 편집장이 그걸 알고 뒤집었다).
 *
 * 🔴 **두 절이 함께 움직인다** — 속마음 질문과 낱말놀이는 §13.3이 세운 **한 시스템**이라,
 *    한쪽만 옮기면 그 자리에서 깨진다. 그래서 이 테스트는 **첫 자식**인지를 보고,
 *    부록 쪽은 `appendixMarkParity.test.tsx`가 같은 변경을 outerHTML로 쥔다.
 */
test("상단 진행 기호 — 「속마음 질문 2 / 4」 + 그 자리의 조각색 점", () => {
  render(<TalkPage {...base} />);
  const mark = screen.getByTestId("talk-page-mark");
  expect(mark.textContent).toBe("속마음 질문 2 / 4");
  const dot = mark.parentElement!.firstElementChild as HTMLElement;
  expect(dot.getAttribute("style"), "조각색이 자리를 안 따른다").toContain("--peach");
  /* 왼쪽 정렬 — 부록 쪽 마크와 **같은 줄 꼴**(justify-start)이다. */
  expect(mark.parentElement!.className, "가운데 정렬로 되돌아갔다").toContain("justify-start");
  expect(mark.parentElement!.className, "아래 여백이 남아 있다 — 위로 옮겨야 한다").toContain("pb-1");
  /* 지면의 **첫** 자식 줄이다(= 맨 위). 종전엔 마지막 자식(= 바닥)이었다. */
  expect(screen.getByTestId("talk-page").firstElementChild!.isSameNode(mark.parentElement), "맨 위가 아니다").toBe(true);
});

test("①소원은 1 / 4 — 번호는 인자에서 온다(지면에 박힌 숫자가 아니다)", () => {
  render(<TalkPage {...base} item={MAGIC_TALK[0].items[0]} position={1} />);
  expect(screen.getByTestId("talk-page-mark").textContent).toBe("속마음 질문 1 / 4");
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
  expect(String(play.mock.calls[0][0])).toContain(ASK);
});

/**
 * 🔴 **죽은 버튼 금지**(최종 전수 검수 Important ① · 2026-10-01).
 *
 * `useAppendixAudio`는 `storyId`가 없으면 `scoped` 재생을 **조용히 포기한다**(그 가드는 옳다 —
 * 이름 실린 문장이 전역 `q9/`에 앉는 것을 막는다). 그래서 방어선은 화면 쪽에 하나 더 있어야
 * 한다: 소리가 날 수 없는 지면에는 **소리 버튼을 그리지 않는다.** 네 살 아이에게 이 알약은
 * 그 쪽의 유일한 소리 어포던스다.
 */
test("스코프가 없으면 읽어줄게 알약이 아예 없다 — 눌러도 안 나는 버튼을 그리지 않는다", () => {
  for (const tts of [{}, { storyId: null, childName: "토리" }, { storyId: "", childName: "토리" }]) {
    const { container, unmount } = render(<TalkPage {...base} tts={tts} />);
    expect(
      screen.queryByRole("button", { name: /읽어줄게/ }),
      `storyId 없음(${JSON.stringify(tts)})인데 알약이 떴다 — 누르면 아무 일도 안 난다`,
    ).toBeNull();
    /* 지면 자체는 그대로 선다 — 말풍선 둘·도움말·쪽 마크는 소리와 무관하다. */
    expect(container.textContent).toContain(ASK);
    expect(screen.getByTestId("talk-page-mark").textContent).toBe("속마음 질문 2 / 4");
    unmount();
  }
  /* 스코프가 있으면 종전 그대로 — 라이브 경로(PreviewStory·샘플북)가 이 갈래다. */
  render(<TalkPage {...base} />);
  expect(screen.getByRole("button", { name: /읽어줄게/ })).toBeTruthy();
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
