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

/* ───────────────────────────────────────────────────────────────────────────
   🔴 **카드·띠·「톡!」 큐는 한 쌍이 아니라 한 셋이다** — 편집장 2026-10-05
   「세로형이 좋아, 그냥 좀더 키우지, 띠를 좀더 줄여서도」

   세 값이 **세 파일**에 흩어져 있어서 어긋났다 — 검수가 둘을 잡았다:
     ① 카드를 `md:`(768+) 에서 키웠더니 **아이패드 가로(1024)** 에서 밀리를 93px 파고들었다.
     ② 띠만 380 으로 올리고 「톡!」 큐를 두고 와서 띠와 큐 사이에 **63px 빈틈**이 났다.
   그래서 값을 `stageWideCards.ts` 한 곳에 모았고, 아래가 그 맞물림을 센다.

   🔴 이 테스트가 처음에 틀렸던 이유도 적어 둔다 — 카드 높이를 `폭 * (290/246)` 으로 쟀다.
      그 비율은 소스 어디에도 없는, 내가 실측에서 뽑아 적은 숫자다. 실제 구조는
      `ChoiceCards.tsx` 의 `aspect-square`(이미지 높이=폭) **더하기** 비율로 안 늘어나는
      글자칸이다. 비율로 재면 카드를 키울수록 오차가 폭에 비례해 커진다.
      지금은 `한 장 폭 + 글자칸` 으로 **덧셈** 모델을 쓴다 — 실측 두 점이 둘 다 맞는다
      (502→246+44=290 ✅ · 610→300+44=344 ✅).
   ─────────────────────────────────────────────────────────────────────────── */

const wide = read("src/lib/stageWideCards.ts");
const cue = read("src/components/studio/StageTapCue.tsx");

/** 카드판 안쪽 치수(소스 근거: 2단 grid · gap 10 · 아래 여백 20 · 글자칸 44). */
const GAP = 10;
const BOARD_BOTTOM = 20;
const LABEL_H = 44;
const MILLI_RIGHT = 464;
const BOARD_RIGHT = 43;

/**
 * 🔴 소스에서 숫자를 뽑을 때 **상수 이름에 못박는다.**
 *    처음엔 파일의 `첫 w-[…px]` 를 썼는데, 그게 **주석 산문에 적힌 502** 를 읽어 와
 *    「넓은 화면 카드가 502」라고 믿고 70px 빈틈을 보고했다. 파일 전체 regex 는 자가 아니다.
 */
const px = (src: string, re: RegExp, what: string) => {
  const m = re.exec(src);
  assert.ok(m, `${what} 값을 소스에서 찾지 못했다`);
  return Number(m![1]);
};

/** 카드판 폭 → 카드 윗변이 화면 아랫변에서 얼마나 떨어지는가. 화면 **높이와 무관**하다. */
const cardTopFromBottom = (boardW: number) => BOARD_BOTTOM + (boardW - GAP) / 2 + LABEL_H;

