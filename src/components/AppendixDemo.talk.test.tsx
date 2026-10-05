/**
 * AppendixDemo.talk.test.tsx — Task 10·16·18: 랜딩 시연의 `VITE_BOOK_TALK` ON 경로.
 * ON 한국어 바퀴 = **속마음 질문 2비트 + 낱말놀이 2비트**(스펙 §13.1 — 순서 역전).
 *
 * `AppendixDemo.test.tsx`(기존 파일, **이 작업에서 한 글자도 안 바꿨다**)는 플래그를 전혀
 * 몰랐다 — jsdom 렌더는 ambient env의 `VITE_BOOK_TALK`를 그대로 물려받는데, 로컬/CI 둘 다
 * 기본 OFF라 그 파일은 **OFF 경로를 가만히 증명한다**(바이트까지 같은 `DEMO_BEATS` 제목·
 * 타이밍·언어 교대가 전부 그대로 통과하는 것 자체가 "OFF는 오늘과 다르지 않다"는 증거다).
 *
 * 이 파일은 ON 경로 전담이다. `ProductInfo.backMatterTail.test.tsx`와 같은 패턴 —
 * `vi.doMock("@/lib/bookTalkFlag", …)` + `vi.resetModules()` + 동적 import로 플래그를
 * ON에 고정해 실제로 렌더한다.
 */
import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, type RenderResult } from '@testing-library/react';
import { act } from 'react';
import { TALK_LABEL } from '@/lib/backMatterCopy';
import { DEMO_BEATS, DEMO_WORD, DEMO_WORD_MIXED } from '@/lib/appendixDemoBeats';
import { DEMO_BEATS_EN } from '@/lib/appendixDemoBeats.en';
import { sampleBookById } from '@/lib/sampleBooks';
import { resolveTalkBook } from '@/lib/talk/resolveTalkBook';
import { fillHero } from '@/lib/talk/fillHero';
import { bookQuoteFor, clozeFor } from '@/lib/appendix/bookQuote';

/** React 18+ act 경고 끄기 — `AppendixDemo.test.tsx`와 같은 이유(브라우저 API가 아니라 테스트 플래그). */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** `AppendixDemo.test.tsx`와 같은 값 — 거기서 바뀌면 여기도 깨져서 알게 된다. */
const BEAT_MS = 2400;
const LAST_BEAT_MS = 4800;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.doUnmock('@/lib/bookTalkFlag');
  vi.resetModules();
});

/** ON으로 고정해 `AppendixDemo`를 새로 import하고 렌더한다. */
async function renderOn(): Promise<RenderResult> {
  vi.doMock('@/lib/bookTalkFlag', () => ({ isBookTalkEnabled: () => true }));
  const { AppendixDemo } = await import('./AppendixDemo');
  return render(<AppendixDemo />);
}

function openTitle(container: HTMLElement): string {
  const heads = [...container.querySelectorAll('h3')].map((h) => h.textContent ?? '');
  if (heads.length === 0) throw new Error('쪽 머리글을 찾지 못했다 — 시연 구조가 바뀌었다');
  const [first] = heads;
  for (const h of heads) expect(h).toBe(first);
  return first;
}

function railButtons(container: HTMLElement): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('ol button')];
}

function advanceOneBeat(isLast: boolean) {
  act(() => { vi.advanceTimersByTime(isLast ? LAST_BEAT_MS : BEAT_MS); });
}

/**
 * 시연이 세우는 책 — **방문자가 실제로 여는 샘플북**(Task 17). 테스트도 컴포넌트와 **같은 길**로
 * 찾는다(배열 자리 금지): 샘플북 id → `resolveTalkBook`(산문·인용문 대조).
 */
const DEMO_SAMPLE = sampleBookById('magic-s3B')!;
const DEMO_TALK_BOOK = resolveTalkBook(DEMO_SAMPLE)!;
const TALK_ITEMS = DEMO_TALK_BOOK.items;
/**
 * ON 바퀴의 제목 넷 — **앞 둘이 속마음 질문**(두 쪽 같은 이름 · §12), 뒤 둘이 종전 낱말놀이
 * 비트다(§13.1 순서 역전 — 책과 같은 순서).
 */
