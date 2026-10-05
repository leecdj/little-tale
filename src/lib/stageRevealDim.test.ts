import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { stageLightsDown } from "./stageRevealDim.ts";

/**
 * 「불이 꺼진다」 — 편집장 확정 1-가(2026-10-01).
 *
 * 🔴 이 파일의 절반은 **두 트리가 같은 값을 믿는가**를 지킨다. 어긋나는 두 모양이 둘 다 최악이다:
 *    어둠만 켜지면 **까만 화면**, 편지만 뜨면 **고치기 전 화면 그대로**.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const studio = read("src/pages/StoryStudio.tsx");
const chatLog = read("src/components/studio/StudioChatLog.tsx");
const css = read("src/index.css");

test("리빌이 살아 있고 무대가 켜져 있으면 불을 끈다", () => {
  assert.equal(stageLightsDown({ stageOn: true, hasUnconsumedReveal: true }), true);
});

test("🔴 플래그가 꺼져 있으면 무슨 일이 있어도 안 어두워진다 — flag-OFF 회귀 0(절대룰 #6)", () => {
  assert.equal(stageLightsDown({ stageOn: false, hasUnconsumedReveal: true }), false);
  assert.equal(stageLightsDown({ stageOn: false, hasUnconsumedReveal: false }), false);
});

test("🔴 리빌이 소비되면 불이 **돌아온다** — 영영 어두운 경로가 없다", () => {
  assert.equal(stageLightsDown({ stageOn: true, hasUnconsumedReveal: false }), false);
});

/* ── 아래는 「두 트리가 같은 값을 믿는가」를 소스로 지키는 가드 ────────────────── */

