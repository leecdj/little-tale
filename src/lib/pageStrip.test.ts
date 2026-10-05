import { test } from "node:test";
import assert from "node:assert/strict";
import { activeCellIndex, buildStrip, resolveJumpTarget, type StripCell } from "./pageStrip.ts";

// 스트립은 "책을 칸으로 편 것"이다. 핵심 계약 셋:
//   ① 미결제는 잠긴 구간이 **한 칸으로 접힌다**(자물쇠 벽 방지 = 스크롤 0)
//   ② 무료 낱말놀이 슬롯은 잠금 밖에 있다(FREE_APPENDIX_SLOT과 모순 없음)
//   ③ page를 가진 칸은 왼→오 단조 증가 — activeCellIndex의 스캔이 여기 기댄다
//
// ⚠️ 본문 장수·부록 장수는 인자다 — 20/5든 15/4든 같은 식이 성립해야 한다(스펙 S11).
//    아래 픽스처의 20/5는 실제 상수가 아니라 **임의 입력**이다(현행 = 본문 15 · 부록 4).

const paid = { storyPageCount: 20, freePreviewPages: 4, hasPaid: true, appendixCount: 5, appendixEntry: 21, freeAppendixSlots: 1 };
const free = { ...paid, hasPaid: false };

const kinds = (cells: readonly StripCell[]) => cells.map((c) => c.kind);
const pagesOf = (cells: readonly StripCell[]) =>
  cells.flatMap((c) => (c.kind === "locked-appendix" ? [] : [c.page]));

/* ── 칸 구성 ─────────────────────────────────────────────── */

test("결제자는 표지 + 본문 20 + 부록 5 = 26칸이 전부 펼쳐진다", () => {
  const cells = buildStrip(paid);
  assert.equal(cells.length, 26);
  assert.equal(cells.filter((c) => c.kind === "page").length, 20);
  assert.equal(cells.filter((c) => c.kind === "appendix").length, 5);
  assert.equal(cells.filter((c) => c.kind.startsWith("locked")).length, 0);
});

test("미결제는 8칸으로 접힌다 — 표지+무료4+잠긴본문1+무료부록1+잠긴부록1", () => {
  const cells = buildStrip(free);
  assert.deepEqual(kinds(cells), [
    "cover", "page", "page", "page", "page",
    "locked-pages", "appendix", "locked-appendix",
  ]);
});

test("접힌 잠긴 본문 칸이 남은 장수를 들고 있다 — 20 − 4 = 16", () => {
  const locked = buildStrip(free).find((c) => c.kind === "locked-pages");
  assert.equal(locked?.kind === "locked-pages" && locked.count, 16);
});

test("접힌 잠긴 본문 칸의 목적지 = 첫 잠긴 쪽(CTA 게이트) — resolveJumpTarget과 같은 자리", () => {
  const locked = buildStrip(free).find((c) => c.kind === "locked-pages");
  const dest = locked?.kind === "locked-pages" ? locked.page : -1;
  assert.equal(dest, 5);
  assert.equal(dest, resolveJumpTarget(12, 4, false));
});

test("무료 낱말놀이 슬롯은 잠금 밖이다 — 열린 칸 1 + 접힌 잠금 4", () => {
  const cells = buildStrip(free);
  const open = cells.filter((c) => c.kind === "appendix");
  assert.equal(open.length, 1);
  assert.equal(open[0].kind === "appendix" && open[0].page, 21); // 부록 첫 칸으로 실제 이동
  const lockedApx = cells.find((c) => c.kind === "locked-appendix");
  assert.equal(lockedApx?.kind === "locked-appendix" && lockedApx.count, 4);
});

test("본문 15장으로 바뀌어도 같은 식이 성립한다 — 상수에 결합돼 있지 않다", () => {
  const cells = buildStrip({ ...free, storyPageCount: 15, freePreviewPages: 3, appendixEntry: 16 });
  assert.deepEqual(kinds(cells), [
    "cover", "page", "page", "page",
    "locked-pages", "appendix", "locked-appendix",
  ]);
  const locked = cells.find((c) => c.kind === "locked-pages");
  assert.equal(locked?.kind === "locked-pages" && locked.count, 12);
});

test("부록이 없으면 부록 칸이 아예 안 생긴다", () => {
  const cells = buildStrip({ storyPageCount: 20, freePreviewPages: 4, hasPaid: true, appendixCount: 0 });
  assert.equal(cells.length, 21);
  assert.equal(cells.some((c) => c.kind.startsWith("appendix") || c.kind === "locked-appendix"), false);
});

