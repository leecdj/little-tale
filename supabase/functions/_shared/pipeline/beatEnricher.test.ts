import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ENRICHER_MODEL,
  buildEnricherRequestBody,
  buildBeatEnricherMessages,
  mergeEnrichedBeats,
  checkEnrichSanity,
} from "./beatEnricher.ts";

const mk = (page: number, beat: string, extra: Record<string, unknown> = {}) => ({
  page, beat, phase: "A", tensionLevel: 2, pageRole: "exposition", emotion: "peaceful", ...extra,
});
const outline20 = Array.from({ length: 20 }, (_, i) =>
  mk(i + 1, `요약 beat ${i + 1}`, i === 11 ? { pageRole: "darkest" } : {}));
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
  assert.match(user, /요약 beat 20\b/);
  assert.match(user, /과일 가게/);          // materials from factPack
});

// ── merge: beat-only replacement, non-beat drift = 0 ──
test("mergeEnrichedBeats replaces ONLY beat, preserves all other fields", () => {
  const enriched = outline20.map((o) => ({ page: o.page, beat: `장면 ${o.page}` }));
  const merged = mergeEnrichedBeats(outline20, enriched);
  assert.equal(merged.length, 20);
  let drift = 0;
  for (let i = 0; i < 20; i++) {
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

// ── sanity gate: 20 items · non-empty beats · mustInclude coverage ──
const goodEnriched = () => {
  const seeds = ["과일 가게 앞에서", "노래하는 포도 소리", "엄마 생각이 나", "작은 요정이 나타나", "엄마가 폭 안았다"];
  return outline20.map((o, i) => ({ page: o.page, beat: `${seeds[i % seeds.length]} — 장면 ${o.page} 동작과 감각.` }));
};
test("sanity passes on a well-formed enrichment covering the materials", () => {
  const merged = mergeEnrichedBeats(outline20, goodEnriched());
  const r = checkEnrichSanity(merged, factPack.mustInclude);
  assert.equal(r.ok, true, r.reason);
});
test("sanity fails when not exactly 20 pages", () => {
  const merged = mergeEnrichedBeats(outline20, goodEnriched()).slice(0, 19);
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
