import { test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { TextPage, SpreadPage } from './BookPages';

/**
 * 책 본문 조판 회귀 가드 [2026-08-05 편집장 승인 · DESIGN.md §2 "책 본문 조판"].
 *
 * 여기서 고정하는 건 **저작본이 화면까지 살아서 도착하는가**다. 저작 산문은 한 줄 = 한 호흡으로
 * 쓰여 있는데(전수 720쪽·5,140줄) 렌더러가 통짜 `<p>` 하나였던 탓에 개행이 공백으로 접혀
 * 줄글이 됐던 것이 이 변경의 원인이다. 다시 한 덩어리로 합치면 이 테스트가 깨진다.
 *
 * 데스크톱(TextPage)·모바일(SpreadPage)을 **둘 다** 건다 — 예전에 드롭캡이 한쪽에만 있었듯
 * 조판이 화면별로 갈라지는 것이 이 파일의 재발 방지 대상이다.
 */
const PAGE = {
  number: 9,
  content: `드르렁.\n소리가 점점 커졌어요.\n"곰을 깨우지 않고 어떻게 지나가지?"\n가슴이 쿵쾅쿵쾅 뛰었답니다.`,
};

afterEach(cleanup);

/** 본문 문단 — 삽화 자리의 안내 문구(`그림이 잠깐 쉬어가고 있어요`)와 구분해서 잡는다 */
function proseEl(): HTMLElement {
  const p = document.querySelector('p.text-center.break-keep');
  if (!p) throw new Error('본문 문단을 못 찾았다');
  return p as HTMLElement;
}

test('데스크톱: 저작된 4줄이 4개의 블록으로 렌더된다 (한 덩어리로 접히지 않는다)', () => {
  render(<TextPage page={PAGE} />);
  const blocks = proseEl().querySelectorAll(':scope > span.block');
  expect(blocks).toHaveLength(4);
  expect(blocks[0].textContent).toBe('드르렁.');
});

test('모바일: 같은 규칙 — 화면별로 조판이 갈리지 않는다', () => {
  render(<SpreadPage page={PAGE} />);
  const blocks = proseEl().querySelectorAll(':scope > span.block');
  expect(blocks).toHaveLength(4);
  expect(blocks[2].textContent).toBe('"곰을 깨우지 않고 어떻게 지나가지?"');
});

test('대사 구간만 대사 색을 입는다 (지문은 물들지 않는다)', () => {
  render(<TextPage page={{ number: 5, content: `"어?"\n커다란 곰이 자고 있었어요.` }} />);
  const dialogue = proseEl().querySelectorAll('.text-book-dialogue');
  expect(dialogue).toHaveLength(1);
  expect(dialogue[0].textContent).toBe('"어?"');
  expect(screen.getByText(/커다란 곰이 자고 있었어요/).className).not.toContain('book-dialogue');
});

test('본문 텍스트는 저작본 그대로 — 줄로 쪼개도 글자가 새거나 붙지 않는다', () => {
  render(<TextPage page={PAGE} />);
  expect(proseEl().textContent).toBe(PAGE.content.split('\n').join(''));
});

test('드롭캡은 없다 — float:left가 가운데 정렬과 싸우던 결함(재도입 금지)', () => {
  render(<TextPage page={PAGE} />);
  expect(document.querySelector('.drop-cap')).toBeNull();
});

test('줄바꿈이 없는 옛 본문도 안전하다 — 1블록으로 기존과 동일하게 렌더', () => {
  const legacy = '지호는 숲으로 갔어요. 그리고 다람쥐를 만났지요.';
  render(<TextPage page={{ number: 2, content: legacy }} />);
  const blocks = proseEl().querySelectorAll(':scope > span.block');
  expect(blocks).toHaveLength(1);
  expect(blocks[0].textContent).toBe(legacy);
});
