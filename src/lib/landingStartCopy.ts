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
    themeSub: '1분이면 동화가 나와요 · 아이와 함께 만들 수도 있어요',
    themeGroupAria: '이야기 유형 고르기 — 누르면 바로 시작해요',
    enNote: '',
    heroTitle: '나는 어떤 주인공일까?',
    nameLabel: '나의 이름',
    namePlaceholder: '예: 민준, 서아',
    whoLabel: '나는 누구?',
    colorLabel: '좋아하는 색',
    colorAria: '좋아하는 색 — 고르지 않아도 돼요',
    colorNote: '고른 친구와 색으로 동화책 주인공을 그려요',
    needName: '먼저 나의 이름을 써 주세요',
    needWho: '나는 누구인지 하나 골라 주세요',
    modeAria: '어떻게 만들까요?',
    quickTitle: '지금 바로 동화 받기',
    quickValue: '1분 · 엄마 아빠가 준비해 오늘 밤 읽어 줘요',
    togetherTitle: '아이와 함께 만들기',
    togetherValue: '15분 · 아이가 고른 대로 이야기가 바뀌어요',
    back: '이야기 다시 고르기',
  },
  en: {
    steps: ['Story', 'Hero', 'Start!'], // 360px 한 줄 — 「Pick a story」류는 두 줄로 접힌다(실측)
    stepsAria: (n: number) => `Three steps to start — now step ${n}`,
    langAria: 'Story language — the chat and the book come out in this language',
    themeTitle: 'What story shall we make?',
    themeSub: 'Your storybook is ready in 1 minute · or make it together with your child',
    themeGroupAria: 'Pick a story type — tap to start',
    enNote: 'The book will be written in English.',
    heroTitle: 'What kind of hero am I?',
    nameLabel: 'My name',
    namePlaceholder: 'e.g. Emma, Leo',
    whoLabel: 'Who am I?',
    colorLabel: 'Favorite color',
    colorAria: 'Favorite color — optional',
    colorNote: 'We draw your storybook hero with the friend and color you pick',
    needName: 'Write my name first',
    needWho: 'Pick who I am',
    modeAria: 'How do you want to make it?',
    quickTitle: 'Get a story now',
    quickValue: '1 min · a parent sets it up to read tonight',
    togetherTitle: 'Make it with your child',
    togetherValue: '15 min · the story changes with your child’s choices',
    back: 'Pick another story',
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

export function startLang(language: string): StartLang {
  return language === 'en' ? 'en' : 'ko';
}