test("🔴 카드가 띠를 파고들지 않는다 — 두 브레이크포인트 **모두**, 화면 높이와 무관하게", () => {
  /* 전에는 1280×800 **한 점**에서만 쟀다. 두 값 다 화면 아랫변 기준이라 대수로 전수가 된다. */
  for (const [label, boardW, bandBottom] of [
    /* 🔴 md 띠 값은 이제 `min()` 안에 산다(바닥이 깔렸다) — **상한**에서 읽는다.
       재는 뜻은 그대로다: 「카드판이 그 폭일 때 띠 아랫변이 카드를 비켜 주는가」. 상한이
       큰 화면에서의 실제 값이므로 이 단언의 자[尺]는 바뀌지 않는다. */
    ["md (768+)", px(studio, /md:w-\[(\d+)px\]/, "md 카드판 폭"),
      px(wide, /MD_BAND_BOTTOM[\s\S]{0,120}?md:bottom-\[min\((\d+)px/, "md 띠 상한")],
    [
      "넓은 화면",
      px(wide, /WIDE_CARD_BOARD_W[\s\S]{0,200}?w-\[(\d+)px\]/, "넓은 화면 카드판 폭"),
      px(wide, /WIDE_BAND_BOTTOM[\s\S]{0,200}?bottom-\[(\d+)px\]/, "넓은 화면 띠"),
    ],
  ] as [string, number, number][]) {
    const need = cardTopFromBottom(boardW);
    assert.ok(
      bandBottom >= need,
      `${label}: 카드판 ${boardW}px 이면 띠 bottom 이 최소 ${Math.ceil(need)}px 이어야 하는데 ${bandBottom}px 다 — 카드가 띠를 덮는다`,
    );
    assert.ok(
      bandBottom - need < 60,
      `${label}: 카드와 띠 사이가 ${Math.round(bandBottom - need)}px 비었다 — 띠를 줄인 보람이 없다`,
    );
  }
});

test("🔴 카드가 밀리를 안 가린다 — 그 규칙이 걸리는 **모든** 폭에서", () => {
  /* 🔴 전에는 1280 한 점만 쟀고, 그래서 1024 가 깨진 걸 못 봤다.
     카드판은 고정 폭 + 오른쪽 끝 고정이라 **가장 좁은 화면이 최악**이다 → 그 지점이 통과하면 전수다. */
  const minW = px(wide, /WIDE_CARD_BOARD_W[\s\S]{0,200}?min-width:(\d+)px/, "넓은 화면 최소 폭");
  const boardW = px(wide, /WIDE_CARD_BOARD_W[\s\S]{0,200}?w-\[(\d+)px\]/, "넓은 화면 카드판 폭");
  const left = minW - BOARD_RIGHT - boardW;
  /* 🔴 「안 닿는다」가 아니라 **눈에 보이는 간격**을 요구한다 — 밀리 오른끝 464 는 실측값이고
     1~3px 여유는 자의 오차 안이다. 카드 사이 간격(10)보다는 넓어야 둘이 따로 보인다. */
  assert.ok(
    left >= MILLI_RIGHT + 16,
    `규칙이 걸리는 가장 좁은 화면(${minW}px)에서 카드 왼끝이 ${left} — 밀리 오른끝(${MILLI_RIGHT})과 ${left - MILLI_RIGHT}px 밖에 안 뜬다. ` +
      `카드판 ${boardW}px 을 쓰려면 최소 폭이 ${MILLI_RIGHT + 16 + BOARD_RIGHT + boardW}px 이상이어야 한다`,
  );

  /* 🔴 `md:` 경로는 이 개정이 **건드리지 않는다**(768~1008 은 종전에도 겹쳤다 — 소관 밖, BACKLOG).
     그래서 여기서 지킬 불변식은 「좁은 화면에서 안 겹친다」가 아니라
     **「md 값이 ADR-0060 시안 숫자 그대로다」** 다 — 시안이 정본이라는 그 계약(`0060-stage-picked.html`).
     임의의 폭(1009 등)을 자로 쓰면 경계에서 0px 라 늘 빨개지고, 재는 대상도 아니다. */
  assert.equal(px(studio, /md:w-\[(\d+)px\]/, "md 카드판 폭"), 502, "md 카드판이 시안(502)을 벗어났다");
  /* 🔴 [2026-10-06] 정규식을 `min()` 의 **상한**에서 읽게 바꿨다 — 단언의 뜻은 그대로다
     (「시안 숫자가 살아 있다」). md 값에 바닥을 깔았기 때문이고(눕힌 폰에서 띠가 0px 였다),
     상한이 317 이라 **큰 화면 계산값은 종전과 완전히 같다**(브라우저 실측). */
  assert.equal(px(wide, /MD_BAND_BOTTOM[\s\S]{0,120}?md:bottom-\[min\((\d+)px/, "md 상한"), 317,
    "md 띠·큐의 상한이 시안(317)을 벗어났다");
  for (const [name, src] of [["띠", chatLog], ["큐", cue]] as [string, string][]) {
    assert.ok(src.includes("${MD_BAND_BOTTOM}"), `${name} 가 MD_BAND_BOTTOM 을 안 쓴다 — md 값이 또 흩어진다`);
    assert.ok(!/md:bottom-\[\d+px\]/.test(src), `${name} 에 박힌 md 숫자가 남아 있다`);
  }
});

test("🔴 띠와 「톡!」 큐는 **같은 값**이다 — 큐가 띠 아랫변에 매여 있다", () => {
  /* 큐는 `translateY(100%+12px)` 로 **띠의 아랫변**에 매달린다(StageTapCue 주석).
     띠만 올리고 큐를 두고 오면 그 차이만큼 빈틈이 생긴다 — 실제로 63px 났다. */
  assert.equal(
    px(wide, /WIDE_BAND_BOTTOM[\s\S]{0,200}?bottom-\[(\d+)px\]/, "넓은 화면 띠"),
    px(wide, /WIDE_CUE_BOTTOM[\s\S]{0,200}?bottom-\[(\d+)px\]/, "넓은 화면 큐"),
    "띠와 큐의 넓은 화면 값이 다르다 — 둘 사이가 빈다",
  );
  /* 🔴 md 는 **두 리터럴을 비교하지 않는다 — 한 상수를 공유하는지 본다**(2026-10-06).
     종전엔 각 파일의 `md:bottom-[317px]` 를 꺼내 서로 같은지 쟀는데, 이제 둘 다
     `${MD_BAND_BOTTOM}` 을 쓴다. 「같은 상수를 쓴다 + 제 숫자를 안 들고 있다」가
     「두 숫자가 같다」보다 **강한** 불변식이다 — 숫자가 같아도 한쪽만 바꾸면 깨지지만,
     상수를 공유하면 **갈라질 수가 없다.** */
  for (const [name, src] of [["띠", chatLog], ["큐", cue]] as [string, string][]) {
    assert.ok(
      src.includes("${MD_BAND_BOTTOM}"),
      `${name} 가 MD_BAND_BOTTOM 을 안 쓴다 — md 값이 갈라질 수 있다`,
    );
    assert.ok(
      !/md:bottom-\[\d+px\]/.test(src),
      `${name} 가 제 md 숫자를 들고 있다 — 상수와 어긋날 수 있다`,
    );
  }
  for (const [f, src, name] of [
    ["StoryStudio", studio, "WIDE_CARD_BOARD_W"],
    ["StudioChatLog", chatLog, "WIDE_BAND_BOTTOM"],
    ["StageTapCue", cue, "WIDE_CUE_BOTTOM"],
  ] as [string, string, string][]) {
    assert.ok(src.includes(`\${${name}}`), `${f} 가 ${name} 을 안 쓴다 — 값이 또 흩어진다`);
  }
});

/*
 * 🔴 **폰에서 띠에 «바닥»이 있다** (편집장 결정 A · 2026-10-06).
 *
 * 왜 필요한가 — 실무대 실측(`getBoundingClientRect`):
 *     390×844 → 띠 190px (5줄)  ✅
 *     390×745 → 띠  91px (2줄)  ⚠️ 아이폰 13·14 에 주소창이 보이는 상태
 *     390×667 → 띠  13px (0줄)  🔴 SE·8 — **질문이 들어갈 자리가 없었다**
 * 편집장이 「질문 자체가 안 보이는 **경우가** 있다」고 한 「경우」가 화면 높이였다.
 *
 * 고친 뒤 실측: 667 → **102px**(3줄, 바닥이 물림) · 844 → **190px**(종전과 동일, 안 건드림).
 */
test("🔴 [바닥] 폰 띠·큐가 `min()` 으로 최소 높이를 지킨다 — 짧은 화면에서 질문이 사라지지 않게", () => {
  const FLOOR = 102; // 말풍선 3줄(한 줄 ≈ 34px)
  /* 🔴 449 → **262** (2026-10-06 저녁, 카드를 «실제로 재고» 나서).
     449 는 카드판 높이를 **추정**한 값이었고 아무도 재지 않았다. 진짜 챗을 띄워 재니
     390×667 에서 **카드 위끝이 화면 아래로부터 254px** — 띠 아랫변 360 과의 사이
     **106px 을 아무도 안 쓰고 비워 두고 있었다.** 그 때문에 띠가 102px 로 짜부라져
     질문이 보드에 덮였다. 254 + 8(숨구멍) = 262. 🔴 **추정하지 말고 재라** — 449 가 그 교훈이다. */
  const CAP = 262;
  for (const [name, src] of [["띠", chatLog], ["큐", cue]] as [string, string][]) {
    /* 🔴 [2026-10-06] 띠는 이제 **둘을 가른다** — 읽는 동안(`…_READING`)과 카드가 뜬 뒤.
       그래서 「그 상수를 쓰는가」를 **둘 중 하나**로 센다. 큐는 종전대로 하나다
       (큐는 지금 화면에서 빠져 있지만 컴포넌트는 남겨 뒀다 — 되돌림을 한 조각으로). */
    const m = src.match(/\$\{(?:cardsUp \? )?PHONE_BAND_BOTTOM/);
    assert.ok(m, `${name} 가 PHONE_BAND_BOTTOM 을 안 쓴다 — 값이 또 흩어진다`);
    assert.ok(
      !/bottom-\[449px\]/.test(src),
      `${name} 에 박힌 449 가 남아 있다 — 상수를 안 쓰면 바닥이 한쪽에만 걸린다`,
    );
  }
  /* 상수 자체의 모양 — 상한(449)과 바닥(102)이 **둘 다** 있어야 한다. */
  const cls = px(wide, /PHONE_BAND_BOTTOM[\s\S]{0,120}?bottom-\[min\((\d+)px/, "폰 띠 상한");
  assert.equal(cls, CAP, `폰 띠 상한이 ${CAP} 를 벗어났다 — 카드 위끝(실측 254)+숨구멍 8 이다`);
  const floor = px(wide, /PHONE_BAND_BOTTOM[\s\S]{0,120}?100%_-_(\d+)px/, "폰 띠 바닥");
  assert.equal(floor, FLOOR, `띠 바닥이 ${FLOOR}px(3줄) 가 아니다`);
});

/*
 * 🔴 **읽는 동안의 아랫변도 같은 바닥을 지킨다** (편집장 지시 2026-10-06).
 * 「버블은 읽힐 때 절대로 가려지면 안 돼. 그 무엇에도.」 — 읽는 동안에는 띠 아래에 밀리뿐이라
 * 아랫변을 밀리 머리(바닥 80 + 밀리 160 = 240)까지 내린다. 그래도 **3줄 바닥은 유지**한다.
 */
test("🔴 [바닥·읽는 중] 읽는 동안 아랫변이 밀리 머리와 맞고, 3줄 바닥도 지킨다", () => {
  const CAP = px(wide, /PHONE_BAND_BOTTOM_READING[\s\S]{0,160}?bottom-\[min\((\d+)px/, "읽는 중 상한");
  const FLOOR = px(wide, /PHONE_BAND_BOTTOM_READING[\s\S]{0,160}?100%_-_(\d+)px/, "읽는 중 바닥");
  assert.equal(CAP, 240, "읽는 중 아랫변이 240(= 바닥 80 + 밀리 160)이 아니다 — 밀리가 글을 받친다");
  assert.equal(FLOOR, 102, "읽는 중에도 3줄 바닥을 지켜야 한다");
  /* 읽는 중이 카드 있을 때보다 **낮아야** 글칸이 넓어진다. */
  const CARDS = px(wide, /PHONE_BAND_BOTTOM =[\s\S]{0,60}?bottom-\[min\((\d+)px/, "카드 있을 때 상한");
  assert.ok(CAP < CARDS, `읽는 중(${CAP})이 카드 있을 때(${CARDS})보다 낮지 않다 — 넓어지지 않는다`);
  /* 실측 앵커 — 390×667 에서 102px → 222px 로 넓어졌다. */
  const h667 = (667 - 205) - Math.min(CAP, (667 - 205) - FLOOR);
  assert.equal(h667, 222, `390×667 에서 띠가 ${h667}px — 실측은 222px 였다`);
});

test("🔴 [바닥] 수식이 실측과 맞는다 — 짧은 화면에서 3줄, 큰 화면에서 종전 그대로", () => {
  /* 띠 높이 = 부모높이 − bottom, bottom = min(449, 부모높이 − 102).
     부모높이 = 화면높이 − 205(헤더+보드, 실측). `100%` 가 부모를 보므로 코드엔 205 가 없다 —
     여기서만 실측값을 자로 쓴다. */
  const PARENT_TOP = 205;
  const CAP = px(wide, /PHONE_BAND_BOTTOM[\s\S]{0,120}?bottom-\[min\((\d+)px/, "상한");
  const FLOOR = px(wide, /PHONE_BAND_BOTTOM[\s\S]{0,120}?100%_-_(\d+)px/, "바닥");
  const bandH = (h: number) => {
    const parent = h - PARENT_TOP;
    return parent - Math.min(CAP, parent - FLOOR);
  };
  /* 실측 두 점과 일치해야 한다 — 이 둘이 이 테스트의 앵커다(브라우저에서 직접 쟀다). */
  /* 🔴 실측 앵커 갱신 — 카드가 뜬 상태의 띠 높이(브라우저에서 직접 쟀다). */
  assert.equal(bandH(667), 200, "390×667(카드 있음) 에서 200px 이 아니다 — 실측이 그 값이었다");
  assert.equal(bandH(844), 377, "390×844(카드 있음) 에서 377px 이 아니다");
  /* 어떤 높이에서도 바닥 아래로 내려가지 않는다 — 눕힌 폰까지 훑는다. */
  for (let h = 420; h <= 1000; h += 1) {
    assert.ok(bandH(h) >= FLOOR, `화면높이 ${h} 에서 띠가 ${bandH(h)}px — 바닥(${FLOOR}) 아래다`);
  }
});

/*
 * 🔴 **`md:` 에도 같은 바닥이 있다** — 눕힌 폰(932×430)에서 띠가 **0px** 였다(실측).
 * `md:` 는 폭만 보므로 가로 폰이 그대로 걸린다. 부모 307px 에 bottom 317px → 음수 → 소멸.
 * 띠가 0 이면 말풍선뿐 아니라 **재시도 버튼**(Q1 실패의 유일한 탈출구)도 같이 사라진다.
 */
test("🔴 [바닥·md] 눕힌 폰에서 md 띠가 소멸하지 않는다", () => {
  const CAP = px(wide, /MD_BAND_BOTTOM[\s\S]{0,120}?md:bottom-\[min\((\d+)px/, "md 상한");
  const FLOOR = px(wide, /MD_BAND_BOTTOM[\s\S]{0,120}?100%_-_(\d+)px/, "md 바닥");
  assert.equal(FLOOR, 102, "md 바닥이 102px(3줄)가 아니다");
  /* 실측 앵커 — 932×430 에서 부모가 307px 였다(헤더+보드가 `short:` 로 줄어든 값). */
  const PARENT_AT_932x430 = 307;
  const h = PARENT_AT_932x430 - Math.min(CAP, PARENT_AT_932x430 - FLOOR);
  assert.equal(PARENT_AT_932x430 - h, PARENT_AT_932x430 - FLOOR, "바닥이 안 물린다");
  assert.equal(h, FLOOR, `눕힌 폰에서 띠가 ${h}px — 3줄(${FLOOR})이어야 한다. 고치기 전엔 0px 였다`);
  /* 큰 데스크톱은 종전 그대로 — 상한이 이긴다. */
  const DESKTOP_PARENT = 800 - 100;
  assert.equal(Math.min(CAP, DESKTOP_PARENT - FLOOR), CAP, "데스크톱에서 상한(317)이 이기지 않는다 — 종전 자리가 바뀐다");
});

test("🔴 넓은 화면 규칙엔 **높이 조건**이 있다 — 눕힌 폰에서 띠가 짜부라지지 않게", () => {
  /* 띠는 `top-0 bottom-[…]` 상자라 높이 = 화면높이 − bottom.
     폭만 보고 380 을 걸면 932×430 같은 눕힌 폰에서 띠가 50px 가 된다(타이핑·재시도·게임 버튼이 산다). */
  /* 🔴 **실제 클래스 문자열**에서 읽는다. 전엔 읽기용 상수에서 읽어서, 클래스에서 높이 조건을
     떼어내도 테스트가 초록이었다(변이 0건 — 가짜 가드였다). */
  const minH = px(wide, /WIDE_BAND_BOTTOM[\s\S]{0,200}?min-height:(\d+)px/, "넓은 화면 최소 높이");
  const conds = [...wide.matchAll(/\[@media\(([^\]]+)\)\]:/g)].map((m) => m[1]);
  assert.equal(conds.length, 3, `미디어 조건이 3개여야 하는데 ${conds.length}개다`);
  assert.equal(new Set(conds).size, 1, `세 클래스의 조건이 다르다: ${conds.join(" / ")}`);
  const bandBottom = px(wide, /WIDE_BAND_BOTTOM[\s\S]{0,200}?bottom-\[(\d+)px\]/, "넓은 화면 띠");
  assert.ok(
    minH - bandBottom >= 250,
    `최소 높이 ${minH}px 에서 띠가 ${minH - bandBottom}px 밖에 안 된다 — 말풍선 두 줄도 안 들어간다`,
  );
});
