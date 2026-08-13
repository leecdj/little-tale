import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { pingResponse } from "./pingProbe.ts";

/**
 * 감시 대상 함수 — `docs/audits/patches/OBS-P0-002.md`의 모니터 표와 **같은 목록**이어야 한다.
 *
 * 늘리는 것은 자유지만, 늘렸으면 그 문서의 표도 함께 고친다. 줄이려면 근거가 필요하다 —
 * 이 셋은 "죽으면 아이가 책을 못 만드는" 경로다(삽화·초상·대화).
 */
const MONITORED = ["generate-images", "generate-character-images", "story-questions"];

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceOf = (fn: string) => readFileSync(join(fnRoot, fn, "index.ts"), "utf8");

/**
 * 주석을 공백으로 지우되 **줄 수와 열 위치는 보존**한다.
 *
 * ⚠️ 이 처리가 없으면 가드가 자기 주석에 걸린다 — 배선부의 주석이 순서 규칙을 설명하느라
 * `req.json()`을 그대로 인용하고 있어서, 그 주석 줄이 "본문 파싱 위치"로 잘못 집힌다
 * (이 테스트를 처음 돌렸을 때 실제로 3개 함수 전부 오탐했다).
 */
const stripComments = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));

/** 정규식이 처음 걸리는 줄 번호(1-based, 주석 제외). 없으면 -1. */
function lineOf(src: string, pattern: RegExp): number {
  const lines = stripComments(src).split("\n");
  for (let i = 0; i < lines.length; i++) if (pattern.test(lines[i])) return i + 1;
  return -1;
}

test("?ping=1 이면 200 'ok'를 준다 — 감시가 상태코드만으로 생사를 가른다", async () => {
  const res = pingResponse(new Request("https://x.test/fn?ping=1"));
  assert.ok(res, "ping=1인데 null을 돌려줬다");
  assert.equal(res.status, 200);
  assert.equal(await res.text(), "ok");
});

test("ping이 없거나 다른 값이면 null — 평소 경로를 막지 않는다", () => {
  for (const url of [
    "https://x.test/fn",
    "https://x.test/fn?ping=0",
    "https://x.test/fn?ping=true",
    "https://x.test/fn?other=1",
  ]) {
    assert.equal(pingResponse(new Request(url)), null, `${url}에서 평소 경로를 가로챘다`);
  }
});

test("ping 응답은 캐시되지 않는다 — 캐시된 200은 죽은 함수를 살아 있다고 말한다", () => {
  const res = pingResponse(new Request("https://x.test/fn?ping=1"));
  assert.equal(res?.headers.get("cache-control"), "no-store");
});

/**
 * 🔴 배선 가드 — producer만 있고 consumer 0건이면 orphan이다(CLAUDE.md 객관성 규칙).
 *
 * `pingProbe.ts`는 **불려야만** 의미가 있다. 만들어 두고 안 부르면 감시는 계속 빨간불이거나
 * (더 나쁘게) 살아 있는데 죽은 것으로 보인다. `deno check`는 CI에 없으므로 import 누락도
 * 여기서 잡는다.
 */
test("🔴 감시 대상 함수가 pingProbe를 import하고 실제로 호출한다", () => {
  const missing: string[] = [];
  for (const fn of MONITORED) {
    const src = sourceOf(fn);
    if (!/from\s+["']\.\.\/_shared\/pingProbe\.ts["']/.test(src)) missing.push(`${fn}: import 없음`);
    if (!/pingResponse\(req\)/.test(src)) missing.push(`${fn}: 호출 없음`);
  }
  assert.deepEqual(missing, [], `pingProbe가 배선되지 않았다:\n  ${missing.join("\n  ")}`);
});

/**
 * 🔴 순서 불변식 — `req.json()`보다 **먼저** 불러야 한다.
 *
 * 뒤에 두면 맨몸 GET이 본문 파싱에서 먼저 터져 500을 돌려주고, **살아 있는 함수가 죽은 것으로
 * 보인다.** 감시가 거짓말을 시작하는 순간이고, 코드를 읽어서는 눈에 띄지 않는 종류의 실수다.
 */
test("🔴 pingResponse 호출이 req.json()보다 먼저 온다 — 뒤면 산 함수가 죽은 것으로 보인다", () => {
  const wrong: string[] = [];
  for (const fn of MONITORED) {
    const src = sourceOf(fn);
    const ping = lineOf(src, /pingResponse\(req\)/);
    const parse = lineOf(src, /req\.json\(\)/);
    if (ping === -1 || parse === -1) continue; // 배선 가드가 따로 잡는다
    if (ping > parse) wrong.push(`${fn}: ping ${ping}줄 > req.json() ${parse}줄`);
  }
  assert.deepEqual(wrong, [], `ping이 본문 파싱보다 뒤에 있다:\n  ${wrong.join("\n  ")}`);
});
