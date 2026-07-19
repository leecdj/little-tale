import { test } from "node:test";
import assert from "node:assert/strict";
import { withDeadline } from "./withDeadline.ts";

/** 영원히 settle되지 않는 프라미스 — 조연 초상 호출이 응답 없이 멈춘 상황의 모사. */
const never = <T,>(): Promise<T> => new Promise<T>(() => {});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("음성 대조: 데드라인이 없으면 영영 settle되지 않는다 (이 결함이 실재함을 고정)", async () => {
  let settled = false;
  void never<string>().then(() => { settled = true; });
  await sleep(60);
  // 데드라인 없이는 60ms가 지나도 그대로 — PreviewStory가 무한 대기하던 원인.
  assert.equal(settled, false);
});

test("데드라인 초과 시 fallback으로 resolve한다 (무한 대기 탈출)", async () => {
  const t0 = Date.now();
  const out = await withDeadline<string | null>(never<string>(), 30, null);
  assert.equal(out, null);
  // 실제로 기다렸다가 빠져나왔는지 — 즉시 null을 뱉는 가짜 통과가 아님을 확인.
  assert.ok(Date.now() - t0 >= 25, `너무 빨리 반환됨: ${Date.now() - t0}ms`);
});

test("정상 경로 무변경: 제시간에 끝나면 원래 값을 그대로 돌려준다", async () => {
  const out = await withDeadline(Promise.resolve({ url: "https://x/p.png" }), 1000, null);
  assert.deepEqual(out, { url: "https://x/p.png" });
});

test("정상 경로 무변경: fallback이 성공값을 덮어쓰지 않는다", async () => {
  const slowButInTime = sleep(10).then(() => "real");
  assert.equal(await withDeadline<string | null>(slowButInTime, 200, null), "real");
});

test("거부는 그대로 전파한다 — 호출부의 try/catch 계약을 바꾸지 않는다", async () => {
  await assert.rejects(
    () => withDeadline(Promise.reject(new Error("boom")), 1000, null),
    /boom/,
  );
});

test("타이머 누수 없음: 빨리 끝나도 데드라인 타이머가 프로세스를 붙잡지 않는다", async () => {
  // clearTimeout이 빠지면 node --test가 이 타이머 때문에 종료를 지연한다.
  await withDeadline(Promise.resolve(1), 60_000, 0);
  assert.ok(true);
});
