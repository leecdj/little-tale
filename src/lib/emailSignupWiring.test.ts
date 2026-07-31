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
 *  ① `signUp`이 아니라 `upgradeToEmailAccount` — 전자는 **새 계정**을 만들어 익명 uid를
 *     갈아치우므로 만들던 것이 남의 것이 된다(소셜의 `linkIdentity`와 같은 규율, ADR-0026 §2).
 *  ② 동의 기록은 **계정이 생긴 뒤**에만 — 먼저 남기면 존재하지 않는 계정의 동의가 된다(유령 기록).
 *  ③ 검증은 결제 화면과 **같은 함수** — 복제하면 두 화면의 기준이 조용히 어긋난다.
 */
const loginPath = join(dirname(fileURLToPath(import.meta.url)), "..", "pages", "Login.tsx");
const code = readFileSync(loginPath, "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

test("[가입] signUp이 아니라 upgradeToEmailAccount를 쓴다 — 익명 uid 보존", () => {
  assert.match(code, /await upgradeToEmailAccount\(email, password\)/);
  assert.ok(
    !/auth\.signUp\(/.test(code),
    "signUp을 쓴다 — 새 계정이 만들어져 익명 uid가 갈아치워지고 만들던 것이 사라진다",
  );
});

test("[가입] 동의 기록은 계정 생성 **성공 뒤**에 온다 — 유령 동의 방지", () => {
  const upgradeAt = code.indexOf("await upgradeToEmailAccount");
  const recordAt = code.indexOf("await recordTermsAgreement()");
  assert.ok(upgradeAt > 0, "가입 호출이 없다");
  assert.ok(recordAt > 0, "동의 기록 호출이 없다");
  assert.ok(recordAt > upgradeAt, "동의 기록이 계정 생성보다 먼저다 — 실패 시 유령 기록이 남는다");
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
