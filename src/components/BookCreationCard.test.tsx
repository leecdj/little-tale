import { test, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { BookCreationCard, SKIP_SIGNATURE_STEP } from './BookCreationCard';
import { ACCENT_COLORS } from '@/lib/characterCreation';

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

/**
 * 1단계 「다음으로」 뒤 마무리까지. [2026-10-08] 시그니처 단계가 꺼져 있으면(`SKIP_SIGNATURE_STEP`)
 * 1단계 버튼이 곧 마무리다 — 그때는 아무것도 더 누르지 않는다.
 */
function finishFromNameStep() {
  fireEvent.click(screen.getByRole('button', { name: /다음으로/ }));
  if (SKIP_SIGNATURE_STEP) return;
  fireEvent.click(screen.getByRole('button', { name: /^망토$/ }));
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${ACCENT_COLORS[0]!.value}$`) }));
  fireEvent.click(screen.getByRole('button', { name: /다음으로/ }));
}

/**
 * [이름 한 칸 2026-10-05 · 편집장] 「작가 이름 + 주인공 이름 = 아이 이름」.
 *
 * 🔴 이 가드가 지키는 것은 **보이는 칸이 하나**라는 것이 아니라, 그 한 칸이
 *    `name`과 `authorName`에 **같은 값을 둘 다** 넣는다는 것이다. `authorName`을 읽는
 *    자리가 29곳이고(표지 「○○ 작가」·앞 면지 「○○ 작가님께」·결제창·부모 프레임)
 *    `onChange`에서 한쪽을 빠뜨리면 **화면은 멀쩡한데 표지에 작가가 사라진다** —
 *    그건 결제 후에야 보인다. 그래서 대리 지표(칸 개수)가 아니라 **흘러나온 값**을 센다.
 */
test('이름 한 칸이 주인공·작가를 둘 다 채운다 — 한쪽만 채우면 표지에서 작가가 사라진다', () => {
  let last: Record<string, unknown> | null = null;
  render(
    <BookCreationCard
      character={null}
      setCharacter={(c: unknown) => { last = c as Record<string, unknown>; }}
      onNext={() => {}}
    />,
  );
  /* `setCharacter`는 **2단계 끝**(`handleFinish`)에서만 불린다 — 1단계의 「다음으로」는
     화면만 넘긴다. 그래서 시그니처까지 고르고 마무리해야 값이 밖으로 나온다
     (이 사실을 모른 채 1단계에서 단언했다가 가드가 빨개져 알았다). */
  fireEvent.change(screen.getByLabelText(/나의 이름/), { target: { value: '서아' } });
  fireEvent.click(screen.getByRole('button', { name: /고양이/ }));
  /* 시그니처 단계가 켜져 있으면 `canFinish`가 **색까지** 요구한다 — 헬퍼가 그 경로를 다 밟는다. */
  finishFromNameStep();

  expect(last, 'setCharacter가 한 번도 안 불렸다 — 마무리 버튼이 값을 올리지 않는다').not.toBeNull();
  expect(last!.name, '주인공 이름이 안 담겼다').toBe('서아');
  expect(last!.authorName, '작가 이름이 안 담겼다 — 표지 바이라인·앞 면지 편지가 빈다').toBe('서아');
});

/**
 * 🔴 **두 칸 시절 값으로 다시 들어오는 경로**(검수 지적) — 배포 경계를 넘긴 진행 중 세션이
 *    `character` prop에 `name`≠`authorName`을 들고 마운트될 수 있다. 아이가 이름 칸을
 *    다시 안 적어도 `handleFinish`가 **이름을 정본으로** 맞춰 올려야 한다.
 */
test('두 칸 시절 값으로 들어와도 이름이 정본이 된다 — 안 고치면 표지에 옛 작가명이 남는다', () => {
  let last: Record<string, unknown> | null = null;
  render(
    <BookCreationCard
      character={{ name: '코코', authorName: '민준', type: 'cat' } as never}
      setCharacter={(c: unknown) => { last = c as Record<string, unknown>; }}
      onNext={() => {}}
    />,
  );
  finishFromNameStep();

  expect(last, 'setCharacter가 안 불렸다').not.toBeNull();
  expect(last!.authorName, '옛 작가명이 그대로 남았다 — 이름 한 칸 결정이 이 경로엔 안 닿는다').toBe('코코');
});

/** 종전 「작가 이름」 칸이 되살아나면(리팩터·되돌리기) 아이가 두 번 적는 상태로 회귀한다. */
test('「작가 이름」 칸은 없다', () => {
  renderCard();
  expect(screen.queryByLabelText(/작가 이름/), '작가 이름 칸이 다시 생겼다').toBeNull();
});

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
  /* [이름 한 칸 2026-10-05] 「작가 이름」 칸이 없어졌다 — 한 칸이 주인공·작가를 다 채운다. */
  fireEvent.change(screen.getByLabelText(/나의 이름/), { target: { value: '지우' } });
  fireEvent.click(screen.getByRole('button', { name: /고양이/ }));
  fireEvent.click(screen.getByRole('button', { name: /다음으로/ }));
}

test.skipIf(SKIP_SIGNATURE_STEP)('시그니처 아이템은 한 자리에만 — 프리뷰에 글리프가 정확히 1개', () => {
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

/**
 * [2026-10-08 랜딩 개편] 시그니처 단계를 건너뛰면 1단계 「다음으로」 한 번에 주인공이 확정된다.
 * 소품·색은 비어 있고, 서버(validateRequestBody)와 프롬프트는 빈 값을 받아 그 줄을 뺀다.
 */
test.runIf(SKIP_SIGNATURE_STEP)('시그니처 단계 없이 이름·모습만으로 주인공이 확정된다', () => {
  let last: Record<string, unknown> | null = null;
  render(
    <BookCreationCard
      character={null}
      setCharacter={(c: unknown) => { last = c as Record<string, unknown>; }}
      onNext={() => {}}
    />,
  );
  fireEvent.change(screen.getByLabelText(/나의 이름/), { target: { value: '서아' } });
  fireEvent.click(screen.getByRole('button', { name: /고양이/ }));
  fireEvent.click(screen.getByRole('button', { name: /다음으로/ }));

  expect(last, '1단계 다음으로가 주인공을 확정하지 않았다').not.toBeNull();
  expect(last!.signatureItem).toBe('');
  expect(screen.queryByText('시그니처를 골라요')).toBeNull();
});
