import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dodgeGeometry,
  coreOf,
  SPRITE_CORE,
  HERO_MAX_W_PCT,
  OBSTACLE_MAX_W_PCT,
} from "./dodgeGeometry.ts";
import {
  DODGE_TARGET,
  DUCK_MS,
  DUCK_SCALE_Y,
  HERO_X,
  SPAWN_X,
  JUMP_V0,
  GRAV_UP,
  GRAV_DOWN,
  APEX_V,
  difficultyAt,
} from "./dodgeEngine.ts";

/**
 * 실제 슬롯이 쓰는 스프라이트 종횡비 — `node scripts/measure_dodge_silhouette.mjs` 실측.
 * ⚠️ 스프라이트를 교체하면 그 스크립트를 다시 돌려 **여기와 SPRITE_CORE를 함께** 갱신한다.
 */
const LOW_SPRITES: Record<string, number> = {
  rock: 1.5,
  leafPile: 1.43,
  jellyMound: 1.39,
  waterJet: 1.86,
  spellbookPile: 1.22,
  curtainFold: 2.02,
  pebbleCluster: 2.37,
  seesawLow: 2.31,
};
/** 높은 장애물 — `gate`(기본, 실제로는 안 뜬다) · `bookCart`(growth.0, 유일한 풀 dodge 슬롯) */
const HIGH_SPRITES: Record<string, { aspect: number; opening: number }> = {
  gate: { aspect: 0.95, opening: 0.76 },
  bookCart: { aspect: 0.63, opening: 0.4 },
};

/** 주인공 초상 종횡비 — 버킷에 3세대가 섞여 있고(1:1·0.576·3:4), 시연은 가로형 카드(1.20)를 태운다 */
const HERO_ASPECTS = [0.576, 0.75, 1.0, 1.2];

/** 실기기·캡처·데스크탑 — 실제로 렌더되는 세 프레임 */
const VIEWPORTS: Record<string, [number, number]> = {
  "폰 390×844": [390, 844],
  "캡처 tall 390×620": [390, 620],
  "데스크탑 1440×900": [1440, 900],
};

/** 엔진과 **같은 적분**으로 점프를 돌려 체공·통과선 위 시간을 잰다(dodgeEngine.tick 수직 운동) */
function jumpProfile(clearY: number) {
  let y = 0.02;
  let vy = JUMP_V0;
  let air = 0;
  let above = 0;
  const dt = 1 / 600;
  while (y > 0) {
    const g = vy > 0 ? GRAV_UP : GRAV_DOWN;
    vy -= g * (Math.abs(vy) < APEX_V ? 0.5 : 1) * dt;
    y += vy * dt;
    air += dt;
    if (y >= clearY) above += dt;
  }
  return { air, above };
}

const tiers = [0, Math.ceil(DODGE_TARGET * 0.34), Math.ceil(DODGE_TARGET * 0.67)].map(difficultyAt);

/* ───────────────────────────── 그림 = 판정 ───────────────────────────── */

test("겹침 반경은 그린 폭에서 나온다 — 뷰포트가 바뀌면 판정도 따라 바뀐다", () => {
  const phone = dodgeGeometry(844 / 390, { aspect: 0.75 }, { aspect: 1.43, key: "leafPile" }, null, 0.76);
  const desk = dodgeGeometry(900 / 1440, { aspect: 0.75 }, { aspect: 1.43, key: "leafPile" }, null, 0.76);
  assert.ok(
    phone.lowHalfSpan > desk.lowHalfSpan,
    `세로로 긴 화면에서 겹침이 더 넓어야 한다 (폰 ${phone.lowHalfSpan.toFixed(1)} vs 데스크탑 ${desk.lowHalfSpan.toFixed(1)})`,
  );
  // 옛 고정 상수(HIT_HALF_W = 7)와 달라야 «그림에서 유도»가 실제로 일어난 것이다
  assert.ok(Math.abs(phone.lowHalfSpan - 7) > 1, "폰 겹침 반경이 옛 상수와 같다 — 유도가 안 됐다");
});

