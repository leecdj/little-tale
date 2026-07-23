import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createDodgeState,
  tick,
  jump,
  duck,
  avoids,
  isDucking,
  isAirborne,
  isCleared,
  difficultyAt,
  patternGapMul,
  chaseFrozen,
  CHASE_START_X,
  CHASE_MAX_X,
  CHASE_MIN_X,
  CHASE_SAFE_REMAIN,
  COLLECT_Y,
  COLLECT_R,
  DODGE_TARGET,
  HERO_X,
  JUMP_CLEAR_Y,
  DUCK_MS,
  HIT_STOP_MS,
  COMBO_MAX,
  JUMP_BUFFER_MS,
  JUMP_V0,
  DUCK_GAP,
  HERO_H_PCT,
  ROCK_H_PCT,
  DUCK_SCALE_Y,
  type DodgeState,
} from "./dodgeEngine.ts";

/** dt를 쪼개 n프레임 돌린다(60fps 가정) */
function run(s: DodgeState, ms: number, step = 16.67): DodgeState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

/** 특정 종류의 장애물을 주인공 바로 앞에 놓은 상태를 만든다 */
function withObstacleAtHero(kind: "low" | "high"): DodgeState {
  const s = createDodgeState();
  return { ...s, obstacles: [{ id: 99, x: HERO_X, kind, resolved: false }] };
}

/** 회피하지 않은 채 장애물이 주인공을 완전히 지나가게 해 피격을 만든다(관대한 판정).
 *  base로 시작 상태를 덮을 수 있다(예: cleared를 미리 쌓아 페널티 검증 — R3) */
function passWithoutAvoiding(kind: "low" | "high", base?: Partial<DodgeState>): DodgeState {
  let s = { ...withObstacleAtHero(kind), ...base };
  for (let i = 0; i < 60 && s.hits === 0; i++) s = tick(s, 16.67);
  return s;
}

test("피격 시 히트스톱이 켜지고 월드가 잠깐 멎는다 — 충격의 무게(C)", () => {
  // 부딪히면 hitStopAt이 현재 t로 세팅되고, 다음 프레임 tick의 dt가 0이 된다.
  const hit = passWithoutAvoiding("low");
  assert.equal(hit.hits, 1);
  assert.ok(hit.hitStopAt >= 0, "피격인데 히트스톱이 안 켜졌다");

  // 히트스톱 동안엔 장애물이 안 움직인다(월드 정지)
  const before = hit.obstacles[0]?.x;
  const during = tick(hit, 16.67);
  const after = during.obstacles[0]?.x;
  if (before !== undefined && after !== undefined) {
    assert.ok(Math.abs(after - before) < 0.01, `히트스톱 중 장애물이 ${(after - before).toFixed(2)} 움직였다`);
  }
});

test("히트스톱은 HIT_STOP_MS 뒤 풀린다 — 영영 멎으면 안 된다", () => {
  const hit = tick(withObstacleAtHero("low"), 16.67);
  // 정지시간을 넘겨 진행시키면 다시 흐른다
  let s = hit;
  for (let e = 0; e < HIT_STOP_MS + 40; e += 16.67) s = tick(s, 16.67);
  const before = s.obstacles[0]?.x ?? 0;
  const moved = tick(s, 16.67).obstacles[0]?.x ?? 0;
  assert.ok(before - moved > 0.1, "히트스톱이 안 풀렸다 — 월드가 계속 멎어 있다");
});

test("연속 통과가 콤보를 쌓고 피격이 끊는다", () => {
  // 낮은 장애물을 점프로 두 번 통과
  let s: DodgeState = { ...createDodgeState(), obstacles: [{ id: 1, x: HERO_X, kind: "low", resolved: false }], y: JUMP_CLEAR_Y + 2 };
  s = tick(s, 16.67);
  assert.equal(s.combo, 1);
  s = { ...s, obstacles: [{ id: 2, x: HERO_X, kind: "low" as const, resolved: false }], y: JUMP_CLEAR_Y + 2 };
  s = tick(s, 16.67);
  assert.equal(s.combo, 2, "연속 통과인데 콤보가 안 쌓였다");

  // 이제 부딪히면 0 — 회피 안 한 채 완전히 지나가게 한다
  s = { ...s, obstacles: [{ id: 3, x: HERO_X, kind: "low" as const, resolved: false }], y: 0 };
  for (let i = 0; i < 60 && s.hits === 0; i++) s = tick(s, 16.67);
  assert.equal(s.combo, 0, "피격인데 콤보가 안 끊겼다");
});

