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
  { id: 'a-forest-joyakdol', word: '조약돌' },
];

/**
 * 무대(왼쪽 종이)에 서는 낱말 — **다섯**. 실제 부록 세트가 책마다 낱말 다섯이라
 * (`selectAppendixWords`), 셋만 세우면 시연이 제품보다 작게 말하는 셈이다
 * (편집장 지시 2026-08-06 "낱말 5개 있는 거 보여주고").
 *
 * 🔴 **실제 선택기가 만들 수 있는 세트여야 한다**(2026-08-06). 종전엔 다섯 다 `a-forest-*`
 *    고유어여서 **어떤 책도 만들지 않는 세트**였다 — 실제 선택기를 돌려 보고 알았다.
 *    시연이 제품 구조와 다른 물건을 보여주고 있었던 셈이다.
 *
 *    [2026-09-01] 한국어는 「범용」 칸을 없앴다(A′ 이관 — `selectAppendixWords`의 `WORD_COUNT`).
 *    다섯 개 **전부가 그 책의 낱말**이다. 아래 `u-*` 둘은 이제 «범용»이 아니라 이 배경 풀에
 *    실제로 꽂혀 있는 정서·태도 낱말이라, 여전히 실제로 나올 수 있는 다섯이다.
 *    품사가 갈리는 다섯을 고르는 이유는 그대로다(아래).
 *
 * ⚠️ 선택기 출력을 그대로 붙일 수는 없다 — 주인공 낱말은 책 문장(`DEMO_QUOTE`)에 묶여 있어
 *    고정이기 때문이다. 그래서 **규칙만 따르고 나머지 넷을 고른다**: 고유어는 주인공과 같은
 *    배경(a-forest), 범용어는 갈래가 다른 둘.
 *
 * 조건은 `DEMO_WORD`와 같다: 사전 실재 + 그림 실재(`appendixDemoBeats.test.ts`가 매번 확인).
 * 보기 3장(`DEMO_CHOICES`)과 별개다 — 보기 수는 실제 활동의 CHOICE_COUNT를 따른다.
 */
export const DEMO_STAGE_WORDS: readonly DemoWord[] = [
  /* ── 고유어 3 — 이 책의 배경(숲)에서 나온 낱말 ── */
  { id: 'a-forest-poksin', word: '폭신한' },
  { id: 'a-forest-keodaran', word: '커다란' },
  { id: 'a-forest-joyakdol', word: '조약돌' },
  /* ── 정서·태도 낱말 2 — 여러 책에 걸쳐 나오는 낱말 ──
     품사가 다른 둘을 고른다. 의태어 → 해 보기, 감탄사 → 이야기하기이고, 주인공(형용사) →
     찾아오기까지 합쳐 **세 갈래가 한 화면에 다 선다**(`TALK_PROMPTS`가 가진 전부). */
  { id: 'u-dugeun', word: '두근두근' },
  { id: 'u-jumeok', word: '고마워' },
];

