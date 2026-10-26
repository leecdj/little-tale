/**
 * childReport.ts — 「우리 아이 기질 리포트」(`/child-report`)의 **순수 모듈**(장면·채점·유형·리포트 문안·세션 표식).
 *
 * [2026-10-20 · ADR-0070 피봇 · 결정 1-A] 양육 테스트(`parentingTest.ts`)의 **주어를 엄마 → 아이로** 옮긴 것이다.
 * 구조(상황극 2지선다 12장면 · 2축 사분면 · 강점 막대 · 유형 카드 · 오늘 밤 한 가지)는 그대로 빌리고, 묻는 것이
 * 「엄마가 어떻게 하나」에서 「아이가 보통 어떻게 하나」로 바뀐다. 파는 것은 리포트 단건(9,900원)이고 납품은
 * 결제 즉시 화면 + 24시간 안 맞춤 편지(사람이 쓴다 — 수요 원장 P1, Wizard-of-Oz).
 *
 * 설계 계약 (ADR-0070 · 양육 테스트 계약을 승계 — 바꾸려면 편집장 판정):
 *  1. **아이를 줄 세우지 않는다.** 「상위 X%」 대신 「참여한 아이 N명 중 같은 유형 X%」(유형 분포에서만, 30명 미만이면 미룸).
 *     이 숫자는 비인증 카운터라 조작 가능하다(DEMAND-TESTS M1 ⚠️ 그대로) — 광고를 켜기 전에 알고 켠다.
 *  2. **부정 꼬리표 금지.** 네 유형은 「다 좋은 기질인데 각자 더 잘 자라는 환경이 다르다」 구조. 느린/예민한/산만한 같은 말을 쓰지 않는다.
 *  3. **진단·검사·과학 근거를 주장하지 않는다.** 이 유형은 임상 분류가 아니라 **콘텐츠 설계 가설**이다. ADHD·발달 같은 낱말 금지(의료법 §27).
 *  4. **한 장면 = 아이의 한 행동.** 정답이 보이는 문장이 아니라 평소 실제로 하는 쪽을 고르게 한다. 보기의 자리(위·아래)는 섞는다.
 *  5. **아이의 태어난 날짜·시각를 묻지 않는다**(만 14세 미만 최소수집 근거 L3 보존). 나이대도 묻지 않는다 — 장면이 4~8세 공통이다.
 *  6. 괄호 인용(「」·『』·[ ])을 문안에 쓰지 않는다.
 *
 * 채점 구조 — **2축 사분면**, 보기는 둘:
 *   축1 **새로운 것 앞에서** `approach` 5장면 — 「지켜본 뒤에」(1) / 「먼저 뛰어든다」(5)
 *   축2 **마음 표현** `express` 5장면 — 「안에 담아 둔다」(1) / 「바로 보여 준다」(5)
 *   **몰입** `focus` 2장면 — 유형을 가르지 않는다. 둘 다 오른쪽이면 이름 앞 「푹 빠지는」.
 *
 *   | | 바로 보여 준다 | 안에 담아 둔다 |
 *   | 먼저 뛰어든다 | 먼저 뛰는 꼬마 탐험가 | 조용히 가는 꼬마 개척가 |
 *   | 지켜본 뒤에 | 마음 가득 꼬마 예술가 | 깊이 보는 꼬마 관찰가 |
 *
 * 그림: v1 은 양육 테스트의 장면 그림 16장을 빌렸다(새 생성 0 — ADR-0070 「자동화는 돈이 들어온 뒤」).
 *      [2026-10-21 편집장 판정] 주어가 엄마라 어긋난 여섯 장면(c01·c06·c11·c03·c04·c05)만 아이 중심 그림(`public/assets/child-report/`)으로 교체. 양육 테스트 그림은 건드리지 않는다.
 *
 * 이 파일은 `node --test` 그물 안이다 — React·`@/` 별칭을 들이지 않는다(화면은 `src/pages/ChildReport.tsx`).
 */

import type { StoryThemeValue } from './themeStoryLines.ts';

export type ChildAxis = 'approach' | 'express' | 'focus';

export const CHILD_AXES: readonly { id: ChildAxis; label: string; low: string; high: string; hint: string }[] = [
  { id: 'approach', label: '새로운 것 앞에서', low: '지켜본 뒤에', high: '먼저 뛰어든다', hint: '낯선 곳·새 친구·처음 보는 놀이 앞에서 어떻게 움직이는가' },
  { id: 'express', label: '마음 표현', low: '안에 담아 둔다', high: '바로 보여 준다', hint: '기쁨·속상함이 얼굴과 말로 바로 나오는가' },
  { id: 'focus', label: '몰입', low: '이것저것', high: '푹 빠진다', hint: '한 가지에 오래 머무는가' },
];

export interface ChildOption {
  label: string;
  pole: 'left' | 'right';
}

export interface ChildQuestion {
  id: string;
  axis: ChildAxis;
  /** 장면 한 줄 — 상황극. 주어는 아이. */
  scene: string;
  options: readonly [ChildOption, ChildOption];
  img: string;
}

export type ChildAnswer = 1 | 5;
export type ChildAnswers = Readonly<Record<string, ChildAnswer>>;

export const CHILD_POLE_SCORE: Readonly<Record<ChildOption['pole'], ChildAnswer>> = { left: 1, right: 5 };

export function isChildAnswer(v: unknown): v is ChildAnswer {
  return v === 1 || v === 5;
}

/** 양육 테스트 그림을 빌린다(머리주석) — 경로가 바뀌면 `childReport.test.ts` 의 실재 검사가 빨개진다. */
const IMG = (name: string) => `/assets/parenting-test/${name}.webp`;
/** [2026-10-21 편집장 판정] 주어가 엄마라 어긋났던 여섯 장면은 아이 중심 그림으로 교체(밀리 3D 참조 생성, picker 회신 c01-a·c06-b·c11-a·c03-a·c04-a·c05-a). 나머지 여섯 + 유형 4장은 계속 빌린다. */
const CIMG = (name: string) => `/assets/child-report/${name}.webp`;

/**
 * 12장면 — 같은 축이 연달아 오지 않게 섞었다(`childReport.test.ts` 가 잠근다). 오른쪽 극의 자리는 번갈아 둔다.
 * [2026-10-20 편집장 편집판 확정] 문안 공식 = 바이럴 테스트 리더(테토-에겐·푸망·방구석) 역설계: **일상 1컷 ≤40자 · 해요체 ·
 * 관찰 가능한 행동만 · 보기 둘 다 긍정 · 유형 단어 금지**. 원장 = `docs/superpowers/specs/2026-10-20-copy-pattern-ledger.md`.
 */
