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
      // 🔴 `pagesLength: 0` 이었다 (2026-10-07에 교체). 그 조합은 이제 **막다른 길 방지**로
      //    이어하기로 간다 — 0장인 책을 `/preview/:id`로 보내면 「다시 불러오기」가 영원히
      //    같은 빈 책을 다시 부른다. 「만드는 중」의 뜻은 **그리는 중**이므로 1장 이상이 전제다.
      pagesLength: 1,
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

test("🔴 완성 탭 슬롯이 판정을 손수 재현하지 않는다 — 주인에게 묻는다", () => {
  /**
   * 🔴 종전 이 테스트는 `!chatUnfinishedBy(...)` 라는 **필터 모양**을 regex로 잠갔다.
   * 그게 문제였다 — 그 필터 자체가 `libraryCardKind`의 **사본**이었고, 사본질이 바로
   * 2026-10-06·10-07 두 사고의 원인이었다(한쪽만 고쳐져 책이 사라졌다).
   * 이제 잠그는 것은 모양이 아니라 **「사본이 없다」**다.
   */
  assert.match(
    page,
    /setPaidInProgress\(\(paidRes\.data \|\| \[\]\)\s*\n\s*\.filter\(\(r\) => libraryCardKind\(\{/,
    "슬롯이 libraryCardKind에게 묻지 않는다 — 판정 사본이 다시 생겼다",
  );
  assert.match(
    page,
    /\}\) === 'paid-in-progress'\)/,
    "슬롯이 'paid-in-progress' 하나만 받는지가 안 보인다",
  );
  // 두 목록이 **같은 입력**을 넣어야 한 row = 한 카드가 유지된다 — 슬롯도 pages를 본다.
  assert.match(
    page,
    /last_saved_at, current_question, page_count'\)/,
    "슬롯 조회가 page_count를 안 받는다 — 「보여줄 것이 있는가」를 판정할 재료가 없다",
  );
});

test("한 row = 한 카드 — 슬롯과 이어하기가 같은 함수로 갈린다 (계약)", () => {
  // 모양 검사가 아니라 실제 호출. 슬롯이 받는 것과 이어하기가 받는 것이 겹치지 않아야 한다.
  const kindOf = (pagesLength: number, q: number) =>
    libraryCardKind({
      status: "in-progress",
      payment_status: "paid",
      pagesLength,
      chatUnfinished: chatUnfinishedBy(q, SPROUT_QUESTIONS),
    });
  // 그리는 중 → 슬롯
  assert.equal(kindOf(3, SPROUT_QUESTIONS), "paid-in-progress");
  // 챗 미완 → 이어하기 (2026-10-07에 사라졌던 책)
  assert.equal(kindOf(0, 5), "chat-in-progress");
  // 완주 미상 + 0장 → 이어하기 (막다른 길 방지)
  assert.equal(kindOf(0, SPROUT_QUESTIONS), "chat-in-progress");
  // 어떤 조합도 둘 다에 속하지 않는다(판정이 if-체인 하나라 구조적으로 보장되는 것을 명시).
  for (const pages of [0, 1, 3, 10]) {
    for (const q of [1, 5, SPROUT_QUESTIONS, SPROUT_QUESTIONS + 1]) {
      const k = kindOf(pages, q);
      assert.ok(
        k === "paid-in-progress" || k === "chat-in-progress",
        `paid + in-progress 가 제3의 카드로 갔다: pages=${pages} q=${q} → ${k}`,
      );
    }
  }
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
