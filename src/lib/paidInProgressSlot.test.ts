/**
 * paidInProgressSlot.test.ts — "결제 완료·만드는 중" 슬롯이 **기존 두 불변식을 건드리지 않는다**.
 *
 * 이 슬롯을 만든 이유(감사 §B P0-3): 결제 직후~완성 전 책이 두 탭 쿼리 어디에도 안 걸려
 * 화면에서 사라졌다. 실제로 "책이 안 보여서 다시 결제"가 프로덕션 원장에 남았다(#651).
 *
 * 그런데 두 필터는 **각각 이유가 있어** 어느 쪽을 완화해도 다른 게 깨진다:
 *   - 완성 탭(`status='completed'`)을 열면 → S18 입고 축하가 조기 소비되어 진짜 완성 시 안 뜬다
 *   - 이어하기(`paid`면 null)를 열면 → 결제 고객이 Q&A 챗으로 회귀한다
 * 그래서 **추가만** 했다. 이 테스트는 그 "건드리지 않음"을 잠근다 — 나중에 누가
 * "합치면 간단한데"라고 생각하는 순간 실패해야 한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { dbRowToSavedStory } from "./dbResume.ts";

const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(here, "..", "pages", "MyLibrary.tsx"), "utf8");

test("완성 탭 쿼리는 여전히 completed만 본다 (입고 연출 보존)", () => {
  assert.match(
    page,
    /\.eq\('status',\s*'completed'\)/,
    "완성 탭 필터가 사라졌다 — paid+in-progress가 섞이면 S18 입고 축하가 조기 소비된다",
  );
});

test("이어하기 카드는 여전히 paid를 제외한다 (챗 회귀 방지)", () => {
  // 계약의 실제 소유자는 dbResume — 여기서 직접 호출해 확인한다(문자열 검사보다 강하다).
  const paidRow = {
    id: "s1",
    payment_status: "paid",
    dbUpdatedAt: 1,
    row: { messages: [{ role: "assistant", content: "x" }], current_question: 2, character_data: { name: "루비" } },
  };
  assert.equal(dbRowToSavedStory(paidRow as never), null, "결제된 책이 이어하기 카드로 돌아왔다");
});

test("슬롯은 별도 state에 담긴다 — completedStorybooks에 합치지 않는다", () => {
  assert.match(page, /const \[paidInProgress, setPaidInProgress\]/, "별도 state가 없다");
  // 합치는 순간 markBooksSeen·newlyArrivedBookIds의 대상이 된다.
  assert.doesNotMatch(
    page,
    /setCompletedStorybooks\(\s*\[[^\]]*paidInProgress/,
    "슬롯을 완성 목록에 합쳤다 — 입고 축하가 조기 소비된다",
  );
  assert.doesNotMatch(
    page,
    /markBooksSeen\(\s*paidInProgress/,
    "슬롯을 '봤음'으로 기록한다 — 진짜 완성 시 축하가 안 뜬다",
  );
});

test("슬롯 쿼리는 paid + in-progress를 함께 건다", () => {
  const q = page.slice(page.indexOf("setPaidInProgress"), page.indexOf("setPaidInProgress") + 40);
  assert.ok(q.length > 0, "슬롯 세터를 찾지 못했다");
  assert.match(page, /\.eq\('status',\s*'in-progress'\)\s*\n\s*\.eq\('payment_status',\s*'paid'\)/,
    "두 조건이 함께 걸리지 않았다 — 미결제 진행분까지 결제 완료로 보이면 더 나쁘다");
});

test("슬롯이 있으면 '완성된 동화책이 없어요'를 말하지 않는다", () => {
  assert.match(
    page,
    /completedStorybooks\.length === 0 && paidInProgress\.length === 0/,
    "슬롯만 있는 상태에서 빈 상태 문구가 뜬다 — 결제한 사람에게 '책이 없다'는 거짓말",
  );
});

test("슬롯 클릭은 /preview/:id로 간다 (이미 동작하는 목적지)", () => {
  // state는 진입 표식(previewEntry.ts FROM_LIBRARY) — 목적지 계약은 경로다.
  // 표식 자체는 previewLibraryEntryWiring.test.ts가 따로 지킨다.
  assert.match(page, /navigate\(`\/preview\/\$\{b\.id\}`,\s*\{\s*state:\s*FROM_LIBRARY\s*\}\)/, "목적지가 없거나 다르다");
});