export const CHILD_QUESTIONS: readonly ChildQuestion[] = [
  {
    id: 'c01', axis: 'approach', img: CIMG('c01'),
    scene: '처음 간 놀이터. 모르는 아이들이 벌써 뛰어놀고 있어요.',
    options: [
      { label: '손 꼭 잡고 한참 보다가 천천히 가요', pole: 'left' },
      { label: '나도 할래! 하고 바로 뛰어들어요', pole: 'right' },
    ],
  },
  {
    id: 'c06', axis: 'express', img: CIMG('c06'),
    scene: '친구가 장난감을 쓱 가져갔어요.',
    options: [
      { label: '그 자리에서 울거나 소리쳐요', pole: 'right' },
      { label: '가만히 있다가 나중에 말해요', pole: 'left' },
    ],
  },
  {
    id: 'c02', axis: 'approach', img: IMG('q05'),
    scene: '처음 보는 보드게임을 꺼냈어요.',
    options: [
      { label: '규칙을 다 듣고 나서 시작해요', pole: 'left' },
      { label: '일단 말부터 움직여 봐요', pole: 'right' },
    ],
  },
  {
    id: 'c11', axis: 'focus', img: CIMG('c11'),
    scene: '블록으로 탑을 쌓는 중이에요.',
    options: [
      { label: '한 탑을 오래오래 쌓아요', pole: 'right' },
      { label: '금방 다른 놀이로 옮겨 가요', pole: 'left' },
    ],
  },
  {
    id: 'c07', axis: 'express', img: IMG('q10'),
    scene: '그림을 다 그렸어요.',
    options: [
      { label: '엄마 이거 봐! 하고 바로 들고 와요', pole: 'right' },
      { label: '혼자 보다가 물어보면 보여 줘요', pole: 'left' },
    ],
  },
  {
    id: 'c03', axis: 'approach', img: CIMG('c03'),
    scene: '새 선생님이 오셨어요.',
    options: [
      { label: '먼저 가서 이름을 말해요', pole: 'right' },
      { label: '며칠 지켜보고 나서 다가가요', pole: 'left' },
    ],
  },
  {
    id: 'c08', axis: 'express', img: IMG('q11'),
    scene: '사고 싶은 걸 못 샀어요.',
    options: [
      { label: '표정이 굳고 조용해져요', pole: 'left' },
      { label: '속상해! 하고 바로 말해요', pole: 'right' },
    ],
  },
  {
    id: 'c04', axis: 'approach', img: CIMG('c04'),
    scene: '미끄럼틀이 유난히 높아요.',
    options: [
      { label: '남들 타는 걸 보고 나서 타요', pole: 'left' },
      { label: '제일 먼저 올라가요', pole: 'right' },
    ],
  },
  {
    id: 'c09', axis: 'express', img: IMG('q09'),
    scene: '하원하고 집에 왔어요.',
    options: [
      { label: '오늘 있었던 일을 줄줄 이야기해요', pole: 'right' },
      { label: '물어봐야 하나씩 나와요', pole: 'left' },
    ],
  },
  {
    id: 'c12', axis: 'focus', img: IMG('q07'),
    scene: '좋아하는 책을 읽어 주는 중이에요.',
    options: [
      { label: '끝까지 듣고 또 읽어 달라고 해요', pole: 'right' },
      { label: '중간에 다른 걸 하러 가요', pole: 'left' },
    ],
  },
  {
    id: 'c05', axis: 'approach', img: CIMG('c05'),
    scene: '처음 먹어 보는 음식이 나왔어요.',
    options: [
      { label: '일단 한 입 먹어 봐요', pole: 'right' },
      { label: '냄새 맡고 한참 보다가 먹어요', pole: 'left' },
    ],
  },
  {
    id: 'c10', axis: 'express', img: IMG('q12'),
    scene: '잘못한 걸 들켰어요.',
    options: [
      { label: '입 꾹 다물고 눈을 피해요', pole: 'left' },
      { label: '바로 변명하거나 울어요', pole: 'right' },
    ],
  },
];

/** 축별 평균(1~5, 소수 둘째 자리). 답이 없는 축은 3(가운데). */
export function childAxisScores(answers: ChildAnswers): Record<ChildAxis, number> {
  const sum: Record<ChildAxis, number> = { approach: 0, express: 0, focus: 0 };
  const n: Record<ChildAxis, number> = { approach: 0, express: 0, focus: 0 };
  for (const q of CHILD_QUESTIONS) {
    const a = answers[q.id];
    if (!isChildAnswer(a)) continue;
    sum[q.axis] += a;
    n[q.axis] += 1;
  }
  const avg = (ax: ChildAxis) => (n[ax] ? Math.round((sum[ax] / n[ax]) * 100) / 100 : 3);
  return { approach: avg('approach'), express: avg('express'), focus: avg('focus') };
}

export type ChildType = 'explorer' | 'pioneer' | 'artist' | 'observer';
export const CHILD_TYPES: readonly ChildType[] = ['explorer', 'pioneer', 'artist', 'observer'];

export const CHILD_QUADRANT: Readonly<Record<'first' | 'watch', Readonly<Record<'show' | 'keep', ChildType>>>> = {
  first: { show: 'explorer', keep: 'pioneer' },
  watch: { show: 'artist', keep: 'observer' },
};

export const CHILD_AXIS_CUT = 3;
/** 한 장면 차이(3:2) = 경계. 평균이 컷에서 이만큼 안이면 이웃 유형의 조언도 같이 보여 준다. */
export const CHILD_AXIS_EDGE = 0.5;
export const CHILD_FOCUS_MIN = 4;

export interface ChildVerdict {
  type: ChildType;
  /** 몰입 두 장면 다 오른쪽 — 이름 앞 「푹 빠지는」. */
  absorbed: boolean;
  /** 경계에 걸린 축. */
  edges: ChildAxis[];
  /** 가장 가까운 다른 유형. */
  second: ChildType;
}

export function decideChildType(scores: Record<ChildAxis, number>): ChildVerdict {
  const first = scores.approach > CHILD_AXIS_CUT;
  const show = scores.express > CHILD_AXIS_CUT;
  const type = CHILD_QUADRANT[first ? 'first' : 'watch'][show ? 'show' : 'keep'];
  const edges: ChildAxis[] = [];
  if (Math.abs(scores.approach - CHILD_AXIS_CUT) <= CHILD_AXIS_EDGE) edges.push('approach');
  if (Math.abs(scores.express - CHILD_AXIS_CUT) <= CHILD_AXIS_EDGE) edges.push('express');
  /* 둘째 유형 = 컷에 더 가까운 축을 뒤집은 것. */
  const dA = Math.abs(scores.approach - CHILD_AXIS_CUT);
  const dE = Math.abs(scores.express - CHILD_AXIS_CUT);
  const second = dA <= dE
    ? CHILD_QUADRANT[first ? 'watch' : 'first'][show ? 'show' : 'keep']
    : CHILD_QUADRANT[first ? 'first' : 'watch'][show ? 'keep' : 'show'];
  return { type, absorbed: scores.focus >= CHILD_FOCUS_MIN, edges, second };
}

