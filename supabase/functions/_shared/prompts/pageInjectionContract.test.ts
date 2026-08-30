/**
 * pageInjectionContract.test.ts — «조립된 쪽마다 아이 선택이 실제로 꽂히는가» (ADR-0047).
 *
 * ## 왜 (2026-08-30 슬롯 렌즈)
 * 조립부는 p1을 치환 없이(`rawProse[0] = introP`), p2를 `fillChoiceSlots`만(탐색 드롭 없이)
 * 넣고 있었다. 15장에서는 그 두 쪽에 아이 선택 토큰이 없어 **무해했다**. 그런데 10장 계약은
 * `%PLAY_ACT%`를 p1로, `%APPROACH_ACT%`를 p2로 당긴다 — 실측(N=10, 32조합):
 *   · 원시 «%PLAY_ACT%»가 **32/32 조합에서 p1에 그대로 인쇄**
 *   · APPROACH_GOAL 드롭이 **0건 발동**(등재한 표가 통째로 죽는다)
 *
 * 🔴 **기존 가드는 이걸 못 봤다.** `choiceSlotCoverage.test.ts`는 «토큰이 화이트리스트에
 *    있는가»만 보고 «그 쪽에 치환이 걸리는가»는 안 본다. N=10 예행도 못 잡았다 —
 *    어느 테스트도 «조립 결과에 원시 토큰이 없는가»를 묻지 않았기 때문이다.
 *    그래서 이 파일은 **산출물**을 본다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { paletteV2For, goalPairForSeed, episodeFor } from "./companionPalette.ts";

const THEMES = ["family", "adventure", "friendship", "growth", "magic", "nature"] as const;
const RAW = /%[A-Z0-9_가-힣]+%/;

function build(theme: string, seed: number, bi: 0 | 1, card: "a" | "b") {
  const bgs = (paletteV2For(theme) as never as { backgrounds: string[] })?.backgrounds ?? [];
  const goals = goalPairForSeed(theme, seed) as never as Array<{ id: string }>;
  return buildAuthoredBookOutputs({
    theme, variationSeed: seed, heroName: "별이", background: bgs[seed],
    allAnswers: [
      { question: "q", answer: "a", optionId: goals[bi]?.id ?? `${theme}.goal.${bi}` },
      { question: "q2", answer: "b", optionId: `${theme}.explore.${seed}.${card}` },
    ],
  } as never) as { outline20?: Array<{ page: number; storyText?: string }> };
}

test("조립 산출물에 원시 토큰이 한 글자도 없다 — 6테마 × 4시드 × 2분기 × 2카드", () => {
  const leaks: string[] = [];
  let checked = 0;
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      for (const bi of [0, 1] as const) {
        for (const card of ["a", "b"] as const) {
          checked++;
          for (const r of build(theme, seed, bi, card).outline20 ?? []) {
            const m = RAW.exec(String(r.storyText ?? ""));
            if (m) leaks.push(`${theme} s${seed}${bi ? "B" : "A"}/${card} p${r.page} → ${m[0]}`);
          }
        }
      }
    }
  }
  assert.ok(checked >= 96, `조합 ${checked}건 — 하한 미달이면 이 가드가 빈 집합을 통과시킨다`);
  assert.deepEqual(leaks.slice(0, 8), [],
    `원시 토큰이 책에 인쇄된다(치환이 안 걸리는 쪽이 있다). 총 ${leaks.length}건:\n  ${leaks.slice(0, 8).join("\n  ")}`);
});

test("탐색 드롭(APPROACH_GOAL)이 토큰이 놓인 쪽에서 실제로 발동한다", () => {
  // 등재된 조합 하나를 골라 «어긋난 카드는 빠지고 맞는 카드는 실린다»를 산출물로 확인한다.
  // 표가 죽어 있으면(드롭 0건) 아래 두 단언 중 하나가 반드시 깨진다.
  //
  // 🔴 **그 장수의 산문이 저작된 테마**를 골라야 한다. 산문이 없으면 조립부가 폴백해서
  //    카드가 아예 안 실리고, 그건 «드롭이 과하다»로 오독된다(전환기에 실제로 그랬다 —
  //    adventure는 10쪽 산문이 아직 없다). growth:0은 15·10 양쪽에 산문이 있다.
  const goals = goalPairForSeed("growth", 0) as never as Array<{ id: string }>;
  const frags = ((episodeFor("growth", 0) as never as { approaches?: Array<{ bookFrag?: string }> })?.approaches ?? [])
    .map((o) => String(o?.bookFrag ?? "").slice(0, 12));
  assert.ok(frags[1], "카드b bookFrag를 못 읽었다 — 팔레트가 바뀌었으면 이 테스트를 고쳐라");
  const has = (bi: 0 | 1, card: "a" | "b", frag: string) =>
    (build("growth", 0, bi, card).outline20 ?? []).some((r) => String(r.storyText ?? "").includes(frag));

  // growth:0 = [0, 1] — 카드b는 목표1(이야기 만들기) 전용이다.
  assert.ok(has(1, "b", frags[1]), "목표1에 맞는 카드b가 사라졌다 — 드롭이 과하거나 산문이 없다");
  assert.ok(!has(0, "b", frags[1]), "목표0에 안 맞는 카드b가 그대로 실린다 — 드롭이 죽었다");
});