test("폭 상한이 걸리면 높이도 같이 준다 — 바닥에서 뜨지 않는다", () => {
  // 폰에서 자갈 무더기(종횡비 2.37)는 상한에 확실히 걸린다
  const g = dodgeGeometry(844 / 390, { aspect: 0.75 }, { aspect: 2.37, key: "pebbleCluster" }, null, 0.76);
  assert.ok(g.lowW <= OBSTACLE_MAX_W_PCT + 0.01, `폭 상한 초과: ${g.lowW.toFixed(1)}`);
  // 상한이 걸렸다면 높이는 종횡비를 지킨 채 줄어 있어야 한다(letterbox 여백 0)
  const impliedAspect = (g.lowW / g.lowH) * (390 / 844);
  assert.ok(Math.abs(impliedAspect - 2.37) < 0.01, `종횡비가 깨졌다: ${impliedAspect.toFixed(2)}`);
});

test("주인공 폭 상한이 초상 종횡비 편차를 흡수한다 — 3세대가 섞여도 판정이 같다", () => {
  const spans = HERO_ASPECTS.map(
    (a) => dodgeGeometry(844 / 390, { aspect: a }, { aspect: 1.43, key: "leafPile" }, null, 0.76).lowHalfSpan,
  );
  assert.equal(new Set(spans.map((s) => s.toFixed(3))).size, 1, `폰에서 초상 종횡비가 판정을 갈랐다: ${spans}`);
});

test("아치 개구부는 숙인 주인공보다 확실히 높다 — 숙이면 들어간다", () => {
  for (const [vn, [w, h]] of Object.entries(VIEWPORTS)) {
    for (const [key, { aspect, opening }] of Object.entries(HIGH_SPRITES)) {
      for (const ha of HERO_ASPECTS) {
        const g = dodgeGeometry(h / w, { aspect: ha }, { aspect: 1.5, key: "rock" }, { aspect, key }, opening);
        const ducked = g.heroH * DUCK_SCALE_Y;
        assert.ok(g.openingH > ducked, `${vn}/${key}: 개구부 ${g.openingH.toFixed(1)} ≤ 숙인 키 ${ducked.toFixed(1)}`);
        assert.ok(g.heroH > g.openingH, `${vn}/${key}: 서 있어도 개구부를 지나간다(규칙이 안 읽힌다)`);
      }
    }
  }
});

/* ──────────────────── 계약: 낼 수 있는 것만 낸다 ──────────────────── */

/**
 * 조건 ②(회복)·③(도달)을 **스킨 × 뷰포트 × 난이도 전수**로 잠근다.
 *
 * 이건 프록시가 아니라 계약이다 — 깨지면 그 조합에서 아이가 물리적으로 통과할 수 없다.
 * 옛 판정(고정 ±7%p 밴드)은 폰에서 ③을 4.2배 초과한 채 «성립»했다. 밴드가 그림을
 * 안 봤기 때문이다. 이 테스트가 그 재발을 막는다.
 */
test("낮은 장애물 — 점프가 실제로 덮고, 착지해서 다음을 위해 다시 뛸 수 있다", () => {
  const fails: string[] = [];
  for (const [vn, [w, h]] of Object.entries(VIEWPORTS)) {
    for (const [key, aspect] of Object.entries(LOW_SPRITES)) {
      for (const ha of HERO_ASPECTS) {
        const g = dodgeGeometry(h / w, { aspect: ha }, { aspect, key }, null, 0.76);
        const { air, above } = jumpProfile(g.lowClearY);
        for (const { speed, gap } of tiers) {
          // ③ 도달 — 통과선 위에 있는 동안 겹침 폭 전체를 지나야 한다
          const reach = (2 * g.lowHalfSpan * 1.15) / (above * speed);
          // ② 회복 — 체공이 장애물 간격을 넘으면 다음을 위해 다시 뛸 수 없다
          const recover = air / (gap / speed / 0.9);
          if (reach > 1) fails.push(`${vn}/${key}/초상${ha} spd${speed}: 도달 ${(reach * 100).toFixed(0)}%`);
          if (recover > 1) fails.push(`${vn}/${key}/초상${ha} spd${speed}: 회복 ${(recover * 100).toFixed(0)}%`);
        }
      }
    }
  }
  assert.deepEqual(fails, [], `넘을 수 없는 조합:\n  ${fails.join("\n  ")}`);
});

