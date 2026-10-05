import { test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent, screen } from '@testing-library/react';
import { createRef } from 'react';
import { StudioChatLog } from './StudioChatLog';
import type { Message } from '@/pages/StoryStudio';
import type { BuiltInCharacter } from '@/lib/characterModels';

/**
 * [살아 있는 무대] 말풍선 **띠**의 행동 가드 — ADR-0060.
 *
 * 🔴 왜 «행동»인가: 같은 개편의 배경 영상에서, 「코드에 그 속성이 있다」만 보는 테스트가
 *    진짜 결함 셋을 **전부 통과시켰다**(검수 FAIL 2026-09-27). 그래서 여기는 오직
 *    «화면에 무엇이 서는가»만 본다 — 종이인가 유리인가, 몇 줄이 서는가, 무엇이 안 서는가.
 *
 * 계약 여섯:
 *  ① 띠에는 **지금 하는 말 한 턴만** 산다 — 히스토리·아이 답은 보드가 대신 남긴다
 *  ② 말풍선은 **찢은 종이**(유리 아님) · 아바타·이름표 없음(밀리 본인이 아래 선다)
 *  ③ 지난 줄은 **위로 작아지며** 남는다 — 왼쪽 끝은 고정
 *  ④ 폰은 3줄 — 넘치면 **가장 오래된** 줄이 데스크톱 전용으로 물러난다
 *  ⑤ 🔴 편지/초상 소포는 띠를 **끄지 않는다** — 띠 밖(보드 위)에 가운데로 들어 올린다
 *     (2026-10-01 개정. 종전 「띠가 물러난다」는 한 턴 내내 옛 챗을 되돌렸다)
 *  ⑥ 🔴 flag OFF 면 **한 군데도 안 바뀐다**(절대룰 #6 폴백 경로)
 */

let flagOn = true;
vi.mock('@/lib/livingStageFlag', () => ({ isLivingStageEnabled: () => flagOn }));
/* 무대 = sprout + companion. 이 파일은 무대 안의 «띠»만 보므로 companion 은 항상 ON. */
vi.mock('@/lib/companionFlag', () => ({ isCompanionChatEnabled: () => true }));

beforeEach(() => {
  flagOn = true;
});
afterEach(cleanup);

const CHARACTER = {
  id: 'custom',
  name: '루루',
  description: '',
  color: '',
  imageUrl: '/characters/author-face.webp',
} as BuiltInCharacter;

const FOUR = ['첫째 줄이야', '둘째 줄이야', '셋째 줄이야', '넷째 줄이야?'];

function props(over: Partial<Parameters<typeof StudioChatLog>[0]> = {}) {
  return {
    messages: [],
    sayBubbles: [],
    revealedBubbleCount: 0,
    character: CHARACTER,
    isLoading: false,
    onStage: true,
    messagesEndRef: createRef<HTMLDivElement>(),
    containerRef: createRef<HTMLDivElement>(),
    ...over,
  } as Parameters<typeof StudioChatLog>[0];
}

/**
 * 화면에 선 **글 쪽지**들의 글귀 — 순서 그대로.
 *
 * 🔴 `[data-stage-paper-dots]` 는 뺀다. 2026-10-01 부터 대기 「…」도 **같은 종이**로 그린다
 *    (편집장: 띠 안에서 「…」만 옛 아바타+회색 알약이었다). 종이인 것은 맞지만 **줄이 아니라
 *    «다음 줄을 쓰는 중»이라는 표시**라, 여기 섞이면 「폰 3줄」 상한 검사가 한 줄을 잘못 센다.
 */
const papers = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-stage-paper]:not([data-stage-paper-dots])')].map(
    (e) => e.textContent,
  );

/** 대기 「…」 종이 — 띠 안에서 옛 모습으로 새지 않는지 보는 전용 선택자. */
const dotPapers = (c: HTMLElement) => [...c.querySelectorAll('[data-stage-paper-dots]')];

/** 한 턴(마지막 AI) + 그 앞의 히스토리 + 아이 답 하나. */
const HISTORY: Message[] = [
  { id: 'h1', text: '옛날 이야기', isAI: true, sayBubbles: ['지난 턴 말이야'] },
  { id: 'h2', text: '나는 용이 좋아', isAI: false },
  { id: 'm1', text: FOUR.join(' '), isAI: true, sayBubbles: FOUR },
];