const ON_TITLES = [TALK_LABEL, TALK_LABEL, DEMO_BEATS[0].title, DEMO_BEATS[1].title];
/**
 * ②(내 마음)의 첫 질문 — **저작에서 읽는다.** 여기 리터럴로 타이핑하면 그게 복제고, 질문
 * 문구가 바뀔 때(규칙 B · 편집장 2026-10-02) 테스트만 조용히 옛 문구를 지킨다.
 */
const ASK_SELF = fillHero(
  TALK_ITEMS[1].ask[0].map((p) => (typeof p === 'string' ? p : p.q)).join(''),
  DEMO_SAMPLE.heroName,
);

/**
 * 🔴 **시연의 책 = 랜딩이 열어 주는 책**(Task 17 · 편집장 2026-10-01). 종전 시연은 기준형
 *    (마법 숲/A)을 썼는데 그 책은 샘플 표지 셋에 없어, 「증거」 섹션이 방문자가 본 적 없는
 *    책을 증거로 내밀고 있었다. 이 테스트가 그 둘이 다시 갈리는 것을 막는다.
 */
test('시연 책 = 샘플북 magic-s3B 「성 꼭대기의 아기 별」 — 배열 자리가 아니라 산문 대조로 찾는다', () => {
  expect(DEMO_SAMPLE.title).toBe('성 꼭대기의 아기 별');
  expect(DEMO_SAMPLE.heroName).toBe('다인');
  expect(DEMO_TALK_BOOK.theme).toBe('magic');
  expect(DEMO_TALK_BOOK.background).toBe('하늘 사탕성');
  expect(DEMO_TALK_BOOK.branch).toBe('B');
  // 두 문항의 쪽 그림이 **그 샘플북의 쪽 파일**이어야 한다(경로를 지어내지 않는다).
  for (const it of TALK_ITEMS) {
    const page = DEMO_SAMPLE.pages.find((p) => p.number === it.scene.page);
    expect(page, `scene.page ${it.scene.page}가 샘플북에 없다`).toBeTruthy();
    expect(page!.imageUrl).toContain('/assets/sample-books/magic-s3B/');
  }
});

test('ON: 첫 바퀴 제목 넷 = 속마음 질문 · 속마음 질문 · 듣고 찾기 · 뜻 알기', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  expect(ON_TITLES).toEqual(['속마음 질문', '속마음 질문', '듣고 찾기', '뜻 알기']);
  // 은퇴한 종류별 배지(우리 책/속마음/함께)가 제목으로 서지 않는다.
  expect(ON_TITLES).not.toContain('우리 책');

  for (let i = 0; i < ON_TITLES.length; i++) {
    expect(openTitle(container)).toBe(ON_TITLES[i]);
    advanceOneBeat(i === ON_TITLES.length - 1);
  }
  // 한 바퀴 뒤 영어로 넘어간다 — 영어 바퀴는 ON이어도 낱말놀이 그대로(아래 별도 테스트가 더 깊이 본다)
  expect(openTitle(container)).toBe(DEMO_BEATS_EN[0].title);
});

/**
 * 🔴 **뒤 두 비트는 종전 낱말놀이 비트(듣고 찾기·뜻 알기) 그대로지만 — 보여주는 낱말은
 *    이 바퀴가 여는 책(`magic-s3B`)의 것이다.** 자리만 3·4로 밀렸다(§13.1). 활동 분기는
 * `pack.beats[index].slot`을 읽으므로, 섞인 묶음이 낱말놀이 비트의 슬롯 번호를 자리에 맞춰
 * 3·4로 바꿔 쓰면 「듣고 찾기」가 **글자 쌓기**로 그려진다(`slot === 3` 분기) — 이 테스트가 그
 * 함정을 잰다: 3비트는 보기 카드(목표 낱말), 4비트는 사전 gloss여야 한다.
 *
 * 🔴 **이미 한 번 두 책이 섞여 나간 사고**(검수 지적 2026-10-05) — 종전엔 이 자리에서
 *    `DEMO_WORD`(숲속 산책길 「폭신한」)를 검사했다. 그 테스트 자체가 버그를 보지 못하고
 *    지나가고 있었다 — 화면이 실제로 다른 책 낱말을 보여주는데 테스트가 그것을 "정상"이라고
 *    단언했기 때문이다. 지금은 `DEMO_WORD_MIXED`(「성 꼭대기의 아기 별」낱말)를 검사하고,
 *    옛 책의 낱말이 **전혀 안 나온다**는 것까지 함께 잠근다.
 */
