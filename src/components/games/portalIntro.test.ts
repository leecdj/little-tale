import test from "node:test";
import assert from "node:assert/strict";
import { portalIntroSchedule, portalPoolSchedule, portalRiseSchedule, PENTATONIC_LADDER, PENTATONIC_RISE } from "./portalIntro.ts";
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS, PORTAL_GATE_MS, PORTAL_SNAP_MS, snapSpreadStart } from "./portalTiming.ts";
import { __music } from "./gameMusic.ts";

/** 릴리즈 시각별 전체 타임라인. 자동(2000ms)과 가장 이른 탭(1000ms) 둘 다 계약을 지켜야 한다 */
const RELEASES = [PORTAL_GATE_MS, 1250, 1500, 1750, PORTAL_POOL_MS];

test("전주의 마지막 음이 포털 종료 시각을 넘지 않는다 — 게임곡 첫 박에 자리를 내준다", () => {
  for (const r of RELEASES) {
    const end = Math.max(...portalIntroSchedule(r).map((n) => n.delayMs + n.durMs));
    assert.ok(end <= PORTAL_MS, `릴리즈 ${r}ms: 전주 끝 ${end}ms > 포털 ${PORTAL_MS}ms`);
  }
});

test("전주가 포털 끝까지 이어져 무음 구간을 남기지 않는다 — 어느 릴리즈에서도", () => {
  for (const r of RELEASES) {
    const end = Math.max(...portalIntroSchedule(r).map((n) => n.delayMs + n.durMs));
    assert.ok(end >= PORTAL_MS - 120, `릴리즈 ${r}ms: 전주 끝 ${end}ms — 포털 끝과 120ms 이상 벌어진다`);
  }
});

test("뜸 구간은 도미넌트(G)로 시작해 해소를 요구한다", () => {
  const pool = portalPoolSchedule();
  assert.ok(pool.length >= 1, "뜸에 울리는 음이 있어야 한다");
  // G2 = 98Hz, G3 = 196Hz — 둘 다 G
  assert.ok(pool.every((n) => Math.abs(n.from - 98) < 1 || Math.abs(n.from - 196) < 1), "뜸은 G 페달");
  assert.ok(pool.every((n) => n.delayMs === 0), "페달은 포털 시작과 함께 예약된다");
  // 페달은 대기 창 전체를 덮어야 한다 — 아이가 언제 밀든 그 아래에 도미넌트가 깔려 있다
  assert.ok(pool.every((n) => n.durMs >= PORTAL_POOL_MS), "페달이 대기 창보다 먼저 끊기면 무음이 생긴다");
});

test("파문은 C 펜타토닉 상행 8분음표 — 파문 길이에 정확히 들어맞는다", () => {
  for (const r of RELEASES) {
    const spread = PORTAL_MS - r;
    const rise = portalRiseSchedule(spread);
    // 이끔음(B3) 하나 + 상행 음(각 음마다 기음, 낮은 옥타브엔 배음 하나 더)
    const fundamentals = rise.filter((n) => n.delayMs % PORTAL_SNAP_MS === 0 && n.type === "triangle" && n.from !== 246.94);
    assert.equal(fundamentals.length, spread / PORTAL_SNAP_MS, `릴리즈 ${r}ms: 상행 음 개수가 파문 길이와 안 맞는다`);
    for (let i = 1; i < fundamentals.length; i++) {
      assert.ok(fundamentals[i].from > fundamentals[i - 1].from, `릴리즈 ${r}ms: ${i}번째가 상행이 아니다`);
    }
  }
});

