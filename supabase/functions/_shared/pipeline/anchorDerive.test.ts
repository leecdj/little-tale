/**
 * anchorDerive.test.ts — «벌거벗은 15장 앵커» 재발 가드 (10장 전환 Phase 2 · ADR-0047).
 *
 * ## 왜 (2026-08-30 N=10 예행)
 * `CLIMAX_PAGE`(=11)·`DARKEST_PAGE`(=9) 같은 상수는 이름에 장수가 안 적혀 있어서 «절정 쪽»처럼
 * 읽힌다. 그러나 그건 **15장의** 절정이다. 상수를 10으로 뒤집어도 이 값을 직접 읽는 코드는
 * 계속 11을 말했다 — 프롬프트가 없는 쪽을 시키고(`전(절정, p11에서 일어남)`), 게이트가
 * 마지막 쪽에서만 복선 회수를 인정했다. 예행에서 소비처 8곳이 전부 이 모양이었다.
 *
 * 그래서 앵커를 읽는 자리는 상수가 아니라 `anchorsFor()`를 쓴다. 이 파일은 그 규율을
 * **소스에서** 지킨다 — 런타임 산출물은 N=15에서 옛 코드와 byte-동일하라, 그게 계약이므로
 * 동작만으로는 배선이 살아 있는지 알 수 없다(이 전환에서 두 번 겪었다).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import {
  anchorsFor, climaxBandLabel, climaxRange, PAGE_ANCHORS,
  INCITING_PAGE, DARKEST_PAGE, CLIMAX_PAGE, CIRCLE_BACK_PAGE,
} from "./storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

const ROOTS = ["supabase/functions", "src", "scripts"];
/** 벌거벗은 상수를 **써도 되는** 곳. 이유 없이 늘리지 말 것 — 늘리는 순간 봉인이 약해진다. */
const ALLOWED = new Set([
  // 소유자 — 여기서 값이 정의되고 PAGE_ANCHORS[15]가 이 상수들로 조립된다.
  "supabase/functions/_shared/pipeline/storyStructure.ts",
  // 좀비 — 임포트 0건(아래 테스트가 그 사실을 검증한다). Phase 4에서 파일째 지운다.
  "supabase/functions/_shared/prompts/animation.ts",
]);
const BARE = /\b(INCITING_PAGE|DARKEST_PAGE|CLIMAX_PAGE|CIRCLE_BACK_PAGE)\b/;
/**
 * 상수를 안 쓰고 **숫자를 그대로 적어** 되돌리는 회귀. 이건 N=15에선 «맞는 값»이라 CI가
 * 통과시킨다 — 예행을 돌려야만 보인다. 그래서 여기서 문자열로 막는다.
 * (아래는 이 커밋이 실제로 걷어낸 문자열들이다. 새 리터럴이 생기면 여기 더한다.)
 */
const FROZEN_LITERAL = /pp\.10-12|Exactly 15 pages|절정\(p11|p11에서 일어남|15페이지 동화 설계/;

function walk(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir)) {
    if (e === "node_modules" || e === "dist" || e.startsWith(".")) continue;
    const p = `${dir}/${e}`;
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.tsx?$/.test(p) && !/\.test\.tsx?$/.test(p)) acc.push(p);
  }
  return acc;
}
/** 🔴 주석부터 걷어낸다 — 안 걷으면 이 가드가 **자기 설명 주석**을 위반으로 잡는다(실제로 겪었다). */
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

test("소스 가드: 프로덕션 코드에 벌거벗은 15장 앵커 상수 0건", () => {
  const offenders: string[] = [];
  for (const root of ROOTS) {
    for (const f of walk(root)) {
      if (ALLOWED.has(f)) continue;
      const body = stripComments(readFileSync(f, "utf8"));
      if (BARE.test(body)) offenders.push(`${f} → ${body.match(BARE)![1]}`);
      if (FROZEN_LITERAL.test(body)) offenders.push(`${f} → 리터럴 "${body.match(FROZEN_LITERAL)![0]}"`);
    }
  }
  assert.deepEqual(offenders, [],
    `벌거벗은 앵커는 «15장의» 쪽 번호다 — anchorsFor()로 그 장수의 앵커를 읽어라(ADR-0047):\n  ${offenders.join("\n  ")}`);
});

