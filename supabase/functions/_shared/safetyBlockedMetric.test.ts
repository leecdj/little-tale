import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WARNING_STAGES, severityOf, alertHeadline } from "./alertPolicy.ts";

// ── 이 파일이 잠그는 것 (CS-P0-002) ─────────────────────────────────────────
// `SAFETY_BLOCKED`는 3곳에서 throw되는데 **소비부가 0건**이었다. 부적절한 요청이 실제로
// 들어왔다는 유일한 증거가 console.warn 한 줄로 끝나, ①오늘 몇 건인지 모르고 ②반복 시도를
// 모르고 ③필터를 고쳐도 나아졌는지 몰랐다.
//
// 이 배선은 조용히 죽기 쉽다 — 카운터가 빠져도 제품은 정상 동작하고 화면도 멀쩡하다.
// 그래서 "세는가"를 테스트로 붙잡아 둔다.

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(here, rel), "utf8");

test("스테이지가 warning으로 등록돼 있다 (info면 Slack이 조용하다)", () => {
  assert.ok((WARNING_STAGES as readonly string[]).includes("err_safety_blocked"));
  assert.equal(severityOf("err_safety_blocked"), "warning");
});

test("🔴 Slack 문구가 사람 말이다 — 라벨이 없으면 '스테이지명 발생'이 그대로 나간다", () => {
  const line = alertHeadline("err_safety_blocked", 3);
  assert.equal(
    line.includes("err_safety_blocked"),
    false,
    `라벨 미등록 — 받는 사람이 못 읽는다: ${line}`,
  );
  // 받는 사람이 조치를 정할 수 있어야 한다. 부적절한 입력과 필터 오차단은 조치가 정반대다.
  assert.match(line, /안전/);
  assert.match(line, /3명/, "규모를 같이 보여준다");
});

test("이름이 `err_` 로 시작한다 — 에러 피드 WHERE 필터에 자동으로 걸리기 위해서다", () => {
  // admin_error_feed는 `stage LIKE 'err\_%'`로 거른다. 다른 이름을 쓰면 카운트는 올라가지만
  // /admin 화면에 **영원히 안 뜬다**(계측했는데 아무도 못 보는 상태).
  assert.ok("err_safety_blocked".startsWith("err_"));
});

test("차단 3지점이 전부 계측된다", () => {
  const pageImg = read("../generate-images/index.ts");
  const charImg = read("../generate-character-images/index.ts");

  // ① 페이지 그림: 순화까지 실패했을 때만
  assert.ok(pageImg.includes('bumpFunnel("err_safety_blocked")'), "generate-images 미계측");
  // ② 초상: 차단 즉시(순화 대체가 없다)
  // ③ Vision(CHARACTER LOCK): noteAppearanceFailure 안에서 safety일 때만
  assert.equal(
    (charImg.match(/bumpFunnel\("err_safety_blocked"\)/g) ?? []).length,
    2,
    "generate-character-images는 초상 차단과 Vision 차단 두 곳에서 세야 한다",
  );
  assert.ok(charImg.includes('from "../_shared/funnelCounter.ts"'), "카운터 import 누락");
});

test("🔴 순화로 회수된 건은 세지 않는다 — 세면 경보가 오차단 노이즈로 덮인다", () => {
  const src = read("../generate-images/index.ts");
  const branch = src.slice(src.indexOf("if (isSafetyBlockedError(primaryError))"));
  const softenTry = branch.slice(0, branch.indexOf("} else {"));
  const bumpAt = softenTry.indexOf('bumpFunnel("err_safety_blocked")');
  const catchAt = softenTry.indexOf("catch (softenError)");
  assert.ok(bumpAt > 0 && catchAt > 0, "순화 분기를 찾지 못했다");
  assert.ok(
    bumpAt > catchAt,
    "카운터가 순화 성공 경로에 있다 — 사용자가 정상 그림을 받은 건은 사고가 아니다",
  );
});

test("🔴 Vision 일반 실패는 세지 않는다 — 섞으면 '안전 신호'가 'Vision 실패율'이 된다", () => {
  const src = read("../generate-character-images/index.ts");
  const fn = src.slice(src.indexOf("function noteAppearanceFailure"));
  const body = fn.slice(0, fn.indexOf("\n}"));
  assert.ok(
    /if \(safety\) bumpFunnel\("err_safety_blocked"\)/.test(body),
    "안전 차단일 때만 세야 한다",
  );
});

test("SQL과 정책이 같은 파일 세대를 본다 (교체 마이그레이션 이후에도)", () => {
  // 종전 가드는 마이그레이션 파일명을 하드코딩해, CREATE OR REPLACE로 함수를 교체하면
  // **적용된 정의가 아니라 낡은 파일**을 검사했다. 최신 정의를 찾는지 확인한다.
  const dir = join(here, "..", "..", "migrations");
  const latest = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse()
    .find((f) => readFileSync(join(dir, f), "utf8").includes("FUNCTION public.admin_error_feed"));
  assert.ok(latest, "admin_error_feed 정의를 찾지 못했다");
  const sql = readFileSync(join(dir, latest!), "utf8");
  assert.ok(sql.includes("'err_safety_blocked'"), `최신 정의(${latest})에 새 스테이지가 없다`);
});