test("일찍 밀수록 더 높이 올라간다 — 벌이 아니라 보상(ADR-0015)", () => {
  const early = portalRiseSchedule(PORTAL_MS - PORTAL_GATE_MS);
  const auto = portalRiseSchedule(PORTAL_SPREAD_MS);
  // ⚠️ 기음만 센다 — 배음(sine, f×2)은 1200Hz에서 잘리므로 두 경로의 최댓값이 같아진다.
  //    상행이 어디까지 올라갔나는 기음이 답한다.
  const top = (ns: typeof early) =>
    Math.max(...ns.filter((n) => n.type === "triangle" && n.from !== 246.94).map((n) => n.from));
  assert.ok(top(early) > top(auto), `일찍 ${top(early)}Hz vs 자동 ${top(auto)}Hz — 더 높이 올라가야 한다`);
  // 그러나 늦게 밀어도 한 옥타브(C4→C5)는 온전히 넘긴다 — 늦음이 손해가 아니다
  assert.ok(top(auto) >= 523.25, "자동 경로도 최소 한 옥타브는 오른다");
});

test("사다리 음은 전부 C장5음계(C D E G A) 안에 있다 — 게임곡 어느 코드 위에서도 불협이 없다", () => {
  // 옥타브를 접어 한 옥타브 안의 음정 클래스로 비교한다
  const classes = [261.63, 293.66, 329.63, 392.0, 440.0];
  for (const f of PENTATONIC_LADDER) {
    let x = f;
    while (x >= 523.25) x /= 2;
    assert.ok(classes.some((s) => Math.abs(s - x) < 0.5), `${f}Hz는 C 펜타토닉이 아니다`);
  }
});

test("자동 경로의 상행은 C4에서 시작해 한 옥타브를 넘어 닫는다", () => {
  assert.equal(PENTATONIC_RISE.length, PORTAL_SPREAD_MS / PORTAL_SNAP_MS);
  assert.ok(Math.abs(PENTATONIC_RISE[0] - 261.63) < 0.01, "C4에서 시작");
  assert.ok(PENTATONIC_RISE[PENTATONIC_RISE.length - 1] >= 523.25, "최소 C5까지 오른다");
});

test("사다리는 최장 파문(가장 이른 탭)을 감당할 만큼 길다", () => {
  const longest = PORTAL_MS - PORTAL_GATE_MS;
  assert.ok(
    PENTATONIC_LADDER.length >= longest / PORTAL_SNAP_MS,
    `사다리 ${PENTATONIC_LADDER.length}음으로는 ${longest}ms 파문(${longest / PORTAL_SNAP_MS}음)을 못 채운다`,
  );
});

test("도착 반짝을 넣지 않는다 — 도착의 소리는 게임곡 첫 마디 그 자체", () => {
  for (const r of RELEASES) {
    const sched = portalIntroSchedule(r);
    const spread = PORTAL_MS - r;
    // 마지막 상행 음이 시작하는 시각. 이 이후에 시작하는 음이 있으면
    // 그건 게임곡 다운비트와 겹치는 도착 효과음이다.
    const lastAt = r + (spread / PORTAL_SNAP_MS - 1) * PORTAL_SNAP_MS;
    const after = sched.filter((n) => n.delayMs > lastAt);
    assert.deepEqual(after, [], `릴리즈 ${r}ms: 마지막 상행 음 이후에 시작하는 음이 있다`);
  }
});

test("8분음표 = 게임곡 격자와 같은 값 (전주와 곡이 같은 시계를 쓴다)", () => {
  assert.equal(PORTAL_SNAP_MS, (__music.BEAT / 2) * 1000);
});

test("탭 경로 전체가 정합한다 — 스냅된 릴리즈마다 상행이 딱 떨어지고 도착이 고정", () => {
  for (let tap = 0; tap <= PORTAL_MS; tap += 41) {
    const r = snapSpreadStart(tap);
    const spread = PORTAL_MS - r;
    const rise = portalRiseSchedule(spread);
    const end = Math.max(...rise.map((n) => n.delayMs + n.durMs)) + r;
    assert.ok(end <= PORTAL_MS, `탭 ${tap}ms → 전주 끝 ${end}ms가 도착을 넘는다`);
    assert.ok(end >= PORTAL_MS - 120, `탭 ${tap}ms → 전주 끝 ${end}ms, 도착 전 무음`);
  }
});
