/**
 * 검수판이 「후보 원문 ↔ 이번 인쇄본」을 짝지을 수 있는지 센다.
 *
 * 이 짝짓기가 깨지면 검수판의 칩이 **그림과 다른 카드**를 보여 준다 → 편집장의 「그림이 글과
 * 안 맞는다」가 진짜인지 판 탓인지 갈리지 않는다. 그래서 480쪽 전수를 계약으로 세운다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { alignLine, alignPage, buildReviewBook } from "./bookReviewAssemble.ts";
import { REVIEW_BOOKS } from "./bookReviewSpecs.ts";

test("한 줄 안의 토큰 값을 역산한다", () => {
  const fills = alignLine("{주인공:이는} %PLAY_ACT%.", "루미는 폴짝폴짝 뛰었어요.");
  assert.deepEqual(fills, [["{주인공:이는}", "루미는"], ["%PLAY_ACT%", "폴짝폴짝 뛰었어요"]]);
});

test("설명 안 되는 꼬리가 남으면 null (잘못 짝짓느니 비운다)", () => {
  assert.equal(alignLine("{주인공:이는} 웃었어요.", "루미는 웃었어요. 그리고 뛰었어요."), null);
});

test("한 토큰 줄이 여러 인쇄 줄로 펼쳐진다 (카드 조각의 줄바꿈)", () => {
  const { lines, ok } = alignPage(
    "%SOL1_ACT%\n“휴, 잡았다!”",
    "둘이서 끈을 꽉 잡았어요!\n댕댕이는 쿨쿨 잤지요.\n“휴, 잡았다!”",
  );
  assert.ok(ok);
  assert.equal(lines[0].fills[0][1], "둘이서 끈을 꽉 잡았어요!\n댕댕이는 쿨쿨 잤지요.");
  assert.equal(lines[1].dropped, false);
});

test("어긋난 탐색 줄은 실패가 아니라 dropped — 다른 선택을 한 아이에게는 인쇄된다", () => {
  const { lines, ok } = alignPage(
    "그때 달력이 눈에 띄었어요.\n{주인공:이는} %APPROACH_ACT%.\n별이 그려져 있었어요.",
    "그때 달력이 눈에 띄었어요.\n별이 그려져 있었어요.",
  );
  assert.ok(ok);
  assert.deepEqual(lines.map((l) => l.dropped), [false, true, false]);
});

test("48권 480쪽 전수 정렬 성립 — 실패 0", () => {
  const failed: string[] = [];
  let dropped = 0;
  for (const spec of REVIEW_BOOKS) {
    for (const page of buildReviewBook(spec).pages) {
      if (!page.alignOk) failed.push(`${spec.key} p${page.page}`);
      dropped += page.lines.filter((l) => l.dropped).length;
    }
  }
  assert.deepEqual(failed, [], `정렬 실패 ${failed.length}쪽`);
  assert.ok(dropped > 0, "드롭이 한 건도 안 잡히면 드롭 탐지가 죽은 것이다");
});

test("인쇄본에 미치환 토큰이 남지 않는다", () => {
  const leftovers: string[] = [];
  for (const spec of REVIEW_BOOKS) {
    for (const page of buildReviewBook(spec).pages) {
      for (const m of page.filled.matchAll(/%[A-Z0-9_]+%|\{주인공[^}]*\}|\{이름[^}]*\}/g)) {
        leftovers.push(`${spec.key} p${page.page}: ${m[0]}`);
      }
    }
  }
  assert.deepEqual(leftovers, []);
});
