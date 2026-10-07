/**
 * paidInProgressSlot.test.ts — "결제 완료·만드는 중" 슬롯이 **기존 두 불변식을 건드리지 않는다**.
 *
 * 이 슬롯을 만든 이유(감사 §B P0-3): 결제 직후~완성 전 책이 두 탭 쿼리 어디에도 안 걸려
 * 화면에서 사라졌다. 실제로 "책이 안 보여서 다시 결제"가 프로덕션 원장에 남았다(#651).
 *
 * 그런데 두 필터는 **각각 이유가 있어** 어느 쪽을 완화해도 다른 게 깨진다:
 *   - 완성 탭(`status='completed'`)을 열면 → S18 입고 축하가 조기 소비되어 진짜 완성 시 안 뜬다
 *   - 결제 고객을 Q&A 챗으로 되돌리면 → 완성/재시도 경로 대신 이미 끝난 질문으로 돌아간다
 * 그래서 **추가만** 했다. 이 테스트는 그 "건드리지 않음"을 잠근다 — 나중에 누가
 * "합치면 간단한데"라고 생각하는 순간 실패해야 한다.
 *
 * 🔴 **둘째 필터의 «주인»이 바뀌었다** (2026-10-07). 종전엔 그 판정을 `dbRowToSavedStory`가
 *    `payment_status === 'paid' → null` 로 들고 있었다. ADR-0049가 결제를 챗 **중간**으로
 *    옮기면서 「paid = 챗 끝남」이 거짓이 됐고, 2026-10-06에 `libraryCardKind`만 고쳐지고
 *    이 사본이 남아 **「결제했는데 챗 미완」인 책이 두 목록 어디에도 없어 사라졌다**
 *    (편집장 실사고, q=5·q=7). 사본을 걷고 판정은 `libraryCardKind` 하나로 남겼다 —
 *    아래 테스트는 그 **주인 쪽에서** 같은 불변식을 잠근다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { dbRowToSavedStory } from "./dbResume.ts";
import { libraryCardKind, chatUnfinishedBy } from "./libraryCardKind.ts";
import { getQuestionCountForLevel } from "./storyConstants.ts";

const SPROUT_QUESTIONS = getQuestionCountForLevel("sprout");

const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(here, "..", "pages", "MyLibrary.tsx"), "utf8");

test("완성 탭 쿼리는 여전히 completed만 본다 (입고 연출 보존)", () => {
  assert.match(
    page,
    /\.eq\('status',\s*'completed'\)/,
    "완성 탭 필터가 사라졌다 — paid+in-progress가 섞이면 S18 입고 축하가 조기 소비된다",
  );
});

test("챗이 끝난 결제본은 이어하기 카드가 되지 않는다 (챗 회귀 방지 — 주인은 libraryCardKind)", () => {
  // 계약의 소유자에게 직접 묻는다. `chat-in-progress`가 아니면 MyLibrary가
  // `dbRowToSavedStory`를 **호출조차 하지 않는다**(:257 종류 게이트).
  assert.equal(
    libraryCardKind({
      status: "in-progress",
      payment_status: "paid",
      pagesLength: 0,
      chatUnfinished: chatUnfinishedBy(SPROUT_QUESTIONS, SPROUT_QUESTIONS), // q = 총수 → 미완 아님
    }),
    "paid-in-progress",
    "챗이 끝난 결제본이 이어하기 카드로 돌아왔다",
  );
  // 반대편 — 챗이 안 끝난 결제본은 이어하기가 **가져가야** 한다. 이게 2026-10-07에 사라진 책이다.
  assert.equal(
    libraryCardKind({
      status: "in-progress",
      payment_status: "paid",
      pagesLength: 0,
      chatUnfinished: chatUnfinishedBy(5, SPROUT_QUESTIONS),
    }),
    "chat-in-progress",
    "결제했는데 챗 미완인 책을 완성 탭 슬롯이 가져가면, 이 슬롯은 /preview/:id로만 보내 빈 책이 열린다",
  );
  // 그리고 그 책은 실제로 복원 가능한 형태가 나와야 한다 — 안 나오면 카드가 버려져 또 사라진다.
  const paidUnfinished = {
    id: "s1",
    payment_status: "paid",
    dbUpdatedAt: 1,
    row: { messages: [{ text: "안녕!", isAI: true }], current_question: 5, character_data: { name: "루비" } },
  };
  assert.ok(dbRowToSavedStory(paidUnfinished as never), "결제한 책이 이어하기 후보에서 탈락했다");
});

test("완성 탭 슬롯은 챗이 안 끝난 결제본을 가져가지 않는다 (한 row = 한 카드)", () => {
  // 이어하기 목록과 **같은 판정**(chatUnfinishedBy)을 공유해야 빈틈도 겹침도 없다.
  assert.match(
    page,
    /\.filter\(\(r\) => !chatUnfinishedBy\(r\.current_question, SPROUT_QUESTIONS\)\)/,
    "슬롯이 챗 미완 결제본까지 가져간다 — 이어하기와 두 카드로 뜨거나 빈 책이 열린다",
  );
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
