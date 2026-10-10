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
 * 🔴 **규칙 E (2026-10-11)** — 자연 = «작은 생명을 아끼는 마음». 한국어판과 같은 쪽·같은 뼈대: 카드 1 = 지난 경험(`Have you ever …?`),
 *    카드 2 = 앞으로(`Would you like to …?`). 인용은 그 책 영어 본문에서 글자 그대로 가져왔다(위 주석).
 */
export const NATURE_TALK_EN: readonly TalkBook[] = [
  /** 시냇가 / A = `nature-s0A`. */
  {
    theme: "nature", background: "시냇가", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 3 },
        say: [["{주인공} counted the clover leaves one by one."], ["Then {주인공} said, ", { q: "“Where is number four hiding?”" }]],
        ask: [["Have you ever looked closely at grass or flowers?"], ["What did you see?"]],
        help: {
          learn: "This shows how curious your child is about small things in nature.",
          why: "Counting clover leaves one by one helps children recall looking closely.",
        },
        follow: [
          { when: "If they answer right away", say: "What was most amazing?" },
          { when: "If they say they don't know", say: "Have you watched ants or dandelions?" },
          { when: "If they change the subject", say: "That's a good story too. What flower do you like?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["{주인공} gently held the four-leaf clover."], ["Then {주인공} said, ", { q: "“Thank you, clover.”" }]],
        ask: [["Would you like to take care of little plants?"], ["How would you care for them?"]],
        help: {
          learn: "This shows whether your child can think of ways to care for small plants.",
          why: "Thanking the clover at the end shows what caring for small life looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to try not stepping on them?" },
          { when: "If they say they don't know", say: "How about watering a plant?" },
          { when: "If they change the subject", say: "That's a good story too. Where did you see it?" },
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
        say: [["The wind shook the baby birds’ nest."], ["Then {주인공} said, ", { q: "“Baby birds, I’ll keep you safe!”" }]],
        ask: [["Have you ever worried about a little animal?"], ["What animal was it?"]],
        help: {
          learn: "This shows whether your child has felt for a small creature in trouble.",
          why: "Worrying about the shaking nest helps children recall worrying for animals.",
        },
        follow: [
          { when: "If they answer right away", say: "Was it okay in the end?" },
          { when: "If they say they don't know", say: "Seen a snail on a rainy day?" },
          { when: "If they change the subject", say: "That's a good story too. What animal do you like?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The mother bird hugged her babies."], ["Then {주인공} said, ", { q: "“Baby birds, I’ll keep you safe next time, too!”" }]],
        ask: [["Would you like to protect little living things?"], ["Who would you protect?"]],
        help: {
          learn: "This shows which small living things your child wants to protect.",
          why: "Keeping the nest safe shows what caring for small life looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "How could you protect them?" },
          { when: "If they say they don't know", say: "How about feeding the birds?" },
          { when: "If they change the subject", say: "That's a good story too. Where does it live?" },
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
        say: [["The wish flower would not wake up."], ["Then a friend said, ", { q: "“Every flower likes something different.”" }]],
        ask: [["Have you ever taken care of a plant?"], ["How did you care for it?"]],
        help: {
          learn: "This shows your child's experience caring for plants and how it felt.",
          why: "Finding what the flower likes helps children recall caring for a plant.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it grow well?" },
          { when: "If they say they don't know", say: "Planted seeds at school?" },
          { when: "If they change the subject", say: "That's a good story too. Do you have a plant at home?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The little flower opened up too."], ["Then {주인공} cheered, ", { q: "“We woke it up!”" }]],
        ask: [["Would you like to grow a flower?"], ["What kind of flower?"]],
        help: {
          learn: "This shows whether your child wants to raise a living thing themselves.",
          why: "Helping the flower bloom with care shows what caring for small life looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to plant seeds together?" },
          { when: "If they say they don't know", say: "How about growing cherry tomatoes?" },
          { when: "If they change the subject", say: "That's a good story too. What color is it?" },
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
        say: [["{주인공} shouted, and the firefly hid."], ["Then {주인공} said, ", { q: "“Was my voice too loud?”" }]],
        ask: [["Have you ever startled a little animal?"], ["What did you do next?"]],
        help: {
          learn: "This shows whether your child thinks about how small creatures feel.",
          why: "Seeing the firefly hide after a shout helps children recall similar moments.",
        },
        follow: [
          { when: "If they answer right away", say: "What could you do next time?" },
          { when: "If they say they don't know", say: "Have pigeons flown off from you?" },
          { when: "If they change the subject", say: "That's a good story too. Have you been startled?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} came close softly and waited."], ["Then {주인공} whispered, ", { q: "“Don’t be scared now. Want to hop on?”" }]],
        ask: [["Would you like to go gently up to little animals?"], ["What animal would you meet?"]],
        help: {
          learn: "This shows whether your child can meet small creatures with care.",
          why: "Waiting slowly to meet the firefly shows what caring for small life looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "How would you go up to it?" },
          { when: "If they say they don't know", say: "How about a squirrel at the park?" },
          { when: "If they change the subject", say: "That's a good story too. Have you seen a firefly?" },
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
        say: [["All the gathered leaves flew away."], ["Then {주인공} cried, ", { q: "“No! Leaves, don’t go!”" }]],
        ask: [["Have you ever collected leaves or stones?"], ["What did you collect?"]],
        help: {
          learn: "This shows whether your child treasures small things in nature.",
          why: "Gathering pretty leaves one by one helps children recall their own collections.",
        },
        follow: [
          { when: "If they answer right away", say: "What did you make with them?" },
          { when: "If they say they don't know", say: "Have you picked up pinecones?" },
          { when: "If they change the subject", say: "That's a good story too. What season do you like?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The leaf crown was finished."], ["Then {주인공} said, ", { q: "“Thank you, autumn leaves.”" }]],
        ask: [["Would you like to say thank you to nature?"], ["What would you thank?"]],
        help: {
          learn: "This shows what in nature your child feels thankful for.",
          why: "Thanking the leaves at the end shows what caring for nature looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to say it on a walk?" },
          { when: "If they say they don't know", say: "How about saying hi to a tree?" },
          { when: "If they change the subject", say: "That's a good story too. What would you make?" },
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
        say: [["The baby owl had lost its mom."], ["Then a friend whispered, ", { q: "“Let’s warm up its scared heart first.”" }]],
        ask: [["Have you ever calmed down a scared animal?"], ["How did you do it?"]],
        help: {
          learn: "This shows whether your child thinks about a scared creature's feelings first.",
          why: "Comforting the trembling baby owl helps children recall calming someone.",
        },
        follow: [
          { when: "If they answer right away", say: "How did it go?" },
          { when: "If they say they don't know", say: "What if a puppy is scared?" },
          { when: "If they change the subject", say: "That's a good story too. What do you do when scared?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The baby owl snuggled into its mom."], ["Then {주인공} called, ", { q: "“Goodbye! We’ll help again next time!”" }]],
        ask: [["Would you like to help a lost animal?"], ["How would you help?"]],
        help: {
          learn: "This shows how your child would help an animal in trouble.",
          why: "The owl finding its mom at the end shows what caring for small life looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "How about telling a grown-up first?" },
          { when: "If they say they don't know", say: "Have you seen a street cat?" },
          { when: "If they change the subject", say: "That's a good story too. Where do owls live?" },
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
        say: [["{주인공} took the leaves off its spikes."], ["Then {주인공} said, ", { q: "“Were you scared? It’s okay.”" }]],
        ask: [["Have you ever gently touched a little animal?"], ["How was it?"]],
        help: {
          learn: "This shows whether your child has treated a small creature gently.",
          why: "Picking leaves off the hedgehog one by one helps children recall gentle touch.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it stay still?" },
          { when: "If they say they don't know", say: "Have you pet a bunny or hamster?" },
          { when: "If they change the subject", say: "That's a good story too. What animal do you like?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The hedgehog spun around happily."], ["Then {주인공} said, ", { q: "“I’ll come back! Let’s play together next time!”" }]],
        ask: [["Would you like to take care of an animal friend?"], ["How would you care for it?"]],
        help: {
          learn: "This shows whether your child can think of ways to care for small animals.",
          why: "Promising to visit the hedgehog again shows what caring for small life looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "How about giving food and water?" },
          { when: "If they say they don't know", say: "How about watching quietly at the zoo?" },
          { when: "If they change the subject", say: "That's a good story too. What do hedgehogs eat?" },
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
        say: [["{주인공}’s feet sank into the leaves."], ["Then {주인공} said, ", { q: "“There are too many leaves!”" }]],
        ask: [["Have you ever played among the trees in a forest?"], ["What did you play?"]],
        help: {
          learn: "This shows the happy memories your child has of time in nature.",
          why: "Tumbling in fallen leaves helps children recall playing in the woods.",
        },
        follow: [
          { when: "If they answer right away", say: "What was the most fun?" },
          { when: "If they say they don't know", say: "Have you stomped on leaves at the park?" },
          { when: "If they change the subject", say: "That's a good story too. Where do you want to go next?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["A gold leaf floated into {주인공}’s hand."], ["Then {주인공} said, ", { q: "“Thank you, gold tree.”" }]],
        ask: [["Would you like to take care of trees?"], ["How would you care for them?"]],
        help: {
          learn: "This shows whether your child can think of ways to care for trees and woods.",
          why: "Thanking the golden tree at the end shows what caring for nature looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "How about not breaking branches?" },
          { when: "If they say they don't know", say: "Want to plant a tree together?" },
          { when: "If they change the subject", say: "That's a good story too. Seen a really big tree?" },
        ],
      },
    ],
  },
];
