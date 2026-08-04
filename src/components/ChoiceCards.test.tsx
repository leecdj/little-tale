import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, screen, fireEvent } from '@testing-library/react';
import { ChoiceCards } from './ChoiceCards';

/**
 * 힌트 카드 라벨 낭독 — **탭했을 때 바로 소리가 나는가**의 구조적 전제를 잠근다.
 *
 * 지연의 실체(2026-08-04 편집장 "음성 읽는거 너무 늦음"): 탭이 그제서야 generate-tts를
 * 왕복하고, 라벨은 씨딩 대상도 아니라 그 자리에서 실합성까지 났다. 고침은 "카드가 뜨는
 * 순간 미리 데운다"인데, 이 배선은 **조용히 끊어져도 화면상 아무 변화가 없다** — 소리는
 * 여전히 나고 다만 느려질 뿐이라, 사람이 초시계를 들어야만 드러난다. 그래서 여기서 잠근다.
 *
 * ⚠️ jsdom은 오디오도 네트워크도 실행하지 않는다. 그래서 "빨라졌다"는 여기서 관찰 불가다.
 * 대신 그 속도를 만드는 두 조건 — ①세트당 1회 프리페치가 발화하는가 ②프리페치한 문자열이
 * 탭이 보내는 문자열과 **정확히 같은가**(다르면 캐시가 통째로 빗나가 지연이 그대로 돌아온다) —
 * 를 검사한다. 둘 다 jsdom에서 관찰 가능하고, 배선이 지워지면 정확히 이 테스트가 깨진다.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(cleanup);

const OPTIONS = [
  { id: 'a1', value: 'follow', display: '🐾 몰래 따라가 볼까' },
  { id: 'a2', value: 'call', display: '큰 소리로 불러 볼까' },
];

const renderCards = (props: Partial<Parameters<typeof ChoiceCards>[0]> = {}) => {
  const onSpeakLabel = vi.fn();
  const onPrefetchLabels = vi.fn();
  const view = render(
    <ChoiceCards
      options={OPTIONS}
      onSelect={() => {}}
      theme="adventure"
      onSpeakLabel={onSpeakLabel}
      onPrefetchLabels={onPrefetchLabels}
      {...props}
    />,
  );
  return { onSpeakLabel, onPrefetchLabels, view };
};

test('[힌트 낭독] 카드가 뜨면 라벨을 미리 데운다 — 세트당 1회, 통째로 한 번', () => {
  const { onPrefetchLabels } = renderCards();
  expect(onPrefetchLabels).toHaveBeenCalledTimes(1);
  // 배열 하나로 넘어가야 받는 쪽이 순차 합성할 수 있다(동시 버스트 = Typecast 403 인시던트).
  expect(onPrefetchLabels).toHaveBeenCalledWith(['몰래 따라가 볼까', '큰 소리로 불러 볼까']);
});

test('[힌트 낭독] 리렌더가 프리페치를 다시 쏘지 않는다 (같은 옵션 세트 = 1회)', () => {
  const { onPrefetchLabels, view } = renderCards();
  view.rerender(
    <ChoiceCards
      options={OPTIONS}
      onSelect={() => {}}
      theme="adventure"
      onSpeakLabel={() => {}}
      onPrefetchLabels={onPrefetchLabels}
    />,
  );
  expect(onPrefetchLabels).toHaveBeenCalledTimes(1);
});

test('[힌트 낭독] 프리페치한 문자열 = 탭이 보내는 문자열 (어긋나면 캐시가 통째로 빗나간다)', () => {
  const { onSpeakLabel, onPrefetchLabels } = renderCards();
  const prefetched = onPrefetchLabels.mock.calls[0][0] as string[];

  const badges = screen.getAllByRole('button', { name: /들어보기/ });
  expect(badges).toHaveLength(2);
  badges.forEach((b) => fireEvent.click(b));

  const spoken = onSpeakLabel.mock.calls.map((c) => c[0] as string);
  expect(spoken).toEqual(prefetched);
  // 선두 이모지는 양쪽 모두 strip된 상태여야 한다 — 한쪽만 남으면 해시가 갈린다.
  expect(spoken[0]).toBe('몰래 따라가 볼까');
});

test('[힌트 낭독] disabled(로딩·게임 중)엔 데우지 않는다 — 배지도 안 뜨는 구간', () => {
  const { onPrefetchLabels } = renderCards({ disabled: true });
  expect(onPrefetchLabels).not.toHaveBeenCalled();
});

test('[힌트 낭독] 배지는 눈에 작고 손에 크다 — 시각 32px + 히트 영역 44px (DESIGN §10)', () => {
  renderCards();
  // 편집장 판정으로 시각 크기는 줄였지만(44px는 카드 그림을 너무 가렸다), 아이 손가락이
  // 닿는 영역까지 같이 줄면 안 된다. `after:-inset-1.5`(32+6*2=44)가 그 분리를 담당한다 —
  // 이 클래스가 지워지면 32px 타깃이 되어 조용히 규격 미달로 되돌아간다.
  for (const badge of screen.getAllByRole('button', { name: /들어보기/ })) {
    expect(badge.className).toContain('h-8');
    expect(badge.className).toContain("after:-inset-1.5");
    expect(badge.className).toContain('rounded-xl'); // 스티커형 rounded-full 회귀 방지
  }
});
