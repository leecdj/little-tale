import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createEchoState,
  tapAt,
  tick,
  nextStone,
  isCleared,
  progress01,
  ECHO_TARGET,
  DECOY_COUNT,
  COMBO_MAX,
  HIT_R,
  MIN_STONE_GAP,
  type EchoState,
} from "./echoEngine.ts";

/** 다음 발광석을 정확히 톡 — 성공 경로 헬퍼 */
function litNext(s: EchoState): EchoState {
  const n = nextStone(s)!;
  return tapAt(s, n.x, n.y);
}

test("초기 상태 — 발광석 ECHO_TARGET개·바위 DECOY_COUNT개·lit 0", () => {
  const s = createEchoState();
  assert.equal(s.stones.length, ECHO_TARGET);
  assert.equal(s.decoys.length, DECOY_COUNT);
  assert.equal(s.lit, 0);
  assert.equal(s.combo, 0);
});

test("발광석은 순서대로(아래→위) 오르는 길이다", () => {
  const s = createEchoState();
  for (let i = 1; i < s.stones.length; i++) {
    assert.ok(s.stones[i].y > s.stones[i - 1].y, "발광석 y가 위로 오르지 않는다");
  }
});

test("다음 발광석 톡 = 켜짐 +1 · 콤보 +1 · justLit 신호", () => {
  const s = litNext(createEchoState());
  assert.equal(s.lit, 1);
  assert.equal(s.combo, 1);
  assert.equal(s.justLit.length, 1, "빛 파동 신호가 없다");
});

test("순서대로 다 켜면 클리어", () => {
  let s = createEchoState();
  let guard = 0;
  while (!isCleared(s) && guard++ < 40) s = litNext(s);
  assert.ok(isCleared(s), "클리어까지 못 갔다");
  assert.equal(s.lit, ECHO_TARGET);
});

test("둔한 바위 톡 = 마지막 켠 돌 -1(바닥 0)·콤보 0·justZapped (스테이크)", () => {
  let s = litNext(litNext(createEchoState())); // lit 2
  assert.equal(s.lit, 2);
  const d = s.decoys[0];
  s = tapAt(s, d.x, d.y);
  assert.equal(s.lit, 1, "바위인데 칸이 안 깎였다(스테이크)");
  assert.equal(s.combo, 0, "바위인데 콤보가 안 끊겼다");
  assert.equal(s.justZapped.length, 1, "둔한 쿵 신호가 없다");
});

test("lit 0에서 바위 톡해도 음수로 안 내려간다 — 바닥 0(스테이크≠벌)", () => {
  const s0 = createEchoState();
  const d = s0.decoys[0];
  const s = tapAt(s0, d.x, d.y);
  assert.equal(s.lit, 0);
  assert.equal(s.misses, 1);
});

test("빈 어둠 톡 = 파동만(무벌) — 진행·콤보 불변", () => {
  const s0 = litNext(createEchoState()); // lit 1, combo 1
  // 발광석·바위에서 먼 빈 자리
  const s = tapAt(s0, 5, 5);
  assert.equal(s.lit, 1, "빈 어둠인데 칸이 변했다");
  assert.equal(s.combo, 1, "빈 어둠이 콤보를 건드렸다");
  assert.equal(s.justEcho.length, 1, "메아리 파동 신호가 없다");
  assert.equal(s.misses, 0, "빈 어둠은 미스가 아니다");
});

test("순서 무시 — 다음이 아닌 미래 발광석을 톡해도 안 켜진다(길은 순서대로)", () => {
  const s0 = createEchoState();
  const future = s0.stones[3]; // 다음(index 0)이 아닌 미래 돌
  const s = tapAt(s0, future.x, future.y);
  // 미래 돌은 next도 decoy도 아니라 파동만(단, future가 우연히 next의 HIT_R 안이 아닐 때)
  assert.equal(s.lit, 0, "순서 무시하고 미래 돌이 켜졌다");
});

test("콤보는 COMBO_MAX에서 멈춘다", () => {
  let s = createEchoState();
  for (let i = 0; i < ECHO_TARGET; i++) s = litNext(s);
  assert.ok(s.combo <= COMBO_MAX);
});

test("결정성 — 같은 입력 시퀀스면 같은 상태", () => {
  const a = litNext(litNext(createEchoState()));
  const b = litNext(litNext(createEchoState()));
  assert.deepEqual(a, b);
});

test("바위로 깎인 뒤 재점등 — 같은 돌을 다시 켜 클리어까지 갈 수 있다(교착 없음)", () => {
  let s = litNext(litNext(createEchoState())); // lit 2
  const d = s.decoys[0];
  s = tapAt(s, d.x, d.y); // lit 1
  let guard = 0;
  while (!isCleared(s) && guard++ < 40) s = litNext(s);
  assert.ok(isCleared(s), "바위 후 재점등 클리어 불가 — 교착");
});