test('ON: 뒤 두 비트는 종전 낱말놀이 자리 그대로 — 단 이 바퀴가 여는 책(magic-s3B)의 낱말·뜻이 선다', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  // 1·2비트는 속마음 질문 — 넘겨서 낱말놀이 두 장으로 간다.
  act(() => { vi.advanceTimersByTime(BEAT_MS); });
  act(() => { vi.advanceTimersByTime(BEAT_MS); });
  // 3비트(듣고 찾기) — 보기 카드에 이 책의 목표 낱말이 있다.
  expect(openTitle(container)).toBe(DEMO_BEATS[0].title);
  expect(container.textContent).toContain(DEMO_WORD_MIXED.word);
  act(() => { vi.advanceTimersByTime(BEAT_MS); });
  // 4비트(뜻 알기) — 이 책 낱말의 사전 gloss가 그대로 뜬다.
  expect(openTitle(container)).toBe(DEMO_BEATS[1].title);
  expect(container.textContent).toContain(DEMO_WORD_MIXED.gloss);
  // 🔴 회귀 잠금 — 숲속 산책길 책(DEMO_WORD)의 낱말·뜻은 이 바퀴 어디에도 없어야 한다.
  expect(container.textContent).not.toContain(DEMO_WORD.word);
  expect(container.textContent).not.toContain(DEMO_WORD.gloss);
});

/**
 * 🔴 쪽 캡션("내 책 N쪽")과 그 문장도 **이 책에서 직접 뽑는다**(`bookQuoteFor`+`clozeFor` —
 *    `AppendixDemo.tsx`의 `MIXED_QUOTE`와 같은 길). 리터럴로 다시 타이핑하면 그게 복제이고
 *    산문이 바뀌면 조용히 낡는다 — 그래서 이 테스트도 **같은 함수로 다시 구한 값**과 대조한다
 *    (그 함수 자체가 틀렸다면 이 테스트로는 못 잡는다 — 대신 `appendixDemoBeats.test.ts`가
 *    목표 낱말이 그 책 산문에 실제로 있다는 것을 사전·산문 양쪽으로 잠근다).
 */
test('ON: 뜻 알기 장의 책 문장·쪽수가 이 책(magic-s3B) 산문에서 뽑은 값과 같다', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  act(() => { vi.advanceTimersByTime(BEAT_MS); });
  act(() => { vi.advanceTimersByTime(BEAT_MS); });
  act(() => { vi.advanceTimersByTime(BEAT_MS); }); // 3비트(듣고 찾기) 지나서 4비트(뜻 알기)로
  expect(openTitle(container)).toBe(DEMO_BEATS[1].title);
  const quote = bookQuoteFor(DEMO_SAMPLE.pages, DEMO_WORD_MIXED.word)!;
  const cloze = clozeFor(quote, DEMO_WORD_MIXED.word)!;
  expect(container.textContent).toContain(`${cloze.before}${cloze.word}${cloze.after}`);
  expect(container.textContent).toContain(`내 책 ${cloze.page}쪽`);
});

test('ON: 말풍선 문구는 그 책의 items를 그대로 읽는다(복제 아님) — say·ask 둘 다', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  const buttons = railButtons(container);
  act(() => { buttons[0].click(); }); // 1번째 = 속마음 질문 ①(소원) — §13.1로 바퀴의 첫 장
  /* 저작에서 읽은 문장이 **그대로** 화면에 선다 — 리터럴을 여기 다시 타이핑하면 그게 복제다.
     `{주인공}` 자리는 그 샘플북의 주인공 이름으로 채워진다(시연이 여는 책과 같은 사람). */
  const wish = TALK_ITEMS[0];
  for (const ln of [...wish.say, ...wish.ask]) {
    const text = fillHero(ln.map((p) => (typeof p === 'string' ? p : p.q)).join(''), DEMO_SAMPLE.heroName);
    expect(container.textContent).toContain(text);
  }
  // 이름이 실제로 채워졌는지(토큰이 남아 있지 않은지) 따로 본다.
  expect(container.textContent).toContain(DEMO_SAMPLE.heroName);
  expect(container.textContent).not.toContain('{주인공');
});

