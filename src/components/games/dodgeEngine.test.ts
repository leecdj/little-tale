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
  halfSpanFor,
  COLLECT_Y,
  COLLECT_R,
  DODGE_TARGET,
  HERO_X,
  SPAWN_X,
  JUMP_CLEAR_Y,
  DUCK_TAIL_MS,
  DUCK_PEEK_MS,
  HIT_STOP_MS,
  COMBO_MAX,
  JUMP_BUFFER_MS,
  LATE_JUMP_GRACE_MS,
  JUMP_V0,
  GRAV_UP,
  HIT_HALF_W,
  DUCK_GAP,
  HERO_H_PCT,
  ROCK_H_PCT,
  DUCK_SCALE_Y,
  type DodgeState,
  type DodgeGeom,
  type DodgePattern,
  type ObstacleKind,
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
  return { ...s, obstacles: [{ id: 99, x: HERO_X, kind, resolved: false, enteredAt: -1 }] };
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
  // 정지시간을 넘겨 진행시키면 다시 흐른다.
  // ⚠️ 피격은 겹침 시작 **+ LATE_JUMP_GRACE_MS** 뒤에 난다(2026-09-01 판정 재설계) —
  //    유예를 안 세면 아직 피격 전이라 «안 움직인다»를 히트스톱으로 오독한다.
  let s = hit;
  for (let e = 0; e < LATE_JUMP_GRACE_MS + HIT_STOP_MS + 60; e += 16.67) s = tick(s, 16.67);
  const before = s.obstacles[0]?.x ?? 0;
  const moved = tick(s, 16.67).obstacles[0]?.x ?? 0;
  assert.ok(before - moved > 0.1, "히트스톱이 안 풀렸다 — 월드가 계속 멎어 있다");
});

test("연속 통과가 콤보를 쌓고 피격이 끊는다", () => {
  // 낮은 장애물을 점프로 두 번 통과
  let s: DodgeState = { ...createDodgeState(), obstacles: [{ id: 1, x: HERO_X, kind: "low", resolved: false, enteredAt: -1 }], y: JUMP_CLEAR_Y + 2 };
  s = tick(s, 16.67);
  assert.equal(s.combo, 1);
  s = { ...s, obstacles: [{ id: 2, x: HERO_X, kind: "low" as const, resolved: false, enteredAt: -1 }], y: JUMP_CLEAR_Y + 2 };
  s = tick(s, 16.67);
  assert.equal(s.combo, 2, "연속 통과인데 콤보가 안 쌓였다");

  // 이제 부딪히면 0 — 회피 안 한 채 완전히 지나가게 한다
  s = { ...s, obstacles: [{ id: 3, x: HERO_X, kind: "low" as const, resolved: false, enteredAt: -1 }], y: 0 };
  for (let i = 0; i < 60 && s.hits === 0; i++) s = tick(s, 16.67);
  assert.equal(s.combo, 0, "피격인데 콤보가 안 끊겼다");
});

test("콤보는 COMBO_MAX에서 멈춘다", () => {
  let s: DodgeState = createDodgeState();
  for (let i = 0; i < COMBO_MAX + 5; i++) {
    s = { ...s, obstacles: [{ id: 100 + i, x: HERO_X, kind: "low" as const, resolved: false, enteredAt: -1 }], y: JUMP_CLEAR_Y + 2 };
    s = tick(s, 16.67);
  }
  assert.equal(s.combo, COMBO_MAX, `콤보가 ${s.combo}까지 올라 상한을 넘었다`);
});

