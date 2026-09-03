import test from "node:test";
import assert from "node:assert/strict";
import { resolveDraftMode } from "./draftMode.ts";

/**
 * [ADR-0053] 초안/라이브 판정의 계약.
 *
 * 이 판정이 틀리면 조용히 틀린다 — `live`를 `draft`로 읽으면 멀쩡한 DB row 대신 초안이 서고,
 * `draft`를 `live`로 읽으면 초상 업로드가 throw한다. 그래서 네 조합을 전수로 잠근다.
 */

test("세션 해석 중에는 판정하지 않는다", () => {
  assert.equal(resolveDraftMode({ authLoading: true, isLoggedIn: false, wallLifted: true }), "wait");
  assert.equal(resolveDraftMode({ authLoading: true, isLoggedIn: true, wallLifted: true }), "wait");
  assert.equal(resolveDraftMode({ authLoading: true, isLoggedIn: false, wallLifted: false }), "wait");
});

test("로그인했으면 어느 조합에서도 live — 오늘 경로가 바뀌지 않는다 (S8)", () => {
  for (const wallLifted of [true, false]) {
    assert.equal(resolveDraftMode({ authLoading: false, isLoggedIn: true, wallLifted }), "live");
  }
});

test("🔴 벽이 서 있으면 draft가 존재하지 않는다 (S11)", () => {
  // ADR-0031 §5가 지운 「조용한 붕괴」를 되살리지 않기 위한 잠금이다.
  // 벽이 서 있는 상태의 비로그인 방문자는 게이트가 막아야 하는 대상이지 초안 대상이 아니다 —
  // 그를 draft로 부르면 "채팅은 되는데 아무것도 저장되지 않는" 그 상태가 이름만 바꿔 돌아온다.
  assert.equal(resolveDraftMode({ authLoading: false, isLoggedIn: false, wallLifted: false }), "live");
});

test("벽이 걷혔고 비로그인이면 draft", () => {
  assert.equal(resolveDraftMode({ authLoading: false, isLoggedIn: false, wallLifted: true }), "draft");
});

test("🔴 [전수] draft는 오직 한 조합에서만 나온다", () => {
  // 새 인자가 생기거나 조건이 느슨해지면 여기가 먼저 깨진다.
  const drafts: string[] = [];
  for (const authLoading of [true, false]) {
    for (const isLoggedIn of [true, false]) {
      for (const wallLifted of [true, false]) {
        if (resolveDraftMode({ authLoading, isLoggedIn, wallLifted }) === "draft") {
          drafts.push(`${authLoading}/${isLoggedIn}/${wallLifted}`);
        }
      }
    }
  }
  assert.deepEqual(drafts, ["false/false/true"]);
});