test('🔴 ① 지난 턴도 **아이 답도** 띠에 남는다 — 올리면 보인다 (스크롤 ⓐ)', () => {
  /**
   * 🔴 **계약 2차 개정 2026-10-05.**
   *    1차(10-01) 「스크롤하면 이전 텍스트들은 위에서 볼 수 있어야 해」 → 지난 AI 턴이 남는다.
   *    2차(10-05) 「예전 텍스트를 스크롤 위로 하면 **선택한 카드랑 텍스트** 기존에 보였잖아,
   *               그 구간을 유지하자」 → **아이 답도 남는다.**
   *
   *    1차 때 적어 둔 「아이 답은 끝내 안 남는다(보드가 그림으로 남긴다)」는 **뒤집혔다.**
   *    보드는 **그림만** 남기고 «무슨 말이었는지»는 안 남긴다 — 스크롤백이 하던 일은 그게 아니었다.
   *    조용히 바꾸면 다음 사람이 1차 주석을 보고 되돌린다. 그래서 두 차례를 다 적는다.
   */
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  const shown = papers(container);
  expect(shown, '올려서 볼 수 있어야 한다').toContain('지난 턴 말이야');
  expect(container.textContent, '🔴 아이 답이 보여야 한다 — 그 구간을 되살린 것이 이 개정이다')
    .toContain('나는 용이 좋아');
  expect(shown.length, '종이 줄은 AI 것만 센다 — 지난 턴 1줄 + 마지막 턴 4줄').toBe(5);
});

test('🔴 아이 답은 띠에서도 **아바타·이름표 없이** 온다 — 무대는 동그란 얼굴을 안 쓴다', () => {
  /**
   * 🔴 종전엔 아이 버블이 띠에 아예 안 와서 이 규율이 **AI 쪽에만** 걸려 있었다.
   *    들여보내면서 같이 걸지 않으면 왼쪽은 깨끗한데 **오른쪽만 동그란 얼굴**이 뜬다.
   */
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  /**
   * 🔴 **`<img>` 만 세면 안 잡힌다** — 검수 지적 2026-10-05, 그리고 내가 그 함정에 걸렸다.
   *    `AvatarPortrait` 는 `imageUrl` 이 없으면 **빈 자리가 아니라 `<Mascot>`**(코랄 원 + SVG 얼굴)을
   *    그린다. 그래서 「URL 을 비우면 아바타가 사라진다」는 내 전제가 틀렸고, `src` 만 보던 단언은
   *    **아바타가 떠 있는데도 초록**이었다. 나는 그 초록을 편집장께 「아바타 0개」로 보고했다.
   *    이제 **아바타가 설 수 있는 모든 모양**을 센다: 그림이든 SVG 마스코트든.
   */
  const imgs = [...container.querySelectorAll('img')].map((i) => i.getAttribute('src') ?? '');
  expect(imgs.some((s) => s.includes('author-face')), '아이 아바타 그림이 띠에 떴다').toBe(false);
  expect(
    container.querySelectorAll('.animate-bob').length,
    '🔴 마스코트 폴백이 떴다 — `imageUrl` 을 비우는 것으로는 아바타가 안 사라진다',
  ).toBe(0);
  expect(container.querySelectorAll('svg').length, '띠에 SVG 얼굴이 있다').toBe(0);
  expect(container.textContent, '아이 이름표가 띠에 떴다').not.toContain('보리');
});

test('🔴 ① 지난 턴의 **버튼 블록**은 안 남는다 — 옛 선택지를 다시 누르면 안 된다', () => {
  const msgs: Message[] = [
    { id: 'g', text: '게임 할래?', isAI: true, block: 'game-offer',
      gameOffer: { question: 1, cardIdx: 0 } } as Message,
    { id: 'r', text: '앗, 잠깐 멈췄어.', isAI: true, block: 'retry-notice', retryAction: 'held-question' },
    { id: 'q', text: '지금 질문', isAI: true, sayBubbles: ['지금 질문'] },
  ];
  const { container } = render(<StudioChatLog {...props({ messages: msgs, onRetryHeldQuestion: () => {} })} />);
  expect(container.textContent, '지나간 재시도 버튼이 되살아나면 안 된다').not.toContain('앗, 잠깐 멈췄어.');
  expect(papers(container)).toEqual(['지금 질문']);
});

test('🔴 ② 말풍선은 찢은 종이 — 유리(material-thick-milli)는 한 장도 없다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  expect(container.querySelectorAll('[data-stage-paper]').length).toBeGreaterThan(0);
  expect(
    container.querySelectorAll('.material-thick-milli').length,
    '유리는 장면 영상을 비춰 장면마다 다른 색이 된다 — 무대에서는 종이다',
  ).toBe(0);
});

test('🔴 ② 띠에는 아바타도 이름표도 없다 — 화자는 아래 선 밀리다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  expect(container.querySelectorAll('img').length, '얼굴 칩이 붙으면 종이 쪽지로 안 읽힌다').toBe(0);
  expect(container.textContent).not.toContain('밀리');
});

