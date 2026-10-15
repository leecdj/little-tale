/**
 * demand_gate.test.ts — 수요 게이트의 순수 판정 고정.
 *
 * `review_gate.test.ts`와 같은 자리를 지킨다: **오탐도 미탐만큼 나쁘다.**
 * 오탐이 나면 사람이 `--no-verify`를 습관화하고, 그 순간 게이트 전체가 죽는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEMAND_RULES,
  needsDemandProof,
  parseLedger,
  findDemandTrailer,
  unprovenHypos,
  blockMessage,
} from "./demand_gate.ts";

test("[경로] 기능 폴더 밖은 요구하지 않는다 — 수요 테스트 자체가 막히면 안 된다", () => {
  const paths = [
    "docs/DEMAND-TESTS.md",
    "src/pages/EnglishLanding.tsx", // 가짜문이 서는 자리 = 수요 테스트 코드
    "src/lib/funnelClient.ts", // 계측
    "supabase/functions/_shared/clientFunnelStages.ts",
    "scripts/demand_gate.ts",
  ];
  assert.equal(needsDemandProof(paths).required, false);
});

test("[경로] 세 기능 폴더는 각자의 가설을 요구한다", () => {
  const cases: Array<[string, string]> = [
    ["src/components/voice/RecordPage.tsx", "A1"],
    ["src/lib/voice/recorder.ts", "A1"],
    ["src/hooks/voice/useRecorder.ts", "A1"],
    ["src/lib/level/levelLabel.ts", "C1"],
    ["src/components/parent/OnePager.tsx", "D1"],
  ];
  for (const [path, hypo] of cases) {
    const v = needsDemandProof([path]);
    assert.equal(v.required, true, `${path}가 안 걸렸다`);
    assert.equal(v.hits[0].hypo, hypo, `${path}의 가설이 틀렸다`);
  }
});

test("[경로] 이름이 비슷한 이웃은 오탐하지 않는다", () => {
  // `voice`·`level`·`parent`가 **폴더 경계**로만 걸려야 한다.
  const innocent = [
    "src/lib/voiceBible.ts",
    "src/lib/levelUnification.ts",
    "src/components/ParentTalkCard.tsx",
    "src/components/appendix/ParentTalkCard.tsx",
    "supabase/functions/_shared/tts/personas.ts",
  ];
  for (const p of innocent) {
    assert.equal(needsDemandProof([p]).required, false, `${p}가 오탐됐다`);
  }
});

test("[경로] _versions 백업은 소스가 아니다", () => {
  assert.equal(needsDemandProof(["src/lib/voice/_versions/recorder.ts"]).required, false);
});

test("[경로] 한 경로는 한 가설만 — 중복으로 쌓이지 않는다", () => {
  const v = needsDemandProof(["src/lib/voice/a.ts", "src/lib/voice/a.ts", "src/lib/voice/b.ts"]);
  assert.equal(v.hits.length, 2);
});

test("[원장] 판정을 가설별로 읽는다", () => {
  const md = [
    "# 수요 원장",
    "",
    "### A1 · 아이 목소리",
    "- 통과선: 세 가짜문 중 1위",
    "- 판정: PASS",
    "",
    "### C1 · 레벨 표시",
    "- 판정: 미정",
    "",
    "### D1 · 부모 한 장",
    "- 판정: FAIL",
  ].join("\n");
  const led = parseLedger(md);
  assert.equal(led.get("A1"), "PASS");
  assert.equal(led.get("C1"), "미정");
  assert.equal(led.get("D1"), "FAIL");
});

test("[원장] 🔴 블록 경계를 지킨다 — 다음 가설의 판정을 앞 가설의 것으로 읽지 않는다", () => {
  const md = ["### A1 · 제목", "- 결과: 아직", "", "### C1 · 제목", "- 판정: PASS"].join("\n");
  const led = parseLedger(md);
  assert.equal(led.has("A1"), false, "A1에 판정 줄이 없는데 값이 생겼다");
  assert.equal(led.get("C1"), "PASS");
});

test("[원장] 알 수 없는 판정 문자열은 미정으로 떨어진다 — 오타가 통과를 만들지 않는다", () => {
  const led = parseLedger("### A1 · 제목\n- 판정: pass\n");
  assert.equal(led.get("A1"), "미정");
});

test("[판정] PASS면 통과, 그 밖은 막는다", () => {
  const v = needsDemandProof(["src/lib/voice/recorder.ts"]);
  assert.equal(unprovenHypos(v, new Map([["A1", "PASS" as const]])).length, 0);
  assert.equal(unprovenHypos(v, new Map([["A1", "보류" as const]])).length, 1);
  assert.equal(unprovenHypos(v, new Map()).length, 1, "원장에 가설이 없으면 미정 = 막는다");
});

test("[트레일러] Demand-skip만 탈출구다 — 자기신고 통과는 없다", () => {
  assert.equal(findDemandTrailer(["feat: x\n\nDemand-skip: 스파이크"]).kind, "skipped");
  assert.equal(findDemandTrailer(["feat: x\n\nDemand: A1 PASS"]).kind, null);
  assert.equal(findDemandTrailer(["feat: x"]).kind, null);
});

test("[안내문] 막을 때 가설·판정·경로·절차가 다 들어간다", () => {
  const v = needsDemandProof(["src/lib/voice/recorder.ts"]);
  const msg = blockMessage(v, unprovenHypos(v, new Map()));
  assert.match(msg, /A1/);
  assert.match(msg, /미정/);
  assert.match(msg, /recorder\.ts/);
  assert.match(msg, /DEMAND-TESTS\.md/);
  assert.match(msg, /Demand-skip/);
});

/**
 * 🔴 **합성 문자열이 아니라 실제 파일을 읽는다** (2026-10-13 reviewer [심각]).
 * 초판은 `parseLedger` 테스트 입력이 전부 합성이라 12건이 다 통과했는데, 실제 원장은
 * 라벨이 볼드(`- **판정**: 미정`)여서 **한 줄도 파싱되지 않았다.** 테스트가 통과하는데
 * 게이트가 영원히 안 열리는 상태였다. 아래 셋이 그 조합을 다시 못 만들게 막는다.
 */
