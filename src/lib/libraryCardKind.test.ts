import { test } from "node:test";
import assert from "node:assert/strict";
import { libraryCardKind, pagesLengthOf, chatUnfinishedBy, type LibraryCardKind } from "./libraryCardKind.ts";

/**
 * [ADR-0030 CI 불변식] 상태 공간 전수를 돌려 "정확히 한 카드" 분할을 잠근다.
 * 소스 문자열 검사(프록시)가 아니라 판정 함수 자체의 분기 전수 — 설계검토 2026-08-02 경고 12.
 */

const STATUSES = ["in-progress", "completed"];
const PAYMENTS = ["unpaid", "paid"];
const PAGES = [0, 1, 4, 20];
const UNFINISHED = [false, true, undefined];

test("🔴 [분할] 모든 상태 조합이 정확히 한 카드 종류를 받는다", () => {
  const kinds: LibraryCardKind[] = ["completed", "paid-in-progress", "preview-ready", "chat-in-progress"];
  for (const status of STATUSES) {
    for (const payment_status of PAYMENTS) {
      for (const pagesLength of PAGES) {
        for (const chatUnfinished of UNFINISHED) {
          const kind = libraryCardKind({ status, payment_status, pagesLength, chatUnfinished });
          assert.ok(kinds.includes(kind), `미정의 카드 종류: ${kind}`);
        }
      }
    }
  }
});

test("🔴 [재진입 경로] 미결제·진행중·pages≥1 = preview-ready — 감사가 찾은 '카드 없는 상태'가 소멸한다", () => {
  assert.equal(libraryCardKind({ status: "in-progress", payment_status: "unpaid", pagesLength: 4 }), "preview-ready");
  assert.equal(libraryCardKind({ status: "in-progress", payment_status: "unpaid", pagesLength: 1 }), "preview-ready");
});

test("[우선순위] completed > paid > preview — 결제·완성이 미리보기 카드를 가린다", () => {
  assert.equal(libraryCardKind({ status: "completed", payment_status: "unpaid", pagesLength: 4 }), "completed");
  assert.equal(libraryCardKind({ status: "in-progress", payment_status: "paid", pagesLength: 4 }), "paid-in-progress");
});

/**
 * 🔴 편집장 실사고 재현 (2026-10-06): 결제하고 Q4에서 나갔다.
 * 프로덕션 실데이터 = status=in-progress · paid · current_question=6 · pages=7 · cover=null.
 * 종전엔 `paid-in-progress`로 확정돼 **이어하기 카드가 영영 안 나오고** 빈 책이 열렸다.
 */
test("🔴 [결제는 챗 중간에 일어난다] paid + 챗 미완 = 이어하기 카드 — 돈 낸 사람의 길을 끊지 않는다", () => {
  assert.equal(
    libraryCardKind({ status: "in-progress", payment_status: "paid", pagesLength: 7, chatUnfinished: true }),
    "chat-in-progress",
  );
  // pages 가 몇 장이어도 — 챗이 안 끝났으면 책이 아니라 챗으로 돌아간다
  for (const pagesLength of [0, 1, 7, 20]) {
    assert.equal(
      libraryCardKind({ status: "in-progress", payment_status: "paid", pagesLength, chatUnfinished: true }),
      "chat-in-progress",
      `pages=${pagesLength}`,
    );
  }
});

test("[애매한 자리는 종전대로] paid + 완주 미상 = paid-in-progress (카드 깜빡임 금지)", () => {
  assert.equal(libraryCardKind({ status: "in-progress", payment_status: "paid", pagesLength: 7 }), "paid-in-progress");
  assert.equal(
    libraryCardKind({ status: "in-progress", payment_status: "paid", pagesLength: 7, chatUnfinished: false }),
    "paid-in-progress",
  );
});

test("[완성이 이긴다] status=completed 면 챗 미완 신호가 와도 completed", () => {
  assert.equal(
    libraryCardKind({ status: "completed", payment_status: "paid", pagesLength: 10, chatUnfinished: true }),
    "completed",
  );
});

test("🔴 [증명되는 쪽만] chatUnfinishedBy — q < 총수만 참, 나머지는 전부 거짓", () => {
  assert.equal(chatUnfinishedBy(6, 10), true, "실사고 값");
  assert.equal(chatUnfinishedBy(1, 10), true);
  assert.equal(chatUnfinishedBy(9, 10), true);
  // 🔴 완성책 실측값이 10(=총수)이고 「Q10을 푸는 중」도 10이라 그 칸은 구분 불가 → 거짓
  assert.equal(chatUnfinishedBy(10, 10), false, "총수와 같으면 모르겠다 = 거짓");
  assert.equal(chatUnfinishedBy(11, 10), false);
  // 모르는 입력은 전부 거짓
  for (const bad of [null, undefined, NaN, Infinity, "6", 0, -1, {}]) {
    assert.equal(chatUnfinishedBy(bad, 10), false, `${String(bad)}`);
  }
  assert.equal(chatUnfinishedBy(6, 0), false, "총수 미상");
  assert.equal(chatUnfinishedBy(6, NaN), false);
});

test("[빈 책 방지] pages=0이면 preview-ready가 절대 아니다 — /preview/:id에 보여줄 게 없는 카드 금지", () => {
  for (const payment_status of PAYMENTS) {
    const kind = libraryCardKind({ status: "in-progress", payment_status, pagesLength: 0 });
    assert.notEqual(kind, "preview-ready");
  }
});

test("[정규화] pages가 배열이 아니면 0 — 손상 row는 챗 카드로 fail-closed", () => {
  assert.equal(pagesLengthOf(null), 0);
  assert.equal(pagesLengthOf(undefined), 0);
  assert.equal(pagesLengthOf("[]"), 0);
  assert.equal(pagesLengthOf({}), 0);
  assert.equal(pagesLengthOf([{ pageNumber: 1 }]), 1);
});