/** 1~5 평균을 오른쪽 극 % 로. */
export function childPolePercent(v: number): number {
  return Math.round(((v - 1) / 4) * 100);
}

/** 질문에 넣는 이름 꼴 — 받침으로 조사를 고른다. 이름이 없으면 동화 속은 «주인공», 아이에게는 «너». */
export interface AskNames {
  hero: (p: '는' | '가' | '도') => string;
  you: (p: '는' | '도') => string;
}

/** 오늘 밤 이음매 한 칸(두 리포트가 같은 꼴을 쓴다 — `parentingTest.ts`). 문안에 괄호 인용·« » 를 쓰지 않는다(편집장 2026-10-22 «quote 로 대신»). */
export interface TonightChain {
  /** 왜 동화로 묻는지 — 한두 문장, 입말. */
  why: string;
  /** 다 읽고 먼저 — 동화 속 이야기. */
  askBook: (n: AskNames) => string;
  /** 그다음 — 아이 자신의 이야기. */
  askChild: (n: AskNames) => string;
  /** 대답에서 보이는 것. */
  hear: string;
}

/** 리포트 한 항목 — 화면에서 굵은 줄 + 그 아래 설명. 두 리포트가 같은 꼴을 쓴다(`parentingTest.ts`). */
export interface ReportPoint { lead: string; body: string }

export interface ChildReport {
  /** 유형 이름 — [2026-10-21 벤치마크 회신 E2-A] **두 단어**(꼬마 탐험가 · 조용한 개척가 · 마음 예술가 · 깊은 관찰가). 옛 「[수식어] 꼬마 [캐릭터]」(결정 2-A)는 세 겹이라 한 번에 안 읽혔다. */
  label: string;
  blurb: string;
  strength: string;
  practice: string;
  /**
   * [2026-10-22 견본 3 회신 C1-A] 오늘 밤 이음매 — **왜 동화로 묻는지 → 다 읽고 먼저 동화 이야기 → 그다음 아이 이야기 → 대답에서 보이는 것.**
   * 옛 «오늘 밤 서아에게» 한 줄은 무엇을 왜 묻는지가 없어 동화로 이어지지 않았다(편집장 «너무 심플 · 왜 질문하란 거지»).
   * 질문은 이름을 받는 함수 — 이름이 없으면 «주인공은 / 너도»로 읽힌다(`askNames`).
   */
  tonight: TonightChain;
  /**
   * [2026-10-21 리드 마그넷 패널 D2-A] 부모 쪽 손실 프레임 — 아이를 줄 세우지 않고, **어른이 자주 하는 말 한 마디와
   * 대신 해 줄 말**을 나란히 둔다. 놓치는 것은 아이 점수가 아니라 오늘 밤의 대화다. ⚠️ 편집장 편집판 검수 전 초안.
   */
  oftenSaid: string;
  insteadSay: string;
  /**
   * [2026-10-21 벤치마크 회신 E2-A] 결과 화면 새 뼈대 — 푸망식 «키워드 그림 한 장» + 16P·Interact식 «장 셋».
   * 이름 두 단어 · 키워드 여섯 · 관찰 가능한 행동 셋 · 상황별 한 마디 셋 · 지금 키워 주면 좋은 것 → 이어 줄 동화 주제.
   * ⚠️ 편집장 편집판 검수 전 초안(copydesk). 문안 계약은 머리주석 1~6 그대로.
   */
  keywords: readonly [string, string, string, string, string, string];
  /** [2026-10-26 문안 깊이 판] 굵은 줄(lead) + 그 아래 설명(body) — 장면으로 열고 · 속마음(왜) · 그대로 할 말. 비유 금지(편집장 회신). */
  traits: readonly [ReportPoint, ReportPoint, ReportPoint];
  tips: readonly [{ when: string; say: string }, { when: string; say: string }, { when: string; say: string }];
  /** 지금 키워 주면 좋은 것 + 이어 줄 동화 주제(`STORY_THEMES` 값). 화면에 쓰는 이야기 한 줄은 `themeStoryLines.ts`(한 곳). [견본 3] 옛 themeLabel(«겁나도 해 보는 용기» 등)은 «키울 마음»과 같은 말을 두 번 해서 뺐다. */
  grow: { need: string; theme: StoryThemeValue };
  /**
   * [2026-10-26 리포트 본문 개편 — «위에서 아래로 읽히게» 판 ③] 막대·고르신 답·접힘을 걷고 한 줄로 내려간다:
   * 어떤 형 → 이런 아이(traits) → 이렇게 도와주세요(help) → 지금 키워 줄 마음(grow.need + mindWhy) → 왜 이 동화(bookPoints).
   * 문안 계약은 머리주석 1~6 그대로.
   */
  /** [2026-10-26 문안 깊이 판] 옛 «이렇게 가르쳐 주세요»(teach)와 «이렇게 키워 주세요»(raise)가 같은 말이라 «이렇게 도와주세요» 하나로 합쳤다(편집장 «합치면 안 돼나»). 그 순간 할 말 둘 + 매일 습관 하나. */
  help: readonly [ReportPoint, ReportPoint, ReportPoint];
  mindWhy: string;
  /** [2026-10-26 추천 칸 회신] «왜 이 동화일까요» 셋 — ① 동화 속에서 아이가 겪는 일 ② 왜 이 아이에게 맞는지(이런 아이와 이어짐) ③ 내일 꺼내 쓸 말. 옛 bookWhy 한 줄은 이야기 한 줄을 되풀이해 설득이 없었다. */
  bookPoints: (n: AskNames) => readonly [ReportPoint, ReportPoint, ReportPoint];
  img: string;
}

/**
 * 네 유형 문안 — 입말로, 괄호 인용 없이. 어조: 놓치고 있다가 아니라 **이 아이가 더 잘 자라는 환경이 있다**.
 * 「오늘 밤」은 부모가 아이에게 그대로 해 볼 수 있는 말·행동. [2026-10-20 편집장 편집판 확정]
 */