const LEDGER = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "DEMAND-TESTS.md"),
  "utf8",
);

test("🔴 [원장 실물] 세 가설이 실제 파일에서 파싱된다 — 형식 드리프트 차단", () => {
  const led = parseLedger(LEDGER);
  for (const hypo of ["A1", "C1", "D1"]) {
    assert.ok(led.has(hypo), `원장에서 ${hypo}를 못 읽었다 — 라벨 형식이 파서와 어긋났다`);
  }
});

test("🔴 [원장 실물] 규칙의 모든 가설이 원장에 있다 — 둘이 갈리면 게이트가 안 열린다", () => {
  const led = parseLedger(LEDGER);
  for (const r of DEMAND_RULES) {
    assert.ok(led.has(r.hypo), `규칙의 ${r.hypo}가 원장에 없다 — 그 폴더는 영구 차단된다`);
  }
});

test("[원장 실물] 지금은 셋 다 미정이다 — PASS가 섰으면 그 가설 규칙을 지워야 한다", () => {
  const led = parseLedger(LEDGER);
  for (const hypo of ["A1", "C1", "D1"]) {
    assert.equal(led.get(hypo), "미정", `${hypo}가 미정이 아니다 — 닫혔으면 규칙도 같이 정리한다`);
  }
});

test("[원장] 강조 표시가 붙어도 읽는다 — 볼드·백틱·언더바", () => {
  for (const line of ["- **판정**: PASS", "- *판정*: PASS", "- `판정`: PASS", "- 판정: **PASS**"]) {
    const led = parseLedger(`### A1 · 제목\n${line}\n`);
    assert.equal(led.get("A1"), "PASS", `${line}을 못 읽었다`);
  }
});

test("🔴 [원장] 상위 헤딩에서 블록이 닫힌다 — 다른 절의 판정이 앞 가설에 귀속되지 않는다", () => {
  const md = ["### A1 · 제목", "- 통과선: x", "", "## 닫힌 가설", "- 판정: PASS"].join("\n");
  assert.equal(parseLedger(md).has("A1"), false);
});

test("[원장] 코드펜스 안의 예시는 판정이 아니다 — 문서가 자기를 통과시키지 않는다", () => {
  const md = ["### A1 · 제목", "```", "- 판정: PASS", "```", "- 판정: 미정"].join("\n");
  assert.equal(parseLedger(md).get("A1"), "미정");
});

test("[경로] Edge 쪽 같은 기능도 걸린다 — 백엔드로 우회할 수 없다", () => {
  const cases: Array<[string, string]> = [
    ["supabase/functions/voice-upload/index.ts", "A1"],
    ["supabase/functions/_shared/level/levelDial.ts", "C1"],
    ["supabase/functions/parent-summary/index.ts", "D1"],
  ];
  for (const [path, hypo] of cases) {
    const v = needsDemandProof([path]);
    assert.equal(v.required, true, `${path}가 안 걸렸다`);
    assert.equal(v.hits[0].hypo, hypo);
  }
  // 이웃 함수는 오탐하지 않는다
  for (const p of ["supabase/functions/generate-tts/index.ts", "supabase/functions/_shared/tts/personas.ts"]) {
    assert.equal(needsDemandProof([p]).required, false, `${p}가 오탐됐다`);
  }
});

test("[목록] 규칙의 가설 번호는 원장 형식(영문 1자 + 숫자)을 따른다", () => {
  for (const r of DEMAND_RULES) {
    assert.match(r.hypo, /^[A-Z]\d+$/, `${r.hypo}는 원장이 못 찾는 꼴이다`);
    assert.ok(r.why.length > 10, `${r.hypo}의 이유가 비었다 — 막힌 사람이 무엇을 재야 할지 모른다`);
  }
});
