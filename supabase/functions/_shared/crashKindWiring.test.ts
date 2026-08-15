/**
 * crashKindWiring.test.ts — 크래시 종류 배선 가드.
 *
 * 지키는 계약 6개:
 * 1. **세 파일이 같은 종류를 안다** — `errorInWorld.FailureKind`(판정) ·
 *    `funnelClient.ClientFunnelStage`(타입) · `clientFunnelStages`(서버 화이트리스트).
 *    하나만 고치면 400 "unknown stage"로 조용히 버려진다.
 * 2. **React 밖 실패를 실제로 잡는다** — 전역 핸들러가 설치돼 있어야 한다.
 *    이게 빠지면 감사가 말한 "예상 밖"의 대부분이 그대로 콘솔에서 끝난다.
 * 3. **마운트보다 먼저 설치** — 마운트 중 죽는 것도 잡으려면 순서가 그래야 한다.
 * 4. **boundary가 종류를 붙인다** — `error_shown`만으로는 "무엇이"를 못 답한다.
 * 5. **크래시 문맥에서 정적 import 금지** — 계측 모듈이 죽어 있어도 화면은 살아야 한다.
 * 6. **PII 0** — 이 경로에 메시지·스택·URL이 실리지 않는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(fnRoot, "..", "..");
const read = (rel: string) => readFileSync(join(repoRoot, rel), "utf8");

const KINDS = ["render", "chunk", "network", "timeout", "congestion", "server", "unknown"] as const;
const STAGES = KINDS.map((k) => `crash_${k}`);

test("서버 화이트리스트에 크래시 단계가 전부 있다", () => {
  const src = readFileSync(join(fnRoot, "_shared/clientFunnelStages.ts"), "utf8");
  for (const s of STAGES) {
    assert.ok(src.includes(`"${s}"`), `clientFunnelStages.ts에 ${s} 누락 — 서버가 400으로 버린다`);
  }
});

test("클라 타입이 같은 단계를 쓴다", () => {
  const src = read("src/lib/funnelClient.ts");
  for (const s of STAGES) {
    assert.ok(src.includes(`'${s}'`), `funnelClient.ts에 ${s} 누락`);
  }
});

test("판정기가 그 종류를 전부 만든다", () => {
  const src = read("src/lib/errorInWorld.ts");
  for (const k of KINDS) {
    assert.ok(new RegExp(`'${k}'`).test(src), `errorInWorld에 ${k} 종류 누락`);
  }
  // 단계 이름 조립 규칙이 바뀌면 위 두 목록과 어긋난다.
  assert.ok(read("src/lib/crashReport.ts").includes("`crash_${kind}`"), "단계 조립 규칙이 바뀌었다");
});

test("🔴 React 밖 실패를 잡는 핸들러가 설치돼 있다 (orphan 방지)", () => {
  const src = read("src/lib/crashReport.ts");
  assert.match(src, /addEventListener\(\s*['"]error['"]/, "window error 핸들러가 없다");
  assert.match(src, /addEventListener\(\s*['"]unhandledrejection['"]/, "unhandledrejection 핸들러가 없다");

  const main = read("src/main.tsx");
  assert.ok(main.includes("installCrashHandlers()"), "main.tsx에서 핸들러를 설치하지 않는다");
  // 순서: 설치가 createRoot보다 앞이어야 마운트 중 죽는 것도 잡는다.
  assert.ok(
    main.indexOf("installCrashHandlers()") < main.indexOf("createRoot("),
    "핸들러 설치가 React 마운트보다 뒤다 — 마운트 중 크래시를 놓친다",
  );
});

test("boundary가 종류를 붙여 보고한다", () => {
  const src = read("src/components/AppErrorBoundary.tsx");
  assert.ok(src.includes('trackFunnel("error_shown")'), "기존 error_shown 계측이 사라졌다");
  assert.match(src, /reportCrash\(error,\s*"render"\)/, "boundary가 종류를 안 붙인다");
});

test("🔴 크래시 문맥에서 계측 모듈을 정적 import 하지 않는다", () => {
  for (const f of ["src/lib/crashReport.ts", "src/components/AppErrorBoundary.tsx"]) {
    const src = read(f);
    assert.ok(
      !/^import\s+\{[^}]*\}\s+from\s+["']@\/lib\/funnelClient["']/m.test(src),
      `${f}가 funnelClient를 정적 import 한다 — 계측이 죽으면 화면도 죽는다`,
    );
    assert.ok(src.includes('import("@/lib/funnelClient")') || src.includes("import('@/lib/funnelClient')"),
      `${f}에 동적 import가 없다`);
  }
});

test("🔴 /admin 에러 피드가 crash_*를 통과시킨다 — 이게 없으면 orphan이다", () => {
  /**
   * 초판 가드는 파일 세 곳에 문자열이 있는지만 봤다. 그래서 **데이터가 쌓이지만 화면엔
   * 안 뜨는 상태**를 통과시켰다(검수 [심각]). 계측의 완성은 producer가 아니라 consumer다.
   *
   * `admin_error_feed`는 여러 마이그레이션에 걸쳐 재정의되므로 **가장 최신 정의**를 찾아 검사한다.
   */
  const migDir = join(repoRoot, "supabase", "migrations");
  const latest = readdirSync(migDir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse()
    .find((f) => readFileSync(join(migDir, f), "utf8").includes("FUNCTION public.admin_error_feed"));
  assert.ok(latest, "admin_error_feed 정의를 찾지 못했다");
  const sql = readFileSync(join(migDir, latest!), "utf8");
  assert.match(
    sql,
    /stage LIKE 'crash\\_%'/,
    "최신 admin_error_feed가 crash_%를 안 받는다 — 계측이 /admin에 안 닿는다",
  );
});

test("크래시 경로에 PII가 실리지 않는다", () => {
  const src = read("src/lib/crashReport.ts");
  // 보고에 나가는 것은 종류 하나뿐이어야 한다 — 메시지·스택을 trackFunnel에 넘기면 안 된다.
  assert.ok(
    !/trackFunnel\([^)]*(message|stack|\.reason|err\b|error\b)/.test(src),
    "trackFunnel에 에러 객체·메시지가 넘어간다 — PII 0 계약 위반",
  );
  for (const bad of ["storyId", "userId", "email", "childName", "location.href"]) {
    assert.ok(!src.includes(bad), `크래시 경로에 ${bad}가 있다`);
  }
});
