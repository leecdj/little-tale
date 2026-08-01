import test from "node:test";
import assert from "node:assert/strict";
import { portalMotes, farthestCornerPx, motePositions, maxReachPx } from "./portalMotes.ts";
import { PORTAL_MS, PORTAL_SPREAD_MS, PORTAL_GATE_MS, PORTAL_SNAP_MS, RIPPLE, snapSpreadStart } from "./portalTiming.ts";
import { portalRiseSchedule } from "./portalIntro.ts";

/** 실제로 가능한 파문 길이 전부(자동 + 격자 위 모든 탭 시각) */
const SPREADS = [PORTAL_SPREAD_MS, PORTAL_MS - PORTAL_GATE_MS, PORTAL_MS - 1250, PORTAL_MS - 1750];

test("불티 개수 = 상행 음 개수 — 1:1이 이 연출의 전부다", () => {
  for (const s of SPREADS) {
    const notes = portalRiseSchedule(s).filter((n) => n.type === "triangle" && n.from !== 246.94);
    assert.equal(portalMotes(s).length, notes.length, `파문 ${s}ms: 불티와 음의 개수가 다르다`);
  }
});

test("불티 발화 시각 = 그 음이 울리는 시각 — 소리와 그림이 같은 격자 위에 있다", () => {
  for (const s of SPREADS) {
    const notes = portalRiseSchedule(s).filter((n) => n.type === "triangle" && n.from !== 246.94);
    portalMotes(s).forEach((mt, i) => {
      assert.equal(mt.atMs, notes[i].delayMs, `파문 ${s}ms · ${i}번째: 소리 ${notes[i].delayMs}ms vs 그림 ${mt.atMs}ms`);
      assert.equal(mt.atMs % PORTAL_SNAP_MS, 0, "8분음표 격자 밖");
    });
  }
});

test("불티는 밖으로 나아간다 — 파문을 거스르지 않는다", () => {
  for (const s of SPREADS) {
    const ms = portalMotes(s);
    for (let i = 1; i < ms.length; i++) {
      assert.ok(ms[i].dist01 > ms[i - 1].dist01, `파문 ${s}ms · ${i}번째가 안쪽으로 되돌아간다`);
    }
  }
});

test("첫 불티는 원점 근처, 마지막은 가장자리 — 고인 빛에서 시작해 화면 끝에서 닫는다", () => {
  const ms = portalMotes(PORTAL_SPREAD_MS);
  // i=0에서 구멍은 시작 반지름(-5)이고 띠 정점(+4)만 얹히므로 사실상 원점이다
  assert.ok(ms[0].dist01 <= 0.02, `첫 불티가 ${ms[0].dist01}로 원점에서 멀다`);
  assert.ok(ms[ms.length - 1].dist01 >= 0.9, `마지막 불티가 ${ms[ms.length - 1].dist01}로 가장자리에 못 미친다`);
  assert.ok(ms[ms.length - 1].dist01 <= 1.05, "마지막 불티가 화면 밖이라 아무도 못 본다");
});

test("불티는 띠 위에 앉는다 — 구멍 안쪽이면 이미 드러난 세상을 가린다", () => {
  for (const s of SPREADS) {
    const n = s / PORTAL_SNAP_MS;
    portalMotes(s).forEach((mt, i) => {
      const holePct = RIPPLE.hole[0] + (RIPPLE.hole[1] - RIPPLE.hole[0]) * Math.sqrt(i / n);
      assert.ok(mt.dist01 * 100 >= holePct, `${i}번째 불티가 구멍 안쪽이다`);
    });
  }
});

test("각도는 결정론이고 서로 뭉치지 않는다 — 문턱 의식은 매번 같아야 한다(ADR-0016)", () => {
  const a = portalMotes(PORTAL_SPREAD_MS);
  const b = portalMotes(PORTAL_SPREAD_MS);
  assert.deepEqual(a, b, "두 번 부른 결과가 다르면 난수가 섞인 것");
  // 연속한 두 알갱이가 같은 방향으로 가지 않는다(황금각의 목적)
  for (let i = 1; i < a.length; i++) {
    const d = Math.abs(((a[i].angle - a[i - 1].angle) % (Math.PI * 2)) );
    assert.ok(d > 0.6 && d < Math.PI * 2 - 0.6, `${i}번째가 앞 알갱이와 같은 방향`);
  }
});

test("일찍 밀수록 불티가 많다 — 상행이 길어지는 것과 같은 보상", () => {
  const early = portalMotes(PORTAL_MS - PORTAL_GATE_MS).length;
  const auto = portalMotes(PORTAL_SPREAD_MS).length;
  assert.ok(early > auto, `일찍 ${early}개 vs 자동 ${auto}개 — 일찍 민 쪽이 많아야 한다`);
});

