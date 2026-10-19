/**
 * parentingTest.ts — 「당신은 상위 몇 % 엄마인가요?」 리드 마그넷의 **순수 모듈**(문항·채점·유형·리포트 문안).
 *
 * [2026-10-18 편집장 «리드 마그넷을 이와같이 설계할꺼야 — 유형 분류로 끝나면 재미있는 테스트로 소비된다.
 *  아이와의 관계에서 작은 변화를 만들 방법까지 줘야 리틀테일로 연결될 이유가 생긴다»]
 * [2026-10-18 편집장 결정 1-A «2축 사분면 + 공감은 강점 막대·접미사» · 2-A «16문항»] — 설계 = `docs/superpowers/specs/2026-10-18-parenting-test-design.md`
 *
 * 설계 계약 (편집장 지시 그대로 — 바꾸려면 편집장 판정):
 *  1. **백분위는 실제 참여자 분포에서만**(결정 1-A, 2026-10-18 오전). 가정 기준선 백분위는 기각. 축 점수는 「당신의 응답을 비춘 거울」.
 *  2. **부정 꼬리표 금지.** 헬리콥터·방임 같은 말을 쓰지 않는다. 네 유형은 「사랑하는 방식은 다르지만 각자 놓치기 쉬운 것이 있다」 구조.
 *  3. **한 문항 = 한 행동.** 정답을 알 것 같은 질문이 아니라 평소 실제 행동을 묻는다. 돈·시간의 양이 아니라
 *     「아이의 생각을 듣고 · 선택을 존중하고 · 감정을 이해하려 하는가」를 잰다(리틀테일 브랜드 메시지와 같은 축).
 *  4. 리틀테일을 소개할 때 **아이 심리를 진단·검증한다고 약속하지 않는다.** 「이야기를 대화의 출발점으로 쓴다」는
 *     실제 기능(아이가 갈림길을 고른다 · 책이 질문으로 끝난다 — ADR-0061·0062)에만 근거한다.
 *  5. 이 유형들은 임상 검증된 양육 유형이 아니라 **콘텐츠 설계 가설**이다. 과학적 근거를 주장하는 문장을 넣지 않는다.
 *
 * 채점 구조 — **2축 사분면**(학술 척도 Baumrind·PSDQ의 뼈대 · 결과 형식은 16Personalities):
 *   축1 **주도권** `lead` = 자율 4 + 상황형 2 — 「엄마가 먼저」(1) ↔ 「아이가 먼저」(5)
 *   축2 **마음 대화** `talk` = 대화 4 + 실천 2 — 「아직」(1) ↔ 「충분」(5)
 *   **공감** `empathy` 4 — 유형을 가르지 않는다. 강점 막대 + 이름 앞 「따뜻한」(PRFQ-IC 프레임: 아이 마음에 대한 호기심)
 *
 *   | | 마음 대화 충분 | 마음 대화 아직 |
 *   | 엄마가 먼저 | 밀착 케어형 | 최선의 노력형 |
 *   | 아이가 먼저 | 공감 대화형 | 자율 성장형 |
 *
 *   컷 = 척도 중앙 3.0(참여 200명이 넘으면 실측 중앙값으로 — 설계 §5). 정확히 3.0은 오른쪽 극(아이 먼저·충분)으로.
 *   **경계** = |평균 − 3| < 0.25(여섯 문항에서 한 칸 반 차이) — 유형은 부호대로, 화면은 「○○형의 경계」를 덧붙인다.
 *   **2순위** = 경계에 더 가까운 축을 넘긴 이웃 유형(언제나 있다 — 꼬리표 하나의 압박을 줄인다).
 *   v1의 「가장 낮은 축 = 유형」은 폐기 — 모든 사람을 결핍으로 분류했고 벤치마크 어디에도 없었다.
 *
 * 이 파일은 `node --test` 그물 안이다 — React·`@/` 별칭을 들이지 않는다(화면은 `src/pages/ParentingTest.tsx`).
 */

/** 하위척도 다섯. `situation`은 주도권 축의 상황형(보기가 빈도가 아니라 행동). */
export type ParentingSubscale = 'autonomy' | 'situation' | 'empathy' | 'dialogue' | 'practice';
/** 사분면을 가르는 두 축 + 강점 축. */
export type ParentingAxis = 'lead' | 'talk' | 'empathy';

