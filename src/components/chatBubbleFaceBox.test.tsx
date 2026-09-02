import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { ChatBubble } from './ChatBubble';

/**
 * 🔴 배선 가드 — `character.portraitFaceBox` → `ChatBubble` → `AvatarPortrait`.
 *
 * 단위 테스트는 `AvatarPortrait`가 상자를 «받으면» 쓴다는 것만 잠근다. 상자가 실제로 거기까지
 * **도착하는지**는 별개 축이고, producer만 있고 consumer가 0건인 orphan 배선은 이 리포가
 * 반복해서 밟은 사고다(커널 §객관성). 그래서 소비 지점의 DOM으로 확인한다.
 */
function markImagesSized(w: number, h: number) {
  Object.defineProperty(HTMLImageElement.prototype, 'complete', { configurable: true, get: () => true });
  Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', { configurable: true, get: () => w });
  Object.defineProperty(HTMLImageElement.prototype, 'naturalHeight', { configurable: true, get: () => h });
}
afterEach(() => {
  cleanup();
  // @ts-expect-error 테스트 전용 복원
  delete HTMLImageElement.prototype.complete;
  // @ts-expect-error 위와 동일
  delete HTMLImageElement.prototype.naturalWidth;
  // @ts-expect-error 위와 동일
  delete HTMLImageElement.prototype.naturalHeight;
});

const portraitImg = () =>
  Array.from(document.querySelectorAll('img')).find((i) => i.getAttribute('src') === '/hero.webp');

test('[배선] 얼굴 상자가 오른쪽(아이) 아바타의 변환으로 도착한다', () => {
  markImagesSized(1000, 1400);
  render(
    <ChatBubble
      message="숲으로 갈래!"
      characterName="코코"
      authorFaceUrl="/hero.webp"
      characterFaceBox={{ x: 0.3, y: 0.05, w: 0.4, h: 0.3 }}
    />,
  );
  const img = portraitImg();
  expect(img).toBeDefined();
  // 상자 경로만 style transform을 쓴다(픽셀 폴백은 className 고정 줌 → jsdom에선 빈 style).
  expect(img!.style.transform).toMatch(/^scale\([\d.]+\) translate\(/);
});

test('[폴백] 상자가 없으면 style transform이 비어 있다 — 픽셀 경로로 내려간다', () => {
  markImagesSized(1000, 1400);
  render(<ChatBubble message="숲으로 갈래!" characterName="코코" authorFaceUrl="/hero.webp" />);
  expect(portraitImg()!.style.transform).toBe('');
});

test('[격리] 왼쪽(밀리) 아바타는 상자를 쓰지 않는다 — 이미 얼굴 컷이라 zoom=false', () => {
  markImagesSized(1000, 1000);
  render(
    <ChatBubble
      message="어디로 갈까?"
      isAI
      aiName="밀리"
      aiImageUrl="/milli.webp"
      characterFaceBox={{ x: 0.3, y: 0.05, w: 0.4, h: 0.3 }}
    />,
  );
  const milli = Array.from(document.querySelectorAll('img')).find((i) => i.getAttribute('src') === '/milli.webp');
  expect(milli).toBeDefined();
  expect(milli!.style.transform).toBe('');
});