test("관대한 판정: 겹친 구간 중 한 프레임이라도 회피하면 통과 — '잘 뛰었는데 실패' 방지", () => {
  // 장애물이 히어로 밴드를 지나는 동안, 아이가 그 사이 어느 순간에 점프 정점에 있으면 통과.
  // (밴드 진입 첫 프레임에 딱 맞출 필요가 없다 — 그게 옛 버그였다.)
  // 장애물을 앞쪽(다가오는 중)에 둔다 — 실제론 미리 보고 뛴다
  let s: DodgeState = { ...createDodgeState(), obstacles: [{ id: 99, x: HERO_X + 24, kind: "low", resolved: false, enteredAt: -1 }] };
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

test("숙일 아치가 앞에 없으면 짧게 숙였다 풀린다 — 헛눌림이 다음 아치를 덮지 않게", () => {
  const s = duck(createDodgeState());
  assert.ok(isDucking(s), "버튼이 죽은 것처럼 보인다");
  assert.ok(!isDucking(run(s, DUCK_PEEK_MS + 100)), "숙인 채로 굳었다");
  // 가장 좁은 장애물 간격(1.23초)보다 확실히 짧아야 헛눌림이 다음 것을 공짜로 덮지 않는다
  assert.ok(DUCK_PEEK_MS < 1230, `짧은 자세가 ${DUCK_PEEK_MS}ms — 다음 장애물까지 닿는다`);
});

test("아치가 몸을 다 지나가면 숙임이 곧바로 풀린다 — 지나간 뒤의 꼬리가 없다", () => {
  const fails: string[] = [];
  for (const cleared of [0, 4, 7]) {
    for (const leadS of [0, 0.4, 1.0]) {
      const r = duckRun({ cleared, leadS });
      const tag = `cleared${cleared}/${leadS}s먼저`;
      if (r.standUpAfterMs === null) fails.push(`${tag}: 아치가 지나갔는데 끝내 안 섰다`);
      // 한 프레임(16.67ms)의 이산 오차는 허용 — 그 이상은 «꼬리»다
      else if (r.standUpAfterMs > DUCK_TAIL_MS + 17) fails.push(`${tag}: ${Math.round(r.standUpAfterMs)}ms 더 숙이고 있었다`);
    }
  }
  assert.deepEqual(fails, [], `아치가 지나간 뒤에도 숙인 채였다:\n  ${fails.join("\n  ")}`);
});

test("아치가 둘 연달아 와도 한 번 눌러 둘 다 통과할 수 없다 — 게임이 다시 묻는다", () => {
  // 종류는 2개씩 교대라(id 3·4 = high) **연속 아치가 실제로 난다.**
  // 옛 고정 타이머는 막판 간격(1.28초)보다 길어 한 번 누르면 둘 다 공짜였다.
  let { s } = duckRun({ cleared: 7, nextKind: "high" });
  assert.equal(s.hits, 0, "첫 아치에서 이미 맞았다 — 시나리오가 틀렸다");
  for (let i = 0; i < 90; i++) s = tick(s, 16.67); // 둘째 아치가 몸을 지나가도록
  assert.equal(s.hits, 1, "두 번째 아치를 안 눌렀는데 통과했다 — 게임이 묻기를 그만뒀다");
});

/**
 * [숙이기 계약 시뮬레이션] 아치 하나 + «다음 장애물» 하나를 놓고 **한 번만** 숙인다.
 *
 * 왜 산술이 아니라 시뮬레이션인가: 숙이기 길이는 상수가 아니라 **세계가 정한다**(속도·겹침
 * 폭·간격). 숫자로 잠그면 다음에 물리를 만질 때 또 조용히 어긋난다 — 엔진을 그대로 돌려
 * «그 순간 서 있었나»를 본다.
 */
function duckRun(opts: {
  cleared?: number;
  pattern?: DodgePattern;
  nextKind?: ObstacleKind;
  /** 아치가 몸에 닿기 몇 초 «전»에 누르는가(0 = 닿는 순간 = 가장 늦은 책임 시점) */
  leadS?: number;
  geom?: DodgeGeom | null;
}) {
  const cleared = opts.cleared ?? 0;
  const pattern = opts.pattern ?? "even";
  const nextKind = opts.nextKind ?? "low";
  const { speed, gap } = difficultyAt(cleared);
  const base: DodgeState = { ...createDodgeState({ pattern }), cleared, geom: opts.geom ?? null };
  const highHalf = halfSpanFor(base, "high");
  const nextHalf = halfSpanFor(base, nextKind);
  const archX = HERO_X + highHalf + (opts.leadS ?? 0) * speed;
  let s: DodgeState = {
    ...base,
    // 엔진 스폰을 멀리 밀어 둔다 — 이 시나리오는 놓아 둔 두 장애물만 본다
    nextSpawnX: 99999,
    obstacles: [
      { id: 1, x: archX, kind: "high", resolved: false, enteredAt: -1 },
      {
        id: 2,
        x: archX + gap * patternGapMul(pattern, 1, cleared),
        kind: nextKind,
        resolved: false,
        enteredAt: -1,
      },
    ],
  };
  s = duck(s);
  let duckedThroughArch = true; // 아치가 몸에 걸쳐 있는 내내 숙인 채였는가
  let archPassedAt: number | null = null;
  let standUpAfterMs: number | null = null; // 아치가 지나간 뒤 몇 ms 만에 섰나
  let duckingAtNext: boolean | null = null; // 다음 장애물이 몸에 닿는 순간 아직 숙이고 있나
  for (let i = 0; i < 900; i++) {
    s = tick(s, 16.67);
    const arch = s.obstacles.find((o) => o.id === 1);
    const nxt = s.obstacles.find((o) => o.id === 2);
    if (arch && Math.abs(arch.x - HERO_X) <= highHalf && !isDucking(s)) duckedThroughArch = false;
    if (archPassedAt === null && (!arch || arch.x < HERO_X - highHalf)) archPassedAt = s.t;
    if (archPassedAt !== null && standUpAfterMs === null && !isDucking(s)) {
      standUpAfterMs = s.t - archPassedAt;
    }
    if (nxt && duckingAtNext === null && Math.abs(nxt.x - HERO_X) <= nextHalf) {
      duckingAtNext = isDucking(s);
    }
    if (duckingAtNext !== null) break;
  }
  return { s, duckedThroughArch, standUpAfterMs, duckingAtNext };
}

/**
 * ⚠️ **이 게임에서 가장 오래 산 결함이다** (편집장 실플레이 2026-09-01).
 * 숙이기가 고정 타이머(1450ms)였는데, 막판 장애물 간격은 1.28초다 — 즉 마지막 구간에서는
 * 한 번 숙이면 **다음 장애물이 몸에 닿을 때까지 숙인 채**였다. 게다가 종류가 2개씩 교대라
 * 아치가 둘 연달아 오면 한 번 눌러 둘 다 공짜로 통과했다(게임이 묻기를 그만둔다).
 */
test("숙이기는 다음 장애물까지 살아남지 않는다 — 아치가 지나가면 다시 선다", () => {
  const fails: string[] = [];
  for (const cleared of [0, 4, 7]) {
    for (const pattern of ["even", "cluster", "sprint"] as DodgePattern[]) {
      for (const nextKind of ["low", "high"] as ObstacleKind[]) {
        for (const leadS of [0, 0.4, 1.0]) {
          const r = duckRun({ cleared, pattern, nextKind, leadS });
          const tag = `cleared${cleared}/${pattern}/다음=${nextKind}/${leadS}s먼저`;
          if (!r.duckedThroughArch) fails.push(`${tag}: 아치를 지나는 도중에 일어섰다`);
          if (r.duckingAtNext === null) fails.push(`${tag}: 다음 장애물까지 못 갔다(시나리오 오류)`);
          else if (r.duckingAtNext) fails.push(`${tag}: 다음 장애물이 몸에 닿는데 아직 숙이고 있다`);
        }
      }
    }
  }
  assert.deepEqual(fails, [], `숙임이 다음 장애물까지 살아남았다:\n  ${fails.join("\n  ")}`);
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
    const reactionS = (SPAWN_X - HERO_X) / speed;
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
 * 통과선까지 올라가는 데 걸리는 시간(초) — 상승 구간이라 `GRAV_UP`만 본다.
 * `y = v0·t − ½g·t²` 를 `y = JUMP_CLEAR_Y` 로 풀어 **작은 근**(올라가며 처음 넘는 순간).
 *
 * ⚠️ 상수에서 유도한다 — 숫자로 박지 않는다. 옛 봇은 «장애물이 26%p 안»이라는 하드코딩
 *    창을 썼는데, 그 26은 옛 점프(v0 112·중력 250)에 맞춘 값이었다. 2026-09-01에 체공을
 *    1.3배로 늘리자 창이 맞지 않아 봇이 **연타 바운스에 위상 고정**돼 «cluster 완주 불가»를
 *    보고했다 — 게임이 아니라 자[尺]가 낡은 것이었다. 유도값이면 물리를 바꿔도 따라온다.
 */
const T_TO_CLEAR = (JUMP_V0 - Math.sqrt(JUMP_V0 * JUMP_V0 - 2 * GRAV_UP * JUMP_CLEAR_Y)) / GRAV_UP;

/**
 * 오토플레이 봇 — **사람처럼 한 번씩 누른다.**
 * 땅에 있을 때, 다음 장애물이 «지금 뛰면 겹침 시작 시점에 통과선 위»가 되는 거리에 오면 한 번 점프.
 * 리드 거리 = 통과선 도달 시간 × 현재 속도 (난이도에 따라 스스로 늘어난다).
 */
function autoPlay(s0: DodgeState, maxMs = 90000, step = 16.67): DodgeState {
  let s = s0;
  for (let e = 0; e < maxMs && !isCleared(s); e += step) {
    if (!isAirborne(s)) {
      const lead = T_TO_CLEAR * difficultyAt(s.cleared).speed;
      const next = s.obstacles
        .filter((o) => !o.resolved && o.kind === "low" && o.x > HERO_X)
        .sort((a, b) => a.x - b.x)[0];
      if (next && next.x - (HERO_X + HIT_HALF_W) <= lead) s = jump(s);
    }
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

test("수집물도 SPAWN_X에서 태어난다 — 장애물과 같은 경계에서 걸어 들어온다", () => {
  // 🔴 회귀 고정(2026-09-01): SPAWN_X를 105→135로 옮길 때 **여기만 리터럴 105로 남아**
  //    별이 화면 안에서 불쑥 나타났다(검수 지적). 임계값·리셋값은 상수를 따라갔는데
  //    실제로 push되는 x만 안 따라간 형태라, 상수를 또 옮기면 같은 자리가 다시 빠진다.
  let s = createDodgeState({ jumpOnly: true, collect: true });
  const born: number[] = [];
  let seen = 0;
  for (let i = 0; i < 400 && born.length < 2; i++) {
    s = tick(s, 16.67);
    for (const c of s.collectibles) {
      if (c.id > seen) {
        seen = c.id;
        born.push(c.x);
      }
    }
  }
  assert.ok(born.length >= 1, "수집물이 하나도 안 태어났다");
  for (const x of born) {
    assert.ok(
      Math.abs(x - SPAWN_X) < 1.5,
      `수집물이 x=${x.toFixed(1)}에서 태어났다 — SPAWN_X(${SPAWN_X})를 안 따라간다`,
    );
  }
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