export const PARENTING_AXES: readonly { id: ParentingAxis; label: string; low: string; high: string; hint: string }[] = [
  { id: 'lead', label: '주도권', low: '엄마가 먼저', high: '아이가 먼저', hint: '아이가 스스로 고르고 해 보게 기다려 주는가' },
  { id: 'talk', label: '마음 대화', low: '아직', high: '충분', hint: '확인이 아니라 마음을 묻는 말을 쓰고, 그 틈을 내는가' },
  { id: 'empathy', label: '감정 공감', low: '연습 중', high: '따뜻함', hint: '행동보다 마음을 먼저 보려고 하는가' },
];

export const SUBSCALE_AXIS: Readonly<Record<ParentingSubscale, ParentingAxis>> = {
  autonomy: 'lead', situation: 'lead', dialogue: 'talk', practice: 'talk', empathy: 'empathy',
};

export const SCALE_FREQUENCY = ['거의 그렇지 않다', '가끔 그렇다', '보통이다', '자주 그렇다', '거의 항상 그렇다'] as const;
export const SCALE_TIME = ['거의 없다', '가끔 있다', '보통이다', '자주 있다', '거의 매일 있다'] as const;

/**
 * 문항. 빈도형은 보기 다섯 = 1~5점(`reverse`면 6 − 답). 상황형은 `options`가 보기와 점수를 함께 든다 —
 * 표시 순서를 점수 순으로 두지 않아 「정답」이 보이지 않게 한다(CCNES 프레임, 사회적 바람직성 완화).
 */
export interface ParentingQuestion {
  id: string;
  subscale: ParentingSubscale;
  text: string;
  reverse?: boolean;
  scale?: readonly string[];
  options?: readonly { label: string; score: ParentingAnswer }[];
}

export type ParentingAnswer = 1 | 2 | 3 | 4 | 5;
/** 문항 id → 1~5(상황형은 고른 보기의 점수). 안 푼 문항은 키가 없다. */
export type ParentingAnswers = Readonly<Record<string, ParentingAnswer>>;

export function isParentingAnswer(v: unknown): v is ParentingAnswer {
  return v === 1 || v === 2 || v === 3 || v === 4 || v === 5;
}

/**
 * 16문항 = 자율 4 · 상황형 2 · 대화 4 · 실천 2 · 공감 4. 하위척도를 번갈아 배치(같은 것이 연달아 나오면 「같은 걸 또 묻네」).
 * 편집장이 준 예시 5문항(a1·e1·e2·p1·p2)은 문장 그대로. 역채점 셋(a3·e3·d3)은 「그렇다」가 좋은 답인 흐름을 끊는다.
 * 4~8세 장면만(블록·옷·정리·잠들기 전). 「숙제」처럼 나이에 안 맞는 장면 금지.
 */
