import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeComment,
  redactContacts,
  COMMENT_MAX_LENGTH,
  REDACTION_MARK,
} from "./surveyComment.ts";

test("[선택서술] 없음·빈 문자열·공백만 → null (선택 항목이라 정상)", () => {
  assert.deepEqual(normalizeComment(undefined), { ok: true, comment: null });
  assert.deepEqual(normalizeComment(null), { ok: true, comment: null });
  assert.deepEqual(normalizeComment(""), { ok: true, comment: null });
  assert.deepEqual(normalizeComment("   \n  "), { ok: true, comment: null });
});

test("[선택서술] 문자열이 아니면 거부 — 객체·배열로 주입 시도 차단", () => {
  assert.deepEqual(normalizeComment(123), { ok: false, reason: "invalid_type" });
  assert.deepEqual(normalizeComment({ a: 1 }), { ok: false, reason: "invalid_type" });
  assert.deepEqual(normalizeComment(["x"]), { ok: false, reason: "invalid_type" });
});

test("[선택서술] 상한 초과는 자르지 않고 거부 — 잘린 글은 오독을 만든다", () => {
  const ok = "가".repeat(COMMENT_MAX_LENGTH);
  assert.deepEqual(normalizeComment(ok), { ok: true, comment: ok });
  assert.deepEqual(normalizeComment("가".repeat(COMMENT_MAX_LENGTH + 1)), {
    ok: false,
    reason: "too_long",
  });
});

test("[선택서술] 평범한 의견은 그대로 통과", () => {
  const r = normalizeComment("  아이가 자기 이름이 나오는 걸 보고 정말 좋아했어요  ");
  assert.deepEqual(r, { ok: true, comment: "아이가 자기 이름이 나오는 걸 보고 정말 좋아했어요" });
});

test("[선택서술] 이메일 제거", () => {
  assert.equal(redactContacts("연락은 abc.d@example.co.kr 로 주세요"), `연락은 ${REDACTION_MARK} 로 주세요`);
});

test("[선택서술] 전화번호 제거 — 하이픈·공백·붙여쓰기 전부", () => {
  for (const p of ["010-1234-5678", "010 1234 5678", "01012345678", "+82-10-1234-5678"]) {
    const out = redactContacts(`전화 ${p} 입니다`);
    assert.equal(out.includes("1234"), false, `${p} 가 남았다: ${out}`);
    assert.equal(out.includes(REDACTION_MARK), true, `${p} 표식 없음: ${out}`);
  }
});

test("[선택서술] 지역번호 유선전화 제거", () => {
  assert.equal(redactContacts("02-123-4567 로").includes("4567"), false);
  assert.equal(redactContacts("031 123 4567 로").includes("4567"), false);
});

test("[선택서술] 주민등록번호꼴 제거 — 전화 패턴보다 먼저 걸려야 한다", () => {
  const out = redactContacts("900101-1234567 입니다");
  assert.equal(out, `${REDACTION_MARK} 입니다`);
});

test("[선택서술] URL 제거 — 이메일보다 먼저 걸려 도메인 잔존 0", () => {
  assert.equal(redactContacts("https://evil.example.com/a@b.co 참고").includes("example"), false);
  assert.equal(redactContacts("www.example.com 참고").includes("example"), false);
});

test("[선택서술] 9자리 이상 연속 숫자(카드·계좌) 제거", () => {
  assert.equal(redactContacts("계좌 1234567890123 입니다").includes("1234567890123"), false);
  // 짧은 숫자(쪽수·점수)는 살린다 — 과잉 제거는 의견을 못 읽게 만든다
  assert.equal(redactContacts("20페이지 다 읽었어요"), "20페이지 다 읽었어요");
});

test("[선택서술] 연락처만 적은 글은 저장하지 않는다 — 표식만 남은 row 방지", () => {
  assert.deepEqual(normalizeComment("010-1234-5678"), { ok: true, comment: null });
  assert.deepEqual(normalizeComment("  test@example.com  "), { ok: true, comment: null });
});

test("[선택서술] 의견 + 연락처 혼합이면 의견은 남고 연락처만 사라진다", () => {
  const r = normalizeComment("정말 좋았어요! 010-1234-5678 로 연락 주세요");
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.comment?.includes("정말 좋았어요"), true);
  assert.equal(r.ok && r.comment?.includes("1234"), false);
});

test("[선택서술] 점(.) 구분 전화번호도 제거 — 검수에서 실측된 구멍(2026-07-31)", () => {
  for (const p of ["010.1234.5678", "02.123.4567", "031.123.4567", "+82.10.1234.5678"]) {
    const out = redactContacts(`연락 ${p} 주세요`);
    assert.equal(out.includes("5678") || out.includes("4567"), false, `${p} 가 남았다: ${out}`);
    assert.equal(out.includes(REDACTION_MARK), true, `${p} 표식 없음: ${out}`);
  }
});

test("[선택서술] 소수점·버전 표기는 전화번호로 오인하지 않는다 — 과잉 제거 방지", () => {
  assert.equal(redactContacts("4.5점 줬어요"), "4.5점 줬어요");
  assert.equal(redactContacts("v1.2.3 버전"), "v1.2.3 버전");
});

test("[선택서술] 못 잡는 표기는 못 잡는다(문서화된 한계) — UI 문구가 넘지 말아야 할 선", () => {
  // 이 단언들은 "고쳐야 할 버그"가 아니라 **탐지 범위의 경계를 고정**한다.
  // 넓히려다 정상 의견을 훼손하는 쪽이 더 나쁘다. UI는 "전화번호·이메일"만 약속한다.
  assert.equal(redactContacts("카톡 아이디 abc123 이에요").includes("abc123"), true);
  assert.equal(redactContacts("인스타 @mymom 이에요").includes("@mymom"), true);
});