test("appendixEntry가 없으면 appendixCount가 있어도 부록 칸을 안 만든다 — 목적지 없는 칸 금지", () => {
  const cells = buildStrip({ ...paid, appendixEntry: undefined });
  assert.equal(cells.some((c) => c.kind === "appendix"), false);
});

test("무료 구간이 본문보다 길어도 잠긴 칸을 만들지 않는다(음수 방어)", () => {
  const cells = buildStrip({ ...free, freePreviewPages: 99 });
  assert.equal(cells.some((c) => c.kind === "locked-pages"), false);
  assert.equal(cells.filter((c) => c.kind === "page").length, 20);
});

test("page를 가진 칸은 왼→오 단조 증가한다 — activeCellIndex 스캔의 전제", () => {
  for (const input of [paid, free, { ...free, storyPageCount: 15, appendixEntry: 16 }]) {
    const pages = pagesOf(buildStrip(input));
    for (let i = 1; i < pages.length; i++) {
      assert.ok(pages[i] > pages[i - 1], `단조 위반: ${pages[i - 1]} → ${pages[i]}`);
    }
  }
});

/* ── 토론 칸 (「속마음 질문 2 + 낱말놀이 2」 · VITE_BOOK_TALK · 스펙 §13.1) ──────── */

/**
 * 뒤장은 **여전히 4장**이다 — 속마음 질문 2장이 뒤장 **1·2**를 받고 낱말놀이가 3·4로 접힌다
 * (§13.1 순서 역전). 그래서 `appendixCount`는 2로 줄고 `talkCount`가 2로 들어온다
 * (합 4 = APPENDIX_PAGE_COUNT 불변).
 */
const talk = { storyPageCount: 10, freePreviewPages: 10, hasPaid: true, appendixCount: 2, appendixEntry: 11, talkCount: 2 };

test("talkCount=2면 토론 칸이 먼저, 낱말놀이 칸이 그 뒤 — 쪽 번호 단조 증가", () => {
  const cells = buildStrip(talk);
  const tail = cells.slice(-4);
  assert.deepEqual(tail.map((c) => c.kind), ["talk", "talk", "appendix", "appendix"]);
  assert.deepEqual(tail.map((c) => c.page), [11, 12, 13, 14]);
});

/**
 * 🔴 **낱말놀이가 뒤장 첫 쪽이 아니다**(§13.1). 이 테스트가 막는 회귀는 단 하나지만 치명적이다 —
 * 순서를 바꾸면서 낱말놀이 쪽을 `appendixEntry`에 그대로 두면 토론 칸과 **같은 쪽**을 가리켜
 * 아이가 누른 칸이 아닌 데로 간다(그리고 단조 증가 불변식이 깨진다).
 */
test("낱말놀이 첫 칸은 뒤장 진입 쪽 + 토론 장수 — 토론 칸과 쪽이 겹치지 않는다", () => {
  const cells = buildStrip(talk);
  const first = cells.find((c) => c.kind === "appendix");
  assert.equal(first?.page, 13, "낱말놀이 1이 11(뒤장 첫 쪽)에 서면 토론 1과 같은 쪽이다");
  const talkPages = cells.filter((c) => c.kind === "talk").map((c) => c.page);
  assert.deepEqual(talkPages, [11, 12]);
  assert.equal(talkPages.includes(13), false);
});

/**
 * 🔴 `slot`은 **뒤장 전체에서 몇 번째**다 — 제 절 안에서의 1·2가 아니다.
 *
 * 세 곳이 같은 숫자를 말해야 한다: 스트립 배지 · aria 라벨 · 토론 쪽 자신의 별 트레일
 * (`buildTalkLeaves`의 `position = backOffset + i + 1`, 지금 `backOffset` 0 → 1/4·2/4).
 * 두 절이 각자 1·2를 들면 스트립에 숫자가 1,2,1,2로 두 번 나오고(「칸 하나 = 목적지 하나」
 * 위반) 조각색도 겹친다. 순서가 뒤집혀도 **왼쪽부터 1,2,3,4**가 이 파일의 계약이다.
 */
test("뒤장 칸의 slot은 통산 번호다 — 순서가 뒤집혀도 왼쪽부터 1,2,3,4", () => {
  const back = buildStrip(talk).slice(-4);
  assert.deepEqual(back.map((c) => (c.kind === "appendix" || c.kind === "talk" ? c.slot : null)), [1, 2, 3, 4]);
  assert.deepEqual(back.map((c) => c.kind), ["talk", "talk", "appendix", "appendix"]);
});

