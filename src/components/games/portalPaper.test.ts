/**
 * portalPaper.test.ts — "종이는 아이가 민 순간에 넘어간다" 가드.
 *
 * ## 왜 필요한가 (실제 사고 2026-08-24)
 * 편집장 판정: **"데스크탑은 깔끔한데 모바일은 버벅거리고 이상하다."**
 * 기기 분기 문제로 보였지만 아니었다 — 모바일 뷰포트에 CPU 4배 감속을 걸어도 프레임은
 * 안 끊겼다(중앙값 8.3ms · 118fps). 증상은 프레임이 아니라 **"멈춘 것처럼 느리다"**였고,
 * 브라우저 실측이 원인을 정확히 짚었다:
 *
 *   아이가 1,207ms에 문을 밀었다 →
 *     1,409ms 구멍 14% · 1,811ms 구멍 38%  (세계는 열리고 있다)
 *     그 내내 종이 op=1 · 완전히 평평        (그런데 종이가 그것을 덮고 있다)
 *
 * 종이 퇴장이 `releaseAt`과 무관한 **고정 2,000ms**였기 때문이다. 아이 눈에는
 * 밀어도 800ms 동안 아무 일도 안 일어난 것이고, **일찍 밀수록 손해**라 벌이기도 했다
 * (ADR-0015 스테이크≠벌).
 *
 * ## 이 가드가 지키는 것
 * 종이가 다시 고정 스케줄로 굳는 것. 굳으면 증상이 그대로 재발하는데, 그때도 겉보기는
 * "모바일이 이상하다"라서 **또 기기 분기를 의심하게 된다** — 그 오진까지가 이 사고의 비용이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  paperTurnStart,
  PAPER_COVER_MS,
  PAPER_TURN_MS,
  PORTAL_MS,
  PORTAL_POOL_MS,
  PORTAL_GATE_MS,
  PORTAL_SNAP_MS,
  snapSpreadStart,
} from "./portalTiming.ts";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f: string) => readFileSync(join(dir, f), "utf8");
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

test("아이가 민 시각에 종이가 넘어간다 — 고정 스케줄이 아니다", () => {
  // 대기 창 안의 모든 8분음표 격자에서, 종이는 그 시각에(또는 덮은 직후에) 넘어가야 한다
  for (let t = PORTAL_GATE_MS; t <= PORTAL_POOL_MS; t += PORTAL_SNAP_MS) {
    const start = paperTurnStart(t);
    assert.ok(
      start <= Math.max(PAPER_COVER_MS, t),
      `${t}ms에 밀었는데 종이가 ${start}ms에 넘어간다 — 그 사이가 "밀어도 안 변하는" 구간이다`,
    );
  }
  // 사고 재현값 그대로: 1,207ms 탭 → 격자 올림 1,250ms → 종이도 1,250ms
  const at = snapSpreadStart(1207);
  assert.equal(paperTurnStart(at), 1250, "실측 사고 시각에서 종이가 아직도 늦게 넘어간다");
});

test("종이 퇴장이 상수로 굳지 않았다 — 탭 시각이 다르면 결과가 다르다", () => {
  assert.notEqual(
    paperTurnStart(PORTAL_GATE_MS + PORTAL_SNAP_MS),
    paperTurnStart(PORTAL_POOL_MS),
    "이른 탭과 자동 열림의 종이 퇴장 시각이 같다 — 고정 스케줄로 되돌아갔다",
  );
});

test("자동 경로는 그대로다 — 안 누른 아이의 그림은 안 바뀐다", () => {
  // 자동 폴백은 pushDoor를 PORTAL_POOL_MS에 호출한다(GameStage). 옛 동작과 같아야 한다.
  assert.equal(paperTurnStart(PORTAL_POOL_MS), PORTAL_POOL_MS);
  assert.equal(paperTurnStart(null), PORTAL_POOL_MS, "아직 안 민 상태의 기본값이 자동 시각이 아니다");
});

test("덮기 전에는 안 넘어간다 — 반쯤 선 종이가 되돌아가지 않는다", () => {
  // 가장 이른 탭(PORTAL_GATE_MS)에도 종이는 다 덮은 뒤에 움직인다
  assert.equal(paperTurnStart(PORTAL_GATE_MS), PAPER_COVER_MS);
  assert.ok(
    PORTAL_GATE_MS < PAPER_COVER_MS,
    "대기 창이 종이가 덮는 시각보다 뒤다 — 이 하한이 무의미해졌으니 계약을 다시 본다",
  );
  // 그 대가(겹침)는 가장 이른 탭에서만, 그리고 200ms를 넘지 않는다
  assert.ok(
    PAPER_COVER_MS - PORTAL_GATE_MS <= 250,
    "가장 이른 탭의 겹침이 8분음표를 넘는다 — 다시 '밀어도 안 변한다'로 읽힌다",
  );
});

test("종이는 도착 전에 다 걷힌다 — 세계가 온전히 남는다", () => {
  const latest = paperTurnStart(PORTAL_POOL_MS) + PAPER_TURN_MS;
  assert.ok(
    latest <= PORTAL_MS,
    `종이가 ${latest}ms에 끝난다 — 도착(${PORTAL_MS}ms)을 넘으면 게임 위에 종이가 남는다`,
  );
});

test("배선 — GameStage가 실제로 이 값을 넘긴다 (producer만 있고 consumer 0건 방지)", () => {
  const stage = stripComments(read("GameStage.tsx"));
  assert.match(
    stage,
    /releaseAtMs=\{spreadAt\}/,
    "GameStage가 releaseAtMs를 안 넘긴다 — 종이는 아이의 탭을 영영 모른다(prop만 있고 배선 0건)",
  );
  const fx = stripComments(read("PortalVariantFx.tsx"));
  assert.match(fx, /paperTurnStart/, "PortalVariantFx가 계약 함수를 안 쓴다 — 시각이 두 곳으로 갈라졌다");
});

test("대기 창에 초대 신호가 있다 — 종이 판은 「고인 빛」을 끄기 때문", () => {
  // GameStage의 고인 빛은 `portalVariant !== "paper"` 게이트다. 그 판에서 유일한
  // "아이의 차례" 신호가 사라지므로, 종이는 자기 신호를 스스로 가져야 한다.
  const fx = stripComments(read("PortalVariantFx.tsx"));
  assert.match(fx, /paper-corner/, "종이 판에 대기 신호가 없다 — 아이는 밀 수 있다는 것을 모른다");
  const stage = stripComments(read("GameStage.tsx"));
  assert.match(
    stage,
    /portalVariant !== "paper" && poolLit/,
    "고인 빛의 paper 게이트가 사라졌다 — 빛과 종이가 같이 나면 두 문법이 겹쳐 둘 다 죽는다",
  );
});