export const PARENTING_QUESTIONS: readonly ParentingQuestion[] = [
  { id: 'a1', subscale: 'autonomy', text: '아이가 선택할 때, 시간이 걸려도 스스로 고르게 기다려준다.' },
  { id: 'e1', subscale: 'empathy', text: '아이가 속상해할 때, 나는 먼저 아이의 마음을 물어본다.' },
  { id: 'd1', subscale: 'dialogue', text: '아이에게 「왜 그랬어?」보다 「그때 어떤 마음이었어?」처럼 마음을 묻는 말을 쓴다.' },
  { id: 'p1', subscale: 'practice', text: '하루 중 아이와 서로의 생각이나 감정에 관해 이야기하는 시간이 있다.', scale: SCALE_TIME },
  {
    id: 's1', subscale: 'situation',
    text: '아이가 블록을 쌓다 자꾸 무너져 울먹일 때, 나는 보통 이렇게 한다.',
    options: [
      { label: '내가 얼른 쌓아 주고 다음 놀이로 넘어간다', score: 1 },
      { label: '「어디가 어려워?」 물어보고 아이가 다시 해 보게 둔다', score: 5 },
      { label: '한 칸만 같이 놓아 주고 나머지는 아이가 하게 한다', score: 3 },
      { label: '쌓는 방법을 보여 주고 그대로 따라 하게 한다', score: 2 },
      { label: '울음이 가라앉을 때까지 기다렸다가 어떻게 하고 싶은지 묻는다', score: 4 },
    ],
  },
  { id: 'a2', subscale: 'autonomy', text: '옷 입기·장난감 정리처럼 아이가 혼자 해 볼 수 있는 일은, 서툴러도 끝까지 해 보게 둔다.' },
  { id: 'e2', subscale: 'empathy', text: '아이가 내 예상과 다르게 행동해도 이유를 먼저 이해하려고 한다.' },
  { id: 'd2', subscale: 'dialogue', text: '아이가 한 말에 「그랬구나, 그래서 어떻게 됐어?」처럼 이어 물어 이야기를 더 끌어낸다.' },
  { id: 'a3', subscale: 'autonomy', text: '아이가 도와달라고 하기 전에 내가 먼저 해결해 주는 편이다.', reverse: true },
  { id: 'e3', subscale: 'empathy', text: '아이가 떼를 쓰면 이유를 묻기보다 행동을 멈추게 하는 것이 먼저다.', reverse: true },
  { id: 'd3', subscale: 'dialogue', text: '아이와의 대화가 「밥 먹었어?」 「양치했어?」 같은 확인으로 끝나는 날이 많다.', reverse: true },
  { id: 'p2', subscale: 'practice', text: '바쁜 날에도 아이와 온전히 대화하는 시간을 짧게라도 만든다.' },
  {
    id: 's2', subscale: 'situation',
    text: '외출 전에 아이가 날씨에 안 맞는 옷을 골랐을 때, 나는 보통 이렇게 한다.',
    options: [
      { label: '내가 맞는 옷으로 바꿔 입힌다', score: 1 },
      { label: '왜 그 옷인지 듣고, 겉옷을 하나 더 챙기는 것으로 타협한다', score: 4 },
      { label: '「밖이 추울 텐데, 네 생각은 어때?」 묻고 아이 결정을 따른다', score: 5 },
      { label: '두 벌을 보여 주고 그중에서 고르게 한다', score: 3 },
      { label: '안 된다고 말하고 이유를 설명한 뒤 바꾼다', score: 2 },
    ],
  },
  { id: 'a4', subscale: 'autonomy', text: '아이가 놀이 규칙을 제 방식대로 바꿔 놀아도 고쳐 주지 않고 지켜본다.' },
  { id: 'e4', subscale: 'empathy', text: '아이가 왜 그렇게 느끼는지 이유를 떠올려 보는 일이 즐겁다.' },
  { id: 'd4', subscale: 'dialogue', text: '아이가 「그냥」이라고 답하면, 거기서 멈추지 않고 다른 말로 한 번 더 물어본다.' },
];

/** 문항 하나의 유효 점수(역채점 반영). 상황형은 고른 보기의 점수 그대로. */
export function effectiveScore(q: ParentingQuestion, a: ParentingAnswer): number {
  return q.reverse ? 6 - a : a;
}

/** 축별 평균(1~5, 소수 둘째 자리). 답이 없는 축은 3(가운데). */
export function parentingAxisScores(answers: ParentingAnswers): Record<ParentingAxis, number> {
  const sum: Record<ParentingAxis, number> = { lead: 0, talk: 0, empathy: 0 };
  const n: Record<ParentingAxis, number> = { lead: 0, talk: 0, empathy: 0 };
  for (const q of PARENTING_QUESTIONS) {
    const a = answers[q.id];
    if (!isParentingAnswer(a)) continue;
    const ax = SUBSCALE_AXIS[q.subscale];
    sum[ax] += effectiveScore(q, a);
    n[ax] += 1;
  }
  const out = {} as Record<ParentingAxis, number>;
  for (const ax of PARENTING_AXES) out[ax.id] = n[ax.id] ? Math.round((sum[ax.id] / n[ax.id]) * 100) / 100 : 3;
  return out;
}

export type ParentingType = 'care' | 'empathy' | 'effort' | 'autonomy';
export const PARENTING_TYPES: readonly ParentingType[] = ['care', 'empathy', 'effort', 'autonomy'];

