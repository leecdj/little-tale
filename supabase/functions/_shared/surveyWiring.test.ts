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
import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { COMMENT_MAX_LENGTH } from "./surveyComment.ts";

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
    /import\s*\{[^}]*\bsurveyStages\b[^}]*\}\s*from\s*"\.\.\/_shared\/surveyStages\.ts"/.test(code),
    "surveyStages import가 없다",
  );
  assert.ok(/surveyStages\(/.test(code), "surveyStages 호출이 없다");
  // 인자 형태(`surveyStages(body)`)를 고정하던 옛 단언은 프록시였다 — comment 분리 때문에
  // 인자가 바뀌자 계약이 멀쩡한데도 깨졌다. 지켜야 할 **진짜 계약**은 "엣지가 스테이지 키를
  // 직접 만들지 않는다"이므로 그걸 본다.
  // `survey_comments`(표 이름)는 제외 — 스테이지 키가 아니다.
  assert.ok(
    !/["'`]survey_(?!comments)/.test(code),
    "엣지가 survey_ 스테이지 키를 직접 만들고 있다 — 키 생성은 surveyStages 단독 책임",
  );
});

test("[선택서술] comment 검증은 surveyComment(_shared)만 — 엣지가 자체 정규식으로 거르지 않는다", () => {
  assert.ok(
    /import\s*\{[^}]*\bnormalizeComment\b[^}]*\}\s*from\s*"\.\.\/_shared\/surveyComment\.ts"/.test(code),
    "normalizeComment import가 없다",
  );
  assert.ok(/normalizeComment\(/.test(code), "normalizeComment 호출이 없다");
});

test("[선택서술] 저장 표가 마이그레이션 정의와 일치하고 작성자 식별 컬럼이 없다", () => {
  assert.ok(/from\("survey_comments"\)/.test(code), "survey_comments insert가 없다");
  // 파일명이 아니라 **접미사**로 찾는다 — 이 가드가 지키는 것은 표의 정의이지 타임스탬프가
  // 아니다. 실제로 2026-08-04에 버전 충돌(같은 날 두 파일이 20260801000000)을 풀려고
  // 번호를 바꿨더니 이 테스트만 깨졌다. 다시 바뀌어도 가드는 살아 있어야 한다.
  const migDir = join(fnRoot, "..", "migrations");
  const migFile = readdirSync(migDir).find((f) => f.endsWith("_create_survey_comments.sql"));
  assert.ok(migFile, "survey_comments 마이그레이션 파일을 찾지 못했다");
  const mig = readFileSync(join(migDir, migFile), "utf8");
  assert.ok(/create table[\s\S]*public\.survey_comments/i.test(mig), "테이블 정의가 없다");
  // `--` 주석을 걷어내고 본다 — 주석은 "user_id를 두지 않는다"처럼 금지어를 **설명**하려고
  // 일부러 쓴다. 주석까지 검사하면 의도를 적을수록 게이트가 깨지는 역설이 된다.
  const migCode = mig.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  // 이 표의 존립 근거 — 작성자를 못 찾는다. 컬럼이 생기면 언젠가 채워진다.
  for (const forbidden of ["user_id", "story_id", "child_profile_id", "email"]) {
    assert.ok(
      !migCode.includes(forbidden),
      `survey_comments에 ${forbidden} 컬럼이 생겼다 — 익명 계약 위반`,
    );
  }
  // 시분초를 남기면 다른 표와 대조해 작성자를 역추적할 수 있다.
  assert.ok(/created_on\s+date/.test(mig), "created_on이 date가 아니다(타임스탬프는 역추적 실마리)");
  assert.ok(/enable row level security/i.test(mig), "RLS가 꺼져 있다");

  // SQL의 길이 상한 리터럴이 TS 상수와 어긋나면 UI·Edge는 통과시키는데 DB insert만
  // 조용히 죽는다(그 조합은 "글 쓴 사람만 500"이라 부분 장애로 안 보인다).
  const m = /char_length\(comment\)\s+between\s+1\s+and\s+(\d+)/i.exec(migCode);
  assert.ok(m, "길이 상한 constraint를 못 찾았다");
  assert.equal(
    Number(m![1]),
    COMMENT_MAX_LENGTH,
    "마이그레이션 길이 상한이 COMMENT_MAX_LENGTH와 다르다",
  );
});

test("[선택서술] PII 0 — 의견 본문이 로그로 흐르지 않는다", () => {
  // 로그에 본문이 남으면 그 로그가 곧 비익명 사본이 된다.
  assert.ok(
    !/console\.[a-z]+\([^)]*\.comment\b/.test(code),
    "로그에 comment 본문이 들어갔다",
  );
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
