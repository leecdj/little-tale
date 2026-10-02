import { describe, it, expect, vi } from "vitest";

/**
 * 🔴 누끼는 canvas 를 쓴다 — jsdom 엔 canvas 가 없어 `StagedPortrait` 이 **영영 `"loading"`** 에
 *    머문다. 그러면 빛무리 분기까지 렌더가 못 가고, 「빛무리를 무조건 켜라」로 망가뜨려도
 *    테스트가 **초록으로 통과한다**(2026-10-01 변이 시험에서 실제로 0건 실패했다).
 *    그래서 누끼만 가짜로 세워 그 분기를 열어 둔다 — 보려는 것은 누끼가 아니라 **뒤 한 겹**이다.
 */
vi.mock("@/components/games/spriteCutout", () => ({
  cutoutPortraitSprite: () =>
    Promise.resolve({
      ok: true,
      src: "data:image/png;base64,iVBORw0KGgo=",
      box: { x: 0.2, y: 0.1, w: 0.6, h: 0.8 },
      aspect: 0.75,
    }),
}));
import { render, screen, waitFor, within } from "@testing-library/react";
import { CharacterRevealParcel } from "./CharacterRevealParcel";

/**
 * 「무대 차림」 게이트 — 2026-10-01 검수 FAIL 을 테스트로 박는다.
 *
 * ## 무엇이 틀렸었나
 * 편집장이 고른 넷 중 셋(데스크톱 확대·받는 사람·빛무리)을 `CharacterRevealParcel` 안에
 * **조건 없이** 넣었다. 그런데 이 컴포넌트는 「살아 있는 무대」가 꺼진 **옛 챗 인라인 경로에서도**
 * 렌더된다(`StudioChatLog` 의 `banded === false` 분기). 즉 되돌림 경로의 화면이 조용히 바뀌고
 * 있었다 — 절대룰 #6 위반이고, 플래그를 끄는 비상 경로의 화면이 달라진다는 뜻이다.
 *
 * ## ⚠️ 편지는 **0.5초 뒤에** 붙는다
 * `ANNOUNCE_MS` 만큼 늦게 붙는 것이 설계다(결정 1-A — 말이 먼저, 편지가 나중).
 * 그래서 `generating` 단계를 보는 검사는 **기다려야** 한다. 안 기다리면 「아직 안 붙은 것」을
 * 「안 나온다」로 읽어, 게이트가 망가져도 초록이 뜬다(2026-10-01에 이 파일이 실제로 그랬다).
 *
 * ## 🔴 왜 소스 검사로는 못 잡나
 * 같은 커밋에 소스 정규식 가드를 여럿 달았는데 **하나도 안 터졌다.** 「문자열이 파일에 있는가」는
 * 「그 화면에 뜨는가」와 다른 질문이기 때문이다. 그래서 이 파일은 **실제로 렌더해서** 본다.
 */

const PORTRAIT = "/assets/choice-cards/adventure.advance.2.webp";

const base = {
  text: "",
  phase: "done" as const,
  portraitUrl: PORTRAIT,
  characterName: "보리",
};

describe("무대 차림이 꺼져 있으면(옛 챗 경로) 새 연출이 하나도 안 나온다", () => {
  it("🔴 열린 뒤 두 줄이 없다 — 종전엔 이 자리에 글자가 0개였다", () => {
    render(<CharacterRevealParcel {...base} />);
    expect(screen.queryByText(/만나봐/)).toBeNull();
    expect(screen.queryByText("작가님이 만든 주인공")).toBeNull();
  });

  it("🔴 봉투 겉면에 받는 사람이 없다 — **편지가 붙은 뒤에** 본다", async () => {
    const { container } = render(
      <CharacterRevealParcel text="편지가 왔어" phase="generating" revealProgress={50} />,
    );
    // 먼저 편지가 실제로 붙는 것을 확인한다 — 안 그러면 「아직 없음」을 「게이트됨」으로 오독한다.
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    expect(screen.queryByText("받는 사람")).toBeNull();
    expect(screen.queryByText("작가님께")).toBeNull();
  });

  it("🔴 데스크톱 확대 덧옷이 안 붙는다 — 폭이 종전 그대로다", async () => {
    const { container } = render(
      <CharacterRevealParcel text="편지가 왔어" phase="generating" revealProgress={50} />,
    );
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    const letter = container.querySelector(".ww-parcel-arrive")!;
    expect(letter.className).not.toMatch(/md:max-w-\[26\.25rem\]/);
    expect(letter.className).toMatch(/sm:max-w-\[18\.75rem\]/);
  });
});

