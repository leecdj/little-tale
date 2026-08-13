import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// ── 이 파일이 잠그는 것 (2026-08-13 장애) ────────────────────────────────────
// imagescript는 모듈 평가 시점에 WASM을 top-level await로 fetch한다. 그 응답의 brotli
// 디코딩이 실패하자 **잡히지 않는 거부**가 되어 generate-images worker가 통째로 죽었다
// (모든 요청 WORKER_ERROR 500). 정적 import면 함수 안의 try/catch는 아무 소용이 없다 —
// 함수 본문에 도달조차 못 하기 때문이다.
//
// 🔴 그리고 **롤백으로 못 고쳤다.** 원격 의존성은 배포마다 새로 받아오므로 우리 코드를
//    어느 시점으로 되돌려도 같은 WASM을 같은 방식으로 가져온다(3개 커밋 롤백 전부 실패).
//    이 테스트가 없으면 누군가 "정적 import가 깔끔하다"며 되돌리고 같은 장애가 재발한다.

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "imageFullBleedCrop.ts"),
  "utf8",
);

test("🔴 imagescript를 정적 import하지 않는다 — 진입 모듈 평가 중 죽으면 worker가 통째로 간다", () => {
  const staticImports = src
    .split("\n")
    .filter((l) => /^\s*import\s/.test(l))
    .filter((l) => l.includes("imagescript"));
  assert.deepEqual(
    staticImports.filter((l) => !l.includes("typeof import(")),
    [],
    `정적 import가 남아 있다:\n${staticImports.join("\n")}`,
  );
});

test("동적 import가 함수 안에서 await된다 — 그래야 실패를 catch가 받는다", () => {
  // 로드는 `imageModPromise ??= import(...)`로 지연 생성하고, 함수는 그것을 await한다.
  // 중요한 건 "await가 try 블록 안에 있는가"이지 import 표현식에 await가 붙는지가 아니다.
  assert.match(src, /import\("https:\/\/deno\.land\/x\/imagescript/, "동적 import가 없다");
  const fn = src.slice(src.indexOf("export async function cropToFullBleed"));
  const tryAt = fn.indexOf("try {");
  const awaitAt = fn.indexOf("await loadImageScript()");
  const catchAt = fn.indexOf("} catch");
  assert.ok(tryAt >= 0 && awaitAt > tryAt && awaitAt < catchAt, "로드 await가 try 블록 안에 있어야 한다");
});

test("실패해도 원본을 돌려준다 — 크롭 실패가 책 실패가 되면 안 된다", () => {
  const fn = src.slice(src.indexOf("export async function cropToFullBleed"));
  const catchBlock = fn.slice(fn.indexOf("} catch"));
  assert.ok(catchBlock.includes("return pngBase64"), "catch가 원본을 반환해야 한다");
  assert.equal(catchBlock.includes("throw"), false, "catch에서 다시 던지면 fail-open이 아니다");
});

test("모듈 로드는 캐시하되 실패 시 캐시를 비운다 (이미지마다 WASM 재다운로드 방지)", () => {
  assert.match(src, /imageModPromise \?\?= import\(/, "성공 시 재사용해야 한다");
  const fn = src.slice(src.indexOf("export async function cropToFullBleed"));
  const catchBlock = fn.slice(fn.indexOf("} catch"));
  assert.ok(catchBlock.includes("imageModPromise = null"), "실패 캐시를 남기면 영구 실패가 된다");
});
