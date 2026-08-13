/**
 * firstTargetGrace.test.ts — "첫 성공을 선물한다"(C안) 계약.
 *
 * ## 무엇을 지키나 (편집장 승인 2026-08-13)
 * 아이 게임은 **설명이 아니라 성공으로 규칙을 가르친다.** 한 번 터뜨려 보면 "만지면 된다"가
 * 몸에 남고, 그 첫 한 번이 오기 전까지가 이탈 구간이다. 그래서 첫 성공 전까지만 목표물
 * 판정을 넉넉히 잡는다.
 *
 * ## 이 파일이 진짜로 막는 것
 * **위험물까지 같이 넓어지는 것.** 넓힌 반경으로 먹구름·바위를 더 쉽게 밟게 되면 선물이
 * 아니라 함정이다. 기존 계약 "성공은 관대하게, 실패는 정확하게"(hitGeometry)가 깨진다.
 * 이건 눈으로 검수해도 안 보인다 — 화면의 그림은 그대로이고 판정만 커지기 때문이다.
 *
 * ## 왜 "첫 실패 무벌"은 여기 없나
 * 이미 구조적으로 성립한다. 벌점 3곳이 전부 `Math.max(0, x - 1)`이라
 * (sparkle 먹구름 · echo 바위 · rhythm 미스) **진행이 0인 아이는 잃을 게 없다.**
 * 새로 코드를 넣을 이유가 없어서 안 넣었다(2026-08-13 확인).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FIRST_TARGET_GENEROSITY,
  TARGET_GENEROSITY,
  firstTargetRadius,
  graceRadius,
  targetRadius,
} from "./hitGeometry.ts";
import { CLOUD_R, SPARKLE_R, createSparkleState, popAt, sparkleAt } from "./sparkleEngine.ts";
import { HIT_R as CATCH_R, createCatchState, tapAt as catchTap } from "./catchEngine.ts";
import { HIT_R as ECHO_R, createEchoState, tapAt as echoTap } from "./echoEngine.ts";

test("첫 성공 전 반경 > 평소 반경 > 원래 반경 — 순서가 뒤집히면 선물이 아니다", () => {
  assert.ok(FIRST_TARGET_GENEROSITY > TARGET_GENEROSITY, "첫 목표 배수가 평소보다 작거나 같다");
  assert.ok(TARGET_GENEROSITY > 1, "평소 배수가 1 이하 — 종횡비 보정으로 판정이 줄어든 채다");
  assert.ok(firstTargetRadius(10) > targetRadius(10));
});

test("과하지 않다 — 화면을 뒤덮는 배수는 '겨눈 적 없는 목표물이 잡힌다'가 된다", () => {
  assert.ok(FIRST_TARGET_GENEROSITY <= 2, `배수 ${FIRST_TARGET_GENEROSITY} — 2배가 넘으면 조준이 무의미해진다`);
});

test("graceRadius: 성공 0에서만 넉넉하고, 한 번이라도 성공하면 평소로 돌아온다", () => {
  assert.equal(graceRadius(10, 0), firstTargetRadius(10));
  assert.equal(graceRadius(10, 1), targetRadius(10));
  assert.equal(graceRadius(10, 9), targetRadius(10));
});

test("sparkle: 평소 반경 밖·첫 목표 반경 안의 탭이 **첫 판에만** 터진다", () => {
  // ⚠️ 반짝이 하나만 남겨 격리한다 — 기본 6개가 튀어다녀 **옆 반짝이가 더 가까울 수 있다**.
  //    그러면 반경이 아니라 배치를 재는 테스트가 된다.
  const base = createSparkleState();
  const s = { ...base, sparkles: [base.sparkles[0]], clouds: [] };
  const sp = s.sparkles.find((x) => !x.popped)!;
  // 두 반경 사이의 거리로 겨눈다(가로로만 띄워 aspect 영향 배제)
  const gap = (targetRadius(SPARKLE_R) + firstTargetRadius(SPARKLE_R)) / 2;
  assert.ok(gap > targetRadius(SPARKLE_R) && gap < firstTargetRadius(SPARKLE_R), "테스트 좌표가 두 반경 사이가 아니다");

  assert.equal(sparkleAt(s, sp.x + gap, sp.y), sp.id, "첫 판인데 넉넉한 반경이 안 먹었다");
  const after = popAt(s, sp.x + gap, sp.y);
  assert.equal(after.popped, 1, "판정(popAt)이 조회(sparkleAt)와 어긋난다 — 잡히는데 안 터진다");

  // 한 번 성공한 뒤 같은 거리는 빗나가야 한다
  assert.equal(sparkleAt(after, sp.x + gap, sp.y), null, "성공 후에도 넉넉한 반경이 남아 있다");
});

test("sparkle: **먹구름은 절대 안 넓어진다** — 선물이 함정이 되면 안 된다", () => {
  const s = createSparkleState();
  const c = s.clouds[0];
  // 원래 위험물 반경 밖, 넓힌 목표 반경 안쪽 거리
  const gap = CLOUD_R + 0.5;
  assert.ok(gap < firstTargetRadius(SPARKLE_R), "테스트 거리가 넓힌 목표 반경 밖 — 대조가 성립 안 함");
  const after = popAt(s, c.x + gap, c.y);
  assert.equal(after.justZapped.length, 0, "첫 판 여유가 먹구름 판정까지 넓혔다 — 보이지 않는 벌칙 구역");
});

test("catch: 첫 물건만 넉넉하고, 잡은 뒤엔 평소 반경", () => {
  // ⚠️ 물건을 하나만 남겨 격리한다 — 기본 상태는 5개가 떠 있어 **옆 물건이 판정을 가로챈다**
  //    (반경 밖을 겨눴는데 다른 물건이 반경 안이라 잡히면 이 테스트는 아무것도 증명하지 못한다).
  const base = createCatchState();
  const s = { ...base, items: [base.items[0]] };
  const it = s.items[0];
  const gap = (targetRadius(CATCH_R) + firstTargetRadius(CATCH_R)) / 2;

  const first = catchTap(s, it.x + gap, it.y);
  assert.equal(first.caught, 1, "첫 판인데 넉넉한 반경이 안 먹었다");

  // 같은 거리를 성공 이후 상태에서 다시 — 이번엔 빗나가야 한다.
  //   보충으로 들어온 새 물건이 끼지 않도록 여기서도 한 개만 남긴다.
  const after = { ...first, items: [{ ...it, id: 999 }] };
  const second = catchTap(after, it.x + gap, it.y);
  assert.equal(second.caught, first.caught, "성공 후에도 넉넉한 반경이 남아 있다");
});

test("echo: 첫 발광석만 넉넉하다 — 순서 규칙(바위가 더 가까우면 진다)은 그대로", () => {
  // ⚠️ 바위를 비워 격리한다 — echo는 "바위보다 가까울 것"이 조건이라, 흩어진 바위가
  //    우연히 더 가까우면 반경과 무관하게 실패한다(그건 이 테스트가 볼 축이 아니다).
  const base = createEchoState();
  const s = { ...base, decoys: [] };
  const stone = s.stones[0];
  const gap = (targetRadius(ECHO_R) + firstTargetRadius(ECHO_R)) / 2;

  const lit = echoTap(s, stone.x + gap, stone.y);
  assert.equal(lit.lit, 1, "첫 판인데 넉넉한 반경이 안 먹었다");

  // 한 번 켠 뒤 같은 거리는 빗나가야 한다(다음 돌 기준으로 다시 잰다)
  const next = lit.stones[lit.lit];
  const again = echoTap(lit, next.x + gap, next.y);
  assert.equal(again.lit, lit.lit, "성공 후에도 넉넉한 반경이 남아 있다");
});

test("echo: **바위는 절대 안 넓어진다** — 선물이 함정이 되면 안 된다", () => {
  const base = createEchoState();
  // 발광석을 비워 "바위만" 본다 — 돌이 이기면 바위 판정을 관측할 수 없다
  const s = { ...base, stones: [] };
  const d = s.decoys[0];
  const outside = echoTap(s, d.x + ECHO_R + 0.5, d.y);
  assert.equal(outside.justZapped.length, 0, "첫 판 여유가 바위 판정까지 넓혔다 — 보이지 않는 벌칙 구역");
  // 대조: 원래 반경 안이면 여전히 걸린다(가드가 '아무것도 안 걸린다'로 통과하지 않게)
  const inside = echoTap(s, d.x + ECHO_R - 0.5, d.y);
  assert.equal(inside.justZapped.length, 1, "바위 판정 자체가 죽었다 — 스테이크가 사라졌다");
});
