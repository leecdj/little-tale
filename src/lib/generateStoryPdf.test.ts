import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pdfFileName, orderPagesForPdf, pdfDocumentProperties } from './generateStoryPdf.ts';

test('pdfFileName: 제목 + .pdf', () => {
  assert.equal(pdfFileName('별이의 모험'), '별이의 모험.pdf');
});

test('pdfFileName: 파일시스템 금지문자 → _', () => {
  assert.equal(pdfFileName('a/b:c*?'), 'a_b_c__.pdf');
});

test('pdfFileName: 빈/공백 제목 → fallback', () => {
  assert.equal(pdfFileName(''), '나의 동화책.pdf');
  assert.equal(pdfFileName('   '), '나의 동화책.pdf');
});

test('orderPagesForPdf: number 오름차순', () => {
  const pages = [
    { number: 3, content: 'c' },
    { number: 1, content: 'a' },
    { number: 2, content: 'b' },
  ];
  assert.deepEqual(orderPagesForPdf(pages).map((p) => p.number), [1, 2, 3]);
});

test('orderPagesForPdf: 원본 배열 불변', () => {
  const pages = [{ number: 2, content: 'b' }, { number: 1, content: 'a' }];
  orderPagesForPdf(pages);
  assert.equal(pages[0].number, 2); // 원본 그대로
});

test('orderPagesForPdf: 이미지 없는 페이지도 유지(텍스트만이라도)', () => {
  const pages = [{ number: 1, content: 'a' }, { number: 2, content: 'b', imageUrl: 'x' }];
  assert.equal(orderPagesForPdf(pages).length, 2);
});

// ─── AI 기본법(2026-01-22) 생성물 표시 — PRV-P0-003 ───────────────────
// 왜 테스트인가: 이 표시가 사라져도 PDF는 정상 생성되므로 회귀를 아무도 못 느낀다.
// 감사 근거: audits/2026-07-30-privacy.md PRV-P0-003 (refs §8-24)

test('pdfDocumentProperties: AI 생성물임이 기계판독 필드에 박힌다', () => {
  const p = pdfDocumentProperties('구름 위의 토끼');
  assert.match(p.subject, /AI-generated/);
  assert.match(p.keywords, /인공지능 생성물/);
});

test('pdfDocumentProperties: 제목이 실리고, 빈 제목은 fallback', () => {
  assert.equal(pdfDocumentProperties('구름 위의 토끼').title, '구름 위의 토끼');
  assert.equal(pdfDocumentProperties('   ').title, '나의 동화책');
});
