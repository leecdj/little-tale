import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * 원격 import 규율. (2026-08-13 장애의 재발 방지)
 *
 * ## 왜 이 테스트가 있는가
 *
 * Edge Function은 npm이 아니라 **URL로 의존성을 가져온다.** 그래서 lockfile이 없고,
 * **배포할 때마다 그 시점의 원격 코드를 새로 받아온다.** 우리 리포에 커밋 하나 없어도
 * 다음 배포에서 동작이 바뀔 수 있다는 뜻이다.
 *
 * 2026-08-13에 그 일이 실제로 일어났다 — `imagescript`가 모듈 로드 시 받아오는 WASM의
 * brotli 디코딩이 실패해 worker가 통째로 죽었고, **롤백으로 고쳐지지 않았다**(원격 코드는
 * 어느 커밋을 배포해도 같은 것을 가져온다). 기록: `docs/history/incidents/2026-08-13-…`
 *
 * 그때 전수 조사에서 `deno.land/x/zod/mod.ts`가 **버전 없이** 박혀 있는 것을 발견했다.
 * Deno 자신이 응답에 `x-deno-warning: Implicitly using latest version`을 실어 보내고 있었는데
 * 아무도 그걸 볼 자리가 없었다. 이 테스트가 그 자리다.
 */

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "node_modules" || name === "_versions") continue;
      out.push(...walk(p));
    } else if (name.endsWith(".ts") && !name.includes(".test.")) {
      out.push(p);
    }
  }
  return out;
}

const files = walk(fnRoot);

/** 소스에서 원격 URL import를 전부 뽑는다(정적·동적 both). */
function remoteImports(src: string): string[] {
  return [...src.matchAll(/["'](https:\/\/[^"']+)["']/g)]
    .map((m) => m[1])
    .filter((u) => /\.(ts|js|mjs)$|esm\.sh\//.test(u));
}

test("🔴 모든 원격 import에 버전이 박혀 있다 — 없으면 배포마다 다른 코드를 받아온다", () => {
  const unpinned: string[] = [];
  for (const f of files) {
    for (const url of remoteImports(readFileSync(f, "utf8"))) {
      // deno.land/std@x · deno.land/x/pkg@v1 · esm.sh/pkg@2 — `@` 뒤 버전이 있어야 한다.
      const hasVersion = /@v?\d/.test(url);
      if (!hasVersion) unpinned.push(`${relative(fnRoot, f)} → ${url}`);
    }
  }
  assert.deepEqual(
    unpinned,
    [],
    `버전 없는 원격 import (배포마다 최신을 받아온다):\n  ${unpinned.join("\n  ")}`,
  );
});

test("🔴 정적 import로 원격 WASM 라이브러리를 부르지 않는다 — 모듈 평가 중 죽으면 worker가 통째로 간다", () => {
  // 알려진 위험군. 늘리는 것은 자유지만 줄이지 말 것 — 각각 사고 이력이 있거나
  // 모듈 로드 시 네트워크를 타는 것이 확인된 라이브러리다.
  const WASM_BACKED = ["imagescript"];
  const offenders: string[] = [];
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const line of src.split("\n")) {
      if (!/^\s*import\s/.test(line)) continue;          // 정적 import 줄만
      if (line.includes("typeof import(")) continue;      // 타입 전용은 런타임 영향 0
      if (WASM_BACKED.some((p) => line.includes(p))) {
        offenders.push(`${relative(fnRoot, f)} → ${line.trim().slice(0, 90)}`);
      }
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `WASM 라이브러리를 정적 import 중 (동적 import + fail-open으로 바꿀 것):\n  ${offenders.join("\n  ")}`,
  );
});

test("원격 import 목록이 예상 밖으로 늘지 않았다 — 새 원격 의존은 의식적 결정이어야 한다", () => {
  // 의존 하나가 곧 "우리가 통제 못 하는 배포 시점 변수" 하나다. 늘릴 수는 있으나
  // 이 목록을 함께 고치게 해서 **모르는 새 늘어나는 것**을 막는다.
  const ALLOWED = [
    "deno.land/std@0.168.0/http/server.ts",
    "deno.land/std@0.168.0/encoding/base64.ts",
    "deno.land/x/zod@v3.25/mod.ts",
    "esm.sh/@supabase/supabase-js@2",
    // imagescript 제거됨(2026-08-13) — full-bleed 크롭을 브라우저 Canvas로 이관하면서
    // Edge에서 WASM 의존이 사라졌다. 되살리려는 시도는 이 목록에서 먼저 막힌다.
  ];
  const found = new Set<string>();
  for (const f of files) {
    for (const url of remoteImports(readFileSync(f, "utf8"))) {
      found.add(url.replace(/^https:\/\//, ""));
    }
  }
  const unexpected = [...found].filter((u) => !ALLOWED.includes(u));
  assert.deepEqual(unexpected, [], `허용 목록에 없는 원격 의존:\n  ${unexpected.join("\n  ")}`);
});