/** 사분면 — 주도권 극 × 마음 대화 극. */
export const QUADRANT: Readonly<Record<'mom' | 'child', Readonly<Record<'enough' | 'notyet', ParentingType>>>> = {
  mom: { enough: 'care', notyet: 'effort' },
  child: { enough: 'empathy', notyet: 'autonomy' },
};

/** 컷(척도 중앙)과 경계 폭. 3.0 정확히는 오른쪽 극. */
export const AXIS_CUT = 3;
export const AXIS_EDGE = 0.25;
/** 「따뜻한」 접두가 붙는 공감 평균 하한. */
export const WARM_MIN = 3.5;

const leadPole = (v: number): 'mom' | 'child' => (v >= AXIS_CUT ? 'child' : 'mom');
const talkPole = (v: number): 'enough' | 'notyet' => (v >= AXIS_CUT ? 'enough' : 'notyet');
const flipLead = (p: 'mom' | 'child') => (p === 'mom' ? 'child' : 'mom');
const flipTalk = (p: 'enough' | 'notyet') => (p === 'enough' ? 'notyet' : 'enough');

export interface ParentingVerdict {
  type: ParentingType;
  /** 경계에 더 가까운 축을 넘긴 이웃 — 「당신과 가까운 다른 유형」. */
  second: ParentingType;
  /** 경계 구간에 있는 축(둘 다일 수 있다). 비어 있으면 또렷한 사분면. */
  edges: ParentingAxis[];
  /** 공감 평균이 `WARM_MIN` 이상 — 이름 앞 「따뜻한」. */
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
  // 2순위 = 더 가까운 축을 넘긴 이웃. 같으면 주도권 축(사분면 표의 가로 이웃).
  const second = dLead <= dTalk ? QUADRANT[flipLead(lp)][tp] : QUADRANT[lp][flipTalk(tp)];
  return { type: QUADRANT[lp][tp], second, edges, warm: scores.empathy >= WARM_MIN };
}

/** 축 평균 → 오른쪽 극 비율(0~100). 16Personalities식 「아이가 먼저 68% · 엄마가 먼저 32%」. */
export function polePercent(v: number): number {
  return Math.round(Math.min(100, Math.max(0, ((v - 1) / 4) * 100)));
}

export interface ParentingReport {
  label: string;
  headline: string;
  /** 당신이 이미 잘하고 있는 것 — 사분면의 **위치**에서 나오는 문장이라 점수와 모순되지 않는다. */
  strength: string;
  practice: string;
  tonight: { lead: string; questions: readonly [string, string] };
  bridge: string;
}

/**
 * 네 유형 문안. 밀착 케어형은 편집장이 준 예시 문장을 바탕으로, 나머지 셋은 같은 어조로 저작했다.
 * 어조 규칙: 「놓치고 있다」가 아니라 「조금 다르다 · 더 연습할 수 있다」 · 오늘 밤 질문은 아이에게 그대로 읽어 줄 수 있는 말.
 */