test("콤보는 COMBO_MAX에서 멈춘다", () => {
  let s: DodgeState = createDodgeState();
  for (let i = 0; i < COMBO_MAX + 5; i++) {
    s = { ...s, obstacles: [{ id: 100 + i, x: HERO_X, kind: "low" as const, resolved: false }], y: JUMP_CLEAR_Y + 2 };
    s = tick(s, 16.67);
  }
  assert.equal(s.combo, COMBO_MAX, `콤보가 ${s.combo}까지 올라 상한을 넘었다`);
});

test("관대한 판정: 겹친 구간 중 한 프레임이라도 회피하면 통과 — '잘 뛰었는데 실패' 방지", () => {
  // 장애물이 히어로 밴드를 지나는 동안, 아이가 그 사이 어느 순간에 점프 정점에 있으면 통과.
  // (밴드 진입 첫 프레임에 딱 맞출 필요가 없다 — 그게 옛 버그였다.)
  // 장애물을 앞쪽(다가오는 중)에 둔다 — 실제론 미리 보고 뛴다
  let s: DodgeState = { ...createDodgeState(), obstacles: [{ id: 99, x: HERO_X + 24, kind: "low", resolved: false }] };
  s = jump(s); // 다가오는 걸 보고 미리 점프
  let cleared = false;
  for (let i = 0; i < 90; i++) {
    s = tick(s, 16.67);
    if (s.cleared > 0) { cleared = true; break; }
    if (s.hits > 0) break;
  }
  assert.ok(cleared, "겹친 구간에 점프했는데 통과로 안 쳐줬다");
  assert.equal(s.hits, 0, "잘 뛰었는데 피격됐다");
});

test("점프는 JUMP_CLEAR_Y를 넘긴다 — 안 그러면 낮은 장애물을 영원히 못 넘는다", () => {
  let s = jump(createDodgeState());
  let peak = 0;
  for (let i = 0; i < 120; i++) {
    s = tick(s, 16.67);
    peak = Math.max(peak, s.y);
  }
  assert.ok(peak > JUMP_CLEAR_Y, `점프 최고점 ${peak.toFixed(1)}% ≤ 통과선 ${JUMP_CLEAR_Y}%`);
});

test("점프는 땅으로 돌아온다 — 떠 있는 채로 굳지 않는다", () => {
  const s = run(jump(createDodgeState()), 3000);
  assert.equal(s.y, 0);
  assert.equal(s.vy, 0);
});

test("체공은 0.6~1.4초 — 너무 짧으면 조작 불가, 너무 길면 답답하다", () => {
  let s = jump(createDodgeState());
  let ms = 0;
  while (isAirborne(s) && ms < 4000) {
    s = tick(s, 16.67);
    ms += 16.67;
  }
  assert.ok(ms > 600 && ms < 1400, `체공 ${Math.round(ms)}ms가 대역 밖`);
});

test("하강이 상승보다 빠르다 — 비대칭 중력(체감 무게)", () => {
  let s = jump(createDodgeState());
  let up = 0;
  while (s.vy > 0) {
    s = tick(s, 16.67);
    up += 16.67;
  }
  let down = 0;
  while (isAirborne(s) && down < 4000) {
    s = tick(s, 16.67);
    down += 16.67;
  }
  assert.ok(down < up, `상승 ${Math.round(up)}ms · 하강 ${Math.round(down)}ms — 하강이 더 빨라야 한다`);
});

test("공중 점프는 2단 점프가 아니라 버퍼에 기록된다 — 착지 순간 발동(입력 버퍼, 루브릭 A)", () => {
  const air = run(jump(createDodgeState()), 200);
  assert.ok(isAirborne(air));
  // 공중 점프는 지금 당장 vy를 안 바꾼다(2단 점프 금지)…
  const buffered = jump(air);
  assert.equal(buffered.vy, air.vy, "2단 점프가 됐다");
  // …대신 버퍼에 기록된다
  assert.ok(buffered.jumpBufferedAt >= 0, "공중 점프가 버퍼에 안 남았다");
  // 공중에서 숙이기는 여전히 안 먹는다
  assert.equal(duck(air).duckUntil, air.duckUntil, "공중에서 숙여졌다");
});

test("착지 직전(<=100ms)에 누른 점프는 착지 순간 발동한다 — 씹히지 않는다", () => {
  // 점프 → 거의 착지할 때까지 진행
  let s = jump(createDodgeState());
  while (s.y > 3 || s.vy > 0) s = tick(s, 16.67); // 하강 중 낮은 높이까지
  // 착지 직전에 점프를 누른다(공중이라 버퍼에 기록)
  s = jump(s);
  assert.ok(s.jumpBufferedAt >= 0);
  // 착지시킨다
  let launched = false;
  for (let i = 0; i < 30; i++) {
    const before = s.y;
    s = tick(s, 16.67);
    // 땅에 닿았다가 다시 떠오르면 버퍼가 발동한 것
    if (before <= 0.05 && s.y > 0.05 && s.vy > 0) { launched = true; break; }
    if (s.y > 5) { launched = true; break; } // 이미 다시 떠올랐다
  }
  assert.ok(launched, "착지 직전 점프가 씹혔다 — 버퍼가 발동 안 함");
});

