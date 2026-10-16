/**
 * chatStageDemoPick.test.tsx — **폰 시연이 「눌러 보는 것」으로 동작하는가.**
 *
 * 🔴 왜 이 파일이 필요한가 (2026-10-16 검수 2차 지적): 이번 개편의 전부가 **상호작용**인데
 *    자동 자[尺]가 **0건**이었다. 탭 → 아이 버블 → 결과, 다른 카드로 갈아타기, `aria-pressed`,
 *    포즈가 전부 내 브라우저 수동 실측에만 걸려 있었다 — 수동 실측은 **다음 사람에게 안 남는다.**
 *    `englishLandingFirstScreen.test.tsx` 는 시연이 **몇 개** 그려지는지만 센다.
 *
 * 무엇을 쥐나 (구조·행동이지 문구가 아니다 — 문구 대조는 `chatStageDemoCopy.test.ts`):
 *   ⑴ 누르기 전에는 아이 버블이 **없다**
 *   ⑵ 누르면 **고른 그 카드의 글**이 아이 버블로 서고, 그 **뒤에** 밀리가 답한다(순서까지)
 *   ⑶ **다른 카드를 누르면 그쪽으로 갈린다** — 잠기지 않는다(이 시연의 요지다)
 *   ⑶-b **고른 카드에 따라 이어지는 이야기가 다르다** — 이 칸이 파는 약속 그 자체인데
 *        여기에 자[尺]가 **0건**이었다(검수 6차)
 *   ⑶-c 그리고 **제 짝의** 이야기가 붙는다 — 둘을 맞바꿔도 안 걸렸다(검수 7차)
 *   ⑷ `aria-pressed` 가 고른 쪽 **하나만** true
 *   ⑸ 밀리 포즈가 **고른 것**을 따라 바뀐다(타이머가 아니라)
 *
 * ⚠️ jsdom 에는 레이아웃이 없다 — 넘침·겹침·크기는 **여기서 못 본다**(브라우저 실측 몫,
 *    `docs/charter/BASELINE.md` 의 전/후 표). 이 파일은 «무엇이 뜨는가»만 본다.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, fireEvent, within } from '@testing-library/react';
import { ChatStageDemo } from './ChatStageDemo';

afterEach(cleanup);

/**
 * 폰 블록만 본다 — 데스크탑 블록(`lg:block`)은 jsdom 에서도 같이 그려진다.
 *
 * 🔴 [검수 3차] 초판은 `.lg\:hidden` · `.grid button` · `p.bg-primary` 로 찾았다. **Tailwind
 *    클래스에 기대는 자[尺]** 라, 아이 버블 색을 토큰으로 바꾸는 **멀쩡한 리팩터**에
 *    「아이 버블이 없다」고 거짓 빨강이 난다. 그래서 컴포넌트에 `data-phone-demo`·`data-who`
 *    고리를 달고 **그것으로** 찾는다 — 면이 바뀌어도 「누구의 말인가」는 안 바뀐다.
 */
const phone = () => {
  const c = render(<ChatStageDemo fixedLang="en" />).container;
  const p = c.querySelector('[data-phone-demo]');
  expect(p, '폰 블록(`data-phone-demo`)이 없다 — 고리가 사라졌으면 이 자[尺]도 같이 고칠 것').toBeTruthy();
  return p as HTMLElement;
};

/** 카드 = 폰 블록 안의 버튼 전부(언어 스위치는 `fixedLang` 이라 안 그려진다). */
const cards = (p: HTMLElement) => [...p.querySelectorAll('button')] as HTMLButtonElement[];
const labelOf = (b: HTMLButtonElement) => b.textContent?.trim() ?? '';
/** 대화 한 줄씩 — 누가 말했는지와 무엇을 말했는지. 순서가 보존된다. */
const talk = (p: HTMLElement) =>
  [...p.querySelectorAll('[aria-live] [data-who]')].map((e) => ({
    who: e.getAttribute('data-who'),
    text: e.textContent?.trim() ?? '',
  }));
const kidBubbles = (p: HTMLElement) => talk(p).filter((t) => t.who === 'kid').map((t) => t.text);
const milliPose = (p: HTMLElement) =>
  (p.querySelector('img[src*="milli-stage"]') as HTMLImageElement | null)?.getAttribute('src') ?? '';

