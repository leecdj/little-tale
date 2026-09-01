/**
 * pageMap10.test.ts — **두 벌 병존의 가드** (ADR-0047 Phase 2 · 편집장 결정 1-A).
 *
 * 전략상 10장 벌은 상수가 15인 동안 **런타임 소비처가 0**이다. 그래서 이 테스트가 소비처다 —
 * 여기서 안 잡으면 «15장 벌만 고치고 10장 벌을 잊는» 사고가 컷오버 순간까지 조용히 산다.
 *
 * 무엇을 지키나:
 *   ① 접기표 자체의 건전성(길이·단조·중복·범위)
 *   ② 합성(20→15→10)이 손으로 적은 15장 접기와 어긋나지 않는가
 *   ③ **앵커가 역할표와 같은 쪽을 가리키는가** — 이게 어긋나면 연출·곡선·프롬프트가 전부 밀린다
 *   ④ 15장 벌이 그대로 살아 있는가(병존이 깨지면 라이브가 죽는다)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGE_10_FROM_15, PAGE_10_FROM_20, PAGE_10_ROLES, PAGE_COUNT_10, beatSourcesFor, newPageOfFor, remapPagesFor } from "./pageMap10.ts";
import { PAGE_15_FROM_20, PAGE_15_ROLES, PAGE_COUNT_15 } from "./pageMap15.ts";
import { PAGE_ANCHORS, assignPageRoles, climaxRange } from "./pipeline/storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "./storyPageCount.ts";

// ── ① 접기표 건전성 ──────────────────────────────────────────────────────
test("접기표: 길이 10 · 단조증가 · 중복 0 · 옛 15장 범위 안", () => {
  assert.equal(PAGE_COUNT_10, 10);
  assert.equal(PAGE_10_FROM_15.length, PAGE_COUNT_10);
  assert.equal(PAGE_10_ROLES.length, PAGE_COUNT_10, "역할표 길이가 접기표와 다르면 쪽이 밀린다");
  assert.deepEqual([...PAGE_10_FROM_15], [...PAGE_10_FROM_15].sort((a, b) => a - b), "단조증가 아님 — 사건 순서가 뒤집힌다");
  assert.equal(new Set(PAGE_10_FROM_15).size, PAGE_COUNT_10, "같은 옛 쪽을 두 번 쓴다");
  for (const p of PAGE_10_FROM_15) assert.ok(p >= 1 && p <= PAGE_COUNT_15, `옛 쪽 ${p}가 15장 밖`);
});

test("접기표: 흡수된 옛 쪽은 정확히 다섯 — 1 무대 · 6 이동 · 13 회수 · 14 되짚기 · 15 작별", () => {
  const kept = new Set(PAGE_10_FROM_15);
  const absorbed = [...Array(PAGE_COUNT_15)].map((_, i) => i + 1).filter((p) => !kept.has(p));
  assert.deepEqual(absorbed, [1, 6, 13, 14, 15]);
});

// ── ② 합성 정합 (20 → 15 → 10) ───────────────────────────────────────────
test("합성: PAGE_10_FROM_20 == PAGE_15_FROM_20 ∘ PAGE_10_FROM_15", () => {
  assert.deepEqual(
    [...PAGE_10_FROM_20],
    PAGE_10_FROM_15.map((p15) => PAGE_15_FROM_20[p15 - 1]),
    "합성이 어긋나면 팔레트(20장 번호) 비트가 엉뚱한 쪽에 실린다",
  );
  assert.equal(new Set(PAGE_10_FROM_20).size, PAGE_COUNT_10);
});

// ── ③ 앵커 ↔ 역할표 정합 (가장 중요한 가드) ──────────────────────────────
test("앵커: 곤경·위기·절정이 역할표의 그 쪽을 정확히 가리킨다", () => {
  const a = PAGE_ANCHORS[PAGE_COUNT_10];
  assert.ok(a, "10장 앵커가 표에 없다");
  // 새 쪽 → 옛 15장 역할로 되짚어 확인한다(역할 이름이 아니라 «접기의 출처»로 판정).
  const legacyRoleOf = (p10: number) => PAGE_15_ROLES[PAGE_10_FROM_15[p10 - 1] - 1];
  assert.equal(legacyRoleOf(a.inciting), "곤경", `곤경 앵커가 p${a.inciting}인데 그 쪽 출처는 «${legacyRoleOf(a.inciting)}»`);
  assert.equal(legacyRoleOf(a.darkest), "위기");
  assert.equal(legacyRoleOf(a.climax), "절정");
  assert.equal(a.circleBack, null, "회수 쪽은 10장 골격에서 폐지됐다");
  assert.ok(a.inciting < a.darkest && a.darkest < a.climax, "앵커 순서가 뒤집혔다");
  assert.ok(a.climax < PAGE_COUNT_10, "절정이 마지막 쪽이면 마무리가 없다");
});

// 🔴 이 절이 없던 동안 `PAGE_10_ROLES`를 통째로 "XXX1".."XXX10"으로 바꿔도 가드가 전부 통과했다
//    (검수 뮤테이션 실측 2026-08-30). 길이만 세고 **내용을 아무도 안 읽고 있었다** —
//    파일 주석이 내건 «모든 표를 테스트가 소비한다»가 거짓이었던 것이다. 셋으로 막는다.
test("역할표 내용: 계획서 확정 골격의 라벨 그대로 (골든)", () => {
  assert.deepEqual([...PAGE_10_ROLES], [
    "무대+놀이", "발견", "문제", "결심+조력자", "이동+걸림돌",
    "고비", "위기", "해법", "절정", "보상+마무리",
  ], "라벨을 바꾸려면 계획서 확정 골격부터 바꾼다 — 워크북·저작 시트가 쪽마다 이 이름을 보여준다");
});

test("역할표 내용: 앵커 쪽의 라벨이 그 앵커가 맡은 일과 같다", () => {
  const a = PAGE_ANCHORS[PAGE_COUNT_10]!;
  assert.match(PAGE_10_ROLES[a.inciting - 1], /문제/, `곤경 앵커 p${a.inciting}의 라벨이 문제가 아니다`);
  assert.match(PAGE_10_ROLES[a.darkest - 1], /위기/);
  assert.match(PAGE_10_ROLES[a.climax - 1], /절정/);
  assert.match(PAGE_10_ROLES[PAGE_COUNT_10 - 1], /마무리/, "마지막 쪽이 마무리를 안 맡으면 회수 폐지가 성립 안 한다");
});

test("역할표 내용: 병합된 쪽만 «+»를 갖는다 — 흡수 지점이 라벨에 보여야 한다", () => {
  // 옛 15장 중 다섯이 이웃에 흡수됐다: 1→새1 · 6→새5 · 13·14·15→새10.
  // 그 셋만 두 역할을 붙여 적는다(저작자가 «이 쪽에 둘 다 들어간다»를 읽어야 한다).
  const merged = PAGE_10_ROLES.map((r, i) => (r.includes("+") ? i + 1 : 0)).filter(Boolean);
  assert.deepEqual(merged, [1, 4, 5, 10], "병합 표시가 흡수 지점과 어긋난다");
  // p4 «결심+조력자»는 옛 5 한 쪽에서 온 복합 역할이라 흡수가 아니다 — 나머지 셋이 진짜 흡수 지점.
  for (const p of [1, 5, 10]) {
    assert.ok(PAGE_10_ROLES[p - 1].includes("+"), `p${p}는 흡수 지점인데 병합 표시가 없다`);
  }
});

test("앵커: 계획서 확정 골격과 같은 수 (곤경3 · 위기7 · 절정9)", () => {
  assert.deepEqual(PAGE_ANCHORS[10], { inciting: 3, darkest: 7, climax: 9, circleBack: null });
});

test("역할 배정: 10장도 climax 정확히 1개 + 마지막 coda + resolution 0개", () => {
  const roles = assignPageRoles(PAGE_COUNT_10);
  assert.equal(roles.length, PAGE_COUNT_10);
  assert.equal(roles.filter((r) => r === "climax").length, 1);
  assert.equal(roles[PAGE_ANCHORS[10]!.climax - 1], "climax");
  assert.equal(roles[PAGE_ANCHORS[10]!.darkest - 1], "darkest");
  assert.equal(roles[PAGE_ANCHORS[10]!.inciting - 1], "inciting");
  assert.equal(roles[PAGE_COUNT_10 - 1], "coda");
  // 회수 앵커가 없으므로 되울림 전용 역할도 없다 — 마무리는 coda가 통째로 맡는다.
  assert.equal(roles.filter((r) => r === "resolution").length, 0);
});

test("climaxRange: 파생식이 15장 현행값을 그대로 재현하고 10장은 마무리 쪽을 뺀다", () => {
  assert.deepEqual(climaxRange("sprout", 15), [10, 12], "15장 값이 바뀌면 라이브 게이트가 흔들린다");
  assert.deepEqual(climaxRange("strong", 15), [11, 11]);
  assert.deepEqual(climaxRange("sprout", 10), [8, 9]);
  assert.deepEqual(climaxRange("strong", 10), [9, 9]);
  const [, hi] = climaxRange("sprout", 10);
  assert.ok(hi < PAGE_COUNT_10, "마지막 쪽(보상+마무리)이 절정 허용범위에 들어가면 안 된다");
});

// ── ④ 병존 — 15장 벌이 살아 있는가 ───────────────────────────────────────
/**
 * 🔒 **컷오버 걸쇠 — 리포 전체에서 여기 하나다.** (2026-09-01에 **눌렸다**)
 *
 * 두 벌 병존 전략에서 상수 플립 한 줄이 곧 컷오버였다(Phase 4). 컷오버 전에는 이 단언이
 * 「실수로 눌렸다」를 붉게 만들었고, 지금은 방향을 뒤집어 **「실수로 되돌아갔다」**를 붙잡는다.
 * 단언이 한 곳에 모여 있는 이유는 그대로다 — 흩어져 있으면 컷오버 날 여러 파일이 한꺼번에
 * 붉어지고 그 무더기를 치우는 동안 진짜 결함이 섞여 든다(이 전환에서 겪은 실패 모양).
 *
 * ⚠️ **15장 벌은 지우지 않는다.** 롤백 경로이고, 옛 책(이미 팔린 15장 책)이 그 표를 쓴다.
 *    `PAGE_15_FROM_20`·15장 앵커·`legacyPageOf`가 살아 있는지도 여기서 함께 본다.
 */
