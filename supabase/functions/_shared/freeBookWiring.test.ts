/**
 * freeBookWiring.test.ts — 「계정당 한 권 무료」의 배선 가드.
 *
 * Edge 본체와 SQL 은 `node --test` 그물 밖이다(Deno·esm.sh 임포트 / DB 필요). 그래서
 * `surveyWiring.test.ts`·`clientFunnelWiring` 과 같은 **소스 문자열 방식**으로 계약을 쥔다.
 * 돈이 걸린 경로라, 「고쳤는데 한 곳만 안 고쳤다」가 가장 비싼 자리다.
 *
 * 지키는 계약:
 * 1. 자격 판정식은 **하나**다 — 읽기·쓰기 두 RPC 가 `free_book_blocker` 만 부른다.
 * 2. 「계정당 1권」은 코드가 아니라 **스키마**가 강제한다(PK).
 * 3. 책 행을 **먼저 잠근다** — 더블탭 두 호출이 같은 책을 두 번 열지 않는다.
 * 4. 발급과 열기가 **한 트랜잭션** 안에 있다.
 * 5. 표·함수에 클라이언트 접근이 없다(service role 전용 + RLS 정책 0개).
 * 6. Edge 는 인증을 이중 확인하고, 조회 경로가 **발급하지 않는다**.
 * 7. 계측은 성공 1회만, PII 0.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const edge = readFileSync(join(fnRoot, "claim-free-book/index.ts"), "utf8");
const configToml = readFileSync(join(fnRoot, "..", "config.toml"), "utf8");

const migDir = join(fnRoot, "..", "migrations");
const migFile = readdirSync(migDir).find((f) => f.endsWith("_free_book_grants.sql"));
const mig = migFile ? readFileSync(join(migDir, migFile), "utf8") : "";

/** `--` 주석을 걷어낸다 — 주석은 금지된 모양을 **설명**하려고 일부러 쓴다(surveyWiring 과 같은 이유). */
/** 🔴 **후행 주석까지** 걷어낸다 — `code -- … for update …` 가 남으면 가드가 주석으로 통과한다. */
const migCode = mig.replace(/--[^\n]*/g, "");
const edgeCode = edge
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n")
  .filter((l) => !l.trim().startsWith("//"))
  .join("\n");

test("[스키마] 마이그레이션이 있고, 계정당 1권을 **기본키**가 강제한다", () => {
  assert.ok(migFile, "free_book_grants 마이그레이션 파일을 찾지 못했다");
  assert.match(migCode, /create table[\s\S]*?public\.free_book_grants/i, "표 정의가 없다");
  assert.match(
    migCode,
    /user_id\s+uuid\s+primary key/i,
    "user_id 가 기본키가 아니다 — 계정당 1권이 코드 규율로 내려간다(세 번 실패한 방식)",
  );
});

