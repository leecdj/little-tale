/**
 * paywallText.test.ts — 텍스트 페이월(ADR-0019 C안) 순수 로직 검증.
 * 스펙 R10(재유도 = 요약 출력 동일성)·strip·병합·게이트 판정.
 */
import { test } from "node:test";
import { STORYBOOK_PAGE_COUNT } from "./storyPageCount.ts";
import { FREE_PREVIEW_PAGES } from "./paymentGate.ts";
import assert from "node:assert/strict";
import {
  stripPaidStoryText,
  requiresTextPaidGate,
  freePagesMatch,
  rederiveAuthoredPages,
  sceneFromBeat,
  type DbPageRow,
} from "./paywallText.ts";
import { buildAuthoredBookOutputs } from "./prompts/companionBook.ts";
import { deriveGameStateV2, type QaPair } from "./prompts/companionGameState.ts";
import { renderAuthoredTurn } from "./prompts/companionTemplates.ts";
import { sceneFromBeat as clientSceneFromBeat } from "../../../src/lib/previewAsync.ts";
import { bookAnswers } from "../../../src/lib/companionAnswers.ts";

/** companionBook.test.ts와 동일한 완주 시뮬레이션. */
function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

test("stripPaidStoryText: 무료 경계 너머 storyText 제거, 무료 구간·beat·sceneSpec 유지", () => {
  const book = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 1, allAnswers: playAnswers("magic", 1, 0), heroName: "별이" });
  const { outline, strippedCount } = stripPaidStoryText(book.outline20);
  assert.equal(outline.length, STORYBOOK_PAGE_COUNT);
  assert.equal(strippedCount, STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES);
  for (const row of outline as Array<{ page: number; storyText?: string; beat?: string; sceneSpec?: unknown }>) {
    if (row.page > FREE_PREVIEW_PAGES) assert.equal(row.storyText, undefined, `p${row.page} storyText 잔존`);
    else assert.ok((row.storyText ?? "").length > 0, `p${row.page} 무료 구간 storyText 소실`);
    assert.ok((row.beat ?? "").length > 0, `p${row.page} beat 소실`);
  }
  // 원본 불변(응답 치환 전 원본을 재유도 대조 등에 쓸 수 있어야 한다)
  assert.ok((book.outline20[9] as { storyText?: string }).storyText);
});

test("stripPaidStoryText: storyText 없는 레거시 outline은 무변화(no-op)", () => {
  const legacy = [{ page: 1, beat: "b1" }, { page: 10, beat: "b10" }];
  const { outline, strippedCount } = stripPaidStoryText(legacy);
  assert.equal(strippedCount, 0);
  assert.deepEqual(outline, legacy);
});

test("requiresTextPaidGate: 범위 없음=게이트(fail-closed) · 무료 범위=통과 · 유료 겹침=게이트", () => {
  assert.equal(requiresTextPaidGate(undefined), true);
  assert.equal(requiresTextPaidGate(null), true);
  assert.equal(requiresTextPaidGate({ start: 1, end: FREE_PREVIEW_PAGES }), false);
  assert.equal(requiresTextPaidGate({ start: 1, end: 2 }), false);
  assert.equal(requiresTextPaidGate({ start: FREE_PREVIEW_PAGES + 1, end: STORYBOOK_PAGE_COUNT }), true);
  assert.equal(requiresTextPaidGate({ start: 1, end: STORYBOOK_PAGE_COUNT }), true);
  assert.equal(requiresTextPaidGate({ start: 1, end: FREE_PREVIEW_PAGES + 1 }), true);
});

test("freePagesMatch: 무료 구간 일치=ok · 한 글자라도 다르면 거부 · 기반 0장이면 판정 불가(ok)", () => {
  const answers = playAnswers("magic", 1, 0);
  const rederivedFree = rederiveAuthoredPages(
    { theme: "magic", variation_seed: 1, answers, character_data: { name: "별이" } },
    { start: 1, end: 4 },
  )!;
  assert.ok(rederivedFree);
  // DB에 백업된 무료 구간 = 요약 outline의 storyText 그대로 (backupPagesBeforeCheckout 경로)
  const dbPages = rederivedFree.map((r) => ({ pageNumber: r.pageNumber, content: r.content, imageUrl: "https://cdn/x.webp" }));
  const match = freePagesMatch(dbPages, rederivedFree);
  assert.equal(match.ok, true);
  assert.equal(match.comparedCount, 4);
  // 조용히 다른 책(설계검토 v2 위험 3-D): 답변이 어긋나 본문이 달라졌으면 거부
  const drifted = [...dbPages];
  drifted[2] = { ...drifted[2], content: drifted[2].content + " 다른 결말." };
  assert.equal(freePagesMatch(drifted, rederivedFree).ok, false);
  // 대조 기반 없음(mock 결제 — 백업 경로 안 탐) → 판정 불가로 진행
  assert.deepEqual(freePagesMatch([], rederivedFree), { ok: true, comparedCount: 0 });
  assert.deepEqual(freePagesMatch(null, rederivedFree), { ok: true, comparedCount: 0 });
  // LLM fg 코호트(저작이 아닌 무료 구간) → 불일치 → LLM 폴백 라우팅
  const llmFg = [{ pageNumber: 1, content: "LLM이 쓴 전혀 다른 첫 장" }];
  assert.equal(freePagesMatch(llmFg, rederivedFree).ok, false);
});