test("소스 가드 자가검증: 스캔이 실제로 파일을 읽는다", () => {
  const files = ROOTS.flatMap((r) => walk(r));
  assert.ok(files.length > 300, `스캔 파일 ${files.length}개 — 하한 미달이면 가드가 빈 집합을 통과시킨다`);
  assert.ok(files.includes("supabase/functions/_shared/pipeline/postProcessors/outlineValidators.ts"));
  // 화이트리스트 항목이 실존해야 한다 — 파일이 사라지면 면제만 남아 다음 위반을 덮는다.
  for (const f of ALLOWED) assert.doesNotThrow(() => statSync(f), `화이트리스트 항목이 없다: ${f}`);
});

/**
 * 🔴 첫 판에서 이 정규식은 `prompts/animation.ts`를 요구했다. 그런데 같은 폴더의 barrel은
 *    `from "./animation.ts"`로 적는다 — «임포트 0건»이라고 단언해 놓고 **바로 옆 파일의
 *    재수출을 못 봤다**(검수가 잡았다). 게다가 그 barrel은 Edge 5종이 임포트하므로,
 *    아무도 안 쓰는 20장 프롬프트가 **번들 5개에 실려 배포되고 있었다.**
 *    이제 경로 표기와 무관하게 잡는다.
 */
test("화이트리스트 근거: animation.ts는 어디서도 배선되지 않는다 (barrel 포함)", () => {
  const importers = ROOTS.flatMap((r) => walk(r))
    .filter((f) => f !== "supabase/functions/_shared/prompts/animation.ts")
    .filter((f) => /(?:from|import)\s*\(?\s*["'][^"']*animation\.ts["']/.test(readFileSync(f, "utf8")));
  assert.deepEqual(importers, [],
    "animation.ts를 다시 배선했다면 그 안의 벌거벗은 앵커부터 파생으로 고치고 화이트리스트에서 빼라");
});

test("anchorsFor: 표에 없는 장수는 throw — 조용한 폴백 금지", () => {
  assert.throws(() => anchorsFor(12), /PAGE_ANCHORS/);
  assert.throws(() => anchorsFor(20), /PAGE_ANCHORS/);
  assert.throws(() => climaxRange("sprout", 12), /PAGE_ANCHORS/);
  for (const n of [10, 15]) assert.doesNotThrow(() => anchorsFor(n));
});

test("파생 등가: N=15 파생값 == 옛 리터럴 (라이브 계약 고정)", () => {
  const a = anchorsFor(15);
  assert.equal(a.inciting, INCITING_PAGE);
  assert.equal(a.darkest, DARKEST_PAGE);
  assert.equal(a.climax, CLIMAX_PAGE);
  assert.equal(a.circleBack, CIRCLE_BACK_PAGE);
  assert.equal(climaxBandLabel(15), "10-12", "프롬프트가 싣던 pp.10-12가 바뀌면 라이브 산출물이 바뀐다");
  assert.equal(climaxBandLabel(15, "strong"), "11");
});

test("파생 이동: N=10에서 앵커가 10장 골격을 가리킨다", () => {
  const a = anchorsFor(10);
  assert.deepEqual([a.inciting, a.darkest, a.climax, a.circleBack], [3, 7, 9, null],
    "10장은 곤경3·위기7·절정9 · 회수 폐지(ADR-0047)");
  assert.equal(climaxBandLabel(10), "8-9");
  assert.equal(climaxBandLabel(10, "strong"), "9");
});

test("병존: 라이브 상수는 아직 15이고 두 벌이 다 온전하다", () => {
  assert.equal(STORYBOOK_PAGE_COUNT, 15, "컷오버는 Phase 4다 — 여기서 뒤집지 않는다");
  assert.deepEqual(Object.keys(PAGE_ANCHORS).map(Number).sort((x, y) => x - y), [10, 15]);
});
