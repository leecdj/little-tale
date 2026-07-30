import { test } from "node:test";
import assert from "node:assert/strict";
import { anonymousLossWarning } from "./anonymousLossWarning.ts";

test("잃을 것이 있는 익명 세션 → 경고", () => {
  assert.equal(anonymousLossWarning({ isAnonymous: true, localStoryCount: 2 }).shouldWarn, true);
});

test("이미 계정이 있는 세션 → 경고 없음(회귀 방지 — 정상 로그인에 마찰을 더하지 않는다)", () => {
  assert.equal(anonymousLossWarning({ isAnonymous: false, localStoryCount: 5 }).shouldWarn, false);
});

test("잃을 것이 없으면 경고 없음 — 새 방문자에게 뜨면 그냥 소음", () => {
  assert.equal(anonymousLossWarning({ isAnonymous: true, localStoryCount: 0 }).shouldWarn, false);
  assert.equal(anonymousLossWarning({ isAnonymous: null, localStoryCount: 0 }).shouldWarn, false);
});

test("🔴 익명 판정 불가(null)는 **경고 쪽**으로 기운다 — 미탐이 비가역이므로", () => {
  // 세션 조회 실패를 "익명 아님"으로 읽으면 경고가 조용히 사라진다.
  // 오탐 비용 = 버튼 한 번 / 미탐 비용 = 결제한 책 영구 소실.
  assert.equal(anonymousLossWarning({ isAnonymous: null, localStoryCount: 1 }).shouldWarn, true);
});

test("문구는 옮겨준다고 약속하지 않는다 (P1-1 재발 방지)", () => {
  const w = anonymousLossWarning({ isAnonymous: true, localStoryCount: 3 });
  assert.match(w.description, /옮겨지지 않고/);
  assert.ok(!/영구 보관|안전하게 보관|옮겨드/.test(w.description), `거짓 약속이 문구에 있다: ${w.description}`);
  assert.match(w.description, /되돌릴 수 없어요/, "비가역성이 문장에 없으면 경고가 경고로 안 읽힌다");
});

test("권수가 문구에 반영된다 — 1권은 단수 문장", () => {
  assert.match(anonymousLossWarning({ isAnonymous: true, localStoryCount: 1 }).description, /이야기 1권/);
  assert.match(anonymousLossWarning({ isAnonymous: true, localStoryCount: 7 }).description, /이야기 7권/);
});

test("깨진 입력에 죽지 않는다 (NaN·음수는 0으로)", () => {
  assert.equal(anonymousLossWarning({ isAnonymous: true, localStoryCount: NaN }).shouldWarn, false);
  assert.equal(anonymousLossWarning({ isAnonymous: true, localStoryCount: -3 }).shouldWarn, false);
});

test("사용자가 막히지 않는다 — 진행 선택지가 항상 있다", () => {
  const w = anonymousLossWarning({ isAnonymous: true, localStoryCount: 1 });
  assert.ok(w.confirmLabel.trim().length > 0);
  assert.ok(w.cancelLabel.trim().length > 0);
});

// ── 재설정 메일 경로(검수 지적 2026-07-31) ──
// 링크를 여는 순간 세션이 바뀌므로 **메일 요청이 마지막 방어 지점**이다.

test("password-reset 트리거는 '링크를 열면'을 말한다 — 지금이 아니라 나중에 사라진다", () => {
  const w = anonymousLossWarning({ isAnonymous: true, localStoryCount: 2, trigger: "password-reset" });
  assert.equal(w.shouldWarn, true);
  assert.match(w.title, /메일 링크/);
  assert.match(w.description, /링크를 열면/);
  assert.match(w.description, /되돌릴 수 없어요/);
  assert.match(w.confirmLabel, /메일/, "확인 버튼이 '로그인'이면 지금 벌어질 일을 오해시킨다");
});

test("password-reset도 같은 판정 규칙을 쓴다 — 계정 사용자·빈 기기는 경고 없음", () => {
  const base = { localStoryCount: 3, trigger: "password-reset" } as const;
  assert.equal(anonymousLossWarning({ ...base, isAnonymous: false }).shouldWarn, false);
  assert.equal(anonymousLossWarning({ ...base, isAnonymous: null }).shouldWarn, true);
  assert.equal(
    anonymousLossWarning({ isAnonymous: true, localStoryCount: 0, trigger: "password-reset" }).shouldWarn,
    false,
  );
});

test("두 트리거의 문구는 서로 다르다 — 같은 문구면 둘 중 하나는 거짓말이다", () => {
  const a = anonymousLossWarning({ isAnonymous: true, localStoryCount: 1, trigger: "login" });
  const b = anonymousLossWarning({ isAnonymous: true, localStoryCount: 1, trigger: "password-reset" });
  assert.notEqual(a.title, b.title);
  assert.notEqual(a.description, b.description);
});