test('ON: 레일을 누르면 그 장으로 건너뛴다 — 4비트(속마음 질문 2 + 낱말놀이 2) 전부 탐색 가능', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  const buttons = railButtons(container);
  expect(buttons).toHaveLength(ON_TITLES.length * 2); // 펼침 레이아웃 + 폰 레이아웃

  act(() => { buttons[1].click(); }); // 2번째 = 속마음 질문 ②(내 마음)
  expect(openTitle(container)).toBe(TALK_LABEL);
  expect(container.textContent).toContain(ASK_SELF);
  // 3·4번째는 낱말놀이 — 제목이 그 둘이어야 한다(자리와 활동이 어긋나지 않았다).
  act(() => { buttons[2].click(); });
  expect(openTitle(container)).toBe(DEMO_BEATS[0].title);
  act(() => { buttons[3].click(); });
  expect(openTitle(container)).toBe(DEMO_BEATS[1].title);
});

test('ON: 레일 버튼은 초점을 받지 않는다 — aria-hidden 시연 층 WCAG 4.1.2 규율은 ON에서도 유지', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  for (const b of railButtons(container)) expect(b.tabIndex).toBe(-1);
});

test('ON: 스크린리더 요약 제목은 「속마음 질문 2장 + 낱말놀이 2장」 — 책 뒤 순서 그대로', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  const h4 = container.querySelector('h4');
  expect(h4?.textContent).toBe(`책 뒤에 붙는 ${TALK_LABEL} 2장 + 낱말놀이 2장`);
  /* 🔴 **읽는 순서도 바퀴와 같다**(§13.1) — 질문 절이 낱말 절보다 **앞**에 있어야 한다.
     눈으로 보는 순서와 귀로 듣는 순서가 어긋나면 낭독 사용자만 다른 책을 읽는다. */
  const sr = container.querySelector('.sr-only')!.textContent ?? '';
  const askAt = sr.indexOf(ASK_SELF);
  const wordsAt = sr.indexOf('이 책 전용 낱말');
  expect(askAt, '질문 절이 요약에 없다').toBeGreaterThan(-1);
  expect(wordsAt, '낱말 절이 요약에 없다').toBeGreaterThan(-1);
  expect(askAt, '요약이 낱말 절부터 읽는다 — 바퀴 순서(속마음 질문 먼저)와 어긋난다').toBeLessThan(wordsAt);
  // 질문 두 줄도 요약에 실린다(질문 절 + 낱말 절, 두 절).
  expect(container.textContent).toContain(ASK_SELF);
  // 폐기된 이름(§11)은 렌더된 DOM 어디에도 없다 — 리터럴로 적지 않는다(소스 래칫이 훑는다).
  expect(container.textContent).not.toContain(['이야기', '나누기'].join(' '));
});

test('ON: 영어 바퀴는 손대지 않는다 — DEMO_BEATS_EN 제목·순서 그대로(한영 비대칭은 의도)', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  for (let i = 0; i < ON_TITLES.length; i++) advanceOneBeat(i === ON_TITLES.length - 1);
  // 지금 영어 첫 장이어야 한다
  DEMO_BEATS_EN.forEach((b, i) => {
    expect(openTitle(container)).toBe(b.title);
    advanceOneBeat(i === DEMO_BEATS_EN.length - 1);
  });
  // 다시 한국어 1비트로 돌아온다
  expect(openTitle(container)).toBe(ON_TITLES[0]);
});

/** 문항 수는 저작(2-튜플)에서 읽는다 — 시연이 제품보다 더/덜 보여주면 광고가 된다. */
test('ON: 속마음 질문 비트 수 = MAGIC_TALK[0].items 길이(2)', () => {
  expect(TALK_ITEMS).toHaveLength(2);
  expect(ON_TITLES.filter((t) => t === TALK_LABEL)).toHaveLength(TALK_ITEMS.length);
});
