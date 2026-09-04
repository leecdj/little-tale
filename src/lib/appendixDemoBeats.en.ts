import type { DemoWord } from './appendixDemoBeats.ts';

/**
 * 랜딩 "낱말놀이 시연"의 **영어판 데이터** — 한국어판(`appendixDemoBeats.ts`)의 형제.
 *
 * ⚠️ 왜 스냅샷인가: 한국어판과 같은 이유다. 원본 사전(`wordDictionaryEn.ts`)은 268 표제어이고
 *    랜딩은 첫 화면이라 통째로 import하면 그 무게가 LCP에 얹힌다. 여기 필요한 건 낱말 다섯뿐.
 *    대신 `appendixDemoBeats.en.test.ts`가 매 테스트마다 원본과 대조한다 — 낡으면 붉어진다.
 *
 * 🔴 **문구를 "더 예쁘게" 고치지 말 것.** 이 섹션의 존재 이유가 실제 제품 화면이라는 것이다.
 *    아래 값은 전부 실제 생성기를 돌려 받아 적었다(`parentTalkEn.ts` · `rhymeCollect.ts`).
 *
 * ## 🔴 주인공 낱말이 한국어와 다르다 — 그럴 수밖에 없다
 * 한국어 시연의 주인공은 `폭신한`이고 그 낱말이 책 1쪽 문장에 그대로 있다("폭신한 낙엽이…").
 * 영어 사전은 그 낱말을 `fluffy`로 옮겼는데, **영어 산문 1쪽은 `Soft leaves covered the path.`**
 * 라 `fluffy`가 그 문장에 없다(실측 2026-09-05 · `companionBookProse.en.ts` adventure s0A p1).
 * 2장의 보상이 «네 책에 이렇게 나왔어»인데 낱말이 문장에 없으면 그 장이 **거짓말**이 된다.
 *
 * 그래서 영어판 주인공은 그 문장에 실제로 있는 낱말 **`path`**다. 시연이 파는 것은 낱말
 * 하나가 아니라 **구조**이므로, 언어마다 그 언어의 다섯이 서는 편이 오히려 정직하다.
 * 💡 남는 문제(이 파일 밖): 영어 산문이 `폭신한`을 `Soft`로 옮겨 사전(`fluffy`)과 어긋난다.
 *    한국어는 `appendix_pool_repair.ts`가 «표제어는 그 책 산문에 있어야 한다»를 강제하는데
 *    영어엔 그 자가 없다. 보고만 하고 여기서 고치지 않는다.
 *
 * ## 다섯을 고른 규칙 — 한국어판과 같다
 * 고유어 3(같은 배경 `a-forest`) + 정서·태도 2. 그리고 **세 갈래가 한 화면에 다 선다**:
 *   path(noun → fetch) · snore(sound·talk="act" → act) · excited(adjective·talk="share" → share).
 * 한국어판이 형용사·의태어·감탄사로 셋을 세운 것과 같은 목적이다(`TALK_PROMPTS_EN`의 전부).
 */

/**
 * 주인공 낱말 = `a-forest-sanchaekgil`(`path`).
 *
 * 조건은 한국어판과 같다: ①그림이 실재하고(`/assets/appendix/{id}.webp` — id가 한국어와
 * 같아 **같은 파일을 쓴다**) ②사전 원문 그대로 ③책 산문에 그 낱말이 든 문장이 있고
 * ④형제 낱말 둘도 그림이 있어 보기 카드 셋이 전부 그림으로 선다.
 */
export const DEMO_WORD_EN = {
  id: 'a-forest-sanchaekgil',
  word: 'path',
  /** 사전 gloss 원문 */
  gloss: 'A path is for walking, step by step.',
} as const;

/**
 * 보기 3장 — 오답은 **같은 책의 다른 목표 낱말**이다(실제 활동의 규칙 그대로).
 * 정답을 가운데 둔다(한국어판과 같은 이유 — 시연은 한 문항뿐이라 어긋낼 대상이 없다).
 */
export const DEMO_CHOICES_EN: readonly DemoWord[] = [
  { id: 'a-forest-keodaran', word: 'big' },
  { id: 'a-forest-sanchaekgil', word: 'path' },
  { id: 'a-forest-deureureong', word: 'snore' },
];

/** 무대(왼쪽 종이)에 서는 낱말 다섯 — 실제 세트 크기. 고유어 3 + 정서·태도 2. */
export const DEMO_STAGE_WORDS_EN: readonly DemoWord[] = [
  /* ── 고유어 3 — 이 책의 배경(숲) ── */
  { id: 'a-forest-sanchaekgil', word: 'path' },
  { id: 'a-forest-keodaran', word: 'big' },
  { id: 'a-forest-deureureong', word: 'snore' },
  /* ── 정서·태도 2 — 여러 책에 걸쳐 나오는 낱말 ── */
  { id: 'u-dugeun', word: 'excited' },
  { id: 'u-jumeok', word: 'thank you' },
];