export const PARENTING_REPORTS: Readonly<Record<ParentingType, ParentingReport>> = {
  care: {
    label: '밀착 케어형',
    headline: '아이를 세심하게 챙기는 밀착 케어형 엄마',
    strength: '아이의 일상과 작은 변화를 세심하게 살피고, 마음을 나누는 시간도 꾸준히 내고 있어요. 아이는 「엄마가 나를 보고 있다」는 안정감을 받고 있어요.',
    practice: '아이를 잘 챙기는 것과 아이가 스스로 정하게 두는 것은 조금 달라요. 아이가 원하는 것을 먼저 추측하기보다, 자기 생각을 말할 기회를 줘 보세요. 대신 해 주기 전에 한 번 물어보는 것으로 충분해요.',
    tonight: {
      lead: '잠들기 전, 대신 정해 주는 대신 이렇게 물어보세요.',
      questions: ['오늘 네가 직접 고른 건 뭐였어?', '너는 어떻게 하고 싶었어?'],
    },
    bridge: '이야기의 갈림길마다 아이가 직접 고르니, 엄마가 대신 정하지 않아도 「네 생각」을 말할 자리가 생겨요.',
  },
  empathy: {
    label: '공감 대화형',
    headline: '아이의 마음을 먼저 헤아리는 공감 대화형 엄마',
    strength: '아이가 스스로 고르게 기다려 주고, 그 마음을 묻는 대화도 자주 나누고 있어요. 아이는 「내 마음을 말해도 괜찮다」는 것을 배우고 있어요.',
    practice: '듣는 것은 이미 잘하고 있어요. 다음 연습은 아이가 그 감정에 이름을 붙이고 구체적으로 말하도록 돕는 거예요. 「왜 그랬어?」는 변명을 부르지만, 「그때 어떤 마음이었어?」는 이야기를 불러요.',
    tonight: {
      lead: '잠들기 전 오늘 있었던 일 하나를 골라, 이렇게 물어보세요.',
      questions: ['오늘 가장 재미있었던 일은 뭐야?', '그때 어떤 기분이었어?'],
    },
    bridge: '책이 질문으로 끝나요. 이야기 속 주인공의 마음을 묻는 데서 시작하면, 아이가 제 감정을 말하기가 훨씬 쉬워져요.',
  },
  effort: {
    label: '최선의 노력형',
    headline: '마음만큼 시간이 따라 주지 않는 최선의 노력형 엄마',
    strength: '아이에게 잘해 주고 싶은 마음이 분명하고, 필요한 것을 먼저 챙겨 주려고 애써요. 그 마음은 아이에게 이미 전해지고 있어요.',
    practice: '함께 있는 시간이 길어도 서로의 생각을 나누는 시간은 따로 있어야 해요. 긴 시간을 새로 만들기보다, 이미 있는 하루의 틈 하나(잠들기 전 5분)에 「오늘의 마음」을 묻는 것부터 시작해 보세요.',
    tonight: {
      lead: '잠들기 전 5분이면 충분해요. 이렇게 물어보세요.',
      questions: ['오늘 하루 중에 제일 좋았던 순간은 언제야?', '엄마한테 말하고 싶었는데 못 한 거 있어?'],
    },
    bridge: '따로 시간을 내지 않아도, 잠들기 전 책 한 권을 같이 만드는 시간이 그대로 마음을 나누는 자리가 돼요.',
  },
  autonomy: {
    label: '자율 성장형',
    headline: '아이의 선택을 믿고 지켜보는 자율 성장형 엄마',
    strength: '아이가 스스로 고르고 겪어 보게 기다려 줘요. 아이는 「내가 정해도 된다」는 자신감을 키우고 있어요.',
    practice: '선택권을 주는 것만큼, 그 선택의 이유와 감정을 함께 돌아보는 시간도 중요해요. 결과를 지켜보는 데서 한 걸음 더 — 아이가 왜 그렇게 골랐는지, 고르고 나서 어떤 마음이었는지 물어보세요.',
    tonight: {
      lead: '오늘 아이가 스스로 정한 일 하나를 떠올리고, 이렇게 물어보세요.',
      questions: ['네가 그렇게 고른 이유가 궁금해. 어떤 생각이었어?', '고르고 나서 기분이 어땠어?'],
    },
    bridge: '아이가 고른 갈림길이 책에 그대로 남아요. 「왜 그쪽으로 갔어?」를 물을 거리가 한 권마다 생겨요.',
  },
};

export interface ParentingResult extends ParentingVerdict {
  scores: Record<ParentingAxis, number>;
  report: ParentingReport;
  /** 화면 제목 — 「따뜻한 밀착 케어형」 / 「밀착 케어형」. */
  title: string;
}

export function buildParentingResult(answers: ParentingAnswers): ParentingResult {
  const scores = parentingAxisScores(answers);
  const verdict = decideParentingType(scores);
  const report = PARENTING_REPORTS[verdict.type];
  return { ...verdict, scores, report, title: (verdict.warm ? '따뜻한 ' : '') + report.label };
}

/* ───────────────────────── 「상위 몇 %」 — 실제 참여자 분포 (편집장 결정 1-A · 2026-10-18) ───────────────────────── */