/**
 * 섞인(ON) 바퀴의 낱말놀이 두 비트(듣고 찾기·뜻 알기)가 쓰는 자산 — **다른 책**(`a-forest-*`,
 * 모험/숲속 산책길)이 아니라 그 바퀴가 실제로 여는 책 「꼬마 요정을 웃게 할 수 있을까?」
 * (`magic-s0B` · 배경 `마법 숲`)의 낱말이다.
 *
 * ## 🔴 [2026-10-07 편집장] **여는 책을 「성 꼭대기의 아기 별」에서 이 책으로 옮겼다**
 *
 * 지시: 「부록 데모 단어들 다른 편으로 보여주자. 단어가 뿌잉뿌잉 이런 거 이상한 단어가 있어서」.
 * 종전 책(`magic-s3B` · 하늘 사탕성)에서 선택기가 뽑던 다섯은
 * **쿵쾅쿵쾅 · 미끌미끌 · 사탕성 · 뿌잉뿌잉 · 하나씩**이었다. 그중 「뿌잉뿌잉」은 그 책 5쪽에
 * 실제로 나오는 의태어(말랑한 것이 튀는 소리)라 **거짓말은 아니었지만**, 랜딩에서 부모가
 * 처음 만나는 다섯 낱말이 「아이가 배워 가는 낱말」로 읽혀야 하는 자리에 서기엔 약했다.
 * 🔴 **고칠 수 있는 축은 「어떤 책을 여느냐」 하나뿐이다.** 이 묶음은 전부 실제 선택기·문항
 *    생성기의 출력을 옮겨 적은 것이고 테스트가 매번 대조하므로, 낱말만 손으로 갈아 끼우면
 *    시연이 아니라 광고가 된다(`DEMO_TALK_MORE` 머리 주석의 같은 규칙).
 * 🔴 **고른 책이 하나뿐인 이유**: 랜딩이 여는 샘플북은 셋이고(`SAMPLE_BOOKS`) 그중
 *    `adventure-s3B`는 영어책이라 **이미 영어 바퀴가 쓴다**. 한국어 대안은 이 책 하나다.
 * ⚠️ **같이 움직이는 것들** — 책을 바꾸면 앞 두 비트(속마음 질문)의 **쪽 그림·주인공 이름·
 *    저작 문항**도 전부 이 책 것이 된다(주인공 `다인` → `햇살`). 그게 결함이 아니라 계약이다:
 *    한 바퀴는 **한 권**이어야 한다(아래 「두 책이 섞여 나간 사고」).
 *    실측(2026-10-07): 이 책의 다섯 = **고마워 · 잿빛 · 별가루 · 까르르 · 웃음꽃**.
 *    실측(2026-10-09 · 마법 판정판 복원으로 산문이 바뀐 뒤): **별가루 · 고마워 · 웃음꽃 · 잿빛 · 반짝반짝**.
 *    목표 낱말(별가루)은 그대로다 — 보기·무대만 생성기 출력으로 다시 옮겨 적었다.
 *
 * 🔴 **왜 따로 있나 — 이미 한 번 두 책이 섞여 나간 사고**(검수 지적 2026-10-05). 섞인(ON) 바퀴는
 *    앞 두 비트가 그 책의 속마음 질문(쪽 그림·주인공 전부 그 책)인데, 종전엔 뒤 두
 *    낱말놀이 비트가 `PACK_KO`(이 파일의 `DEMO_WORD` 등 — 숲속 산책길 책)를 그대로 물려받고
 *    있었다. 그 결과 화면 하나가 다른 책 쪽 그림 옆에 "폭신한 낙엽이 산책길에
 *    깔렸어요"(또 다른 책 문장)를 "내 책 1쪽"이라고 걸고 있었다 — 시연이 두 권을 한 책인 양 보여줬다.
 * 🔴 **값은 사전에서 옮겨 적었다**(`wordDictionary.ts`의 `magic/마법 숲` 풀 — `m-forest-*`·
 *    공유 정서어 `u-*`). 79KB 사전을 랜딩 번들에 통째로 들이지 않는 이유는 `DEMO_WORD` 머리
 *    주석과 같다. `appendixDemoBeats.test.ts`가 사전·실제 선택기(`selectAppendixWords`)·실제
 *    문항 생성기(`buildListenQuestions`) 출력과 매번 대조한다.
 * ⚠️ `AppendixDemo.tsx`의 `PACK_KO_MIXED`에서만 쓰인다 — OFF·영어 바퀴(`PACK_KO`·`PACK_EN`)는
 *    이 상수들을 모른다(byte-identical 불변식).
 */
