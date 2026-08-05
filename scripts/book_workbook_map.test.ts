/**
 * book_workbook_map.test.ts — 책 워크북이 **엉뚱한 곳을 가리키지 않는다**는 보장.
 *
 * 챗 워크북의 workbook_map.test.ts와 같은 목적: 맵과 저작 원본이 어긋나면 편집장이 고친 문장이
 * 다른 자리에 들어가거나 조용히 사라진다. 여기서 세 가지를 못 박는다.
 *
 *   ① 전수     — 6테마 × 8권이 네 갈래 모두에 있다 (미저작이 조용히 빠지지 않는다)
 *   ② ref 실효 — 맵이 만든 경로가 AST로 실제 해석되고, 그 노드의 원문이 맵이 보여준 값과 같다
 *   ③ 본문 정합 — 후보 JSON(저작 원본) == companionBookProse(엔진이 읽는 생성물)
 *
 * ③이 깨지면 "엑셀에서 고쳤는데 책이 안 바뀐다"가 된다 — 생성기를 안 돌린 상태이거나
 * 누가 생성물을 손으로 고친 것이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";
import {
  THEMES, SOURCES, bodyRows, titleRows, coverRows, teaserRows, loadCandidate, booksOf,
} from "./book_workbook_map.ts";
import { findConstObject, resolveStringNode } from "./ts_string_edit.ts";
import { PAGE_COUNT_15 } from "../supabase/functions/_shared/pageMap15.ts";
import {
  introProseFor, playProseFor, bookBodyProseFor,
} from "../supabase/functions/_shared/prompts/companionBookProse.ts";

const BOOKS_PER_THEME = 8;   // 4시드 × 목표 A/B

test("① 전수 — 6테마 × 8권이 네 갈래 모두에 있다", () => {
  for (const theme of THEMES) {
    assert.equal(booksOf(theme).length, BOOKS_PER_THEME, `${theme} 권 수`);
    assert.equal(bodyRows(theme).length, BOOKS_PER_THEME * PAGE_COUNT_15, `${theme} 본문 행 수`);
    assert.equal(titleRows(theme).length, BOOKS_PER_THEME, `${theme} 제목 행 수`);
    assert.equal(coverRows(theme).length, BOOKS_PER_THEME, `${theme} 표지 행 수`);
    assert.equal(teaserRows(theme).length, BOOKS_PER_THEME, `${theme} 티저 행 수`);
    for (const r of titleRows(theme)) assert.equal(r.titles.length, 3, `${r.key} 제목 3개`);
  }
});

/** 파일 하나를 파싱해 ref → 원문을 확인한다. */
function assertRefs(path: string, constName: string, refs: Array<{ ref: string; expect: string; at: string }>): void {
  const src = readFileSync(path, "utf8");
  const sf = ts.createSourceFile(path, src, ts.ScriptTarget.Latest, true);
  const root = findConstObject(sf, constName);
  for (const { ref, expect, at } of refs) {
    let node;
    try {
      node = resolveStringNode(sf, root, ref);
    } catch (e) {
      assert.fail(`${at}: ref '${ref}' 해석 실패 — ${(e as Error).message}`);
    }
    assert.equal(node.text, expect, `${at}: ref '${ref}'가 다른 문자열을 가리킨다`);
  }
}

test("② ref 실효 — 제목 144개 경로가 팔레트의 그 문장을 정확히 가리킨다", () => {
  const refs = THEMES.flatMap((theme) =>
    titleRows(theme).flatMap((r) =>
      r.refs.map((ref, i) => ({ ref, expect: r.titles[i], at: `${r.key} 제목${i + 1}` })),
    ),
  );
  assert.equal(refs.length, THEMES.length * BOOKS_PER_THEME * 3);
  assertRefs(SOURCES.palette, "PALETTES_V2", refs);
});

test("② ref 실효 — 표지 곤경 48경로", () => {
  const refs = THEMES.flatMap((theme) =>
    coverRows(theme).map((r) => ({ ref: r.ref, expect: r.action, at: `${r.key} 표지` })),
  );
  assert.equal(refs.length, THEMES.length * BOOKS_PER_THEME);
  assertRefs(SOURCES.cover, "CRISIS", refs);
});

test("② ref 실효 — 티저 48경로", () => {
  const refs = THEMES.flatMap((theme) =>
    teaserRows(theme).map((r) => ({ ref: r.ref, expect: r.text, at: `${r.key} 티저` })),
  );
  assert.equal(refs.length, THEMES.length * BOOKS_PER_THEME);
  assertRefs(SOURCES.teaser, "TEASERS", refs);
});

test("③ 본문 정합 — 후보 JSON(저작 원본) == companionBookProse(생성물)", () => {
  let checked = 0;
  for (const theme of THEMES) {
    for (const b of booksOf(theme)) {
      const cand = loadCandidate(theme, b.seed, b.branch);
      assert.ok(cand, `${b.key}: 후보 JSON 없음`);
      assert.equal(cand!.pages.length, PAGE_COUNT_15, `${b.key}: 쪽 수`);

      const bg = cand!.background;
      const fromTable = [
        introProseFor(theme, bg, b.branch) ?? "",
        playProseFor(theme, bg, b.branch) ?? "",
        ...(bookBodyProseFor(theme, b.seed, b.branch) ?? []),
      ];
      assert.deepEqual(
        fromTable, cand!.pages,
        `${b.key}: 후보 JSON과 엔진 테이블이 다르다 — node scripts/gen_book_prose.ts 를 안 돌렸거나 생성물을 손으로 고쳤다`,
      );
      checked++;
    }
  }
  assert.equal(checked, THEMES.length * BOOKS_PER_THEME);
});
