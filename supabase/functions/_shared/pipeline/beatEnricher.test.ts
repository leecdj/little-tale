import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ENRICHER_MODEL,
  buildEnricherRequestBody,
  buildBeatEnricherMessages,
  mergeEnrichedBeats,
  checkEnrichSanity,
  enrichTimeoutForRange,
} from "./beatEnricher.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import { anchorsFor } from "./storyStructure.ts";

const mk = (page: number, beat: string, extra: Record<string, unknown> = {}) => ({
  page, beat, phase: "A", tensionLevel: 2, pageRole: "exposition", emotion: "peaceful", ...extra,
});
// 🔴 픽스처 길이는 **현행 장수**여야 한다 — `checkEnrichSanity`가 길이를 계약으로 보므로,
//    15를 박아 두면 컷오버 때 「검증기가 틀렸다」로 읽히는 실패가 4건 난다. 원인은 픽스처다.
//    darkest 표시도 앵커에서 만든다(옛 픽스처는 i===11, 즉 p12로 앵커 p9와도 어긋나 있었다).
const outline20 = Array.from({ length: STORYBOOK_PAGE_COUNT }, (_, i) =>
  mk(i + 1, `요약 beat ${i + 1}`, i + 1 === anchorsFor().darkest ? { pageRole: "darkest" } : {}));
const factPack = { mustInclude: ["과일 가게야", "노래하는 포도야", "엄마 생각나", "작은 요정이야", "따뜻하게 안아줘"] };

// ── request body: gpt-5.5 fast settings, NO temperature ──
test("ENRICHER_MODEL is gpt-5.5", () => assert.equal(ENRICHER_MODEL, "gpt-5.5"));

test("request body has reasoning_effort:low + max_completion_tokens + json_object, and NO temperature", () => {
  const body = buildEnricherRequestBody([{ role: "system", content: "s" }]) as Record<string, unknown>;
  assert.equal(body.model, "gpt-5.5");
  assert.equal(body.reasoning_effort, "low");
  assert.equal(body.max_completion_tokens, 3000);
  assert.equal((body.response_format as { type: string }).type, "json_object");
  assert.ok(!("temperature" in body), "temperature must be omitted (gpt-5.5 rejects it)");
});

// ── prompt build (검증본과 동일한 핵심 규칙) ──
test("system prompt carries the core craft rules", () => {
  const { system } = buildBeatEnricherMessages(outline20, factPack);
  assert.match(system, /장면 지시서/);
  assert.match(system, /darkest/);
  assert.match(system, /감정 단어/);       // no-emotion-words rule
  assert.match(system, /발명하지 마라/);    // no-invention rule
});
test("user prompt includes every original beat text", () => {
  const { user } = buildBeatEnricherMessages(outline20, factPack);
  assert.match(user, /요약 beat 1\b/);
  assert.match(user, new RegExp(`요약 beat ${STORYBOOK_PAGE_COUNT}\\b`));   // 마지막 쪽까지 실린다
  assert.match(user, /과일 가게/);          // materials from factPack
});

// ── merge: beat-only replacement, non-beat drift = 0 ──
test("mergeEnrichedBeats replaces ONLY beat, preserves all other fields", () => {
  const enriched = outline20.map((o) => ({ page: o.page, beat: `장면 ${o.page}` }));
  const merged = mergeEnrichedBeats(outline20, enriched);
  assert.equal(merged.length, STORYBOOK_PAGE_COUNT);
  let drift = 0;
  for (let i = 0; i < STORYBOOK_PAGE_COUNT; i++) {
    assert.equal(merged[i].beat, `장면 ${i + 1}`);
    for (const k of Object.keys(outline20[i])) {
      if (k !== "beat" && JSON.stringify((outline20[i] as Record<string, unknown>)[k]) !== JSON.stringify((merged[i] as Record<string, unknown>)[k])) drift++;
    }
  }
  assert.equal(drift, 0, "non-beat fields must be identical");
});
test("mergeEnrichedBeats keeps original beat when a page is missing from enriched", () => {
  const enriched = outline20.filter((o) => o.page !== 5).map((o) => ({ page: o.page, beat: `장면 ${o.page}` }));
  const merged = mergeEnrichedBeats(outline20, enriched);
  assert.equal(merged.find((m) => m.page === 5)!.beat, "요약 beat 5");
});
test("mergeEnrichedBeats does not mutate the original outline", () => {
  const before = JSON.stringify(outline20);
  mergeEnrichedBeats(outline20, outline20.map((o) => ({ page: o.page, beat: "X" })));
  assert.equal(JSON.stringify(outline20), before);
});

