import { test, expect, afterEach } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';
import { DemoLangSwitch } from './DemoLangSwitch';
import { SelectableTile } from './SelectableTile';
import { PRIMARY } from './button';

afterEach(() => cleanup());

/**
 * **언어를 고르는 자리는 셋이고, 셋이 같은 면이어야 한다** (편집장 결정 2026-09-20 · 2-A).
 *
 * 챗 시연·부록 시연(`DemoLangSwitch` 한 컴포넌트) + 만들기 폼의 언어 칩
 * (`SelectableTile selectedTone="brand"`). 상단바 CTA와 같은 코랄 그라데이션이다.
 *
 * ## 왜 테스트로 잠그나
 * 이 면은 **문자열 상수를 import해서 쓰는 관계**라 눈으로는 안 보인다. `PRIMARY`를 손으로
 * 베껴 칠하거나 `bg-primary` 단색으로 되돌리면 화면을 열기 전까지 아무도 모르고,
 * 열어 봐도 "코랄이네" 하고 지나간다 — `button.test.tsx`가 1계층 면을 잠근 것과 같은 사유다.
 */
const cls = (el: Element | null) => el?.getAttribute('class') ?? '';

test('시연 스위치 — 켜진 칸이 상단바 CTA와 같은 그라데이션 면이다', () => {
  render(<DemoLangSwitch lang="ko" onSwitch={() => {}} ariaLabel="시연 언어" />);
  const on = cls(screen.getByRole('button', { name: '한국어' }));

  expect(on).toContain('bg-gradient-to-r');
  expect(on).toContain('from-hero-from');
  expect(on).toContain('to-hero-to');
  // 단색 코랄로 되돌아가지 않는다(2026-09-05~09-20 사이의 종전 면).
  expect(on.split(/\s+/)).not.toContain('bg-primary');
});

test('시연 스위치 — 꺼진 칸은 면이 없다. 상태는 «면»이 말한다', () => {
  render(<DemoLangSwitch lang="ko" onSwitch={() => {}} ariaLabel="시연 언어" />);
  const off = cls(screen.getByRole('button', { name: 'English' })).split(/\s+/);

  expect(off.filter((c) => /^bg-/.test(c))).toEqual([]); // hover:bg-*는 허용
  expect(off).not.toContain('bg-gradient-to-r');
});

/**
 * 🔴 **굵기는 두 칸이 같아야 한다.** `PRIMARY`가 `font-extrabold`를 들고 오는데 그대로 두면
 * 켜진 칸만 굵어져 글자 폭이 변하고, 이 스위치는 **12초마다 저절로 넘어가므로** 그 폭 변화가
 * 무한 반복되는 움찔거림이 된다. `DemoLangSwitch`가 PRIMARY 뒤에 `font-bold`를 다시 적어
 * 막는데, twMerge의 «뒤가 이긴다»에 기대는 마감이라 순서가 뒤집히면 조용히 깨진다.
 */
test('시연 스위치 — 켜져도 굵기가 안 변한다(폭이 움찔거리지 않는다)', () => {
  render(<DemoLangSwitch lang="ko" onSwitch={() => {}} ariaLabel="시연 언어" />);
  const on = cls(screen.getByRole('button', { name: '한국어' })).split(/\s+/);
  const off = cls(screen.getByRole('button', { name: 'English' })).split(/\s+/);

  const weight = (c: string[]) => c.filter((x) => /^font-(?!sans|serif|mono)/.test(x));
  expect(weight(on)).toEqual(['font-bold']);
  expect(weight(on)).toEqual(weight(off));
});

/**
 * ⚠️ PRIMARY **전부**가 살아남는지 묻지 않는다 — 글로우(`shadow-[0_6px_16px…]`)는 일부러
 *    `shadow-sm`으로 덮이기 때문이다(상단바 `NAV_CTA`와 같은 처방). 면과 잉크만 계약이다.
 */
const FACE = ['bg-gradient-to-r', 'from-hero-from', 'to-hero-to', 'text-hero-ink'];

test('언어 칩 — brand는 시연 스위치와 같은 면을 쓴다', () => {
  const { container } = render(
    <SelectableTile layout="chip" selected onClick={() => {}} label="한국어" selectedTone="brand" />,
  );
  const chip = cls(container.querySelector('button'));

  for (const c of FACE) expect(chip).toContain(c);
  expect(FACE.every((c) => PRIMARY.includes(c))).toBe(true); // 면의 출처가 PRIMARY임을 함께 잠근다
  expect(chip).toContain('shadow-sm');
  expect(chip).not.toContain('0_6px_16px'); // 글로우는 낮춘 채로 남아야 한다
});

/**
 * **다른 타일은 한 픽셀도 안 바뀐다.** `selectedTone`은 opt-in이고, 기본값이 흔들리면
 * 종류·시그니처·색·테마 그리드 수십 칸이 한꺼번에 코랄로 칠해진다 — 위계가 사라지는 회귀다.
 */
test('언어 칩 — 기본값(wash)은 종전 워시 그대로다', () => {
  const { container } = render(
    <SelectableTile layout="chip" selected onClick={() => {}} label="토끼" />,
  );
  const chip = cls(container.querySelector('button'));

  expect(chip).toContain('ring-primary/30');
  expect(chip).not.toContain('from-hero-from');
});