/** 총점 = 역채점 반영한 16문항 합. 16~80. 안 푼 문항은 3으로 친다(화면은 16개를 다 풀어야 리포트로 간다). */
export const PTEST_SCORE_MIN = 16;
export const PTEST_SCORE_MAX = 80;
export function parentingTotalScore(answers: ParentingAnswers): number {
  let sum = 0;
  for (const q of PARENTING_QUESTIONS) {
    const a = answers[q.id];
    sum += isParentingAnswer(a) ? effectiveScore(q, a) : 3;
  }
  return sum;
}

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** 퍼널 단계 `ptest_score_<총점>` — 서버 화이트리스트가 같은 범위를 생성한다(`clientFunnelStages.ts`). */
export const PTEST_SCORE_STAGES: readonly string[] = range(PTEST_SCORE_MIN, PTEST_SCORE_MAX).map((n) => `ptest_score_${n}`);
export const ptestScoreStage = (score: number) => `ptest_score_${Math.min(PTEST_SCORE_MAX, Math.max(PTEST_SCORE_MIN, Math.round(score)))}` as const;

/**
 * 품질 게이트용 카운터(설계 §5) — 전부 단계 이름뿐, PII 0.
 *   `ptest_item_<id>_<1..5>` 문항별 응답 분포(죽은 문항 찾기 · 한 보기 70% 초과면 교체)
 *   `ptest_lead_<6..30>` · `ptest_talk_<6..30>` 두 축의 총점 분포(컷을 실측 중앙값으로 옮길 때 · 경계 비율)
 *   `ptest_fit_yes` / `ptest_fit_no` 리포트 「맞아요 / 아니에요」(수용도 · 70% 이상)
 */
export const PTEST_ITEM_STAGES: readonly string[] = PARENTING_QUESTIONS.flatMap((q) => range(1, 5).map((v) => `ptest_item_${q.id}_${v}`));
export const PTEST_AXIS_MIN = 6;
export const PTEST_AXIS_MAX = 30;
export const PTEST_AXIS_STAGES: readonly string[] = (['lead', 'talk'] as const).flatMap((ax) => range(PTEST_AXIS_MIN, PTEST_AXIS_MAX).map((n) => `ptest_${ax}_${n}`));
export const ptestItemStage = (qid: string, a: ParentingAnswer) => `ptest_item_${qid}_${a}` as const;
export function ptestAxisStage(axis: 'lead' | 'talk', answers: ParentingAnswers): `ptest_${'lead' | 'talk'}_${number}` {
  let sum = 0;
  for (const q of PARENTING_QUESTIONS) {
    if (SUBSCALE_AXIS[q.subscale] !== axis) continue;
    const a = answers[q.id];
    sum += isParentingAnswer(a) ? effectiveScore(q, a) : 3;
  }
  return `ptest_${axis}_${Math.min(PTEST_AXIS_MAX, Math.max(PTEST_AXIS_MIN, sum))}`;
}

/**
 * 이 수보다 참여자가 적으면 백분위를 보여 주지 않는다 — 다섯 명 중 1등은 「상위 17%」가 아니라 운이다.
 * 그 전에는 「지금까지 N명 · 30명이 넘으면 상위 몇 %인지 보여 드려요」로 **약속을 미루되 거짓말은 안 한다.**
 */
export const PTEST_MIN_SAMPLE = 30;

/** 서버가 주는 분포 — 총점별 참여 수. 키는 총점(문자열이어도 받는다). */
export type PtestDistribution = Readonly<Record<string, number>>;

export function ptestSampleSize(dist: PtestDistribution): number {
  let n = 0;
  for (const [k, v] of Object.entries(dist)) if (Number.isFinite(Number(k)) && Number.isFinite(v) && v > 0) n += v;
  return n;
}

/**
 * 「지금까지 참여한 엄마 N명 중 상위 X%」. 나 자신을 포함해 센다 — 나보다 높은 사람 + 나(1) / 전체 + 1.
 * 그래서 1등은 100/(N+1)(N=30이면 4%), 꼴찌는 100%. 백분위를 올림해 「상위 0%」가 나오지 않게 한다.
 * ⚠️ 내 점수가 이미 서버에 반영됐는지(경합)는 모른다 — 한 명 차이는 N≥30에서 1%p 안이라 감수한다.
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