test("🔒 컷오버 걸쇠: 라이브 상수는 10이다 (리포 유일)", () => {
  assert.equal(STORYBOOK_PAGE_COUNT, PAGE_COUNT_10,
    "상수가 15로 되돌아갔다 — 48권 후보·시트·산문 테이블은 10장 규격이다");
  assert.equal(PAGE_10_FROM_15.length, PAGE_COUNT_10);
  assert.ok(PAGE_ANCHORS[PAGE_COUNT_10], "10장 앵커가 사라지면 라이브가 죽는다");
  assert.deepEqual(assignPageRoles().length, PAGE_COUNT_10, "기본 인자가 10장을 낸다");
  // 15장 벌 생존 — 롤백 경로이자 이미 팔린 책의 표다.
  assert.equal(PAGE_15_FROM_20.length, PAGE_COUNT_15);
  assert.ok(PAGE_ANCHORS[PAGE_COUNT_15], "15장 앵커를 지우면 롤백이 막힌다");
});

// ── 비트 출처표 (ADR-0047 Phase 2) ──────────────────────────────────────
// 🔴 이 절이 존재하는 이유: `PAGE_10_FROM_20`을 만들어 놓고 **조립부에 안 꽂았다.**
//    `companionBook.ts`가 `PAGE_15_FROM_20`을 장수와 무관하게 쓰고 있어서, 컷오버해도
//    본문이 15장 비트로 조립될 상태였다(2026-08-30 N=10 예행에서 발견). 위 테스트들은
//    «합성이 맞는가»만 보고 **«쓰이는가»는 안 봤다** — orphan 룰을 «테스트가 소비처다»로
//    우회한 셈이다. 그래서 여기서는 **조립부의 산출물**을 본다.
test("비트 출처: 15장 표가 옛 조립(PAGE_15_FROM_20 + p10에 14 이어붙임)을 그대로 재현한다", () => {
  const expected = [...PAGE_15_FROM_20].map((o) => (o === 13 ? [13, 14] : [o]));
  assert.deepEqual(beatSourcesFor(PAGE_COUNT_15).map((s) => [...s]), expected,
    "15장 조립이 바뀌면 라이브 책의 비트가 바뀐다");
});

