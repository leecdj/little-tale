/**
 * approachGoalMatch.test.ts — "목표와 무관한 Q2 탐색은 책에 안 나온다" 가드.
 *
 * ## 왜 필요한가 (편집장 반려 2026-08-08)
 * Q2(탐색)는 **Q3(목표)보다 먼저** 뽑힌다. 그래서 아이가 고른 탐색이 최종 목표와 무관할 수 있고,
 * 실제로 가족 s0 기본 경로가 "소파 밑 곰인형을 살짝 당겨 보았어요" + "강아지 생일파티" 조합이었다.
 * 편집장 판정 — "목적이 생일파티인데 저 카드를 골랐다 하더라도 동화책에 나올 필요가 없다."
 *
 * 이건 문법적으로 멀쩡한 문장이라 게이트도 typecheck도 못 잡는다(48권 재저작 내내 안 보였다).
 * 반대 방향 회귀도 위험하다 — 맞는 조합까지 지워 버리면 "아이가 공동 저자"가 조용히 죽는다.
 * 그래서 **뺄 것은 빠지고 남길 것은 남는지**를 양쪽 다 못박는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { episodeFor, goalPairForSeed, optionById } from "./companionPalette.ts";
import { pageWithRole } from "../pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

/**
 * 🔴 탐색(`%APPROACH_ACT%`)이 실리는 쪽은 **장수마다 다르다** — 15장은 p3(발견), 10장은 p2
 * (p1이 무대+놀이를 합치면서 한 칸씩 당겨졌다). 쪽 번호를 박아 두면 컷오버에 조용히 딴 쪽을
 * 검사한다(이 파일이 실제로 그랬다, 2026-09-01). 역할표에서 파생시킨다.
 */
const APPROACH_PAGE = pageWithRole(/발견/, STORYBOOK_PAGE_COUNT);

/** 탐색 카드 id 2개(a·b)를 그 시드에서 뽑는다. */
const exploreIds = (theme: string, seed: number): string[] => {
  const ep = episodeFor(theme, seed) as { approaches?: Array<{ id: string }> } | undefined;
  return (ep?.approaches ?? []).map((o) => o.id);
};

/** (테마·시드·탐색·목표) 조합의 **발견 쪽** 본문을 렌더한다. */
const p3For = (theme: string, seed: number, exploreIdx: number, bi: 0 | 1): string => {
  const goal = goalPairForSeed(theme, seed)[bi];
  const exId = exploreIds(theme, seed)[exploreIdx];
  const answers = [
    { question: "시작", answer: "출발", optionId: `${theme}.play.0` },
    { question: "탐색", answer: "살펴보기", optionId: exId },
    { question: "목표", answer: goal.label, optionId: goal.id },
  ];
  const out = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, heroName: "별이" });
  return String((out.outline20[APPROACH_PAGE - 1] as { storyText?: string })?.storyText ?? "");
};

/** 그 탐색 카드의 책 주입 문구 앞머리(렌더 후 조사·이름 치환을 피해 앞 10자만 본다). */
const fragHead = (theme: string, seed: number, exploreIdx: number): string => {
  const opt = optionById(exploreIds(theme, seed)[exploreIdx]) as { bookFrag?: string } | undefined;
  return (opt?.bookFrag ?? "").slice(0, 10);
};

test("어긋난 탐색은 발견 쪽에서 빠진다 — 곰인형을 살펴본 뒤 생일파티를 골라도 책은 생일파티만 한다", () => {
  // 가족 s0: 탐색a=곰인형 → 목표1(곰인형 구하기)용. 목표0(깜짝 파티)과 함께 오면 빠져야 한다.
  const head = fragHead("family", 0, 0);
  assert.ok(head, "탐색a에 bookFrag가 있어야 이 테스트가 의미 있다");
  assert.ok(!p3For("family", 0, 0, 0).includes(head), "어긋난 탐색이 책에 남았다");
});

test("맞는 탐색은 발견 쪽에 남는다 — 아이 선택이 조용히 사라지면 안 된다", () => {
  // 성장 s0: 탐색a=두꺼운 책 → 목표0(책 읽기)와 정합.
  const head = fragHead("growth", 0, 0);
  assert.ok(head);
  assert.ok(p3For("growth", 0, 0, 0).includes(head), "맞는 탐색까지 지워졌다");
  // 가족 s0 반대쪽: 탐색a=곰인형 + 목표1(곰인형 구하기) = 정합 → 남아야 한다.
  assert.ok(p3For("family", 0, 0, 1).includes(fragHead("family", 0, 0)));
});

test("표에 없는 시드는 늘 남긴다 — 대상 없는 접근 동사는 어느 목표에도 어긋나지 않는다", () => {
  // 모험 s0 탐색은 "살금살금 다가갔어요"류(목표 무관) → 두 목표 모두에서 유지.
  const head = fragHead("adventure", 0, 0);
  assert.ok(head);
  for (const bi of [0, 1] as const) assert.ok(p3For("adventure", 0, 0, bi).includes(head));
});

test("뺄 때는 줄째로 뺀다 — 토큰만 비우면 '별이는 .' 잔해가 남는다", () => {
  const p3 = p3For("family", 0, 0, 0);
  assert.ok(!/^\s*\S+는\s*\.\s*$/m.test(p3), "주어만 남은 빈 줄이 있다");
  assert.ok(!p3.includes("%APPROACH_ACT%"), "원시 토큰이 샜다");
  assert.ok(p3.split("\n").filter((l) => l.trim()).length >= 3, "쪽이 너무 얇아졌다");
});