test("tick은 justX 신호를 비운다(렌더 소비 후)", () => {
  const s = litNext(createEchoState());
  assert.equal(s.justLit.length, 1);
  const t = tick(s, 16);
  assert.equal(t.justLit.length, 0);
  assert.equal(t.lit, 1, "tick이 진행을 건드렸다");
});

test("progress01 — lit/ECHO_TARGET", () => {
  let s = createEchoState();
  assert.equal(progress01(s), 0);
  s = litNext(s);
  assert.ok(Math.abs(progress01(s) - 1 / ECHO_TARGET) < 1e-9);
});

test("HIT_R 넉넉함 — 발광석 근처(반경 안) 어긋난 톡도 켜진다(4~8세)", () => {
  const s0 = createEchoState();
  const n = nextStone(s0)!;
  const s = tapAt(s0, n.x + HIT_R * 0.7, n.y); // 반경 안 살짝 빗나감
  assert.equal(s.lit, 1, "반경 안인데 안 켜졌다");
});

// ─────────────────────────── [T4] 폭탄(방해물) 이동 + 완주 ───────────────────────────

test("[T4] 방해물(폭탄)은 떠다닌다 — tick마다 위치가 변한다", () => {
  const a = createEchoState();
  let b = a;
  for (let i = 0; i < 30; i++) b = tick(b, 16.67);
  const moved = a.decoys.some((d0) => {
    const d1 = b.decoys.find((x) => x.id === d0.id)!;
    return Math.abs(d1.x - d0.x) + Math.abs(d1.y - d0.y) > 1;
  });
  assert.ok(moved, "폭탄이 안 움직인다(정적 트랩)");
});

test("[T4] 방해물은 벽에서 튀어 화면 안에 머문다", () => {
  let s = createEchoState();
  for (let i = 0; i < 600; i++) s = tick(s, 16.67);
  for (const d of s.decoys) {
    assert.ok(d.x >= 0 && d.x <= 100, `x=${d.x} 화면 밖`);
    assert.ok(d.y >= 0 && d.y <= 100, `y=${d.y} 화면 밖`);
  }
});

test("[T4] 움직이는 폭탄이 있어도 완주 가능 — 클리어 샷을 기다린다(끝판 자충수 없음)", () => {
  let s = createEchoState();
  let guard = 0;
  while (!isCleared(s) && guard++ < 4000) {
    const n = nextStone(s);
    if (!n) break;
    // 다음 발광석에 폭탄이 안 겹치면(HIT_R 밖) 톡, 겹치면 기다린다(폭탄이 지나가길)
    const blocked = s.decoys.some((d) => (d.x - n.x) ** 2 + (d.y - n.y) ** 2 <= HIT_R * HIT_R);
    if (!blocked) s = tapAt(s, n.x, n.y);
    s = tick(s, 16.67);
  }
  assert.ok(isCleared(s), "움직이는 폭탄 때문에 완주 불가(영구 블록)");
});

/**
 * 🔴 [겹침] 편집장 실플레이 2026-08-04: "마지막 두 개가 너무 겹쳐 있어서 2개인지 몰랐어."
 * 돌은 13% 폭으로 그려진다 — 중심 거리가 그보다 작으면 두 개가 한 덩어리로 보이고,
 * 아이 눈에는 **길이 한 걸음 짧아진다**(탭 판정은 멀쩡해서 테스트도 사람도 놓쳤다).
 */
test("발광석 길: 연속한 두 돌이 최소 간격 이상 떨어져 있다 — 겹쳐 보이지 않는다", () => {
  const s = createEchoState();
  for (let i = 1; i < s.stones.length; i++) {
    const d = Math.hypot(s.stones[i].x - s.stones[i - 1].x, s.stones[i].y - s.stones[i - 1].y);
    assert.ok(
      d >= MIN_STONE_GAP,
      `돌 ${i}와 ${i - 1}의 거리 ${d.toFixed(1)} < ${MIN_STONE_GAP} — 화면에서 한 덩어리로 보인다`,
    );
  }
});

test("발광석 길: 전 돌이 화면 안에 있다 — 간격 보정이 길을 밖으로 밀지 않는다", () => {
  for (const st of createEchoState().stones) {
    assert.ok(st.x >= 6 && st.x <= 94, `돌 ${st.id} x=${st.x.toFixed(1)} 화면 밖`);
    assert.ok(st.y >= 10 && st.y <= 90, `돌 ${st.id} y=${st.y.toFixed(1)} 화면 밖`);
  }
});
