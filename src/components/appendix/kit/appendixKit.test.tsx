import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildAppendixLeaves } from '../appendixPages';
import { resetAppendixProgress } from '@/lib/appendix/appendixBus';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';

/**
 * 🔴 **부록 부품 계약** — 편집장 지시 2026-08-15 "이걸 우리가 삽질을 계속하니까 어떻게
 *    시스템적으로 개선할지 알려줘".
 *
 * 지난 30일 부록 커밋 159건 중 재작업이 37건이었다. 개별 실수가 아니라 구조였다:
 *   ① 스피커를 세 파일이 각자 그려서, 후광을 붙였을 때 슬롯 3만 못 받았다.
 *   ② 층 순서가 문서 어디에도 없어서, 치수마다 다른 순서가 코드에 박혔다
 *      (`ListenAndFind` 507행 위 · 726행 아래 · `SyllableStack` 122행 위 · 318행 아래).
 *   ③ 상자 밖 장식이 `overflow-y-auto`에 잘리는 사고가 세 번 났다.
 *
 * 이 파일은 그 셋이 **조용히 되돌아가는 것**을 막는다. 런타임 계약(순서·클리어런스)과
 * 소스 게이트(단일 원본)를 같이 둔다 — 순서는 렌더해야 보이고, 단일 원본은 새 파일이
 * 생기는 순간 깨지므로 소스를 훑어야 잡힌다.
 */

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: [...word], onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '가나'), W('b', '나다'), W('c', '다라'), W('d', '라마'), W('e', '마바')];
const SET: AppendixWordSet = { distinctive: WORDS.slice(0, 3), universal: WORDS.slice(3), all: WORDS };

/** 실측 분포(`pageSize.ts`): 576 데스크탑 · 371 세로 폰 · 304 좁은 폰 · 264 가로 폰. */
const SIDES = [
  { name: '데스크탑 576', pageSide: 576, mobileSpread: false },
  { name: '세로 폰 371', pageSide: 371, mobileSpread: true },
  { name: '좁은 폰 304', pageSide: 304, mobileSpread: true },
  { name: '가로 폰 264', pageSide: 264, mobileSpread: true },
] as const;

afterEach(() => { cleanup(); resetAppendixProgress(); });

function renderLeaves(pageSide: number, mobileSpread: boolean) {
  return render(<>{buildAppendixLeaves({
    wordSet: SET, authorName: '지우', mobileSpread, pageSide,
    hasPaid: true, onPayClick: () => {},
  })}</>);
}

