import { useEffect } from 'react';

/** 밤 테마 화면의 브라우저 바탕(오버스크롤·주소창 틴트) 색 — `.theme-night`의 --background와 맞춘다. */
export const NIGHT_THEME_COLOR = '#141a33';
const DAY_THEME_COLOR = '#FAF8F3';

/**
 * `.theme-night` 화면이 떠 있는 동안 html 바탕과 `theme-color`를 밤으로 — 화면 밖(오버스크롤·폰 상단바)까지 같은 톤.
 * 나가면 되돌린다(밝은 화면 뒤에 남색이 남지 않게). DESIGN.md §3-N.
 * ⚠️ 루트에 `theme-night` 클래스를 다는 것은 호출부의 몫이다 — 이 훅은 «화면 밖»만 맞춘다.
 */
export function useNightChrome(enabled = true) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.add('lt-night');
    const meta = document.querySelector('meta[name="theme-color"]');
    const prev = meta?.getAttribute('content') ?? null;
    meta?.setAttribute('content', NIGHT_THEME_COLOR);
    return () => {
      root.classList.remove('lt-night');
      meta?.setAttribute('content', prev && prev !== NIGHT_THEME_COLOR ? prev : DAY_THEME_COLOR);
    };
  }, [enabled]);
}
