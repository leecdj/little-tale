import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { StageMilli } from './StageMilli';
import { milliPoseFor, MILLI_STAGE_POSES } from '@/lib/milliStagePose';

/**
 * [살아 있는 무대] 밀리의 **행동** 가드 — ADR-0060 + 스프라이트 README.
 *
 * 계약 다섯:
 *  ① 🔴 **층이 셋이다.** CSS 애니메이션은 `transform` 한 칸을 서로 덮어쓰므로, 한 층에 몰면
 *     마지막 하나만 남고 나머지가 **조용히 죽는다**(화면은 멀쩡해 보인다 — 그래서 여기서 센다).
 *  ② 🔴 **카드가 뜰 때만 물러난다**, 그것도 **폰에서만**(데스크톱은 카드가 오른쪽이라 안 겹친다).
 *  ③ 🔴 깜빡임 패치는 **그 포즈에서만** — 다른 포즈에 얹으면 볼과 눈 위에 그려진다.
 *  ④ 말풍선이 넘어가면 포즈도 넘어간다.
 *  ⑤ 크기 상자는 **캔버스 비율**로 잡는다 — 안 그러면 팔 벌린 포즈가 화면 밖으로 나간다.
 */

afterEach(cleanup);

const root = (c: HTMLElement) => c.querySelector('[data-stage-milli]') as HTMLElement;

test('🔴 ① 층이 셋이다 — 한 층에 몰면 transform 이 서로를 덮어 조용히 죽는다', () => {
  const { container } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
  const outer = root(container);
  const tilt = outer.querySelector('.milli-stage-tilt');
  const breath = outer.querySelector('.milli-stage-breath');
  expect(outer.className, '① 바깥 = 자리 + 물러남').toMatch(/milli-stage\b/);
  expect(tilt, '② 기울기 층이 없다').toBeTruthy();
  expect(breath, '③ 호흡 층이 없다').toBeTruthy();

  /**
   * 🔴 **서로 다른 요소여야 한다.** 이 한 줄이 이 테스트의 전부다 —
   *    처음엔 `tilt.contains(breath)` 만 봤는데, **`Node.contains` 는 자기 자신에 대해 true** 다.
   *    그래서 두 클래스를 한 요소에 합치는 돌연변이가 8개를 전부 초록으로 통과했다
   *    (2026-09-30 돌연변이 검증). 「층이 셋」을 가장 세게 주장해 놓고 가드가 비어 있었다.
   *    같은 개편에서 세 번째로 나온 «자[尺]에 눈금이 없는» 사고다(DEV-LESSONS C13).
   */
  expect(
    tilt,
    '한 요소에 두 애니메이션을 걸면 transform 한 칸을 서로 덮어 **하나만 산다**(화면은 멀쩡해 보인다)',
  ).not.toBe(breath);
  expect(
    tilt!.contains(breath!) && tilt !== breath,
    '호흡이 기울기 «안»에 있어야 두 transform 이 곱해진다 — 형제로 두면 한쪽만 걸린다',
  ).toBe(true);
  expect(outer).not.toBe(tilt);
  expect(outer.contains(tilt!), '기울기는 바깥 층 안이어야 물러남과 안 싸운다').toBe(true);

  /* 층마다 «자기» 애니메이션 하나씩 — 한 층이 둘을 들고 있으면 위 규칙이 무의미하다. */
  for (const [el, cls] of [[tilt!, 'milli-stage-breath'], [breath!, 'milli-stage-tilt']] as const)
    expect(el.className, `한 층이 다른 층의 역할까지 들고 있다 (${cls})`).not.toContain(cls);
});

test('🔴 ② 카드가 뜨면 폰에서 비킨다 — 그리고 «위로 올라가지 않는다»', () => {
  const { container: idle } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
  expect(root(idle).className, '카드가 없으면 보인다').toMatch(/opacity-100/);
  cleanup();
  const { container: up } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp />);
  const cn = root(up).className;
  expect(cn, '폰에서는 비킨다 — 그 세로가 글 몫이 된다').toMatch(/opacity-0/);
  expect(cn, '데스크톱은 카드가 오른쪽(555px)이라 겹치지 않는다 — 지우면 무대가 빈다')
    .toMatch(/md:opacity-100/);
});

