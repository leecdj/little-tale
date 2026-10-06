/**
 * mktDashboardWiring.test.ts — 마케팅 현황판 **임시 창구**의 두 계약을 잠근다.
 *
 * ## 왜 이 테스트가 있나 (2026-10-06)
 * `/admin` 「마케팅」 탭은 남이 만든 HTML을 공개 버킷에서 끌어와 관리자에게 보여준다.
 * 위험이 두 개뿐인데 둘 다 **조용히** 깨진다:
 *
 *   1. **주소 유출** — R2 주소를 프런트에 한 줄 박으면 끝난다. 번들은 공개이고
 *      (`AdminDashboard.tsx` 머리말의 그 전제), 한 번 유출된 공개 URL은 회수할 수 없다.
 *      에러도 안 나고 화면도 멀쩡하다 → 테스트가 아니면 아무도 모른다.
 *   2. **격리 해제** — `sandbox` 속성에 `allow-scripts`가 들어오면 남의 마크업이
 *      관리자 세션이 열린 브라우저에서 돌아간다. `allow-same-origin`까지 같이 들어오면
 *      sandbox는 **아무것도 막지 않는다**(명세상 무력화). 이것도 화면상 증상이 0이다.
 *
 * 둘 다 "이 문자열이 있는가/없는가"이고 그것이 **곧 목표**다 — 프록시가 아니라 계약이다
 * (`securitySurface.test.ts`와 같은 종류).
 *
 * ## 세 번째 계약: 관리자 판별을 service_role로 묻지 않는다
 * `is_admin()`은 service_role을 **무조건 통과**시킨다(migration 20260922060000의 의도된 설계).
 * 그래서 서버 키 클라이언트로 `is_admin()`을 부르면 항상 true가 돌아오고, 방벽이 사라진다.
 * 반드시 **호출자 JWT**(anon 키 + Authorization 헤더) 클라이언트로 물어야 한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(repoRoot, ...p), "utf8");

const FN = ["supabase", "functions", "mkt-dashboard", "index.ts"] as const;

/** 주석을 뺀 **실행되는 코드**만 남긴다 — 근거 주석이 심볼명을 언급해도 통과해야 한다. */
function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "node_modules" || name === "dist") continue;
      out.push(...walk(p));
    } else if (/\.(ts|tsx|js|jsx|css|html)$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

test("🔴 [유출] 프런트 소스 어디에도 R2 공개 버킷 주소가 없다 — 번들은 공개다", () => {
  // `pub-…r2.dev`는 R2 공개 버킷의 고정 모양이다. 호스트만 잡으면 경로가 바뀌어도 걸린다.
  const r2 = /pub-[0-9a-f]{20,}\.r2\.dev/i;
  const offenders = walk(join(repoRoot, "src"))
    .filter((p) => r2.test(readFileSync(p, "utf8")))
    .map((p) => p.slice(repoRoot.length + 1));
  assert.deepEqual(
    offenders,
    [],
    "프런트에 R2 공개 주소가 박혔다 — 번들만 뜯으면 누구나 영구히 읽는다. " +
      "주소는 Edge 비밀값 MKT_DASHBOARD_URL에만 둔다",
  );
});

test("🔴 [유출] Edge 함수도 주소를 하드코딩하지 않고 비밀값으로만 읽는다", () => {
  const code = codeOnly(read(...FN));
  assert.match(code, /Deno\.env\.get\("MKT_DASHBOARD_URL"\)/, "비밀값으로 읽지 않는다");
  assert.ok(!/r2\.dev/i.test(code), "함수에 R2 주소가 하드코딩됐다");
  // 주소를 응답·로그에 실으면 비밀값을 클라/로그로 넘기는 것과 같다.
  assert.ok(
    !/successResponse\([^)]*target/s.test(code),
    "응답에 target(주소)을 실었다 — 비밀값이 클라로 넘어간다",
  );
  assert.ok(
    !/console\.(error|log|warn)\([^)]*\btarget\b/.test(code),
    "주소를 로그에 남긴다 — 함수 로그도 유출 경로다",
  );
  // 🔴 간접 유출(검수 지적 2026-10-06): Deno의 **fetch 실패** 메시지는 대개
  //    `error sending request for url (https://…)` 꼴로 **주소를 품는다.** `target`을
  //    안 적어도 그 자리에서 `.message`를 실으면 같은 유출이다 — 종류(`.name`)만 남긴다.
  //    (바깥 catch는 대상이 아니다 — 거기 오는 예외는 supabase 클라이언트 쪽이고
  //     진단에 message가 필요하다. 좁게 잠그지 않으면 가드가 더 나쁜 코드를 강요한다.)
  // `[^)]*`로는 `(e as Error)`의 닫는 괄호에서 끊긴다 — 인자 전체를 보려면 `);`까지 간다.
  const fetchCatch = /console\.error\("\[mkt-dashboard\] upstream fetch 실패",([\s\S]*?)\);/.exec(code);
  assert.ok(fetchCatch, "upstream fetch 실패 로그를 찾지 못했다 — 리팩터 시 이 가드도 갱신");
  assert.match(fetchCatch[1], /\.name/, "fetch 실패 로그가 .name을 쓰지 않는다");
  assert.ok(
    !/\.message/.test(fetchCatch[1]),
    "fetch 실패 로그에 .message를 실었다 — 그 문자열이 R2 주소를 품는다. .name만 남길 것",
  );
});

test("🔴 [격리] 현황판 iframe의 sandbox가 비어 있다 — allow-* 가 하나도 없다", () => {
  const panel = read("src", "components", "admin", "MarketingDashboardPanel.tsx");
  const code = codeOnly(panel);
  assert.match(code, /sandbox=""/, "sandbox 속성이 빈 문자열이 아니다");
  assert.ok(
    !/allow-scripts|allow-same-origin|allow-popups|allow-forms|allow-top-navigation/.test(code),
    "sandbox에 allow-* 가 들어왔다 — 남의 HTML이 관리자 세션에서 돌아간다",
  );
  // 우리 문서에 남의 마크업을 직접 넣는 길이 생기면 iframe 격리가 무의미해진다.
  assert.ok(
    !/dangerouslySetInnerHTML/.test(code),
    "dangerouslySetInnerHTML — 격리를 우회해 우리 DOM에 주입한다",
  );
});

test("🔴 [방벽] 관리자 판별을 호출자 JWT로 묻는다 — service_role로 물으면 항상 true다", () => {
  const code = codeOnly(read(...FN));
  assert.match(code, /rpc\("is_admin"\)/, "is_admin() 확인이 없다");
  assert.ok(
    !/SUPABASE_SERVICE_ROLE_KEY/.test(code),
    "service_role 키를 쓴다 — is_admin()이 service_role을 무조건 통과시키므로 방벽이 사라진다 " +
      "(migration 20260922060000). 이 함수는 읽기 전용이라 서버 키가 필요 없다",
  );
  assert.match(code, /anonKey/, "anon 키 + Authorization 헤더 클라이언트가 없다");
  assert.match(code, /auth\.getUser\(\)/, "getUser() 1차 확인이 없다");
  // 이메일 목록을 함수에 복제하면 DB와 갈린다 — 판별 원본은 DB 하나다.
  assert.ok(!/@gmail\.com/.test(code), "관리자 이메일이 함수에 복제됐다 — 원본은 is_admin() 하나다");
});

test("🔴 [방벽] config.toml이 이 함수에 게이트웨이 JWT를 요구한다", () => {
  const cfg = read("supabase", "config.toml");
  const block = cfg.split(/^\[functions\./m).find((b) => b.startsWith("mkt-dashboard]"));
  assert.ok(block, "config.toml에 [functions.mkt-dashboard] 블록이 없다 — 미설정은 verify_jwt 기본값에 맡기는 것");
  assert.match(block, /verify_jwt\s*=\s*true/, "verify_jwt=true가 아니다 — 무인증 호출이 함수 본문까지 들어온다");
});

test("[미설정] 비밀값이 없으면 스스로 거부한다 — 빈 화면은 「깨졌다」로 오진된다", () => {
  const code = codeOnly(read(...FN));
  assert.match(code, /not configured", 503/, "비밀값 미설정 시 503 거부가 없다");
  const client = read("src", "lib", "marketingDashboard.ts");
  assert.match(client, /not_configured/, "프런트가 미설정 사유를 구분하지 않는다");
});

test("[입력] 함수가 호출자 입력으로 목적지를 고르지 않는다 — 요청 위조 표면 0", () => {
  const code = codeOnly(read(...FN));
  assert.ok(
    !/req\.json\(\)|new URL\(req\.url\)|searchParams/.test(code),
    "요청 본문·쿼리를 읽는다 — 목적지가 호출자 손에 들어갈 길이 생긴다",
  );
});
