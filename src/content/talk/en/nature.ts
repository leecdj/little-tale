import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Nature — 8 books, English. 규칙·주의는 `./magic.ts` 머리 주석(§13.7)과 같다.
 *
 * 🔴 이 테마의 함정 — **「It’s leaf snow!」가 모험 숲속 산책길/B에도 똑같이 있다.** 테마가 달라
 *    `checkBranchUniqueness`(테마·배경 짝 안에서만 본다)에는 안 걸리지만, 큰 나무/B의 열쇠를
 *    그 줄에 두면 두 책이 같은 말을 하게 된다. 그래서 「Wow! It could touch the clouds!」로 잡았다.
 *
 * 🔴 **반딧불이는 겪기 어려운 것**이라 ①을 「Would you like to meet …?」로 세웠다(규칙 E).
 *    도시 아이가 반딧불이를 본 적은 드물다 — 「본 적 있어?」로 물으면 거의 「아니」로 닫힌다.
 */
/*
 * 🔴 **규칙 E2 (2026-10-11)** — 자연 = «작은 생명을 아끼는 마음». 한국어판과 같은 쪽·같은 뼈대: 장면 3줄(친구의 어려움 → 주인공의 행동 → 책 속 대사),
 *    카드 1 = 다른 사람의 마음(`Have you ever seen …?`), 카드 2 = 아이 자신의 마음(`Have you ever felt …?`). 인용은 그 책 영어 본문에서 글자 그대로.
 */
export const NATURE_TALK_EN: readonly TalkBook[] = [
  /** 시냇가 / A = `nature-s0A`. */
  {
    theme: "nature", background: "시냇가", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 3 },
        say: [["The clover patch was full of tiny leaves."], ["In the story, {주인공} looked closely without stepping on them."], ["Then {주인공} said, ", { q: "“Where is number four hiding?”" }]],
        ask: [["Have you ever seen a little flower get stepped on?"], ["How do you think the flower felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["At last, there was a four-leaf clover."], ["In the story, {주인공} said thank you to the clover."], ["Then {주인공} said, ", { q: "“Thank you, clover.”" }]],
        ask: [["Have you ever felt happy because of something small?"], ["What was it?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
  /** 시냇가 / B = `nature-s0B`. */
  {
    theme: "nature", background: "시냇가", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The wind shook the baby birds’ nest."], ["In the story, {주인공} decided to keep them safe."], ["Then {주인공} said, ", { q: "“Baby birds, I’ll keep you safe!”" }]],
        ask: [["Have you ever seen a little animal that was scared?"], ["How do you think it felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The baby birds were scared without their mom."], ["In the story, {주인공} kept the nest safe to the end."], ["Then {주인공} said, ", { q: "“Baby birds, I’ll keep you safe next time, too!”" }]],
        ask: [["Have you ever been scared when you couldn’t see Mom?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
  /** 꽃밭 / A = `nature-s1A`. */
  {
    theme: "nature", background: "꽃밭", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The wish flower just would not wake up."], ["Then a friend said, ", { q: "“Every flower likes something different.”" }], ["In the story, {주인공} sat by the flower and cared for it."]],
        ask: [["Have you ever seen a flower wilting?"], ["What do you think it needed?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["They had to wake the flower before sunset."], ["In the story, {주인공} cared for it until it bloomed."], ["Then {주인공} cheered, ", { q: "“We woke it up!”" }]],
        ask: [["Have you ever felt stronger because someone cared for you?"], ["Who cared for you?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
  /** 꽃밭 / B = `nature-s1B`. */
  {
    theme: "nature", background: "꽃밭", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 3 },
        say: [["The firefly hid, startled by a loud voice."], ["Then {주인공} said, ", { q: "“Was my voice too loud?”" }], ["In the story, {주인공} thought about how the firefly felt."]],
        ask: [["Have you ever seen an animal hide in fright?"], ["How do you think it felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The shy firefly hid behind a leaf."], ["In the story, {주인공} came close softly and waited."], ["Then {주인공} whispered, ", { q: "“Don’t be scared now. Want to hop on?”" }]],
        ask: [["Have you ever felt shy and wanted to hide?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
  /** 큰 나무 / A = `nature-s2A`. */
  {
    theme: "nature", background: "큰 나무", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The gathered leaves blew away in the wind."], ["Then {주인공} cried, ", { q: "“No! Leaves, don’t go!”" }], ["In the story, {주인공} gathered each leaf with care."]],
        ask: [["Have you ever seen a friend lose something they love?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["At last, the leaf crown was finished."], ["In the story, {주인공} thanked the autumn leaves."], ["Then {주인공} said, ", { q: "“Thank you, autumn leaves.”" }]],
        ask: [["Have you ever felt calm out in nature?"], ["Where were you?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
  /** 큰 나무 / B = `nature-s2B`. */
  {
    theme: "nature", background: "큰 나무", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The baby owl had lost its mom and shivered."], ["Then a friend whispered, ", { q: "“Let’s warm up its scared heart first.”" }], ["In the story, {주인공} gently calmed the owl."]],
        ask: [["Have you ever seen a scared animal?"], ["How do you think it felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The mother owl was up on a high branch."], ["In the story, {주인공} helped the lost owl to the end."], ["Then {주인공} called, ", { q: "“Goodbye! We’ll help again next time!”" }]],
        ask: [["Have you ever been scared when you lost your mom?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
  /** 단풍 언덕 / A = `nature-s3A`. */
  {
    theme: "nature", background: "단풍 언덕", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 9 },
        say: [["Leaves were stuck all over the hedgehog’s spikes."], ["In the story, {주인공} gently took care of it."], ["Then {주인공} said, ", { q: "“Were you scared? It’s okay.”" }]],
        ask: [["Have you ever seen an animal curl up in fear?"], ["How do you think it felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The hedgehog had been trapped under the leaves."], ["In the story, {주인공} decided to keep caring for it."], ["Then {주인공} said, ", { q: "“I’ll come back! Let’s play together next time!”" }]],
        ask: [["Have you ever felt trapped and stuck?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
  /** 단풍 언덕 / B = `nature-s3B`. */
  {
    theme: "nature", background: "단풍 언덕", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 3 },
        say: [["Feet kept sinking into the leaves, and down they went."], ["Then {주인공} said, ", { q: "“There are too many leaves!”" }], ["In the story, {주인공} kept walking to meet the tree."]],
        ask: [["Have you ever seen a friend upset after falling?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that animal?" },
          { when: "If they say they don't know", say: "Where was that animal?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Reaching the golden tree felt bright inside."], ["In the story, {주인공} thanked the golden tree."], ["Then {주인공} said, ", { q: "“Thank you, gold tree.”" }]],
        ask: [["Have you ever felt calm among trees?"], ["Where were you?"]],
        help: {
          learn: "This shows whether your child sometimes feels small or scared.",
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