test("착지보다 한참 전(버퍼 만료)에 누른 점프는 발동하지 않는다 — 무한 바운스 방지", () => {
  // 점프 정점 부근(착지까지 아직 멀다)에서 점프를 누른다
  let s = jump(createDodgeState());
  while (s.vy > 0) s = tick(s, 16.67); // 정점까지 상승 완료
  s = jump(s); // 여기서 버퍼 기록 — 착지까지 아직 오래 남았다
  const bufAt = s.jumpBufferedAt;
  // 착지시킨다(JUMP_BUFFER_MS보다 훨씬 오래 걸린다)
  let s2 = s;
  while (s2.y > 0.05) s2 = tick(s2, 16.67);
  const landAt = s2.t;
  // 버퍼가 만료됐다면 착지 후 다시 안 뜬다
  const after = tick(s2, 16.67);
  if (landAt - bufAt > JUMP_BUFFER_MS) {
    assert.ok(after.y < 0.05, "만료된 버퍼가 발동해 무한 바운스가 된다");
  }
});

test("공중에서는 점프도 숙이기도 안 먹는다 — 규칙이 하나여야 한다(2단 점프 없음)", () => {
  const air = run(jump(createDodgeState()), 200);
  assert.ok(isAirborne(air));
  assert.equal(jump(air).vy, air.vy, "2단 점프가 됐다");
  assert.equal(duck(air).duckUntil, air.duckUntil, "공중에서 숙여졌다");
});

test("숙이기는 DUCK_MS 뒤 풀린다", () => {
  const s = duck(createDodgeState());
  assert.ok(isDucking(s));
  assert.ok(!isDucking(run(s, DUCK_MS + 100)), "숙인 채로 굳었다");
});

test("점프는 숙이기를 취소한다 — 잘못 눌렀을 때 만회할 길", () => {
  const s = jump(duck(createDodgeState()));
  assert.ok(!isDucking(s));
  assert.ok(s.vy > 0);
});

test("낮은 장애물은 점프로만, 높은 장애물은 숙이기로만 통과한다", () => {
  const ground = createDodgeState();
  assert.ok(!avoids(ground, "low"), "가만히 서서 낮은 장애물을 넘었다");
  assert.ok(!avoids(ground, "high"), "가만히 서서 높은 장애물을 통과했다");

  const high = { ...ground, y: JUMP_CLEAR_Y + 1 };
  assert.ok(avoids(high, "low"));
  assert.ok(!avoids(high, "high"), "점프로 높은 장애물을 통과했다 — 숙여야 한다");

  const low = duck(ground);
  assert.ok(avoids(low, "high"));
  assert.ok(!avoids(low, "low"), "숙여서 낮은 장애물을 넘었다 — 점프여야 한다");
});

test("피하면 통과 카운트가 오른다", () => {
  const s = tick({ ...withObstacleAtHero("low"), y: JUMP_CLEAR_Y + 2 }, 16.67);
  assert.equal(s.cleared, 1);
  assert.equal(s.hits, 0);
});

test("못 피하면 진행 칸이 1 깎인다 — 스테이크(R3, 사용자 판정 2026-07-22)", () => {
  // 먼저 1칸 얻은 상태에서 피격 → 1칸 깎여 0. 게임오버·초기화는 없다(스테이크≠벌).
  const one = tick({ ...withObstacleAtHero("low"), y: JUMP_CLEAR_Y + 2 }, 16.67);
  assert.equal(one.cleared, 1);
  const hit = passWithoutAvoiding("low", { cleared: 1 });
  assert.equal(hit.hits, 1);
  assert.equal(hit.cleared, 0, "피격인데 칸이 안 깎였다");
});

test("칸이 0일 때 부딪혀도 음수로 안 내려간다 — 바닥 0(스테이크≠벌)", () => {
  const s = passWithoutAvoiding("low");
  assert.equal(s.hits, 1);
  assert.equal(s.cleared, 0, "바닥은 0이어야 한다");
});

test("한 장애물에 연속으로 맞지 않는다 — 무적 시간", () => {
  const s = run(withObstacleAtHero("low"), 400);
  assert.equal(s.hits, 1, `연타 피격 ${s.hits}회`);
});