describe('폰 시연 — 부모가 직접 눌러 보는 한 갈림길', () => {
  it('카드가 **두 장** 있고 둘 다 누를 수 있다 — 시연이 「보는 것」이 아니다', () => {
    const p = phone();
    const b = cards(p);
    /* 🔴 이 숫자가 자[尺] 전체의 바닥이다 — 0 이 되면 아래 단정이 전부 헛돈다. */
    expect(b.length, '폰 블록의 버튼이 2개가 아니다').toBe(2);
    for (const x of b) expect(x.tagName).toBe('BUTTON');
  });

  it('누르기 전에는 아이 버블이 없다 — 아이가 고른 척하지 않는다', () => {
    expect(kidBubbles(phone())).toEqual([]);
  });

  it('🔴 누르면 **그 카드의 글**이 아이 버블로 서고, 그 **뒤에** 밀리가 이야기를 잇는다', () => {
    const p = phone();
    const [first] = cards(p);
    const want = labelOf(first);

    /* 누르기 전 — 아이는 아직 아무 말도 안 했다. */
    expect(talk(p).every((t) => t.who === 'milli'), '누르기 전에 아이 말이 있다').toBe(true);

    fireEvent.click(first);

    /* 🔴 「고른 글이 뜬다」로는 모자란다 — **아이 말 뒤에 밀리가 답해야** 「이야기가 이어진다」다.
       그래서 **마지막 두 줄**을 못 박는다: 고른 글(아이) → 이어지는 말(밀리).
       ⚠️ [검수 5차] 처음엔 `['milli','kid','milli']` 로 **창 전체**를 박았는데, 그건
          `WINDOW_SM`(지금 3)에 묶인다 — 창을 4로 넓히기만 해도 이야기는 멀쩡한데 빨개진다.
          의도는 「아이 말 뒤에 밀리가 답한다」이지 「창에 세 줄」이 아니다. */
    const after = talk(p);
    expect(after.slice(-2).map((t) => t.who), '고른 글 뒤에 밀리가 답하지 않는다').toEqual(['kid', 'milli']);
    expect(after.at(-2)!.text, '아이 버블이 고른 카드의 글이 아니다').toBe(want);
    expect(after.at(-1)!.text, '고른 뒤 이어지는 말이 비었다').not.toBe('');
    expect(after.at(-1)!.text, '이어지는 말이 고른 글을 그대로 되풀이한다').not.toBe(want);
  });

  it('🔴 다른 카드를 누르면 **그쪽으로 갈린다** — 잠그지 않는다(이 시연의 요지)', () => {
    const p = phone();
    const [a, b] = cards(p);
    fireEvent.click(a);
    const afterA = kidBubbles(p);
    fireEvent.click(b);
    const afterB = kidBubbles(p);
    expect(afterB).toContain(labelOf(b));
    expect(afterB).not.toContain(labelOf(a));
    expect(afterB, '다른 카드를 눌러도 화면이 그대로다 — 잠겼다').not.toEqual(afterA);
  });

  /* 🔴 [검수 6차] 위 단정은 **아이 버블**만 본다. 고른 글이 바뀌는 건 당연하고(라벨이 다르니까),
     이 칸이 랜딩에서 파는 약속은 그게 아니다 — **「고른 대로 이야기가 달라진다」** 다.
     컴포넌트가 어느 카드를 누르든 **같은 결과 줄**을 띄워도 위 테스트는 초록이었다.
     복사 테스트도 두 결과 문구가 «원문인지»만 보지 «어느 카드에 어느 줄이 붙는지»는 안 본다.
     즉 이 제품의 핵심 약속에 자[尺]가 **0건**이었다. 처음부터 비어 있던 자리다. */
  it('🔴 고른 카드에 따라 **이어지는 이야기가 다르다** — 이 칸이 파는 약속 그 자체', () => {
    const p = phone();
    const [a, b] = cards(p);
    const lastMilli = () => talk(p).filter((t) => t.who === 'milli').at(-1)!.text;

    fireEvent.click(a);
    const storyA = lastMilli();
    fireEvent.click(b);
    const storyB = lastMilli();

    expect(storyA, 'a 를 고른 뒤 이어지는 말이 비었다').not.toBe('');
    expect(storyB, 'b 를 고른 뒤 이어지는 말이 비었다').not.toBe('');
    expect(storyB, '어느 카드를 눌러도 **같은 이야기**가 이어진다 — 「고른 대로 달라진다」가 거짓이다')
      .not.toBe(storyA);

    /* 되돌아가면 a 의 이야기로 **되돌아와야** 한다 — 결과가 「고른 것」의 함수라는 뜻이다. */
    fireEvent.click(a);
    expect(lastMilli(), 'a 로 되돌아갔는데 이야기가 안 돌아온다').toBe(storyA);
  });

  /* 🔴 [검수 7차] 위 단정으로도 **서로 바꿔 붙이면** 통과한다 — 별 카드에 요정 이야기,
     요정 카드에 별 이야기. 두 줄이 «다르다»와 «제 짝이다»는 다른 말이고,
     부모가 보는 거짓은 후자다. 실제로 `picked === 0` 의 두 갈래를 맞바꿔 심어 보니
     **두 자[尺] 모두 0건**이었다(상호작용 0 · 복사 0).
     ⚠️ 낱말을 여기 박지 않는다(「baby star」 같은 것) — 문구가 바뀌면 멀쩡한데 빨개진다.
        **라벨 둘을 갈라 주는 낱말**을 그 자리에서 뽑아 쓴다. */
  it('🔴 **제 짝의** 이야기가 붙는다 — 두 갈래를 맞바꿔도 안 걸리던 자리', () => {
    const p = phone();
    const [a, b] = cards(p);
    const words = (t: string) => new Set(t.toLowerCase().match(/[a-z가-힣]+/g) ?? []);
    const only = (mine: string, other: string) =>
      [...words(mine)].filter((w) => w.length > 2 && !words(other).has(w));

    const markA = only(labelOf(a), labelOf(b));
    const markB = only(labelOf(b), labelOf(a));
    /* 🔴 바닥 — 두 라벨이 서로를 갈라 주는 낱말이 없으면 아래가 **헛돈다**. */
    expect(markA.length, `a 라벨에만 있는 낱말이 없다(${labelOf(a)} / ${labelOf(b)})`).toBeGreaterThan(0);
    expect(markB.length, 'b 라벨에만 있는 낱말이 없다').toBeGreaterThan(0);

    const lastMilli = () => talk(p).filter((t) => t.who === 'milli').at(-1)!.text.toLowerCase();

    fireEvent.click(a);
    expect(markA.some((w) => lastMilli().includes(w)),
      `a 를 골랐는데 이어지는 말이 a 를 안 가리킨다 — 두 이야기가 바뀌어 붙었나? [${markA}] ← "${lastMilli()}"`).toBe(true);

    fireEvent.click(b);
    expect(markB.some((w) => lastMilli().includes(w)),
      `b 를 골랐는데 이어지는 말이 b 를 안 가리킨다 [${markB}] ← "${lastMilli()}"`).toBe(true);
  });

  it('`aria-pressed` 가 고른 쪽 **하나만** true', () => {
    const p = phone();
    const b = cards(p);
    expect(b.map((x) => x.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
    fireEvent.click(b[1]);
    expect(b.map((x) => x.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    fireEvent.click(b[0]);
    expect(b.map((x) => x.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  });

  it('🔴 밀리 포즈가 **고른 것**을 따라 바뀐다 — 타이머가 아니다', () => {
    const p = phone();
    const asking = milliPose(p);
    expect(asking, '밀리 그림을 못 찾았다').toBeTruthy();
    const b = cards(p);
    fireEvent.click(b[0]);
    const pose0 = milliPose(p);
    fireEvent.click(b[1]);
    const pose1 = milliPose(p);
    expect(pose0).not.toBe(asking);
    expect(pose1).not.toBe(pose0);
    /* 🔴 되돌아가면 **같은 얼굴**이어야 한다 — 포즈가 「고른 것」의 함수라는 뜻이다.
       타이머에 묶여 있으면 이 단정이 깨진다(그게 검수 1차가 잡은 결함이었다). */
    fireEvent.click(b[0]);
    expect(milliPose(p)).toBe(pose0);
  });

  it('대화 칸이 `aria-live="polite"` 다 — 눌러서 선 줄이 읽기 도구에도 전해진다', () => {
    expect(phone().querySelector('[aria-live="polite"]')).toBeTruthy();
  });

  it('밀리 그림은 `aria-hidden` 이다 — 장식이 읽히지 않는다', () => {
    const p = phone();
    const img = p.querySelector('img[src*="milli-stage"]')!;
    expect(img.closest('[aria-hidden]'), '밀리가 aria-hidden 밖에 있다').toBeTruthy();
  });

  it('카드 버튼의 이름은 **라벨 글**이다 — 읽기 도구가 무엇을 고르는지 말한다', () => {
    for (const b of cards(phone())) expect(within(b).queryByText(/\S/)).toBeTruthy();
  });
});