test('🔴 ③ 줄은 **전부 같은 크기**다 — 흐림은 줄 번호가 아니라 위치(마스크)가 맡는다', () => {
  /**
   * 🔴 계약 개정 2026-10-01 — 종전은 「지난 줄은 작아지며 흐려진다」(scale .9→.74 ·
   *    opacity .68→.26)였다. 그 흐림은 **스크롤이 없어서** 있던 장치다. 올려 볼 수 있게 되면
   *    **26% 로 흐려진 글은 못 읽는다** — 「위에서 볼 수 있어야 해」의 목적이 읽는 것이다.
   *    같은 의도(위로 갈수록 사라진다)를 `.stage-band-fade` 마스크가 **위치로** 맡는다.
   */
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  const wraps = [...container.querySelectorAll<HTMLElement>('[data-stage-paper]')].map(
    (p) => p.parentElement!,
  );
  for (const w of wraps) {
    expect(w.style.transform, '올려서 읽을 글이 작아져 있으면 안 된다').toBe('scale(1)');
    expect(w.style.opacity === '' || w.style.opacity === '1', '흐려져 있으면 못 읽는다').toBe(true);
  }
  expect(wraps[0].style.transformOrigin, '왼쪽 끝은 여전히 고정이다').toBe('0 50%');
});

test('🔴 ③ 띠 위쪽이 **마스크로 사라진다** — 보드에 닿기 전에', () => {
  /* 보드 칸이 반투명이라(rgba(255,255,255,.34)) 층 순서만으로는 비쳐 보인다 —
     편집장이 시안에서 바로 잡아낸 지점이다. */
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  const root = container.firstElementChild as HTMLElement;
  expect(root.className, '마스크가 없으면 말풍선이 보드 밑에서 비쳐 겹쳐 보인다')
    .toMatch(/stage-band-fade/);
});

test('🔴 ④ 줄 수 상한이 없다 — 넘치는 것은 **스크롤**이 받는다', () => {
  /**
   * 🔴 계약 개정 2026-10-01 — 종전은 「폰 3줄, 넘치면 가장 오래된 줄이 물러난다」였다.
   *    자르면 「올려서 본다」가 성립하지 않는다. 띠가 보드를 덮는 것은 상한이 아니라
   *    **고정된 `top` + 스크롤 + 마스크**가 막는다.
   */
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  const wraps = [...container.querySelectorAll<HTMLElement>('[data-stage-paper]')].map(
    (p) => p.parentElement!,
  );
  expect(wraps.filter((w) => w.className.includes('hidden')).length,
    '감춘 줄이 있으면 올려도 안 보인다').toBe(0);
  const root = container.firstElementChild as HTMLElement;
  expect(root.className, '스크롤이 없으면 넘친 줄을 볼 길이 없다').toMatch(/overflow-y-auto/);
  /* 🔴 2026-10-01 실측: `top-[145px]` 는 **보드 높이를 두 번 셌다.** 이 상자의 기준 상자
     (`offsetParent`)가 이미 보드 **아래**에서 시작하는데(폰 390×844 에서 y=205) 거기서 또
     145 를 내려가, 띠가 **45px** 로 눌리고 자리도 틀렸다(시안은 250px). `top-0` 이면
     보드 아랫변 바로 아래에서 시작한다 — 실측 205~395 = 190px.
     계약은 그대로다: **위가 묶여 있어야** 상자가 내용만큼 자라 보드를 덮지 않는다. */
  expect(root.className, '위가 안 묶이면 상자가 내용만큼 자라 보드를 덮는다').toMatch(/\btop-(0|\[\d+px\])/);
});

test('두 줄뿐인 흔한 턴은 아무것도 물러나지 않는다', () => {
  const two = ['하나야', '둘이야'];
  const { container } = render(
    <StudioChatLog {...props({ messages: [{ id: 'm', text: two.join(' '), isAI: true, sayBubbles: two }] })} />,
  );
  expect(papers(container)).toEqual(two);
  const wraps = [...container.querySelectorAll<HTMLElement>('[data-stage-paper]')].map((p) => p.parentElement!);
  expect(wraps.filter((w) => w.className.includes('hidden')).length).toBe(0);
});

/**
 * 🔴 ⑤ **소포는 띠를 끄지 않는다 — 소포만 들어 올린다** (편집장 2026-10-01, 계약 개정)
 *
 * 종전 계약은 「미소비 소포가 있으면 띠가 물러난다」였다. 의도는 「소포가 뜨는 **순간**」이었는데
 * 「미소비」의 실제 길이는 **편지 배달 → 다음 질문 도착 = 한 턴 전체**였고, 그 내내 화면이
 * 통째로 옛 챗으로 돌아갔다(아바타·이름표·유리 말풍선·아이 답). 편집장이 폰에서 보고
 * 「이게 이전꺼랑 이번거랑 코드가 섞여있어」라고 한 것이 이것이다.
 *
 * 새 계약: **띠는 띠로 남고, 소포만 띠 밖에 가운데로 뜬다.**
 */
const withParcel: Message[] = [
  ...HISTORY,
  { id: 'p', text: '편지가 왔어', isAI: true, block: 'character-reveal', revealPhase: 'done' },
];

