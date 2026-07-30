import { test, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { BookCreationCard } from './BookCreationCard';

/**
 * 캐릭터 생성 프리뷰 패널 회귀 가드 (첫 컴포넌트 테스트).
 *
 * 왜 이 파일이 첫 타자인가: reviewer가 PR #643에서 "이 게이트가 향후 리팩터에서 깨져도
 * npm test가 못 잡는다"고 경고했고, 실제로 이 패널은 하루에 세 번(#624→#630→#639→#643)
 * 고쳐졌다. 손이 자주 가는 곳에 자동 가드가 0이었다.
 *
 * 여기서 지키는 계약 3개 — 전부 **사용자 판정으로 확정된 것**이라 조용히 뒤집히면 안 된다:
 *  ① 종류를 고르기 전엔 기대치 각주가 뜨지 않는다("이걸"이 가리킬 대상이 없다)
 *  ② 고른 뒤엔 뜬다
 *  ③ 시그니처 아이템은 **한 자리에만** 나온다(글리프 배지 + 텍스트 칩 중복 금지)
 */
const NOTE = '이야기를 시작하면 이걸 바탕으로 진짜 모습을 그려줄게요.';

function renderCard() {
  return render(
    <BookCreationCard character={null} setCharacter={() => {}} onNext={() => {}} />,
  );
}

/** 프리뷰 패널 안에서만 찾는다 — 아래 선택 타일에도 같은 라벨이 있어 전역 조회는 오탐한다. */
function preview(): HTMLElement {
  const el = document.querySelector('[data-creation-preview]');
  if (!el) throw new Error('프리뷰 패널을 못 찾음 — data-creation-preview 훅이 사라졌다');
  return el as HTMLElement;
}

afterEach(cleanup);

test('종류 선택 전에는 기대치 각주가 없다', () => {
  renderCard();
  expect(preview().textContent).not.toContain('진짜 모습을 그려줄게요');
});

test('종류를 고르면 기대치 각주가 나타난다', () => {
  renderCard();
  fireEvent.click(screen.getByRole('button', { name: /고양이/ }));
  expect(preview().textContent).toContain(NOTE);
});

/**
 * 2단계(시그니처 선택)까지 진행한다.
 * ⚠️ 여기까지 오지 않으면 아래 배지 검사가 **헛돈다** — 아이템 미선택이면 배지 조건 자체가
 * false라 "배지 없음"이 항상 참이 된다(돌연변이 테스트로 실제로 걸렸다).
 */
function goToSignatureStep() {
  renderCard();
  fireEvent.change(screen.getByLabelText(/작가 이름/), { target: { value: '지우' } });
  fireEvent.click(screen.getByRole('button', { name: /고양이/ }));
  fireEvent.change(screen.getByLabelText(/주인공 이름/), { target: { value: '코코' } });
  fireEvent.click(screen.getByRole('button', { name: /다음으로/ }));
}

test('시그니처 아이템은 한 자리에만 — 프리뷰에 글리프가 정확히 1개', () => {
  goToSignatureStep();
  fireEvent.click(screen.getByRole('button', { name: /^망토$/ }));

  const panel = preview();
  // 선행 조건: 아이템이 실제로 프리뷰에 반영됐다(안 그러면 아래 검사가 무의미하다)
  expect(panel.textContent).toContain('망토');

  /**
   * 본 검사: 망토 글리프가 프리뷰 안에 **정확히 한 번**만 그려진다.
   *
   * ⚠️ 앵커 선택 주의(reviewer 지적으로 교체) — 초안은 삭제된 배지의 Tailwind 클래스
   * `.absolute.-bottom-1`을 부정 단언했는데, 그건 **그 문자열이 글자 그대로 재등장하는
   * 경우만** 잡는다. 배지가 `-top-1`로 오거나 다른 마크업으로 부활하면 통과해 버린다.
   * `SIGNATURE_ITEMS`의 glyph 키("망토"→"cape")는 안정적이고 CharacterGlyph는 그 키로
   * `<img src=".../cape.webp">`를 렌더하므로, **개수를 세는 쪽**이 계약을 직접 잰다.
   */
  const capeGlyphs = panel.querySelectorAll('img[src*="/character-art/cape.webp"]');
  expect(capeGlyphs.length).toBe(1);
});
