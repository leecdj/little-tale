import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { libraryCardKind, type LibraryCardKind } from "./libraryCardKind.ts";
import { dbRowToSavedStory, shouldOfferDbResume, excludeCompleted } from "./dbResume.ts";
import type { InProgressRow } from "./storyPersistence.ts";

/**
 * [②-5 · ADR-0030] 카드 분할 **전수** 검사 — 한 책 = 정확히 한 카드.
 *
 * 카드 소스는 5개다: 진행 중 탭(previewReady · dbResume · 로컬 카드) + 완성 탭
 * (completed · paidInProgress 슬롯). 각 소스의 판정은 순수 함수로 흩어져 있어
 * (libraryCardKind / shouldOfferDbResume / dbRowToSavedStory / excludeCompleted)
 * 개별 테스트는 있어도 "합쳤을 때 빈틈·겹침이 없다"는 보증이 없었다 — 실제로
 * paid+로컬매핑 조합이 두 카드로 떴다(이 테스트가 잡은 결함, 같은 PR에서 수정).
 *
 * 방식: DB row 상태(status × payment × pages) × 로컬 매핑 유무를 전수 순회하며
 * **실제 판정 함수들**로 각 소스의 노출 여부를 계산하고, 책당 카드 수가 계약과
 * 일치하는지 센다. MyLibrary의 글루(제외 집합 구성·상호배제 배선)는 아래 소스
 * 검사가 잠근다(previewReadyCardWiring과 같은 방침).
 */

/** dbRowToSavedStory가 통과시키는 최소 유효 row — 복원 필수 조각 전부 포함. */
const validRow = (over: Partial<InProgressRow> & { pages?: unknown[] }): InProgressRow => ({
  id: over.id ?? "row-1",
  payment_status: over.payment_status ?? "unpaid",
  dbUpdatedAt: 1,
  row: {
    messages: [{ text: "안녕!", isAI: true }],
    current_question: 3,
    character_data: { name: "별이", type: "rabbit" },
    answers: [],
    theme: "adventure",
    pages: over.pages ?? [],
    ...((over.row as Record<string, unknown>) ?? {}),
  },
});

/**
 * MyLibrary 배선을 순수 함수 합성으로 재현한 분할 판정.
 * 글루가 소스와 어긋나면 아래 [배선] 테스트가 먼저 깨진다 — 이 재현이 몰래
 * 낡는(테스트만 통과하는) 경로를 소스 계약이 막는다.
 */
function cardsFor(input: {
  kind: LibraryCardKind;
  row: InProgressRow;
  hasLocalMapping: boolean;
}): string[] {
  const { kind, row, hasLocalMapping } = input;
  const saved = hasLocalMapping ? [{ dbStoryId: row.id }] : [];
  const cards: string[] = [];

  // 완성 탭 두 소스 — DB 쿼리가 status/payment로 서로소를 보장하는 구조를 kind로 재현
  if (kind === "completed") cards.push("completed");
  if (kind === "paid-in-progress") cards.push("paid-slot");

  // 진행 중 탭: previewReady (kind 판정 그대로)
  if (kind === "preview-ready") cards.push("preview-ready");

  // 진행 중 탭: dbResume — preview-ready가 아닐 때만(상호배제 배선) + 로컬 미매핑 + 채택 가능
  if (
    kind === "chat-in-progress" &&
    shouldOfferDbResume(row.id, saved) &&
    dbRowToSavedStory(row) !== null
  ) {
    cards.push("db-resume");
  }

  // 진행 중 탭: 로컬 카드 — 제외 집합(완성 + preview-ready + paid) 필터 후 생존분
  const exclusion = new Set([
    ...(kind === "completed" ? [row.id] : []),
    ...(kind === "preview-ready" ? [row.id] : []),
    ...(kind === "paid-in-progress" ? [row.id] : []),
  ]);
  if (excludeCompleted(saved, exclusion).length > 0) cards.push("local");

  return cards;
}

