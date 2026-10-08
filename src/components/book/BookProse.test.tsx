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
  const p = document.querySelector('p.text-left.break-keep');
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

test('대사 구간만 강조된다 (지문은 물들지 않는다)', () => {
  render(<TextPage page={{ number: 5, content: `"어?"\n커다란 곰이 자고 있었어요.` }} />);
  const dialogue = proseEl().querySelectorAll('[data-dialogue]');
  expect(dialogue).toHaveLength(1);
  expect(dialogue[0].textContent).toBe('"어?"');
  expect(screen.getByText(/커다란 곰이 자고 있었어요/).getAttribute('data-dialogue')).toBeNull();
});

test('본문 텍스트는 저작본 그대로 — 줄로 쪼개도 글자가 새거나 붙지 않는다', () => {
  render(<TextPage page={PAGE} />);
  expect(proseEl().textContent).toBe(PAGE.content.split('\n').join(''));
});

test('드롭캡은 없다 — 왼쪽 정렬이 됐어도 재도입은 별도 결정이다', () => {
  render(<TextPage page={PAGE} />);
  expect(document.querySelector('.drop-cap')).toBeNull();
});

/**
 * 정렬·크기 가드 [편집장 결정 2026-08-14 · DESIGN.md §2].
 *
 * 두 화면이 **같은 정렬**을 쓰는 것이 이 가드의 본체다. 종전 가운데 정렬을 데스크톱만
 * 왼쪽으로 바꾸자는 안이 있었고 기각됐다 — 한 줄 수용량이 두 화면 비슷해서 조판 규칙을
 * 두 벌로 가를 근거가 없다. 한쪽만 되돌리면 여기서 잡힌다.
 */
test('두 화면 모두 왼쪽 정렬 — 가운데로 되돌리거나 한쪽만 바꾸면 잡힌다', () => {
  render(<TextPage page={PAGE} />);
  expect(proseEl().className).toContain('text-left');
  expect(proseEl().className).not.toContain('text-center');
  cleanup();

  render(<SpreadPage page={PAGE} />);
  expect(proseEl().className).toContain('text-left');
  expect(proseEl().className).not.toContain('text-center');
});

/**
 * 크기 가드 [편집장 결정 2026-09-03 · D7 + N1].
 *
 * 🔴 **클래스가 아니라 인라인 스타일이다.** 데스크톱 조판이 리프 폭에 비례하기 때문에
 *    (`bookTypeScale.ts`) `text-[26px]` 같은 고정 클래스로는 표현할 수 없다.
 *    비례로 바꾼 이유: 리프가 창 크기에 따라 576~336px로 움직이는데 글자를 고정하면
 *    작은 창에서 글이 넘쳐 **스크롤이 생긴다**(리프 508에서 2.71%, 440에서 24.2% 실측).
 *    편집장 요구는 「데스크톱에는 스크롤이 절대 없어야 한다」였다.
 */
test('데스크톱 본문 크기는 리프 폭에 비례한다 — 고정 px로 되돌리면 작은 창에서 넘친다', () => {
  render(<TextPage page={PAGE} leafPx={576} />);
  expect(proseEl().style.fontSize).toBe('24px');
  cleanup();

  render(<TextPage page={PAGE} leafPx={432} />);
  expect(proseEl().style.fontSize).toBe('18px');   // 432 × 24/576
  cleanup();

  /* 영어는 줄이 1.7배 길어 한 단계 작다(중앙값 33자 vs 19자) */
  render(<TextPage page={PAGE} leafPx={576} language="en" />);
  expect(proseEl().style.fontSize).toBe('22px');
});

test('leafPx를 안 넘긴 호출부도 기준값(576)으로 렌더된다 — 0px로 사라지지 않는다', () => {
  render(<TextPage page={PAGE} />);
  expect(proseEl().style.fontSize).toBe('24px');
});

