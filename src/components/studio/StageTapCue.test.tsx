import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { StageTapCue } from './StageTapCue';

/**
 * [살아 있는 무대] 「톡!」의 **행동** 가드 — ADR-0060.
 *
 * 계약 넷:
 *  ① 🔴 **한 탭 = 한 번 넘김.** 버튼에 제 핸들러를 달면 탭 컨테이너의 핸들러와 겹쳐
 *     `skipCurrent` 가 두 번 불리고, 두 번째가 **다음 버블을 통째로 완료**시킨다
 *     (아이가 한 줄을 못 보고 지나간다). 그래서 이 버튼은 **핸들러 없이 버블링만** 한다.
 *     ⚠️ 그 계약을 지키는 것은 아래 «①-가드»(소스 검사)다 — 렌더 테스트로는 못 잡는다.
 *  ② 키보드로도 같은 경로 — `<button>` 의 Enter/Space 가 내는 click 도 버블링된다.
 *  ③ 카드가 뜨면 사라지고 **초점도 안 받는다**(눌러도 아무 일 없는 버튼을 남기지 않는다).
 *  ④ 글자는 아이가 읽는 것이라 언어를 따른다.
 */

afterEach(cleanup);

/** 실제 무대와 같은 모양: 컨테이너 하나가 탭을 받고, 「톡!」이 그 안에 산다. */
function mountInTapContainer(props: Parameters<typeof StageTapCue>[0]) {
  const onTap = vi.fn();
  const r = render(
    <div onClick={onTap}>
      <StageTapCue {...props} />
    </div>,
  );
  return { onTap, ...r };
}

test('① 클릭이 탭 컨테이너까지 올라간다 — 버튼이 삼키면 「톡!」이 아무것도 안 한다', () => {
  const { onTap, container } = mountInTapContainer({ visible: true });
  const btn = container.querySelector('[data-stage-tap-cue]') as HTMLButtonElement;
  fireEvent.click(btn);
  expect(onTap, 'stopPropagation 이 끼면 버튼이 장식이 된다').toHaveBeenCalledTimes(1);
});

test('🔴 ①-가드 버튼에 «제 onClick 이 없다» — 이게 이 설계의 전부다', async () => {
  /**
   * 🔴 왜 소스를 읽는가 (검수 지적 2026-09-30):
   *    위 ① 은 이 계약을 **못 지킨다.** `fireEvent.click` 은 버튼에 제 핸들러가 있든 없든
   *    (stopPropagation 만 없으면) 부모까지 1회 버블링하므로, 누가 `onClick` 을 추가해도
   *    그 테스트는 **그대로 초록**이다. 「자명한 사실만 확인하는 테스트」다.
   *
   *    실제 결과는 주석에 적었던 것보다 **더 나쁘다**: `gate.receive` 가 `onAdvance` 를 동기
   *    호출하고, 탭으로 끝난 버블은 쉼이 0 이라(`advanceGapMs({tapped:true})`) `startBubble(idx+1)`
   *    이 같은 콜스택에서 돌며 `tapRef` 를 다음 버블 핸들러로 **동기 재할당**한다. 그래서 두 번째
   *    호출은 쉼이 아니라 **다음 버블을 통째로 완료**시킨다 — 아이가 한 줄을 못 보고 지나간다.
   *
   *    같은 개편에서 「테스트 환경이 그 결함을 표현 못 하는」 함정에 이미 한 번 걸렸다
   *    (DEV-LESSONS C13). 그때 배운 대로, jsdom 이 못 보는 계약은 **다른 자[尺]**로 잰다.
   */
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  /* vitest 는 리포 루트에서 돈다. (`import.meta.url` 은 이 환경에서 file: 스킴이 아니다.) */
  const src = readFileSync(join(process.cwd(), 'src/components/studio/StageTapCue.tsx'), 'utf8');
  /* 🔴 주석을 먼저 걷는다 — 이 파일의 주석에 「onClick 없음」이라고 적혀 있어서,
     안 걷으면 **설명하는 문장이 위반으로 잡힌다**(리포의 `codeOnly` 와 같은 규율). */
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const open = codeOnly.indexOf('<button');
  const buttonTag = codeOnly.slice(open, codeOnly.indexOf('>', open));
  expect(open, '버튼 태그를 못 찾으면 이 가드가 조용히 아무것도 안 잰다').toBeGreaterThan(-1);
  expect(
    buttonTag,
    '「톡!」 버튼에 onClick 을 달면 한 탭이 버블 하나를 통째로 건너뛴다 — 컨테이너 핸들러 하나만 쓴다',
  ).not.toMatch(/onClick\s*=/);
});