/** DOM 순서 — a가 b보다 앞이면 참. */
function precedes(a: Element, b: Element): boolean {
  return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/*
 * ─────────────────────────────────────────────────────────────
 * ① 순서 계약 — 도구 → 판 → 선반
 * ─────────────────────────────────────────────────────────────
 */

test.each(SIDES)('$name: 모든 활동에서 선반이 판보다 **뒤**에 온다 — 도구 → 판 → 선반', ({ pageSide, mobileSpread }) => {
  const { container } = renderLeaves(pageSide, mobileSpread);
  const boards = [...container.querySelectorAll('[data-testid="activity-board"]')];
  expect(boards.length).toBeGreaterThan(0);

  for (const board of boards) {
    const play = board.querySelector('[data-testid="activity-play"]');
    expect(play, '판 층이 없다').toBeTruthy();
    const shelf = board.querySelector('[data-testid="activity-shelf"]');
    if (shelf) {
      expect(precedes(play!, shelf), '선반이 판보다 앞에 섰다 — 편집장 지시(카드 아래)를 어긴다').toBe(true);
    }
    /*
     * ⚠️ 계약은 **도구 층**의 자리이지 "스피커가 있는 모든 곳"이 아니다.
     *    슬롯 3의 넓은 페이지는 스피커가 **판 안**(빈칸 줄 오른쪽)에 선다 — `CueButton
     *    variant="inline"`이고, 그때 도구 층은 비어 있다(층이 비는 것은 정상 케이스).
     *    이 구분을 안 하면 정상 배치를 계약 위반으로 잡는다(2026-08-15에 실제로 잡았다).
     */
    const toolCue = [...board.querySelectorAll('[data-testid="speak"]')]
      .find((n) => !play!.contains(n));
    if (toolCue) {
      expect(precedes(toolCue, play!), '도구 층이 판보다 뒤에 섰다').toBe(true);
    }
  }
});

test.each(SIDES)('$name: 모은 낱말 줄이 보기 카드보다 앞에 서지 않는다', ({ pageSide, mobileSpread }) => {
  const { container } = renderLeaves(pageSide, mobileSpread);
  for (const board of container.querySelectorAll('[data-testid="activity-board"]')) {
    const shelf = board.querySelector('[data-testid="collected-words"]');
    const firstCard = board.querySelector('[data-testid="choice-card"]');
    if (shelf && firstCard) {
      expect(precedes(firstCard, shelf), '선반이 카드 위에 있다 — 치수별 순서 분기가 되살아났다').toBe(true);
    }
  }
});

/*
 * ─────────────────────────────────────────────────────────────
 * ② 클리어런스 계약 — 상자 밖 장식이 스크롤 상자에 안 잘린다
 * ─────────────────────────────────────────────────────────────
 */

test.each(SIDES)('$name: 주인공 스피커 위에 후광 여유가 실제로 깔려 있다', ({ pageSide, mobileSpread }) => {
  const { container } = renderLeaves(pageSide, mobileSpread);
  const cues = [...container.querySelectorAll('[data-testid="speak"]')];
  expect(cues.length).toBeGreaterThan(0);

  for (const cue of cues) {
    // `inline`(보상 다시 듣기)은 컨테이너 위 가장자리에 안 닿아 여유가 필요 없다.
    const wrapper = cue.parentElement;
    if (!wrapper?.style.paddingTop) continue;
    expect(parseFloat(wrapper.style.paddingTop),
      '후광 여유가 0이다 — 위가 잘린다(같은 사고 3회: fc484835 · 8a1981d2 · #1218)').toBeGreaterThan(0);
  }
});

test('아직 안 누른 슬롯의 스피커는 후광을 달고 있다 — 슬롯 3도 예외가 아니다', () => {
  const { container } = renderLeaves(576, false);
  const boards = [...container.querySelectorAll('[data-testid="activity-board"]')];
  /* 후광이 붙은 스피커 수 = 아직 안 누른 주인공 스피커 수. 슬롯 3이 빠지면 이 수가 준다 —
     2026-08-15에 실제로 그렇게 빠져 있었고 편집장이 "여긴 음성 클릭해야 한다는 게 안 보이고"로 잡았다. */
  const cued = boards.filter((b) => b.querySelector('[data-testid="cue-glow"]'));
  const withCue = boards.filter((b) => b.querySelector('[data-testid="speak"]'));
  expect(cued.length).toBe(withCue.length);
  expect(cued.length).toBeGreaterThanOrEqual(3); // 슬롯 1·2·3
});

/*
 * ─────────────────────────────────────────────────────────────
 * ③ 단일 원본 게이트 — 새 활동이 제 부품을 손으로 그리는 것을 막는다
 * ─────────────────────────────────────────────────────────────
 */

const ROOT = 'src/components/appendix';

/** 부록 컴포넌트 전수(하위 폴더 포함) — 테스트는 금지어를 문자열로 들고 있어야 하므로 뺀다. */
function appendixComponents(dir = ROOT): Array<{ path: string; text: string }> {
  const out: Array<{ path: string; text: string }> = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) { out.push(...appendixComponents(path)); continue; }
    if (!/\.tsx?$/.test(entry.name) || entry.name.includes('.test.')) continue;
    out.push({ path, text: readFileSync(path, 'utf8') });
  }
  return out;
}

function codeOnly(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
}

test('스피커 아이콘은 CueButton 하나만 그린다 — 손으로 그리면 후광·포인터 격리를 못 받는다', () => {
  for (const { path, text } of appendixComponents()) {
    if (path.endsWith(join('kit', 'CueButton.tsx'))) continue;
    expect(codeOnly(text), `${path}: Volume2를 직접 그린다 — CueButton을 쓸 것`).not.toContain('Volume2');
  }
});

test('후광은 CueButton 하나에만 산다 — 두 곳에 있으면 한쪽만 고치는 사고가 난다', () => {
  for (const { path, text } of appendixComponents()) {
    if (path.endsWith(join('kit', 'CueButton.tsx'))) continue;
    expect(codeOnly(text), `${path}: ww-cue-glow가 두 번째 자리에 생겼다`).not.toContain('ww-cue-glow');
  }
});

/**
 * 활동은 층 순서를 스스로 못 정한다 — `ActivityBoard`를 지나야 한다.
 *
 * ⚠️ 잠금 카드(`AppendixLockedCard`)·지도·무대는 활동이 아니라 **안내 화면**이라 대상이 아니다.
 */
test('활동 컴포넌트는 전부 ActivityBoard를 지난다', () => {
  const ACTIVITIES = ['ListenAndFind.tsx', 'SyllableStack.tsx', 'ParentTalkCard.tsx'];
  for (const name of ACTIVITIES) {
    const text = readFileSync(join(ROOT, name), 'utf8');
    expect(codeOnly(text), `${name}: 층 순서를 스스로 정하고 있다`).toContain('<ActivityBoard');
  }
});