/**
 * 🔴 **폰 삽화는 정사각이다** [편집장 판정 2026-09-04].
 *    판정 원문: 「모바일에서는 크게보기에도 스크롤이 있더라도 사진이 1:1 사진 규격이여야 해」.
 *    하루 전(2026-09-03) 글 자리를 벌려고 `aspect-[4/3]`으로 낮췄었는데, 그 대가가
 *    **삽화의 25%**였다(원본이 1:1이라 `object-cover`가 위아래를 12.5%씩 잘랐다).
 *    다시 4:3으로 낮추려는 시도가 여기서 잡힌다 — 되돌리려면 편집장 판정이 먼저다.
 */
test('폰 삽화 틀은 1:1 — 잘라서 글 자리를 벌지 않는다', () => {
  const { container } = render(<SpreadPage page={PAGE} />);
  const frame = container.querySelector('[class*="aspect-"]')!;
  expect(frame.className).toContain('aspect-square');
  expect(frame.className).not.toContain('aspect-[4/3]');
});

/**
 * 「더 있어요」 꺾쇠의 기준면은 **글 칸**이지 쪽 전체가 아니다 [2026-09-04 수정].
 * 바깥 상자에 걸면 쪽번호 줄까지 포함돼 꺾쇠가 `5 / 10`을 덮는다(실기 캡처로 확인).
 */
test('넘침 신호는 글 칸 안에 산다 — 쪽번호를 덮지 않는다', () => {
  const { container } = render(<SpreadPage page={PAGE} />);
  const scroller = container.querySelector('div.overflow-y-auto')!;
  const anchor = scroller.parentElement!;
  expect(anchor.className).toContain('relative');
  // 그 기준면 안에 쪽번호가 있으면 안 된다
  expect(anchor.textContent).not.toMatch(/\/\s*\d+\s*$/);
});

test('모바일 본문 크기는 고정 — 한국어 17px · 영어 16px', () => {
  render(<SpreadPage page={PAGE} />);
  expect(proseEl().style.fontSize).toBe('17px');
  cleanup();

  render(<SpreadPage page={PAGE} language="en" />);
  expect(proseEl().style.fontSize).toBe('16px');
});

/**
 * 대사는 **색 + 굵기** 두 축으로 구분한다 [편집장 결정 2026-09-03 · 종전 «색 + 이탤릭» 철회].
 *
 * 왜 뒤집혔나 — 기울기가 한글에도 라틴(Quicksand)에도 **실린 자형이 없어 브라우저가 비틀어
 * 만든 가짜**였다. BDA Dyslexia Style Guide: "Avoid underlining and italics. Both of these
 * functions can make words appear as if they are running into each other. **Use bold if you
 * need to emphasise words.**" 종전 주석이 「되돌릴 근거는 실기기 육안 판정뿐」이라 예고해
 * 뒀고, 편집장이 44px 확대 견본을 보고 판정했다.
 *
 * ⚠️ 한글 굵기도 여전히 합성이다(Gowun Dodum 400 한 벌). **그 사실을 알고 고른 값**이므로
 *    「합성이라서」를 근거로 되돌리지 말 것(N3 ①). 라틴은 진짜 700을 받는다 —
 *    `fontFamily.book`의 Newsreader + `index.html`의 600·700 웨이트가 한 쌍이다.
 */
test('대사는 굵기만 — 색도 기울기도 없다 [편집장 2026-09-04]', () => {
  render(<TextPage page={{ number: 5, content: `"어?"\n커다란 곰이 자고 있었어요.` }} />);
  const dialogue = proseEl().querySelector('[data-dialogue]')!;
  expect(dialogue.className).toContain('font-bold');
  expect(dialogue.className).not.toContain('italic');
  /* 🔴 색을 다시 입히지 말 것 — 「quote 검정색으로, 볼드는 유지」가 그 판정이다.
     잉크는 지문(foreground/90)보다 진한 `text-foreground` 하나만 쓴다. */
  expect(dialogue.className).not.toContain('text-book-dialogue');
  expect(dialogue.className).toContain('text-foreground');
});

test('대사는 지문과 **다른 글꼴**(손글씨) [편집장 2026-10-09 C안]', () => {
  render(<TextPage page={{ number: 5, content: `"어?"\n커다란 곰이 자고 있었어요.` }} />);
  expect(proseEl().querySelector('[data-dialogue]')!.className).toContain('font-dialogue');
  expect(screen.getByText(/커다란 곰이 자고 있었어요/).className).not.toContain('font-dialogue');
});