describe("무대 차림이 켜져 있으면 편집장이 고른 넷이 전부 나온다", () => {
  it("열린 뒤 두 줄이 이름과 함께 뜬다 — 「{이름}를 만나봐!」", () => {
    render(<CharacterRevealParcel {...base} stageDressed />);
    expect(screen.getByText("보리를 만나봐!")).toBeTruthy();
    expect(screen.getByText("작가님이 만든 주인공")).toBeTruthy();
  });

  it("봉투 겉면에 받는 사람이 적혀 온다", async () => {
    render(
      <CharacterRevealParcel text="편지가 왔어" phase="generating" revealProgress={50} stageDressed />,
    );
    expect(await screen.findByText("작가님께")).toBeTruthy();
    expect(screen.getByText("받는 사람")).toBeTruthy();
  });

  it("데스크톱 확대 덧옷이 붙는다 — 편지 420px", async () => {
    const { container } = render(
      <CharacterRevealParcel text="편지가 왔어" phase="generating" revealProgress={50} stageDressed />,
    );
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    expect(container.querySelector(".ww-parcel-arrive")!.className).toMatch(/md:max-w-\[26\.25rem\]/);
  });

  it("영어 판에서는 영어로 적힌다 — 여기만 한국어로 남는 사고가 있었다(2026-09-01)", async () => {
    /* ⚠️ 이 파일은 한 테스트 안에서 여러 판을 띄운다 — 전역 `screen` 으로 보면 앞 테스트가
       남긴 한국어 봉투까지 걸린다(2026-10-01 실제로 걸렸다). **이 판 안에서만** 본다. */
    const { container } = render(
      <CharacterRevealParcel
        text="A letter arrived"
        phase="generating"
        revealProgress={50}
        language="en"
        stageDressed
      />,
    );
    const q = within(container);
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    expect(q.getByText("Dear Author")).toBeTruthy();
    expect(q.queryByText("작가님께")).toBeNull();
    expect(q.queryByText("받는 사람")).toBeNull();
  });
});

describe("이름이 없어도 깨지지 않는다", () => {
  it("이름 없는 판은 「네 주인공을 만나봐!」 — 빈 조사(「를 만나봐!」)를 내지 않는다", () => {
    render(<CharacterRevealParcel {...base} characterName={undefined} stageDressed />);
    expect(screen.getByText("네 주인공을 만나봐!")).toBeTruthy();
  });
});

/**
 * 🔴 배경은 **한 겹**이라 글자로 안 드러난다 — `data-staged` 속성으로 본다.
 *    `StagedPortrait` 은 무대판이면 `"frame"`(금테 액자), 종전 경로면 `"scene"` 을 찍는다.
 *    ⚠️ 2026-10-02에 `"glow"`(빛무리 4-나) → `"frame"`(금테 액자 4-다)로 **편집장이 갈아탔다.**
 *       값을 바꾸면 이 테스트가 먼저 터지게 둔다 — 조용히 바뀌면 안 되는 자리다.
 */
describe("캐릭터 뒤 배경 — 무대판만 금테 액자, 옛 경로는 종전 무대 그림", () => {
  const staged = {
    ...base,
    stageSceneSrc: "/assets/scenes/adventure-1.webp",
    stageSceneFallbackSrc: "/assets/scenes/adventure-1.webp",
  };

  it("무대 차림이면 금테 액자다", async () => {
    const { container } = render(<CharacterRevealParcel {...staged} stageDressed />);
    await waitFor(() => expect(container.querySelector('[data-staged="frame"]')).not.toBeNull());
    expect(container.querySelector('[data-staged="scene"]')).toBeNull();
    expect(container.querySelector('[data-staged="glow"]')).toBeNull();
  });

  it("🔴 옛 챗 경로는 **종전 그대로** 무대 그림이다 — 되돌림 화면이 바뀌면 안 된다", async () => {
    const { container } = render(<CharacterRevealParcel {...staged} />);
    await waitFor(() => expect(container.querySelector('[data-staged="scene"]')).not.toBeNull());
    expect(container.querySelector('[data-staged="frame"]')).toBeNull();
  });
});

/**
 * 🔴 **어두운 무대 위의 잉크** — 2026-10-01에 라이브 캡처로만 잡힌 결함이다(검수 지적).
 *    암전이 들어오면서 뒤가 `hsl(ink/.78)` 이 됐는데 글자는 어두운 잉크 그대로라 **묻혔다.**
 *    소스에도 테스트에도 아무 흔적이 없었으니, 다음 사람이 이 분기를 지워도 조용히 통과한다.
 *    암전과 글자색은 **한 쌍**이라는 계약을 여기서 지킨다.
 */
describe("무대가 어두우면 글자는 밝다 — 뒤를 어둡게 만든 쪽이 앞의 색도 책임진다", () => {
  const lightInk = /text-\[hsl\(var\(--footer-ink\)\)\]/;

  it("무대판의 큰 줄은 밝은 잉크다", () => {
    const { container } = render(<CharacterRevealParcel {...base} stageDressed />);
    const head = [...container.querySelectorAll("p")].find((e) => e.textContent?.includes("만나봐"));
    expect(head).toBeTruthy();
    expect(head!.className).toMatch(lightInk);
  });

  it("🔴 옛 챗 경로의 글자는 **어두운 잉크 그대로** — 밝은 바탕에 밝은 글자를 쓰면 안 보인다", async () => {
    const { container } = render(
      <CharacterRevealParcel text="편지가 왔어" phase="generating" revealProgress={50} />,
    );
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    const say = [...container.querySelectorAll("p")].find((e) => e.textContent === "편지가 왔어");
    expect(say).toBeTruthy();
    expect(say!.className).toMatch(/text-foreground/);
    expect(say!.className).not.toMatch(lightInk);
  });

  it("무대판의 도착 문구도 밝은 잉크다", async () => {
    const { container } = render(
      <CharacterRevealParcel text="편지가 왔어" phase="generating" revealProgress={50} stageDressed />,
    );
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    const say = [...container.querySelectorAll("p")].find((e) => e.textContent === "편지가 왔어");
    expect(say!.className).toMatch(lightInk);
  });
});

