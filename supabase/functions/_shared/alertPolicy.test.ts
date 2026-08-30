/**
 * alertPolicy.test.ts — 경보 판단 잠금.
 *
 * 경보가 틀리는 두 가지 실패는 성격이 다르고 둘 다 조용하다:
 *  - **과다**: 매 발생마다 울리면 며칠 안에 알림을 끄게 된다. 그 뒤엔 진짜 장애도 못 본다.
 *  - **침묵**: 임계를 놓치면 로그인이 죽은 채로 하룻밤이 지난다.
 * 화면도 로그도 멀쩡한 종류의 실패라 테스트가 유일한 그물이다.
 *
 * 🔗 동기화 가드: 심각도 분류가 SQL(`admin_error_feed`)과 갈리면 **화면은 빨간데 Slack은
 *    조용한**(또는 그 반대) 상태가 된다. 아래 마지막 테스트가 마이그레이션 파일을 직접
 *    읽어 두 목록이 같은지 확인한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  ALERT_THRESHOLDS,
  CRITICAL_STAGES,
  WARNING_STAGES,
  baseStage,
  severityOf,
  shouldAlert,
  alertHeadline,
} from "./alertPolicy.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/**
 * `admin_error_feed`를 **가장 나중에 정의한** 마이그레이션의 내용을 돌려준다.
 *
 * ⚠️ 종전엔 파일명을 하드코딩했다(`20260804000000_admin_dashboard.sql`). 함수를 새 마이그레이션에서
 *    `CREATE OR REPLACE`로 교체하는 순간 이 가드는 **실제로 적용된 정의가 아니라 낡은 파일**을
 *    검사하게 되고, 화면과 Slack이 갈려도 통과한다. 파일명이 시간순이므로 마지막 정의를 찾는다.
 *    (2026-08-13 CS-P0-002에서 실제로 교체가 일어나 이 함정이 드러났다.)
 */
function latestErrorFeedSql(): string {
  const dir = join(repoRoot, "supabase", "migrations");
  const hit = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse()
    .map((f) => readFileSync(join(dir, f), "utf8"))
    .find((sql) => sql.includes("FUNCTION public.admin_error_feed"));
  if (!hit) throw new Error("admin_error_feed를 정의한 마이그레이션을 찾지 못했다");
  return hit;
}

test("[경보] critical은 첫 한 명부터 부른다 — 결제·로그인은 1건도 사고다", () => {
  assert.equal(shouldAlert("err_payment", 1), true);
  assert.equal(shouldAlert("err_login", 1), true);
  assert.equal(shouldAlert("budget_img_100", 1), true);
});

test("[경보] warning은 첫 건에 깨우지 않는다 — 그림 한 장 실패는 일상이다", () => {
  assert.equal(shouldAlert("err_image", 1), false);
  assert.equal(shouldAlert("err_image", 2), false);
  assert.equal(shouldAlert("err_image", 3), true, "셋이 겹치면 패턴");
});

test("🔴 [경보] 임계를 넘긴 뒤에는 침묵한다 — `>=`로 쓰면 장애 하나가 알림 100개가 된다", () => {
  // budgetAlarm이 같은 이유로 `===`를 쓴다. 그쪽 주석에 실패 사례가 있다.
  for (const n of [2, 3, 4, 6, 19, 21, 99, 101]) {
    assert.equal(shouldAlert("err_payment", n), false, `${n}에서 울리면 안 된다`);
  }
  for (const n of ALERT_THRESHOLDS.critical) {
    assert.equal(shouldAlert("err_payment", n), true, `${n}에서는 울려야 한다`);
  }
});

test("[경보] info는 절대 보내지 않는다 — 화면에서만 본다", () => {
  for (const stage of ["error_shown", "image_retry_clicked", "landing_view", "book_completed"]) {
    for (const n of [1, 3, 5, 20, 100]) {
      assert.equal(shouldAlert(stage, n), false, `${stage}는 Slack으로 안 간다`);
    }
  }
});