test('🔴 ⑤ 소포가 떠 있어도 **띠는 띠로 남는다** — 옛 챗이 돌아오지 않는다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: withParcel })} />);
  expect(papers(container).length, '소포 창에서도 말은 찢은 종이다').toBeGreaterThan(0);
  expect(
    container.querySelectorAll('.material-thick-milli').length,
    '🔴 이 숫자가 0이 아니면 옛 유리 말풍선이 돌아온 것이다 — 편집장이 본 그 화면',
  ).toBe(0);
  /* 🔴 [2026-10-05] 여기 있던 「아이 답은 띠에 없다」 단언을 **뺐다** — 계약이 뒤집혔다
     (편집장: 「선택한 카드랑 텍스트 … 그 구간을 유지하자」). 이 테스트가 지키는 것은
     「소포가 떠도 **옛 유리 말풍선**이 돌아오지 않는다」 하나이고, 그 단언은 위에 그대로 있다.
     ⚠️ 단언을 지울 때는 **무엇을 안 지키게 됐는지**를 적는다 — 안 적으면 다음 사람이
        「원래 없었나 보다」로 읽는다. 아이 답이 띠에 오는지는 위 ① 테스트가 센다. */
});

test('🔴 ⑤ 소포는 띠 **밖**에 뜬다 — 띠 안은 스크롤 상자라 넣으면 같이 스크롤된다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: withParcel })} />);
  expect(container.textContent, '소포가 화면에 서야 한다').toContain('편지가 왔어');

  const parcelText = [...container.querySelectorAll('*')].find(
    (e) => e.children.length === 0 && e.textContent?.includes('편지가 왔어'),
  )!;
  expect(parcelText, '소포 글이 DOM 에 없다').toBeTruthy();

  /* 소포에서 위로 올라가며 띠 껍데기(절대배치 스크롤 상자)를 만나면 안 된다 —
     만나면 그 안에 그려진 것이고, 좁은 띠에서 잘리거나 말과 같이 스크롤돼 버린다. */
  let el: HTMLElement | null = parcelText as HTMLElement;
  let insideBand = false;
  while (el && el !== container) {
    if (el.className?.includes?.('stage-band-fade') && el.className.includes('absolute')) {
      insideBand = true;
      break;
    }
    el = el.parentElement;
  }
  expect(insideBand, '🔴 소포가 띠 안에 있다 — 잘린다').toBe(false);
});

test('🔴 ⑤ 소포가 보드보다 **위**에 뜬다 — 이 순간은 «가운데 놓인 사물»이다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: withParcel })} />);
  const overlay = container.querySelector<HTMLElement>('[data-stage-parcel]');
  expect(overlay, '소포 오버레이가 없다').toBeTruthy();
  const z = Number(overlay!.className.match(/z-\[?(\d+)/)?.[1] ?? 0);
  expect(z, `보드(z-20)보다 위여야 한다 — 지금 z-${z}`).toBeGreaterThan(20);
});

test('🔴 ⑤ 소포가 **두 번** 그려지지 않는다 — 띠 안 복사본이 남으면 두 장이 된다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: withParcel })} />);
  const hits = [...container.querySelectorAll('*')].filter(
    (e) => e.children.length === 0 && e.textContent?.trim() === '편지가 왔어',
  );
  expect(hits.length, `소포 글이 ${hits.length}곳 — 한 곳이어야 한다`).toBe(1);
});

test('🔴 ⑤ 소포가 소비되면(다음 질문 도착) 오버레이가 사라진다', () => {
  const consumed: Message[] = [
    ...withParcel,
    { id: 'q2', text: '다음 질문이야', isAI: true, sayBubbles: ['다음 질문이야'] },
  ];
  const { container } = render(<StudioChatLog {...props({ messages: consumed })} />);
  expect(container.textContent, '소비된 소포는 더 안 뜬다').not.toContain('편지가 왔어');
  expect(papers(container)).toContain('다음 질문이야');
});

test('🔴 ⑤ flag OFF 면 소포가 **종전처럼 흐름 안에** 그려진다 — 폴백 경로 불변(절대룰 #6)', () => {
  flagOn = false;
  const { container } = render(<StudioChatLog {...props({ messages: withParcel })} />);
  expect(container.querySelectorAll('[data-stage-parcel]').length, 'OFF 면 오버레이가 없다').toBe(0);
  expect(container.textContent).toContain('편지가 왔어');
  const root = container.firstElementChild as HTMLElement;
  expect(root.className).toMatch(/overflow-y-auto/);
});

test('🔴 ⑥ flag OFF — 종이 0장, 유리 그대로, 히스토리도 아이 답도 남는다', () => {
  flagOn = false;
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  expect(container.querySelectorAll('[data-stage-paper]').length, 'OFF 면 종이가 없다').toBe(0);
  expect(container.querySelectorAll('.material-thick-milli').length).toBeGreaterThan(0);
  expect(container.textContent, 'OFF 면 히스토리가 그대로 보인다').toContain('지난 턴 말이야');
  expect(container.textContent).toContain('나는 용이 좋아');
  const root = container.firstElementChild as HTMLElement;
  expect(root.className).toMatch(/overflow-y-auto/);
});

