/**
 * edge_deps.ts — 변경된 파일 → **재배포가 필요한 edge function 목록**.
 *
 * 왜 필요한가 (2026-07-20 실사고):
 *   `_shared/prompts/companionBook.ts`를 고치고 `story-questions`만 배포할 뻔했다.
 *   `chat-summary-titles`도 이 파일을 쓰는데, 당시 CI 리마인더는
 *   "이를 import하는 **모든 함수** 재배포 필요"라고만 하고 **그게 뭔지 알려주지 않았다**.
 *   경고가 있어도 목록이 없으면 사람도 AI도 grep하러 가지 않는다.
 *
 * ⚠️ 직접 import만 보면 안 된다 — 전이적으로 따라가야 한다.
 *   예: companionCast.ts를 바꾸면 story-questions(직접) + chat-summary-titles
 *   (→companionBook.ts→companionCast.ts, 간접) **둘 다** 배포 대상이다.
 */

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";

const FUNCTIONS_DIR = "supabase/functions";

/** 소스에서 상대경로 import 대상들을 뽑는다(`./x.ts`, `../y/z.ts`). */
export function extractRelativeImports(src: string): string[] {
  const out: string[] = [];
  const re = /(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) out.push(m[1]);
  return out;
}

/** 파일 하나에서 시작해 전이적으로 도달 가능한 모든 소스 파일(리포 상대경로). */
export function closureFrom(entry: string, readFile: (p: string) => string | null): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const cur = queue.pop()!;
    if (seen.has(cur)) continue;
    seen.add(cur);
    const src = readFile(cur);
    if (src === null) continue;
    for (const rel of extractRelativeImports(src)) {
      const next = relative(".", resolve(dirname(cur), rel)).replace(/\\/g, "/");
      if (!seen.has(next)) queue.push(next);
    }
  }
  return seen;
}

const readFileOrNull = (p: string): string | null => {
  try {
    if (!existsSync(p) || !statSync(p).isFile()) return null;
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
};

/** 배포 가능한 edge function 이름들(=_shared 제외, index.ts를 가진 디렉토리). */
export function listEdgeFunctions(dir = FUNCTIONS_DIR): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => n !== "_shared")
    .filter((n) => existsSync(`${dir}/${n}/index.ts`))
    .sort();
}

/**
 * 변경 파일 목록 → 재배포가 필요한 함수 목록.
 * 함수의 전이적 의존 집합에 변경 파일이 하나라도 들어 있으면 그 함수는 배포 대상.
 */
export function functionsNeedingDeploy(
  changedFiles: string[],
  opts: { dir?: string; readFile?: (p: string) => string | null } = {},
): string[] {
  const dir = opts.dir ?? FUNCTIONS_DIR;
  const readFile = opts.readFile ?? readFileOrNull;
  const changed = new Set(changedFiles.map((f) => f.replace(/^\.\//, "")));
  const hits: string[] = [];
  for (const fn of listEdgeFunctions(dir)) {
    const closure = closureFrom(`${dir}/${fn}/index.ts`, readFile);
    for (const c of closure) {
      if (changed.has(c)) { hits.push(fn); break; }
    }
  }
  return hits;
}

// CLI: node scripts/edge_deps.ts <changed files...>
if (process.argv[1]?.endsWith("edge_deps.ts")) {
  const changed = process.argv.slice(2).filter(Boolean);
  for (const fn of functionsNeedingDeploy(changed)) console.log(fn);
}