/**
 * 낱말놀이가 **0칸**이어도 식이 선다 — `page: appendixEntry + s - 1`의 일반성을 잠근다.
 * 라이브는 §13.1로 뒤 2칸이 낱말놀이지만, 이 파일은 "뒤장 장수는 인자다"(머리말)라는
 * 계약으로 쓰였고 §11이 하루 동안 그 구성을 실제로 태웠다 — 그때 `appendixEntry`를 안 넘기면
 * 토론 칸이 **한 칸도 안 생긴다**는 함정이 드러났다. 그 경로를 자로 남긴다.
 */
test("낱말놀이가 0칸이어도 토론 칸이 뒤장 진입 쪽부터 선다 — 식의 일반성", () => {
  const cells = buildStrip({ ...talk, appendixCount: 0, talkCount: 4 });
  const back = cells.slice(-4);
  assert.deepEqual(back.map((c) => c.kind), ["talk", "talk", "talk", "talk"]);
  assert.deepEqual(back.map((c) => (c.kind === "talk" ? c.slot : null)), [1, 2, 3, 4]);
  assert.deepEqual(back.map((c) => c.page), [11, 12, 13, 14]);
  assert.equal(cells.some((c) => c.kind === "appendix" || c.kind === "locked-appendix"), false);
});

test("토론 칸도 page 단조 증가를 깨지 않는다 — activeCellIndex가 그대로 선다", () => {
  const cells = buildStrip(talk);
  const pages = pagesOf(cells);
  for (let i = 1; i < pages.length; i++) {
    assert.ok(pages[i] > pages[i - 1], `단조 위반: ${pages[i - 1]} → ${pages[i]}`);
  }
  assert.equal(cells[activeCellIndex(cells, 11)].kind, "talk");
  assert.equal(cells[activeCellIndex(cells, 12)].kind, "talk");
  assert.equal(cells[activeCellIndex(cells, 13)].kind, "appendix");
  assert.equal(cells[activeCellIndex(cells, 14)].kind, "appendix");
});

/**
 * 🔴 **플래그 OFF는 무변경이어야 한다**(스펙 전제 · 편집장 요구). 토론 블록이 길이 0 루프라도
 *    돌아서 칸을 하나 흘리면 플립 인덱스가 밀려 책 전체가 어긋난다.
 *
 * ⚠️ 무변경을 증명하는 것은 아래 **박아 둔 리터럴**이다. 뒤에 붙은
 *    `buildStrip(base)` ↔ `buildStrip({…, talkCount: 0})` 비교는 그게 아니라
 *    **`0`과 `undefined`가 같은 길로 간다**는 별개의 계약만 말한다 — 둘이 같이 틀어지면
 *    그 비교는 통과한다. 그래서 리터럴을 먼저 세운다.
 */
test("talkCount 없는 스트립은 종전 모양 그대로다 — 박아 둔 리터럴로 고정", () => {
  assert.deepEqual(kinds(buildStrip(free)), [
    "cover", "page", "page", "page", "page",
    "locked-pages", "appendix", "locked-appendix",
  ]);
  assert.equal(buildStrip(paid).length, 26);
  assert.equal(buildStrip(paid).some((c) => c.kind === "talk"), false);
  assert.equal(buildStrip(free).some((c) => c.kind === "talk"), false);
  /* 🔴 **낱말놀이가 뒤장 첫 쪽에서 그대로 시작한다** — §13.1의 `+ talkCount` 산술이 OFF에서
     0을 더하는지 재는 자[尺]다. 종류 목록만 보면 쪽이 2씩 밀려도 초록이라 **쪽·번호를 박는다**. */
  const paidBack = buildStrip(paid).filter((c) => c.kind === "appendix" || c.kind === "locked-appendix");
  assert.deepEqual(paidBack.map((c) => c.page), [21, 22, 23, 24, 25]);
  assert.deepEqual(paidBack.map((c) => (c.kind === "appendix" ? c.slot : null)), [1, 2, 3, 4, 5]);
  const freeBack = buildStrip(free).filter((c) => c.kind === "appendix" || c.kind === "locked-appendix");
  assert.deepEqual(freeBack.map((c) => c.page), [21, 22]);
  // 15장 판(현행 본문 수)도 같이 — 상수가 바뀌어도 같은 식이 선다(스펙 S11).
  assert.deepEqual(kinds(buildStrip({ ...free, storyPageCount: 15, freePreviewPages: 3, appendixEntry: 16 })), [
    "cover", "page", "page", "page",
    "locked-pages", "appendix", "locked-appendix",
  ]);
});

