import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  resetPasswordErrorMessage, resetRequestErrorMessage, resetSentNotice,
} from "./resetPasswordErrors.ts";

/**
 * 감사 PRD-P0-002 회귀 가드.
 * 이 화면은 결제 고객의 유일한 계정 복구 경로다 — 영문 원문이 다시 새면 문의가 곧바로 발생한다.
 */

test("🔒 실측된 익명 세션 원문이 한국어 만료 안내로 바뀐다", () => {
  const raw = "Updating password of an anonymous user without an email or phone is not allowed";
  const out = resetPasswordErrorMessage(raw);
  assert.match(out, /재설정 링크가 만료됐어요/);
  assert.ok(!/anonymous/i.test(out), "영문 원문이 그대로 새면 안 된다");
});

test("세션 만료·토큰 무효는 전부 재발송 안내로 수렴한다", () => {
  for (const raw of ["Auth session missing!", "Token has expired", "Invalid Refresh Token"]) {
    assert.match(resetPasswordErrorMessage(raw), /재설정 메일을 다시 받아주세요/, raw);
  }
});

test("같은 비밀번호 재사용은 별도 안내", () => {
  assert.match(
    resetPasswordErrorMessage("New password should be different from the old password."),
    /다른 비밀번호로/,
  );
});

test("모르는 원문도 한국어 폴백으로 나간다 (영문 유출 0)", () => {
  const out = resetPasswordErrorMessage("Something completely unexpected happened");
  assert.match(out, /비밀번호를 바꾸지 못했어요/);
  assert.ok(!/unexpected/i.test(out));
});

test("null·빈 문자열도 폴백", () => {
  assert.match(resetPasswordErrorMessage(null), /비밀번호를 바꾸지 못했어요/);
  assert.match(resetPasswordErrorMessage(""), /비밀번호를 바꾸지 못했어요/);
});

test("🔒 ResetPassword가 원문(updErr.message)을 화면에 직접 넣지 않는다", () => {
  const src = readFileSync(new URL("../pages/ResetPassword.tsx", import.meta.url), "utf8");
  assert.ok(
    !/setError\(\s*updErr\.message\s*\)/.test(src),
    "setError(updErr.message) 부활 — 영문 원문이 화면으로 샌다",
  );
  assert.match(src, /resetPasswordErrorMessage\(/, "매핑 함수를 거쳐야 한다");
});

/* ── 발송 단계(resetPasswordForEmail) — 위 매퍼와 실패 사유가 겹치지 않는다 ────────────── */

test("🔒 발송 실패에 '링크 만료' 문구가 나오지 않는다 (두 매퍼를 섞으면 오답)", () => {
  // 옛 배선은 발송 실패를 매핑 없이 원문으로 뿌렸고, 같은 매퍼를 재사용하면 레이트리밋에
  // "재설정 링크가 만료됐어요"가 떠서 사용자가 있지도 않은 링크를 찾는다.
  const raw = "For security purposes, you can only request this after 51 seconds.";
  const out = resetRequestErrorMessage(raw);
  assert.match(out, /방금 보냈어요/);
  assert.ok(!/링크가 만료/.test(out), "발송 단계에 만료 문구가 새면 안 된다");
  assert.ok(!/security/i.test(out), "영문 원문 유출 0");
});

test("발송 상한·주소 형식·네트워크가 각각 다른 안내로 갈린다", () => {
  assert.match(resetRequestErrorMessage("Email rate limit exceeded"), /지금은 메일을 보낼 수 없어요/);
  assert.match(
    resetRequestErrorMessage("Unable to validate email address: invalid format"),
    /이메일 주소를 다시 확인/,
  );
  assert.match(resetRequestErrorMessage("Failed to fetch"), /네트워크가 불안정/);
});

test("모르는 원문·null도 한국어 폴백 (영문 유출 0)", () => {
  const out = resetRequestErrorMessage("Totally unknown smtp explosion");
  assert.match(out, /메일을 보내지 못했어요/);
  assert.ok(!/smtp/i.test(out));
  assert.match(resetRequestErrorMessage(null), /메일을 보내지 못했어요/);
});

test("🔒 발송 성공 안내는 보낸 주소를 되읽어 준다 (오타 자각 유일 지점)", () => {
  const out = resetSentNotice("  parent@example.com  ");
  assert.match(out, /parent@example\.com/, "주소가 없으면 오타를 자각할 방법이 사라진다");
  assert.ok(!/ {2}/.test(out), "정규화 안 된 공백이 화면에 노출된다");
  // 🔒 조사 회귀 가드 — 도메인 끝(.com 받침 有 / .kr 받침 無)에 따라 로/으로가 갈린다.
  //    주소 바로 뒤에 조사를 붙이면 반드시 한쪽이 틀린다(실측 "…gmial.com로").
  for (const addr of ["a@example.com", "b@example.kr", "c@naver.com"]) {
    assert.ok(
      !new RegExp(`${addr.replace(/[.@]/g, "\\$&")}(로|으로)`).test(resetSentNotice(addr)),
      `${addr} 뒤에 조사가 직접 붙었다 — 도메인마다 맞고 틀림이 갈린다`,
    );
  }
  assert.match(out, /스팸함/, "새 발신 도메인의 초기 실패 1순위 안내가 빠졌다");
  // GoTrue가 미가입 주소에도 200을 주므로(실측 2026-08-03) "보냈어요"만으로는 거짓이 된다.
  assert.match(out, /가입할 때 쓴 주소가 아니면/, "미가입 200 고지가 빠졌다");
});

test("🔒 auth.requestPasswordReset이 원문을 반환하지 않고 sentTo를 준다", () => {
  const src = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
  // ⚠️ 파일 전체가 아니라 **이 함수 본문만** 본다 — signInWithEmail도 error.message를 쓰는데
  //    (로그인 실패는 별도 판단) 파일 단위로 재면 그쪽을 잡아 항상 실패한다.
  const start = src.indexOf("export async function requestPasswordReset");
  assert.ok(start > 0, "requestPasswordReset가 사라졌다");
  const body = src.slice(start).split("\n}")[0];
  assert.ok(
    !/error:\s*error\.message/.test(body),
    "error.message 직반환 부활 — 영문 원문이 화면으로 샌다",
  );
  assert.match(body, /resetRequestErrorMessage\(/, "발송 전용 매핑을 거쳐야 한다");
  assert.match(body, /sentTo:\s*target/, "보낸 주소를 돌려주지 않으면 화면이 되읽어 줄 수 없다");
});

test("🔒 Login이 발송 확인을 토스트에만 두지 않는다 (모드 복귀 후에도 남아야 함)", () => {
  const src = readFileSync(new URL("../pages/Login.tsx", import.meta.url), "utf8");
  assert.match(src, /setResetNotice\(resetSentNotice\(/, "지속 안내 배선이 사라졌다");
  assert.match(src, /\{resetNotice &&/, "안내를 렌더하는 슬롯이 없다");
});

test("🔒 익명 세션을 복구 세션으로 취급하지 않는다", () => {
  const src = readFileSync(new URL("../pages/ResetPassword.tsx", import.meta.url), "utf8");
  assert.match(src, /is_anonymous/, "익명 세션 제외 가드가 사라졌다");
  assert.ok(
    !/if\s*\(\s*event === "PASSWORD_RECOVERY" \|\| session\s*\)/.test(src),
    "종전의 `|| session` 조건 부활 — 익명 인증 앱에서는 전원 통과가 된다",
  );
});