test('② 키보드(Enter)도 같은 경로 — 초점을 받는다', () => {
  const { onTap, container } = mountInTapContainer({ visible: true });
  const btn = container.querySelector('[data-stage-tap-cue]') as HTMLButtonElement;
  /* 브라우저는 button 의 Enter 를 click 으로 바꿔 보낸다 — 그 click 이 버블링되는지가 계약. */
  fireEvent.click(btn);
  expect(onTap).toHaveBeenCalledTimes(1);
  expect(btn.tabIndex, '보일 때는 초점을 받아야 키보드로 닿는다').toBe(0);
});

test('🔴 ③ 카드가 뜨면 사라지고 초점도 안 받는다', () => {
  const { container } = mountInTapContainer({ visible: false });
  const btn = container.querySelector('[data-stage-tap-cue]') as HTMLButtonElement;
  expect(btn.className, '보이면 안 된다 — 카드와 「톡!」은 같은 순간에 같이 있지 않는다')
    .toMatch(/opacity-0/);
  expect(btn.className, '투명하기만 하면 손가락이 걸린다').toMatch(/pointer-events-none/);
  expect(btn.tabIndex, '눌러도 아무 일 없는 버튼에 키보드 초점이 가면 막다른 길이다').toBe(-1);
  expect(btn.getAttribute('aria-hidden')).toBe('true');
});

test('④ 글자는 언어를 따른다 — 아이가 읽는 것이다', async () => {
  const { chatShellCopy } = await import('@/lib/chatShellCopy');
  for (const lang of ['ko', 'en']) {
    cleanup();
    const { container } = mountInTapContainer({ visible: true, language: lang });
    const btn = container.querySelector('[data-stage-tap-cue]')!;
    expect(btn.textContent).toContain(chatShellCopy(lang).tapToAdvance);
    expect(btn.getAttribute('aria-label')).toBe(chatShellCopy(lang).tapToAdvance);
  }
});

test('반짝임은 이모지가 아니라 선 그림 — DESIGN.md 게임화 화면 규칙', () => {
  const { container } = mountInTapContainer({ visible: true });
  const btn = container.querySelector('[data-stage-tap-cue]')!;
  expect(btn.querySelectorAll('svg').length, '글자 ✦ 는 제품 서체에 없어 기기마다 달리 그려진다').toBe(1);
  expect(
    /\p{Extended_Pictographic}/u.test(btn.textContent ?? ''),
    '이모지는 시각 요소로 쓰지 않는다',
  ).toBe(false);
});

test('🔴 까딱임은 글자에만 걸린다 — 버튼째 움직이면 점토 턱이 떠 스티커로 보인다', () => {
  const { container } = mountInTapContainer({ visible: true });
  const btn = container.querySelector('[data-stage-tap-cue]')!;
  const span = btn.querySelector('span')!;
  expect(btn.className, '버튼 자신에는 애니메이션 클래스가 없다').not.toMatch(/animate/);
  /* 애니메이션은 `.stage-tap-cue > span` 에 CSS 로 걸린다 — 그 자식 span 이 실재해야 한다. */
  expect(span, '글자를 감싼 span 이 없으면 CSS 선택자가 아무 데도 안 걸린다').toBeTruthy();
});
