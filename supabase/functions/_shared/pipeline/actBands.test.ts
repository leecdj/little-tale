/**
 * actBands.test.ts — **5막 밴드 단일 소스의 가드** (ADR-0047 Phase 2 슬라이스 4).
 *
 * 이 밴드(«pp.1-3» 류)가 네 곳에 하드코딩돼 있었다 — `structureBlock` · `summary` ·
 * `constants.arc5` · `companionBook.visualMood`. 전부 `getPageDistribution`과 같은 값인데
 * 따로 적혀 있어, 장수를 바꾸면 넷이 제각각 낡는다. 10장에 옛 밴드를 그대로 대면
 * **climax와 resolution이 둘 다 0쪽**이 된다(p11-12·p13-15가 없다) — p4 이후가 전부 rising인 책.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { actBands, bandLabel, moodBands, getPageDistribution } from "./outlineComposer.ts";
import { tensionFor, TENSION_BY_COUNT } from "./tensionCurve.ts";
import { PAGE_ANCHORS } from "./storyStructure.ts";
import { PAGE_COUNT_10 } from "../pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

test("15장 밴드가 옛 하드코딩 값과 정확히 같다 — 파생이 회귀를 안 만든다", () => {
  assert.deepEqual(actBands(15).map((a) => bandLabel(a.pages)), ["1-3", "4-6", "7-10", "11-12", "13-15"]);
  const m = moodBands(15);
  assert.deepEqual([bandLabel(m.setup), bandLabel(m.rising), bandLabel(m.climax), bandLabel(m.resolution)],
    ["1-3", "4-10", "11-12", "13-15"], "structureBlock이 싣던 네 줄과 달라졌다");
});

// ── 이 슬라이스가 존재하는 이유 ──────────────────────────────────────────
test("10장에서 climax·resolution이 **비지 않는다** — 옛 밴드가 둘 다 0쪽으로 만들던 자리", () => {
  const m = moodBands(PAGE_COUNT_10);
  assert.ok(m.climax.length > 0, "절정 구간이 0쪽 — p4 이후가 전부 rising인 책이 된다");
  assert.ok(m.resolution.length > 0, "마무리 구간이 0쪽 — Act 5가 사라진다");
  assert.deepEqual(m.resolution, [PAGE_COUNT_10], "마무리는 마지막 쪽 하나다");
  assert.deepEqual(m.climax, [PAGE_ANCHORS[PAGE_COUNT_10]!.climax], "절정 구간이 절정 앵커와 어긋난다");
});

test("두 장수 모두: 네 구간이 겹치지 않고 전 쪽을 덮는다", () => {
  for (const count of [15, PAGE_COUNT_10]) {
    const m = moodBands(count);
    const all = [...m.setup, ...m.rising, ...m.climax, ...m.resolution];
    assert.deepEqual([...all].sort((a, b) => a - b), [...Array(count)].map((_, i) => i + 1),
      `${count}장: 빠지거나 겹치는 쪽이 있다`);
    assert.equal(new Set(all).size, count);
  }
});

test("5막이 5막 분포와 같은 묶음이다 (Act1=A · 2=B · 3=C · 4=D · 5=E+F)", () => {
  for (const count of [15, PAGE_COUNT_10]) {
    const d = getPageDistribution("strong", count);
    const b = actBands(count);
    assert.deepEqual(b[0].pages, d.A);
    assert.deepEqual(b[3].pages, d.D);
    assert.deepEqual(b[4].pages, [...d.E, ...d.F].sort((x, y) => x - y));
  }
});

test("bandLabel: 여러 쪽은 범위, 한 쪽은 숫자, 빈 구간은 —", () => {
  assert.equal(bandLabel([1, 2, 3]), "1-3");
  assert.equal(bandLabel([9]), "9");
  assert.equal(bandLabel([]), "—");
});

// ── 긴장 곡선 leaf ──────────────────────────────────────────────────────
test("긴장 곡선이 밴드와 길이가 맞고, 등록 안 된 장수는 throw", () => {
  for (const count of [15, PAGE_COUNT_10]) {
    assert.equal(tensionFor(count).length, count, `${count}장 곡선 길이 불일치`);
  }
  assert.throws(() => tensionFor(12), /TENSION_BY_COUNT/);
  assert.equal(TENSION_BY_COUNT[20], undefined);
});

test("15장 곡선이 옛 arc5 tension 칸과 같다 — 프롬프트 표가 안 바뀐다", () => {
  // 옛 constants.arc5는 [2,2,3]/[5,5,4]/[3,5,8,6]/[10,5]/[4,3,2]로 쪼개 적혀 있었다.
  assert.deepEqual(tensionFor(15), [2, 2, 3, 5, 5, 4, 3, 5, 8, 6, 10, 5, 4, 3, 2]);
  const b = actBands(15);
  assert.deepEqual(b.map((a) => a.pages.map((p) => tensionFor(15)[p - 1])),
    [[2, 2, 3], [5, 5, 4], [3, 5, 8, 6], [10, 5], [4, 3, 2]]);
});

// 걸쇠(상수가 아직 15인가)는 `pageMap10.test.ts`가 진다 — 여기서 또 재면 컷오버가
// 7개 파일을 붉히고, 그 무더기를 치우는 동안 진짜 결함이 섞여 들어간다.

// ── 소비처 자기정합성 (검수 요구 2026-08-30) ────────────────────────────
// 🔴 위 테스트들은 **파생 함수만** 본다. 소비처가 실제로 그 파생을 쓰는지는 안 봤고,
//    그래서 `summary.ts`의 «MUST FOLLOW» 블록이 파생을 안 거치고 `constants.arc5`의 15장
//    리터럴을 그대로 읽던 것을 못 잡았다(검수 실측). 상수가 15라 겉보기 값이 같았기 때문이다.
//    count를 주입할 방법이 구조적으로 없으므로, **같은 출력 안에서 두 블록이 일치하는가**를 본다.
//
// ⚠️ **이 가드의 한계**(검수 뮤테이션 실측 2026-08-30): 상수가 15인 지금은 리터럴 값과 파생 값이
//    **우연히 같아서**, 한 블록을 몰래 리터럴로 되돌려도 이 테스트가 통과한다. 잡는 것은
//    «값이 실제로 갈리는 순간»(= 컷오버)이지 «파생 함수를 실제로 호출하는가»가 아니다.
//    로드타임 상수 아키텍처의 한계라 결정론 테스트로는 더 못 좁힌다 —
//    **이걸 완전 봉인으로 과신하지 말 것.** 코드 리뷰에서 «이 블록이 파생을 부르는가»를 사람이 본다.
test("자기정합성: 한 프롬프트 안의 «MUST FOLLOW» 5막 블록과 «Phase 표»가 같은 대역을 말한다", async () => {
  const { buildSummarySystemPrompt } = await import("../prompts/summary.ts");
  const prompt = buildSummarySystemPrompt({
    level: "sprout", theme: "adventure", language: "ko", storyGenV2: true,
    character: { name: "별이", ability: "용기", personality: "밝음", dream: "모험",
      species: "rabbit", speciesKo: "토끼", appearance: "흰 토끼", accentColor: "#f5a", type: "animal" } as never,
    allAnswers: [{ question: "q", answer: "a" }],
  } as never);

  // MUST FOLLOW: `- Act 4 (pp.11-12): … | tension: 10,5`
  const spine = [...prompt.matchAll(/^- Act (\d) \(pp\.([\d—-]+)\): .*\| tension: ([\d,]+)$/gm)]
    .map((m) => ({ act: Number(m[1]), pages: m[2], tension: m[3] }));
  // Phase 표: `| A | 1-3 | 1 (Setup) | setup | 2,2,3 | … |`
  const rows = [...prompt.matchAll(/^\| ([A-F]) \| ([\d—-]+) \| (\d) \([^)]+\) \| \w+ \| ([\d,]*) \|/gm)]
    .map((m) => ({ phase: m[1], pages: m[2], act: Number(m[3]), tension: m[4] }));

  assert.equal(spine.length, 5, "MUST FOLLOW 5막 블록을 못 읽었다 — 정규식이 낡았거나 블록이 사라졌다");
  assert.equal(rows.length, 6, "Phase 표 6줄을 못 읽었다");

  // Act 1~4는 Phase A~D와 1:1. Act 5는 Phase E+F를 합친 것.
  for (const [i, phase] of ["A", "B", "C", "D"].entries()) {
    const row = rows.find((r) => r.phase === phase)!;
    assert.equal(spine[i].pages, row.pages, `Act ${i + 1} 대역이 Phase ${phase}와 다르다 (${spine[i].pages} ≠ ${row.pages})`);
    assert.equal(spine[i].tension, row.tension, `Act ${i + 1} tension이 Phase ${phase}와 다르다`);
  }
  const e = rows.find((r) => r.phase === "E")!, f = rows.find((r) => r.phase === "F")!;
  const act5Tension = [e.tension, f.tension].filter(Boolean).join(",");
  assert.equal(spine[4].tension, act5Tension, "Act 5 tension이 Phase E+F 합과 다르다");
});

test("자기정합성: 프롬프트와 tool schema가 같은 장수를 말한다", async () => {
  const { buildSummarySystemPrompt, getSummaryToolDefinition } = await import("../prompts/summary.ts");
  const prompt = buildSummarySystemPrompt({
    level: "sprout", theme: "adventure", language: "ko",
    character: { name: "별이", personality: "밝음", dream: "모험",
      species: "rabbit", speciesKo: "토끼", appearance: "흰 토끼", accentColor: "#f5a", type: "animal" } as never,
    allAnswers: [{ question: "q", answer: "a" }],
  } as never);
  const schema = getSummaryToolDefinition("ko", true) as never as {
    function: { parameters: { properties: { outline20: { minItems: number; maxItems: number; items: { properties: { page: { maximum: number } } } } } } };
  };
  const o = schema.function.parameters.properties.outline20;
  assert.equal(o.minItems, STORYBOOK_PAGE_COUNT, "스키마가 프롬프트와 다른 장수를 강제한다");
  assert.equal(o.maxItems, STORYBOOK_PAGE_COUNT);
  assert.equal(o.items.properties.page.maximum, STORYBOOK_PAGE_COUNT);
  assert.ok(prompt.includes(`Outline20 (${STORYBOOK_PAGE_COUNT}-page structure)`),
    "프롬프트 본문의 장수 표기가 상수와 다르다");
});

// ── 능력 아크 두 벌 (core.ts) ───────────────────────────────────────────
// 🔴 이 슬라이스가 다른 모든 자리에 적용한 «두 벌마다 정합 테스트»(계획서 Phase 2 작업 규칙)를
//    이 한 자리만 건너뛰었다(검수 지적). 값은 맞았지만 회귀 방지막이 없었다.
test("능력 아크: 15장은 옛 리터럴 그대로 · 10장은 절정에서 닫힌다 · 미등록 장수는 throw", async () => {
  const { abilityArcForTest } = await import("../prompts/core.ts");
  assert.deepEqual(abilityArcForTest(15), {
    discovery: [1, 2, 3, 4, 5], practice: [6, 7, 8, 9], mastery: [10, 11, 12],
  }, "15장 값이 바뀌면 프롬프트가 달라진다(byte-동일 깨짐)");

  const a10 = abilityArcForTest(PAGE_COUNT_10);
  const climax = PAGE_ANCHORS[PAGE_COUNT_10]!.climax;
  assert.equal(a10.mastery[a10.mastery.length - 1], climax,
    `마스터리가 절정 앵커(p${climax})에서 안 닫힌다 — 능력이 절정을 해결하지 못한다`);
  // 세 구간이 겹치지 않고 순서대로다.
  const flat = [...a10.discovery, ...a10.practice, ...a10.mastery];
  assert.deepEqual(flat, [...flat].sort((x, y) => x - y), "구간이 뒤섞였다");
  assert.equal(new Set(flat).size, flat.length, "구간이 겹친다");
  assert.equal(a10.discovery[0], 1, "발견은 첫 쪽부터다");

  assert.throws(() => abilityArcForTest(12), /ABILITY_ARC_BY_COUNT/);
});
