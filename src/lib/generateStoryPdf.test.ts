import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pdfFileName, orderPagesForPdf } from './generateStoryPdf.ts';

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