/** [2026-10-21 두 테스트 개선 PR3 #11] 유형 그림 = 아이 혼자 나오는 유형 장면(밀리 3D 참조 생성) — 옛 그림은 양육 테스트 것을 빌려 엄마가 함께 나왔다(관찰가에 «엄마가 단추 채워 주는» 그림). */
export const CHILD_REPORTS: Readonly<Record<ChildType, ChildReport>> = {
  explorer: {
    label: '꼬마 탐험가형',
    blurb: '새 놀이터에 1등으로 뛰어들고, 좋으면 좋다고 온몸으로 말하는 아이예요.',
    strength: '낯선 걸 겁내지 않고, 기분이 얼굴에 그대로 보여서 주변이 아이 마음을 읽기 쉬워요. 새 친구도 금방 사귀는 편이에요.',
    practice: '뛰어든 다음에 한 번 멈추는 연습이 이 아이의 다음 계단이에요. 하기 전에 같이 셋까지 세기, 끝나고 어땠는지 한마디 묻기 — 아주 짧은 멈춤이면 돼요.',
    tonight: {
      why: '천천히 하라는 말은 잔소리로 들려요. 같이 읽은 동화 이야기로 물으면 대화가 돼요.',
      askBook: (n) => `동화에서 ${n.hero('는')} 친구랑 나눌 때 기분이 어땠을까?`,
      askChild: (n) => `${n.you('도')} 기다리기 힘들었던 적 있어?`,
      hear: '기다리는 게 왜 힘든지 아이 말로 들을 수 있어요.',
    },
    oftenSaid: '조심해, 천천히 좀 해!',
    insteadSay: '먼저 해 보고 싶구나. 셋 세고 같이 가 볼까?',
    keywords: ['먼저 뛰어들어요', '표정이 솔직해요', '친구를 금방 사귀어요', '새 놀이를 좋아해요', '기분이 얼굴에 보여요', '에너지가 넘쳐요'],
    traits: [{ lead: '처음 간 놀이터에서도 금방 섞여서 놀아요.', body: '처음 보는 아이들 사이로 망설임 없이 뛰어드는 모습, 자주 보셨죠? 새로운 것 앞에서 무서운 마음보다 궁금한 마음이 먼저 드는 아이예요. 이렇게 새로운 것에 먼저 다가가는 성향을 "접근성이 높은 기질"이라고 해요. 직접 부딪혀 보며 배우니 넘어지는 일도 잦지만, 그만큼 빨리 익혀요.' }, { lead: '좋으면 좋다고, 싫으면 싫다고 바로 말해요.', body: '신나면 집 안이 떠나가게 웃고, 속상하면 그 자리에서 울음이 터져요. 마음이 얼굴에 그대로 보이니 아이 기분을 읽기는 쉬워요. 속상함이 크게 터질 때는 떼를 쓰는 것처럼 보이지만, 사실은 그 기분을 말로 설명하는 방법을 아직 몰라서예요.' }, { lead: '해 보고 나서 생각하는 편이에요.', body: '"만지지 마" 하는 순간 이미 손이 가 있지요? 설명을 듣기보다 직접 만져 봐야 이해되는 아이예요. 아이 속으로는 ‘궁금해, 지금 해 보고 싶어’ 하는 마음이 기다림보다 훨씬 커서, "잠깐만 기다려"가 다른 아이보다 몇 배는 힘들어요.' }],
    tips: [{ when: '신나서 멈추지 못할 때', say: '우리 셋까지 세고 다시 해 볼까?' }, { when: '친구와 부딪혔을 때', say: '먼저 하고 싶었구나. 친구는 어땠을까?' }, { when: '잠들기 전', say: '오늘 제일 먼저 해 본 건 뭐였어?' }],
    grow: { need: '기다리고 나누는 마음', theme: 'friendship' },
    help: [{ lead: '신나서 달려갈 때는 “셋 세고 가자”로 잠깐 멈추게 해 주세요.', body: '놀이터에서 미끄럼틀로 막 뛰어가려 할 때 "뛰지 마!"라고 하면, 왜 멈춰야 하는지 몰라 잘 듣지 않아요. 대신 손을 잡고 “셋 세고 가자. 하나, 둘, 셋!” 하고 같이 출발해 보세요. 이게 재미있는 약속이 되면, 나중엔 아이가 먼저 “하나, 둘, 셋” 하고 멈춰요.' }, { lead: '친구 차례를 기다렸을 때 바로 알아봐 주세요.', body: '그네 앞에서 친구가 먼저 타는 걸 기다렸다면, 그 자리에서 “방금 기다렸네. 친구가 좋아하더라” 하고 말해 주세요. ‘기다렸더니 좋은 일이 있었어’라는 기억이 쌓여야, 다음에도 스스로 기다려요.' }, { lead: '하루 5분, 순서대로 하는 놀이를 같이 해요.', body: '주사위를 한 번씩 번갈아 던지는 보드게임, 그림책을 한 장씩 번갈아 넘기기면 충분해요. 집에서 즐겁게 차례를 기다려 본 아이가 놀이터와 유치원에서도 기다려요.' }],
    mindWhy: '먼저 해 보는 힘은 이 아이의 큰 장점이에요. 다만 친구와 노는 시간이 많아질수록, 내가 하고 싶은 것과 친구가 하고 싶은 것이 자주 부딪혀요. 그때 “너도 해 볼래?” 하고 친구 마음을 먼저 알아채는 아이를, 친구들은 또 같이 놀고 싶어 해요.',
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 친구와 함께 놀며 나누는 즐거움을 알게 돼요.`, body: '아이가 직접 주인공이라, 나눴더니 더 재미있었다는 걸 자기 일처럼 겪어요.' },
      { lead: '해 보고 나서 배우는 아이에게 딱 맞는 방법이에요.', body: '설명을 듣기보다 직접 겪으며 배우는 아이예요. 동화 속에서 직접 겪은 일은 설명보다 오래 남아요.' },
      { lead: '친구와 부딪힐 때 꺼내 쓸 수 있어요.', body: '놀이터에서 먼저 하겠다고 다툴 때 “동화에서처럼 같이 해 볼까?” 하고 말해 주세요. 이미 겪어 본 일이라 더 쉽게 양보할 수 있어요.' },
    ],
    img: CIMG('type-explorer'),
  },
  pioneer: {
    label: '조용한 개척가형',
    blurb: '일단 해 보는 건 빠른데, 기쁜지 속상한지는 물어봐야 나오는 아이예요.',
    strength: '겁 없이 시도하고 스스로 길을 찾아요. 떠들썩하게 알리지 않아서 어른이 놓치기 쉽지만, 이미 많은 걸 혼자 해내고 있어요.',
    practice: '해 본 것의 느낌을 말로 꺼내는 연습이 이 아이의 다음 계단이에요. “잘했어?” 대신 “어땠어?”로 묻고, 대답이 짧아도 기다려 주세요.',
    tonight: {
      why: '기분이 어땠냐고 바로 물으면 “몰라” 하기 쉬워요. 같이 읽은 동화 속 기분은 훨씬 쉽게 말해요.',
      askBook: (n) => `동화에서 ${n.hero('가')} 가족한테 마음을 말할 때, 가슴이 어땠을까? 두근두근? 몽글몽글?`,
      askChild: () => '요즘 혼자 해낸 거 있어? 그때 기분은 어땠어?',
      hear: '말로 안 하던 기분에 이름이 붙어요.',
    },
    oftenSaid: '잘했네, 이제 다음 거 하자.',
    insteadSay: '혼자 해냈구나. 할 때 기분은 어땠어?',
    keywords: ['혼자서도 척척', '겁 없이 시도해요', '속으로 생각해요', '끝까지 해내요', '말은 아껴요', '스스로 길을 찾아요'],
    traits: [{ lead: '새로운 건 일단 해 봐요.', body: '처음 보는 장난감도 설명 없이 이리저리 만져 보며 혼자 방법을 찾아내지요? 누가 봐 주지 않아도 스스로 해 보는 데서 재미를 느끼는 아이예요. 해낸 일도 굳이 자랑하지 않아서, 어른이 모르고 지나가는 일이 많아요.' }, { lead: '기쁘거나 속상해도 겉으로는 잘 드러나지 않아요.', body: '친구와 다투고 온 날에도 표정은 평소와 비슷해요. 감정이 없는 게 아니라, 속으로 혼자 정리하는 쪽이에요. 아이 속으로는 ‘뭐라고 말해야 할지 모르겠어’ 하는 마음이 있어서, 기분을 꺼내기 전에 한참 생각해요.' }, { lead: '물어보면 그제야 하나씩 이야기해요.', body: '"오늘 어땠어?" 하고 물으면 "그냥" 한마디로 끝나지요? 너무 넓은 질문은 어디서부터 말해야 할지 몰라서 그래요. “점심에 뭐가 제일 맛있었어?”처럼 하나를 콕 집어 물으면, 생각보다 많은 이야기가 나와요.' }],
    tips: [{ when: '속상해 보이는데 말이 없을 때', say: '말 안 해도 괜찮아. 옆에 있을게.' }, { when: '혼자 해냈을 때', say: '혼자 해냈구나. 할 때 기분은 어땠어?' }, { when: '잠들기 전', say: '오늘 아직 말 안 한 일, 하나만 알려 줄래?' }],
    grow: { need: '기분을 말로 표현하는 마음', theme: 'family' },
    help: [{ lead: '혼자 해냈을 때 “잘했어?” 대신 “할 때 어땠어?”라고 물어 주세요.', body: '"잘했어?"에는 "응" 한마디면 대답이 끝나요. “할 때 어땠어?”라고 물으면 그때를 다시 떠올리게 돼서, 자기 기분을 말로 꺼내게 돼요.' }, { lead: '“몰라”라고 하면 기분을 골라서 대답하게 해 주세요.', body: '자기 기분을 딱 맞는 말로 찾는 건 어른에게도 어려워요. “두근두근했어? 뿌듯했어?”처럼 둘 중에 고르게 하면 훨씬 쉽게 대답해요. 이렇게 고른 기분 말이 쌓이면, 나중엔 아이가 먼저 말해요.' }, { lead: '마주 앉기보다 나란히 있을 때 물어보세요.', body: '차 안이나 목욕할 때처럼 얼굴을 마주 보지 않는 자리에서 이 아이는 훨씬 편하게 말해요. 마주 앉아 눈을 보며 묻는 대화는, 이 아이에게 시험처럼 느껴질 수 있어요.' }],
    mindWhy: '혼자 해내는 힘은 벌써 커요. 그런데 기분을 말해 본 경험이 적으면, 나중에 정말 속상한 일이 생겨도 혼자 꾹 참게 돼요. “나 오늘 좀 서운했어” 같은 작은 기분부터 말해 보는 연습을 지금 시작하면 좋아요.',
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 가족에게 마음을 말로 전해요.`, body: '아이가 직접 주인공이라, 속마음을 꺼내 말하는 장면을 자기 일처럼 겪어요.' },
      { lead: '자기 기분은 어려워도, 동화 속 기분은 말하기 쉬워요.', body: '속으로 정리하는 아이에게 "지금 기분이 어때?"는 어려운 질문이에요. 동화 속 주인공의 기분을 말하는 건 훨씬 쉽고, 그게 자기 기분을 말하는 첫 연습이 돼요.' },
      { lead: '기분을 물을 때 동화를 꺼내 쓸 수 있어요.', body: '속상해 보이는 날 “동화에서 그때 어떤 마음이었어?” 하고 동화부터 물어 주세요. 바로 묻는 것보다 이야기가 더 쉽게 나올 수 있어요.' },
    ],
    img: CIMG('type-pioneer'),
  },
  artist: {
    label: '마음 예술가형',
    blurb: '새로운 건 한참 보고 나서 시작하지만, 좋아하는 걸 만나면 온 얼굴로 말하는 아이예요.',
    strength: '보는 힘과 표현하는 힘을 같이 가졌어요. 감정이 풍부해서 이야기와 그림에 깊이 빠지고, 친구 마음도 잘 알아채요.',
    practice: '시작의 문턱을 낮춰 주는 게 이 아이의 다음 계단이에요. “같이 가 줄게”, “한 번만 보고 정하자” — 처음 한 걸음에만 손을 빌려 주고, 그다음은 아이가 가게 두세요.',
    tonight: {
      why: '해 보라고 하면 재촉이 돼요. 같이 읽은 동화 이야기로 물으면 무서웠던 마음을 편하게 말해요.',
      askBook: (n) => `동화에서 ${n.hero('가')} 제일 무서웠던 순간은 언제야?`,
      askChild: (n) => `${n.you('도')} 처음엔 무서웠는데 해 보니 괜찮았던 거 있어?`,
      hear: '무엇이 무섭고, 무엇이 아이를 움직이게 하는지 알게 돼요.',
    },
    oftenSaid: '괜찮아, 빨리 해 봐.',
    insteadSay: '충분히 보고 정해도 돼. 처음 한 걸음만 같이 갈게.',
    keywords: ['충분히 보고 시작해요', '감정이 풍부해요', '좋으면 온 얼굴로', '이야기에 푹 빠져요', '친구 마음을 잘 알아요', '한 번 하면 깊게'],
    traits: [{ lead: '낯선 곳에선 한참 지켜본 뒤 움직여요.', body: '처음 간 놀이터에서 엄마 손을 잡고 한참 서 있던 모습, 떠오르시죠? 겁이 많아서가 아니에요. 머릿속으로 먼저 해 보고, 괜찮겠다 싶을 때 움직이는 거예요. 이렇게 시작 전에 시간이 조금 더 필요한 걸 "워밍업 시간이 긴 기질"이라고 해요. 대신 한번 시작하면 오래, 깊게 빠져요.' }, { lead: '마음에 드는 걸 만나면 크게 기뻐하고 자랑해요.', body: '처음엔 조심스럽던 아이가 마음을 열고 나면 “엄마 이거 봐!” 하고 달려와요. 기쁨도 속상함도 크게 느끼는 아이라서 그래요. 속상할 때 눈물이 큰 것도 같은 이유예요.' }, { lead: '다른 사람 기분을 잘 알아채요.', body: '엄마 목소리가 조금만 낮아져도 “엄마 화났어?” 하고 먼저 물어요. 분위기를 잘 읽는 만큼, 집안이 무거우면 하고 싶은 말을 꾹 참기도 해요. 아이 속으로는 ‘지금 말하면 안 될 것 같아’ 하는 생각이 먼저 들거든요.' }],
    tips: [{ when: '새로운 걸 망설일 때', say: '충분히 보고 정해도 돼. 처음 한 걸음만 같이 갈게.' }, { when: '속상해서 울 때', say: '많이 속상했구나. 다 울면 이야기해 줘.' }, { when: '잠들기 전', say: '처음엔 어땠고, 해 보니까 어땠어?' }],
    grow: { need: '처음 해 보는 용기', theme: 'adventure' },
    help: [{ lead: '처음 가는 곳에선 시작만 같이 해 주세요.', body: '"얼른 가서 놀아" 하고 등을 밀면, 아이는 더 엄마 뒤로 숨어요. 대신 “엄마랑 저기 한 번만 같이 가 볼까?” 하고 첫 놀이기구만 함께 타 주세요. 그다음부터는 아이 혼자 가게 두고 옆에서 지켜보면 돼요.' }, { lead: '망설일 때는 “충분히 보고 정해도 돼”라고 말해 주세요.', body: '"다른 친구는 벌써 하잖아"라는 말은 아이에게 부담만 남겨요. 기다려도 된다는 말을 들으면 마음이 놓여서, 오히려 더 빨리 움직여요.' }, { lead: '처음 하는 일은 미리 보여 주고, 첫날은 구경만 해도 괜찮다고 해 주세요.', body: '새 유치원에 가기 전엔 사진을 같이 보고, 병원에 가기 전엔 인형으로 병원 놀이를 해 보세요. 머릿속으로 한 번 해 본 일은 아이에게 더 이상 처음이 아니에요. 새 학원에서 첫날 아무것도 안 해도 괜찮아요. 보는 동안 준비하고 있다가, 두 번째 날 훨씬 쉽게 시작해요.' }],
    mindWhy: '잘 보고 잘 느끼는 건 이미 이 아이의 큰 힘이에요. 다만 지켜보기만 하다 끝나는 날이 많으면 ‘나도 해 보고 싶었는데’ 하는 아쉬움이 쌓여요. “무서웠는데 해 보니 괜찮았어”를 한 번씩 겪을 때마다, 다음 시작이 조금씩 쉬워져요.',
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 무서워도 한 걸음씩 끝까지 가요.`, body: '아이가 직접 주인공이라, 읽는 내내 ‘내가 해냈다’를 자기 일처럼 겪어요.' },
      { lead: '머릿속으로 먼저 해 본 일은 덜 무서워요.', body: '지켜보고 나서 움직이는 아이라, 동화로 한 번 먼저 해 보면 실제로 할 때 망설이는 시간이 짧아질 수 있어요.' },
      { lead: '다음에 망설일 때 꺼내 쓸 수 있어요.', body: '놀이터에서 머뭇거리면 “동화에서처럼 한 걸음만 가 볼까?” 하고 말해 주세요. 이미 해 본 일이라 더 쉽게 움직일 수 있어요.' },
    ],
    img: CIMG('type-artist'),
  },
  observer: {
    label: '깊은 관찰가형',
    blurb: '새로운 건 충분히 보고 나서, 마음은 혼자 오래 품는 아이예요.',
    strength: '꼼꼼하게 보고 깊이 생각해요. 한 번 시작하면 오래 가고, 작은 변화를 잘 알아채요. 떠들썩하지 않아도 속은 아주 풍부해요.',
    practice: '마음을 밖으로 꺼낼 작은 문을 자주 열어 주는 게 이 아이의 다음 계단이에요. “왜 안 해” 대신 “뭘 보고 있어?”로 묻고, 대답이 없어도 괜찮다고 알려 주세요.',
    tonight: {
      why: '오늘 어땠냐고 물으면 “그냥”으로 끝나기 쉬워요. 같이 읽은 동화 이야기로 물으면 대답이 길어져요.',
      askBook: (n) => `동화에서 ${n.hero('는')} 친구 마음을 어떻게 알았을까?`,
      askChild: (n) => `${n.you('도')} 속으로만 생각한 거, 하나만 알려 줄래?`,
      hear: '속으로 오래 품고 있던 생각이 하나 나와요.',
    },
    oftenSaid: '왜 말을 안 해?',
    insteadSay: '뭘 보고 있었어? 말 안 해도 괜찮아.',
    keywords: ['꼼꼼히 살펴요', '깊이 생각해요', '작은 변화도 알아채요', '혼자서도 잘 놀아요', '마음은 천천히 열어요', '오래 집중해요'],
    traits: [{ lead: '처음 보는 것은 한참 들여다본 뒤 다가가요.', body: '새 장난감을 받으면 바로 놀기보다 이리저리 살펴보는 모습, 본 적 있으시죠? 서두르지 않고 꼼꼼히 보는 아이라, 다른 사람이 못 본 작은 차이를 먼저 찾아내요. 익숙해지는 데 시간이 필요한 "워밍업 시간이 긴 기질"이라, 억지로 시키면 오히려 더 오래 걸려요.' }, { lead: '마음은 속으로 오래 품는 편이에요.', body: '속상한 일이 있던 날은 조용하다가, 며칠 뒤 잠들기 전에 “그때 있잖아…” 하고 갑자기 꺼내기도 해요. 그 자리에서 바로 말하기보다 혼자 충분히 생각한 다음에 말하는 아이라서 그래요. 이렇게 꺼낸 순간이 아이가 속마음을 털어놓는 때예요.' }, { lead: '한 번 시작한 놀이는 오래 해요.', body: '블록 하나로 한 시간을 혼자 노는 날도 있지요. 혼자 노는 시간이 외로운 게 아니라, 생각에 푹 빠져 있는 시간이에요. 그래서 놀이가 갑자기 끊기면 유난히 속상해해요.' }],
    tips: [{ when: '다가가길 망설일 때', say: '뭘 보고 있었어? 다 보고 나서 해도 돼.' }, { when: '말이 없을 때', say: '말 안 해도 괜찮아. 생각나면 알려 줘.' }, { when: '잠들기 전', say: '오늘 제일 오래 본 건 뭐였어?' }],
    grow: { need: '알아챈 것을 말로 하는 힘', theme: 'magic' },
    help: [{ lead: '혼자 보고만 있을 때 “왜 안 해?” 대신 “뭘 보고 있었어?”라고 물어 주세요.', body: '다른 아이들이 노는데 혼자 서 있으면 "왜 안 해?" 하고 묻기 쉬워요. 그 말은 아이에게 혼나는 말로 들려서 더 움츠러들게 해요. “뭘 보고 있었어?”라고 물으면, 아이는 본 것을 이야기하며 조금씩 다가가요.' }, { lead: '대답이 없으면 재촉하지 말고 기다려 주세요.', body: '생각을 다 정리한 다음에 말하는 아이예요. 대답이 없는 건 싫다는 뜻이 아니라 아직 생각하는 중이라는 뜻이에요. 속으로 열까지 세며 기다려 주면, 짧더라도 대답이 돌아와요.' }, { lead: '놀이를 끝내야 할 땐 5분 전에 미리 알려 주세요.', body: '밥 먹을 시간이 되면 “5분 뒤에 밥 먹자” 하고 미리 말해 주세요. 갑자기 끊기면 속상해서 울지만, 미리 알면 스스로 마무리하고 넘어가요. 혼자 몰두하는 시간은 집중하는 힘을 기르는 시간이니 되도록 지켜 주세요.' }],
    mindWhy: '이미 잘 느끼고 잘 알아채요. 하지만 알아챈 걸 속으로만 두면, 친구도 어른도 이 아이 마음을 모르고 지나가요. 잠들기 전 불을 끄고 누웠을 때 “오늘 제일 오래 본 건 뭐였어?” 하고 물어 주세요. 얼굴을 마주 보지 않는 어두운 방이, 이 아이가 가장 편하게 말하는 자리예요.',
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 친구의 마음을 알아채고 도와줘요.`, body: '아이가 직접 주인공이라, 알아챈 마음을 행동으로 옮기는 장면을 자기 일처럼 겪어요.' },
      { lead: '이 아이가 잘하는 것이 이야기의 한가운데에 있어요.', body: '작은 변화를 잘 알아채는 아이예요. 동화 속에서는 그 알아챔이 친구를 돕는 힘이 되는 걸 직접 겪어요.' },
      { lead: '알아챈 걸 말하게 할 때 꺼내 쓸 수 있어요.', body: '아이가 뭔가를 오래 보고 있을 때 “동화에서처럼, 뭘 알아챘는지 알려 줄래?” 하고 물어 주세요. 이미 해 본 일이라 더 편하게 말할 수 있어요.' },
    ],
    img: CIMG('type-observer'),
  },
};

