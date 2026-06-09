export type BuiltInCharacterId =
  | 'loony'
  | 'popo'
  | 'milly'
  | 'tubi'
  | 'liri'
  | 'coco';

export interface BuiltInCharacter {
  id: BuiltInCharacterId;
  name: string;
  /** 지은이(아이) 이름 — 표지 "지은이: OO". 첫 화면에서 입력, character에 실려 흐름. */
  authorName?: string;
  description: string;
  color: string;
  imageUrl?: string;
  emoji: string;
  intro: string;
  personality: string;
  dream: string;
  likes: string;
}

export const builtInCharacters: BuiltInCharacter[] = [
  {
    id: 'loony',
    name: '루니',
    description: '꿈꾸는 아기 공룡',
    color: 'from-emerald-200 to-teal-300',
    emoji: '🦕',
    imageUrl: '/characters/character-loony.png',
    intro: '무지개 숲에 사는 귀여운 아기 공룡이에요. 항상 새로운 것을 배우고 싶어하는 호기심 많은 친구랍니다.',
    personality: '용감하고 호기심이 많아요. 새로운 모험을 두려워하지 않고, 친구들과 함께하는 것을 좋아해요.',
    dream: '세상의 모든 신기한 것들을 발견하고, 친구들에게 재미있는 이야기를 들려주는 탐험가가 되고 싶어요.',
    likes: '새로운 친구 만들기, 별똥별 보기, 맛있는 과일 먹기',
  },
  {
    id: 'popo',
    name: '포포',
    description: '마법 토끼',
    color: 'from-pink-200 to-purple-300',
    emoji: '🐰',
    imageUrl: '/characters/character-popo.png',
    intro: '마법 당근 밭에 사는 상냥한 토끼 마법사예요. 작은 마법으로 친구들을 도와주는 걸 좋아해요.',
    personality: '친절하고 다정해요. 누군가 힘들어하면 바로 달려가서 도와주는 따뜻한 마음을 가지고 있어요.',
    dream: '모두를 행복하게 만드는 치유 마법을 배워서, 슬픈 친구들의 마음을 밝게 비춰주고 싶어요.',
    likes: '친구들과 놀기, 예쁜 꽃 모으기, 달콤한 당근 케이크',
  },
  {
    id: 'tubi',
    name: '투비',
    description: '꿈의 요정',
    color: 'from-blue-200 to-indigo-300',
    emoji: '🦄',
    imageUrl: '/characters/character-tubi.png',
    intro: '무지개 구름 위에 사는 신비로운 요정이에요. 좋은 꿈을 선물하는 마법을 가지고 있어요.',
    personality: '낙천적이고 긍정적이에요. 항상 밝은 미소로 친구들에게 희망을 주는 특별한 존재예요.',
    dream: '모두가 행복한 꿈을 꿀 수 있도록 세상 곳곳에 희망의 별가루를 뿌려주고 싶어요.',
    likes: '무지개 타기, 솜사탕 구름 먹기, 별빛 속에서 춤추기',
  },
  {
    id: 'coco',
    name: '코코',
    description: '모험가 강아지',
    color: 'from-orange-200 to-amber-300',
    emoji: '🐶',
    imageUrl: '/characters/character-coco.png',
    intro: '용감한 모험가 강아지예요. 새로운 장소를 탐험하고 보물을 찾는 것을 좋아해요.',
    personality: '활발하고 용감해요. 친구들과 함께 신나는 모험을 떠나는 것을 가장 좋아해요.',
    dream: '전설의 보물을 찾아서 친구들과 함께 나누고, 세계 최고의 탐험가가 되고 싶어요.',
    likes: '보물 찾기, 달리기, 맛있는 간식',
  },
  {
    id: 'milly',
    name: '밀리',
    description: '별빛 고양이 예술가',
    color: 'from-purple-200 to-violet-300',
    emoji: '🐱',
    imageUrl: '/characters/character-milly.png',
    intro: '별빛 아틀리에에 사는 우아한 고양이 예술가예요. 아름다운 그림과 조각을 만들어요.',
    personality: '섬세하고 감성적이에요. 아름다운 것을 보면 행복해하고, 예술로 감동을 전하는 걸 좋아해요.',
    dream: '밤하늘의 별들을 그림으로 담아서, 세상에서 가장 아름다운 별빛 미술관을 만들고 싶어요.',
    likes: '그림 그리기, 클래식 음악 듣기, 따뜻한 우유',
  },
  {
    id: 'liri',
    name: '리리',
    description: '마법 견습생',
    color: 'from-pink-200 to-rose-300',
    emoji: '🧙',
    imageUrl: '/characters/character-liri.png',
    intro: '마법 학교에 다니는 열정적인 견습 마법사예요. 매일매일 새로운 마법을 배우고 있어요.',
    personality: '열정적이고 끈기가 있어요. 실패해도 포기하지 않고 다시 도전하는 용기를 가지고 있어요.',
    dream: '훌륭한 마법사가 되어서 세상을 더 아름답게 만드는 마법을 사용하고 싶어요.',
    likes: '마법 연습하기, 별똥별 보기, 마법 책 읽기',
  },
];
