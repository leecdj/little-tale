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

/**
 * 결제위젯이 실제로 여는 iframe 오리진 — 2026-08-13 로컬 실측(`document.querySelectorAll('iframe')`):
 *   https://payment-widget.tosspayments.com/v2/entry/payment-window   ← 현행(결제창형)
 *   https://payment-widget.tosspayments.com/v2/entry/payment-methods  ← 구 주문서형
 *   https://payment-widget.tosspayments.com/v2/entry/agreement        ← 구 주문서형
 * 경로는 달라도 오리진은 하나다 — 그래서 아래 검사는 경로가 아니라 오리진만 본다.
 * 위 `frame-src` 검사는 문자열에 "tosspayments.com"만 있으면 통과하므로,
 * `https://payment-gateway.tosspayments.com` 같은 **단일 호스트**만 적혀 있어도 초록이 뜬다.
 * 그 상태에서 enforce로 올리면 결제수단 목록이 통째로 안 뜬다 — 결제창이 안 뜨는 것과 같고,
 * 카드사 심사에서는 그대로 반려다. 그래서 오리진 단위로 따로 잠근다.
 */
const WIDGET_IFRAME_ORIGINS = [
  "https://payment-widget.tosspayments.com",
];

/** CSP 소스 하나가 그 오리진을 실제로 덮는가 — 정확히 같거나, `*.` 와일드카드가 상위 도메인일 때. */
function covers(source: string, origin: string): boolean {
  if (source === origin) return true;
  const m = /^https:\/\/\*\.(.+)$/.exec(source);
  if (!m) return false;
  const host = origin.replace(/^https:\/\//, "");
  // `*.tosspayments.com`은 `a.tosspayments.com`을 덮지만 `tosspayments.com` 자체는 아니다(CSP 규격).
  return host.endsWith(`.${m[1]}`);
}

test("CSP — 결제위젯 iframe 오리진이 frame-src에 실제로 덮인다", () => {
  const frame = cspDirectives().get("frame-src") ?? [];
  for (const origin of WIDGET_IFRAME_ORIGINS) {
    assert.ok(
      frame.some((src) => covers(src, origin)),
      `frame-src가 ${origin}을 못 덮는다 — enforce 전환 시 결제수단 UI가 안 뜬다: ${frame.join(" ")}`,
    );
  }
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