test("talkCount 0과 undefined가 같은 길로 간다 — 「인자 없음」의 두 표기", () => {
  for (const base of [paid, free, { ...free, storyPageCount: 15, appendixEntry: 16 }]) {
    const before = JSON.stringify(buildStrip(base));
    assert.equal(JSON.stringify(buildStrip({ ...base, talkCount: 0 })), before, "talkCount: 0이 칸을 바꿨다");
    assert.equal(JSON.stringify(buildStrip({ ...base, talkCount: undefined })), before, "talkCount: undefined가 칸을 바꿨다");
  }
});

test("appendixEntry가 없으면 토론 칸도 안 생긴다 — 목적지 없는 칸 금지", () => {
  const cells = buildStrip({ ...talk, appendixEntry: undefined });
  assert.equal(cells.some((c) => c.kind === "talk"), false);
});

test("음수 talkCount는 0으로 떨어진다", () => {
  assert.equal(buildStrip({ ...talk, talkCount: -3 }).some((c) => c.kind === "talk"), false);
});

/* ── 현재 칸 ─────────────────────────────────────────────── */

test("결제자의 현재 쪽이 그 쪽의 칸을 가리킨다", () => {
  const cells = buildStrip(paid);
  assert.equal(activeCellIndex(cells, 0), 0); // 표지
  assert.equal(activeCellIndex(cells, 7), 7); // 표지1 + 7쪽
  assert.equal(activeCellIndex(cells, 23), 23); // 부록 3번째
});

test("미결제가 CTA 게이트 쪽(5)에 서면 접힌 잠금 칸이 현재 칸이 된다", () => {
  const cells = buildStrip(free);
  assert.equal(activeCellIndex(cells, 5), 5); // locked-pages 칸
  assert.equal(cells[5].kind, "locked-pages");
});

test("미결제가 무료 부록 칸(21)에 있으면 그 칸이 현재 칸이다 — 접힌 잠금 칸이 아니다", () => {
  const cells = buildStrip(free);
  assert.equal(cells[activeCellIndex(cells, 21)].kind, "appendix");
});

test("현재 쪽이 모든 칸보다 크면 마지막 page 칸에 머문다 — locked-appendix로 새지 않는다", () => {
  const cells = buildStrip(free);
  assert.equal(cells[activeCellIndex(cells, 999)].kind, "appendix");
});

test("음수·표지 이전은 표지 칸으로 떨어진다", () => {
  const cells = buildStrip(paid);
  assert.equal(activeCellIndex(cells, -3), 0);
});

/* ── 점프 목적지 ─────────────────────────────────────────── */

test("결제자는 요청한 쪽 그대로 간다", () => {
  assert.equal(resolveJumpTarget(17, 4, true), 17);
});

test("미결제가 잠긴 쪽을 요청하면 CTA 게이트로 접힌다", () => {
  assert.equal(resolveJumpTarget(17, 4, false), 5);
  assert.equal(resolveJumpTarget(5, 4, false), 5);
});

test("미결제도 무료 범위 안은 그대로 간다", () => {
  assert.equal(resolveJumpTarget(4, 4, false), 4);
  assert.equal(resolveJumpTarget(0, 4, false), 0);
});

/**
 * 🔴 잠긴 낱말놀이에 서 있을 때(2026-08-05 · 실측). 탭으로는 못 가지만 `다음`·스와이프로는
 *    도달한다 — 그때 스트립이 **슬롯 1**을 눌린 것으로 표시하면 위치가 거짓말이 된다.
 */
test("잠긴 낱말놀이 쪽에 서 있으면 접힌 잠금 칸이 현재 위치다", () => {
  const cells = buildStrip({
    storyPageCount: 15, freePreviewPages: 3, hasPaid: false,
    appendixCount: 5, appendixEntry: 16, freeAppendixSlots: 1,
  });
  const lockedIdx = cells.findIndex((c) => c.kind === "locked-appendix");
  assert.ok(lockedIdx > 0);
  assert.equal(activeCellIndex(cells, 16), cells.findIndex((c) => c.kind === "appendix")); // 무료 슬롯 1
  assert.equal(activeCellIndex(cells, 17), lockedIdx); // 잠긴 슬롯 2
  assert.equal(activeCellIndex(cells, 20), lockedIdx); // 잠긴 슬롯 5
});

test("본문에 서 있으면 접힌 낱말놀이 칸이 현재 위치가 되지 않는다 — 회귀 0", () => {
  const cells = buildStrip({
    storyPageCount: 15, freePreviewPages: 3, hasPaid: false,
    appendixCount: 5, appendixEntry: 16, freeAppendixSlots: 1,
  });
  assert.equal(activeCellIndex(cells, 0), 0);
  assert.equal(activeCellIndex(cells, 2), 2);
  assert.equal(activeCellIndex(cells, 4), cells.findIndex((c) => c.kind === "locked-pages"));
});