/**
 * 왼끝 앵커 가드 [2026-09-03 · D2].
 *
 * `text-left`만으로는 부족했다 — 바깥 상자가 `justify-center`(가로 flex)면 이 `<p>`가
 * «그 쪽에서 가장 긴 줄»의 폭으로 줄어들어 가운데 놓이고, 쪽마다 최장 줄이 달라 왼끝이
 * 매번 다른 자리에 섰다(같은 상자에서 0/75/96/177px 이동 — 브라우저 실측).
 * 그래서 정렬 클래스뿐 아니라 **폭이 상자를 채우는지**까지 잠근다.
 */
test('데스크톱 글 블록이 상자 폭을 채운다 — 가운데로 줄어들면 왼끝이 쪽마다 움직인다', () => {
  render(<TextPage page={PAGE} leafPx={576} />);
  expect(proseEl().className).toContain('w-full');
  const box = proseEl().parentElement!;
  expect(box.className).not.toContain('justify-center');
  expect(box.className).toContain('flex-col');
});

test('지문은 기울지 않는다 — 기울기가 줄 전체로 번지지 않는다', () => {
  render(<TextPage page={{ number: 5, content: `"어?" 커다란 곰이 자고 있었어요.` }} />);
  const plain = screen.getByText(/커다란 곰이 자고 있었어요/);
  expect(plain.className).not.toContain('italic');
});

test('줄바꿈이 없는 옛 본문도 안전하다 — 1블록으로 기존과 동일하게 렌더', () => {
  const legacy = '지호는 숲으로 갔어요. 그리고 다람쥐를 만났지요.';
  render(<TextPage page={{ number: 2, content: legacy }} />);
  const blocks = proseEl().querySelectorAll(':scope > span.block');
  expect(blocks).toHaveLength(1);
  expect(blocks[0].textContent).toBe(legacy);
});

/**
 * [조판 2026-09-21] 단 폭을 넘는 줄은 화면이 **우리가 고른 자리**에서 접는다(`bookTypeset.ts`).
 * 여기서 고정하는 두 가지는 독립 검수가 실물에서 잡아낸 결함이다:
 *   ① 접힌 조각 사이에 **여백을 주지 않는다** — 0.28em은 «저작된 호흡»의 표지라서,
 *      강제로 접힌 줄에 그 여백이 붙으면 한 호흡이 두 호흡으로 읽힌다.
 *   ② 접는 자리의 **공백을 잃지 않는다** — 화면엔 줄바꿈으로 보여도 textContent(복사·스크린리더·
 *      브라우저 찾기)에서 「달려가바람에」처럼 낱말이 붙어 버렸다.
 */
const LONG = {
  number: 5,
  content: '아기 오리가 뒤뚱뒤뚱 달려가 바람에 떨어진 이름표를 콕 물어 왔어요!\n둘은 마주 보고 웃었어요.',
};

test('단 폭을 넘는 줄은 접히되 — 조각 사이엔 여백이 없다 (저작 줄 사이에만 있다)', () => {
  render(<TextPage page={LONG} />);
  const blocks = [...proseEl().querySelectorAll(':scope > span.block')];
  expect(blocks).toHaveLength(3); // 긴 줄이 둘로 + 짧은 줄 하나
  expect(blocks[0].className).not.toContain('mt-');          // 첫 줄
  expect(blocks[1].className).not.toContain('mt-');          // 강제로 접힌 조각 — 같은 호흡
  expect(blocks[2].className).toContain('mt-[0.28em]');      // 저작된 다음 줄 — 새 호흡
});

test('접어도 글자가 붙지 않는다 — textContent가 공백까지 원문 그대로다', () => {
  render(<TextPage page={LONG} />);
  expect(proseEl().textContent).toBe(LONG.content.split('\n').join(''));
  expect(proseEl().textContent).toContain('달려가 바람에'); // 붙으면 「달려가바람에」
});
