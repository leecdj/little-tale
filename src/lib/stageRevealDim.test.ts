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
