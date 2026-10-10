import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [ADR-0053 §2.5 · S11] 게이트 배선 — **벽 판정의 입력**을 소스로 잠근다.
 *
 * 이 브랜치에서 가장 조용하게 틀릴 수 있는 곳이 여기다. `wallLifted`에 프런트 플래그를
 * 그냥 꽂아도 화면은 멀쩡히 돌고 테스트도 대부분 통과한다 — 다만 「프런트 ON + Edge 미설정」
 * 조합에서 **Q5~Q10이 무인증·무료**로 열릴 뿐이고, 그건 배포 뒤에야 드러난다.
 */

/* [2026-10-10 별 퀘스트] 랜딩 시작 로직은 `HomePage`에서 `useStoryStart` 훅으로 옮겨졌다(랜딩과 `/quest`가 같이 쓴다). */
const FILES = ["src/App.tsx", "src/hooks/useStoryStart.ts"] as const;

for (const f of FILES) {
  const src = readFileSync(f, "utf8");

  test(`${f}: 벽 판정이 isWallLifted를 거친다`, () => {
    assert.match(src, /wallLifted:\s*isWallLifted\(\{/);
  });

  test(`🔴 ${f}: 프런트 플래그를 게이트에 직접 꽂지 않는다 (S11)`, () => {
    assert.doesNotMatch(src, /wallLifted:\s*isChatPaywallCopyEnabled\(\)/);
    assert.doesNotMatch(src, /wallLifted:\s*true/);
  });

  test(`${f}: 서버 확인값을 읽는다`, () => {
    assert.match(src, /serverGateOn:\s*readServerGateOn\(\)/);
  });
}

test("🔴 랜딩 warmup(useStoryStart)이 게이트 상태를 받아 기억한다 — 안 받으면 벽이 영영 유지된다", () => {
  // fail-closed라 사고는 아니지만 **기능이 조용히 안 켜진다.** 그 원인을 찾는 값이 이 줄보다 크다.
  const src = readFileSync("src/hooks/useStoryStart.ts", "utf8");
  assert.match(src, /rememberServerGateOn\(readGateFromResponse\(/);
});

test("🔴 chat_gate_blocked는 게이트가 실제로 막았을 때만 쏜다", () => {
  // 벽이 걷힌 뒤에도 이 이벤트가 오르면 「게이트 비용」 지표가 거짓말을 한다.
  const src = readFileSync("src/hooks/useStoryStart.ts", "utf8");
  assert.match(src, /gate === 'login'\)\s*\{[\s\S]{0,300}chat_gate_blocked/);
});
