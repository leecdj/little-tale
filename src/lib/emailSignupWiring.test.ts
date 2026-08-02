import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { validatePaymentAccountForm } from "./payments.ts";

/**
 * 로그인 화면의 **이메일 직접 회원가입** 계약을 소스에서 고정한다.
 *
 * 왜 이 문이 필요한가: 채팅 진입 게이트가 켜진 뒤 이 화면의 신규 가입 경로가 소셜(카카오·구글)
 * 뿐이었다 — `/signup` 라우트가 없고 이메일 계정 생성은 결제 화면에만 있었는데, 결제 화면에
 * 가려면 책을 만들어야 하고 책을 만들려면 로그인해야 한다. 둘 다 없는 사용자는 제품에 못 들어왔다.
 *
 * 🔴 지키는 것 3가지:
 *  ① **`signUp`**(신규 계정) — 2026-08-02 뒤집힘. 옛 계약은 `upgradeToEmailAccount`(updateUser)로
 *     "익명 uid를 보존한다"였는데, 익명 세션이 사라지면(ADR-0031) **얹을 세션이 없어 실패**하고
 *     보존할 익명 작업물도 존재하지 않는다. `Login.tsx`가 이미 그 사실을 적고 있었다 —
 *     "게이트 단계에는 아직 만들어진 책이 없고".
 *  ② 동의 기록은 **계정이 생긴 뒤**에만 — 먼저 남기면 존재하지 않는 계정의 동의가 된다(유령 기록).
 *  ③ 검증은 결제 화면과 **같은 함수** — 복제하면 두 화면의 기준이 조용히 어긋난다.
 */
const loginPath = join(dirname(fileURLToPath(import.meta.url)), "..", "pages", "Login.tsx");
const code = readFileSync(loginPath, "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

test("[가입] signUpWithEmail(signUp)을 쓴다 — 얹을 익명 세션이 없다", () => {
  assert.match(code, /await signUpWithEmail\(email, password\)/);
  assert.ok(
    !/upgradeToEmailAccount\(/.test(code),
    "updateUser 기반 승격을 쓴다 — 익명 세션이 없으므로 세션 없음 에러로 가입이 막힌다",
  );
});

test("[가입] 세션 없이 성공한 가입을 성공으로 취급하지 않는다 — 침묵하는 실패 금지", () => {
  // `mailer_autoconfirm: true`인 현재는 signUp이 세션을 즉시 준다(실측 2026-08-02).
  // 이메일 확인이 켜지면 세션 없이 성공이 오고, 그러면 "가입은 됐는데 채팅에 못 들어가는"
  // 상태가 된다. 그때 조용히 넘어가면 사용자는 아무 일도 안 일어난 것처럼 본다.
  assert.match(code, /up\.hasSession/, "세션 발급 여부를 확인하지 않는다");
});

test("[가입] 동의 기록은 계정 생성 **성공 뒤**에 온다 — 유령 동의 방지", () => {
  const signUpAt = code.indexOf("await signUpWithEmail");
  const recordAt = code.indexOf("await recordTermsAgreement()");
  assert.ok(signUpAt > 0, "가입 호출이 없다");
  assert.ok(recordAt > 0, "동의 기록 호출이 없다");
  assert.ok(recordAt > signUpAt, "동의 기록이 계정 생성보다 먼저다 — 실패 시 유령 기록이 남는다");
});

test("[가입] 중복 이메일 판정이 signUp의 코드를 안다 — 문구 정규식 강등 금지", () => {
  // 🔴 라이브 실측(2026-08-02): API마다 코드가 다르다.
  //   updateUser → `email_exists` / signUp → `user_already_exists`
  // 후자를 안 넣으면 판정이 영문 문구 정규식으로 강등되고, 문구가 바뀌는 날
  // "이미 가입된 이메일"인 사람이 로그인 탭 대신 날 에러를 본다.
  const authSrc = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "auth.ts"),
    "utf8",
  );
  assert.match(authSrc, /user_already_exists/, "signUp의 중복 코드를 판정하지 않는다");
});

test("[가입] 검증은 결제 화면과 같은 함수를 쓴다 — 규칙 복제 금지", () => {
  assert.match(code, /validatePaymentAccountForm\(\{/);
  // 비밀번호 규칙을 화면에서 직접 재구현하면(길이 비교 등) 결제 화면과 어긋난다.
  assert.ok(
    !/password\.length\s*[<>]/.test(code),
    "비밀번호 규칙을 Login.tsx가 직접 구현했다 — 검증은 payments.ts 한 곳이어야 한다",
  );
});

test("[가입] 이미 가입된 이메일은 로그인 탭으로 보낸다 — 막다른 에러 금지", () => {
  assert.match(code, /isEmailAlreadyRegistered\(up\)/);
  assert.match(code, /setMode\("login"\)/);
});

test("[가입] 가입 폼은 비밀번호 확인 + 약관 동의를 요구한다 (검증 계약 실행)", () => {
  const base = { isAnonymous: true, email: "a@b.com", password: "abcdef", requiresConsent: true };
  assert.equal(validatePaymentAccountForm({ ...base, passwordConfirm: "abcdef", agreedTerms: true }).ok, true);
  assert.equal(validatePaymentAccountForm({ ...base, passwordConfirm: "different", agreedTerms: true }).ok, false);
  assert.equal(validatePaymentAccountForm({ ...base, passwordConfirm: "abcdef", agreedTerms: false }).ok, false);
  assert.equal(
    validatePaymentAccountForm({ ...base, password: "abc", passwordConfirm: "abc", agreedTerms: true }).ok,
    false,
    "6자 미만이 통과하면 안 된다",
  );
});
