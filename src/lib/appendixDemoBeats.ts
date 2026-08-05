/**
 * 랜딩 "낱말놀이 시연" 데이터 — 실제 부록 자산의 스냅샷.
 *
 * ⚠️ **왜 스냅샷인가**: 원본(`src/lib/appendix/wordDictionary.ts`)은 79KB짜리 250 표제어 사전이다.
 * 랜딩은 앱의 첫 화면이라 사전을 통째로 import하면 그 무게가 LCP에 그대로 얹힌다.
 * 여기 필요한 건 낱말 **세 개**뿐이므로 옮겨 적는다.
 *
 * ⚠️ **조용히 낡는 걸 막는 장치**: `appendixDemoBeats.test.ts`가 아래 값이 원본과 일치하는지
 * 매 테스트마다 확인한다 — 사전·부모질문 함수·책 산문 어느 쪽이 바뀌어도 붉어진다.
 * (`choiceDemoSets.ts`와 같은 계약이다. 그쪽은 Edge 코드라 못 import하는 것이고
 *  여기는 번들 무게 때문인 것만 다르다.)
 *
 * 🔴 문구를 "더 예쁘게" 고치지 말 것 — 이 섹션의 존재 이유가 **실제 제품 화면이라는 것**이다.
 *    문구가 제품과 달라지는 순간 시연이 아니라 광고가 된다.
 *
 * 🔴 **낱말의 출처를 "책에 나온"으로 쓰지 말 것** — 부록 낱말은 본문에서 추출하는 게 아니라
 *    테마·배경·분기로 **먼저 고른다**(`selectAppendixWords`). 그래서 그 표현은 허위 표시다
 *    (F3 교훈 · 편집장 결정 2026-08-05). 승인된 표현은 **"이 책 전용"**이고, 금지어 목록은
 *    `checkoutProduct.ts`의 `APPENDIX_WORD_BANNED_PHRASES` 하나가 원본이다.
 *    ⚠️ 이 규칙을 모르고 랜딩에 "내 책에 나온 낱말"을 심었다가 검수에서 잡혔다(2026-08-06).
 *    결제 시트에서 한 번 제거된 문구가 랜딩에서 재발한 것이라 가드 테스트를 붙였다.
 */

export interface DemoWord {
  /** 부록 사전 id — 그림 파일명과 1:1 (`/assets/appendix/{id}.webp`) */
  id: string;
  word: string;
}

/**
 * 주인공 낱말 = `a-forest-poksin`.
 *
 * 후보 중 이것을 고른 이유는 취향이 아니라 **네 조건을 동시에 만족하는 유일한 부류**라서다:
 *  ① 낱말 그림이 실제로 구워져 있다 (사전 250개 중 그림은 도달 가능한 것만 있다 — `wordArt.ts`)
 *  ② 3음절 → 슬롯 3(글자 쌓기)이 세 칸으로 예쁘게 선다
 *  ③ 라이브 책 산문에 그 낱말이 든 문장이 있다 (아래 `DEMO_QUOTE`)
 *  ④ 형제 낱말 둘도 그림이 있어 보기 카드 3장이 전부 그림으로 선다
 */
export const DEMO_WORD = {
  id: 'a-forest-poksin',
  word: '폭신한',
  /** 사전 gloss 원문 */
  gloss: '눌렀을 때 부드럽게 들어가는 느낌이에요.',
  /** 사전 syllables 원문 — 슬롯 3이 이 순서로 쌓는다 */
  syllables: ['폭', '신', '한'] as const,
} as const;

/**
 * 보기 3장 — **실제 부록 규칙 그대로** 오답이 "같은 책의 다른 목표 낱말"이다
 * (`appendixQuestions.ts`: 오답을 따로 저작하지 않고 그 다섯에서 뽑는다).
 * `a-forest-keodaran`은 사전상 `DEMO_WORD`의 `partnerIds`이기도 하다.
 *
 * 정답을 가운데 둔다 — 실제 활동은 슬롯마다 자리를 어긋내지만(`SLOT_SHIFT`), 시연은
 * 한 문항뿐이라 어긋낼 대상이 없다. 가운데면 좌우 어느 쪽으로도 안 치우친다.
 */
export const DEMO_CHOICES: readonly DemoWord[] = [
  { id: 'a-forest-keodaran', word: '커다란' },
  { id: 'a-forest-poksin', word: '폭신한' },
  { id: 'a-forest-balgeoreum', word: '발걸음' },
];

/**
 * 무대(왼쪽 종이)에 서는 낱말 — **다섯**. 실제 부록 세트가 책마다 낱말 다섯이라
 * (`selectAppendixWords`), 셋만 세우면 시연이 제품보다 작게 말하는 셈이다
 * (편집장 지시 2026-08-06 "낱말 5개 있는 거 보여주고").
 *
 * 다섯의 조건은 `DEMO_WORD`와 같다: 사전 실재 + 그림 실재(같은 a-forest 부류).
 * 보기 3장(`DEMO_CHOICES`)과 별개다 — 보기 수는 실제 활동의 CHOICE_COUNT를 따른다.
 */