test('🔴 ⑥ 무대가 아니면(onStage=false) 플래그가 켜져도 띠가 아니다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY, onStage: false })} />);
  expect(container.querySelectorAll('[data-stage-paper]').length).toBe(0);
  expect(container.textContent).toContain('지난 턴 말이야');
});

test('시퀀서 reveal 중에도 같은 계약 — 공개된 줄만 종이로 선다', () => {
  const { container } = render(
    <StudioChatLog
      {...props({
        messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true }],
        sayBubbles: FOUR,
        revealedBubbleCount: 2,
      })}
    />,
  );
  expect(papers(container), '아직 안 나온 줄이 미리 보이면 «한 줄씩»이 깨진다').toEqual([
    FOUR[0],
    FOUR[1],
  ]);
});


/**
 * 🔴 **jsdom 은 `pointer-events` 를 구현하지 않는다.** `fireEvent.click` 은 CSS 와 무관하게
 * 그 노드에 이벤트를 꽂으므로, 클릭 테스트만으로는 «껍데기의 pointer-events-none 이 버튼까지
 * 먹는» 결함을 **영영 못 잡는다** — 실제로 그 돌연변이를 넣었더니 16개가 전부 초록이었다
 * (2026-09-30 돌연변이 검증). 그래서 여기서는 **조상 사슬을 직접 걷는다**:
 * 버튼에서 위로 올라가며, `pointer-events-none` 을 만나기 전에 `pointer-events-auto` 를
 * 만나야 한다. 브라우저의 실제 계산과 같은 순서다(가까운 선언이 이긴다).
 *
 * ⚠️ 이건 프록시다 — 최종 판정은 실제 브라우저다(ADR-0060 Preview 육안 목록).
 */
function pointerEventsReach(el: HTMLElement, stopAt: HTMLElement): 'auto' | 'none' | 'inherit-default' {
  let node: HTMLElement | null = el;
  while (node) {
    /* 🔴 **토큰 단위로 본다.** `includes` 로 재면 `Button` 기본 클래스의
       `disabled:pointer-events-none` 같은 **변형 접두사까지 집혀** 멀쩡한 사슬이
       「막혔다」로 읽힌다(2026-09-30 실제로 이 오탐에 걸렸다). 변형은 조건부라
       기본 상태의 계산과 무관하다. */
    const tokens = String(node.className || '').split(/\s+/);
    if (tokens.includes('pointer-events-auto')) return 'auto';
    if (tokens.includes('pointer-events-none')) return 'none';
    if (node === stopAt) break;
    node = node.parentElement;
  }
  return 'inherit-default';
}

/* ────────────────────────────────────────────────────────────────────────────
 * 검수 FAIL 2026-09-30 이 열어 준 구멍 셋. 전부 «DOM 에 있다»가 아니라
 * «실제로 눌리는가 / 실제로 서 있는가»를 본다 — 앞의 열 개가 그걸 안 봐서 놓쳤다.
 * ──────────────────────────────────────────────────────────────────────────── */

test('🔴 띠 안의 재시도 버튼이 «눌린다» — 이게 Q1 실패 때 유일한 탈출구다', () => {
  const onRetry = vi.fn();
  const { container } = render(
    <StudioChatLog
      {...props({
        messages: [
          { id: 'r1', text: '앗, 이야기가 잠깐 멈췄어.', isAI: true, block: 'retry-notice', retryAction: 'first-question' },
        ],
        onRetryFirstQuestion: onRetry,
      })}
    />,
  );
  const btn = container.querySelector('button')!;
  expect(btn, '버튼이 서 있어야 한다').toBeTruthy();
  expect(
    pointerEventsReach(btn, container.firstElementChild as HTMLElement),
    '🔴 버튼에 닿기 전에 pointer-events-none 을 만나면, 보이기만 하고 «안 눌린다» — 아이가 막다른 길에 갇힌다',
  ).toBe('auto');
  fireEvent.click(btn);
  expect(onRetry, '보이기만 하고 안 눌리면 아이가 막다른 길에 갇힌다 — 껍데기의 pointer-events-none 이 안쪽까지 먹으면 이렇게 된다')
    .toHaveBeenCalledTimes(1);
});