/**
 * 🔴 **축을 하나 더했다: `chatUnfinished`** (2026-10-07 · 편집장 실사고 — 책이 사라졌다).
 *
 * 종전 전수는 16조합이었고 `chatUnfinished`를 **아예 넘기지 않았다**. 그래서 paid 행은 전부
 * `paid-in-progress`로만 떨어졌고, ADR-0049 이후 실제로 존재하는 네 번째 상태
 * —**결제했는데 챗이 아직 안 끝난 책**— 이 이 전수의 사각지대였다. 그 사각지대에서
 * `libraryCardKind`(2026-10-06 수정됨)와 `dbRowToSavedStory`(안 고쳐짐)가 엇갈려
 * **카드 0장**이 났고, 편집장의 두 권(q=5·q=7)이 책장에서 통째로 사라졌다.
 *
 * 이 테스트가 그때 32조합이었다면 **그 자리에서 빨갛게 떴다.** 분할 전수의 값은 조합 수가
 * 아니라 «축이 실제 상태 공간을 덮는가»에 있다 — 축이 모자란 전수는 통과해도 증거가 아니다.
 */
test("🔴 [분할 전수] 모든 (상태 × 결제 × pages × 챗미완 × 로컬매핑) 조합에서 한 책 = 카드 1장", () => {
  const combos: Array<{ status: string; payment: string; pages: unknown[]; chatUnfinished: boolean; local: boolean }> = [];
  for (const status of ["in-progress", "completed"]) {
    for (const payment of ["unpaid", "paid"]) {
      for (const pages of [[], [{ pageNumber: 1, text: "p1" }]]) {
        for (const chatUnfinished of [false, true]) {
          for (const local of [true, false]) combos.push({ status, payment, pages, chatUnfinished, local });
        }
      }
    }
  }
  assert.equal(combos.length, 32, "전수 조합 수가 계약과 다르다 — 축이 늘었으면 테스트를 확장할 것");

  for (const c of combos) {
    const row = validRow({
      id: `bk-${c.status}-${c.payment}-${c.pages.length}-${c.chatUnfinished}-${c.local}`,
      payment_status: c.payment,
      pages: c.pages,
    });
    const kind = libraryCardKind({
      status: c.status,
      payment_status: c.payment,
      pagesLength: c.pages.length,
      chatUnfinished: c.chatUnfinished,
    });
    const cards = cardsFor({ kind, row, hasLocalMapping: c.local });
    assert.equal(
      cards.length,
      1,
      `[${c.status}/${c.payment}/pages=${c.pages.length}/챗미완=${c.chatUnfinished}/local=${c.local}] → kind=${kind}, cards=[${cards.join(",")}] — 정확히 1장이어야 한다`,
    );
  }
});

test("🔴 [사라진 책] 결제 + 챗 미완 + 로컬 기록 없음 — 이어하기 카드 1장이어야 한다", () => {
  // 위 전수가 이미 덮지만, **이 한 조합이 2026-10-07에 실제로 0장이었다.** 이름을 붙여
  // 따로 남긴다 — 전수 메시지(`cards=[]`)만으로는 다음 사람이 무슨 사고였는지 모른다.
  const row = validRow({ id: "bk-paid-unfinished", payment_status: "paid", pages: [] });
  const kind = libraryCardKind({
    status: "in-progress",
    payment_status: "paid",
    pagesLength: 0,
    chatUnfinished: true,
  });
  assert.equal(kind, "chat-in-progress");
  assert.deepEqual(
    cardsFor({ kind, row, hasLocalMapping: false }),
    ["db-resume"],
    "결제한 책이 두 탭 어디에도 안 보인다 — 돈을 받고 책을 숨기는 모양이다",
  );
});

test("🔴 [막다른 길] 결제 + 완주 미상 + 0장 — 「만드는 중」이 아니라 이어하기 1장", () => {
  // 32조합이 이미 덮지만(카드 수는 1장으로 같았다) **어느 카드인지**가 바뀌었다 —
  // 그건 개수 검사가 못 본다. 종전엔 `paid-slot` 1장이었고, 그 카드는 `/preview/:id`로만
  // 보내 0장이면 「다시 불러오기」가 영원히 같은 빈 책을 다시 부른다(막다른 길).
  const row = validRow({ id: "bk-paid-empty", payment_status: "paid", pages: [] });
  const kind = libraryCardKind({
    status: "in-progress",
    payment_status: "paid",
    pagesLength: 0,
    chatUnfinished: false, // q = 총수 — «끝남»과 «마지막 질문 중»이 구분 안 되는 칸
  });
  assert.equal(kind, "chat-in-progress", "0장인 결제본을 빈 책으로 보냈다");
  assert.deepEqual(cardsFor({ kind, row, hasLocalMapping: false }), ["db-resume"]);
  // 한 장이라도 그려지면 그 순간부터 「만드는 중」이 맞다 — 그리는 중이라는 증거가 생긴다.
  const drawing = libraryCardKind({
    status: "in-progress",
    payment_status: "paid",
    pagesLength: 1,
    chatUnfinished: false,
  });
  assert.equal(drawing, "paid-in-progress");
  assert.deepEqual(cardsFor({ kind: drawing, row, hasLocalMapping: false }), ["paid-slot"]);
});