export const DEMO_STAGE_WORDS: readonly DemoWord[] = [
  { id: 'a-forest-poksin', word: '폭신한' },
  { id: 'a-forest-keodaran', word: '커다란' },
  { id: 'a-forest-balgeoreum', word: '발걸음' },
  { id: 'a-forest-joyakdol', word: '조약돌' },
  /* 동사 하나를 일부러 넣는다 — 아래 `DEMO_TALK_MORE`가 "질문이 갈래째 달라진다"를
     보여주려면 품사가 다른 낱말이 무대에 있어야 한다(명사 둘이면 같은 틀이 두 번 나온다 —
     편집장 지적 2026-08-06 "예시 질문 2개가 너무 비슷"). */
  { id: 'a-forest-dagagan', word: '다가간' },
];

/**
 * 책 문장 — `companionBookProse.ts`의 adventure 1페이지 첫 줄을 `clozeFor`와 같은 방식으로
 * 쪼갠 것("폭신한 낙엽이 산책길에 깔렸어요.").
 *
 * ⚠️ `before`가 빈 문자열인 건 정상이다 — 문장이 그 낱말로 시작한다. `clozeFor`는
 *    before+after에 한글이 하나도 없을 때만 null을 내므로(낱말이 곧 문장 전체인 경우)
 *    이 문장은 실제 활동에서도 빈칸이 파인다.
 */
export const DEMO_QUOTE = {
  before: '',
  word: '폭신한',
  after: ' 낙엽이 산책길에 깔렸어요.',
  /** 그 산문에서 이 문장이 있는 쪽 — 실제 화면 캡션이 "내 책 {page}쪽"이다. */
  page: 1,
} as const;

/**
 * 마지막 장(질문하기)이 이 낱말에 대해 실제로 만드는 질문.
 * `talkQuestionFor(promptForWord(entry), '', …)`의 반환값이다 — 형용사라 **찾아오기** 갈래가
 * 골라진 결과. 랜딩엔 아이 이름이 없으므로 이름 없는 형태가 맞다.
 *
 * 🔴 2026-08-06에 이 장이 **인출 시험 → 집에서 찾아오기**로 바뀌면서 문구도 함께 옮겼다
 *    (근거 = `parentTalk.ts` 머리 주석). 위 테스트가 생성기와의 일치를 매번 대조한다.
 */
export const DEMO_TALK = {
  /** 갈래는 **낱말의 품사**가 정한다(`promptForWord`) — 폭신한 = 형용사 → 찾아오기. */
  label: '찾아오기',
  question: '집에서 폭신한 것을 하나만 찾아와 볼까?',
} as const;

/**
 * 질문이 낱말마다 달라진다는 것을 보여주는 **추가 질문 둘** — 실제 생성기 출력이다
 * (`talkQuestionFor(promptForWord(entry), '', entry)`). 편집장 지시 2026-08-06 "질문들도
 * 다양하게" + 같은 날 재지적 "예시 2개가 너무 비슷" → **갈래가 다른 둘**로 뽑는다:
 * 조약돌(명사 → 찾아오기 "생각나는 물건" 틀) · 다가간(동사 → 해 보기 틀). 명사 둘이면
 * 같은 틀이 두 번 나와 다양함이 안 보인다. 대조 테스트가 생성기와의 일치를 매번 확인한다 —
 * 지어낸 문장이면 시연이 아니라 광고다.
 */
export const DEMO_TALK_MORE: readonly { word: string; question: string }[] = [
  { word: '조약돌', question: '조약돌이 생각나는 물건, 집에서 하나만 찾아와 볼까?' },
  { word: '다가간', question: '"다가간" 하는 걸 한 번만 해 볼까?' },
];

/**
 * 네 비트 = 부록 **전부**다(2026-08-06).
 *
 * 종전엔 다섯 장 중 넷만 골라 왔다 — 슬롯 4(기억하기/낱말 쓰기)가 슬롯 1과 같은 화면이라
 * 랜딩에서 같은 그림을 두 번 보여주는 셈이었기 때문이다. 이제 그 장이 제품에서 사라져
 * **랜딩이 부록의 전부를 보여준다**(고르지 않았다 = 빠뜨린 것이 없다).
 *
 * `title`은 `appendixJourney.ts`의 장 이름, `cue`는 `ListenAndFind`의 `clueLabel` /
 * 슬롯 4는 `TALK_PROMPTS`의 label. 전부 화면에 실제로 뜨는 문자열이다.
 */
export interface DemoBeat {
  /** 부록 슬롯 번호 — 레일 표시와 테스트 대조에 쓴다 */
  slot: number;
  title: string;
  cue: string;
}

export const DEMO_BEATS: readonly DemoBeat[] = [
  { slot: 1, title: '듣고 찾기', cue: '듣고 골라 봐' },
  { slot: 2, title: '뜻 알기', cue: '무슨 낱말일까요' },
  { slot: 3, title: '글자 쌓기', cue: '앞에서부터 차례로 눌러 봐' },
  { slot: 4, title: '질문하기', cue: DEMO_TALK.label },
];

/** 부록 그림 경로 — `wordArt.ts`의 `wordArtSrc`와 같은 규칙(public/ 아래라 절대경로). */
export const appendixArtSrc = (id: string) => `/assets/appendix/${id}.webp`;
