import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveChildProfile, __resetChildProfileInFlight } from "./childProfileCore.ts";

/**
 * 이 파일이 잠그는 것은 **타이밍 규칙**이다(옛 `waitForValue.test.ts`의 승계).
 * 규칙 둘이 동시에 성립해야 한다:
 *   ① 프로필이 준비되기 전에 "책이 없어요"로 확정하지 않는다  (감사 §B P0-5)
 *   ② 준비될 수 **없는** 상태(로그아웃)에서는 1ms도 기다리지 않는다 (2026-08-04 8초 정체)
 * ①만 지키면 옛 결함, ②만 지키면 옛 P0-5로 되돌아간다.
 */

/** 가짜 시계 — 실시간 없이 검증한다(테스트가 느려지면 아무도 안 돌린다). */
function fakeClock() {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => { t += ms; } };
}

test("캐시가 있으면 즉시 반환 — 세션 확인도 적재도 하지 않는다(정상 경로 지연 0)", async () => {
  __resetChildProfileInFlight();
  let sessionChecks = 0, ensures = 0;
  const id = await resolveChildProfile({
    readCached: () => "profile-cached",
    hasLoginSession: async () => { sessionChecks++; return true; },
    ensure: async () => { ensures++; return "profile-fresh"; },
  });
  assert.equal(id, "profile-cached");
  assert.equal(sessionChecks, 0, "이미 아는 값에 왕복을 더하면 첫 렌더가 느려진다");
  assert.equal(ensures, 0);
});

test("로그아웃이면 기다리지 않고 즉시 null — 8초 정체의 본체", async () => {
  __resetChildProfileInFlight();
  const c = fakeClock();
  let ensures = 0;
  const id = await resolveChildProfile({
    readCached: () => null,
    hasLoginSession: async () => false,
    ensure: async () => { ensures++; return "never"; },
    sleep: c.sleep,
  });
  assert.equal(id, null);
  assert.equal(ensures, 0, "로그아웃 상태에서 프로필을 만들려 들면 안 된다");
  assert.equal(c.now(), 0, "🔴 기다려도 절대 안 채워지는 값을 기다리면 안 된다");
});

test("로그인했고 캐시가 없으면 적재를 **직접 실행**하고 그 결과를 기다린다", async () => {
  __resetChildProfileInFlight();
  let ensures = 0;
  const id = await resolveChildProfile({
    readCached: () => null,
    hasLoginSession: async () => true,
    ensure: async () => { ensures++; return "profile-loaded"; },
  });
  assert.equal(id, "profile-loaded", "준비 전에 '없음'으로 확정하면 감사 P0-5가 재발한다");
  assert.equal(ensures, 1);
});

test("동시 호출은 적재 1회로 합친다 — 탭 둘이 각자 부르면 왕복이 2배가 된다", async () => {
  __resetChildProfileInFlight();
  let ensures = 0;
  let release: (v: string) => void = () => {};
  const gate = new Promise<string>((r) => { release = r; });
  const deps = {
    readCached: () => null,
    hasLoginSession: async () => true,
    ensure: async () => { ensures++; return gate; },
  };
  const both = Promise.all([resolveChildProfile(deps), resolveChildProfile(deps)]);
  release("profile-shared");
  assert.deepEqual(await both, ["profile-shared", "profile-shared"]);
  assert.equal(ensures, 1, "실측에서 /auth/v1/user 3회·child_profiles 2회 중복이 관측됐다");
});

test("적재가 매달리면 상한에서 null — 스켈레톤 영구 고착이 빈 화면보다 나쁘다", async () => {
  __resetChildProfileInFlight();
  const c = fakeClock();
  const id = await resolveChildProfile({
    readCached: () => null,
    hasLoginSession: async () => true,
    ensure: () => new Promise<string>(() => {}), // 영원히 안 끝남
    timeoutMs: 12000,
    sleep: c.sleep,
  });
  assert.equal(id, null, "null은 '없다'가 아니라 '모르겠다' — 호출부가 그렇게 다뤄야 한다");
  assert.equal(c.now(), 12000);
});

test("적재가 던져도 화면을 죽이지 않는다 — null로 접고 넘어간다", async () => {
  __resetChildProfileInFlight();
  const id = await resolveChildProfile({
    readCached: () => null,
    hasLoginSession: async () => true,
    ensure: async () => { throw new Error("network down"); },
  });
  assert.equal(id, null);
});

test("localStorage가 막힌 환경(프라이빗 모드)에서도 throw하지 않는다", async () => {
  __resetChildProfileInFlight();
  const id = await resolveChildProfile({
    readCached: () => { throw new Error("blocked"); },
    hasLoginSession: async () => false,
    ensure: async () => "never",
  });
  assert.equal(id, null);
});