/**
 * 🔴 **작은 줄도 같이 뒤집힌다** — 검수 지적 2026-10-01(2차).
 *
 * 밝기 반전은 네 줄에 걸린다: 도착 문구 · 큰 줄 · **작은 줄** · **진행 라벨**.
 * 앞 둘만 테스트하고 「넷 중 하나만 빠져도 묻힌다」고 주석에 적어 뒀는데, 검수자가 변이로
 * 보였다 — `subInkOnStage` 를 고정해도 **전 스위트가 초록**이었다. 지키는 척한 절반을 채운다.
 *
 * 토큰이 둘로 갈린 이유: 큰 줄은 `--footer-ink`(밝은 글자), 작은 줄은 `--footer-ink-dim`
 * (한 단 죽인 밝은 글자)이다. 둘 다 어두운 바닥용으로 이미 쓰던 토큰이라 새 hex 가 없다.
 */
describe("작은 줄·진행 라벨도 어두운 무대에서 뒤집힌다", () => {
  const dimInk = /text-\[hsl\(var\(--footer-ink-dim\)\)\]/;

  it("무대판의 작은 줄(「작가님이 만든 주인공」)은 밝은 잉크다", () => {
    const { container } = render(<CharacterRevealParcel {...base} stageDressed />);
    const cap = [...container.querySelectorAll("p")].find((e) => e.textContent === "작가님이 만든 주인공");
    expect(cap, "작은 줄이 아예 없다").toBeTruthy();
    expect(cap!.className).toMatch(dimInk);
  });

  it("무대판의 진행 라벨(「주인공을 그리는 중」)도 밝은 잉크다", async () => {
    const { container } = render(
      <CharacterRevealParcel
        text="편지가 왔어"
        phase="generating"
        revealProgress={40}
        revealProgressLabel="주인공을 그리고 있어!"
        stageDressed
      />,
    );
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    const lbl = [...container.querySelectorAll("p")].find((e) => e.textContent === "주인공을 그리고 있어!");
    expect(lbl, "진행 라벨이 없다").toBeTruthy();
    expect(lbl!.className).toMatch(dimInk);
  });

  it("🔴 옛 챗 경로의 진행 라벨은 **어두운 잉크 그대로** — 밝은 바탕에 밝은 글자는 안 보인다", async () => {
    const { container } = render(
      <CharacterRevealParcel
        text="편지가 왔어"
        phase="generating"
        revealProgress={40}
        revealProgressLabel="주인공을 그리고 있어!"
      />,
    );
    await waitFor(() => expect(container.querySelector(".ww-parcel-arrive")).not.toBeNull());
    const lbl = [...container.querySelectorAll("p")].find((e) => e.textContent === "주인공을 그리고 있어!");
    expect(lbl!.className).toMatch(/text-muted-foreground/);
    expect(lbl!.className).not.toMatch(dimInk);
  });
});

/**
 * 🔴 **이름표는 무대판에서만 사라진다** — 편집장 확정 2-나(2026-10-02).
 *    큰 줄이 이미 「{이름}를 만나봐!」로 부르므로 한 화면에 이름이 두 번 나왔다.
 *    ⚠️ 옛 챗 경로에는 큰 줄이 **없다** — 거기서까지 빼면 이름이 **0번**이 되어
 *       아이가 자기 주인공의 이름을 한 번도 못 보고 지나간다. 그래서 양방향으로 박는다.
 */
describe("액자 안 이름표", () => {
  it("무대판에는 이름표가 없다 — 큰 줄이 이름을 부른다", () => {
    const { container } = render(<CharacterRevealParcel {...base} stageDressed />);
    /* ⚠️ 전역 `screen` 은 앞 테스트가 남긴 판까지 본다 — **이 판 안에서만** 센다. */
    expect(container.querySelector("figcaption")).toBeNull();
    expect(within(container).getByText("보리를 만나봐!")).toBeTruthy();
  });

  it("🔴 옛 챗 경로에는 이름표가 **남는다** — 거기엔 큰 줄이 없다", () => {
    const { container } = render(<CharacterRevealParcel {...base} />);
    const cap = container.querySelector("figcaption");
    expect(cap, "이름표가 사라졌다 — 이 경로에서는 이름이 0번이 된다").not.toBeNull();
    expect(cap!.textContent).toContain("보리");
  });
});

