import { test } from "node:test";
import assert from "node:assert/strict";
import { waitForValue } from "./waitForValue.ts";

/** 가짜 시계 — 실시간 없이 타이밍 규칙만 검증한다(테스트가 느려지면 아무도 안 돌린다). */
function fakeClock() {
  let t = 0;
  return {
    now: () => t,
    sleep: async (ms: number) => { t += ms; },
    advance: (ms: number) => { t += ms; },
  };
}

test("이미 준비된 값은 즉시 반환 — 정상 경로에 지연을 더하지 않는다", async () => {
  const c = fakeClock();
  let reads = 0;
  const v = await waitForValue(() => { reads++; return "profile-1"; }, { now: c.now, sleep: c.sleep });
  assert.equal(v, "profile-1");
  assert.equal(reads, 1, "준비된 값에도 폴링하면 첫 렌더가 느려진다");
  assert.equal(c.now(), 0, "기다리지 않아야 한다");
});

test("나중에 준비되면 그때 반환한다 — 이게 이 파일의 존재 이유", async () => {
  const c = fakeClock();
  let reads = 0;
  const v = await waitForValue(
    () => (++reads >= 4 ? "profile-late" : null),
    { now: c.now, sleep: c.sleep, intervalMs: 100 },
  );
  assert.equal(v, "profile-late");
  assert.equal(c.now(), 300, "간격×(시도-1)만큼만 기다려야 한다");
});

test("시간이 다 되면 null — 무한 대기 금지(스켈레톤 영구 고착이 빈 화면보다 나쁘다)", async () => {
  const c = fakeClock();
  const v = await waitForValue(() => null, { now: c.now, sleep: c.sleep, timeoutMs: 500, intervalMs: 100 });
  assert.equal(v, null);
  assert.ok(c.now() >= 500, `타임아웃 전에 포기했다: ${c.now()}ms`);
  assert.ok(c.now() < 1000, `타임아웃을 한참 넘겨 기다렸다: ${c.now()}ms`);
});

test("read가 던져도 계속 시도한다 — 프라이빗 모드 localStorage 등", async () => {
  const c = fakeClock();
  let reads = 0;
  const v = await waitForValue(
    () => { reads++; if (reads < 3) throw new Error("SecurityError"); return "ok"; },
    { now: c.now, sleep: c.sleep, intervalMs: 50 },
  );
  assert.equal(v, "ok");
});

test("빈 문자열은 '아직 없음'으로 본다 — localStorage는 빈 값을 돌려줄 수 있다", async () => {
  const c = fakeClock();
  let reads = 0;
  const v = await waitForValue(
    () => (++reads >= 2 ? "real-id" : ""),
    { now: c.now, sleep: c.sleep, intervalMs: 10 },
  );
  assert.equal(v, "real-id");
});

test("0·false는 유효한 값이다 — 빈 문자열과 섞으면 안 된다", async () => {
  const c = fakeClock();
  assert.equal(await waitForValue<number>(() => 0, { now: c.now, sleep: c.sleep }), 0);
  assert.equal(await waitForValue<boolean>(() => false, { now: c.now, sleep: c.sleep }), false);
});

test("기본 타임아웃은 넉넉하다(8s) — 짧으면 '책이 없어요' 거짓말이 돌아온다", async () => {
  // 2026-07-31 실측: 4s는 부족했다. 프로필 적재는 왕복 3회(익명 로그인 → 조회 → 생성)라
  // 회선이 느리면 넘긴다 — 지연 주입 브라우저 실측에서 타임아웃 → 조회 0회로 재현됐다.
  // 두 실패의 무게가 다르다: 짧으면 거짓 빈 상태, 길면 스켈레톤이 조금 더. 후자가 가볍다.
  const c = fakeClock();
  const v = await waitForValue(() => null, { now: c.now, sleep: c.sleep });
  assert.equal(v, null);
  assert.ok(c.now() >= 8000, `기본 타임아웃이 8초보다 짧다: ${c.now()}ms`);
});
