/**
 * CSP가 결제 경로를 허용하는지 지킨다.
 *
 * ## 왜 있나
 * 2026-08-05 프로덕션 실주행에서 콘솔이 이렇게 찍었다:
 *   Framing 'https://payment-gateway-sandbox.tosspayments.com/' violates the following
 *   report-only Content Security Policy directive: "default-src 'self'"
 *
 * 결제에 필요한 것이 **하나도** 허용돼 있지 않았다 — `frame-src` 자체가 없어 `default-src 'self'`로
 * 폴백했고, Toss SDK(`js.tosspayments.com`)는 `script-src 'self'`에 걸린다.
 * 지금은 **Report-Only**라 살아 있지만, enforce로 올리는 순간 결제가 통째로 죽는다.
 * 정적 감사로는 "CSP 있음"으로 보여서 안 잡힌다 — 실제로 결제창을 띄워야 보인다.
 *
 * 이 테스트는 enforce 전환을 대비해 **정책이 결제를 허용하는 상태**를 고정한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type VercelConfig = { headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }> };

function cspDirectives(): Map<string, string[]> {
  const cfg = JSON.parse(readFileSync("vercel.json", "utf8")) as VercelConfig;
  const header = (cfg.headers ?? [])
    .flatMap((h) => h.headers)
    .find((h) => /^content-security-policy(-report-only)?$/i.test(h.key));
  assert.ok(header, "vercel.json에 CSP 헤더가 없다");
  const out = new Map<string, string[]>();
  for (const part of header.value.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) out.set(name.toLowerCase(), values);
  }
  return out;
}

test("CSP — 결제창을 띄울 수 있다 (frame-src·script-src·connect-src)", () => {
  const d = cspDirectives();

  // ① 결제 iframe. frame-src가 없으면 default-src로 폴백해 'self'만 남는다 = 결제창이 안 뜬다.
  const frame = d.get("frame-src");
  assert.ok(frame, "frame-src가 없다 — default-src 'self'로 폴백해 결제 iframe이 막힌다");
  assert.ok(
    frame.some((v) => /tosspayments\.com$/.test(v.replace(/^https:\/\/\*?\.?/, "https://").replace(/^https:\/\//, ""))
      || v.includes("tosspayments.com")),
    `frame-src에 Toss가 없다: ${frame.join(" ")}`,
  );

  // ② 결제 SDK는 외부 스크립트다 — 실측: js.tosspayments.com/v2/standard
  const script = d.get("script-src") ?? d.get("default-src") ?? [];
  assert.ok(script.some((v) => v.includes("tosspayments.com")), `script-src에 Toss SDK가 없다: ${script.join(" ")}`);

  // ③ SDK가 자기 API를 부른다.
  const connect = d.get("connect-src") ?? d.get("default-src") ?? [];
  assert.ok(connect.some((v) => v.includes("tosspayments.com")), `connect-src에 Toss가 없다: ${connect.join(" ")}`);
});

test("CSP — 결제를 열면서 기존 방어는 그대로 둔다", () => {
  const d = cspDirectives();
  // 결제를 허용한다고 아무 데나 열면 안 된다 — 열린 것은 Toss 하나여야 한다.
  for (const key of ["frame-src", "script-src", "connect-src"]) {
    const vals = d.get(key) ?? [];
    assert.ok(!vals.includes("*"), `${key}에 와일드카드 전체 허용이 들어갔다`);
    assert.ok(!vals.some((v) => v === "'unsafe-eval'"), `${key}에 unsafe-eval이 들어갔다`);
  }
  assert.deepEqual(d.get("frame-ancestors"), ["'none'"], "클릭재킹 방어가 풀렸다");
  assert.deepEqual(d.get("object-src"), ["'none'"], "object-src 방어가 풀렸다");
  assert.deepEqual(d.get("base-uri"), ["'self'"], "base-uri 방어가 풀렸다");
});