// ── sanity gate: 15 items · non-empty beats · mustInclude coverage ──
const goodEnriched = () => {
  const seeds = ["과일 가게 앞에서", "노래하는 포도 소리", "엄마 생각이 나", "작은 요정이 나타나", "엄마가 폭 안았다"];
  return outline20.map((o, i) => ({ page: o.page, beat: `${seeds[i % seeds.length]} — 장면 ${o.page} 동작과 감각.` }));
};
test("sanity passes on a well-formed enrichment covering the materials", () => {
  const merged = mergeEnrichedBeats(outline20, goodEnriched());
  const r = checkEnrichSanity(merged, factPack.mustInclude);
  assert.equal(r.ok, true, r.reason);
});
test("sanity fails when the page count is not the contract", () => {
  const merged = mergeEnrichedBeats(outline20, goodEnriched()).slice(0, STORYBOOK_PAGE_COUNT - 1);
  assert.equal(checkEnrichSanity(merged, factPack.mustInclude).ok, false);
});
test("sanity fails when a beat is empty/whitespace", () => {
  const merged = mergeEnrichedBeats(outline20, goodEnriched());
  merged[3].beat = "   ";
  const r = checkEnrichSanity(merged, factPack.mustInclude);
  assert.equal(r.ok, false);
  assert.match(r.reason ?? "", /beat/);
});
test("sanity fails when the child's materials mostly vanish (coverage < 0.6)", () => {
  const stripped = outline20.map((o) => ({ page: o.page, beat: `무언가 흐릿한 장면 ${o.page}` }));
  const merged = mergeEnrichedBeats(outline20, stripped);
  const r = checkEnrichSanity(merged, factPack.mustInclude);
  assert.equal(r.ok, false);
  assert.match(r.reason ?? "", /mustInclude|coverage|소재/);
});

// ── RANGE mode (async 2+18 split): enrich only a page range, full outline as context ──
// Design (design-reviewer 근거): coverage 오탐을 피하려고 checkEnrichSanity의 length를 완화하지 않고,
// 범위 enrich를 full outline에 병합한 뒤 15장 전체로 sanity를 돌린다. builder는 문맥은 full,
// 출력은 range만 요청. merge는 range-clamp로 범위 밖 페이지(=이미 출고된 불변 페이지)를 보호한다.
test("range mode: user prompt asks to output ONLY the requested pages, full outline as context", () => {
  const { user } = buildBeatEnricherMessages(outline20, factPack, { start: 1, end: 2 });
  assert.match(user, /p1~p2/);            // requested range is named
  assert.match(user, /그 페이지들만/);     // output-only-range instruction
  assert.match(user, new RegExp(`요약 beat ${STORYBOOK_PAGE_COUNT}`));  // full outline still present for plot/style context
});
test("no range: still asks for the whole book (backward compatible)", () => {
  const { user } = buildBeatEnricherMessages(outline20, factPack);
  assert.doesNotMatch(user, /그 페이지들만/); // no range restriction
  assert.match(user, /요약 beat 1\b/);
});

// N=2 재검증(2026-07-04): writer-레벨 seam 규칙(priorPagesBlock)만으로는 재탕 1/2 잔존.
// 근본은 enricher가 앞부분(priorPages)이 이미 커버한 걸 모른 채 겹치는 beat를 또 장면화하는 것.
// enricher에 앞부분 원고를 문맥으로 주고, 겹치는 seam beat는 진전(재탕 금지)하도록 지시.
test("range + priorPages: enricher user prompt carries foreground context + continue-not-recap", () => {
  const { user } = buildBeatEnricherMessages(outline20, factPack, { start: 3, end: 15 }, [
    { pageNumber: 1, storyText: "루미가 아기별을 발견했어요." },
    { pageNumber: 2, storyText: "루미가 아기별을 품에 안았어요." },
  ]);
  assert.match(user, /이미 확정된 앞부분/);            // foreground shown as fixed
  assert.match(user, /루미가 아기별을 발견했어요/);    // prior page 1 text present
  assert.match(user, /루미가 아기별을 품에 안았어요/); // prior page 2 text present
  assert.match(user, /첫 페이지\(p3\)/);               // targets the seam page
  assert.match(user, /겹치/);                          // overlap handling
  assert.match(user, /다시 장면화하지 마라|재탕/);      // don't re-scene prior events
});

