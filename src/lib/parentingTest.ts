/**
 * parentingTest.ts — 「당신은 상위 몇 % 엄마인가요?」 리드 마그넷의 **순수 모듈**(문항·채점·유형·리포트 문안).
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

export type ParentingAxis = 'lead' | 'talk' | 'empathy';

export const PARENTING_AXES: readonly { id: ParentingAxis; label: string; low: string; high: string; hint: string }[] = [
  { id: 'lead', label: '주도권', low: '엄마가 먼저', high: '아이가 먼저', hint: '아이가 스스로 고르고 해 보게 기다려 주는가' },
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
  /** 장면 한 줄 — 상황극. */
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
 * 4~8세 일상(블록·옷·양치·놀이터·하원·잠들기 전·마트). 보기 둘 다 「그럴 수 있는」 엄마의 행동이다 —
 * 한쪽을 나쁘게 쓰면 정답이 보이고, 정답이 보이면 테스트가 아니라 시험이 된다.
 * 재미는 장면의 감탄사·입말로 내고, 왼쪽 극을 비꼬는 꼬리(까먹는다·혼부터)는 쓰지 않는다(검수 1차 — 자기 폄하 유머는 한쪽으로 쏠리게 한다).
 */
export const PARENTING_QUESTIONS: readonly ParentingQuestion[] = [
  {
    id: 'q01', axis: 'lead', img: IMG('q01'),
    scene: '블록탑이 흔들흔들. 아이 입이 삐죽, 울기 3초 전.',
    options: [
      { label: '내가 얼른 세워 주고 다음 놀이로 고고', pole: 'left' },
      { label: '어디가 어려워? 물어보고 지켜본다', pole: 'right' },
    ],
  },
  {
    id: 'q06', axis: 'talk', img: IMG('q06'),
    scene: '하원 길. 오늘 뭐 했어? 하니까 대답이 그냥.',
    options: [
      { label: '그래, 집에 가서 밥 먹자', pole: 'left' },
      { label: '그냥? 제일 웃겼던 거 딱 하나만!', pole: 'right' },
    ],
  },
  {
    id: 'q02', axis: 'lead', img: IMG('q02'),
    scene: '비 오는 아침에 반팔을 골랐다. 고집이 세다.',
    options: [
      { label: '겉옷 하나 챙기고, 네 선택은 존중', pole: 'right' },
      { label: '추워! 긴팔로 갈아입힌다', pole: 'left' },
    ],
  },
  {
    id: 'q11', axis: 'empathy', img: IMG('q11'),
    scene: '마트 바닥에 드러누웠다. 사탕 한 봉지 때문에.',
    options: [
      { label: '일단 일어나자! 행동부터 멈춘다', pole: 'left' },
      { label: '많이 먹고 싶었구나… 마음부터 본다', pole: 'right' },
    ],
  },
  {
    id: 'q07', axis: 'talk', img: IMG('q07'),
    scene: '잠들기 전. 눈은 아직 말똥말똥.',
    options: [
      { label: '오늘 제일 좋았던 순간 하나 묻고 불을 끈다', pole: 'right' },
      { label: '잘 자~ 하고 불을 끈다', pole: 'left' },
    ],
  },
  {
    id: 'q03', axis: 'lead', img: IMG('q03'),
    scene: '양치 거부. 나갈 시간 10분 전.',
    options: [
      { label: '내가 잡고 후다닥 닦인다', pole: 'left' },
      { label: '네가 할래, 엄마가 할래? 고르게 한다', pole: 'right' },
    ],
  },
  {
    id: 'q08', axis: 'talk', img: IMG('q08'),
    scene: '친구랑 다퉜다고 씩씩거리며 온다.',
    options: [
      { label: '누가 먼저 그랬어?', pole: 'left' },
      { label: '그때 마음이 어땠어?', pole: 'right' },
    ],
  },
  {
    id: 'q04', axis: 'lead', img: IMG('q04'),
    scene: '놀이터. 형아가 그네를 안 비켜 준다.',
    options: [
      { label: '네가 한번 말해 볼래? 먼저 보내 본다', pole: 'right' },
      { label: '내가 가서 정리한다', pole: 'left' },
    ],
  },
  {
    id: 'q09', axis: 'talk', img: IMG('q09'),
    scene: '저녁 준비 폭풍. 아이가 공룡 들고 자꾸 말을 건다.',
    options: [
      { label: '이따 얘기하자! 일단 저녁부터', pole: 'left' },
      { label: '불 줄이고 3분만 앉아서 듣는다', pole: 'right' },
    ],
  },
  {
    id: 'q12', axis: 'empathy', img: IMG('q12'),
    scene: '동생 장난감을 소파 뒤에 숨겼다. 딱 걸림.',
    options: [
      { label: '왜 숨겼을까? 속마음이 궁금해진다', pole: 'right' },
      { label: '당장 돌려줘! 바로잡는 게 먼저', pole: 'left' },
    ],
  },
  {
    id: 'q05', axis: 'lead', img: IMG('q05'),
    scene: '보드게임 규칙을 제멋대로 바꿔 놓고 신났다.',
    options: [
      { label: '원래는 이렇게 하는 거야, 바로잡는다', pole: 'left' },
      { label: '그 규칙 재밌는데? 같이 해 본다', pole: 'right' },
    ],
  },
  {
    id: 'q10', axis: 'talk', img: IMG('q10'),
    scene: '보라색 해, 초록 하늘. 그림 자랑 중.',
    options: [
      { label: '하늘은 왜 초록이야? 궁금해한다', pole: 'right' },
      { label: '우와 잘 그렸네! 끝', pole: 'left' },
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
  /** 카드 한 줄 — 「나는 … 엄마」 뒤에 붙는다. */
  headline: string;
  /** 카드 아래 짧은 설명(입말 한두 문장). */
  blurb: string;
  strength: string;
  practice: string;
  tonight: { lead: string; questions: readonly [string, string] };
  bridge: string;
  img: string;
}

/**
 * 네 유형 문안 — 입말로, 괄호 인용 없이. 밀착 케어형은 편집장 예시를 바탕으로 했다.
 * 어조: 놓치고 있다가 아니라 조금 다르다 · 더 연습할 수 있다. 오늘 밤 질문은 아이에게 그대로 읽어 줄 수 있는 말.
 */
export const PARENTING_REPORTS: Readonly<Record<ParentingType, ParentingReport>> = {
  care: {
    label: '밀착 케어형',
    headline: '아이를 세심하게 챙기는 밀착 케어형 엄마',
    blurb: '아이 눈빛만 봐도 뭐가 필요한지 아는 엄마. 손이 먼저 나간다.',
    strength: '아이의 일상과 작은 변화를 세심하게 살피고, 마음을 나누는 시간도 꾸준히 내고 있어요. 아이는 엄마가 나를 보고 있다는 안정감 속에서 자라요.',
    practice: '잘 챙기는 것과 아이가 스스로 정하게 두는 것은 조금 달라요. 아이가 원하는 걸 먼저 맞히기보다, 자기 생각을 말할 틈을 줘 보세요. 대신 해 주기 전에 딱 한 번 물어보는 것으로 충분해요.',
    tonight: {
      lead: '잠들기 전, 대신 정해 주는 대신 이렇게 물어보세요.',
      questions: ['오늘 네가 직접 고른 건 뭐였어?', '너는 어떻게 하고 싶었어?'],
    },
    bridge: '이야기의 갈림길마다 아이가 직접 고르니, 엄마가 대신 정하지 않아도 네 생각을 말할 자리가 생겨요.',
    img: IMG('type-care'),
  },
  empathy: {
    label: '공감 대화형',
    headline: '아이의 마음을 먼저 헤아리는 공감 대화형 엄마',
    blurb: '왜 그랬어 대신 어땠어가 먼저 나오는 엄마. 아이가 말이 많아진다.',
    strength: '아이가 스스로 고르게 기다려 주고, 그 마음을 묻는 대화도 자주 나누고 있어요. 아이는 내 마음을 말해도 괜찮다는 걸 배우고 있어요.',
    practice: '듣는 건 이미 잘하고 있어요. 다음 연습은 아이가 그 감정에 이름을 붙이게 돕는 거예요. 왜 그랬어는 변명을 부르지만, 그때 어떤 마음이었어는 이야기를 불러요.',
    tonight: {
      lead: '잠들기 전 오늘 있었던 일 하나를 골라, 이렇게 물어보세요.',
      questions: ['오늘 가장 재미있었던 일은 뭐야?', '그때 어떤 기분이었어?'],
    },
    bridge: '책이 질문으로 끝나요. 이야기 속 주인공의 마음을 묻는 데서 시작하면, 아이가 제 감정을 말하기가 훨씬 쉬워져요.',
    img: IMG('type-empathy'),
  },
  effort: {
    label: '최선의 노력형',
    headline: '마음만큼 시간이 따라 주지 않는 최선의 노력형 엄마',
    blurb: '하루가 전쟁인데도 아이 생각은 1순위인 엄마. 마음은 넘치고 시간이 모자란다.',
    strength: '아이에게 잘해 주고 싶은 마음이 분명하고, 필요한 걸 먼저 챙겨 주려고 애써요. 그 마음은 아이에게 이미 전해지고 있어요.',
    practice: '같이 있는 시간이 길어도 서로의 생각을 나누는 시간은 따로 있어야 해요. 긴 시간을 새로 내기보다, 이미 있는 하루의 틈 하나에 오늘의 마음을 물어보는 것부터요. 잠들기 전 5분이면 돼요.',
    tonight: {
      lead: '잠들기 전 5분이면 충분해요. 이렇게 물어보세요.',
      questions: ['오늘 하루 중에 제일 좋았던 순간은 언제야?', '엄마한테 말하고 싶었는데 못 한 거 있어?'],
    },
    bridge: '따로 시간을 내지 않아도, 잠들기 전 책 한 권을 같이 만드는 시간이 그대로 마음을 나누는 자리가 돼요.',
    img: IMG('type-effort'),
  },
  autonomy: {
    label: '자율 성장형',
    headline: '아이의 선택을 믿고 지켜보는 자율 성장형 엄마',
    blurb: '넘어져도 일으켜 주지 않고 기다리는 엄마. 아이가 제 발로 선다.',
    strength: '아이가 스스로 고르고 겪어 보게 기다려 줘요. 아이는 내가 정해도 된다는 자신감을 키우고 있어요.',
    practice: '선택권을 주는 것만큼, 그 선택의 이유와 감정을 같이 돌아보는 시간도 중요해요. 결과를 지켜보는 데서 한 걸음 더, 왜 그렇게 골랐는지 고르고 나서 어떤 마음이었는지 물어보세요.',
    tonight: {
      lead: '오늘 아이가 스스로 정한 일 하나를 떠올리고, 이렇게 물어보세요.',
      questions: ['네가 그렇게 고른 이유가 궁금해. 어떤 생각이었어?', '고르고 나서 기분이 어땠어?'],
    },
    bridge: '아이가 고른 갈림길이 책에 그대로 남아요. 왜 그쪽으로 갔어? 를 물을 거리가 한 권마다 생겨요.',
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
