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
      { label: '엄마 손 잡고 한참 보다가 천천히 가요', pole: 'left' },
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

export interface ChildReport {
  /** 유형 이름 — [2026-10-20 편집장 결정 2-A] 「[수식어] 꼬마 [캐릭터]」(바이럴 공식: 긴 수식어 + 명사). 카드 제목은 「우리 아이는 {label}」. */
  label: string;
  blurb: string;
  strength: string;
  practice: string;
  tonight: { lead: string; questions: readonly [string, string] };
  img: string;
}

/**
 * 네 유형 문안 — 입말로, 괄호 인용 없이. 어조: 놓치고 있다가 아니라 **이 아이가 더 잘 자라는 환경이 있다**.
 * 「오늘 밤」은 부모가 아이에게 그대로 해 볼 수 있는 말·행동. [2026-10-20 편집장 편집판 확정]
 */
export const CHILD_REPORTS: Readonly<Record<ChildType, ChildReport>> = {
  explorer: {
    label: '먼저 뛰는 꼬마 탐험가',
    blurb: '새 놀이터에 1등으로 뛰어들고, 좋으면 좋다고 온몸으로 말하는 아이예요.',
    strength: '낯선 걸 겁내지 않고, 기분이 얼굴에 그대로 보여서 주변이 아이 마음을 읽기 쉬워요. 새 친구도 금방 사귀는 편이에요.',
    practice: '뛰어든 다음에 한 번 멈추는 연습이 이 아이의 다음 계단이에요. 하기 전에 같이 셋까지 세기, 끝나고 어땠는지 한마디 묻기 — 아주 짧은 멈춤이면 돼요.',
    tonight: {
      lead: '오늘 아이가 제일 신났던 순간을 떠올리고 이렇게 물어보세요.',
      questions: ['오늘 제일 먼저 해 본 건 뭐였어?', '그거 하기 전에 잠깐 어떤 생각이 들었어?'],
    },
    img: IMG('type-autonomy'),
  },
  pioneer: {
    label: '조용히 가는 꼬마 개척가',
    blurb: '일단 해 보는 건 빠른데, 기쁜지 속상한지는 물어봐야 나오는 아이예요.',
    strength: '겁 없이 시도하고 스스로 길을 찾아요. 떠들썩하게 알리지 않아서 어른이 놓치기 쉽지만, 이미 많은 걸 혼자 해내고 있어요.',
    practice: '해 본 것의 느낌을 말로 꺼내는 연습이 이 아이의 다음 계단이에요. 잘했는지 대신 어땠는지 묻고, 대답이 짧아도 기다려 주세요.',
    tonight: {
      lead: '오늘 아이가 혼자 해낸 일 하나를 떠올리고 이렇게 물어보세요.',
      questions: ['그거 할 때 기분이 어땠어? 하나만 말해 줘.', '엄마가 몰랐던 거, 오늘 하나 있어?'],
    },
    img: IMG('type-effort'),
  },
  artist: {
    label: '마음 가득 꼬마 예술가',
    blurb: '새로운 건 한참 보고 나서 시작하지만, 좋아하는 걸 만나면 온 얼굴로 말하는 아이예요.',
    strength: '보는 힘과 표현하는 힘을 같이 가졌어요. 감정이 풍부해서 이야기와 그림에 깊이 빠지고, 친구 마음도 잘 알아채요.',
    practice: '시작의 문턱을 낮춰 주는 게 이 아이의 다음 계단이에요. 같이 가 줄게, 한 번만 보고 정하자 — 처음 한 걸음에만 손을 빌려 주고, 그다음은 아이가 가게 두세요.',
    tonight: {
      lead: '오늘 아이가 망설이다 해낸 일 하나를 떠올리고 이렇게 말해 보세요.',
      questions: ['처음엔 어땠고, 해 보니까 어땠어?', '내일은 뭐부터 해 보고 싶어?'],
    },
    img: IMG('type-empathy'),
  },
  observer: {
    label: '깊이 보는 꼬마 관찰가',
    blurb: '새로운 건 충분히 보고 나서, 마음은 혼자 오래 품는 아이예요.',
    strength: '꼼꼼하게 보고 깊이 생각해요. 한 번 시작하면 오래 가고, 작은 변화를 잘 알아채요. 떠들썩하지 않아도 속은 아주 풍부해요.',
    practice: '마음을 밖으로 꺼낼 작은 문을 자주 열어 주는 게 이 아이의 다음 계단이에요. 왜 안 해 대신 뭘 보고 있어로 묻고, 대답이 없어도 괜찮다고 알려 주세요.',
    tonight: {
      lead: '잠들기 전, 오늘 아이가 오래 들여다본 것 하나를 떠올리고 이렇게 물어보세요.',
      questions: ['오늘 제일 오래 본 건 뭐였어?', '말 안 했는데 속으로 좋았던 거 있어?'],
    },
    img: IMG('type-care'),
  },
};

export interface ChildResult extends ChildVerdict {
  scores: Record<ChildAxis, number>;
  report: ChildReport;
  /** 카드 제목 — 「푹 빠지는 먼저 뛰는 꼬마 탐험가」 / 「먼저 뛰는 꼬마 탐험가」. */
  title: string;
}

export function buildChildResult(answers: ChildAnswers): ChildResult {
  const scores = childAxisScores(answers);
  const verdict = decideChildType(scores);
  const report = CHILD_REPORTS[verdict.type];
  return { ...verdict, scores, report, title: (verdict.absorbed ? '푹 빠지는 ' : '') + report.label };
}

/* ───────────────────────── 「같은 유형 X%」 — 실제 참여자 유형 분포 (계약 1) ───────────────────────── */

export const CREPORT_MIN_SAMPLE = 30;
export type CreportTypeCounts = Readonly<Record<string, number>>;

export function creportSampleSize(counts: CreportTypeCounts): number {
  return CHILD_TYPES.reduce((n, t) => n + (Number.isFinite(counts[t]) ? Math.max(0, counts[t]) : 0), 0);
}

/** 참여한 아이 중 **같은 유형**의 비율(%) — 줄 세우지 않는다. 표본이 작으면 null. */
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
