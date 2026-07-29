/**
 * shareWiring.test.ts — F9 공유 Edge 배선 가드. funnelWiring/surveyWiring과 같은 소스 문자열 방식
 * (엣지 본체는 Deno·esm.sh 임포트라 node 테스트 그물 밖).
 *
 * 지키는 계약 — 전부 design-reviewer 치명 지적에서 나온 것:
 * 1. 조회 응답은 buildSharedStory(화이트리스트)만 통과한다 — DB row 직접 반환 경로 0
 * 2. 조회 레이트리밋은 **fail-open** — guardPaidCall(fail-closed 503) 사용 금지
 * 3. 전용 scope — 기존 유료 예산 scope 재사용 시 공유 트래픽이 결제 고객을 막는다
 * 4. story_shares FK는 ON DELETE CASCADE — 없으면 완성책 삭제가 영구 실패(ADR-0012)
 * 5. config.toml 등록 — 누락 시 verify_jwt 기본값으로 전 요청 401
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(fnRoot, rel), "utf8");
const codeOnly = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const viewer = codeOnly(read("shared-story/index.ts"));
const issuer = codeOnly(read("create-share-link/index.ts"));

test("[F9] 조회 응답은 buildSharedStory만 통과 — DB row 직접 반환 경로 0", () => {
  assert.ok(/buildSharedStory\(/.test(viewer), "buildSharedStory 호출이 없다");
  assert.ok(
    !/successResponse\(\s*(story|data)\s*[,)]/.test(viewer),
    "story/data를 그대로 반환하는 경로가 있다 — 아동 챗 원문·프롬프트 IP가 샌다",
  );
});

test("[F9] 조회 레이트리밋은 fail-open — guardPaidCall(fail-closed 503) 사용 금지", () => {
  assert.ok(
    !/guardPaidCall|enforceRateLimit/.test(viewer),
    "fail-closed 가드를 쓰면 계측 장애 시 공유 링크가 503이 된다(설계 §9-4)",
  );
  assert.ok(/fail-open/i.test(read("shared-story/index.ts")), "fail-open 의도가 주석으로 남아야 한다");
});

test("[F9] 전용 scope — 기존 유료 예산(img·llm·page 등) 재사용 금지", () => {
  const scope = viewer.match(/SHARE_SCOPE\s*=\s*"([^"]+)"/)?.[1];
  assert.ok(scope, "SHARE_SCOPE 상수가 없다");
  for (const paid of ["img", "img-char", "llm-chat", "llm-book", "page", ""]) {
    assert.notEqual(scope, paid, `공유가 유료 예산 scope("${paid}")를 갉아먹는다`);
  }
});

test("[F9] 발급은 자격 판정(결제·완성·페이지 온전성)을 거친다", () => {
  assert.ok(/assessShareEligibility\(/.test(issuer), "자격 판정 호출이 없다");
  assert.ok(/STORYBOOK_PAGE_COUNT/.test(issuer), "페이지 온전성 기준이 상수 참조여야 한다");
});

test("[F9] 마이그레이션: story_shares FK는 ON DELETE CASCADE (ADR-0012 삭제 계약)", () => {
  const mig = readFileSync(
    join(fnRoot, "..", "migrations", "20260731000000_create_story_shares.sql"),
    "utf8",
  );
  assert.match(
    mig.replace(/\s+/g, " "),
    /story_id uuid not null references public\.stories\(id\) on delete cascade/i,
    "CASCADE가 없으면 완성책 삭제가 FK 위반으로 영구 실패한다",
  );
  assert.match(mig, /revoke insert, update, delete on public\.story_shares from anon, authenticated/i,
    "클라 쓰기 권한이 열려 있으면 토큰 자가발급·취소 되돌리기가 가능하다");
  assert.match(mig, /for select to authenticated/i, "SELECT 정책에 TO 절이 없다(감사 P2-4 확대)");
});

test("[F9] config.toml 등록 — 발급=JWT 필수, 조회=무인증", () => {
  const toml = readFileSync(join(fnRoot, "..", "config.toml"), "utf8");
  assert.match(toml, /\[functions\.create-share-link\]\s*\nverify_jwt = true/);
  assert.match(toml, /\[functions\.shared-story\]\s*\nverify_jwt = false/);
});