test('🔴 띠 안의 게임 제안 버튼도 «눌린다»', () => {
  const onPlay = vi.fn();
  const onDecline = vi.fn();
  render(
    <StudioChatLog
      {...props({
        messages: [
          /* 실제 배달 모양 그대로 — 게임 제안은 `sayBubbles` 를 달고 온다(StoryStudio). */
          { id: 'g1', text: '놀이 하나 해 볼래?', isAI: true, block: 'game-offer',
            gameOffer: { question: 4, cardIdx: 0 }, sayBubbles: ['놀이 하나 해 볼래?'] },
        ],
        gameOfferReady: true,
        onGameOfferPlay: onPlay,
        onGameOfferDecline: onDecline,
      })}
    />,
  );
  const [play] = screen.getAllByRole('button');
  expect(
    pointerEventsReach(play, document.body.firstElementChild as HTMLElement),
    '재시도 버튼과 같은 사슬을 탄다 — 한쪽만 고치면 다른 쪽이 조용히 죽는다',
  ).toBe('auto');
  fireEvent.click(play);
  expect(onPlay).toHaveBeenCalledTimes(1);
});

test('🔴 소포 뒤에 재시도 안내가 붙어도 소포가 사라지지 않는다 (검수 지적)', () => {
  /**
   * 실재하는 경로: 초상 리빌이 끝나고 다음 질문 배달이 실패하면
   * `block: "retry-notice"` 가 소포 **뒤에** push 된다(StoryStudio deliverHeldQuestion).
   * 마지막 블록만 보고 판정하면 그 순간 띠가 켜지고, 소포는 `lastAiIdx` 가 정의상
   * character-reveal 을 건너뛰므로 필터에 걸려 사라진다 — 아이가 방금 본 자기 얼굴이 없어진다.
   * 소비 판정은 «block 없는 AI 질문이 왔는가»다(storyResume: 배열이 진실).
   */
  const msgs: Message[] = [
    { id: 'p', text: '편지가 왔어', isAI: true, block: 'character-reveal', revealPhase: 'done' },
    { id: 'r', text: '앗, 잠깐 멈췄어.', isAI: true, block: 'retry-notice', retryAction: 'held-question' },
  ];
  const { container } = render(<StudioChatLog {...props({ messages: msgs, onRetryHeldQuestion: () => {} })} />);
  expect(container.textContent, '소포는 아직 «소비되지 않았다» — 화면에 남아야 한다').toContain('편지가 왔어');
  expect(
    container.querySelector('[data-stage-parcel]'),
    '🔴 소포가 **들어 올려져** 있어야 한다 — 띠 안에 두면 잘린다',
  ).toBeTruthy();
  /* 🔴 계약 개정 2026-10-01: 종전엔 여기서 «띠가 물러난다»(absolute 아님)를 봤다.
     그 동작이 바로 한 턴 내내 옛 챗을 되돌린 결함이었다. 이제는 **띠가 그대로 띠**다. */
  expect(
    container.querySelectorAll('.material-thick-milli').length,
    '옛 유리 말풍선이 돌아오면 안 된다',
  ).toBe(0);
  expect(container.textContent, '재시도 버튼은 여전히 떠야 한다 — 유일한 탈출구다')
    .toContain('앗, 잠깐 멈췄어.');
});

/**
 * 🔴 **편지가 떠 있는 동안 띠는 비어 있다** — 2026-10-01 라이브 캡처로만 잡힌 결함(검수 지적).
 *
 * 암전(「불이 꺼진다」)은 **밝기를 낮출 뿐 글자를 지우지 않는다.** 그래서 「{이름}를 만나봐!」가
 * 띠의 질문 문장과 **글자끼리 겹쳐** 둘 다 안 읽혔다. 편집장이 고른 시안에는 말풍선이 없었다.
 *
 * ⚠️ 비우는 방식은 **투명도**여야 한다. 언마운트하면 `containerRef`·`messagesEndRef`·재시도
 *    버튼·타이핑 인디케이터가 같이 죽고(2026-09-30 검수 FAIL), `banded` 를 끄면 한 턴 내내
 *    옛 챗이 돌아온다(편집장이 폰에서 본 결함). 그 둘을 이 테스트가 같이 지킨다.
 */
test('🔴 편지가 떠 있으면 띠가 비워진다 — 글자끼리 겹치지 않게', () => {
  const msgs: Message[] = [
    { id: 'q', text: '어떻게 갈까?', isAI: true, sayBubbles: ['어떻게 갈까?'] },
    { id: 'p', text: '편지가 왔어', isAI: true, block: 'character-reveal', revealPhase: 'done' },
  ];
  const { container } = render(<StudioChatLog {...props({ messages: msgs })} />);
  /* ⚠️ `firstElementChild` 는 **편지 오버레이**다(컴포넌트가 프래그먼트라 소포가 먼저 온다).
     띠는 `stage-band-fade` 를 든 그 상자다 — 잘못 잡으면 늘 통과하는 가짜 가드가 된다. */
  const band = container.querySelector('.stage-band-fade') as HTMLElement;
  expect(band, '띠 상자를 찾지 못했다').toBeTruthy();
  expect(container.querySelector('[data-stage-parcel]'), '편지가 들어 올려져 있어야 한다').toBeTruthy();
  expect(band.className, '🔴 띠가 비워지지 않았다 — 큰 줄과 질문 문장이 겹친다').toMatch(/opacity-0/);
  expect(band.className, '🔴 띠를 끄면 안 된다 — 한 턴 내내 옛 챗이 돌아온다').toMatch(/absolute/);
});

