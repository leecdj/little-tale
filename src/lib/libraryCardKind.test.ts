import { test } from "node:test";
import assert from "node:assert/strict";
import { libraryCardKind, pagesLengthOf, type LibraryCardKind } from "./libraryCardKind.ts";

/**
 * [ADR-0030 CI 불변식] 상태 공간 전수를 돌려 "정확히 한 카드" 분할을 잠근다.
 * 소스 문자열 검사(프록시)가 아니라 판정 함수 자체의 분기 전수 — 설계검토 2026-08-02 경고 12.
 */

const STATUSES = ["in-progress", "completed"];
const PAYMENTS = ["unpaid", "paid"];
const PAGES = [0, 1, 4, 20];

test("🔴 [분할] 모든 상태 조합이 정확히 한 카드 종류를 받는다", () => {
  const kinds: LibraryCardKind[] = ["completed", "paid-in-progress", "preview-ready", "chat-in-progress"];
  for (const status of STATUSES) {
    for (const payment_status of PAYMENTS) {
      for (const pagesLength of PAGES) {
        const kind = libraryCardKind({ status, payment_status, pagesLength });
        assert.ok(kinds.includes(kind), `미정의 카드 종류: ${kind}`);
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