test("[경보] 유입경로 접미사가 붙어도 같은 판단을 한다 — 정책은 광고별로 갈리지 않는다", () => {
  assert.equal(baseStage("err_login__insta"), "err_login");
  assert.equal(severityOf("err_login__insta"), "critical");
  assert.equal(shouldAlert("err_login__insta", 1), true);
});

test("[경보] 잘못된 카운트는 침묵한다 — 0·음수·소수·NaN", () => {
  for (const n of [0, -1, 1.5, NaN, Infinity]) {
    assert.equal(shouldAlert("err_payment", n), false, `${n}`);
  }
});

test("[경보] 문구는 원인이 아니라 **무엇이 막혔는지**를 앞세운다", () => {
  const line = alertHeadline("err_payment", 3);
  assert.match(line, /결제/, "무엇이 막혔는지가 먼저 나와야 한다");
  assert.match(line, /3명/, "규모를 같이 보여준다");
});

test("🔴 [교차폴백] Gemini 전면 실패는 3건째에 사람을 부른다 — 폴백이 지운 알람을 되살린 자리", () => {
  // 3단 폴백(PR#1349) 전에는 Gemini가 죽으면 err_image가 올라 경보가 울렸다. 폴백이 조용히
  // 성공시키면서 그 신호가 사라졌다 — 제품은 안 죽는데 아무도 모르게 안 죽는다.
  for (const stage of ["img_ok_xprov", "img_ok_portrait_xp"]) {
    assert.equal(severityOf(stage), "warning", `${stage}가 info면 Slack이 영원히 조용하다`);
    assert.equal(shouldAlert(stage, 1), false, "일시적 5xx 하나로 깨우지 않는다");
    assert.equal(shouldAlert(stage, 2), false);
    assert.equal(shouldAlert(stage, 3), true, "셋이면 일시적 실패가 아니라 지갑·키다");
  }
});

test("🔴 [교차폴백] 정상 카운터는 절대 경보가 되지 않는다 — 늑대 방지", () => {
  // 이 둘은 평상시에도 계속 오르는 원가 카운터다. 승격하면 경보가 매일 울려 아무도 안 본다.
  // (마이그레이션이 `img\_ok\_%` 와일드카드 대신 두 단계만 명시한 이유와 같은 불변식.)
  for (const stage of ["img_ok_portrait", "img_ok_fallback", "image_generated"]) {
    assert.equal(severityOf(stage), "info", `${stage}가 경보로 승격되면 매일 울린다`);
    assert.equal(shouldAlert(stage, 3), false);
    assert.equal(shouldAlert(stage, 100), false);
  }
});

test("[경보] 단위가 «명»이 아닌 단계는 사건 수로 읽힌다 — 규모를 열 배로 오해하지 않게", () => {
  // Edge에서 bumpFunnel로 직접 세는 단계는 세션이 아니라 사건이다. 한 사람이 그림 열 장을
  // 만들면 열이 오른다 — "10명"이라 쓰면 경보를 읽는 사람이 규모를 오해한다.
  assert.match(alertHeadline("img_ok_xprov", 4), /4장/);
  assert.match(alertHeadline("img_ok_portrait_xp", 5), /5장/);
  // 세션 기반 단계는 종전대로 "명" — 기존 문구를 이 커밋이 바꾸지 않는다.
  assert.match(alertHeadline("err_login", 3), /3명/);
  assert.match(alertHeadline("err_safety_blocked", 3), /3명/);
});

/**
 * 🔴 **가드가 죽은 함수를 지키던 사고를 막는다** (2026-08-30).
 *
 * `admin_error_feed`는 오버로드가 둘이었다 — `(INT)`와 `(INT, DATE, DATE)`.
 * 화면(`src/lib/adminDashboard.ts`의 `fetchErrorFeed`)은 `{p_days, p_from, p_to}`를 보내므로
 * **3-인자만** 부르는데, 세 개의 마이그레이션이 수리를 1-인자 쪽에 넣었다
 * (err_safety_blocked · crash_% · img_ok_xprov). 셋 다 화면에 안 닿았다.
 *
 * 왜 안 걸렸나: 이 파일을 포함한 테스트 셋이 「가장 최신 정의」만 찾았고 그게 계속 1-인자였다.
 * **가드는 통과하는데 화면은 안 바뀌는** 상태 = 계약이 아니라 프록시였다.
 *
 * 그래서 이제 «최신 정의가 화면이 부르는 그 시그니처인가»를 함께 잠근다.
 */