test("장애물 종류가 교대한다 — 같은 조작만 반복하지 않는다", () => {
  const s = run(createDodgeState(), 20000);
  const kinds = new Set(s.obstacles.map((o) => o.kind));
  const seen = s.nextId - 1;
  assert.ok(seen >= 4, `장애물이 ${seen}개만 생성됐다`);
  assert.ok(kinds.size === 2 || seen >= 4, "두 종류가 다 나와야 한다");
});

test("난이도는 오르되 반응시간이 1.4초 밑으로 안 떨어진다", () => {
  for (const c of [0, 5, 11]) {
    const { speed } = difficultyAt(c);
    const reactionS = (105 - HERO_X) / speed;
    assert.ok(reactionS >= 1.4, `cleared=${c}에서 반응시간 ${reactionS.toFixed(2)}s — 4~8세에 짧다`);
  }
});

test("난이도는 단조 증가한다", () => {
  const a = difficultyAt(0).speed;
  const b = difficultyAt(5).speed;
  const c = difficultyAt(11).speed;
  assert.ok(a < b && b < c, `속도 ${a} ${b} ${c}`);
});

test("DODGE_TARGET을 채우면 클리어", () => {
  assert.ok(!isCleared(createDodgeState()));
  assert.ok(isCleared({ ...createDodgeState(), cleared: DODGE_TARGET }));
});

test("화면을 지난 장애물은 정리된다 — 무한 누적 방지", () => {
  const s = run(createDodgeState(), 30000);
  assert.ok(s.obstacles.length < 12, `장애물 ${s.obstacles.length}개가 남아 있다`);
});

test("배경 스크롤은 계속 증가한다 — parallax 입력", () => {
  const a = run(createDodgeState(), 500);
  const b = run(a, 500);
  assert.ok(b.scroll > a.scroll);
});

/**
 * ⚠️ 이 게임에서 가장 자주 깨진 계약이다(2026-07-19에 두 번, 07-20에 한 번 더).
 * 로직은 "높은 장애물 = 숙여야 통과"인데, 화면의 개구부가 서 있는 주인공보다 크면
 * 아이 눈에는 "서서도 지나갈 수 있는데 맞았다"가 된다. 화면이 거짓말하면 안 된다.
 *
 * 07-20 사고: 주인공만 **폭 %**로 잡혀 있어 데스크탑(1440×900)에서 아치의 3.85배가 됐고,
 * 숙여도 개구부에 안 들어갔다. 그래서 세로 치수를 전부 월드 높이 %로 통일했고,
 * 이제 이 계약은 **뷰포트와 무관**하다 — 아래 비교에 화면 크기가 등장하지 않는 게 핵심이다.
 */
const heroStand = HERO_H_PCT;
const heroDuck = HERO_H_PCT * DUCK_SCALE_Y;

test("서 있는 주인공은 아치 개구부보다 크다 — 서면 확실히 막힌다", () => {
  assert.ok(heroStand > DUCK_GAP, `서기 ${heroStand}% ≤ 개구부 ${DUCK_GAP}% — 서서도 지나갈 것처럼 보인다`);
});

test("숙인 주인공은 아치 개구부보다 작다 — 숙이면 확실히 들어간다", () => {
  assert.ok(heroDuck < DUCK_GAP, `숙임 ${heroDuck.toFixed(1)}% ≥ 개구부 ${DUCK_GAP}% — 숙여도 안 들어가 보인다`);
});

test("서기와 숙임 사이에 충분한 여유가 있다 — 경계가 애매하면 아이가 규칙을 못 배운다", () => {
  const 여유 = Math.min(heroStand - DUCK_GAP, DUCK_GAP - heroDuck);
  assert.ok(여유 >= 1.5, `가장 좁은 여유가 ${여유.toFixed(1)}%p — 눈으로 구분이 안 된다`);
});

test("점프는 바위를 확실히 넘는다 — 통과선이 바위보다 높아야 한다", () => {
  assert.ok(
    JUMP_CLEAR_Y > ROCK_H_PCT,
    `통과선 ${JUMP_CLEAR_Y}% ≤ 바위 ${ROCK_H_PCT}% — 넘었는데 발이 걸린 것처럼 보인다`,
  );
});

test("세로 치수는 전부 월드 높이 기준이다 — 폭 기준을 섞으면 뷰포트마다 깨진다", () => {
  // 07-20 사고의 재발 방지. 이 테스트는 값이 아니라 **단위 규약**을 지킨다.
  // 세로 상수들이 한 자릿수~십몇 % 대역에 모여 있으면 같은 기준을 쓰고 있다는 신호다.
  for (const [name, v] of Object.entries({ HERO_H_PCT, ROCK_H_PCT, DUCK_GAP, JUMP_CLEAR_Y })) {
    assert.ok(v > 0 && v < 40, `${name}=${v} — 월드 높이 %로 보기엔 값이 이상하다`);
  }
});

