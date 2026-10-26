/**
 * parentingTest.ts — 「나는 어떤 엄마·아빠일까?」 양육 습관 테스트(리드 마그넷)의 **순수 모듈**(문항·채점·유형·리포트 문안).
 *
 * [2026-10-18 편집장 «리드 마그넷을 이와같이 설계할꺼야 — 유형 분류로 끝나면 재미있는 테스트로 소비된다.
 *  아이와의 관계에서 작은 변화를 만들 방법까지 줘야 리틀테일로 연결될 이유가 생긴다»]
 * [2026-10-18 결정 1-A «2축 사분면 + 공감은 강점 막대·접미사»]
 * [2026-10-19 편집장 실테스트 «노잼 · 한 칸에 하나씩이라 길다 · 워딩이 재미없다 · 따옴표 싫다 · 그림이 없다»
 *  → 결정 1-A «상황극 2지선다 12문항을 한 페이지에 쭉» · 2-A «문항 12장 + 유형 4장 그림 생성» · 3-A «유형 캐릭터 카드»]
 *  레퍼런스(테토-에겐·꽃 테스트·푸망·16Personalities·Love Languages)의 공통점 = 상황극 · 보기 둘 · 그림 · 공유 카드.
 *  설계 = `docs/superpowers/specs/2026-10-18-parenting-test-design.md`
 *
 * 설계 계약 (편집장 지시 그대로 — 바꾸려면 편집장 판정):
 *  1. **백분위는 실제 참여자 분포에서만**(결정 1-A). 가정 기준선 백분위는 기각. 축 점수는 「당신의 응답을 비춘 거울」.
 *  2. **부정 꼬리표 금지.** 헬리콥터·방임 같은 말을 쓰지 않는다. 네 유형은 「사랑하는 방식은 다르지만 각자 놓치기 쉬운 것이 있다」 구조.
 *  3. **한 문항 = 한 장면 = 한 선택.** 정답을 알 것 같은 문장이 아니라 평소 실제로 하는 쪽을 고르게 한다.
 *  4. 리틀테일을 소개할 때 **아이 심리를 진단·검증한다고 약속하지 않는다.** 실제 기능(아이가 갈림길을 고른다 · 책이 질문으로 끝난다)에만 근거한다.
 *  5. 이 유형들은 임상 검증된 양육 유형이 아니라 **콘텐츠 설계 가설**이다. 과학적 근거를 주장하는 문장을 넣지 않는다.
 *  6. 문안에 「」·『』·[ ] 괄호 인용을 쓰지 않는다(편집장 2026-10-19). 말은 그냥 말로 쓴다.
 *
 * 채점 구조 — **2축 사분면**, 보기는 둘:
 *   축1 **주도권** `lead` 5장면 — 왼쪽 극 「엄마가 먼저」(1) / 오른쪽 극 「아이가 먼저」(5)
 *   축2 **마음 대화** `talk` 5장면 — 「아직」(1) / 「충분」(5)
 *   **공감** `empathy` 2장면 — 유형을 가르지 않는다. 둘 다 오른쪽이면 이름 앞 「따뜻한」.
 *   한 축은 **홀수(5)** 라 동률이 없다 — 3:2 로 갈리면 **경계**(이웃 유형의 조언도 같이 보여 준다).
 *
 *   | | 마음 대화 충분 | 마음 대화 아직 |
 *   | 엄마가 먼저 | 밀착 케어형 | 최선의 노력형 |
 *   | 아이가 먼저 | 공감 대화형 | 자율 성장형 |
 *
 *   보기의 **자리(위·아래)** 는 섞여 있다 — 늘 아래가 「좋은 답」이면 정답이 보인다. 점수는 `pole` 이 든다.
 *
 * 이 파일은 `node --test` 그물 안이다 — React·`@/` 별칭을 들이지 않는다(화면은 `src/pages/ParentingTest.tsx`).
 */

import type { AskNames, ReportPoint, TonightChain } from './childReport.ts';
import type { StoryThemeValue } from './themeStoryLines.ts';

export type ParentingAxis = 'lead' | 'talk' | 'empathy';

export const PARENTING_AXES: readonly { id: ParentingAxis; label: string; low: string; high: string; hint: string }[] = [
  { id: 'lead', label: '주도권', low: '내가 먼저', high: '아이가 먼저', hint: '아이가 스스로 고르고 해 보게 기다려 주는가' },
  { id: 'talk', label: '마음 대화', low: '아직', high: '충분', hint: '확인이 아니라 마음을 묻는 말을 쓰고, 그 틈을 내는가' },
  { id: 'empathy', label: '감정 공감', low: '연습 중', high: '따뜻함', hint: '행동보다 마음을 먼저 보려고 하는가' },
];

/** 보기 하나 — `pole` 이 점수다(left=1 · right=5). 글은 입말, 괄호 인용 없음. */
export interface ParentingOption {
  label: string;
  pole: 'left' | 'right';
}

export interface ParentingQuestion {
  id: string;
  axis: ParentingAxis;
  /** 장면 두세 문장 — 어디서·무슨 일·아이 표정이 보이게(편집장 2026-10-20). */
  scene: string;
  options: readonly [ParentingOption, ParentingOption];
  /** 장면 그림(`public/assets/parenting-test/`). */
  img: string;
}

