/**
 * securityHeaders.test.ts — vercel.json 보안 헤더 회귀 가드 (감사 2026-07-28 P1-10).
 *
 * 왜 필요한가: 이 헤더들은 **없어도 앱이 정상 동작**하므로, 실수로 지워져도 아무도 모른다.
 * 특히 클릭재킹 방어(X-Frame-Options·frame-ancestors)가 빠지면 약관 동의 기록이 오염될 수 있고,
 * `VITE_TOSS_CLIENT_KEY`가 주입되는 순간 결제 클릭재킹으로 **P0가 조용히 켜진다.**
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const vercel = JSON.parse(readFileSync(join(repoRoot, "vercel.json"), "utf8"));
const headers: Array<{ key: string; value: string }> = vercel.headers?.[0]?.headers ?? [];
const get = (k: string) => headers.find((h) => h.key.toLowerCase() === k.toLowerCase())?.value;

test("SPA rewrite가 살아 있다 — 헤더 추가가 라우팅을 깨지 않았는지", () => {
  // [2026-08-04] 앵커를 **인덱스에서 source 대조로** 바꿨다. 공유 카드용 `/s/:token` 리라이트가
  // catch-all보다 앞에 와야 하므로(shareOgHtml.test.ts가 그 순서를 잠근다) 0번 고정은 더 이상
  // 성립하지 않는다. 지키려던 계약은 "SPA catch-all이 살아 있다"이지 "그게 첫 항목이다"가 아니다.
  const catchAll = (vercel.rewrites ?? []).find(
    (r: { source: string }) => r.source === "/(.*)",
  );
  // [2026-10-21] 폴백은 `/spa.html`(noindex 셸) — `/index.html`은 이제 빌드 때 구운 홈이다(scripts/prerender.ts).
  assert.equal(catchAll?.destination, "/spa.html");
});

test("클릭재킹 방어 2겹 — 약관 동의·결제 UI가 iframe에 낚이지 않게", () => {
  assert.equal(get("X-Frame-Options"), "DENY");
  assert.match(get("Content-Security-Policy-Report-Only") ?? "", /frame-ancestors 'none'/);
});

test("나머지 헤더 3종 존재", () => {
  assert.equal(get("X-Content-Type-Options"), "nosniff");
  assert.match(get("Referrer-Policy") ?? "", /strict-origin/);
  assert.match(get("Permissions-Policy") ?? "", /camera=\(\)/);
});

test("HSTS: preload는 넣지 않는다 — 서브도메인 전수 HTTPS 확인 전에는 되돌리기가 매우 어렵다", () => {
  const hsts = get("Strict-Transport-Security") ?? "";
  assert.match(hsts, /max-age=\d{7,}/);
  assert.ok(!/preload/.test(hsts), "preload가 들어갔다 — 되돌리기 어려운 one-way 결정");
});

test("CSP는 Report-Only로만 — enforce하면 Tailwind 런타임 인라인 스타일이 깨진다", () => {
  assert.ok(get("Content-Security-Policy-Report-Only"), "Report-Only CSP가 없다");
  assert.ok(
    !get("Content-Security-Policy"),
    "CSP를 enforce로 승격했다 — 위반 리포트를 1주 관찰한 뒤에만 올릴 것",
  );
});

test("CSP의 Supabase 오리진이 실제 프로젝트와 일치 — 어긋나면 앱이 통째로 막힌다", () => {
  const toml = readFileSync(join(repoRoot, "supabase", "config.toml"), "utf8");
  const ref = toml.match(/project_id\s*=\s*"([^"]+)"/)?.[1];
  assert.ok(ref, "config.toml에서 project_id를 찾지 못함");
  const csp = get("Content-Security-Policy-Report-Only") ?? "";
  for (const directive of ["connect-src", "img-src", "media-src"]) {
    const seg = csp.split(";").find((s) => s.trim().startsWith(directive)) ?? "";
    assert.ok(
      seg.includes(`https://${ref}.supabase.co`),
      `${directive}에 실제 Supabase 오리진(${ref})이 없다`,
    );
  }
});

test("style-src 'unsafe-inline'은 제거 불가 — Tailwind 런타임 인라인 스타일 의존", () => {
  const csp = get("Content-Security-Policy-Report-Only") ?? "";
  const styleSrc = csp.split(";").find((s) => s.trim().startsWith("style-src")) ?? "";
  assert.match(styleSrc, /'unsafe-inline'/, "빼면 Tailwind 런타임 스타일이 깨진다");
});

test("script-src에 'unsafe-eval'/'unsafe-inline'이 없다 — 외부 스크립트 0건이라 불필요", () => {
  const csp = get("Content-Security-Policy-Report-Only") ?? "";
  const scriptSrc = csp.split(";").find((s) => s.trim().startsWith("script-src")) ?? "";
  assert.ok(!/unsafe-(eval|inline)/.test(scriptSrc), `script-src가 느슨해졌다: ${scriptSrc}`);
});