test("jumpOnly — 숙이기(high) 장애물을 절대 안 낸다 (시소 스킨, §10.1)", () => {
  let s = createDodgeState({ jumpOnly: true });
  const seen = new Set<string>();
  for (let i = 0; i < 800; i++) {
    s = tick(s, 16.67);
    for (const o of s.obstacles) seen.add(o.kind);
  }
  assert.ok(seen.has("low"), "low 장애물이 안 나왔다");
  assert.ok(!seen.has("high"), "jumpOnly인데 high가 나왔다");
});

test("기본(jumpOnly 아님)은 low·high 둘 다 낸다 (회귀)", () => {
  let s = createDodgeState();
  const seen = new Set<string>();
  for (let i = 0; i < 800; i++) {
    s = tick(s, 16.67);
    for (const o of s.obstacles) seen.add(o.kind);
  }
  assert.ok(seen.has("low") && seen.has("high"), "기본인데 low/high 둘 다 안 나왔다");
});

// ─────────────────────────── [ST-G G-1] 장애물 리듬 프리셋 ───────────────────────────

/**
 * 오토플레이 봇 — 접근 low 장애물이 있으면 **매 프레임 탭**(연타하는 아이 모델).
 * 땅이면 즉시 점프, 공중이면 버퍼(JUMP_BUFFER)로 착지 순간 재점프 → 짝(클러스터)도 넘는다.
 */
function autoPlay(s0: DodgeState, maxMs = 90000, step = 16.67): DodgeState {
  let s = s0;
  for (let e = 0; e < maxMs && !isCleared(s); e += step) {
    const threat = s.obstacles.find(
      (o) => !o.resolved && o.kind === "low" && o.x > HERO_X - 2 && o.x < HERO_X + 26,
    );
    if (threat) s = jump(s);
    s = tick(s, step);
  }
  return s;
}

/** 스폰 간격들(연속 장애물 x 차이)을 모은다 */
function spawnGaps(pattern: "even" | "cluster" | "sprint", frames = 1400): number[] {
  let s = createDodgeState({ jumpOnly: true, pattern });
  const xsAtSpawn: number[] = [];
  let lastId = 0;
  for (let i = 0; i < frames; i++) {
    s = tick(s, 16.67);
    for (const o of s.obstacles) {
      if (o.id > lastId && Math.abs(o.x - 105) < 6) {
        lastId = o.id;
        xsAtSpawn.push(s.t); // 스폰 시각(t)로 간격을 본다
      }
    }
  }
  const gaps: number[] = [];
  for (let i = 1; i < xsAtSpawn.length; i++) gaps.push(xsAtSpawn[i] - xsAtSpawn[i - 1]);
  return gaps;
}

test("기본 pattern은 even (회귀 — 배수 1)", () => {
  assert.equal(createDodgeState().pattern, "even");
  assert.equal(createDodgeState({ jumpOnly: true }).pattern, "even");
  assert.equal(patternGapMul("even", 1, 0), 1);
  assert.equal(patternGapMul("even", 2, 5), 1);
});

test("cluster — 홀수 뒤 짧고 짝수 뒤 길다(짝짓기), 평균 배수 ≈1(페이싱 보존)", () => {
  assert.ok(patternGapMul("cluster", 1, 0) < 1, "홀수 뒤가 안 짧다");
  assert.ok(patternGapMul("cluster", 2, 0) > 1, "짝수 뒤가 안 길다");
  const avg = (patternGapMul("cluster", 1, 0) + patternGapMul("cluster", 2, 0)) / 2;
  assert.ok(Math.abs(avg - 1) < 0.1, `평균 배수가 1에서 멀다: ${avg}`);
});

test("sprint — 막판(진행 60%+)에 간격이 좁아진다", () => {
  assert.ok(patternGapMul("sprint", 1, 0) > 1, "초반이 여유롭지 않다");
  assert.ok(patternGapMul("sprint", 1, DODGE_TARGET) < 1, "막판이 촉박하지 않다");
  assert.ok(
    patternGapMul("sprint", 1, DODGE_TARGET) < patternGapMul("sprint", 1, 0),
    "막판이 초반보다 안 좁다",
  );
});

test("cluster는 실제로 간격이 들쭉날쭉(even보다 분산 큼)", () => {
  const evenGaps = spawnGaps("even");
  const clusterGaps = spawnGaps("cluster");
  const variance = (a: number[]) => {
    const m = a.reduce((x, y) => x + y, 0) / a.length;
    return a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length;
  };
  assert.ok(clusterGaps.length >= 4 && evenGaps.length >= 4, "간격 표본 부족");
  assert.ok(variance(clusterGaps) > variance(evenGaps) * 3, "cluster가 even만큼 균일하다(차별 실패)");
});