export const DEMO_WORD_MIXED = {
  /* ## 🔴 분기는 **`branch: 1`**이다 — 되돌리지 말 것
     2026-10-05에 「선택기가 뽑는 다섯이 달라졌다」며 `branch: 0`으로 돌린 적이 있고, 근거로
     「런타임 호출부가 분기를 모른다」(`selectAppendixWords.ts`의 `prose` 주석)를 들었다.
     그 말은 `PreviewStory`(stories row에 분기가 없다) 얘기이고, **이 바퀴가 여는 샘플북
     경로는 분기를 안다** — `SampleBookViewer`가 `branch: book.branch`를 그대로 넘긴다
     (`magic-s0B`도 **1**). 분기를 틀리면 시연이 보여 주는 다섯과 표지를 눌러 열리는 책의
     다섯이 **서로 달라진다**(그 축에서 한 번 어긋나 있었다 — 2026-10-07 실측으로 잡았다).

     🔴 **고른 낱말이 「별가루」인 이유** — 종전 책에서 고른 것이 그 배경의 간판 명사(사탕성)
        였던 것과 같은 규칙이다. 「마법 숲」의 간판 명사가 별가루이고, 책 **1쪽** 첫 줄에
        나와 빈칸 문장이 짧고 깨끗하다(「햇살이가 ___를 모았지요.」 — `clozeFor` 실측).
     값은 지어낸 것이 아니라 실제 선택기·문항 생성기 출력에서 옮겨 적었고 테스트가 매번 대조한다. */
  id: 'm-forest-byeolgaru',
  word: '별가루',
  /** 사전 gloss 원문 */
  gloss: '별에서 떨어진 아주 작고 반짝이는 알갱이예요.',
} as const;

/**
 * 보기 3장 — **실제 문항 생성기의 출력 그대로**다(`buildListenQuestions(wordSet, 1)`에서
 * 정답이 `m-forest-byeolgaru`인 문항의 `choices`를 뽑아, 정답만 가운데로 옮겼다 — 자리를
 * 가운데 두는 규칙은 `DEMO_CHOICES`와 같다). 오답을 눈대중으로 고르지 않고 그 함수가 실제로
 * 낸 두 낱말(`u-jumeok`·`m-forest-useumkkot`)을 그대로 쓴다 — 지어낸 보기면 시연이 아니다.
 * ⚠️ 생성기 원출력(2026-10-09)은 `[별가루, 고마워, 웃음꽃]`이고 정답이 **처음**에 있었다 — 가운데로 옮긴
 *    것이 이 배열의 유일한 손질이다(위 규칙).
 */
export const DEMO_CHOICES_MIXED: readonly DemoWord[] = [
  { id: 'u-jumeok', word: '고마워' },
  { id: 'm-forest-byeolgaru', word: '별가루' },
  { id: 'm-forest-useumkkot', word: '웃음꽃' },
];

/**
 * 무대에 서는 낱말 다섯 — **실제 선택기의 출력 순서 그대로**다(`selectAppendixWords({ theme:
 * "magic", background: "마법 숲", branch: 1, language: "ko", prose: <이 책 산문> })`).
 * 🔴 **`branch: 1`이다** — 이 바퀴가 여는 책을 `SampleBookViewer`가 그 분기로 열기 때문이다.
 *    경위는 위 `DEMO_WORD_MIXED` 머리 주석.
 * 다섯 전부가 이 책 산문에 실제로 나온다(선택기의 `inThisBook` 필터).
 */
export const DEMO_STAGE_WORDS_MIXED: readonly DemoWord[] = [
  { id: 'm-forest-byeolgaru', word: '별가루' },
  { id: 'u-jumeok', word: '고마워' },
  { id: 'm-forest-useumkkot', word: '웃음꽃' },
  { id: 'm-forest-jaetbit', word: '잿빛' },
  { id: 'u-banjjak', word: '반짝반짝' },
];