test("🔴 [단일진실] 최신 admin_error_feed가 화면이 부르는 시그니처다 — 오버로드가 갈리면 수리가 화면에 안 닿는다", () => {
  const sql = latestErrorFeedSql();
  const defs = [...sql.matchAll(/FUNCTION public\.admin_error_feed\s*\(([^)]*)\)/g)]
    .map((m) => m[1])
    // DROP/REVOKE/GRANT/COMMENT 줄은 타입만 적는다(`INT, DATE, DATE`) — 정의가 아니다.
    .filter((d) => d.includes("p_days"));
  // 🔴 **유일성을 먼저 잠근다.** `find()`로 첫 매치만 보면, 한 파일이 올바른 3-인자를 먼저
  //    쓰고 1-인자 오버로드를 뒤에 또 만들어도 통과한다 — 이 테스트가 막으려던 사고
  //    그 자체가 다시 열린다(검수가 합성 재현으로 실증, 2026-08-30).
  assert.equal(
    defs.length,
    1,
    `최신 마이그레이션이 admin_error_feed를 ${defs.length}번 정의한다 — 오버로드가 갈리면 수리가 화면에 안 닿는다`,
  );
  const body = defs[0];
  for (const arg of ["p_days", "p_from", "p_to"]) {
    assert.ok(body.includes(arg), `최신 정의가 ${arg}를 안 받는다 — 화면이 부르는 것은 3-인자판이다`);
  }
});

test("🔴 [단일진실] 유입경로 접미사를 벗기고 심각도를 판정한다 — err_payment__insta가 info면 안 된다", () => {
  // 라이브 3-인자 본문에는 SPLIT_PART가 없어 접미사가 붙은 결제 실패가 info로 표시됐다
  // (2026-08-30 실측). Slack 쪽은 baseStage()가 벗기므로 화면만 갈려 있었다.
  const sql = latestErrorFeedSql();
  const caseBlock = sql.slice(sql.indexOf("CASE"), sql.indexOf("END"));
  assert.ok(
    caseBlock.includes("SPLIT_PART"),
    "심각도 CASE가 접미사를 안 벗긴다 — 화면과 Slack(baseStage)이 갈린다",
  );
  assert.equal(severityOf("err_payment__insta"), "critical", "정책 쪽 전제 확인");
});

/**
 * 🔴 **같은 목적의 레지스트리가 둘이라 생기는 사고를 막는다** (2026-08-30).
 *
 * 경보 단계의 «사람 말»은 두 군데 있다 — Slack은 `alertHeadline`, 화면은
 * `src/lib/adminDashboard.ts`의 `STAGE_LABEL`. `img_ok_xprov`를 warning으로 올리면서
 * Slack 문구만 넣고 화면 쪽을 빠뜨렸고, `/admin`에 **`img_ok_xprov`라는 영문 원문이 그대로**
 * 뜨는 상태였다(검수 [심각]). `stageLabel`이 없는 키를 원문으로 흘리기 때문이다.
 *
 * 그 파일은 프런트라 node에서 임포트하면 `VITE_*` 검사에 걸려 죽는다 — 텍스트로 읽는다.
 */