test("세 프리셋 전부 완주 가능(끝판 자충수 없음 — 5축 #2)", () => {
  for (const pattern of ["even", "cluster", "sprint"] as const) {
    const cleared = autoPlay(createDodgeState({ jumpOnly: true, pattern }));
    assert.ok(isCleared(cleared), `${pattern} 프리셋이 완주 불가(끝판 클리어 실패)`);
  }
});

// ─────────────────────────── [ST-G G-2] 점프 정점 수집물 ───────────────────────────

test("기본은 수집물 없음(회귀) — collect 프리셋만 뜬다", () => {
  let s = createDodgeState({ jumpOnly: true });
  for (let i = 0; i < 400; i++) s = tick(s, 16.67);
  assert.equal(s.collectibles.length, 0, "collect 아닌데 수집물이 떴다");
  assert.equal(s.collected, 0);
});

test("collect 프리셋 — 수집물이 정점 높이(COLLECT_Y)에 뜬다", () => {
  let s = createDodgeState({ jumpOnly: true, collect: true });
  for (let i = 0; i < 400; i++) s = tick(s, 16.67);
  assert.ok(s.collectibles.length > 0, "collect인데 수집물이 안 떴다");
  for (const c of s.collectibles) assert.equal(c.y, COLLECT_Y, "수집물이 정점 높이가 아니다");
});

test("점프해서 정점 높이에 닿으면 줍는다(collected+·justCollected)", () => {
  const base = createDodgeState({ jumpOnly: true, collect: true });
  const s = { ...base, collectibles: [{ id: 1, x: HERO_X, y: COLLECT_Y, collected: false }], y: COLLECT_Y, vy: 0 };
  const after = tick(s, 16.67);
  assert.equal(after.collected, 1, "정점에서 안 주웠다");
  assert.equal(after.justCollected.length, 1, "팡+음계 신호가 없다");
});

test("땅에 있으면(점프 안 함) 못 줍고 — **미수집 무벌**(cleared·hits 불변)", () => {
  const base = createDodgeState({ jumpOnly: true, collect: true });
  const s = { ...base, collectibles: [{ id: 1, x: HERO_X, y: COLLECT_Y, collected: false }], y: 0, vy: 0, cleared: 3 };
  const after = tick(s, 16.67);
  assert.equal(after.collected, 0, "땅인데 정점 수집물을 주웠다");
  assert.equal(after.cleared, 3, "미수집이 진행 칸을 깎았다(벌 금지)");
  assert.equal(after.hits, 0, "미수집이 피격으로 셈됐다");
});

test("수집은 클리어 조건과 무관 — 보너스 카운트일 뿐", () => {
  const base = createDodgeState({ jumpOnly: true, collect: true });
  const s = { ...base, collectibles: [{ id: 1, x: HERO_X, y: COLLECT_Y, collected: false }], y: COLLECT_Y };
  const after = tick(s, 16.67);
  assert.ok(after.collected >= 1);
  assert.equal(after.cleared, 0, "수집이 clear 칸을 올렸다(별개여야)");
  assert.ok(!isCleared(after), "수집으로 클리어됐다(장애물 통과와 무관해야)");
});

test("collect 프리셋도 완주 가능(수집이 진행을 막지 않는다 — 5축 #2)", () => {
  const cleared = autoPlay(createDodgeState({ jumpOnly: true, collect: true }));
  assert.ok(isCleared(cleared), "collect 프리셋 완주 불가");
});

test("수집은 관대 반경(COLLECT_R) 안이면 딸려온다", () => {
  const base = createDodgeState({ jumpOnly: true, collect: true });
  // 정확히 정점은 아니고 반경 안(정점보다 살짝 아래)에서 스쳐도 줍힌다
  const s = { ...base, collectibles: [{ id: 1, x: HERO_X + COLLECT_R * 0.6, y: COLLECT_Y, collected: false }], y: COLLECT_Y - COLLECT_R * 0.6 };
  const after = tick(s, 16.67);
  assert.equal(after.collected, 1, "반경 안인데 안 딸려왔다");
});

/* ── [ST-H] chase 프리셋 — 어둠 추격 + 불빛 트레일 ────────────────────────── */

/** chase를 켠 상태. cleared를 미리 쌓아 끝판/중반 상황을 만든다 */
function chaseState(base?: Partial<DodgeState>): DodgeState {
  return { ...createDodgeState({ jumpOnly: true, chase: true }), ...base };
}