/*
 * 🔴 **밀리는 말풍선 띠로 올라가지 않는다** (편집장 실사고 ⑤ · 2026-10-06).
 *
 * 종전 물러남이 `translateY(-150px)` 였다 — 아래 카드를 피해 **위로** 갔는데 그 위가
 * 띠(z-10)다. 밀리(z-5)가 글 뒤에 실루엣으로 서서 「질문이 안 보인다」가 됐다.
 * 이 가드는 **되돌림을 막는다**: 누가 「물러남이 더 예쁘다」고 transform 을 되살리면
 * 여기서 먼저 빨개진다. 자리(`bottom-[80px]`)는 그대로여야 한다 — 발이 움직이면
 * 돌아올 때 포즈 전환이 튄다.
 */
test('🔴 [되돌림 금지] 카드가 떠도 밀리가 위로 이동·축소하지 않는다', () => {
  const { container } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp />);
  const cn = root(container).className;
  expect(cn, '위로 올라가면 말풍선 띠 뒤에 선다').not.toMatch(/translate-y-\[-/);
  expect(cn, '축소도 하지 않는다 — 비키는 것으로 자리를 내준다').not.toMatch(/scale-\[/);
  expect(cn, '바닥 자리는 그대로여야 한다 — 발이 움직이면 포즈 전환이 튄다')
    .toMatch(/bottom-\[80px\]/);
});

test('🔴 ③ 눈 깜빡임은 «어느 포즈에도» 없다 — 편집장 2026-09-30', () => {
  /**
   * 왜 걷었나: 패치가 `12-talk-shut` 에서 잘려 나온 조각이라 **13포즈 중 하나에서만**
   * 깜빡일 수 있었다. 그러면 생명감이 아니라 «가끔 눈이 깜빡하는 글리치»로 읽힌다.
   * 되살리려면 **전 포즈용 패치를 다시 잘라야** 한다 — 상수만 되돌리면 같은 문제가 그대로다.
   * 살아 있음은 기울기·호흡 두 층이 맡는다.
   */
  for (let t = 1; t <= 10; t++) {
    for (let b = 0; b < 4; b++) {
      cleanup();
      const { container } = render(<StageMilli turn={t} bubbleIndex={b} bubbleCount={3} cardsUp={false} />);
      expect(
        container.querySelectorAll('.milli-stage-blink').length,
        `Q${t} ${b}번째 줄(${milliPoseFor(t, b, 3)})에 깜빡임 패치가 섰다`,
      ).toBe(0);
      expect(container.querySelectorAll('img').length, '그림은 포즈 한 장뿐이다').toBe(1);
    }
  }
});

test('④ 말풍선이 넘어가면 포즈도 넘어간다 — 굳어 보이면 안 된다', () => {
  const poses = [0, 1, 2].map((b) => {
    cleanup();
    const { container } = render(<StageMilli turn={3} bubbleIndex={b} bubbleCount={3} cardsUp={false} />);
    return root(container).getAttribute('data-stage-milli');
  });
  expect(new Set(poses).size, `세 줄이 ${new Set(poses).size}가지 포즈만 썼다`).toBe(3);
});

test('🔴 ⑤ 상자는 캔버스 비율 — 안 그러면 팔 벌린 포즈가 화면 밖으로 나간다', () => {
  const { container } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
  expect(
    root(container).style.aspectRatio.replace(/\s/g, ''),
    '스프라이트 공통 캔버스 962×920 — 폰에서 좌측 −27px·−29px 실측 사고 2회의 원인이 이 상자였다',
  ).toBe('962/920');
});

test('자리는 ADR-0060 확정 표 — 왼쪽·바닥은 그대로, **높이만** 줄었다', () => {
  const { container } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
  const cn = root(container).className;
  /* 🔴 폰 왼쪽은 −63 → **−54**(편집장 확정 2026-10-01). 몸짓 12장이 팔을 벌리며 잉크가
     넓어져 세 포즈의 손끝이 잘렸다 — 경위는 `milliStagePose.ts` 의 `MILLI_INK_LEFT` 주석. */
  for (const c of ['left-[-25px]', 'bottom-[80px]', 'md:left-[-34px]', 'md:bottom-[15px]'])
    expect(cn, `${c} 가 없다 — 표를 안 따르면 밀리가 땅에서 뜨거나 화면 밖으로 나간다`).toContain(c);
});

/*
 * 🔴 **높이는 표의 숫자가 아니라 «공식»이다** (편집장 지시 2026-10-06, 런칭 D-1).
 *
 * 지시: 「모바일에서 밀리 크기를 더 줄일 거야 … 지금 보면 모바일에서 **첫 버블이 완전
 * 가려진다**」. 실측으로 재현됐다 — 390×667 에서 띠(102px)의 **60px(59%)이 밀리 위**였고,
 * 버블은 `justify-end` 라 아래부터 쌓이므로 **첫 버블이 정확히 그 자리**였다.
 * 데스크톱(1280×800)도 **111px** 겹쳤다.
 *
 * 그래서 높이를 고정값이 아니라 **상한 ∧ 공식**으로 둔다 — 화면이 짧아지면 자동으로 더
 * 작아져 **겹침이 구조적으로 불가능**하다. 상한(240·280)은 심미 판정이라 바뀔 수 있고,
 * 공식의 상수(387·272)는 띠·보드 치수에서 나온 것이라 **그쪽이 바뀌면 같이 고쳐야 한다.**
 */
test('🔴 [겹침 금지] 높이가 상한과 공식 중 작은 쪽이다 — 짧은 화면에서 자동으로 더 작아진다', () => {
  const { container } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
  const cn = root(container).className;
  /* 🔴 **폰만 공식이다 — 데스크톱은 확정 표 그대로** (편집장 2026-10-06 정정):
     「데스크탑은 밀리 크기는 그대로. **모바일에서만** 줄이라는 것이었다 — 버블에 높이가
     더 필요하면 그걸 위해서」. 데스크톱 띠는 265px 라 모자라지 않고, 가로로도 띠(left 395)와
     밀리(오른끝 ≈464)가 거의 안 겹친다 — 그 판단이 실측으로 맞았다. */
  /* 🔴 `max(0px, …)` 가 **반드시** 있어야 한다 — 없으면 화면이 387px 보다 짧을 때 음수가 되어
     CSS 가 정의되지 않은 값을 받는다(아이폰 SE 가로 375px, 챗은 가로모드 잠금이 없다). */
  expect(cn, '폰 높이가 공식으로 묶여 있지 않다').toContain('h-[min(160px,max(0px,calc(100dvh_-_387px)))]');
  expect(cn, '데스크톱은 확정 표 476 그대로여야 한다').toContain('md:h-[476px]');
  expect(cn, '옛 폰 고정 높이가 남아 있다').not.toContain('h-[340px]');
});

test('🔴 [겹침 금지] 공식이 실제로 겹침 0을 준다 — 화면 높이 전수', () => {
  /* 겹치지 않는 조건: 밀리높이 + 바닥여백 ≤ 띠 아랫변(화면 아래로부터).
     폰   바닥 80 · 띠 아랫변 = min(449, H − 307)
     데스크 바닥 15 · 띠 아랫변 = min(317, H − 257)
     (205·155 = 헤더+보드 높이 실측 · 102 = 띠 최소 3줄) */
  /* 🔴 폰만 센다. 읽는 동안 띠 아랫변은 `PHONE_BAND_BOTTOM_READING`(240 = 바닥 80 + 밀리 160)
     이고, 밀리는 `min(160, H−387)` 이다. 데스크톱은 세로로 겹치지만 **가로로 비켜 있어**
     글을 안 가린다(실측) — 그래서 이 전수에서 뺀다. */
  /* 🔴 **320 부터 센다** (검수 지적 2026-10-06). 종전엔 560 부터 세서 **깨지는 구간을
     통째로 빼고** 있었다 — 챗은 가로모드 잠금이 없고 아이폰 SE 가로가 **375px** 다.
     그 구간에서 `100dvh − 387` 이 음수가 되어 밀리가 0 으로 클램프됐다(실측). */
  const phoneMilli = (H: number) => Math.min(160, Math.max(0, H - 387));
  const phoneBandBottom = (H: number) => Math.min(240, Math.max(0, (H - 205) - 102));
  for (let H = 320; H <= 1200; H += 1) {
    expect(phoneMilli(H) >= 0, `${H}px 에서 밀리 높이가 음수다 — CSS 가 정의되지 않은 값을 받는다`).toBe(true);
    expect(phoneMilli(H) + 80 <= phoneBandBottom(H) || phoneMilli(H) === 0,
      `폰 ${H}px 에서 밀리가 띠를 덮는다`).toBe(true);
  }
  /* 실측 앵커 — 667×375 가로(아이폰 SE)에서 밀리는 **0** 이고 그게 의도다.
     바닥을 72px 로 깔면 그 화면에서 띠를 52px 덮는다(산술로 반증했다). */
  expect(phoneMilli(375), '375px 에서 밀리가 0 이 아니다').toBe(0);
});

test('🔴 말풍선을 가리지 않는다 — 밀리는 「톡!」(z-8)·띠(z-10)·보드(z-20) 아래다', () => {
  const { container } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
  expect(root(container).className, '위로 올라가면 밀리가 자기 말풍선을 가린다').toMatch(/z-\[5\]/);
});

test('그림이 실재하는 파일을 가리킨다 — 전 포즈', () => {
  for (let t = 1; t <= MILLI_STAGE_POSES.length; t++) {
    cleanup();
    const { container } = render(<StageMilli turn={t} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toMatch(/^\/characters\/milli-stage\/[0-9]{2}-[a-z-]+\.webp$/);
  }
});


/*
 * 🔴 **높이와 왼쪽은 한 쌍이다** (편집장 2026-10-06: 「밀리가 너무 왼쪽으로 치우쳐 있다」).
 *
 * `left` 의 뜻은 「**잉크**(실제 그림)가 화면 안쪽에서 시작하게 투명 여백만큼만 밀어낸다」이고,
 * 그 여백은 **폭에 비례**한다 — `MILLI_INK_LEFT`(0.1507) × 폭. 폭은 높이에 비례한다
 * (캔버스 962×920).
 *
 * 내가 높이만 340 → 160 으로 줄이고 `left` 를 그대로 둬서 폭이 356 → 167 이 됐는데도
 * 54px 을 밀어내 **밀리의 32% 가 화면 밖으로 잘렸다**(실측: 보이는 폭 113px).
 * 0.1507 × 167 ≈ **25** 로 고쳤다 → 잘림 **15%**, 보이는 폭 **142px**.
 *
 * 이 가드가 **그 비례를 센다** — 다음에 높이를 바꾸면 여기서 먼저 빨개진다.
 */
test('🔴 [한 쌍] 폰 왼쪽 오프셋이 높이에서 나온 잉크 비율과 맞는다', () => {
  const INK = 0.1507;              // MILLI_INK_LEFT
  const CANVAS = { w: 962, h: 920 };
  const { container } = render(<StageMilli turn={1} bubbleIndex={0} bubbleCount={3} cardsUp={false} />);
  const cn = root(container).className;

  const hCap = Number(/h-\[min\((\d+)px/.exec(cn)?.[1]);
  const left = Number(/(?:^|\s)left-\[-(\d+)px\]/.exec(cn)?.[1]);
  expect(Number.isFinite(hCap) && Number.isFinite(left), '높이 상한이나 left 를 못 읽었다').toBe(true);

  const width = hCap * CANVAS.w / CANVAS.h;
  const want = INK * width;
  expect(
    Math.abs(left - want) <= 2,
    `폰 left 가 ${left}px 인데 높이 ${hCap}px(폭 ${width.toFixed(0)}px)에서는 ` +
    `${want.toFixed(1)}px 이어야 한다 — 높이만 바꾸고 left 를 안 바꾸면 밀리가 화면 밖으로 잘린다`,
  ).toBe(true);
  /* 실측 앵커: 390 폭에서 보이는 폭이 **140px 이상**이어야 「치우쳐 보이지 않는다」. */
  expect(width - left >= 140,
    `보이는 폭이 ${(width-left).toFixed(0)}px — 140px 미만이면 치우쳐 보인다`).toBe(true);
});
