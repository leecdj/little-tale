/**
 * clientFunnelStages.test.ts — 클라 단계 목록 ↔ 서버 화이트리스트 **동기화 가드**.
 *
 * 왜 필요한가 — 실제로 깨졌다(2026-08-01 발견): `src/lib/funnelClient.ts`에 계측 7종이
 * 추가됐는데(`f1b707e8`·`8b4e8be6`) 서버 목록은 그대로라, `track-funnel`이 전부
 * 400 "unknown stage"로 거부했다. `trackFunnel`은 실패를 삼키므로 **계측이 있는 줄 알고
 * 0건이 쌓였다.** 광고 출처 접미사(`landing_view__insta`)도 exact match에 걸려 100% 죽었다.
 *
 * 🔴 지키는 것: **한쪽만 고치면 CI가 막는다.** 계측은 조용히 죽는 게 최악이다 —
 * 대시보드에 0이 찍히면 "그 일이 안 일어났다"로 읽히지, "계측이 죽었다"로는 안 읽힌다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { CLIENT_FUNNEL_STAGES, normalizeClientFunnelStage } from "./clientFunnelStages.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** `src/lib/funnelClient.ts`의 union 타입에서 단계 리터럴을 뽑는다. */
function clientDeclaredStages(): string[] {
  const src = readFileSync(join(repoRoot, "src", "lib", "funnelClient.ts"), "utf8");
  const decl = src.slice(src.indexOf("export type ClientFunnelStage"));
  const body = decl.slice(0, decl.indexOf(";"));
  return [...body.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
}

test("[퍼널] 클라가 보내는 모든 단계가 서버 화이트리스트에 있다", () => {
  const client = clientDeclaredStages();
  assert.ok(client.length >= 7, `클라 단계 추출 실패(${client.length}건) — 타입 선언 형태가 바뀌었나`);
  const server = new Set<string>(CLIENT_FUNNEL_STAGES);
  const missing = client.filter((s) => !server.has(s));
  assert.deepEqual(
    missing,
    [],
    `서버 화이트리스트에 없는 클라 단계 ${missing.length}건 — track-funnel이 400으로 거부해 조용히 0건이 된다: ${missing.join(", ")}`,
  );
});

test("[퍼널] 기본 단계는 그대로 통과, 미등록 단계는 거부", () => {
  assert.equal(normalizeClientFunnelStage("paywall_shown"), "paywall_shown");
  assert.equal(normalizeClientFunnelStage("hint_card_art_missing"), "hint_card_art_missing");
  assert.equal(normalizeClientFunnelStage("bogus_stage"), null);
  assert.equal(normalizeClientFunnelStage(123), null);
  assert.equal(normalizeClientFunnelStage(null), null);
});

test("[퍼널] 등록 출처는 접미사 유지 — 광고별 분해가 실제로 산다", () => {
  assert.equal(normalizeClientFunnelStage("landing_view__insta"), "landing_view__insta");
  assert.equal(normalizeClientFunnelStage("payment_started__kakao"), "payment_started__kakao");
});

test("[퍼널] 미등록 출처는 거부가 아니라 __other로 접는다", () => {
  // 새 광고를 붙였는데 배포를 안 했다고 계측이 통째로 죽으면 목록의 존재 이유가 없다.
  assert.equal(normalizeClientFunnelStage("landing_view__zzunknown"), "landing_view__other");
  // 카디널리티 폭발 차단 — 임의 문자열이 그대로 카운터 키가 되지 않는다.
  assert.equal(normalizeClientFunnelStage("landing_view__aaaaaaaaaaaa"), "landing_view__other");
});

test("[퍼널] 접미사가 형식 불량이면 기본 단계로 떨어뜨린다(거부 아님)", () => {
  assert.equal(normalizeClientFunnelStage("landing_view__"), "landing_view");
  assert.equal(normalizeClientFunnelStage("landing_view__TOO_LONG_AND_UPPER"), "landing_view");
});

test("[퍼널] 단계 이름이 미등록이면 접미사가 붙어도 거부", () => {
  assert.equal(normalizeClientFunnelStage("bogus__insta"), null);
});