test("비트 출처: 10장은 병합 세 자리를 갖고 마지막 쪽은 이어 붙이지 않는다", () => {
  const s10 = beatSourcesFor(PAGE_COUNT_10).map((s) => [...s]);
  assert.equal(s10.length, PAGE_COUNT_10);
  const merged = s10.map((src, i) => (src.length > 1 ? i + 1 : 0)).filter(Boolean);
  assert.deepEqual(merged, [1, 5, 8], "병합 자리는 무대+놀이 · 이동+걸림돌 · 해법(도구+목표) 셋이다");
  // 마지막 쪽은 축하 하나만 받는다 — 옛 회수·되짚기·작별을 이으면 한 쪽이 안 읽힌다.
  // 마무리 1~2문장은 Phase 3에서 **새로 저작**한다(계획서 «마무리 워딩 48건»).
  assert.equal(s10[PAGE_COUNT_10 - 1].length, 1, "마지막 쪽에 옛 비트를 여럿 잇지 않는다");
});

test("비트 출처: 아이가 고른 넷(배경·목표·조력자·도구)이 두 장수 모두에서 살아남는다", () => {
  // 20장 번호 기준 mustInclude 커버리지 계약(pageMap15.ts 머리주석) — 하나라도 빠지면
  // 아이가 고른 것이 책에서 사라진다. 15장이 p10에 13+14를 이어 붙인 이유가 이것이다.
  for (const count of [PAGE_COUNT_15, PAGE_COUNT_10]) {
    const flat = beatSourcesFor(count).flat();
    for (const [what, legacyPage] of [["배경", 1], ["목표", 5], ["조력자", 7], ["도구", 13]] as const) {
      assert.ok(flat.includes(legacyPage), `${count}장: ${what}(옛20 p${legacyPage})가 어느 쪽에도 안 실린다`);
    }
  }
});