/**
 * ⚠️ **여기에 `DEMO_QUOTE_MIXED`가 없는 것은 빠뜨린 게 아니다.** `DEMO_QUOTE`(숲속 산책길)는
 *    산문 파일을 사전처럼 import할 수 없어(Edge 코드) 옮겨 적고 테스트로 대조하지만, 이 책은
 *    `AppendixDemo.tsx`가 이미 `src/lib/sampleBooks.ts`를 들여오고 있다(토론 비트의 쪽 그림·
 *    주인공용) — 번들 무게가 추가로 들지 않는다. 그래서 문장은 **옮겨 적지 않고** `AppendixDemo.tsx`
 *    에서 `bookQuoteFor`+`clozeFor`(`appendix/bookQuote.ts` — `ListenAndFind.tsx`가 실제로 쓰는
 *    그 두 함수)로 그 책의 `pages`에서 직접 뽑는다. 옮겨 적을 것이 없으면 낡을 수도 없다.
 */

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
 * (`talkQuestionFor(promptForWord(entry), '', entry)`). 대조 테스트가 생성기와의 일치를 매번
 * 확인한다 — 지어낸 문장이면 시연이 아니라 광고다.
 *
 * 🔴 **"집에 가서 해 볼 수 있는 말"로 고른다**(편집장 지시 2026-08-06 3차 — "진짜 실질적인
 *    일상 질문"). 종전 둘은 생성기 출력이긴 했지만 부모가 실제로 읽어 줄 문장은 아니었다:
 *      조약돌(명사) → `조약돌이 생각나는 물건, 집에서 하나만 찾아와 볼까?` — 한 다리 건너간다
 *      다가간(동사) → `"다가간" 하는 걸 한 번만 해 볼까?` — 활용형이라 입에 안 붙는다
 *    ⚠️ 문장을 손으로 고쳐 쓰는 길은 없다(대조 테스트 + 시연의 존재 이유). 바꿀 수 있는 건
 *    **어떤 낱말을 무대에 세우느냐**뿐이라, 무대 세트를 규칙대로 다시 짜면서 함께 골랐다.
 *
 * 갈래는 셋 다 다르다: 주인공(형용사 → 찾아오기) · 두근두근(의태어 → 해 보기) ·
 * 고마워(감탄사 → 이야기하기).
 */
export const DEMO_TALK_MORE: readonly { word: string; question: string }[] = [
  { word: '두근두근', question: '어떤 것이 두근두근해?' },
  { word: '고마워', question: '누구에게 "고마워!" 하고 말해 본 적이 있어?' },
];

/**
 * 네 비트 = 부록 **전부**다(2026-08-06).
 *
 * 종전엔 다섯 장 중 넷만 골라 왔다 — 슬롯 4(기억하기/낱말 쓰기)가 슬롯 1과 같은 화면이라
 * 랜딩에서 같은 그림을 두 번 보여주는 셈이었기 때문이다. 이제 그 장이 제품에서 사라져
 * **랜딩이 부록의 전부를 보여준다**(고르지 않았다 = 빠뜨린 것이 없다).
 *
 * `title`은 `appendixJourney.ts`의 장 이름, `cue`는 그 장 화면에 **실제로 뜨는** 안내문이다.
 *
 * 🔴 슬롯 1·2·3의 `cue`는 **없앴다**(2026-08-14). 제품에서 그 안내 줄 자체가 폐지됐기 때문이다
 *    (`ListenAndFind`의 `clueLabel` 줄 · `SyllableStack`의 안내문 — 편집장 지시). 제품에 없는
 *    문장을 랜딩이 계속 읽으면 그게 바로 이 파일이 막으려는 것이다(시연이 아니라 광고).
 *    남은 하나(슬롯 4)는 `TALK_PROMPTS`의 label이라 여전히 화면에 뜬다.
 */
export interface DemoBeat {
  /** 부록 슬롯 번호 — 레일 표시와 테스트 대조에 쓴다 */
  slot: number;
  title: string;
  /**
   * 레일 알약이 좁을 때만 대신 세우는 짧은 표기(`TALK_LABEL_SHORT`). 없으면 `title`을 쓴다.
   * 🔴 이름이 둘이 되는 게 아니다 — 자리가 모자라 `truncate`가 물던 칸에서만 바뀐다
   *    (근거·제약 = `backMatterCopy.ts`의 `TALK_LABEL_SHORT` 주석).
   */
  shortTitle?: string;
  /** 그 장 화면에 실제로 뜨는 안내문. 화면에 안내문이 없는 장은 **없다**(지어내지 않는다). */
  cue?: string;
}

export const DEMO_BEATS: readonly DemoBeat[] = [
  { slot: 1, title: '듣고 찾기' },
  { slot: 2, title: '뜻 알기' },
  { slot: 3, title: '글자 쌓기' },
  { slot: 4, title: '질문하기', cue: DEMO_TALK.label },
];

/** 부록 그림 경로 — `wordArt.ts`의 `wordArtSrc`와 같은 규칙(public/ 아래라 절대경로). */
export const appendixArtSrc = (id: string) => `/assets/appendix/${id}.webp`;
