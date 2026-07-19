import { test } from "node:test";
import assert from "node:assert/strict";
import { extractRelativeImports, closureFrom, functionsNeedingDeploy, listEdgeFunctions } from "./edge_deps.ts";

test("extractRelativeImports: 상대경로 import만 뽑는다(패키지는 제외)", () => {
  const src = `
    import { a } from "./a.ts";
    import { b } from "../_shared/b.ts";
    import { c } from "https://deno.land/std/x.ts";
    import { d } from "node:fs";
  `;
  assert.deepEqual(extractRelativeImports(src), ["./a.ts", "../_shared/b.ts"]);
});

/**
 * 🔒 이 테스트가 이 가드의 존재 이유다 — **간접 의존을 놓치면 반쪽만 배포한다**.
 * 실사고(2026-07-20): companionCast.ts 변경이 story-questions(직접)뿐 아니라
 * chat-summary-titles(→companionBook.ts→companionCast.ts)에도 영향인데 놓칠 뻔했다.
 */
test("전이적 의존을 따라간다 — 간접 소비 함수도 배포 대상", () => {
  const files: Record<string, string> = {
    "fns/alpha/index.ts": `import { x } from "../_shared/mid.ts";`,   // 간접
    "fns/beta/index.ts": `import { y } from "../_shared/leaf.ts";`,   // 직접
    "fns/gamma/index.ts": `import { z } from "../_shared/other.ts";`, // 무관
    "fns/_shared/mid.ts": `import { y } from "./leaf.ts";`,
    "fns/_shared/leaf.ts": `export const y = 1;`,
    "fns/_shared/other.ts": `export const z = 1;`,
  };
  const readFile = (p: string) => files[p] ?? null;
  const dir = "fns";
  const listed = listEdgeFunctions(dir);
  // listEdgeFunctions는 실제 fs를 보므로 이 가상 트리에선 비어야 정상 — 대신 closure로 직접 검증
  assert.deepEqual(listed, []);

  const alphaClosure = closureFrom("fns/alpha/index.ts", readFile);
  assert.ok(alphaClosure.has("fns/_shared/leaf.ts"), "간접 의존(leaf)을 못 따라갔다");
  const gammaClosure = closureFrom("fns/gamma/index.ts", readFile);
  assert.ok(!gammaClosure.has("fns/_shared/leaf.ts"), "무관한 함수까지 끌어왔다");
});

test("음성 대조: 직접 import만 봤다면 간접 소비 함수를 놓친다", () => {
  const files: Record<string, string> = {
    "fns/alpha/index.ts": `import { x } from "../_shared/mid.ts";`,
    "fns/_shared/mid.ts": `import { y } from "./leaf.ts";`,
    "fns/_shared/leaf.ts": `export const y = 1;`,
  };
  const readFile = (p: string) => files[p] ?? null;
  // 직접 import 목록엔 leaf.ts가 없다 — 이래서 grep 한 번으론 부족하다.
  assert.deepEqual(extractRelativeImports(files["fns/alpha/index.ts"]), ["../_shared/mid.ts"]);
  // 전이 closure에는 있다.
  assert.ok(closureFrom("fns/alpha/index.ts", readFile).has("fns/_shared/leaf.ts"));
});

/** 실제 리포에 대해 — 실사고 케이스가 지금도 올바르게 잡히는지. */
test("실사고 재현: companionBook.ts 변경 → chat-summary-titles가 배포 대상에 포함", () => {
  const hits = functionsNeedingDeploy(["supabase/functions/_shared/prompts/companionBook.ts"]);
  assert.ok(hits.includes("chat-summary-titles"), `놓침: ${JSON.stringify(hits)}`);
});

test("실사고 재현: companionCast.ts 변경 → story-questions + chat-summary-titles 둘 다", () => {
  const hits = functionsNeedingDeploy(["supabase/functions/_shared/prompts/companionCast.ts"]);
  assert.ok(hits.includes("story-questions"), `story-questions 놓침: ${JSON.stringify(hits)}`);
  assert.ok(hits.includes("chat-summary-titles"), `chat-summary-titles(간접) 놓침: ${JSON.stringify(hits)}`);
});

test("무관한 파일 변경은 아무 함수도 배포 대상이 아니다(오탐 방지)", () => {
  assert.deepEqual(functionsNeedingDeploy(["README.md", "src/pages/PreviewStory.tsx"]), []);
});
