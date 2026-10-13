import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dictRows, screenRows, conflictRows, METRIC_RULES } from "./metricSheet.ts";

test("엑셀(docs/metrics)이 지표 사전과 같다 — 사전을 고치면 `node scripts/export_metrics_xlsx.ts`로 다시 뽑는다", () => {
  const saved = JSON.parse(readFileSync("docs/metrics/metrics.json", "utf8"));
  assert.deepEqual(saved, { rules: METRIC_RULES, dict: dictRows(), screens: screenRows(), conflicts: conflictRows() });
});

test("이름이 겹치는 지표가 없다 — 같은 말이 두 뜻이 되지 않게", () => {
  const names = dictRows().map((r) => r[1]);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  assert.deepEqual(dup, []);
});
