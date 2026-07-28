/**
 * gamePlayTimeout.test.ts — "게임은 반드시 끝난다" 소스 가드.
 *
 * ## 왜 필요한가 (2026-07-26 감사 P0-7)
 * 셸에 play 단계 타임아웃이 없어 **24슬롯 중 23개가 무입력 시 무한**이었다.
 * `GameStage`의 setTimeout 3개는 각각 포털 전환(2000ms)·리플레이 노출(900ms)·
 * **클리어 후** 홀드(4400ms)였고, 어느 것도 플레이 자체를 제한하지 않았다.
 * 종료는 오직 엔진의 `isCleared`뿐인데 8엔진 중 7개는 아이의 입력 없이 절대 참이 되지 않는다:
 *
 *   dodge   `cleared >= DODGE_TARGET`   — 안 뛰면 오히려 `cleared`가 역행(HIT_PENALTY)
 *   rhythm  `steps >= 9`
 *   sparkle `popped >= 16`
 *   catch   `caught >= 16`
 *   leaf    `gathered >= 16`            — 8초마다 돌풍이 1 깎아 느린 아이는 손익분기 아래서 영구 정체
 *   echo    `lit >= 16`
 *   lure    `befriended >= 8`
 *   slide   `landed`                    — **유일하게** 자동 출발(LAUNCH_GRACE)+중력으로 자기 종료(≈9s)
 *
 * 무입력 시뮬레이션(180초 상한) 결과 slide를 뺀 7엔진 전부 **종료되지 않았다.**
 * 그동안 `pendingGameAnswerRef`가 물려 **이야기도 그 턴에서 함께 정지**했다 —
 * 탈출구는 부모가 「건너뛰기」를 찾는 것뿐이라 자율 플레이가 구조적으로 성립하지 않았다.
 *
 * ## 왜 소스 가드인가
 * 이 안전망은 순수 엔진이 아니라 **React 렌더 층**(GameStage)에 있어 엔진 유닛테스트 그물 밖이다.
 * 그리고 이 결함은 **게임 테스트 290건이 전부 통과하는 채로** 살아남았다 —
 * 방치 시나리오를 검증하는 테스트가 slide 하나뿐이었기 때문이다
 * (`rhythmEngine.test.ts`의 "안 누르면 페널티 없음"은 *"그래서 끝나는가"*를 묻지 않는다).
 * 그래서 "끝난다"는 계약 자체를 정적으로 고정한다.
 *
 * 선례: `gameActiveGate.test.ts`(active 게이트), `story-questions/index.order.test.ts`(TDZ 가드).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const dir = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(dir, "GameStage.tsx"), "utf8");

test("GameStage: 플레이 상한 상수가 있다", () => {
  assert.match(
    src,
    /const\s+PLAY_MAX_MS\s*=\s*[\d_]+/,
    "PLAY_MAX_MS가 없다 — 무입력 시 게임이 영원히 안 끝난다(P0-7 재발)",
  );
});

test("GameStage: 상한이 계약 범위(10초 초과 ~ 60초 이하) 안에 있다", () => {
  const m = src.match(/const\s+PLAY_MAX_MS\s*=\s*([\d_]+)/);
  assert.ok(m, "PLAY_MAX_MS 파싱 실패");
  const ms = Number(m[1].replace(/_/g, ""));

  // 하한: 유능한 플레이 실측이 대략 10~15초(dodge 11.9s 등) — 그보다 짧으면 잘하는 아이를 자른다
  assert.ok(ms > 10_000, `PLAY_MAX_MS=${ms}ms — 정상 플레이를 중간에 자른다`);
  // 상한: "무입력이어도 1분 안에는 끝난다"가 이 가드가 지키는 계약
  assert.ok(ms <= 60_000, `PLAY_MAX_MS=${ms}ms — 아이를 1분 넘게 붙잡아 둔다`);
});

test("GameStage: play 단계에서 상한 타이머가 걸리고 cleanup된다", () => {
  // phase가 play일 때만 무장 — portal/clear에 걸면 의식·축하를 잘라먹는다
  const idx = src.indexOf('if (phase !== "play") return;');
  assert.ok(idx > 0, "play 단계 가드가 없다");

  const block = src.slice(idx, idx + 400);
  assert.match(block, /setTimeout\(/, "play 단계에 타이머가 없다");
  assert.match(block, /PLAY_MAX_MS/, "play 타이머가 PLAY_MAX_MS를 쓰지 않는다");
  // 실패가 아니라 clear로 보낸다 — 아이는 축하를 보고 이야기로 돌아간다(ADR-0015 스테이크≠벌)
  assert.match(block, /setPhase\("clear"\)/, 'play 상한이 "clear"로 보내지 않는다 — 아이가 실패를 본다');
  assert.match(block, /clearTimeout/, "play 타이머 cleanup이 없다 — 복귀가 샌다");
});

test('GameStage: 상한이 "한 번 더"로 다시 태어난 판에도 새로 적용된다', () => {
  const idx = src.indexOf('if (phase !== "play") return;');
  const after = src.slice(idx, idx + 500);
  // 의존성에 runId가 있어야 재시작마다 자기 몫의 상한을 받는다
  assert.match(
    after,
    /\}, \[phase, runId\]\)/,
    "play 상한 effect가 runId를 의존하지 않는다 — 리플레이 판이 상한 없이 돈다",
  );
});