export interface ChildResult extends ChildVerdict {
  scores: Record<ChildAxis, number>;
  report: ChildReport;
  /** 카드 제목 — 유형 이름 두 단어(「꼬마 탐험가」). [E2-A] 「푹 빠지는」 접두는 이름에서 빼고 키워드 한 칸으로 옮겼다. */
  title: string;
  /** 결과 그림에 박는 키워드 여섯 — 몰입 두 장면이 다 오른쪽이면 마지막 칸이 「한 번 빠지면 오래 해요」. */
  keywords: readonly string[];
}

export function buildChildResult(answers: ChildAnswers): ChildResult {
  const scores = childAxisScores(answers);
  const verdict = decideChildType(scores);
  const report = CHILD_REPORTS[verdict.type];
  const keywords = verdict.absorbed ? [...report.keywords.slice(0, 5), '한 번 빠지면 오래 해요'] : [...report.keywords];
  return { ...verdict, scores, report, title: report.label, keywords };
}

/* ───────────────────────── 「같은 유형 X%」 — 실제 참여자 유형 분포 (계약 1) ───────────────────────── */

export const CREPORT_MIN_SAMPLE = 30;
export type CreportTypeCounts = Readonly<Record<string, number>>;

export function creportSampleSize(counts: CreportTypeCounts): number {
  return CHILD_TYPES.reduce((n, t) => n + (Number.isFinite(counts[t]) ? Math.max(0, counts[t]) : 0), 0);
}

