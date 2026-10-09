/**
 * funnelSourceAdmit.test.ts — 목록 밖 꼬리표 자동 접수의 자[尺]. PII 0 계약(검수 지적 2026-10-09)이 핵심이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isAdmissibleTag, normalizeFunnelSource, unregisteredFunnelSource } from "./clientFunnelStages.ts";
import { admitFunnelSource } from "./funnelSourceAdmit.ts";

const db = (answer: boolean, calls: string[] = []) => ({
  rpc: (_fn: string, args: Record<string, unknown>) => {
    calls.push(String(args.p_tag));
    return Promise.resolve({ data: answer, error: null });
  },
});

test("🔴 전화번호처럼 생긴 값은 꼬리표로 받지 않는다 — 원장·카운터에 영구히 남는다", () => {
  for (const v of ["01012345678", "123456", "a1234567", "0101234"]) {
    assert.equal(unregisteredFunnelSource(v), null, v);
  }
  assert.equal(isAdmissibleTag("t3sok"), true);
  assert.equal(isAdmissibleTag("kakao2026"), true, "숫자 4자리는 날짜 꼬리표로 흔하다");
});

test("목록에 있는 꼬리표는 DB에 묻지 않는다 · 목록 밖은 DB가 받으면 제 이름", async () => {
  const calls: string[] = [];
  assert.equal(await admitFunnelSource(db(true, calls), "igbio", normalizeFunnelSource("igbio")), "igbio");
  assert.deepEqual(calls, []);
  assert.equal(await admitFunnelSource(db(true, calls), "kakaoch", normalizeFunnelSource("kakaoch")), "kakaoch");
  assert.deepEqual(calls, ["kakaoch"]);
});

test("DB가 거절(하루 상한)하거나 실패하면 종전처럼 other — 계측이 결제를 막지 않는다", async () => {
  assert.equal(await admitFunnelSource(db(false), "kakaoch", "other"), "other");
  const broken = { rpc: () => Promise.reject(new Error("down")) };
  assert.equal(await admitFunnelSource(broken, "kakaoch", "other"), "other");
});

test("원장 값은 다시 접지 않는다(stored) — 방문과 결제가 같은 이름으로 선다", () => {
  assert.equal(normalizeFunnelSource("kakaoch", { stored: true }), "kakaoch");
  assert.equal(normalizeFunnelSource("kakaoch"), "other");
});
