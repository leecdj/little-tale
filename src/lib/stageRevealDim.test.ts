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
   🔴 **카드와 띠는 한 쌍이다** — 편집장 2026-10-05
   「세로형이 좋아, 그냥 좀더 키우지, 띠를 좀더 줄여서도」

   데스크톱 카드를 키우면 그만큼 띠가 **위로 비켜** 줘야 한다. 한쪽만 바꾸면
   ①카드만 키움 → 카드가 띠를 파고든다 ②띠만 줄임 → 띠 밑이 빈다.
   두 값이 **다른 파일**에 있어서(카드=StoryStudio · 띠=StudioChatLog) 더 쉽게 어긋난다.
   ─────────────────────────────────────────────────────────────────────────── */

test("🔴 카드가 띠를 파고들지 않는다 — 두 파일의 값이 맞물려 있다", () => {
  const chatLog = read("src/components/studio/StudioChatLog.tsx");

  const cardW = Number(/md:w-\[(\d+)px\]/.exec(studio)?.[1] ?? 0);
  const bandBottom = Number(/md:bottom-\[(\d+)px\]/.exec(chatLog)?.[1] ?? 0);
  assert.ok(cardW > 0, "데스크톱 카드판 폭을 찾지 못했다");
  assert.ok(bandBottom > 0, "띠 아래 여백을 찾지 못했다");

  /* 실측 기준(1280×800): 카드는 2단 + gap 10, 세로비 290/246, 아래 여백 20. */
  const H = 800;
  const one = (cardW - 10) / 2;
  const cardH = one * (290 / 246);
  const cardTop = H - 20 - cardH;
  const bandBottomY = H - bandBottom;

  assert.ok(
    cardTop >= bandBottomY,
    `카드 위(${Math.round(cardTop)})가 띠 아래(${bandBottomY})보다 높다 — 카드가 띠를 덮는다. ` +
      `카드판 ${cardW}px 이면 띠 bottom 은 최소 ${Math.ceil(H - cardTop)}px 이어야 한다`,
  );
  assert.ok(
    cardTop - bandBottomY < 60,
    `카드와 띠 사이가 ${Math.round(cardTop - bandBottomY)}px 비었다 — 띠를 그만큼 줄인 보람이 없다`,
  );
});

test("🔴 카드가 밀리를 안 가린다 — 왼쪽 끝이 밀리 오른쪽보다 멀어야 한다", () => {
  /* 실측: 밀리 오른쪽 끝 464 · 카드판 오른쪽 여백 43 · 화면 1280. */
  const cardW = Number(/md:w-\[(\d+)px\]/.exec(studio)?.[1] ?? 0);
  const left = 1280 - 43 - cardW;
  assert.ok(left > 464, `카드 왼쪽 끝(${left})이 밀리 오른쪽(464)을 파고든다`);
});