/** 참여한 아이 중 **같은 유형**의 비율(%) — 줄 세우지 않는다. 표본이 작으면 null. */
/** [2026-10-22 D5-A] 화면에서는 «같은 유형 %»를 내렸다 — 이 계산은 되돌리기용으로 남긴다(소비자 = 테스트뿐). */
export function creportTypeShare(type: ChildType, counts: CreportTypeCounts): number | null {
  const n = creportSampleSize(counts);
  if (n < CREPORT_MIN_SAMPLE) return null;
  return Math.max(1, Math.round(((counts[type] ?? 0) / n) * 100));
}

/* ───────────────────────── 퍼널 단계 ───────────────────────── */

export const creportTypeStage = (t: ChildType) => `creport_type_${t}` as const;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/* ───────────────────────── 아이 이름(별명) — 선택 · 세션에만 (편집장 결정 1-Y · 2026-10-20) ───────────────────────── */

/**
 * 결과·공유 문구에 이름을 넣는 것이 바이럴 테스트의 핵심 장치였다(방구석연구소 사고력 테스트 10일 700만 — 「이름을 직접 넣어보는 요소」).
 * 🔴 **세션에만 둔다. 서버로 보내지 않는다**(퍼널 PII 0 계약 · 처리방침 §2는 「아이 이름」을 이미 적고 있어 재동의 없음 — 저장하지 않으니 더 좁다).
 * 비워도 된다 — 그때는 「우리 아이는」으로 간다.
 */
