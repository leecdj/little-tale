import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 챗 낭독 턴 원테이크(ADR-0041)의 **배선 계약**을 소스에서 확인한다.
 *
 * 왜 소스 검사인가: 지키려는 것이 "화면에 무엇이 보이나"가 아니라 **"어느 전략으로 도는가"**이고,
 * 그 판정은 훅 안의 분기 한 줄이다. 컴포넌트 테스트로 도달하려면 오디오 언락·Storage·Edge를
 * 전부 세워야 하는데 정작 계약은 한 줄이다(`audioStartGateWiring.test.ts`와 같은 방침).
 *
 * 🔴 지키는 것 셋:
 *   ① 플래그는 **기본 OFF** — 켜지 않으면 종전 Typecast 버블별 경로 그대로다. 되돌리기가 공짜여야 한다.
 *   ② 턴 경로는 **조인된 스크립트를 보내지 않는다** — bubbles를 보낸다. 클라이언트가 스크립트를
 *      만들면 스크립트의 원본이 둘이 되어 씨더 해시와 갈라지고 캐시가 영구 미스된다.
 *   ③ 턴 경로에는 **배속·쉼 타이머가 없다** — 시간축 신축과 하드코딩 쉼을 없애는 게 이 작업의 목적이다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
const hook = codeOnly(readFileSync(join(srcDir, "hooks/useBubbleSequencer.ts"), "utf8"));

test("① 턴 모드 플래그는 기본 OFF — 명시적으로 «1»일 때만 켜진다", () => {
  assert.match(
    hook,
    /const TURN_MODE = import\.meta\.env\.VITE_CHAT_TTS_TURN === "1"/,
    "기본값이 ON이 되면 되돌리기가 공짜가 아니게 된다",
  );
  assert.match(hook, /if \(TURN_MODE\)\s*\{\s*runTurn\(/, "playBubbles가 플래그로 전략을 갈라야 한다");
});

test("② 턴 요청은 bubbles를 보낸다 — 조인된 스크립트를 클라이언트가 만들지 않는다", () => {
  const body = hook.match(/kind: "turn"[^}]*\}/);
  assert.ok(body, "kind:\"turn\" 요청 본문을 찾지 못했다");
  assert.match(body[0], /bubbles/, "bubbles를 보내야 서버가 스크립트의 유일한 원본이 된다");
  assert.ok(
    !/turnScript\s*\(/.test(hook),
    "프런트가 turnScript를 부르면 스크립트 원본이 둘이 된다 — 서버에만 둘 것",
  );
});

test("③ 턴 경로엔 배속·쉼이 없다 — 신축과 하드코딩 쉼을 없애는 게 목적이다", () => {
  const turn = hook.slice(hook.indexOf("const runTurn"), hook.indexOf("const playBubbles"));
  assert.ok(turn.length > 0, "runTurn 블록을 찾지 못했다");
  assert.ok(!/applyChatPlaybackRate|CHAT_PLAYBACK_RATE/.test(turn), "턴 경로에 배속이 남아 있다");
  assert.ok(!/advanceGapMs|BUBBLE_GAP_MS/.test(turn), "턴 경로에 하드코딩 쉼이 남아 있다");
  // reveal은 타이머가 아니라 재생 위치가 정한다 — 소리와 글이 구조적으로 붙는 지점.
  assert.match(turn, /ontimeupdate/, "턴 경로의 reveal은 timeupdate가 몰아야 한다");
});