test("높은 장애물 — 숙이고 있는 동안 아치를 다 지나간다", () => {
  const fails: string[] = [];
  for (const [vn, [w, h]] of Object.entries(VIEWPORTS)) {
    for (const [key, { aspect, opening }] of Object.entries(HIGH_SPRITES)) {
      for (const ha of HERO_ASPECTS) {
        const g = dodgeGeometry(h / w, { aspect: ha }, { aspect: 1.5, key: "rock" }, { aspect, key }, opening);
        for (const { speed } of tiers) {
          // 숙이기는 물리 곡선이 아니라 타이머다 — DUCK_MS가 곧 «지나갈 수 있는 폭»
          const reach = (2 * g.highHalfSpan * 1.15) / ((DUCK_MS / 1000) * speed);
          if (reach > 1) fails.push(`${vn}/${key}/초상${ha} spd${speed}: ${(reach * 100).toFixed(0)}%`);
        }
      }
    }
  }
  assert.deepEqual(fails, [], `숙여도 못 지나가는 조합:\n  ${fails.join("\n  ")}`);
});

test("반응 시간 — 장애물이 화면에 들어와 몸에 닿기까지 4~8세가 반응할 시간이 있다", () => {
  const fails: string[] = [];
  for (const [vn, [w, h]] of Object.entries(VIEWPORTS)) {
    for (const [key, aspect] of Object.entries(LOW_SPRITES)) {
      const g = dodgeGeometry(h / w, { aspect: 0.75 }, { aspect, key }, null, 0.76);
      for (const { speed } of tiers) {
        // 스폰 x=SPAWN_X → 겹침 시작 x=HERO_X+반경
        const t = (SPAWN_X - HERO_X - g.lowHalfSpan) / speed;
        // 4~8세 단순 반응시간 0.5~0.9초 — 그 위에 있어야 한다
        if (t < 0.9) fails.push(`${vn}/${key} spd${speed}: ${t.toFixed(2)}s`);
      }
    }
  }
  assert.deepEqual(fails, [], `반응 시간 부족:\n  ${fails.join("\n  ")}`);
});

/* ───────────────────────────── 실측 상수 ───────────────────────────── */

test("코어 비율은 전부 0<c<=1 — 측정 실패가 조용히 통과하지 않게", () => {
  for (const [k, v] of Object.entries(SPRITE_CORE)) {
    assert.ok(v > 0 && v <= 1, `${k} 코어 ${v}가 범위 밖 — 측정 스크립트를 다시 돌려라`);
  }
});

test("모르는 스프라이트 키는 코어를 안 깎는다 — 새 스킨이 조용히 관대해지지 않게", () => {
  assert.equal(coreOf("존재하지않는스킨"), 1);
  assert.equal(coreOf(undefined), 1);
  assert.equal(coreOf("leafPile"), SPRITE_CORE.leafPile);
});

test("상한은 폰에서만 걸린다 — 데스크탑 그림은 그대로다", () => {
  const desk = dodgeGeometry(900 / 1440, { aspect: 0.75 }, { aspect: 1.43, key: "leafPile" }, null, 0.76);
  assert.ok(desk.heroW < HERO_MAX_W_PCT, `데스크탑 주인공이 상한에 걸렸다: ${desk.heroW.toFixed(1)}`);
});