test('편지가 없으면 띠는 **보인다** — 비우기가 눌러앉으면 아이 말이 영영 안 보인다', () => {
  const msgs: Message[] = [
    { id: 'q', text: '어떻게 갈까?', isAI: true, sayBubbles: ['어떻게 갈까?'] },
  ];
  const { container } = render(<StudioChatLog {...props({ messages: msgs })} />);
  const band = container.querySelector('.stage-band-fade') as HTMLElement;
  expect(band, '띠 상자를 찾지 못했다').toBeTruthy();
  expect(band.className, '편지가 없는데 띠가 비어 있다').not.toMatch(/opacity-0/);
});

test('block 없는 다음 질문이 오면 소포가 소비된다 — 띠는 내내 띠였다', () => {
  const msgs: Message[] = [
    { id: 'p', text: '편지가 왔어', isAI: true, block: 'character-reveal', revealPhase: 'done' },
    { id: 'q', text: '다음 질문이야', isAI: true, sayBubbles: ['다음 질문이야'] },
  ];
  const { container } = render(<StudioChatLog {...props({ messages: msgs })} />);
  const root = container.firstElementChild as HTMLElement;
  expect(root.className, '띠는 소포와 무관하게 늘 띠다').toMatch(/absolute/);
  expect(container.querySelector('[data-stage-parcel]'), '소비됐으면 오버레이가 없다').toBeNull();
  expect(papers(container)).toEqual(['다음 질문이야']);
  expect(container.textContent, '소비된 소포는 히스토리다 — 띠에 남지 않는다').not.toContain('편지가 왔어');
});

test('🔴 띠는 위아래가 다 묶여 있다 — top 이 없으면 위로 자라 보드를 덮는다', () => {
  const { container } = render(<StudioChatLog {...props({ messages: HISTORY })} />);
  const root = container.firstElementChild as HTMLElement;
  expect(root.className, 'bottom 만 있으면 상자가 내용만큼 늘어나 스크롤도 마스크도 아무 일을 안 한다')
    .toMatch(/\btop-(0|\[\d+px\])/);
  /* 🔴 그리고 **보드 높이를 두 번 세지 않는다** — 기준 상자가 이미 보드 아래에서 시작한다.
     `top-[145px]` 였을 때 폰 실측이 45px(시안 250px)였다. */
  expect(root.className, '보드 높이를 두 번 세면 띠가 45px 로 눌린다').not.toMatch(/top-\[1\d\dpx\]/);
  /* 🔴 2026-10-01: `overflow-hidden` → `overflow-y-auto`. 자르는 대신 **올려서 본다**(ⓐ).
     위로 자라 보드를 덮는 것은 여전히 고정된 `top` 이 막고, 닿기 전 사라짐은 마스크가 맡는다. */
  expect(root.className).toMatch(/overflow-y-auto/);
  expect(root.className).toMatch(/stage-band-fade/);
});

test('띠에서는 버튼 행의 아바타 자리표가 빠진다 — 종이 왼쪽 모서리와 맞아야 한다', () => {
  const { container } = render(
    <StudioChatLog
      {...props({
        messages: [{ id: 'r1', text: '앗.', isAI: true, block: 'retry-notice', retryAction: 'first-question' }],
        onRetryFirstQuestion: () => {},
      })}
    />,
  );
  expect(
    container.querySelectorAll('[aria-hidden][style*="width"]').length,
    '띠엔 아바타가 없어 자리표를 두면 버튼만 오른쪽으로 밀린다',
  ).toBe(0);
});

test('🔴 ⑦ 아직 안 나온 줄이 있으면 대기 「…」이 **종이**로 선다 — 옛 아바타·회색 알약이 아니다', () => {
  /**
   * 편집장 2026-10-01 (실기기 스크린샷): 띠 안에서 말풍선은 찢은 종이인데 「…」만 옛 모습이었다.
   * 원인은 한 줄 — 띠 안에서 그려지는 여섯 중 `TypingIndicator` 만 `banded` 를 안 받았다.
   */
  const { container } = render(
    <StudioChatLog
      {...props({
        messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true }],
        sayBubbles: FOUR,
        revealedBubbleCount: 2,
      })}
    />,
  );
  expect(dotPapers(container).length, '대기 「…」이 종이가 아니다 — 옛 UI 가 샌다').toBe(1);
  expect(
    container.querySelectorAll('.material-thick-milli').length,
    '띠 안에 옛 유리 말풍선이 남아 있다',
  ).toBe(0);
  expect(container.querySelectorAll('img').length, '띠엔 아바타가 없다 — 밀리가 무대 아래에 선다').toBe(0);
});

