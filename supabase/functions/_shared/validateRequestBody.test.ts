import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

/**
 * 요청 스키마를 **실제 파일 그대로** 로드해 파싱 결과를 확인한다.
 *
 * 🔴 왜 이 테스트가 생겼나 (2026-08-27):
 *   `.superRefine`을 `generateTtsBodySchema`에만 붙이려던 게 복붙으로 **세 스키마 전부**에
 *   붙어, `story-hints`·`chat-summary-titles`가 **모든 유효 요청을 400으로 거부**하는 회귀가 났다.
 *   그런데 `npm run verify`는 완전히 그린이었다 — 구조적 사각지대였다:
 *     · `tsconfig.app.json`의 include가 `["src","api"]`뿐이라 `supabase/functions/`는 typecheck 대상이 아니다
 *     · zod를 **Deno URL**로 임포트해서 node가 이 파일을 로드조차 못 한다
 *   그래서 여기서는 소스를 읽어 **zod 임포트만 로컬 패키지로 바꿔** 임시 파일로 쓰고 로드한다.
 *   스키마를 손으로 미러링하지 않는 이유 = 미러는 반드시 드리프트한다(그럼 가드가 거짓말을 한다).
 */
const dir = dirname(fileURLToPath(import.meta.url));
const probe = join(dir, "_schemaProbe.gen.ts");
after(() => { if (existsSync(probe)) unlinkSync(probe); });

const DENO_ZOD = /https:\/\/deno\.land\/x\/zod@v([\d.]+)\/mod\.ts/;
const src = readFileSync(join(dir, "validateRequestBody.ts"), "utf8");
const pinned = src.match(DENO_ZOD)?.[1];
writeFileSync(probe, src.replace(DENO_ZOD, "zod"));
const mod = await import(probe);
const localZod = createRequire(import.meta.url)("zod/package.json").version as string;

test("로컬 zod가 Deno 핀과 같은 버전대여야 이 테스트가 의미 있다", () => {
  assert.ok(pinned, "Deno zod 임포트를 못 찾았다 — 임포트가 바뀌면 이 가드가 무의미해진다");
  assert.equal(
    localZod.split(".").slice(0, 2).join("."),
    pinned!.split(".").slice(0, 2).join("."),
    `로컬 zod ${localZod} vs Deno 핀 ${pinned} — 버전이 갈리면 파싱 동작이 달라진다`,
  );
});

test("[회귀] story-hints 정상 요청이 통과한다 — superRefine 오염으로 전면 400이었다", () => {
  const r = mod.storyHintsBodySchema.safeParse({
    storyId: "abc-123", questionIndex: 0, question: "무엇을 볼까?", ageGroup: "sprout",
  });
  assert.equal(r.success, true, `거부됨: ${JSON.stringify(r.error?.issues)}`);
});

test("[회귀] chat-summary-titles 정상 요청이 통과한다", () => {
  const r = mod.chatSummaryTitlesBodySchema.safeParse({
    theme: "adventure", answers: ["토끼"], childName: "지우",
  });
  assert.equal(r.success, true, `거부됨: ${JSON.stringify(r.error?.issues)}`);
});

test("generate-tts: kind별 필수 필드 — turn은 bubbles, 나머지는 text", () => {
  const base = { storyId: "s1", persona: "child" as const };
  assert.equal(
    mod.generateTtsBodySchema.safeParse({ ...base, kind: "turn", bubbles: ["안녕"] }).success, true);
  assert.equal(
    mod.generateTtsBodySchema.safeParse({ ...base, kind: "turn" }).success, false, "bubbles 없으면 거부");
  assert.equal(
    mod.generateTtsBodySchema.safeParse({ ...base, kind: "question", text: "안녕" }).success, true);
  assert.equal(
    mod.generateTtsBodySchema.safeParse({ ...base, kind: "question" }).success, false, "text 없으면 거부");
  // kind 기본값은 page — text가 있어야 한다
  assert.equal(mod.generateTtsBodySchema.safeParse({ ...base, text: "본문", pageNumber: 1 }).success, true);
});
