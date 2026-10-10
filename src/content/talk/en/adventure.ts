import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Adventure — 8 books, English. 규칙·주의는 `./magic.ts` 머리 주석(§13.7)과 같다.
 *
 * 🔴 이 테마의 함정 — **「Are you scared?」가 세 권에 그대로 있다**(숲속 산책길/A · 시냇가/A ·
 *    초록 언덕/B). 조력자가 묻는 흔한 말이라 **권을 특정하는 열쇠가 못 된다** — 인용으로 쓰면
 *    `resolveTalkBook`이 후보를 좁히지 못한다. 권마다 **그 책에만 있는 줄**에서 뽑았다
 *    (「A bear!」 · 「Wow, the water is clapping its hands!」 · 「Yeah… but we have to save it.」).
 *
 * 🔴 한국어 규칙 C의 영어 짝 — **비유는 ①에 남고 ②는 실물을 묻는다.** 「the water is clapping
 *    its hands」는 ①에 그대로 두고, 질문은 「박수 치는 물」이 아니라 **시냇가**를 묻는다.
 */
/*
 * 🔴 **규칙 E2 (2026-10-11)** — 모험 = «무서워도 해 보는 용기». 한국어판과 같은 쪽·같은 뼈대: 장면 3줄(친구의 어려움 → 주인공의 행동 → 책 속 대사),
 *    카드 1 = 다른 사람의 마음(`Have you ever seen …?`), 카드 2 = 아이 자신의 마음(`Have you ever felt …?`). 인용은 그 책 영어 본문에서 글자 그대로.
 */
export const ADVENTURE_TALK_EN: readonly TalkBook[] = [
  /** 숲속 산책길 / A = `adventure-s0A`. */
  {
    theme: "adventure", background: "숲속 산책길", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["A big bear was fast asleep under a tree."], ["Then the friend whispered, ", { q: "“Are you scared?”" }], ["In the story, {주인공} was scared but didn’t run away."]],
        ask: [["Have you ever seen a friend who was scared?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["Their hearts pounded in case the bear woke up."], ["In the story, {주인공} was shaky but finished it."], ["Then {주인공} whispered, ", { q: "“One, two, three! Open, treasure!”" }]],
        ask: [["Have you ever been so scared your heart pounded?"], ["What gave you courage then?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
  /** 숲속 산책길 / B = `adventure-s0B`. */
  {
    theme: "adventure", background: "숲속 산책길", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The baby rabbit was lost and crying."], ["In the story, {주인공} squeezed both fists and stepped up."], ["Then {주인공} said, ", { q: "“I’ll find the rabbit’s home!”" }]],
        ask: [["Have you ever seen a friend who was lost?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The rain poured, and the rabbit shivered."], ["In the story, {주인공} stayed by the shaking rabbit."], ["Then {주인공} said, ", { q: "“It’s okay. We’re together!”" }]],
        ask: [["Have you ever been scared of thunder or rain?"], ["Who would you want next to you?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
  /** 시냇가 / A = `adventure-s1A`. */
  {
    theme: "adventure", background: "시냇가", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The baby rabbit couldn’t find the way home."], ["In the story, {주인공} bravely offered to help."], ["Then {주인공} called out, ", { q: "“I’ll find it for you!”" }]],
        ask: [["Have you ever seen a lost friend crying?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 8 },
        say: [["Thick mist made the rabbit’s ears tremble."], ["In the story, {주인공} walked slowly, one step at a time."], ["Then {주인공} said, ", { q: "“Let’s look slowly.”" }]],
        ask: [["Have you ever been scared because you couldn’t see?"], ["What gave you courage then?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
  /** 시냇가 / B = `adventure-s1B`. */
  {
    theme: "adventure", background: "시냇가", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The path to the waterfall was all slippery."], ["In the story, {주인공} slipped but stepped forward again."], ["{주인공} almost fell in with a big splash!"]],
        ask: [["Have you ever seen a friend afraid of falling?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["It was a new path, and hearts were pounding."], ["In the story, {주인공} went all the way and found it."], ["Then {주인공} shouted, ", { q: "“We found it! The rainbow waterfall!”" }]],
        ask: [["Have you ever felt nervous doing something new?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
  /** 초록 언덕 / A = `adventure-s2A`. */
  {
    theme: "adventure", background: "초록 언덕", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The map piece was stuck in a high nest."], ["Then {주인공} said, ", { q: "“My knees are wobbly.”" }], ["In the story, {주인공} was shaky but found a way."]],
        ask: [["Have you ever seen a friend afraid of high places?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["Before the last piece, everyone felt very nervous."], ["In the story, {주인공} fit every piece to the end."], ["Then {주인공} shouted, ", { q: "“It fits just right!”" }]],
        ask: [["Have you ever felt your knees shake?"], ["What gave you courage then?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
  /** 초록 언덕 / B = `adventure-s2B`. */
  {
    theme: "adventure", background: "초록 언덕", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The red kite got stuck in a thorn bush."], ["In the story, {주인공} was scared but went to save it."], ["Then {주인공} said, ", { q: "“Yeah… but we have to save it.”" }]],
        ask: [["Have you ever seen a friend crying over a lost toy?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Everyone held back because of the thorns."], ["In the story, {주인공} found courage with friends."], ["Then the rabbit said, ", { q: "“Thank you! I can fly it again!”" }]],
        ask: [["Have you ever held back because you were scared?"], ["Who would you want to do it with you?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
  /** 깜깜 동굴 / A = `adventure-s3A`. */
  {
    theme: "adventure", background: "깜깜 동굴", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 8 },
        say: [["The wind blew the lantern out."], ["Then {주인공} cried, ", { q: "“Ah! It’s so dark!”" }], ["In the story, {주인공} followed the sound of water."]],
        ask: [["Have you ever seen a friend scared of the dark?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The dark cave seemed to have no end."], ["In the story, {주인공} explored the cave to the end."], ["Then {주인공} said, ", { q: "“Twinkle, twinkle, turn on the light!”" }]],
        ask: [["Have you ever been scared of the dark?"], ["What would make it less scary?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
  /** 깜깜 동굴 / B = `adventure-s3B`. */
  {
    theme: "adventure", background: "깜깜 동굴", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The bright stone fell into a deep puddle."], ["Then {주인공} cried, ", { q: "“I can’t reach it!”" }], ["In the story, {주인공} was scared but went closer."]],
        ask: [["Have you ever seen a friend lose something they love?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Who was next to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The deep water made everyone’s hands shake."], ["In the story, {주인공} was brave for the rabbit."], ["Then the rabbit cheered, ", { q: "“My bright stone! I got you again!”" }]],
        ask: [["Have you ever been scared of deep water?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows what your child is afraid of, and what gives them courage.",
          why: "If they say yes, don't fix it. Just listen to the whole story.",
        },
        follow: [
          { when: "If they answer right away", say: "Thank you for telling me. I'll hug you." },
          { when: "If they say they don't know", say: "Can you tell me when it happened?" },
          { when: "If they change the subject", say: "That's a good story too. How are things now?" },
        ],
      },
    ],
  },
];
