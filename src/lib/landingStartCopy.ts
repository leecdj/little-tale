/**
 * 랜딩 시작 폼(① 이야기 고르기 · ② 주인공 만들기)의 문구 — 한국어/영어.
 *
 * [2026-10-09 편집장] 언어는 카드 오른쪽 위 작은 「한 | EN」 토글이고 **한국어가 기본**이다.
 * EN을 고르면 **이 두 카드만** 영어로 바뀌고 책이 영어로 나온다. 랜딩의 나머지(헤드라인·FAQ·결제)는
 * 한국어 그대로다 — 사이트 전체 영어판은 해외 광고를 돌릴 때 따로 정한다.
 */
export type StartLang = 'ko' | 'en';

export const START_COPY = {
  ko: {
    steps: ['이야기 고르기', '주인공 만들기', '시작!'],
    stepsAria: (n: number) => `시작까지 세 걸음 — 지금 ${n}단계`,
    langAria: '이야기 언어 — 대화와 동화책이 이 언어로 나와요',
    /* [2026-10-10 편집장 «부모가 아이에게 가르치고 싶은 가치를 고르는 느낌으로 — 질문도 그렇게»] */
    /* [2026-10-10 편집장 «어떤 아이로 크면 좋겠어요? — 용기 있는 아이, 다정한 아이 이런 식으로»] */
    themeTitle: '어떤 아이로 자라면 좋겠어요?',
    /* [2026-10-10 편집장 «속마음과 어떤 마음을 키워 줄까요 — 둘 다 좋은데 연결이 안 된다»] 제목 바로 아래 다리 한 줄. */
    themeBridge: '다 읽고 나면, 책 끝 질문으로 속마음을 들어요', // [2026-10-10 편집장 «워딩이 이상해»]
    themeGroupAria: '이야기 유형 고르기 — 누르면 바로 시작해요',
    enNote: '',
    nameLabel: '나의 이름',
    namePlaceholder: '예: 민준, 서아',
    whoLabel: '나는 누구?',
    needName: '먼저 나의 이름을 써 주세요',
    needWho: '나는 누구인지 하나 골라 주세요',
    modeAria: '어떻게 만들까요?',
    // [2026-10-10 편집장 «지저분하다 — 1분·15분을 메인으로, 나머지는 작게»] 큰 글씨 = 시간, 작은 글씨 = 할 일.
    quickTitle: '1분',
    quickValue: '바로 받기',
    togetherTitle: '15분',
    togetherValue: '아이가 직접 만들기', // [2026-10-10 편집장 «아이가 하는 것처럼 보이게»]
    back: '이야기 다시 고르기',
    sameBook: '어느 쪽이든 우리 아이가 주인공인 그림 동화책이 나와요',
    photoAdd: '아이 사진',
    photoHint: '선택', // [2026-10-10 편집장] «아이 얼굴로 그려요» 문구 삭제
    photoAlt: '넣은 아이 사진',
    photoRemove: '사진 빼기',
    photoDialogTitle: '아이 사진 넣기',
    guideTitle: '이런 사진이 가장 닮게 나와요',
    guideGood: '좋아요',
    guideBad: ['어두워요', '흐려요', '너무 멀어요'],
    guideTips: '정면 · 얼굴이 크게 · 아이 혼자 · 모자·선글라스 없이',
    photoChecking: '사진 확인 중…',
    photoRetry: '다시 골라 주세요',
    photoReject: {
      no_face: '얼굴을 찾지 못했어요',
      multi_face: '아이 혼자 나온 사진으로',
      too_small: '얼굴이 크게 나온 사진으로',
      too_dark: '더 밝은 사진으로',
      unsafe: '쓸 수 없는 사진이에요',
    },
    consentTitle: '아이 사진은 이렇게 써요',
    consentItems: [
      '주인공 그림을 그리는 데만 써요.',
      '그림이 나오면 사진은 바로 지워요. 따로 저장하지 않아요.',
      '위치·촬영 정보는 폰에서 지우고 보내요.',
    ],
    consentCheck: '아이의 보호자(법정대리인)예요',
    consentPick: '사진 고르기',
    consentCancel: '안 할래요',
  },
  en: {
    steps: ['Story', 'Hero', 'Start!'], // 360px 한 줄 — 「Pick a story」류는 두 줄로 접힌다(실측)
    stepsAria: (n: number) => `Three steps to start — now step ${n}`,
    langAria: 'Story language — the chat and the book come out in this language',
    themeTitle: 'Who do you hope your child grows into?',
    themeBridge: 'After reading, hear their heart with the questions at the end',
    themeGroupAria: 'Pick a story type — tap to start',
    enNote: '', // [2026-10-10 편집장] «The book will be written in English.» 걷음 — EN 토글로 이미 분명하다.
    nameLabel: 'My name',
    namePlaceholder: 'e.g. Emma, Leo',
    whoLabel: 'Who am I?',
    needName: 'Write my name first',
    needWho: 'Pick who I am',
    modeAria: 'How do you want to make it?',
    quickTitle: '1 min',
    quickValue: 'Get it now',
    togetherTitle: '15 min',
    togetherValue: 'Your child makes it',
    back: 'Pick another story',
    sameBook: 'Either way, your child stars in a picture storybook',
    photoAdd: "Child's photo",
    photoHint: 'Optional',
    photoAlt: 'Your child photo',
    photoRemove: 'Remove photo',
    photoDialogTitle: "Add your child's photo",
    guideTitle: 'Photos like this look most like your child',
    guideGood: 'Good',
    guideBad: ['Too dark', 'Blurry', 'Too far'],
    guideTips: 'Facing the camera · face fills the frame · child alone · no hat or sunglasses',
    photoChecking: 'Checking photo…',
    photoRetry: 'Please choose another',
    photoReject: {
      no_face: "We couldn't find a face",
      multi_face: 'Use a photo of your child alone',
      too_small: 'Use a closer photo of the face',
      too_dark: 'Use a brighter photo',
      unsafe: "This photo can't be used",
    },
    consentTitle: 'How we use your photo',
    consentItems: [
      'Only to draw the storybook hero.',
      'Deleted as soon as the picture is drawn. Never stored.',
      'Location and camera data are removed on your phone.',
    ],
    consentCheck: "I am the child's parent or guardian",
    consentPick: 'Choose a photo',
    consentCancel: 'Not now',
  },
} as const;