export const CREPORT_NAME_KEY = 'creport_name_v1';
export const CHILD_NAME_MAX = 8;

/** 공백 정리 · 제어문자 제거 · 길이 상한. 빈 문자열이면 이름 없음. */
export function normalizeChildName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHILD_NAME_MAX);
}

/** 받침 판정 — 한글이 아니면 null(`characterRevealCopy.ts` 와 같은 지역 구현 · `_shared/koreanJosa` 의 미러가 아니다). */
const hasFinalConsonant = (name: string): boolean | null => {
  const last = name.trim().slice(-1).charCodeAt(0);
  if (!Number.isFinite(last) || last < 0xac00 || last > 0xd7a3) return null;
  return (last - 0xac00) % 28 !== 0;
};

/** 주제격 — 「민준이는」 / 「서아는」 / 비한글·빈 이름은 「우리 아이는」. */
export function childTopic(name: string): string {
  const n = normalizeChildName(name);
  if (!n) return '우리 아이는';
  const fin = hasFinalConsonant(n);
  if (fin === null) return `${n}는`;
  return fin ? `${n}이는` : `${n}는`;
}

/**
 * 오늘 밤 질문의 이름 꼴 — 「민준이는·민준이가·민준이도」/「서아는·서아가·서아도」.
 * 이름이 없으면 동화 속은 「주인공은·주인공이·주인공도」, 아이에게는 「너는·너도」.
 */