test("🔴 [양쪽] 경보 등급 단계는 /admin에도 사람 말이 있다 — 없으면 화면에 snake_case가 뜬다", () => {
  const src = readFileSync(
    new URL("../../../src/lib/adminDashboard.ts", import.meta.url),
    "utf8",
  );
  // 🔴 **경계를 닫는다.** EOF까지 자르면 뒤따르는 `THEME_LABEL` 등의 키까지 주워
  //    「라벨이 있다」고 오판할 수 있다 — 이 커밋이 DEV-LESSONS에 적은 규칙①
  //    (정의가 아니라 소비를 기준으로 **정확히** 잠근다)을 가드 자신이 어기고 있었다
  //    (검수 지적, 2026-08-30). 지금은 이름이 안 겹쳐 무증상이지만 설계상 구멍이다.
  const from = src.indexOf("export const STAGE_LABEL");
  assert.ok(from > 0, "STAGE_LABEL을 찾지 못했다 — 화면 라벨 레지스트리가 사라졌나");
  const end = src.indexOf("\n};", from);
  assert.ok(end > from, "STAGE_LABEL의 끝(`};`)을 찾지 못했다");
  const table = src.slice(from, end);
  const labelled = new Set([...table.matchAll(/^\s{2}([a-z0-9_]+):/gm)].map((m) => m[1]));
  for (const stage of [...CRITICAL_STAGES, ...WARNING_STAGES]) {
    assert.ok(
      labelled.has(stage),
      `STAGE_LABEL에 ${stage}가 없다 — /admin 경보 배너에 영문 원문이 그대로 뜬다`,
    );
  }
});

test("🔴 [동기화] 심각도 분류가 admin_error_feed SQL과 같다 — 화면과 Slack이 갈리면 안 된다", () => {
  const sql = latestErrorFeedSql();
  // admin_error_feed의 CASE 두 줄을 뽑아 목록을 비교한다.
  const critLine = sql.match(/THEN 'critical'/) ? sql.slice(0, sql.indexOf("THEN 'critical'")) : "";
  const warnLine = sql.match(/THEN 'warning'/) ? sql.slice(0, sql.indexOf("THEN 'warning'")) : "";
  assert.ok(critLine && warnLine, "admin_error_feed의 심각도 CASE를 찾지 못했다");

  const lastIn = (s: string) => {
    const open = s.lastIndexOf("IN (");
    return s.slice(open + 4);
  };
  const critSql = lastIn(critLine);
  const warnSql = lastIn(warnLine);

  for (const stage of CRITICAL_STAGES) {
    assert.ok(critSql.includes(`'${stage}'`), `SQL critical 목록에 ${stage} 누락`);
  }
  for (const stage of WARNING_STAGES) {
    assert.ok(warnSql.includes(`'${stage}'`), `SQL warning 목록에 ${stage} 누락`);
  }
  // 역방향 — SQL에만 있고 정책에 없는 단계가 있으면 Slack이 조용하다.
  const sqlStages = (s: string) => [...s.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
  for (const stage of sqlStages(critSql.slice(0, critSql.indexOf(")")))) {
    assert.ok((CRITICAL_STAGES as readonly string[]).includes(stage), `정책 critical에 ${stage} 누락`);
  }
  for (const stage of sqlStages(warnSql.slice(0, warnSql.indexOf(")")))) {
    assert.ok((WARNING_STAGES as readonly string[]).includes(stage), `정책 warning에 ${stage} 누락`);
  }
});

test("🔴 [배선] bumpFunnel이 RPC 결과를 받아 정책을 태운다 — 안 그러면 경보가 통째로 죽는다", () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "funnelCounter.ts"), "utf8");
  assert.match(src, /shouldAlert/, "funnelCounter가 정책을 부르지 않는다");
  assert.match(src, /sendSlackAlert/, "funnelCounter가 발송을 부르지 않는다");
  // 반환값을 무시하면(옛 `.then(() => undefined)`) 카운트를 못 봐서 임계 판정이 불가능하다.
  assert.match(src, /\.then\(\(\{ data \}\)/, "RPC 반환 카운트를 받지 않는다");
});

test("[PII] Slack으로 나가는 것은 단계 이름과 숫자뿐이다", () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "slackAlert.ts"), "utf8");
  for (const forbidden of ["email", "userId", "storyId", "user_id", "story_id"]) {
    assert.ok(!src.includes(forbidden), `slackAlert.ts가 ${forbidden}를 참조한다 — PII 0 계약 위반`);
  }
  assert.match(src, /SLACK_WEBHOOK_URL/, "시크릿 이름이 바뀌면 알림이 조용히 죽는다");
});