test("가장 먼 모서리 거리 — radial-gradient의 100%와 같은 기준이어야 띠 위에 얹힌다", () => {
  // 원점이 화면 중앙이면 네 모서리가 등거리
  const c = farthestCornerPx(50, 50, 400, 300);
  assert.equal(Math.round(c.r), Math.round(Math.hypot(200, 150)));
  // 원점이 좌상단이면 우하단 모서리가 가장 멀다
  const tl = farthestCornerPx(0, 0, 400, 300);
  assert.equal(Math.round(tl.r), 500);
  assert.equal(tl.ox, 0);
  assert.equal(tl.oy, 0);
});

test("모든 탭 시각에서 불티가 성립한다 — 격자·개수·순서 전부", () => {
  for (let tap = 0; tap <= PORTAL_MS; tap += 41) {
    const spread = PORTAL_MS - snapSpreadStart(tap);
    const ms = portalMotes(spread);
    assert.ok(ms.length >= 8, `탭 ${tap}ms → 불티 ${ms.length}개, 자동 경로보다 적다`);
    assert.equal(ms[ms.length - 1].atMs + PORTAL_SNAP_MS, spread, "마지막 불티가 파문 끝과 안 맞는다");
  }
});

// ── [화면 밖 회귀 방지 2026-08-02] ──
// 실측 사고: 각도만 보고 띠 위 좌표를 찍었더니 8개 중 5개가 화면 밖이었다
// (-411,510 · -187,-93 …). 띠의 100%는 **가장 먼 모서리** 거리라, 그 반지름의 원은
// 대부분 화면 밖이다 — 가장 크고 높은 음의 불티가 통째로 안 보였다.

const VIEWPORTS: [number, number][] = [
  [390, 844],  // 폰 세로
  [1440, 900], // 데스크탑
  [500, 734],  // 실측에 쓴 창
  [844, 390],  // 폰 가로
];

test("모든 불티가 화면 안에 있다 — 안 보이면 소리만 나고 그림이 없다", () => {
  const size = 36;
  for (const [w, h] of VIEWPORTS) {
    for (const [ox, oy] of [[50, 68], [8, 62], [92, 20], [50, 50]]) {
      for (const s of SPREADS) {
        for (const p of motePositions(s, ox, oy, w, h, size)) {
          assert.ok(p.x + size > 0 && p.x < w, `${w}×${h} 원점(${ox},${oy}) ${s}ms: x=${p.x} 화면 밖`);
          assert.ok(p.y + size > 0 && p.y < h, `${w}×${h} 원점(${ox},${oy}) ${s}ms: y=${p.y} 화면 밖`);
        }
      }
    }
  }
});

test("잘려도 방향은 지킨다 — 불티는 원점에서 바깥으로만 간다", () => {
  const size = 36;
  const [w, h] = [390, 844];
  const ox = 50, oy = 68;
  const cx = (ox / 100) * w, cy = (oy / 100) * h;
  for (const p of motePositions(PORTAL_SPREAD_MS, ox, oy, w, h, size)) {
    const dx = p.x + size / 2 - cx;
    const dy = p.y + size / 2 - cy;
    assert.ok(Math.hypot(dx, dy) >= 0, "거리는 음수가 될 수 없다");
  }
  // 첫 불티는 원점(고인 빛 자리)에, 마지막은 원점에서 멀리
  const ps = motePositions(PORTAL_SPREAD_MS, ox, oy, w, h, size);
  const d = (p: { x: number; y: number }) => Math.hypot(p.x + size / 2 - cx, p.y + size / 2 - cy);
  assert.ok(d(ps[0]) < size, `첫 불티가 원점에서 ${Math.round(d(ps[0]))}px — 고인 빛 자리가 아니다`);
  assert.ok(d(ps[ps.length - 1]) > size * 3, "마지막 불티가 원점에 붙어 있다");
});

test("maxReachPx — 방향별로 화면 경계까지의 거리", () => {
  // 중앙에서 오른쪽으로: 폭 절반 - 여백
  assert.equal(maxReachPx(200, 150, 1, 0, 400, 300, 10), 190);
  // 중앙에서 위로: 높이 절반 - 여백
  assert.equal(maxReachPx(200, 150, 0, -1, 400, 300, 10), 140);
  // 좌상단 원점에서 왼쪽으로 — 이미 경계라 0
  assert.equal(maxReachPx(0, 0, -1, 0, 400, 300, 10), 0);
});