test("비트 출처: 등록 안 된 장수는 throw", () => {
  assert.throws(() => beatSourcesFor(12), /BEAT_SOURCES_BY_COUNT|비트 출처표/);
});

test("배선: 조립부가 출처표를 **실제로 쓴다** — 만들고 안 꽂는 재발 방지", async () => {
  const { buildAuthoredBookOutputs } = await import("./prompts/companionBook.ts");
  const { renderAuthoredTurn } = await import("./prompts/companionTemplates.ts");
  const { deriveGameStateV2 } = await import("./prompts/companionGameState.ts");
  const answers: Array<{ question: string; answer: string; optionId: string }> = [];
  for (let q = 1; q <= 10; q++) {
    const t = renderAuthoredTurn({ q, theme: "adventure", seed: 0, childName: "민준", heroName: "별이",
      state: deriveGameStateV2(answers, "adventure", 0) } as never) as never as
      { questionBubble: string; choices: Array<{ value: string; id: string }> };
    answers.push({ question: t.questionBubble, answer: t.choices[0].value, optionId: t.choices[0].id });
  }
  const book = buildAuthoredBookOutputs({ theme: "adventure", variationSeed: 0, allAnswers: answers, heroName: "별이" } as never) as
    never as { outline20: Array<{ page: number; beat: string }> };

  // ① 쪽 수가 출처표 길이와 같다 — 조립부가 다른 표를 쓰면 여기서 갈린다.
  assert.equal(book.outline20.length, beatSourcesFor(STORYBOOK_PAGE_COUNT).length,
    "조립부가 출처표가 아닌 다른 표로 쪽을 만든다");
  // ② 병합된 쪽의 비트가 단일 쪽보다 길다 — 이어 붙임이 실제로 일어났다는 관측 가능한 흔적.
  const sources = beatSourcesFor(STORYBOOK_PAGE_COUNT);
  const mergedIdx = sources.findIndex((s) => s.length > 1);
  assert.ok(mergedIdx >= 0, "출처표에 병합 자리가 없다");
  const singleIdx = sources.findIndex((s) => s.length === 1);
  assert.ok(book.outline20[mergedIdx].beat.length > book.outline20[singleIdx].beat.length,
    `병합 쪽 p${mergedIdx + 1}의 비트가 단일 쪽 p${singleIdx + 1}보다 짧다 — 이어 붙임이 안 일어났다`);
  // ③ 모든 쪽에 비트가 실린다.
  for (const o of book.outline20) assert.ok(o.beat?.length > 5, `p${o.page} 비트가 비었다`);
});