/** 답 = 고른 보기의 극. 1(left) · 5(right). 1~5 타입을 유지하는 이유 = 퍼널 단계 `ptest_item_<id>_<1..5>` 와 같은 자리. */
export type ParentingAnswer = 1 | 5;
export type ParentingAnswers = Readonly<Record<string, ParentingAnswer>>;

export const POLE_SCORE: Readonly<Record<ParentingOption['pole'], ParentingAnswer>> = { left: 1, right: 5 };

export function isParentingAnswer(v: unknown): v is ParentingAnswer {
  return v === 1 || v === 5;
}

const IMG = (id: string) => `/assets/parenting-test/${id}.webp`;

/**
 * 12장면 — 주도권 5 · 마음 대화 5 · 공감 2. 같은 축이 연달아 오지 않게 섞었다.
 * [2026-10-20 편집장 실테스트 «질문이 짧고 무슨 말인지 어렵다 · 대답도 어렵다»] 장면은 두세 문장으로 상황이 그려지게(어디서·무슨 일·아이 표정),
 * 보기는 엄마가 실제로 하는 말·행동 한 문장(해요체)으로. 한 줄 단서형(«블록탑이 흔들흔들.»)은 폐기.
 * 4~8세 일상(블록·옷·양치·놀이터·하원·잠들기 전·마트). 보기 둘 다 「그럴 수 있는」 엄마의 행동이다 —
 * 한쪽을 나쁘게 쓰면 정답이 보이고, 정답이 보이면 테스트가 아니라 시험이 된다.
 * 재미는 장면의 감탄사·입말로 내고, 왼쪽 극을 비꼬는 꼬리(까먹는다·혼부터)는 쓰지 않는다(검수 1차 — 자기 폄하 유머는 한쪽으로 쏠리게 한다).
 */
export const PARENTING_QUESTIONS: readonly ParentingQuestion[] = [
  {
    id: 'q01', axis: 'lead', img: IMG('q01'),
    scene: '거실 바닥에서 아이가 블록으로 높은 탑을 쌓고 있어요. 마지막 한 개를 올리는 순간 탑이 흔들흔들. 아이 입이 삐죽 나오고 금방이라도 울 것 같아요.',
    options: [
      { label: '내가 얼른 탑을 바로 세워 주고 다른 놀이로 넘어가요', pole: 'left' },
      { label: '어디가 어려웠어? 하고 묻고, 아이가 다시 해 보는 걸 지켜봐요', pole: 'right' },
    ],
  },
  {
    id: 'q06', axis: 'talk', img: IMG('q06'),
    scene: '유치원에서 돌아오는 길. 오늘 뭐 했어? 하고 물었더니 아이 대답은 그냥… 한 마디뿐이에요.',
    options: [
      /* [2026-10-21 두 테스트 개선 PR2 #6] 두 보기 모두 괜찮은 엄마의 선택으로 — 정답 티를 줄인다. */
      { label: '오늘은 피곤했구나, 하고 말없이 손 잡고 걸어요', pole: 'left' },
      { label: '그냥? 그럼 오늘 제일 웃겼던 일 딱 하나만! 하고 다시 물어요', pole: 'right' },
    ],
  },
  {
    id: 'q02', axis: 'lead', img: IMG('q02'),
    scene: '비 오는 아침. 아이가 옷장에서 반팔 티셔츠를 꺼내 들고 오늘은 꼭 이거 입을 거라고 고집을 부려요.',
    options: [
      { label: '겉옷 하나를 가방에 넣고, 아이가 고른 옷을 그대로 입혀요', pole: 'right' },
      { label: '오늘은 추워, 긴팔로 갈아입자 하고 내가 골라 입혀요', pole: 'left' },
    ],
  },
  {
    id: 'q11', axis: 'empathy', img: IMG('q11'),
    scene: '마트 과자 코너. 사탕 한 봉지를 안 사 준다고 하자 아이가 바닥에 드러누워 소리를 질러요. 사람들이 쳐다봐요.',
    options: [
      { label: '조용히 안아 올려 사람 없는 곳으로 먼저 가요', pole: 'left' },
      { label: '많이 먹고 싶었구나, 하고 마음부터 알아줘요', pole: 'right' },
    ],
  },
  {
    id: 'q07', axis: 'talk', img: IMG('q07'),
    scene: '불을 끄려는데 아이 눈이 아직 말똥말똥. 잠들기까지 조금 시간이 있어 보여요.',
    options: [
      { label: '오늘 제일 좋았던 순간 하나만 말해 줘, 하고 묻고 나서 불을 꺼요', pole: 'right' },
      { label: '잘 자~ 하고 뽀뽀해 주고 불을 꺼요', pole: 'left' },
    ],
  },
  {
    id: 'q03', axis: 'lead', img: IMG('q03'),
    scene: '나갈 시간 10분 전. 아이가 양치를 안 하겠다고 입을 꾹 다물고 팔짱을 껴요.',
    options: [
      { label: '내가 칫솔을 잡고 후다닥 닦여 줘요', pole: 'left' },
      { label: '네가 할래, 도와줄까? 하고 고르게 해요', pole: 'right' },
    ],
  },
  {
    id: 'q08', axis: 'talk', img: IMG('q08'),
    scene: '하원 시간. 아이가 친구랑 다퉜다며 씩씩거리면서 걸어 나와요.',
    options: [
      { label: '누가 먼저 그랬어? 하고 무슨 일인지부터 물어봐요', pole: 'left' },
      { label: '그때 네 마음이 어땠어? 하고 기분부터 물어봐요', pole: 'right' },
    ],
  },
  {
    id: 'q04', axis: 'lead', img: IMG('q04'),
    scene: '놀이터 그네 앞. 아이가 타고 싶어 기다리는데 형아가 한참 동안 안 비켜 줘요. 아이가 울상이 되어 나를 쳐다봐요.',
    options: [
      { label: '네가 한번 말해 볼래? 하고 아이를 먼저 보내 봐요', pole: 'right' },
      { label: '내가 가서 형아한테 차례를 부탁해요', pole: 'left' },
    ],
  },
  {
    id: 'q09', axis: 'talk', img: IMG('q09'),
    scene: '저녁 준비로 정신없는 부엌. 아이가 공룡 인형을 들고 와서 자꾸 긴 이야기를 들려주려고 해요.',
    options: [
      { label: '이따 밥 먹고 얘기하자, 하고 일단 요리를 계속해요', pole: 'left' },
      { label: '불을 줄이고 3분만 앉아서 공룡 이야기를 들어요', pole: 'right' },
    ],
  },
  {
    id: 'q12', axis: 'empathy', img: IMG('q12'),
    scene: '동생이 장난감 자동차를 찾으며 울어요. 알고 보니 아이가 소파 뒤에 숨겨 놓았어요. 딱 걸렸어요.',
    options: [
      { label: '왜 숨기고 싶었을까? 하고 아이 속마음을 먼저 물어봐요', pole: 'right' },
      { label: '동생 거니까 돌려주자, 하고 먼저 바로잡아요', pole: 'left' },
    ],
  },
  {
    id: 'q05', axis: 'lead', img: IMG('q05'),
    scene: '보드게임 시간. 아이가 규칙을 제멋대로 바꿔 놓고는 신이 나서 자기 방식대로 하자고 해요.',
    options: [
      { label: '원래 규칙은 이렇게 하는 거야, 하고 바로잡아 줘요', pole: 'left' },
      { label: '그 규칙 재밌는데? 하고 아이 방식대로 같이 해 봐요', pole: 'right' },
    ],
  },
  {
    id: 'q10', axis: 'talk', img: IMG('q10'),
    scene: '아이가 그림을 들고 달려와요. 해는 보라색, 하늘은 초록색. 자랑하고 싶어 눈이 반짝여요.',
    options: [
      { label: '하늘은 왜 초록색이야? 하고 궁금해하며 더 물어봐요', pole: 'right' },
      { label: '우와, 진짜 잘 그렸다! 하고 칭찬해요', pole: 'left' },
    ],
  },
];

