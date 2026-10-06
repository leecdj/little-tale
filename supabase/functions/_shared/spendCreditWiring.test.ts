/**
 * 이용권으로 책 여는 경로의 계약.
 *
 * 여기서 막는 것은 전부 **공짜로 책이 열리거나, 이용권만 사라지는** 쪽이다:
 *   ① 차감과 열기가 분리되면 → 사이에서 실패했을 때 이용권만 없어진다(결제 기록도 없어
 *      환불 근거가 애매하다)
 *   ② RPC 가 소유권을 안 보면 → service role 이 RLS 를 우회하므로 남의 책이 열린다
 *   ③ RPC 를 anon/authenticated 가 부를 수 있으면 → 이용권 없이 자기 책을 연다
 *   ④ 서버 게이트가 없으면 → 묶음이 꺼져 있어도 이 경로가 열려 있다
 *   ⑤ config 에 등록 안 되면 → **배포되지 않는다**(코드만 있고 운영엔 없다)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "fs";

const FN = new URL("../spend-credit/index.ts", import.meta.url);
/**
 * 🔴 **마지막 정의가 진실이다.** `create or replace` 로 다시 내린 판이 있으면 그게 운영 함수다.
 *    한 파일만 보면 **고쳐진 줄 모르고, 고쳐지지 않은 줄도 모른다**(2026-10-06 검수).
 */
const SQL = new URL("../../migrations/20261006210000_spend_credit_locks_story.sql", import.meta.url);
const CFG = new URL("../../config.toml", import.meta.url);

const strip = (src: string) =>
  src
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*") && !t.startsWith("--");
    })
    .join("\n");

test("함수와 마이그레이션이 존재한다", () => {
  assert.ok(existsSync(FN), "spend-credit 함수가 없다");
  assert.ok(existsSync(SQL), "spend_story_credit 마이그레이션이 없다");
});