test("[분할 예외] 복원 불가(fail-closed) chat 행은 로컬 매핑 없으면 카드 0장 — 깨진 이어하기보다 안 보이는 쪽", () => {
  // messages가 비어 dbRowToSavedStory가 null — dbResume 카드가 의도적으로 안 뜬다.
  const broken: InProgressRow = { ...validRow({ id: "bk-broken" }), row: { messages: [], current_question: 3 } };
  const kind = libraryCardKind({ status: "in-progress", payment_status: "unpaid", pagesLength: 0 });
  assert.equal(kind, "chat-in-progress");
  assert.deepEqual(cardsFor({ kind, row: broken, hasLocalMapping: false }), []);
  // 같은 행도 로컬 기록이 살아 있으면 로컬 카드 1장으로 복구된다.
  assert.deepEqual(cardsFor({ kind, row: broken, hasLocalMapping: true }), ["local"]);
});

// ── MyLibrary 글루 소스 계약 — 위 재현(cardsFor)이 실제 배선과 어긋나지 않게 잠근다 ──
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
const library = codeOnly(readFileSync(join(srcDir, "pages", "MyLibrary.tsx"), "utf8"));

test("🔴 [배선] 진행 중 목록이 소스에서 paid·완성본을 걸러낸다 (분할의 구조적 보장)", () => {
  // 🔴 [2026-08-03 교체 — ADR-0031 §4] 옛 계약은 "제외 집합 3원(완성·preview-ready·paid)"이었다.
  // 소스가 둘(localStorage 목록 + DB 단일행)이라 겹치는 것을 **빼는 필터**가 필요했고,
  // PR#841이 거기에 paid를 추가해 "이어하기 + 그림 만드는 중" 두 카드 결함을 고쳤다.
  //
  // 소스가 DB 하나가 되면서 그 셋이 전부 **소스에서** 걸러진다 —
  //  · 완성본: 조회가 status='in-progress'라 애초에 안 온다
  //  · paid:   libraryCardKind가 paid-in-progress로 판정 → 아래 종류 필터가 버린다
  //  · preview-ready: 같은 row가 한 장만 만들어지므로 겹칠 상대가 없다
  // 즉 PR#841이 필터로 막은 결함을 **구조가** 막는다. 검사 대상을 그 구조로 올린다.
  assert.match(library, /loadAllInProgress\(/, "진행중 목록을 DB에서 읽지 않는다");
  assert.match(
    library,
    /kind !== 'preview-ready' && kind !== 'chat-in-progress'/,
    "종류 필터가 없다 — paid 책이 진행 중 탭에 섞여 '이어하기'로 뜬다(②-5 회귀)",
  );
  assert.ok(
    !/excludeCompleted|shouldOfferDbResume/.test(library),
    "로컬-DB 이중목록 조정이 남아 있다 — 소스가 둘이면 겹침이 다시 가능해진다",
  );
});

test("🔴 [배선] 한 row는 정확히 한 장 — 별도 카드 state가 없다 (상호배제)", () => {
  // 옛 계약은 setDbResume(null)(preview-ready 분기가 챗 카드를 명시적으로 비움)이었다.
  // 두 state가 각자 카드를 만들었기 때문이다. 이제 통합 목록 하나뿐이라 비울 대상이 없다 —
  // 별도 state가 되살아나면 목록 밖에서 카드가 또 생겨 분할이 깨진다.
  assert.ok(
    !/setDbResume|setPreviewReady/.test(library),
    "별도 카드 state가 남아 있다 — 통합 목록 밖에서 카드를 또 만들면 한 책 두 카드가 된다",
  );
});

test("🔴 [배선] 완성 탭 뱃지·빈 상태 판정이 paidInProgress를 센다", () => {
  assert.match(
    library,
    /completedStorybooks\.length \+ paidInProgress\.length/,
    "completedCount가 paid 슬롯을 안 센다 — '그림 만드는 중'만 있는 탭이 뱃지 0 + CTA 실종",
  );
  assert.match(
    library,
    /completedStorybooks\.length === 0 && paidInProgress\.length === 0/,
    "완성 탭 빈 상태 판정이 paid 슬롯을 무시한다",
  );
});