// SYSTEM(검증된 few-shot)은 불변. priorPages 없으면 USER도 foreground 블록 없음(방향 byte-동일).
test("no priorPages: enricher user prompt has NO foreground block", () => {
  const withRangeOnly = buildBeatEnricherMessages(outline20, factPack, { start: 3, end: 15 }).user;
  assert.doesNotMatch(withRangeOnly, /이미 확정된 앞부분/);
  const fullBook = buildBeatEnricherMessages(outline20, factPack).user;
  assert.doesNotMatch(fullBook, /이미 확정된 앞부분/);
});

test("SYSTEM prompt is unchanged whether or not priorPages are given (validated few-shot intact)", () => {
  const a = buildBeatEnricherMessages(outline20, factPack).system;
  const b = buildBeatEnricherMessages(outline20, factPack, { start: 3, end: 15 }, [
    { pageNumber: 1, storyText: "앞 원고." },
  ]).system;
  assert.equal(a, b); // enricher SYSTEM(검증본) 절대 불변
});

test("mergeEnrichedBeats range-clamps: out-of-range enriched pages are ignored (immutable pages protected)", () => {
  const enriched = [{ page: 1, beat: "새 장면 1" }, { page: 5, beat: "침범 5" }];
  const merged = mergeEnrichedBeats(outline20, enriched, { start: 1, end: 2 });
  assert.equal(merged.find((m) => m.page === 1)!.beat, "새 장면 1");   // in-range applied
  assert.equal(merged.find((m) => m.page === 5)!.beat, "요약 beat 5"); // out-of-range protected
});
// ── enrich fetch timeout scales with range size (fail-open 근본원인 수정) ──
// 근본원인(2026-07-04 재진단): 배포 gpt-5.5-low는 로컬(27s)보다 느림(~40-50s), 게다가 백그라운드는 18장이라
// 더 느림. 고정 timeoutMs:30_000(인라인 시절 잔재)에 걸려 fail-open → p3-20이 raw 요약 beat로 회귀 =
// judge 3.3~4.0. 미리보기 async는 백그라운드라 프론트 압박 0 → 범위 크기에 비례해 타임아웃을 준다.
// (총 wall-clock: 대범위 120s + gen 110s + repair 30s = 260s < Supabase Pro 400s. Free 150s면 초과 → Pro 필요.)
test("small range (foreground ≤4 pages) keeps the fast 30s timeout", () => {
  assert.equal(enrichTimeoutForRange({ start: 1, end: 2 }), 30_000);
  assert.equal(enrichTimeoutForRange({ start: 1, end: 4 }), 30_000); // boundary: 4 pages still small
});
test("large range (background 18 pages) gets a generous timeout so enrich completes (no fail-open)", () => {
  assert.equal(enrichTimeoutForRange({ start: 3, end: 15 }), 120_000);
  assert.equal(enrichTimeoutForRange({ start: 1, end: 5 }), 120_000); // boundary: 5 pages = large
});
test("no range (full 20-page enrich) gets the generous timeout", () => {
  assert.equal(enrichTimeoutForRange(undefined), 120_000);
});

test("range enrich merged into FULL outline keeps coverage meaningful (no false-fail)", () => {
  // originals (pages 3-7) carry all 5 materials; enrich only pages 1-2 with materials-poor beats.
  const materials = factPack.mustInclude;
  const outlineWithMaterials = outline20.map((o, i) =>
    i >= 2 && i < 2 + materials.length ? { ...o, beat: materials[i - 2] } : o);
  const enrichedRange = [{ page: 1, beat: "흐릿한 장면 1" }, { page: 2, beat: "흐릿한 장면 2" }];
  const merged = mergeEnrichedBeats(outlineWithMaterials, enrichedRange, { start: 1, end: 2 });
  const r = checkEnrichSanity(merged, materials); // full-20 coverage still satisfied by originals
  assert.equal(r.ok, true, r.reason);
});
