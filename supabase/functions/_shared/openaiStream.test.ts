import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOpenAISSE } from "./openaiStream.ts";

test("extracts content tokens from complete data lines", () => {
  const chunk =
    'data: {"choices":[{"delta":{"content":"안"}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":"녕"}}]}\n\n';
  const r = parseOpenAISSE("", chunk);
  assert.deepEqual(r.tokens, ["안", "녕"]);
  assert.equal(r.done, false);
  assert.equal(r.buffer, "");
});

test("keeps a partial trailing line in the buffer for the next chunk", () => {
  const r1 = parseOpenAISSE("", 'data: {"choices":[{"delta":{"content":"별"}}]}\n\ndata: {"choi');
  assert.deepEqual(r1.tokens, ["별"]);
  assert.ok(r1.buffer.includes('data: {"choi'));
  // next chunk completes the partial line
  const r2 = parseOpenAISSE(r1.buffer, 'ces":[{"delta":{"content":"이"}}]}\n\n');
  assert.deepEqual(r2.tokens, ["이"]);
});

test("detects [DONE] sentinel", () => {
  const r = parseOpenAISSE("", "data: [DONE]\n\n");
  assert.equal(r.done, true);
  assert.deepEqual(r.tokens, []);
});

test("ignores non-data lines and empty deltas (role-only chunk)", () => {
  const chunk =
    ": keep-alive\n" +
    'data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n';
  const r = parseOpenAISSE("", chunk);
  assert.deepEqual(r.tokens, ["ok"]);
});