/** 축별 평균(1~5, 소수 둘째 자리). 답이 없는 축은 3(가운데). */
export function parentingAxisScores(answers: ParentingAnswers): Record<ParentingAxis, number> {
  const sum: Record<ParentingAxis, number> = { lead: 0, talk: 0, empathy: 0 };
  const n: Record<ParentingAxis, number> = { lead: 0, talk: 0, empathy: 0 };
  for (const q of PARENTING_QUESTIONS) {
    const a = answers[q.id];
    if (!isParentingAnswer(a)) continue;
    sum[q.axis] += a;
    n[q.axis] += 1;
  }
  const out = {} as Record<ParentingAxis, number>;
  for (const ax of PARENTING_AXES) out[ax.id] = n[ax.id] ? Math.round((sum[ax.id] / n[ax.id]) * 100) / 100 : 3;
  return out;
}

export type ParentingType = 'care' | 'empathy' | 'effort' | 'autonomy';
export const PARENTING_TYPES: readonly ParentingType[] = ['care', 'empathy', 'effort', 'autonomy'];

export const QUADRANT: Readonly<Record<'mom' | 'child', Readonly<Record<'enough' | 'notyet', ParentingType>>>> = {
  mom: { enough: 'care', notyet: 'effort' },
  child: { enough: 'empathy', notyet: 'autonomy' },
};

/** 컷(척도 중앙). 다섯 장면이라 평균은 1·1.8·2.6·3.4·4.2·5 — 3.0 은 안 나온다(동률 없음). */
export const AXIS_CUT = 3;
/** 경계 = 3:2 로 갈린 축(평균 2.6·3.4, |m−3| = 0.4). 4:1 부터는 또렷하다(1.2). */
export const AXIS_EDGE = 0.5;
/** 「따뜻한」 = 공감 두 장면 다 오른쪽(평균 5). 하나면 3.0 — 안 붙는다. */
export const WARM_MIN = 4;

const leadPole = (v: number): 'mom' | 'child' => (v >= AXIS_CUT ? 'child' : 'mom');
const talkPole = (v: number): 'enough' | 'notyet' => (v >= AXIS_CUT ? 'enough' : 'notyet');
const flipLead = (p: 'mom' | 'child') => (p === 'mom' ? 'child' : 'mom');
const flipTalk = (p: 'enough' | 'notyet') => (p === 'enough' ? 'notyet' : 'enough');

export interface ParentingVerdict {
  type: ParentingType;
  /** 경계에 더 가까운 축을 넘긴 이웃 — 「나랑 가까운 다른 유형」. */
  second: ParentingType;
  edges: ParentingAxis[];
  warm: boolean;
}

