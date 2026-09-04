import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLE_BOOKS, sampleBookById } from "./sampleBooks.ts";
import { STORYBOOK_PAGE_COUNT, COVER_SOURCE_PAGE } from "./storyConstants.ts";

// ── 이 파일이 잠그는 것 ────────────────────────────────────────────────
// 랜딩 팝업이 여는 샘플북 3권은 **생성물**이다(`scripts/gen_sample_book.ts`).
// 다시 만들 때 조용히 깨질 수 있는 것들을 여기서 붙잡는다 — 화면은 «빈 쪽»이나
// «%TOKEN%»을 그대로 그리고, 그 상태로도 아무 예외가 안 난다.

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, "..", "..", "public");

test("샘플북은 한국어 2권 + 영어 1권이다 (편집장 결정 2-A)", () => {
  assert.equal(SAMPLE_BOOKS.length, 3);
  assert.equal(SAMPLE_BOOKS.filter((b) => b.language === "ko").length, 2);
  assert.equal(SAMPLE_BOOKS.filter((b) => b.language === "en").length, 1);
});

test("각 권은 본문 계약 장수를 채운다", () => {
  for (const b of SAMPLE_BOOKS) {
    assert.equal(b.pages.length, STORYBOOK_PAGE_COUNT, `${b.id} 쪽수`);
    assert.deepEqual(
      b.pages.map((p) => p.number),
      Array.from({ length: STORYBOOK_PAGE_COUNT }, (_, i) => i + 1),
      `${b.id} 쪽번호가 1..${STORYBOOK_PAGE_COUNT} 연속이어야 한다`,
    );
  }
});

test("조립 토큰이 책에 인쇄되지 않는다", () => {
  // %SOL1_ACT% · {주인공:이는} 류가 남으면 그대로 지면에 찍힌다(조용한 실패).
  const leftover = /%[A-Z0-9_]+%|\{주인공[^}]*\}|\{이름[^}]*\}/;
  for (const b of SAMPLE_BOOKS) {
    for (const p of b.pages) {
      assert.ok(!leftover.test(p.content), `${b.id} p${p.number}: 미치환 토큰 — ${p.content.match(leftover)?.[0]}`);
    }
  }
});

test("영어 책은 한국어로 폴백하지 않았다", () => {
  const en = SAMPLE_BOOKS.filter((b) => b.language === "en");
  assert.ok(en.length > 0);
  for (const b of en) {
    for (const p of b.pages) {
      assert.ok(!/[가-힣]/.test(p.content), `${b.id} p${p.number}: 한글 잔존 — 산문 테이블이 한국어로 떨어졌다`);
    }
    assert.ok(!/[가-힣]/.test(b.title), `${b.id} 제목에 한글`);
  }
});

test("참조하는 그림 파일이 실제로 있다", () => {
  // 경로 오타·렌더 누락은 화면에서 «깨진 이미지»로만 드러난다 — 여기서 잡는다.
  for (const b of SAMPLE_BOOKS) {
    for (const url of [b.coverImageUrl, b.coverThumbUrl, ...b.pages.map((p) => p.imageUrl)]) {
      assert.ok(url.startsWith("/assets/sample-books/"), `${b.id}: 예상 밖 경로 ${url}`);
      assert.ok(existsSync(join(publicDir, url)), `${b.id}: 파일 없음 ${url}`);
    }
  }
});

test("표지는 COVER_SOURCE_PAGE 쪽 그림이다 (ADR-0045 · 편집장 2026-09-04로 1→3)", () => {
  // 🔴 상수를 베끼지 않는다 — 여기 3을 적어 두면 상수를 바꿔도 이 테스트만 조용히 거짓이 된다.
  for (const b of SAMPLE_BOOKS) {
    const src = b.pages.find((p) => p.number === COVER_SOURCE_PAGE);
    assert.ok(src, `${b.id}: ${COVER_SOURCE_PAGE}쪽이 없다`);
    assert.equal(b.coverImageUrl, src.imageUrl, `${b.id}: 표지가 ${COVER_SOURCE_PAGE}쪽과 다른 그림이다`);
  }
});

test("부록 낱말 선택에 필요한 입력이 비어 있지 않다", () => {
  // theme·background가 비면 `selectAppendixWords`가 null을 주고 **부록 4칸이 통째로 사라진다**.
  for (const b of SAMPLE_BOOKS) {
    assert.ok(b.theme.length > 0, `${b.id} theme`);
    assert.ok(b.background.length > 0, `${b.id} background`);
    assert.ok(b.branch === 0 || b.branch === 1, `${b.id} branch`);
  }
});

test("id로 찾을 수 있다", () => {
  for (const b of SAMPLE_BOOKS) assert.equal(sampleBookById(b.id)?.title, b.title);
  assert.equal(sampleBookById("없는-책"), undefined);
});