test("배선(소스): 조립부가 접기표를 직접 읽지 않는다 — 런타임으로는 못 잡는 자리", async () => {
  // ⚠️ 바로 위 «배선» 테스트는 **배선 원복을 못 잡는다**(뮤테이션 실측 2026-08-30):
  //    상수가 15인 동안 옛 구현과 새 구현의 산출물이 byte-동일이라 런타임에서 구분이 안 된다.
  //    로드타임 상수 아키텍처의 한계다. 그래서 **소스를 본다** — 3a에서 같은 방식이 통했다.
  const { readFileSync } = await import("node:fs");
  const raw = readFileSync("supabase/functions/_shared/prompts/companionBook.ts", "utf8");
  // 주석은 걷어낸다 — 이 검사는 «코드가 무엇을 부르나»를 보는 것이지 글자를 세는 것이 아니다.
  // (실제로 내 설명 주석이 이 검사에 걸렸다 2026-08-30 — 검사가 자기 자신의 해설을 잡았다.)
  const src = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.match(src, /beatSourcesFor\(STORYBOOK_PAGE_COUNT\)/,
    "조립부가 비트 출처표를 안 쓴다 — 컷오버해도 본문이 옛 장수 비트로 조립된다");
  assert.doesNotMatch(src, /PAGE_15_FROM_20/,
    "조립부 코드에 15장 접기표가 남아 있다 — 장수를 안 따라간다");
  assert.doesNotMatch(src, /MERGED_INTO_P10/,
    "병합 규칙이 조립부에 박혀 있다 — 규칙은 출처표에 산다");
  // 같은 기전의 두 번째 자리 — 조연 등장 쪽 재매핑도 15장 전용 함수를 쓰면 안 된다.
  // ⚠️ 뒤에 `\(`를 요구하면 **alias import로 우회된다**(검수 실측 2026-08-30:
  //    `import { remapPages as _r } from "../pageMap15.ts"`로 바꾸면 18건 전부 통과하면서
  //    버그가 재발했다). 식별자 자체를 금지해 import 절에서 잡는다 — 주석은 이미 걷어냈다.
  assert.doesNotMatch(src, /\bremapPages\b|\bnewPageOf\b/,
    "조립부가 15장 전용 재매핑을 쓴다(별칭 포함) — 10장에서 조연이 엉뚱한 쪽에 붙는다");
});

test("재매핑: 15장은 옛 함수와 같은 답, 10장은 접기표를 따른다", async () => {
  const { newPageOf, remapPages } = await import("./pageMap15.ts");
  // 15장에서는 옛 함수와 **완전히 같아야** 한다 — 라이브 조연 등장 쪽이 바뀌면 안 된다.
  for (let legacy = 1; legacy <= 20; legacy++) {
    assert.equal(newPageOfFor(legacy, PAGE_COUNT_15), newPageOf(legacy), `옛20 p${legacy}`);
  }
  assert.deepEqual(remapPagesFor([3, 4, 9, 13, 18], PAGE_COUNT_15), remapPages([3, 4, 9, 13, 18]));
  // 10장은 10장 범위 안으로 떨어진다.
  for (let legacy = 1; legacy <= 20; legacy++) {
    const p = newPageOfFor(legacy, PAGE_COUNT_10);
    assert.ok(p >= 1 && p <= PAGE_COUNT_10, `옛20 p${legacy} → p${p} (10장 밖)`);
  }
  assert.throws(() => newPageOfFor(1, 12), /접기표가 없다/);
});