test("🔴 차감과 열기가 **한 RPC 안**에서 일어난다 — 나누면 이용권만 사라진다", () => {
  const code = strip(readFileSync(FN, "utf8"));
  assert.ok(/rpc\("spend_story_credit"/.test(code), "RPC 를 안 쓴다");
  // 핸들러가 직접 두 테이블을 고치면 트랜잭션이 깨진다.
  assert.ok(
    !/from\("story_credit_lots"\)[\s\S]{0,80}\.update\(/.test(code),
    "핸들러가 lot 을 직접 고친다 — 트랜잭션 밖이다",
  );
  assert.ok(
    !/payment_status:\s*"paid"/.test(code),
    "핸들러가 paid 를 직접 마킹한다 — 차감과 갈라진다",
  );
});

test("🔴 RPC 가 **스스로** 소유권을 본다 — service role 은 RLS 를 우회한다", () => {
  const sql = strip(readFileSync(SQL, "utf8"));
  assert.ok(/child_profiles/.test(sql) && /parent_id\s*=\s*p_user_id/.test(sql),
    "RPC 안에 소유권 대조가 없다 — 호출부만 믿으면 그 한 곳이 뚫릴 때 남의 책이 열린다");
});

test("🔴 RPC 는 service role 만 부를 수 있다 — anon 이 부르면 공짜로 책이 열린다", () => {
  const sql = strip(readFileSync(SQL, "utf8"));
  for (const role of ["anon", "authenticated", "public"]) {
    assert.ok(
      new RegExp(`revoke all on function public\\.spend_story_credit\\(uuid, uuid\\) from ${role}`).test(sql),
      `${role} 권한을 회수하지 않는다`,
    );
  }
  assert.ok(/grant execute[\s\S]*to service_role/.test(sql), "service_role 에 실행 권한이 없다");
});

test("🔴 이미 열린 책에는 이용권을 쓰지 않는다 — 쓰면 한 책에 두 장이 나간다", () => {
  const sql = strip(readFileSync(SQL, "utf8"));
  assert.ok(/payment_status/.test(sql) && /'paid'/.test(sql), "기존 paid 검사가 없다");
});

test("🔴 먼저 만료될 lot 부터 쓴다 — 순수 로직(pickLotToSpend)과 같은 규칙", () => {
  const sql = strip(readFileSync(SQL, "utf8"));
  assert.match(sql, /order by\s+expires_at\s+asc/i, "만료 순 정렬이 아니다 — 먼저 산 게 만료돼 사라진다");
  assert.match(sql, /expires_at\s*>\s*now\(\)/i, "만료된 lot 을 거르지 않는다");
  assert.match(sql, /remaining\s*>\s*0/i, "다 쓴 lot 을 거르지 않는다");
});

test("🔴 동시 호출에 한 장만 빠진다 — **책 행**을 잠근다", () => {
  const sql = strip(readFileSync(SQL, "utf8"));

  // ⚠️ 종전 테스트는 `for update` 가 **있는지**만 봤고, 그래서 **책 행을 안 잠그는 결함이
  //    있는 채로 11/11 전부 통과했다**(2026-10-06 검수 [경고] — 존재 ≠ 품질).
  //    이제 **무엇을** 잠그는지 본다.
  assert.match(
    sql,
    /from\s+public\.stories[\s\S]{0,120}?for update/i,
    "stories 행을 안 잠근다 — 「이미 paid 면 안 쓴다」가 check-then-act 레이스에 노출된다",
  );
  assert.match(
    sql,
    /from\s+public\.story_credit_lots[\s\S]{0,400}?for update/i,
    "lot 행을 안 잠근다",
  );

  // 🔴 **순서**도 본다 — 책 잠금이 lot 조회보다 앞이어야 한다.
  //    뒤면 둘 다 「아직 안 샀다」를 본 뒤에야 잠그므로 레이스가 그대로 남는다.
  const iStoryLock = sql.search(/from\s+public\.stories[\s\S]{0,120}?for update/i);
  const iLotQuery = sql.search(/from\s+public\.story_credit_lots/i);
  assert.ok(iStoryLock > 0 && iLotQuery > 0, "두 지점 중 하나를 못 찾았다");
  assert.ok(
    iStoryLock < iLotQuery,
    "책 잠금이 lot 조회보다 뒤다 — 그 사이가 레이스 창이다",
  );
});

test("🔴 묶음이 꺼져 있으면 이 경로도 닫힌다", () => {
  const code = strip(readFileSync(FN, "utf8"));
  assert.ok(/isBundleEnabledServer\(\)/.test(code), "서버 게이트가 없다");
});

test("🔴 storyId 는 필수 — 「최근 걸 고른다」 폴백을 들여오지 않는다", () => {
  const code = strip(readFileSync(FN, "utf8"));
  assert.ok(/storyId required/.test(code), "storyId 없이도 진행한다 — 엉뚱한 책이 열린다");
  assert.ok(
    !/resolveOwnedStoryId/.test(code),
    "폴백 해석기를 쓴다 — 이용권은 아무 때나 쓸 수 있어 오대상 창이 넓다",
  );
});

test("🔴 응답에 잔량을 담지 않는다 — 호출부가 아이 화면에 그릴 수 있다", () => {
  const code = strip(readFileSync(FN, "utf8"));
  const ret = code.slice(code.indexOf("successResponse({"), code.indexOf("successResponse({") + 160);
  for (const leak of ["balance", "remaining", "credits"]) {
    assert.ok(!ret.includes(leak), `응답에 ${leak} 이 들어 있다 — 재화가 아이 화면으로 샌다`);
  }
});

test("🔴 config.toml 에 등록됐다 — 등록 안 된 함수는 **배포되지 않는다**", () => {
  const cfg = readFileSync(CFG, "utf8");
  assert.ok(cfg.includes("[functions.spend-credit]"), "등록되지 않았다");
  const at = cfg.indexOf("[functions.spend-credit]");
  assert.match(cfg.slice(at, at + 120), /verify_jwt\s*=\s*true/, "JWT 검증이 꺼져 있다");
});