test('🔴 ⑧ 줄이 다 나왔으면 대기 「…」은 없다 — 아이는 다 말한 밀리를 본다', () => {
  const { container } = render(
    <StudioChatLog
      {...props({
        messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true }],
        sayBubbles: FOUR,
        revealedBubbleCount: FOUR.length,
      })}
    />,
  );
  expect(dotPapers(container).length).toBe(0);
});

test('🔴 ⑨ 줄 수가 **말풍선 수와 정확히 같다** — key 가 겹치면 낡은 줄이 남는다', () => {
  /**
   * 🔴 실사고 2026-10-01 (로컬 실측에서 잡음, 안 잡았으면 그대로 나갔다):
   *    key 를 «나이»로 짓고 있었다 — `${msg.id}-bubble-${length-1-age}`.
   *    스크롤 ⓐ 이후 모든 줄의 나이가 0 이라 **세 줄의 key 가 전부 같아졌고**,
   *    React 가 낡은 노드를 남겨 **첫 줄이 두 번** 보였다
   *    (폰 실측: 말풍선 3개인데 화면에 4장, 첫 줄 중복).
   *
   *    typecheck·기존 테스트는 전부 초록이었다 — 화면을 실제로 그려 보기 전에는 안 보이는 결함이다.
   */
  const { container } = render(
    <StudioChatLog
      {...props({
        messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true }],
        sayBubbles: FOUR,
        revealedBubbleCount: FOUR.length,
      })}
    />,
  );
  const shown = papers(container);
  expect(shown.length, `말풍선 ${FOUR.length}개인데 화면에 ${shown.length}장 — key 가 겹쳤다`)
    .toBe(FOUR.length);
  expect(new Set(shown).size, '같은 글이 두 번 서 있다').toBe(FOUR.length);
  expect(shown).toEqual(FOUR);
});

test('🔴 ⑨ 저장된 턴에서도 줄 수가 같다 — 두 분기 모두 같은 함정에 있었다', () => {
  const { container } = render(
    <StudioChatLog {...props({ messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true, sayBubbles: FOUR }] })} />,
  );
  const shown = papers(container);
  expect(shown.length).toBe(FOUR.length);
  expect(new Set(shown).size).toBe(FOUR.length);
});

test('🔴 ⑨ 한 줄씩 열릴 때마다 정확히 한 장씩 는다 — 「톡! 한 번 = 한 줄」', () => {
  /**
   * 🔴 **반드시 `rerender` 로 본다.** 매번 새로 마운트하면 이 결함이 **안 잡힌다** —
   *    중복 key 는 새 마운트에서는 올바로 그려지고, **다시 그릴 때** 낡은 노드가 남는다.
   *    실제로 돌연변이(키를 나이로 되돌리기)를 넣었더니 fresh-mount 판 테스트는
   *    **28개가 전부 초록**이었다(2026-10-01). 아이 화면은 한 줄씩 «다시 그려지며» 열린다.
   */
  const render1 = (n: number) =>
    props({
      messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true }],
      sayBubbles: FOUR,
      revealedBubbleCount: n,
    });
  const { container, rerender } = render(<StudioChatLog {...render1(1)} />);
  expect(papers(container).length, '첫 줄').toBe(1);
  for (let n = 2; n <= FOUR.length; n++) {
    rerender(<StudioChatLog {...render1(n)} />);
    const shown = papers(container);
    expect(shown.length, `${n}줄 공개인데 화면에 ${shown.length}장 — key 가 겹쳐 낡은 줄이 남았다`)
      .toBe(n);
    expect(new Set(shown).size, '같은 글이 두 번 서 있다').toBe(n);
    expect(shown, '순서도 그대로여야 한다').toEqual(FOUR.slice(0, n));
  }
});

test('🔴 ⑨ 턴이 끝나 저장본으로 바뀌어도 줄이 안 는다 — 실제로 여기서 4장이 됐다', () => {
  /* 폰 실측 2026-10-01: 탭 1 → 2줄, 탭 2 → **4줄**(첫 줄 중복). 그 전이가 이 테스트다. */
  const live = props({
    messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true }],
    sayBubbles: FOUR,
    revealedBubbleCount: FOUR.length,
  });
  const stored = props({
    messages: [{ id: 'm1', text: FOUR.join(' '), isAI: true, sayBubbles: FOUR }],
    sayBubbles: [],
    revealedBubbleCount: 0,
  });
  const { container, rerender } = render(<StudioChatLog {...live} />);
  expect(papers(container).length).toBe(FOUR.length);
  rerender(<StudioChatLog {...stored} />);
  const shown = papers(container);
  expect(shown.length, `저장본으로 바뀌며 ${shown.length}장이 됐다`).toBe(FOUR.length);
  expect(new Set(shown).size).toBe(FOUR.length);
});
