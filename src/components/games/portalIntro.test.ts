import test from "node:test";
import assert from "node:assert/strict";
import { portalIntroSchedule, PENTATONIC_RISE } from "./portalIntro.ts";
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS } from "./portalTiming.ts";
import { __music } from "./gameMusic.ts";

test("전주의 마지막 음이 포털 종료 시각을 넘지 않는다 — 게임곡 첫 박에 자리를 내준다", () => {
  const end = Math.max(...portalIntroSchedule().map((n) => n.delayMs + n.durMs));
  assert.ok(end <= PORTAL_MS, `전주 끝 ${end}ms > 포털 ${PORTAL_MS}ms`);
});

test("전주가 포털 끝까지 이어져 무음 구간을 남기지 않는다", () => {
  const end = Math.max(...portalIntroSchedule().map((n) => n.delayMs + n.durMs));
  assert.ok(end >= PORTAL_MS - 120, `전주 끝 ${end}ms — 포털 끝과 120ms 이상 벌어지면 소리가 먼저 죽는다`);
});

test("뜸 구간은 도미넌트(G)로 시작해 해소를 요구한다", () => {
  const pool = portalIntroSchedule().filter((n) => n.delayMs === 0);
  assert.ok(pool.length >= 1, "뜸에 울리는 음이 있어야 한다");
  // G2 = 98Hz, G3 = 196Hz — 둘 다 G
  assert.ok(pool.every((n) => Math.abs(n.from - 98) < 1 || Math.abs(n.from - 196) < 1), "뜸은 G 페달");
  assert.ok(pool.every((n) => n.durMs <= PORTAL_POOL_MS + 40), "뜸 음이 파문 구간을 침범하지 않는다");
});

test("파문은 C 펜타토닉 상행 8분음표 6개 — 3박에 정확히 들어맞는다", () => {
  const eighth = (__music.BEAT / 2) * 1000; // 250ms
  assert.equal(PENTATONIC_RISE.length, 6);
  assert.equal(PENTATONIC_RISE.length * eighth, PORTAL_SPREAD_MS);
  // 상행
  for (let i = 1; i < PENTATONIC_RISE.length; i++) {
    assert.ok(PENTATONIC_RISE[i] > PENTATONIC_RISE[i - 1], `${i}번째 음이 상행이 아니다`);
  }
  // C4에서 시작해 한 옥타브 위 C5로 닫는다
  assert.ok(Math.abs(PENTATONIC_RISE[0] - 261.63) < 0.01);
  assert.ok(Math.abs(PENTATONIC_RISE[5] - 523.25) < 0.01);
});

test("펜타 음은 전부 C장5음계(C D E G A) 안에 있다 — 게임곡 어느 코드 위에서도 불협이 없다", () => {
  const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  for (const f of PENTATONIC_RISE) {
    assert.ok(scale.some((s) => Math.abs(s - f) < 0.01), `${f}Hz는 C 펜타토닉이 아니다`);
  }
});

test("도착 반짝을 넣지 않는다 — 도착의 소리는 게임곡 첫 마디 그 자체", () => {
  const sched = portalIntroSchedule();
  const eighth = PORTAL_SPREAD_MS / PENTATONIC_RISE.length;
  // 마지막 펜타 음(6번째)이 시작하는 시각. 이 이후에 시작하는 음이 있으면
  // 그건 게임곡 다운비트와 겹치는 도착 효과음이다.
  const lastPentaAt = PORTAL_POOL_MS + (PENTATONIC_RISE.length - 1) * eighth;
  const after = sched.filter((n) => n.delayMs > lastPentaAt);
  assert.deepEqual(after, [], "마지막 펜타 음 이후에 시작하는 음이 있으면 안 된다");
});
