/**
 * charter_audit.browser.js — 미감 헌장 서브테스트 (Little Tale 판)
 *
 * ## 무엇인가
 * 화면 하나를 열어 **숫자로 재는 자**다. 눈으로 "좋아졌다"를 판정하던 자리를 대체한다.
 * 원본은 re:feel(ai-journal) `scripts/charter-audit.browser.js`이고, 우리 토큰 스케일과
 * **대비 스캔**을 더했다 — 우리 쪽 실패는 활자보다 대비에서 더 크게 나왔기 때문이다
 * (2026-08-23 1회차: 랜딩 한 장에서 AA 미달 30건, 그중 23건이 푸터 한 파일).
 *
 * ## 왜 필요했나
 * `docs/DESIGN.md`는 436줄로 규칙이 촘촘한데 라이브 화면은 규칙에서 벗어나 있었다.
 * **규칙이 모자란 게 아니라 재는 자가 없었다.** 그래서 규칙은 문서에만 남고 화면은 표류했다.
 *
 * ## 쓰는 법
 *   1) 재려는 화면을 브라우저에서 연다 (뷰포트를 먼저 확정 — 390×844 또는 1280×800)
 *   2) 이 파일을 통째로 콘솔에 붙여넣는다 (또는 CDP `Runtime.evaluate`)
 *   3) 결과를 `docs/charter/BASELINE.md`에 "전/후"로 적는다
 *
 * ## 재는 것 (법1~법4 + 대비)
 *   법1 활자 종수      ≤ 4   — 뷰포트 안 고유 font-size 개수
 *   법2 인터랙티브 종수 ≤ 7   — 아이콘·라벨로 묶은 "종류" 수(반복 카드는 1종)
 *   법3 비스케일 radius  0    — DESIGN.md §4 토큰(12·14·16·18·20·24·full) 밖
 *   법4 비스케일 간격    0    — 4의 배수 ∪ {2,6,10,14} 밖
 *   대비                 0건  — WCAG AA(본문 4.5:1 / 큰 글자 3:1) 미달 텍스트
 *
 * ## 한계 (알고 쓸 것)
 * - **뷰포트 안만** 잰다. 법2가 "뷰포트당"이라 스크롤 위치가 곧 표본이다.
 * - 배경이 이미지·그라디언트인 텍스트는 대비 계산에서 **제외**된다(합성을 못 푼다).
 *   무대 배경 위 말풍선처럼 이미지 위에 앉는 것은 `scripts/measure_stage_contrast.mjs`가
 *   따로 잰다. 즉 여기 "대비 0건"은 **불투명 면 위 텍스트에 한한 통과**다.
 * - `<main>`이 없는 화면은 스코프가 `body *`로 내려가 헤더·푸터까지 함께 잡힌다.
 */