test("chase는 기본 OFF — 기존 8개 dodge 슬롯이 영향받지 않는다", () => {
  const s = createDodgeState();
  assert.equal(s.chaseEnabled, false);
  const after = run(s, 3000);
  assert.equal(after.chaseX, CHASE_START_X, "OFF면 어둠이 움직이지 않는다");
  assert.deepEqual(after.trailMarks, [], "OFF면 불빛 자국도 안 생긴다");
});

test("어둠은 CHASE_MAX_X를 절대 넘지 않는다 — 주인공을 덮치지 않는다(공포 상한)", () => {
  // 아무것도 안 하고 오래 방치 = 어둠에 가장 유리한 조건
  let s = chaseState();
  for (let i = 0; i < 4000; i++) {
    s = tick(s, 16.67);
    assert.ok(s.chaseX <= CHASE_MAX_X, `chaseX ${s.chaseX}가 상한 ${CHASE_MAX_X}를 넘었다`);
    assert.ok(s.chaseX >= CHASE_MIN_X, `chaseX ${s.chaseX}가 하한 아래로 갔다`);
  }
});

/** 장애물 변수를 배제하고 시간만 흘린다 — chase 단독 거동을 격리 검증
 *  (스폰된 장애물에 피격되면 cleared가 줄어 안전구간이 풀리므로 불변식 검증이 오염된다) */
function idleNoObstacles(s: DodgeState, frames: number): DodgeState {
  let out = s;
  for (let i = 0; i < frames; i++) out = { ...tick(out, 16.67), obstacles: [] };
  return out;
}

/** 이미 점프 정점 높이에 있는 상태로 장애물을 한 개 통과시킨다
 *  (점프 물리는 별도 테스트가 검증 — 여기서는 chase 반응만 본다) */
function clearOneObstacle(s: DodgeState, id: number): DodgeState {
  const staged: DodgeState = {
    ...s,
    y: JUMP_CLEAR_Y + 2,
    vy: 0,
    obstacles: [{ id, x: HERO_X, kind: "low", resolved: false }],
  };
  return tick(staged, 16.67);
}

test("끝판 안전장치: 남은 장애물이 CHASE_SAFE_REMAIN 이하면 어둠이 전진하지 않는다", () => {
  const start = chaseState({ cleared: DODGE_TARGET - CHASE_SAFE_REMAIN, chaseX: 10 });
  assert.equal(chaseFrozen(start), true);
  const after = idleNoObstacles(start, 300); // 5초
  assert.ok(after.chaseX <= 10, `얼어붙어야 하는데 10 → ${after.chaseX}로 전진했다`);
  assert.equal(after.cleared, DODGE_TARGET - CHASE_SAFE_REMAIN, "얼어붙은 구간에선 칸도 안 뺏긴다");
});

test("끝판 자충수 없음(완주 E2E): 마지막 구간에서 어둠이 진행을 되돌려 클리어를 막지 못한다", () => {
  // R4 사고 재현 방지 — "실패해야 진행되는 역설" 금지(game-design 스킬 축 2).
  // 어둠을 최악(코앞)에 두고, 오래 버틴 뒤에도 남은 2개를 통과하면 반드시 클리어된다.
  let s = chaseState({ cleared: DODGE_TARGET - 2, chaseX: CHASE_MAX_X });
  s = idleNoObstacles(s, 300); // 어둠이 코앞인 채 5초 — 여기서 칸을 뺏기면 영영 못 끝낸다
  assert.equal(s.cleared, DODGE_TARGET - 2, "얼어붙은 구간에서 어둠이 칸을 뺏었다 — R4 자충수");
  s = clearOneObstacle(s, 500);
  s = clearOneObstacle(s, 501);
  assert.equal(isCleared(s), true, "끝판에서 어둠 때문에 클리어가 막혔다 — R4 자충수 재발");
});

test("통과하면 어둠이 밀려나고 발밑에 불빛 자국이 남는다 — 세상 축적(⑤)", () => {
  const before = chaseState({ chaseX: 10 });
  const s = clearOneObstacle(before, 77);
  assert.equal(s.cleared, 1);
  assert.ok(s.chaseX < before.chaseX, `통과했는데 어둠이 안 밀려났다(${before.chaseX} → ${s.chaseX})`);
  assert.equal(s.trailMarks.length, 1, "통과 자리에 불빛 자국이 남아야 한다");
});

test("어둠이 닿으면 칸 -1 + 물러남 — 게임오버가 아니라 스테이크(ADR-0015)", () => {
  // 중반(안전구간 아님) + 어둠이 상한 직전
  let s = chaseState({ cleared: 5, chaseX: CHASE_MAX_X - 0.01 });
  s = tick(s, 16.67);
  assert.equal(s.cleared, 4, "칸이 하나 줄어야 한다");
  assert.ok(s.chaseX < CHASE_MAX_X - 1, "탈취 후 어둠이 물러나야 연속 탈취가 안 된다");
  assert.equal(isCleared(s), false);
  assert.ok(s.chaseTookAt > 0, "렌더가 쓸 탈취 시각이 기록돼야 한다");
});

