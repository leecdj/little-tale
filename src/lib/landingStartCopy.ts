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
    themeTitle: '어떤 이야기를 만들까요?',
    themeGroupAria: '이야기 유형 고르기 — 누르면 바로 시작해요',
    enNote: '',
    nameLabel: '나의 이름',
    namePlaceholder: '예: 민준, 서아',
    whoLabel: '나는 누구?',
    needName: '먼저 나의 이름을 써 주세요',
    needWho: '나는 누구인지 하나 골라 주세요',
    modeAria: '어떻게 만들까요?',
    quickTitle: '지금 바로 동화 받기',
    quickValue: '1분 · 엄마 아빠가 준비해 오늘 밤 읽어 줘요',
    togetherTitle: '아이와 함께 만들기',
    togetherValue: '15분 · 아이가 고른 대로 이야기가 바뀌어요',
    back: '이야기 다시 고르기',
    sameBook: '어느 쪽이든 우리 아이가 주인공인 그림 동화책이 나와요',
    photoAdd: '아이 사진',
    photoHint: '선택 · 아이 얼굴로 그려요',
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
    themeTitle: 'What story shall we make?',
    themeGroupAria: 'Pick a story type — tap to start',
    enNote: '', // [2026-10-10 편집장] «The book will be written in English.» 걷음 — EN 토글로 이미 분명하다.
    nameLabel: 'My name',
    namePlaceholder: 'e.g. Emma, Leo',
    whoLabel: 'Who am I?',
    needName: 'Write my name first',
    needWho: 'Pick who I am',
    modeAria: 'How do you want to make it?',
    quickTitle: 'Get a story now',
    quickValue: '1 min · a parent sets it up to read tonight',
    togetherTitle: 'Make it with your child',
    togetherValue: '15 min · the story changes with your child’s choices',
    back: 'Pick another story',
    sameBook: 'Either way, your child stars in a picture storybook',
    photoAdd: "Child's photo",
    photoHint: 'Optional · we draw your child',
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