/**
 * 책 문장 — `companionBookProse.en.ts`의 adventure s0A **1쪽 첫 줄**을 한국어판과 같은
 * 방식으로 쪼갠 것("Soft leaves covered the path.").
 * 한국어판은 `before`가 빈 문자열이었지만(문장이 그 낱말로 시작) 영어는 끝에 온다.
 */
export const DEMO_QUOTE_EN = {
  before: 'Soft leaves covered the ',
  word: 'path',
  after: '.',
  /** 그 산문에서 이 문장이 있는 쪽 — 화면 캡션이 "My book, p.{page}"다. */
  page: 1,
} as const;

/**
 * 마지막 장(Ask about it)이 이 낱말에 대해 실제로 만드는 질문.
 * `talkQuestionForEn(promptForWordEn(entry), '', entry)`의 반환값이다 — 명사라 **fetch** 갈래.
 * 랜딩엔 아이 이름이 없으므로 호격 절이 빠진 형태가 맞다(생성기가 그렇게 낸다).
 */
export const DEMO_TALK_EN = {
  label: 'Go and find',
  question: 'Can you find something that makes you think of a path?',
} as const;

/**
 * 질문이 낱말마다 달라진다는 것을 보여주는 **추가 질문 둘** — 실제 생성기 출력이다.
 * 갈래는 셋 다 다르다: path(noun → fetch) · snore(act) · excited(share).
 */
export const DEMO_TALK_MORE_EN: readonly { word: string; question: string }[] = [
  { word: 'snore', question: 'Can you show me how you snore?' },
  { word: 'excited', question: 'When do you feel excited?' },
];

/**
 * 3장의 **운 판** — `buildRhymeRound(set, '/3', 0)`의 반환값 그대로.
 *
 * 🔴 영어 3장은 한국어의 «글자 쌓기»가 아니라 «Same sound»(운 모으기)다. 한글은 네모 한 칸이
 *    곧 한 소리라 조각이 눈에 보이는데 영어엔 그 단위가 없고, 그래서 영어 사전의 `syllables`는
 *    **비어 있다** — 글자 쌓기는 영어에서 구조적으로 성립하지 않는다(`rimeBank.ts` 머리 주석).
 *    이 한 장이 시연에서 «영어판은 번역이 아니라 그 언어의 놀이»를 보여주는 자리다.
 */
export const DEMO_RHYME_EN = {
  /** 오늘의 소리. 다섯 중 운 가족이 있는 유일한 낱말이다. */
  anchor: 'big',
  /** 운 어미 — 화면이 `b` + `ig`로 색을 갈라 보여 준다. */
  rime: 'ig',
  /** 모아야 하는 것(anchor를 뺀 그 가족). */
  answer: ['dig', 'pig', 'wig'] as const,
  /** 판에 흩어 놓는 전부 — 정답 셋 + 미끼 셋(그 책의 다른 낱말). 결정론 섞기 결과 그대로. */
  board: ['snore', 'excited', 'path', 'wig', 'pig', 'dig'] as const,
} as const;

/**
 * 네 장 — 이름은 `APPENDIX_SLOTS_EN`의 title 그대로다.
 * 3장만 한국어와 이름이 다르다(글자 쌓기 → Same sound). 나머지 셋은 하는 일이 같다.
 */
export const DEMO_BEATS_EN: readonly { slot: number; title: string; cue?: string }[] = [
  { slot: 1, title: 'Listen and find' },
  { slot: 2, title: 'What it means' },
  { slot: 3, title: 'Same sound' },
  { slot: 4, title: 'Ask about it', cue: DEMO_TALK_EN.label },
];

/**
 * 3장 화면에 실제로 뜨는 안내문 — `RhymeCollect.tsx`가 렌더하는 그 문장이다.
 * ⚠️ 지어내지 않는다. 대조 테스트가 그 파일에서 이 문자열을 찾는다.
 */
export const DEMO_RHYME_CUE_EN = 'Find the words that end the same way.';

/**
 * 2장 책 문장 캡션 — 실제 화면(`ListenAndFind`의 `book-quote-page`)이 영어에서 쓰는 형식.
 * 한국어판의 "내 책 {page}쪽"에 대응한다.
 */
export const DEMO_QUOTE_CAPTION_EN = `My book, p.${DEMO_QUOTE_EN.page}`;

/**
 * 아이 대답 버블 한 줄 — **랜딩 카피**다(제품이 만드는 문장이 아니다).
 * 한국어판의 "찾았다! 폭신폭신 내 베개!"와 같은 자리·같은 성격이고, 경계는 그쪽 주석과 같다.
 * 편집장이 명시 지시한 «경험 연출»이라 여기 적어 둔다.
 */
export const DEMO_CHILD_REPLY_EN = 'Found it! The little road on my rug!';

/**
 * "이런 질문도 있어요"의 영어판 — **랜딩 카피**다(제품이 만드는 문장이 아니다).
 * 이 줄은 종이 위 영어 문장들 한가운데에 있어서 그 책의 언어를 따라야 한다 —
 * 한국어로 남기면 그 자리에서 고장으로 읽힌다(실측 2026-09-05 · 영어 4장 스크린샷).
 */
export const DEMO_MORE_LABEL_EN = 'More questions like this';