test("R10 계약: 재유도 = 요약 시점 본문과 storyText 동일 (전 테마·시드 표본)", () => {
  for (const [theme, seed, pick] of [["adventure", 0, 0], ["magic", 1, 1], ["nature", 2, 0], ["growth", 3, 1]] as const) {
    const answers = playAnswers(theme, seed, pick);
    // 요약 시점(chat-summary-titles companion 분기)과 같은 호출
    const summaryOutline = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, heroName: "별이" }).outline20;
    // 결제 시점 — stories row 컬럼만으로 재유도
    const rederived = rederiveAuthoredPages(
      { theme, variation_seed: seed, answers, character_data: { name: "별이" } },
      { start: FREE_PREVIEW_PAGES + 1, end: STORYBOOK_PAGE_COUNT },
    );
    assert.ok(rederived, `${theme}/s${seed} 재유도 실패`);
    assert.equal(rederived!.length, STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES);
    for (const row of rederived!) {
      const src = summaryOutline.find((o) => o.page === row.pageNumber) as { storyText?: string; sceneSpec?: unknown };
      assert.equal(row.content, src.storyText, `${theme}/s${seed} p${row.pageNumber} 본문 불일치`);
      if (src.sceneSpec) assert.deepEqual(row.sceneSpec, src.sceneSpec, `${theme}/s${seed} p${row.pageNumber} sceneSpec 불일치`);
      assert.equal(row.imageUrl, null);
    }
  }
});

test("rederiveAuthoredPages: 결손 입력(시드 없음·답변 없음)이면 null — LLM 폴백 신호", () => {
  const answers = playAnswers("adventure", 0, 0);
  assert.equal(rederiveAuthoredPages({ theme: "adventure", variation_seed: null, answers, character_data: {} }, { start: 5, end: 20 }), null);
  assert.equal(rederiveAuthoredPages({ theme: "adventure", variation_seed: 0, answers: [], character_data: {} }, { start: 5, end: 20 }), null);
  assert.equal(rederiveAuthoredPages({ theme: "adventure", variation_seed: 0, answers: "oops", character_data: {} }, { start: 5, end: 20 }), null);
});

test("빈 답 1개가 섞이면 저작 결과가 달라진다 — 필터 불일치 = 다른 책 (설계검토 v2 위험 1-A 고정)", () => {
  const clean = playAnswers("adventure", 0, 0);
  // 실전 시나리오: 중간 턴에 빈 답이 끼어 인덱스가 밀린 배열(요약엔 필터본, DB엔 원본이 가던 과거 결함)
  const polluted: QaPair[] = [...clean.slice(0, 5), { question: "잡음", answer: "" }, ...clean.slice(5)];
  const fromClean = buildAuthoredBookOutputs({ theme: "adventure", variationSeed: 0, allAnswers: clean, heroName: "별이" });
  const fromPolluted = buildAuthoredBookOutputs({ theme: "adventure", variationSeed: 0, allAnswers: polluted, heroName: "별이" });
  assert.notDeepEqual(
    fromPolluted.outline20.map((r) => (r as { storyText?: string }).storyText),
    fromClean.outline20.map((r) => (r as { storyText?: string }).storyText),
    "오염 배열이 같은 책을 만들면 이 가드는 불필요해진 것 — 재유도 계약 재평가",
  );
  // bookAnswers(단일 소스)를 통과시키면 원본과 같은 책으로 복원된다
  const fromFiltered = buildAuthoredBookOutputs({ theme: "adventure", variationSeed: 0, allAnswers: bookAnswers(polluted), heroName: "별이" });
  assert.deepEqual(fromFiltered.outline20, fromClean.outline20);
});

test("sceneFromBeat: 서버 포트 = 클라 구현 동일 케이스 스냅샷 (드리프트 가드)", () => {
  const cases = [
    "별이가 (살금살금 걷는다) 숲으로 갔어요",
    "첫 번째 위기: 다리가 무너졌다",
    "  공백   정리  테스트  ",
    "괄호 없는 평범한 장면",
  ];
  for (const c of cases) assert.equal(sceneFromBeat(c), clientSceneFromBeat(c), `드리프트: "${c}"`);
});
