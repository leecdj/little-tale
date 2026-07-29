/**
 * surveyWiring.test.ts — submit-survey(F10) 배선 가드. funnelWiring.test.ts와 같은
 * 소스 문자열 방식(엣지 본체는 Deno·esm.sh 임포트라 node 테스트 그물 밖).
 *
 * 지키는 계약:
 * 1. 검증·키 생성은 surveyStages(_shared)만 — 함수 본체가 클라 문자열로 키를 만들면 안 된다.
 * 2. RPC 이름이 마이그레이션 정의(increment_funnel_stage)와 일치.
 * 3. 인증 이중 확인(getUser) 존재 — verify_jwt 게이트웨이 하나에만 의존하지 않는다.
 * 4. PII 0 — user.id가 rpc 인자·console 로그로 흘러 들어가지 않는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(fnRoot, "submit-survey/index.ts"), "utf8");

function codeOnly(s: string): string {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}
const code = codeOnly(src);

test("[F10] submit-survey는 surveyStages로만 키를 만든다", () => {
  assert.ok(
    /import\s*\{\s*surveyStages\s*\}\s*from\s*"\.\.\/_shared\/surveyStages\.ts"/.test(code),
    "surveyStages import가 없다",
  );
  assert.ok(/surveyStages\(body\)/.test(code), "surveyStages(body) 호출이 없다");
});

test("[F10] RPC 이름이 마이그레이션 정의와 일치한다", () => {
  assert.ok(/rpc\("increment_funnel_stage"/.test(code), "increment_funnel_stage 호출이 없다");
  const mig = readFileSync(
    join(fnRoot, "..", "migrations", "20260730000000_create_funnel_events.sql"),
    "utf8",
  );
  assert.ok(mig.includes("FUNCTION public.increment_funnel_stage"), "마이그레이션 정의가 없다");
});

test("[F10] 인증 이중 확인(getUser) — 게이트웨이 verify_jwt에만 의존하지 않는다", () => {
  assert.ok(/auth\.getUser\(\)/.test(code), "함수 내 getUser 확인이 없다");
  const toml = readFileSync(join(fnRoot, "..", "config.toml"), "utf8");
  assert.match(
    toml,
    /\[functions\.submit-survey\]\s*\nverify_jwt = true/,
    "config.toml에 submit-survey verify_jwt=true가 없다",
  );
});

test("[F10] PII 0 — user 식별자가 rpc 인자·로그로 흐르지 않는다", () => {
  assert.ok(!/rpc\([^)]*user/.test(code), "rpc 인자에 user가 들어갔다");
  assert.ok(!/console\.[a-z]+\([^)]*user\.(id|email)/.test(code), "로그에 user 식별자가 들어갔다");
});