test("🔴 어둠과 편지가 **같은 함수**로 판정된다 — 따로 적으면 까만 화면이 된다", () => {
  assert.match(studio, /stageLightsDown\(\{/, "StoryStudio가 암전을 이 함수로 판정하지 않는다");
  assert.match(chatLog, /stageLightsDown\(\{/, "StudioChatLog가 편지를 이 함수로 판정하지 않는다");
});

test("🔴 어둠은 **보드·카드보다 위**, 편지보다 아래다 — 순서가 뒤집히면 가린다", () => {
  const dim = studio.slice(studio.indexOf("data-stage-dim"), studio.indexOf("data-stage-dim") + 220);
  assert.ok(dim.length > 0, "암전 레이어를 찾지 못했다");
  const z = /z-\[(\d+)\]/.exec(dim);
  assert.ok(z, "암전에 z 가 없다 — 보드(z-20) 밑으로 깔린다");
  assert.ok(Number(z![1]) > 20, `암전 z(${z![1]})가 보드·카드(20) 이하다 — 덮지 못한다`);
  const parcelZ = /data-stage-parcel[\s\S]{0,160}?z-(\d+)/.exec(chatLog);
  assert.ok(parcelZ, "편지 오버레이의 z 를 찾지 못했다");
  assert.ok(
    Number(z![1]) < Number(parcelZ![1]),
    `암전 z(${z![1]})가 편지(${parcelZ![1]}) 이상이다 — 편지까지 같이 어두워진다`,
  );
});

test("🔴 어둠은 **막지 않는다** — 15~30초 동안 뒤로 가기가 죽으면 아이가 못 나간다", () => {
  const dim = studio.slice(studio.indexOf("data-stage-dim"), studio.indexOf("data-stage-dim") + 220);
  assert.match(dim, /pointer-events-none/, "암전이 탭을 먹는다 — 뒤로 가기·소리 끄기가 죽는다");
});

test("🔴 어둠은 **챗 트리 밖**에 있다 — 그 안에서는 보드 위를 못 덮는다", () => {
  assert.equal(
    /data-stage-dim/.test(chatLog),
    false,
    "암전이 챗 트리 안에 있다 — 거기 absolute 의 기준은 보드 **아래**에서 시작한다(2026-10-01 실측 y=205)",
  );
});

test("감속 사용자에게도 어둠 자체는 남는다 — 끄는 것은 덮이는 «과정»뿐", () => {
  const block = css.slice(css.indexOf(".ww-stage-dim"));
  assert.match(block.slice(0, 900), /prefers-reduced-motion[\s\S]{0,220}animation: none/, "감속 분기가 없다");
  assert.equal(
    /prefers-reduced-motion[\s\S]{0,220}\.ww-stage-dim\s*\{\s*display:\s*none/.test(block.slice(0, 900)),
    false,
    "감속에서 어둠을 통째로 끈다 — 그 아이만 「뒤에 아무것도」를 못 본다",
  );
});

/* ───────────────────────────────────────────────────────────────────────────
   🔴 **결제 패널도 같은 어둠을 쓴다** — 편집장 2026-10-05
   「결제창이 저렇게 겹치면 안 되고 제일 앞에 있어야 하고, 결제창 나올 땐 편지 나올 때처럼
    뒤에 흐림처리 동일한 거 넣자」
   ─────────────────────────────────────────────────────────────────────────── */

test("결제 패널이 뜨면 불이 꺼진다 — 편지와 같은 어둠이다", () => {
  assert.equal(stageLightsDown({ stageOn: true, hasUnconsumedReveal: false, paywallOpen: true }), true);
});

test("🔴 **호출부가 그 값을 실제로 넘긴다** — 이 테스트가 없어서 반쪽만 들어갔다", () => {
  /**
   * 🔴 2026-10-05 실사고: `paywallOpen` 을 함수에 더해 놓고 **호출부에 안 넘겼다.**
   *    결제 패널이 떠도 어둠이 영영 안 켜졌는데, 위 테스트들은 전부 초록이었다 —
   *    인자를 **손으로 직접 넣어** 함수 로직만 재고 있었기 때문이다.
   *
   *    🔴 **순수함수 테스트는 배선을 증명하지 못한다.** 함수가 맞게 동작한다는 것과
   *       그 함수가 맞게 불린다는 것은 다른 사실이고, 전자만 재면 후자가 0이어도 초록이다.
   *       커널의 「producer 만 있고 consumer 0건 = orphan = 실패」가 이 모양이다.
   */
  const call = studio.slice(studio.indexOf("stageLightsDown({"));
  const args = call.slice(0, call.indexOf("})") + 2);
  assert.match(args, /stageOn:/, "호출부를 찾지 못했다");
  assert.match(
    args,
    /paywallOpen:\s*chatPaywallOpen/,
    "어둠 호출부가 결제 상태를 안 넘긴다 — 결제창이 떠도 안 어두워진다",
  );
});

test("🔴 선언한 인자는 **어디선가 쓰인다** — orphan 금지", () => {
  /* 함수가 받는 이름은 전부 호출부에 적어도 한 번 나와야 한다. */
  const dim = read("src/lib/stageRevealDim.ts");
  const names = [...dim.matchAll(/^\s{2}(\w+)\??:/gm)].map((m) => m[1]);
  assert.ok(names.includes("paywallOpen"), "인자 목록을 못 읽었다");

  /**
   * 🔴 **호출 블록 안에서만** 찾는다. 처음엔 파일 전체(`studio.includes`)를 봤는데,
   *    검수가 실험으로 구멍을 증명했다 — `fetching?: boolean` 을 **한 번도 안 넘기고** 더해도
   *    `StoryStudio.tsx` 의 **무관한 줄**(`fetching: branchHintsFetching`)에 속아 초록이었다.
   *    `theme` 도 같은 함정이다. 흔한 이름일수록 파일 전체 검색은 반드시 속는다.
   */
  const callArgs = (src: string) => {
    const i = src.indexOf("stageLightsDown({");
    if (i < 0) return null;
    const rest = src.slice(i);
    return rest.slice(0, rest.indexOf("})") + 2);
  };
  const blocks = [callArgs(studio), callArgs(chatLog)].filter(Boolean) as string[];
  assert.ok(blocks.length > 0, "`stageLightsDown` 호출부를 한 군데도 못 찾았다");
  for (const n of names) {
    assert.ok(
      blocks.some((b) => new RegExp(`\\b${n}\\s*:`).test(b)),
      `\`${n}\` 을 선언만 하고 **어느 호출부도 안 넘긴다** — orphan`,
    );
  }
});

test("🔴 플래그가 꺼져 있으면 결제 패널이 떠도 안 어두워진다 — flag-OFF 회귀 0", () => {
  assert.equal(stageLightsDown({ stageOn: false, hasUnconsumedReveal: false, paywallOpen: true }), false);
});

test("🔴 둘 다 아니면 불은 켜져 있다 — 영영 어두운 경로가 없다", () => {
  assert.equal(stageLightsDown({ stageOn: true, hasUnconsumedReveal: false, paywallOpen: false }), false);
  assert.equal(stageLightsDown({ stageOn: true, hasUnconsumedReveal: false }), false);
});

test("편지와 결제가 겹쳐도 한 번만 어둡다 — 어둠은 하나다", () => {
  assert.equal(stageLightsDown({ stageOn: true, hasUnconsumedReveal: true, paywallOpen: true }), true);
});

/* ── 아래는 「결제 패널이 맨 앞에 선다」를 소스로 지키는 가드 ────────────────── */

test("🔴 결제 패널이 **어둠보다 위**에 선다 — 아니면 어둠에 묻힌다", () => {
  /**
   * `ChatPaywall` 은 z 도 position 도 없는 **일반 흐름**이다. 무대에서는 절대 배치된
   * 밀리(z-5)·「톡!」(z-8)·띠(z-10)·보드/카드(z-20)가 전부 그 위로 올라탄다 —
   * 편집장이 본 「겹친다」가 그것이다.
   */
  const lift = studio.slice(studio.indexOf("chatPaywallOpen && isStageMode && isLivingStageEnabled()"));
  const z = /z-(\d+)/.exec(lift.slice(0, 160));
  assert.ok(z, "결제 패널을 올리는 z 를 찾지 못했다");
  assert.ok(Number(z![1]) > 25, `결제 패널 z(${z![1]})가 어둠(25) 이하다 — 어둠에 묻힌다`);
});

test("🔴 **상시로 올리지 않는다** — 평소엔 카드가 이 칸 위에 있어야 한다", () => {
  /* ⚠️ `safe-bottom` 은 **주석에도** 나온다(iPhone notch 설명). 첫 등장으로 자르면 엉뚱한
     자리를 본다 — 실제 `className` 이 있는 **마지막** 등장에서 센다. */
  const at = studio.lastIndexOf("safe-bottom");
  const lift = studio.slice(at, at + 260);
  assert.match(
    lift,
    /chatPaywallOpen[\s\S]{0,160}?z-30/,
    "결제 패널이 안 떠 있을 때도 올라가 있다 — 카드가 가려진다",
  );
  assert.ok(
    !/^\s*className=\{`safe-bottom [^`]*z-30/.test(lift),
    "z-30 이 조건 없이 상시로 붙어 있다",
  );
});

test("🔴 결제 패널이 어둠을 **가리지 않는다** — 어둠은 탭을 안 먹는다", () => {
  const dim = studio.slice(studio.indexOf("data-stage-dim"), studio.indexOf("data-stage-dim") + 220);
  assert.match(dim, /pointer-events-none/, "어둠이 탭을 먹으면 결제 버튼이 안 눌린다");
});

