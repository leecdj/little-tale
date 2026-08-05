import { test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PieceTheaterLoader } from './PieceTheaterLoader';
import { THEATER_CAPTION, type TheaterPiece } from '@/lib/pieceTheater';

/**
 * [조각 극장] 연출 회귀 가드 — CSS 애니메이션 자체는 jsdom이 못 돌린다. 여기서 고정하는 건
 * **애니메이션이 없을 때도 성립해야 하는 것들**, 즉 정지 프레임의 계약이다.
 *
 * ① 조각 5장의 정지 좌표가 서로 다르다. 순회는 transform 애니메이션이 만들고 위치를
 *    left/top이 아니라 transform이 쥐고 있어서, 애니메이션이 꺼지는 순간(모션 감소)
 *    5장이 한가운데 겹쳐 쌓일 수 있다 — 인라인 정지 좌표가 그 사고를 막는 유일한 장치다.
 * ② 무대의 **글자는 대기 문구 한 줄뿐이다.** 조각의 이름(`piece.label`)을 띄웠다가
 *    편집장이 뺐다(2026-08-05) — 작은 정사각 화면에 글이 둘이면 4~8세의 시선이 갈린다.
 *    다시 두 번째 텍스트가 들어오면 이 테스트가 깨진다.
 */
const PIECES: TheaterPiece[] = [
  { id: 'adventure.advance.2', label: '숲길로 더 깊이 들어가기' },
  { id: 'adventure.celebrate.0', label: '친구와 손뼉 마주치기' },
  { id: 'adventure.advance.0', label: '지도를 펼쳐 보기' },
  { id: 'adventure.celebrate.2', label: '노래를 부르며 걷기' },
  { id: 'adventure.advance.3', label: '반짝이는 돌 줍기' },
];

afterEach(cleanup);

test('🔴 [연출①] 애니메이션이 꺼져도 조각 5장이 서로 다른 자리에 선다', () => {
  const { container } = render(<PieceTheaterLoader pieces={PIECES} theme="adventure" />);
  const tours = container.querySelectorAll<HTMLElement>('.animate-piece-tour');
  expect(tours.length).toBe(PIECES.length);
  const spots = new Set([...tours].map((el) => el.style.transform));
  expect(spots.size).toBe(PIECES.length);
  // 한가운데(변환 없음)에 주저앉은 조각이 없어야 한다
  expect([...spots].every((t) => /translate\(/.test(t))).toBe(true);
});

test('🔴 [연출②] 무대의 글자는 대기 문구 한 줄뿐이다', () => {
  const { container } = render(<PieceTheaterLoader pieces={PIECES} theme="adventure" />);
  expect(screen.getByText(THEATER_CAPTION)).toBeTruthy();
  // 조각의 이름이 다시 화면에 올라오면 여기서 깨진다 (편집장 결정 2026-08-05)
  for (const p of PIECES) expect(screen.queryByText(p.label)).toBeNull();
  // 글자를 담는 요소는 캡션 하나 — 두 번째 텍스트 자리가 생기면 잡힌다
  const texts = [...container.querySelectorAll('p, span')]
    .filter((el) => el.children.length === 0 && (el.textContent ?? '').trim().length > 0);
  expect(texts.map((el) => el.textContent?.trim())).toEqual([THEATER_CAPTION]);
});

test('🔴 [연출③] 지연 애니메이션(장막·물결)은 fill-mode backwards — delay 전 기본 스타일이 새면 흰 칸이 된다', () => {
  const { container } = render(<PieceTheaterLoader pieces={PIECES} theme="adventure" />);
  // 장막: 불투명 bg-paper라 backwards가 빠지면 자기 delay(0~2.1s)까지 카드를 통째로 덮는다
  // (2026-08-06 CDP 픽셀 실측 — 편집장 스크린샷의 "흰 빈 칸"의 실체)
  const veils = [...container.querySelectorAll<HTMLElement>('.animate-piece-flare-veil')];
  expect(veils.length).toBe(PIECES.length);
  for (const v of veils) expect(v.style.animationFillMode).toBe('backwards');
  // 물결: delay 전 정지 링이 그대로 보이는 같은 결함
  const ripples = [...container.querySelectorAll<HTMLElement>('.animate-piece-ripple')];
  expect(ripples.length).toBeGreaterThan(0);
  for (const r of ripples) expect(r.style.animationFillMode).toBe('backwards');
});

test('🔴 [연출④] 캐시된 이미지(onLoad 유실)도 마운트 즉시 정착해 세트가 열린다', () => {
  // jsdom의 img는 complete=false라 여기선 ref 배선의 존재만 소스로 잠근다 —
  // 타이밍 실측(1.5s 상한까지 비가시)은 2026-08-06 CDP 시계열이 근거.
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'PieceTheaterLoader.tsx'), 'utf8');
  expect(src).toMatch(/el\.complete && el\.naturalWidth > 0\) settle\(\)/);
  // 리셋은 렌더 중 동기여야 한다 — effect 리셋은 자식 ref 정착을 지운다
  expect(src).toMatch(/prevCount !== count/);
});