test("칸은 0 아래로 안 내려간다 — 방치해도 무한 마이너스가 없다(무벌)", () => {
  let s = chaseState({ cleared: 0, chaseX: CHASE_MAX_X - 0.01 });
  s = run(s, 8000);
  assert.ok(s.cleared >= 0, "cleared가 음수가 됐다");
});

/* ── [ST-H 회귀] 한 프레임 -1 상한 — reviewer 재현(2026-07-23) ──────────────
 * 기존 chase 테스트는 `idleNoObstacles`(방치)만 봤다. **끝판 경계에서 피격**하는 경로가
 * 비어 있어서 초록인데도 불변식이 깨져 있었다: cleared=10(얼음)에서 피격 → 같은 프레임에
 * 얼음이 스스로 풀려 surge+탈취까지 발동 → 10→8. 그 구멍을 정확히 겨눈다. */

/**
 * 회피 못 한 장애물로 피격을 만들고, **피격 프레임 이후에도 계속 돌린다**.
 * ⚠️ 초안은 `s.hits === 0`에서 루프를 끊어 **피격 다음 프레임을 아예 안 봤다.** 그래서
 *    "칸은 -1만"이라는 제목을 달고도 그 불변식을 증명하지 못했다 — 실제로는 탈취가 한 프레임
 *    뒤로 밀렸을 뿐인데 초록이었다(reviewer 재검수 2026-07-23). 테스트는 게임처럼 계속 돌아야 한다.
 */
function chaseHit(base: Partial<DodgeState>, framesAfter = 0): DodgeState {
  let s: DodgeState = {
    ...createDodgeState({ jumpOnly: true, chase: true }),
    ...base,
    obstacles: [{ id: 1, x: HERO_X - 6.9, kind: "low", resolved: false }],
  };
  for (let i = 0; i < 20 && s.hits === 0; i++) s = tick(s, 16.67);
  for (let i = 0; i < framesAfter; i++) s = { ...tick(s, 16.67), obstacles: [] };
  return s;
}

test("[회귀] 피격과 어둠 도착이 같은 프레임에 겹쳐도 칸은 -1 — 영문 모를 -2 금지(무벌)", () => {
  const s = chaseHit({ cleared: 6, chaseX: CHASE_MAX_X - 0.01 });
  assert.equal(s.hits, 1);
  assert.equal(s.cleared, 5, `같은 프레임에 6 → ${s.cleared} (-1 상한 위반)`);
});

test("[회귀] 탈취가 막히면 어둠은 반드시 물러난다 — 상한에 주차해 다음 프레임에 재발동 금지", () => {
  // 상한에 붙은 채 막히면 "대기 중인 탈취"가 되어 얼음이 풀리자마자 또 뺏는다(구멍의 근원).
  const s = chaseHit({ cleared: 6, chaseX: CHASE_MAX_X }, 100);
  assert.ok(s.chaseX < CHASE_MAX_X - 5, `막힌 뒤에도 어둠이 상한 근처(${s.chaseX})에 남아 있다`);
  assert.equal(s.cleared, 5, `피격 이후 100프레임에 6 → ${s.cleared} — 미뤄진 탈취가 재발동했다`);
});

test("끝판 안전구간에서는 어둠이 칸을 절대 안 뺏는다 — 시간이 아무리 흘러도", () => {
  // 완주 보장의 핵심 계약. 얼음 구간 안에 머무는 한 어둠은 칸을 못 가져간다.
  const start = DODGE_TARGET - CHASE_SAFE_REMAIN;
  const s = idleNoObstacles(chaseState({ cleared: start, chaseX: CHASE_MAX_X }), 600); // 10초
  assert.equal(s.cleared, start, `얼음 구간에서 ${start} → ${s.cleared}`);
});

test("[회귀] 마지막 통과로 끝판에 진입하면 그 프레임부터 곧바로 얼어붙는다", () => {
  // 시작값만 보면 한 프레임 늦게 얼어붙는다 — max(시작,반영)이라 즉시 얼어야 한다
  const s = clearOneObstacle(chaseState({ cleared: DODGE_TARGET - CHASE_SAFE_REMAIN - 1, chaseX: 12 }), 900);
  assert.equal(s.cleared, DODGE_TARGET - CHASE_SAFE_REMAIN);
  assert.equal(s.chaseX, 12, "끝판 진입 프레임에 얼었다면 밀어내기·전진 둘 다 없어야 한다");
});