export function askNames(name: string): AskNames {
  const n = normalizeChildName(name);
  const stem = !n ? '' : hasFinalConsonant(n) ? `${n}이` : n;
  return {
    hero: (p) => (stem ? `${stem}${p}` : ({ 는: '주인공은', 가: '주인공이', 도: '주인공도' } as const)[p]),
    you: (p) => (stem ? `${stem}${p}` : ({ 는: '너는', 도: '너도' } as const)[p]),
  };
}

/** 버튼에 쓰는 이름 — 「민준이」/「서아」/ 없으면 빈 문자열. */
export function childCallName(name: string): string {
  const n = normalizeChildName(name);
  return !n ? '' : hasFinalConsonant(n) ? `${n}이` : n;
}

/** 주격 — 「민준이가」 / 「서아가」 / 비한글·빈 이름은 「우리 아이가」. */
export function childSubject(name: string): string {
  const n = normalizeChildName(name);
  if (!n) return '우리 아이가';
  const fin = hasFinalConsonant(n);
  if (fin === null) return `${n}가`;
  return fin ? `${n}이가` : `${n}가`;
}

export function saveChildName(store: Store | null | undefined, name: string): void {
  try {
    const n = normalizeChildName(name);
    if (n) store?.setItem(CREPORT_NAME_KEY, n); else store?.removeItem(CREPORT_NAME_KEY);
  } catch { /* noop */ }
}

export function readChildName(store: Pick<Storage, 'getItem'> | null | undefined): string {
  try { return normalizeChildName(store?.getItem(CREPORT_NAME_KEY)); } catch { return ''; }
}

/* ───────────────────────── 세션 표식 — 카카오 왕복·토스 왕복을 넘어 답과 결제를 들고 간다 ───────────────────────── */

/** 열두 장면의 답. 로그인·결제 왕복에서 페이지가 새로 뜨므로 세션에 둔다(PII 아님 — 장면 id → 1|5). */
export const CREPORT_ANSWERS_KEY = 'creport_answers_v1';
/** 이 세션에서 리포트가 열렸다(승인 뒤) — `/payment/success` 가 세운다.
 *  ⚠️ 이름에 PAID 를 넣지 않는다 — `tabPaidSingleDoor.test.ts` 가 책의 결제 플래그 별칭을 그 낱말로 잡는다(이건 책 플래그가 아니다). */
export const CREPORT_UNLOCKED_KEY = 'creport_unlocked_v1';
/** 「이 결제는 리포트다」 — 결제창으로 떠나기 전에 세우고, 승인 착지가 꺼내 쓴다(`chatPayReturn.ts` 와 같은 모양). */
export const CREPORT_PAY_RETURN_KEY = 'creport_pay_return_v1';


export function saveChildAnswers(store: Store | null | undefined, answers: ChildAnswers): void {
  try { store?.setItem(CREPORT_ANSWERS_KEY, JSON.stringify(answers)); } catch { /* 저장 못 하면 돌아와서 다시 답한다 */ }
}

/** 손상·구버전은 빈 답으로 접는다 — 장면 id 가 지금 목록에 있고 값이 1|5 인 것만 남긴다. */
export function readChildAnswers(store: Pick<Storage, 'getItem'> | null | undefined): Record<string, ChildAnswer> {
  let raw: string | null = null;
  try { raw = store?.getItem(CREPORT_ANSWERS_KEY) ?? null; } catch { return {}; }
  if (!raw) return {};
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const ids = new Set(CHILD_QUESTIONS.map((q) => q.id));
    const out: Record<string, ChildAnswer> = {};
    for (const [k, a] of Object.entries(v ?? {})) if (ids.has(k) && isChildAnswer(a)) out[k] = a;
    return out;
  } catch {
    return {};
  }
}

export function markChildReportPayReturn(store: Store | null | undefined): void {
  try { store?.setItem(CREPORT_PAY_RETURN_KEY, '1'); } catch { /* noop */ }
}

/** 지우지 않고 들여다본다 — 승인 착지가 대기 문구(「곧 리포트가 열려요」)를 첫 렌더에 고를 때. */
export function peekChildReportPayReturn(store: Pick<Storage, 'getItem'> | null | undefined): boolean {
  try { return store?.getItem(CREPORT_PAY_RETURN_KEY) === '1'; } catch { return false; }
}

/** 꺼내면서 지운다 — 다음 결제(책)가 이 표식을 또 물지 않게. */
export function takeChildReportPayReturn(store: Store | null | undefined): boolean {
  try {
    const v = store?.getItem(CREPORT_PAY_RETURN_KEY) === '1';
    store?.removeItem(CREPORT_PAY_RETURN_KEY);
    return v;
  } catch { return false; }
}

export function markChildReportPaid(store: Store | null | undefined): void {
  try { store?.setItem(CREPORT_UNLOCKED_KEY, '1'); } catch { /* noop */ }
}

export function isChildReportPaid(store: Pick<Storage, 'getItem'> | null | undefined): boolean {
  try { return store?.getItem(CREPORT_UNLOCKED_KEY) === '1'; } catch { return false; }
}

/* ───────────────────────── [2026-10-21 두 테스트 개선 PR2 #4] 고른 답을 결과에 다시 ───────────────────────── */

/**
 * 유형을 정한 두 축(새로운 것 앞에서·마음 표현)에서, 그 축이 기운 쪽을 고른 장면을 하나씩(최대 둘).
 * 판정과 같은 컷(`> CHILD_AXIS_CUT` = 오른쪽 극). 답은 화면 안에서만 — 저장하지 않는다(PII 0).
 */
export function childQuotes(answers: ChildAnswers): { scene: string; choice: string }[] {
  const scores = childAxisScores(answers);
  const out: { scene: string; choice: string }[] = [];
  for (const axis of ['approach', 'express'] as const) {
    const pole = scores[axis] > CHILD_AXIS_CUT ? 'right' : 'left';
    const q = CHILD_QUESTIONS.find((x) => x.axis === axis && answers[x.id] === CHILD_POLE_SCORE[pole]);
    const o = q?.options.find((x) => x.pole === pole);
    if (q && o) out.push({ scene: q.scene.split('. ')[0].replace(/\.$/, ''), choice: o.label });
  }
  return out;
}
