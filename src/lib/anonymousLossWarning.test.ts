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
  assert.match(w.description, /옮겨지지 않|보이지 않/);
  assert.ok(!/영구 보관|안전하게 보관|옮겨드/.test(w.description), `거짓 약속이 문구에 있다: ${w.description}`);
});

test("🔴 개수를 문구에 쓰지 않는다 — 과장 방지 (2026-07-31 편집장 지적)", () => {
  // localStoryCount는 이 기기의 기록 수라 **예전에 로그인해서 만든 책까지 센다**.
  // 그것들은 이미 계정에 있어 사라지지 않는데 "N권이 사라진다"로 읽혔다.
  for (const n of [1, 7, 10]) {
    const d = anonymousLossWarning({ isAnonymous: true, localStoryCount: n }).description;
    assert.ok(!/\d/.test(d), `문구에 숫자가 있다(과장 위험): ${d}`);
  }
});

test("주 행동은 **로그인 진행**이다 — 하려던 일을 막는 문구가 확인 버튼이면 안 된다", () => {
  const w = anonymousLossWarning({ isAnonymous: true, localStoryCount: 2 });
  assert.ok(!/그래도/.test(w.confirmLabel), `확인 버튼이 마지못한 톤이다: ${w.confirmLabel}`);
  assert.match(w.confirmLabel, /로그인/);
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
  assert.match(w.description, /링크를 열면/, "언제 벌어지는 일인지가 문구에 있어야 한다");
  assert.match(w.confirmLabel, /메일/, "확인 버튼이 '로그인'이면 지금 벌어질 일을 오해시킨다");
  assert.ok(!/그래도/.test(w.confirmLabel));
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

test("두 트리거의 **설명·확인 버튼**은 다르다 — 언제 벌어지는 일인지가 다르므로", () => {
  const a = anonymousLossWarning({ isAnonymous: true, localStoryCount: 1, trigger: "login" });
  const b = anonymousLossWarning({ isAnonymous: true, localStoryCount: 1, trigger: "password-reset" });
  assert.notEqual(a.description, b.description);
  assert.notEqual(a.confirmLabel, b.confirmLabel);
  // 제목은 같아도 된다 — 두 경우 모두 참인 사실 하나를 말한다(과장·중복 문구 금지).
});

// ── 채팅 진입 게이트 ON (2026-08-01) ────────────────────────────────────────
// 게이트의 계약 = "익명은 아무것도 만들 수 없다". 그러면 `localStoryCount > 0`은
// 익명이 잃을 것의 증거가 아니라 **로그인해서 만들고 로그아웃한 흔적**이다
// (`signOut()`이 magicmo_saved_stories를 안 지운다) — 그 책들은 계정 DB에 그대로 있다.

test("🔴 게이트 ON이면 경고하지 않는다 — 잃는 게 없는데 겁주는 거짓 경고였다", () => {
  const w = anonymousLossWarning({ isAnonymous: true, localStoryCount: 4, gateEnabled: true });
  assert.equal(w.shouldWarn, false);
});

test("게이트 ON은 판정 불가(null)도 덮는다 — 익명이 만든 책이 애초에 없으므로", () => {
  // 게이트 OFF에서는 null이 경고 쪽으로 기운다(위 테스트). ON에서는 그 비대칭 자체가 사라진다.
  assert.equal(
    anonymousLossWarning({ isAnonymous: null, localStoryCount: 9, gateEnabled: true }).shouldWarn,
    false,
  );
});

test("게이트 ON은 재설정 메일 경로도 함께 끈다 — 경로마다 다른 기준 금지", () => {
  const w = anonymousLossWarning({
    isAnonymous: true, localStoryCount: 3, trigger: "password-reset", gateEnabled: true,
  });
  assert.equal(w.shouldWarn, false);
});

test("게이트 OFF(롤백)에서는 옛 판정 그대로 — flag 하나로 완전 원복", () => {
  for (const gateEnabled of [false, undefined]) {
    assert.equal(
      anonymousLossWarning({ isAnonymous: true, localStoryCount: 2, gateEnabled }).shouldWarn,
      true,
      `gateEnabled=${gateEnabled}에서 경고가 사라졌다 — 롤백 경로가 깨진다`,
    );
  }
});

test("게이트 ON이어도 **문구는 그대로** — shouldWarn만 판정한다(호출부가 문구를 쓸 수 있다)", () => {
  const on = anonymousLossWarning({ isAnonymous: true, localStoryCount: 1, gateEnabled: true });
  const off = anonymousLossWarning({ isAnonymous: true, localStoryCount: 1 });
  assert.equal(on.title, off.title);
  assert.equal(on.description, off.description);
});