test("🔴 [경계] 표와 함수 셋 전부 클라이언트 접근 0", () => {
  assert.match(migCode, /enable row level security/i, "RLS 가 꺼져 있다");
  assert.doesNotMatch(
    migCode,
    /create policy/i,
    "정책이 생겼다 — 이 표는 정책 0개(전면 차단)가 계약이다",
  );
  for (const fn of ["free_book_blocker", "free_book_eligibility", "claim_free_book"]) {
    assert.match(
      migCode,
      new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public, anon, authenticated`, "i"),
      `${fn} 의 클라이언트 권한이 회수되지 않았다 — 자격 판정을 우회할 수 있다`,
    );
    assert.match(
      migCode,
      new RegExp(`grant execute on function public\\.${fn}\\([^)]*\\) to service_role`, "i"),
      `${fn} 에 service_role 실행 권한이 없다`,
    );
  }
});

test("🔴 [판정식 하나] 읽기·쓰기 두 RPC 가 같은 함수로 자격을 묻는다", () => {
  const eligibility = migCode.slice(migCode.indexOf("function public.free_book_eligibility"));
  const claim = migCode.slice(migCode.indexOf("function public.claim_free_book"));
  assert.match(
    eligibility.slice(0, eligibility.indexOf("$$;")),
    /free_book_blocker\(/,
    "읽기 RPC 가 판정식을 따로 갖고 있다 — 화면과 발급이 갈린다",
  );
  assert.match(
    claim.slice(0, claim.indexOf("$$;")),
    /free_book_blocker\(/,
    "쓰기 RPC 가 판정식을 따로 갖고 있다 — 「무료로 보기가 떴는데 안 열린다」가 난다",
  );
});

test("🔴 [잠금 순서] 책 행을 **자격 판정보다 먼저** 잠근다", () => {
  const body = migCode.slice(
    migCode.indexOf("function public.claim_free_book"),
    migCode.indexOf("revoke all on function public.free_book_blocker"),
  );
  /* 🔴 **stories 의** for update 인지를 본다 — 아무 표의 잠금이나 통과시키면 가드가 거짓말을 한다. */
  const lock = body.search(/from public\.stories[\s\S]{0,200}for update of s/i);
  const blocker = body.search(/free_book_blocker\(/);
  const insert = body.search(/insert into public\.free_book_grants/i);
  assert.ok(lock > 0, "stories 행 잠금(for update of s)이 없다 — 더블탭 두 호출이 같은 책을 두 번 연다");
  assert.ok(
    lock < blocker && blocker < insert,
    "순서가 「잠금 → 자격 → 발급」이 아니다 (spend_story_credit 이 이 순서를 틀려 [심각]을 받았다)",
  );
  /* 🔴 소유권이 **잠금과 같은 문장**에 있어야 한다. 둘로 나뉘면 그 사이에 책이 지워지거나
     소유자가 바뀌어 **없는 책에 무료 한 권이 탄다**(2026-10-14 reviewer [심각]). */
  const lockStmt = body.slice(lock, body.indexOf("for update of s", lock));
  assert.match(lockStmt, /join public\.child_profiles/i, "잠금 문장에 소유권 조건이 없다");
  assert.match(lockStmt, /c\.parent_id\s*=\s*p_user_id/i, "잠금 문장이 호출자 소유를 안 묻는다");
  const afterLock = body.slice(body.indexOf("for update of s"));
  assert.match(
    afterLock.slice(0, afterLock.indexOf("if v_paid")),
    /if not found then[\s\S]{0,200}'not_found'/i,
    "잠금 뒤 0행 분기가 없다 — 지워진 책에 권한이 발급된다",
  );
});

test("🔴 [한 트랜잭션] 발급 다음에 책을 연다 — 나뉘면 권한만 사라진다", () => {
  const body = migCode.slice(migCode.indexOf("function public.claim_free_book"));
  const insert = body.search(/insert into public\.free_book_grants/i);
  const open = body.search(/update public\.stories[\s\S]{0,80}payment_status\s*=\s*'paid'/i);
  assert.ok(insert > 0 && open > insert, "발급과 열기의 순서가 깨졌다");
  assert.match(body, /on conflict \(user_id\) do nothing/i, "동시 발급을 PK 로 거절하지 않는다");
});

test("🔴 [멱등] 이미 열린 책에는 권한을 태우지 않는다", () => {
  const body = migCode.slice(migCode.indexOf("function public.claim_free_book"));
  const paidBranch = body.slice(body.indexOf("if v_paid = 'paid'"));
  const until = paidBranch.slice(0, paidBranch.indexOf("end if;"));
  assert.doesNotMatch(
    until,
    /insert into public\.free_book_grants/i,
    "이미 paid 인 책에서 발급한다 — 손님이 무료 한 권을 잃는다",
  );
  assert.match(until, /'already'\s*,\s*true/, "멱등 응답(already)이 없다");
});

test("[Edge] 인증 이중 확인 + service role 로만 RPC 를 부른다", () => {
  assert.match(edgeCode, /auth\.getUser\(\)/, "함수 내 getUser 이중 확인이 없다");
  assert.match(
    configToml,
    /\[functions\.claim-free-book\]\s*\nverify_jwt = true/,
    "config.toml 에 verify_jwt=true 가 없다 — 익명에게 무료 권한이 열린다",
  );
  assert.match(
    edgeCode,
    /createClient\(supabaseUrl,\s*serviceKey\)/,
    "RPC 를 service role 클라이언트로 부르지 않는다 — 함수 권한이 service_role 전용이라 실패한다",
  );
  assert.match(edgeCode, /user\.is_anonymous/, "익명 계정 거부가 없다 — 계정당 1권 상한이 무의미해진다");
  assert.match(edgeCode, /rpc\("claim_free_book"/, "발급 RPC 이름이 마이그레이션과 다르다");
  assert.match(edgeCode, /rpc\("free_book_eligibility"/, "조회 RPC 이름이 마이그레이션과 다르다");
});

test("🔴 [조회는 발급하지 않는다] storyId 없는 호출은 eligibility 만 부른다", () => {
  const guard = edgeCode.slice(edgeCode.indexOf("if (!storyId)"));
  const branch = guard.slice(0, guard.indexOf("const { data, error } = await admin.rpc(\"claim_free_book\""));
  assert.match(branch, /free_book_eligibility/, "조회 분기가 자격 RPC 를 안 부른다");
  assert.doesNotMatch(
    branch,
    /claim_free_book/,
    "조회 경로가 발급을 부른다 — 새로고침 한 번에 무료 한 권이 사라진다",
  );
});

test("🔴 [계측] 성공 1회만 세고, PII 는 넘기지 않는다", () => {
  assert.match(edgeCode, /bumpFunnel\("free_book_claimed"\)/, "발급 계측이 없다");
  /* 포매팅(줄바꿈·괄호)에 매이지 않게 **조건의 재료**만 본다. */
  const bumpStmt = edgeCode.slice(edgeCode.lastIndexOf("if (result.already"), edgeCode.indexOf('bumpFunnel("free_book_claimed")'));
  assert.match(bumpStmt, /already !== true/, "멱등 응답에서도 센다 — 재시도가 분모를 부풀린다");
  assert.match(
    bumpStmt,
    /!isInternalRequest\(req\)/,
    "운영자·지인이 분모에 들어간다 — 10/23 판정이 그만큼 낙관으로 기운다",
  );
  assert.doesNotMatch(
    edgeCode,
    /bumpFunnel\([^)]*(user\.id|storyId)/,
    "계측에 사용자·책 식별자가 실린다 — funnelCounter 의 PII 0 계약 위반",
  );
});

test("🔴 [orphan] 조회 응답이 storyId 를 흘려보낸다 — producer 만 있고 consumer 0건이면 죽은 코드다", () => {
  assert.match(migCode, /'storyId',\s*v_story/, "RPC 가 storyId 를 안 만든다");
  const branch = edgeCode.slice(edgeCode.indexOf("if (!storyId)"), edgeCode.indexOf('rpc("claim_free_book"'));
  assert.match(branch, /storyId:\s*e\.storyId/, "Edge 조회 응답이 storyId 를 버린다 — T2 가 쓸 길이 없다");
});

test("[응답] 자격 없음은 402(결제가 필요하다는 뜻) · 소유 아님은 404(존재 비노출)", () => {
  assert.match(edgeCode, /"story not found", 404/, "소유 아님이 404 가 아니다");
  assert.match(edgeCode, /already_granted[\s\S]{0,120}402/, "자격 없음이 402 가 아니다");
});

/* ── [ADR-0072] 무료 한 권 은퇴 — 서버가 권위다 ─────────────────────── */
test("🔴 [ADR-0072] 은퇴 스위치가 인증 뒤 · DB 앞에서 조회엔 retired, 발급엔 410 을 준다", () => {
  assert.match(edgeCode, /import \{ FREE_BOOK_GRANTS_OPEN \} from "\.\.\/_shared\/pricing\.ts"/, "은퇴 스위치를 공유 카탈로그에서 읽지 않는다");
  const iAuth = edgeCode.indexOf("getUser()");
  const iAnon = edgeCode.indexOf("is_anonymous");
  const iGate = edgeCode.indexOf("if (!FREE_BOOK_GRANTS_OPEN)");
  const iRpcRead = edgeCode.indexOf('rpc("free_book_eligibility"');
  const iRpcClaim = edgeCode.indexOf('rpc("claim_free_book"');
  assert.ok(iGate > 0, "은퇴 분기가 없다 — 옛 번들·직접 호출이 새 무료 책을 받는다");
  assert.ok(iGate > iAuth && iGate > iAnon, "은퇴 분기가 인증 검사보다 앞이다 — 401/403 계약이 흐려진다");
  assert.ok(iGate < iRpcRead && iGate < iRpcClaim, "은퇴 분기가 RPC 뒤다 — 막기 전에 발급이 일어난다");
  const branch = edgeCode.slice(iGate, iGate + 300);
  assert.match(branch, /eligible:\s*false,\s*reason:\s*"retired"/, "조회가 retired 로 답하지 않는다");
  assert.match(branch, /"free_book_retired",\s*410/, "발급이 410 free_book_retired 로 끊기지 않는다");
});

test("🔴 [ADR-0072] 은퇴 응답이 계측의 「이미 쓴 사람」 이유로 위장하지 않는다", () => {
  const iGate = edgeCode.indexOf("if (!FREE_BOOK_GRANTS_OPEN)");
  const branch = edgeCode.slice(iGate, iGate + 300);
  assert.doesNotMatch(branch, /already_granted|has_paid_book/, "은퇴를 already_granted/has_paid_book 로 답한다 — second_book_paywall 분모가 부푼다");
});

test("🔴 [ADR-0072] 화면 스위치와 서버 스위치가 같은 말을 한다 — 한쪽만 켜면 「무료라더니 410」 또는 「아무도 모르는 발급」", async () => {
  const { FREE_BOOK_GRANTS_OPEN } = await import("./pricing.ts");
  const { FREE_BOOK_OFFERED } = await import("../../../src/lib/freeBookOffered.ts");
  assert.equal(FREE_BOOK_OFFERED, FREE_BOOK_GRANTS_OPEN, "src/lib/freeBookOffered.ts 와 _shared/pricing.ts 의 무료 한 권 스위치가 갈렸다");
  assert.equal(FREE_BOOK_GRANTS_OPEN, false, "ADR-0072: 무료 한 권은 은퇴했다");
});