(() => {
  const inViewport = (el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0 && r.height > 0;
  };
  const scope = document.querySelector('main') ? 'main *, nav *, header *' : 'body *';
  const vis = [...document.querySelectorAll(scope)].filter(
    (el) => inViewport(el) && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0',
  );
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

  // ── 법1 — 뷰포트 고유 font-size
  //
  // 판례 #4 (2026-08-23): **화면 최상위 1종(h1)은 본문 계수에서 분리한다.**
  // re:feel 원문 규칙 6은 "18(제목)/14(본문)/12(메타) + 화면 최상위 1종"이다 — 상한 4는
  // 애초에 *본문* 활자에 대한 것이고 페이지 헤드라인은 그 위에 얹히는 별개다.
  // 우리 1차 이식이 이 분리를 빼먹어 h1이 있는 뷰포트(랜딩 히어로)를 항상 1종 손해 보게
  // 계수했다. 그 상태로 4를 맞추려면 h1을 줄이거나 섹션 제목을 깎아야 하는데, 둘 다
  // **숫자를 맞추려고 지면을 망치는** 짓이다(Goodhart). raw도 함께 산출해 감춰지지 않게 한다.
  const fontSizes = new Map();
  const bodyFontSizes = new Map();
  const h1s = new Set([...document.querySelectorAll('h1')]);
  const inH1 = (el) => { let n = el; while (n) { if (h1s.has(n)) return true; n = n.parentElement; } return false; };
  vis.forEach((el) => {
    if (!hasText(el)) return;
    const fs = getComputedStyle(el).fontSize;
    fontSizes.set(fs, (fontSizes.get(fs) || 0) + 1);
    if (!inH1(el)) bodyFontSizes.set(fs, (bodyFontSizes.get(fs) || 0) + 1);
  });

  // ── 법2 — 인터랙티브. 반복되는 같은 액션은 **종(kind)** 으로 센다.
  //    Hick's law가 세는 것은 선택지의 종류이지 반복 노출 횟수가 아니다(re:feel 판례 #4).
  const interactive = vis.filter(
    (el) => ['A', 'BUTTON', 'INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.getAttribute('role') === 'button',
  );
  const kindOf = (el) => {
    const svg = el.querySelector('svg[class*="lucide-"]');
    if (svg) {
      const m = String(svg.getAttribute('class')).match(/lucide-[a-z-]+/);
      if (m) return m[0];
    }
    const al = el.getAttribute('aria-label');
    if (al) return `aria:${al.slice(0, 16)}`;
    if (el.querySelector('img')) return 'img-button';
    return `text:${(el.textContent || '').trim().slice(0, 12)}`;
  };
  const kinds = new Map();
  interactive.forEach((el) => {
    const k = kindOf(el);
    kinds.set(k, (kinds.get(k) || 0) + 1);
  });

  // ── 법3 — DESIGN.md §4 라운딩 토큰 (sm12·md14·lg16·xl18·2xl20·3xl24) + full + 0
  const RADIUS_OK = new Set(['0px', '12px', '14px', '16px', '18px', '20px', '24px', '9999px']);
  const offScaleRadii = new Map();
  vis.forEach((el) => {
    const r = getComputedStyle(el).borderTopLeftRadius;
    if (r && r !== '0px' && !RADIUS_OK.has(r) && parseFloat(r) < 500) {
      offScaleRadii.set(r, (offScaleRadii.get(r) || 0) + 1);
    }
  });

  // ── 법4 — Tailwind 스페이싱 스케일(1=4px) + 반칸(2·6·10·14px)
  const SPACING_OK = (v) => v % 4 < 0.6 || [2, 6, 10, 14].some((k) => Math.abs(v - k) < 0.6);
  const nonScale = new Map();
  vis.forEach((el) => {
    const cs = getComputedStyle(el);
    ['marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'rowGap'].forEach((p) => {
      const v = parseFloat(cs[p]);
      if (v > 0 && !SPACING_OK(v)) {
        const key = `${p}:${Math.round(v)}px`;
        nonScale.set(key, (nonScale.get(key) || 0) + 1);
      }
    });
  });

  // ── 대비 — 배경 알파를 누적 합성한 뒤 WCAG 2.x 공식
  const relLum = (rgb) => {
    const f = (c) => {
      c /= 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const parseRgb = (s) => {
    const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return m ? [+m[1], +m[2], +m[3]] : null;
  };
  const alphaOf = (s) => {
    const m = s.match(/rgba\([\d,\s]+,\s*([\d.]+)\)/);
    return m ? +m[1] : 1;
  };
  const ratio = (a, b) => {
    const x = relLum(a);
    const y = relLum(b);
    return +(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2));
  };
  const blend = (fg, a, bg) => fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)));

  const contrastFails = [];
  let contrastSkippedOnImage = 0;
  vis.forEach((el) => {
    if (!hasText(el)) return;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    const w = parseInt(cs.fontWeight, 10);
    const need = fs >= 24 || (fs >= 18.66 && w >= 700) ? 3 : 4.5;
    const fg = parseRgb(cs.color);
    if (!fg) return;
    const fgA = alphaOf(cs.color);

    // 배경 스택을 위로 훑어 불투명한 면까지 모은다. 이미지·그라디언트를 만나면 포기.
    const stack = [];
    let node = el;
    let hitImage = false;
    while (node && node !== document.documentElement) {
      const st = getComputedStyle(node);
      if (st.backgroundImage !== 'none' && /url\(|gradient\(/.test(st.backgroundImage)) {
        hitImage = true;
        break;
      }
      const c = parseRgb(st.backgroundColor);
      const a = alphaOf(st.backgroundColor);
      if (c && a > 0) {
        stack.push([c, a]);
        if (a >= 0.999) break;
      }
      node = node.parentElement;
    }
    if (hitImage) {
      contrastSkippedOnImage++;
      return;
    }
    let bg = parseRgb(getComputedStyle(document.body).backgroundColor) || [255, 255, 255];
    for (let i = stack.length - 1; i >= 0; i--) bg = blend(stack[i][0], stack[i][1], bg);
    const eff = fgA < 1 ? blend(fg, fgA, bg) : fg;
    const rt = ratio(eff, bg);
    if (rt < need) {
      contrastFails.push({
        text: el.textContent.trim().slice(0, 24),
        fontSize: cs.fontSize,
        weight: cs.fontWeight,
        color: cs.color,
        on: `rgb(${bg.join(',')})`,
        ratio: rt,
        need,
      });
    }
  });

  const nonScaleTotal = [...nonScale.values()].reduce((a, b) => a + b, 0);
  const result = {
    url: location.pathname,
    viewport: `${innerWidth}x${innerHeight}`,
    scope,
    law1: {
      // 판정 대상 = 본문 계수(h1 제외, 판례 #4). raw는 연속성·감춤 방지용으로 함께 낸다.
      count: bodyFontSizes.size,
      sizes: [...bodyFontSizes.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}x${n}`),
      rawCount: fontSizes.size,
      rawSizes: [...fontSizes.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}x${n}`),
    },
    law2: {
      raw: interactive.length,
      kindCount: kinds.size,
      kinds: [...kinds.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}x${n}`),
    },
    law3: { offScale: [...offScaleRadii.entries()].map(([k, n]) => `${k}x${n}`) },
    law4: {
      total: nonScaleTotal,
      gaps: [...nonScale.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k}x${n}`),
    },
    contrast: {
      failures: contrastFails.length,
      skippedOnImageBackground: contrastSkippedOnImage,
      worst: contrastFails.sort((a, b) => a.ratio - b.ratio).slice(0, 8),
    },
    verdict: {
      law1: bodyFontSizes.size <= 4 ? 'PASS' : 'FAIL',
      law2: kinds.size <= 7 ? 'PASS' : 'FAIL',
      law3: offScaleRadii.size === 0 ? 'PASS' : 'FAIL',
      law4: nonScaleTotal === 0 ? 'PASS' : 'FAIL',
      contrast: contrastFails.length === 0 ? 'PASS' : 'FAIL',
    },
  };
  console.log('[charter-audit]', JSON.stringify(result, null, 2));
  return result;
})();