/** 테마 6종 영어 라벨 — 값은 `STORY_THEMES`(storyThemes.ts)와 같은 축. */
export const THEME_LABEL_EN: Readonly<Record<string, string>> = {
  adventure: 'Adventure', magic: 'Magic', friendship: 'Friendship',
  family: 'Family', growth: 'Growing up', nature: 'Nature',
};

/** 주인공 모습 10종 영어 라벨 — 값은 `CHARACTER_TYPES`(characterCreation.ts)와 같은 축. */
export const CHARACTER_LABEL_EN: Readonly<Record<string, string>> = {
  child: 'Kid', rabbit: 'Bunny', cat: 'Cat', dog: 'Puppy', fox: 'Fox',
  bear: 'Bear', lion: 'Lion', dinosaur: 'Dino', fairy: 'Fairy', wizard: 'Wizard',
};

/**
 * [2026-10-09 편집장 «공룡·토끼·곰·여우 빼고»] 랜딩 시작 폼에 보이는 모습 6종(3×2).
 * 다른 진입(편집 등)은 `CHARACTER_TYPES` 10종 그대로다(이미 그 모습으로 만든 책을 깨지 않게).
 */
export const LANDING_CHARACTER_VALUES: readonly string[] = ['child', 'cat', 'dog', 'lion', 'fairy', 'wizard'];

export function startLang(language: string): StartLang {
  return language === 'en' ? 'en' : 'ko';
}

/**
 * [2026-10-10 편집장 «테마마다 어떤 가치가 담겼는지 부모가 한눈에 — 아이가 주인공의 여정을 따라가며 그 가치를 배우길 바라는 마음»]
 * 테마 = 이야기의 무대, 가치 = 그 이야기의 여정이 가르치는 것. 한 줄은 **실제 저작 이야기**에서 뽑았다
 * (예: 모험 «깊은 동굴 속엔 뭐가 있을까?» · 성장 «혼자 자전거 탈 수 있을까?» · 자연 «아기 새 둥지는 괜찮을까?» — companionPaletteI18n 제목).
 * 이야기를 바꾸면 여기 말도 같이 본다.
 */
export const THEME_VALUES: Readonly<Record<StartLang, Readonly<Record<string, { value: string; line: string }>>>> = {
  /* [2026-10-10 편집장 «워딩이 너무 많다 — 바로 직관적으로, 무엇을 배우는지 핵심 단어나 한 문장»]
     value = 배우는 것 한 단어(이 단어가 나중에 테마별 «속마음 질문 2개»의 기준이 된다) · line = «~하는 마음» 한 줄(속마음 메시지와 잇는다). */
  ko: {
    adventure: { value: '용기 있는 아이', line: '무서워도 해 보는 마음' },
    magic: { value: '다정한 아이', line: '속상한 친구를 돕는 마음' },
    friendship: { value: '나눌 줄 아는 아이', line: '나누고 같이 노는 마음' }, // [2026-10-10 편집장 «함께란 단어가 이상해»]
    family: { value: '사랑이 많은 아이', line: '고맙다고 말하는 마음' },
    growth: { value: '끝까지 해내는 아이', line: '끝까지 해내는 마음' },
    nature: { value: '생명을 아끼는 아이', line: '작은 생명을 아끼는 마음' },
  },
  en: {
    adventure: { value: "A brave child", line: 'Trying even when scared' },
    magic: { value: "A kind child", line: 'Helping a sad friend' },
    friendship: { value: "A child who shares", line: 'Sharing and playing together' },
    family: { value: "A loving child", line: 'Saying thank you' },
    growth: { value: "A child who never gives up", line: 'Seeing it through' },
    nature: { value: "A child who cares for life", line: 'Caring for little creatures' },
  },
};