export function decideParentingType(scores: Record<ParentingAxis, number>): ParentingVerdict {
  const lp = leadPole(scores.lead);
  const tp = talkPole(scores.talk);
  const dLead = Math.abs(scores.lead - AXIS_CUT);
  const dTalk = Math.abs(scores.talk - AXIS_CUT);
  const edges: ParentingAxis[] = [];
  if (dLead < AXIS_EDGE) edges.push('lead');
  if (dTalk < AXIS_EDGE) edges.push('talk');
  const second = dLead <= dTalk ? QUADRANT[flipLead(lp)][tp] : QUADRANT[lp][flipTalk(tp)];
  return { type: QUADRANT[lp][tp], second, edges, warm: scores.empathy >= WARM_MIN };
}

/** 축 평균 → 오른쪽 극 비율(0~100). 16Personalities식 「아이가 먼저 80% · 엄마가 먼저 20%」. */
export function polePercent(v: number): number {
  return Math.round(Math.min(100, Math.max(0, ((v - 1) / 4) * 100)));
}

export interface ParentingReport {
  label: string;
  /** [2026-10-22 견본 2·3 · v2] 카드 제목 — «~엄마» 대신 «~편이에요»(방치·통제로 읽히는 말 없이). */
  headline: string;
  /**
   * [2026-10-26 문안 깊이 판] «이미 잘하고 있는 것» 셋 — 기질 리포트와 같은 밀도(편집장 «양육 인사이트가 훨씬 약하다»).
   * 굵은 줄 + 설명(장면 → 왜 그렇게 하는지 → 아이가 얻는 것). 인정이 먼저 와야 연습이 숙제가 아니라 선물로 들린다(패널 P4-A).
   */
  strengths: readonly [ReportPoint, ReportPoint, ReportPoint];
  /** 카드 아래 짧은 설명(입말 한두 문장). */
  blurb: string;
  strength: string;
  /** [2026-10-26 문안 깊이 판] «조금 더 연습하면 좋은 것» 셋 — 그 순간 할 말 둘(흔히 하는 말 → 왜 → 대신 할 말) + 매일 습관 하나. */
  practices: readonly [ReportPoint, ReportPoint, ReportPoint];
  /** [견본 3 회신 P2-A] 오늘 밤 이음매 — 기질 리포트와 같은 꼴(`TonightChain`). */
  tonight: TonightChain;
  /**
   * [PR2 #7] 이 유형의 «다음 연습»에 맞춘 동화 주제. `theme` = `STORY_THEMES` 값(누르면 그 주제가 골라진 채 만들기 ★2부터).
   * 화면의 이야기 한 줄은 `themeStoryLines.ts`(한 곳). [견본 3] 옛 bridge·label·line 은 «아이가 갈림길을 고른다»처럼 1분 책에서 참이 아닌 말이 섞여 뺐다.
   */
  book: { theme: StoryThemeValue };
  /** [2026-10-26 추천 칸 회신] «왜 이 동화일까요» 셋 — 기질 리포트와 같은 꼴(`childReport.ts` bookPoints). */
  bookPoints: (n: AskNames) => readonly [ReportPoint, ReportPoint, ReportPoint];
  img: string;
}

/**
 * 네 유형 문안 — 입말로, 괄호 인용 없이. 밀착 케어형은 편집장 예시를 바탕으로 했다.
 * 어조: 놓치고 있다가 아니라 조금 다르다 · 더 연습할 수 있다. 오늘 밤 질문은 아이에게 그대로 읽어 줄 수 있는 말.
 */
export const PARENTING_REPORTS: Readonly<Record<ParentingType, ParentingReport>> = {
  care: {
    label: '밀착 케어형',
    headline: '아이를 세심하게 먼저 챙기는 편이에요',
    strengths: [
      { lead: '아이의 작은 변화를 누구보다 먼저 알아채요.', body: '아이가 평소보다 밥을 덜 먹거나 말수가 줄면, 엄마가 제일 먼저 알지요. 아이를 늘 눈여겨보고 있어서 가능한 일이에요. 이렇게 지켜봐 주는 사람이 있는 아이는 ‘엄마가 나를 보고 있어’라는 안심 속에서 자라요.' },
      { lead: '아이가 힘들어하면 바로 곁으로 가요.', body: '블록 탑이 무너져 아이 입이 삐죽 나오면, 얼른 다가가 다시 세워 주시죠. 아이가 속상한 걸 그냥 보고 있기 힘든 마음, 그만큼 아이를 아끼는 마음이에요. 힘들 때 엄마가 온다는 걸 아는 아이는 낯선 곳에서도 용기를 내요.' },
      { lead: '아이와 마음을 나누는 시간을 꾸준히 만들어요.', body: '잠들기 전 “오늘 제일 좋았던 거 뭐야?” 같은 대화가 이미 생활 속에 있어요. 바쁜 날에도 그 시간을 지키려고 애쓰시죠. 이런 대화가 익숙한 아이는 엄마에게 하는 말이 많아요.' },
    ],
    /* [PR1 #3 같은 기준] «손이 먼저 나간다»는 체벌·통제로 읽힐 수 있었다. */
    /* [2026-10-26 Aside QA] 결과 한 줄도 해요체로(다른 문안은 전부 해요체인데 여기만 «~다»였다). */
    blurb: '아이 눈빛만 봐도 뭐가 필요한지 알아요. 그래서 아이가 말하기 전에 먼저 챙겨요.',
    strength: '아이의 일상과 작은 변화를 세심하게 살피고, 마음을 나누는 시간도 꾸준히 내고 있어요. 아이는 누군가 나를 보고 있다는 안정감 속에서 자라요.',
    practices: [
      { lead: '해 주기 전에 딱 한 번, 아이에게 물어봐 주세요.', body: '비 오는 날 옷을 대신 골라 주고, 양치가 늦으면 직접 닦여 주는 일이 많지 않으세요? 아이 마음을 잘 알다 보니 먼저 해 주게 되는데, 그러면 아이가 스스로 고르고 말해 볼 기회가 줄어요. “이거랑 이거 중에 뭐 입을래?”처럼 둘 중 하나를 고르게 해 보세요.' },
      { lead: '아이가 속상해할 때 바로 해결해 주기보다, 먼저 “어떻게 하고 싶어?”라고 물어보세요.', body: '무너진 블록 탑을 엄마가 다시 세워 주면 아이는 금방 웃지만, 다음에 또 무너지면 또 엄마를 찾아요. “어디가 어려웠어? 다시 해 볼래, 같이 할래?” 하고 물으면, 아이가 스스로 방법을 골라요.' },
      { lead: '하루 한 번은 아이가 정하게 해 주세요.', body: '저녁 반찬 하나, 잠자기 전 읽을 책 한 권처럼 작은 것이면 충분해요. 4~8세는 “내가 정했어”라는 경험에서 자신감이 생기는 때예요. 아이가 고른 게 조금 마음에 안 들어도 그대로 두는 것까지가 연습이에요.' },
    ],
    tonight: {
      why: '대신 정해 주는 게 익숙하면 아이는 “엄마가 정해” 하기 쉬워요. 같이 읽은 동화 이야기로 물으면 자기 생각을 말해요.',
      askBook: (n) => `동화에서 ${n.hero('가')} 고른 것 중에 제일 좋았던 건 뭐야?`,
      askChild: (n) => `${n.you('는')} 다르게 고르고 싶었던 거 있어?`,
      hear: '아이가 무엇을 보고 고르는지 들려요.',
    },
    book: { theme: 'adventure' },
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 무서워도 혼자 한 걸음씩 끝까지 가요.`, body: '엄마가 대신 해 주지 않아도 해내는 장면을, 아이가 주인공이 되어 직접 겪어요.' },
      { lead: '엄마가 연습하는 ‘한 번 물어보기’와 같은 이야기예요.', body: '엄마는 해 주기 전에 한 번 물어보는 연습을, 아이는 스스로 해내는 연습을 이 책 한 권으로 같이 해요.' },
      { lead: '아이가 망설일 때 꺼내 쓸 수 있어요.', body: '아이가 "엄마가 해 줘" 할 때 “동화에서처럼 혼자 한번 해 볼래?” 하고 물어 주세요.' },
    ],
    img: IMG('type-care'),
  },
  empathy: {
    label: '공감 대화형',
    headline: '아이 마음을 먼저 헤아리는 편이에요',
    strengths: [
      { lead: '아이 행동보다 마음을 먼저 봐요.', body: '마트에서 아이가 드러누워 울어도 “많이 먹고 싶었구나” 하고 마음부터 알아주시죠. 행동 뒤에 있는 마음을 읽으려는 엄마예요. 이런 말을 자주 들은 아이는 ‘엄마는 내 마음을 알아줘’라는 믿음이 생겨요.' },
      { lead: '아이가 스스로 해 볼 때까지 기다려 줘요.', body: '그네 차례를 못 받아 울상인 아이에게 “네가 한번 말해 볼래?” 하고 먼저 기회를 주시죠. 대신 해 주고 싶은 마음을 참고 지켜보는 건 쉬운 일이 아니에요. 덕분에 아이는 ‘나도 할 수 있어’를 직접 겪으며 배우고 있어요.' },
      { lead: '아이가 마음을 말해도 괜찮다는 걸 알려 주고 있어요.', body: '친구와 다투고 온 날, 누가 먼저 그랬는지보다 아이 기분부터 물어보셨죠. 그래서 아이는 속상한 일이 생기면 숨기지 않고 엄마에게 먼저 와요.' },
    ],
    blurb: '아이가 울면 “왜 그랬어?”보다 “속상했구나”가 먼저 나와요. 그래서 아이가 엄마에게 하는 말이 많아요.',
    strength: '아이가 스스로 고르게 기다려 주고, 그 마음을 묻는 대화도 자주 나누고 있어요. 아이는 내 마음을 말해도 괜찮다는 걸 배우고 있어요.',
    practices: [
      { lead: '아이가 자기 기분을 정확한 말로 표현하게 도와주세요.', body: '4~8세 아이는 아는 기분 말이 아직 많지 않아서, 서운함도 억울함도 창피함도 다 “화나!” 한마디로 나와요. “친구가 먼저 그네 타서 서운했어? 아니면 억울했어?”처럼 두세 가지 기분 말을 들려주세요. 맞는 말을 고른 아이는 울거나 소리 지르는 대신 말로 표현하기 시작해요.' },
      { lead: '“왜 그랬어?” 대신 “그때 어떤 마음이었어?”라고 물어보세요.', body: '동생 장난감을 숨긴 아이에게 "왜 그랬어?"라고 물으면, 아이는 혼날까 봐 변명부터 해요. “그때 어떤 마음이었어?”라고 물으면 ‘엄마가 동생만 봐서 속상했어’ 같은 진짜 이유가 나와요.' },
      { lead: '마음을 알아준 뒤에는 지킬 것 하나를 짧게 말해 주세요.', body: '“속상했구나” 다음에 “그래도 동생 건 돌려주자”까지가 한 세트예요. 마음은 다 받아 주되 행동의 선은 분명하게 알려 줘야, 아이가 무엇이 되고 무엇이 안 되는지 헷갈리지 않아요.' },
    ],
    tonight: {
      why: '내 기분에 이름 붙이기는 어려워도, 동화 속 친구 기분에는 쉽게 붙여요. 거기서 시작하면 돼요.',
      askBook: () => '동화 속 친구는 그때 서운했을까, 억울했을까?',
      askChild: (n) => `${n.you('도')} 그런 기분이 든 적 있어?`,
      hear: '아이가 쓰는 기분 낱말이 늘어나요.',
    },
    book: { theme: 'magic' },
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 친구의 마음을 알아채고 도와줘요.`, body: '친구가 왜 속상한지 살피는 장면이 이야기 한가운데에 있어요.' },
      { lead: '자기 기분보다 동화 속 친구 기분이 말하기 쉬워요.', body: '엄마가 연습하고 있는 “서운했어? 억울했어?”를 동화 속 친구에게 먼저 물어볼 수 있어요.' },
      { lead: '엄마의 연습과 아이의 연습이 한 권에서 만나요.', body: `엄마는 기분 말을 건네는 연습을, ${n.hero('는')} 그 말을 골라 보는 연습을 같이 해요.` },
    ],
    img: IMG('type-empathy'),
  },
  effort: {
    label: '최선의 노력형',
    headline: '바빠도 아이 생각이 늘 먼저인 편이에요',
    strengths: [
      { lead: '바빠도 아이에게 필요한 걸 먼저 챙겨요.', body: '정신없는 아침에도 아이 옷, 가방, 간식은 빠짐없이 챙기시죠. 아이를 잘 키우고 싶은 마음이 그만큼 크기 때문이에요. 아이는 엄마가 얼마나 오래 같이 있었는지보다, 엄마가 나를 먼저 생각해 준다는 느낌을 더 오래 기억해요.' },
      { lead: '아이가 곤란해지기 전에 미리 막아 줘요.', body: '비 오는 날 감기 걸릴까 긴팔을 입히고, 늦을 것 같으면 얼른 양치를 도와주시죠. 아이가 힘들지 않게 하려는 마음이에요. 덕분에 아이의 하루는 안정적으로 흘러가요.' },
      { lead: '잘해 주고 싶은 마음이 아이에게 이미 전해지고 있어요.', body: '시간이 모자라 미안한 마음이 드는 날도 많으실 거예요. 그런데 아이는 엄마가 애쓰는 모습을 생각보다 잘 알아요. 그 믿음이 있어서 아이가 엄마에게 먼저 다가와요.' },
    ],
    blurb: '하루가 정신없어도 아이 생각이 늘 먼저예요. 마음은 넘치는데 시간이 모자라요.',
    strength: '아이에게 잘해 주고 싶은 마음이 분명하고, 필요한 걸 먼저 챙겨 주려고 애써요. 그 마음은 아이에게 이미 전해지고 있어요.',
    practices: [
      { lead: '매일 오는 짧은 시간 하나를 대화 시간으로 정해 주세요.', body: '새로 긴 시간을 낼 필요는 없어요. 등원길이나 불 끄기 직전처럼 매일 있는 5분에 “오늘 제일 좋았던 거 하나만 말해 줘” 하고 물어보세요. 매일 같은 때 물으면 아이가 그 시간을 기다리고, 나중엔 먼저 이야기를 꺼내요.' },
      { lead: '바쁠 때 아이가 말을 걸면, 3분만 손을 멈춰 주세요.', body: '저녁 준비 중에 공룡 인형을 들고 온 아이에게 "이따가"라고 하면, 아이는 그 이야기를 다시 꺼내지 않는 경우가 많아요. 불을 줄이고 3분만 아이 쪽을 보고 들어 주세요. 짧아도 ‘엄마가 내 얘기를 들어 줬어’로 남아요.' },
      { lead: '“오늘 뭐 했어?” 대신 하나를 집어서 물어보세요.', body: '"오늘 뭐 했어?"에는 "그냥"이 돌아오기 쉬워요. “점심에 뭐가 제일 맛있었어?”, “오늘 누구랑 제일 많이 놀았어?”처럼 하나를 콕 집으면, 짧은 시간에도 이야기가 이어져요.' },
    ],
    tonight: {
      why: '대화할 시간을 따로 내지 않아도 돼요. 잠들기 전 동화 한 권 읽는 5분이면 충분해요.',
      askBook: (n) => `동화에서 ${n.hero('가')} 가족한테 제일 하고 싶었던 말은 뭘까?`,
      askChild: () => '오늘 엄마한테 하고 싶었는데 못 한 말 있어?',
      hear: '바빠서 놓친 오늘 하루가 한마디로 돌아와요.',
    },
    book: { theme: 'family' },
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 가족에게 사랑을 말로 표현해요.`, body: '아이가 직접 주인공이라, “사랑해”, “고마워”를 말하는 장면을 자기 일처럼 겪어요.' },
      { lead: '따로 시간을 내지 않아도 되는 대화예요.', body: '잠들기 전 동화 한 권 읽는 5분이, 엄마가 연습하는 매일의 대화 시간이 돼요.' },
      { lead: '하루를 묻는 첫마디로 쓸 수 있어요.', body: '"오늘 뭐 했어?" 대신 “동화에서처럼, 오늘 엄마한테 하고 싶었던 말 있어?” 하고 물어 주세요.' },
    ],
    img: IMG('type-effort'),
  },
  autonomy: {
    label: '자율 성장형',
    headline: '아이의 선택을 믿고 지켜보는 편이에요',
    strengths: [
      { lead: '아이가 스스로 해 볼 기회를 잘 줘요.', body: '비 오는 날 반팔을 고집해도, 겉옷 하나 가방에 넣고 아이 선택대로 입혀 보내시죠. 크게 위험하지 않으면 직접 겪어 보게 하려는 엄마예요. 이렇게 자란 아이는 ‘내가 정해도 돼’라는 자신감이 생겨요.' },
      { lead: '아이 방식을 믿고 따라가 줘요.', body: '아이가 보드게임 규칙을 제멋대로 바꿔도 “그 규칙 재밌는데?” 하고 같이 해 보시죠. 정답보다 아이 생각을 먼저 존중하는 거예요. 아이는 자기 생각이 받아들여지는 경험 속에서 상상력을 키워요.' },
      { lead: '실수해도 다시 해 보게 둬요.', body: '아이가 넘어지거나 일이 잘 안 풀려도 바로 끼어들지 않고 지켜보시죠. 그 덕분에 아이는 실수해도 다시 해 보는 힘을 길러요.' },
    ],
    /* [2026-10-21 두 테스트 개선 PR1 #3] «넘어져도 일으켜 주지 않고»는 방치로 읽혔다. */
    blurb: '아이가 스스로 해 볼 때까지 믿고 기다려 줘요.',
    strength: '아이가 스스로 고르고 겪어 보게 기다려 줘요. 아이는 내가 정해도 된다는 자신감을 키우고 있어요.',
    practices: [
      { lead: '아이가 고른 일이 끝나면, 해 보니 어땠는지 같이 이야기해 보세요.', body: '반팔을 입고 나갔다 추웠던 날이라면 “오늘 반팔 입어 보니까 어땠어?”, “다음엔 뭘 입을까?” 하고 물어보세요. "거봐, 춥다고 했지"는 아이가 고른 경험을 혼나는 기억으로 바꿔 버려요. 이렇게 돌아본 아이는, 다음엔 한 번 더 생각하고 골라요.' },
      { lead: '"잘했네"로 끝내지 말고 “어떻게 한 거야?”라고 물어보세요.', body: '아이가 혼자 해낸 일에 "잘했네" 한마디면 대화가 거기서 끝나요. “어떻게 한 거야? 어디가 제일 어려웠어?” 하고 물으면, 아이는 자기가 한 일을 말로 다시 정리하면서 무엇을 배웠는지 스스로 알게 돼요.' },
      { lead: '잠들기 전에 오늘 아이가 고른 일 하나를 같이 떠올려 보세요.', body: '“오늘 네가 정한 것 중에 제일 좋았던 거 뭐야?” 정도면 충분해요. 매일 같은 때 물으면, 아이가 그 시간을 기다리고 먼저 이야기를 꺼내요.' },
    ],
    tonight: {
      why: '왜 그랬냐고 바로 물으면 혼나는 줄 알기 쉬워요. 같이 읽은 동화 이야기로 물으면 편하게 대답해요.',
      askBook: (n) => `동화에서 ${n.hero('는')} 잘 안 될 때 왜 다시 해 봤을까?`,
      askChild: (n) => `${n.you('도')} 다시 해 본 거 있어? 그때 기분은 어땠어?`,
      hear: '아이가 무엇 때문에 다시 해 보는지 들려요.',
    },
    book: { theme: 'growth' },
    bookPoints: (n) => [
      { lead: `동화 속 ${n.hero('는')} 잘 안 돼도 다시 해서 결국 해내요.`, body: '아이가 직접 주인공이라, 실수하고 다시 해 보는 과정을 자기 일처럼 겪어요.' },
      { lead: '엄마가 연습하는 ‘같이 돌아보기’를 하기 좋은 이야기예요.', body: '동화 속 주인공이 왜 다시 해 봤는지 이야기하다 보면, 아이도 자기가 고른 일을 자연스럽게 돌아봐요.' },
      { lead: '아이가 실수했을 때 꺼내 쓸 수 있어요.', body: '일이 잘 안 풀린 날 "거봐" 대신 “동화에서처럼 다시 해 볼까? 이번엔 어떻게 할래?” 하고 물어 주세요.' },
    ],
    img: IMG('type-autonomy'),
  },
};

export interface ParentingResult extends ParentingVerdict {
  scores: Record<ParentingAxis, number>;
  report: ParentingReport;
  /** 카드 제목 — 「따뜻한 밀착 케어형」 / 「밀착 케어형」. */
  title: string;
}

export function buildParentingResult(answers: ParentingAnswers): ParentingResult {
  const scores = parentingAxisScores(answers);
  const verdict = decideParentingType(scores);
  const report = PARENTING_REPORTS[verdict.type];
  return { ...verdict, scores, report, title: (verdict.warm ? '따뜻한 ' : '') + report.label };
}

/* ───────────────────────── 「상위 몇 %」 — 실제 참여자 분포 (편집장 결정 1-A · 2026-10-18) ───────────────────────── */

/** 총점 = 오른쪽 극을 고른 장면 수. 0~12. 안 고른 장면은 0. */
export const PTEST_SCORE_MIN = 0;
export const PTEST_SCORE_MAX = PARENTING_QUESTIONS.length;
export function parentingTotalScore(answers: ParentingAnswers): number {
  let n = 0;
  for (const q of PARENTING_QUESTIONS) if (answers[q.id] === 5) n += 1;
  return n;
}

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** 퍼널 단계 `ptest_score_<총점>` — 서버 화이트리스트가 같은 범위를 생성한다(`clientFunnelStages.ts`). */
export const PTEST_SCORE_STAGES: readonly string[] = range(PTEST_SCORE_MIN, PTEST_SCORE_MAX).map((n) => `ptest_score_${n}`);
export const ptestScoreStage = (score: number) => `ptest_score_${Math.min(PTEST_SCORE_MAX, Math.max(PTEST_SCORE_MIN, Math.round(score)))}` as const;

/**
 * 품질 게이트용 카운터(설계 §5) — 전부 단계 이름뿐, PII 0.
 *   `ptest_item_<id>_<1|5>`  장면별 어느 쪽을 골랐나(한 보기 70% 초과 = 정답이 보이는 장면, 교체)
 *   `ptest_lead_<0..5>` · `ptest_talk_<0..5>` 두 축에서 오른쪽을 고른 수(경계 비율 · 컷 보정)
 *   `ptest_fit_yes` / `ptest_fit_no`  결과가 맞나요(수용도 · 70% 이상)
 */
export const PTEST_ITEM_STAGES: readonly string[] = PARENTING_QUESTIONS.flatMap((q) => range(1, 5).map((v) => `ptest_item_${q.id}_${v}`));
export const PTEST_AXIS_MIN = 0;
export const PTEST_AXIS_MAX = 5;
export const PTEST_AXIS_STAGES: readonly string[] = (['lead', 'talk'] as const).flatMap((ax) => range(PTEST_AXIS_MIN, PTEST_AXIS_MAX).map((n) => `ptest_${ax}_${n}`));
export const ptestItemStage = (qid: string, a: ParentingAnswer) => `ptest_item_${qid}_${a}` as const;
export function ptestAxisStage(axis: 'lead' | 'talk', answers: ParentingAnswers): `ptest_${'lead' | 'talk'}_${number}` {
  let n = 0;
  for (const q of PARENTING_QUESTIONS) if (q.axis === axis && answers[q.id] === 5) n += 1;
  return `ptest_${axis}_${Math.min(PTEST_AXIS_MAX, Math.max(PTEST_AXIS_MIN, n))}`;
}

/** 이 수보다 참여자가 적으면 백분위를 보여 주지 않는다 — 다섯 명 중 1등은 상위 17%가 아니라 운이다. */
export const PTEST_MIN_SAMPLE = 30;

export type PtestDistribution = Readonly<Record<string, number>>;

export function ptestSampleSize(dist: PtestDistribution): number {
  let n = 0;
  for (const [k, v] of Object.entries(dist)) if (Number.isFinite(Number(k)) && Number.isFinite(v) && v > 0) n += v;
  return n;
}

/**
 * 지금까지 참여한 엄마 N명 중 상위 X%. 나를 포함해 센다 — 나보다 높은 사람 + 나(1) / 전체 + 1.
 * 1등은 100/(N+1)(N=30이면 4%), 꼴찌는 100%. 올림이라 상위 0%는 나오지 않는다.
 */
/** [2026-10-22 D5-A] 화면에서는 «상위 %»를 내렸다 — 이 계산은 되돌리기용으로 남긴다(소비자 = 테스트뿐). */
export function ptestTopPercent(myScore: number, dist: PtestDistribution): number {
  let higher = 0;
  let total = 0;
  for (const [k, v] of Object.entries(dist)) {
    const score = Number(k);
    if (!Number.isFinite(score) || !Number.isFinite(v) || v <= 0) continue;
    total += v;
    if (score > myScore) higher += v;
  }
  return Math.min(100, Math.max(1, Math.ceil(((higher + 1) * 100) / (total + 1))));
}

/* ───────────────────────── [PR2 #4] 고른 답을 결과에 다시 — «우리 애(나) 얘기다» ───────────────────────── */

/**
 * 유형을 정한 두 축(주도권·마음 대화)에서, 그 축이 기운 쪽을 고른 장면을 하나씩 돌려준다(최대 둘).
 * 답은 화면 안에서만 쓴다 — 저장하지 않는다(PII 0).
 */
export function parentingQuotes(answers: ParentingAnswers): { scene: string; choice: string }[] {
  const scores = parentingAxisScores(answers);
  const out: { scene: string; choice: string }[] = [];
  for (const axis of ['lead', 'talk'] as const) {
    const pole = scores[axis] >= 3 ? 'right' : 'left';
    const q = PARENTING_QUESTIONS.find((x) => x.axis === axis && answers[x.id] === POLE_SCORE[pole]);
    const o = q?.options.find((x) => x.pole === pole);
    if (q && o) out.push({ scene: q.scene.split('. ')[0].replace(/\.$/, ''), choice: o.label });
  }
  return out;
}
