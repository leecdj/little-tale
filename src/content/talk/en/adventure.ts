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
 * 🔴 **규칙 E (2026-10-11)** — 모험 = «무서워도 해 보는 용기». 한국어판과 같은 쪽·같은 뼈대: 카드 1 = 지난 경험(`Have you ever …?`),
 *    카드 2 = 앞으로(`Would you like to …?`). 인용은 그 책 영어 본문에서 글자 그대로 가져왔다(위 주석).
 */
export const ADVENTURE_TALK_EN: readonly TalkBook[] = [
  /** 숲속 산책길 / A = `adventure-s0A`. */
  {
    theme: "adventure", background: "숲속 산책길", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["A big bear was fast asleep under a tree."], ["{주인공} whispered back, a little scared."]],
        ask: [["Have you ever tried something even though you were scared?"], ["What did you try?"]],
        help: {
          learn: "This shows what your child has done while feeling scared. Ask how it felt afterward.",
          why: "Seeing the hero admit fear makes it easier for a child to share their own brave moments.",
        },
        follow: [
          { when: "If they answer right away", say: "How did you feel after you did it?" },
          { when: "If they say they don't know", say: "What about the first time on a big slide?" },
          { when: "If they change the subject", say: "That's a good story too. Who was with you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} tiptoed past the sleeping bear."], ["Then {주인공} whispered, ", { q: "“One, two, three! Open, treasure!”" }]],
        ask: [["Is there something brave you would like to try?"], ["Who could cheer you on?"]],
        help: {
          learn: "This shows a challenge your child wants to try now, and who helps them feel brave.",
          why: "Right after the hero acts bravely, children find it easy to name their own next step.",
        },
        follow: [
          { when: "If they answer right away", say: "I'll cheer for you on that day!" },
          { when: "If they say they don't know", say: "How about a bike with no training wheels?" },
          { when: "If they change the subject", say: "That's a good story too. Would you like to try that?" },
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
        say: [["The baby rabbit could not find its way home."], ["Then {주인공} said, ", { q: "“I’ll find the rabbit’s home!”" }]],
        ask: [["Have you ever been brave to help a friend?"], ["What did you do?"]],
        help: {
          learn: "This shows a moment your child stepped up for someone else.",
          why: "The hero offers to help a lost rabbit, so children recall their own helping moments.",
        },
        follow: [
          { when: "If they answer right away", say: "Was your heart pounding?" },
          { when: "If they say they don't know", say: "What if a friend got lost?" },
          { when: "If they change the subject", say: "That's a good story too. What did your friend say?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["When the rain stopped, {주인공} led the way."], ["Then {주인공} shouted, ", { q: "“Over there! That’s the bunny home!”" }]],
        ask: [["Would you like to lead the way somewhere new?"], ["Where would you like to explore?"]],
        help: {
          learn: "This shows whether your child wants to lead, and where they are curious to go.",
          why: "Finding home after the storm gives children the feeling that they can do it too.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you take with you?" },
          { when: "If they say they don't know", say: "Want to lead the way at the playground?" },
          { when: "If they change the subject", say: "That's a good story too. What might be there?" },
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
        say: [["{주인공} sat down next to the baby rabbit."], ["Then {주인공} called out, ", { q: "“I’ll find it for you!”" }]],
        ask: [["Have you ever bravely offered to help someone?"], ["Who did you help?"]],
        help: {
          learn: "This shows whether your child has stepped forward on their own to help.",
          why: "After hearing the hero call out bravely, children share their own stories more easily.",
        },
        follow: [
          { when: "If they answer right away", say: "How did it feel to step up?" },
          { when: "If they say they don't know", say: "Have you helped a friend or sibling?" },
          { when: "If they change the subject", say: "That's a good story too. Were you scared then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 8 },
        say: [["Thick mist covered everything."], ["Then {주인공} said, ", { q: "“Let’s look slowly.”" }]],
        ask: [["Can you go slowly when you feel scared?"], ["What helps you when you feel scared?"]],
        help: {
          learn: "This shows how your child calms down when they feel scared.",
          why: "The hero slows down instead of rushing, showing another kind of courage.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to try that next time?" },
          { when: "If they say they don't know", say: "How about taking a big deep breath?" },
          { when: "If they change the subject", say: "That's a good story too. Who would you want nearby?" },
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
        say: [["The path to the waterfall was all wet."], ["{주인공} almost fell in with a big splash!"]],
        ask: [["Have you ever almost slipped and got a fright?"], ["Did you try again after that?"]],
        help: {
          learn: "This shows whether your child keeps going after a scare.",
          why: "Almost falling is familiar to children, so they connect it with their own day.",
        },
        follow: [
          { when: "If they answer right away", say: "How was it when you tried again?" },
          { when: "If they say they don't know", say: "What about icy or rainy paths?" },
          { when: "If they change the subject", say: "That's a good story too. Who held your hand?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} went carefully behind the waterfall."], ["Then {주인공} shouted, ", { q: "“We found it! The rainbow waterfall!”" }]],
        ask: [["Would you like to go somewhere you have never been?"], ["Where would you go?"]],
        help: {
          learn: "This shows your child's courage and curiosity about new places.",
          why: "Finding the rainbow after a careful walk shows the joy of trying something new.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you do there?" },
          { when: "If they say they don't know", say: "How about the sea or a mountain?" },
          { when: "If they change the subject", say: "That's a good story too. Who would you go with?" },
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
        say: [["The magpie nest was way up high."], ["Then {주인공} said, ", { q: "“My knees are wobbly.”" }]],
        ask: [["Have you ever felt shaky up somewhere high?"], ["What did you do?"]],
        help: {
          learn: "This shows what your child does when afraid, and whether they can name the feeling.",
          why: "The hero admits their knees shake, so children share their own fears more easily.",
        },
        follow: [
          { when: "If they answer right away", say: "How was it when you tried anyway?" },
          { when: "If they say they don't know", say: "What about the top of the jungle gym?" },
          { when: "If they change the subject", say: "That's a good story too. When do you feel shaky?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} put the last piece in place."], ["Then {주인공} shouted, ", { q: "“It fits just right!”" }]],
        ask: [["Is there a high place you would like to climb?"], ["What would you like to see from there?"]],
        help: {
          learn: "This shows a high place or new challenge your child wants to try.",
          why: "Finishing the map despite shaky knees tells children they can do it too.",
        },
        follow: [
          { when: "If they answer right away", say: "How would it feel at the top?" },
          { when: "If they say they don't know", say: "How about the top of the big slide?" },
          { when: "If they change the subject", say: "That's a good story too. Want to go there together?" },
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
        say: [["The red kite got stuck in a thorn bush."], ["{주인공}’s heart went thump, thump!"], ["Then {주인공} said, ", { q: "“Yeah… but we have to save it.”" }]],
        ask: [["Have you ever helped a friend even when scared?"], ["How did you help?"]],
        help: {
          learn: "This shows a moment when wanting to help was bigger than feeling scared.",
          why: "The hero says they must save the kite anyway, which wakes up brave memories.",
        },
        follow: [
          { when: "If they answer right away", say: "How did you feel after helping?" },
          { when: "If they say they don't know", say: "What if a friend's toy got stuck up high?" },
          { when: "If they change the subject", say: "That's a good story too. Did your friend say thanks?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The baby rabbit hugged the red kite tight."], ["Then the rabbit said, ", { q: "“Thank you! I can fly it again!”" }]],
        ask: [["Would you like to do a scary thing with a friend?"], ["Who would you do it with?"]],
        help: {
          learn: "This shows who helps your child feel brave.",
          why: "The three friends rescued the kite together, showing courage you share.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you try with them?" },
          { when: "If they say they don't know", say: "How about trying it with Mom?" },
          { when: "If they change the subject", say: "That's a good story too. Is it less scary together?" },
        ],
      },
    ],
  },
  /** 깜깜 동굴 / A = `adventure-s3A`. */
  {
    theme: "adventure", background: "깜깜 동굴", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The wind blew the lantern out."], ["Then {주인공} cried, ", { q: "“Ah! It’s so dark!”" }]],
        ask: [["Have you ever been scared of the dark?"], ["Who was with you then?"]],
        help: {
          learn: "This shows how scared your child is of the dark, and who they lean on.",
          why: "The hero stands close to a friend in the dark cave, so children open up easily.",
        },
        follow: [
          { when: "If they answer right away", say: "What helped you feel okay?" },
          { when: "If they say they don't know", say: "How about when the lights go off at night?" },
          { when: "If they change the subject", say: "That's a good story too. When are you most scared?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} pushed the light spot."], ["Then {주인공} said, ", { q: "“Twinkle, twinkle, turn on the light!”" }]],
        ask: [["Would you like to explore a dark place?"], ["What would you bring?"]],
        help: {
          learn: "This shows whether your child would get ready and go somewhere a little scary.",
          why: "Lighting up the crystal room after the dark grows a child's love of exploring.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to make a blanket cave with a flashlight?" },
          { when: "If they say they don't know", say: "What would you look for there?" },
          { when: "If they change the subject", say: "That's a good story too. Who would you go with?" },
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
        say: [["The bright stone fell into a deep puddle."], ["Then {주인공} cried, ", { q: "“I can’t reach it!”" }]],
        ask: [["Have you ever been scared of deep water?"], ["What did you do?"]],
        help: {
          learn: "This shows how your child acts when something feels scary.",
          why: "The hero can't quite reach the stone, so children easily share a similar moment.",
        },
        follow: [
          { when: "If they answer right away", say: "How was it when you tried?" },
          { when: "If they say they don't know", say: "What about your first time at the pool?" },
          { when: "If they change the subject", say: "That's a good story too. Who helped you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} held the bright stone in both hands."], ["Then the rabbit cheered, ", { q: "“My bright stone! I got you again!”" }]],
        ask: [["Would you like to be brave for a friend?"], ["Who would you like to help?"]],
        help: {
          learn: "This shows who your child would like to be brave for.",
          why: "Fishing the stone out of the scary puddle shows courage for a friend.",
        },
        follow: [
          { when: "If they answer right away", say: "What could you do for them?" },
          { when: "If they say they don't know", say: "What if your little sibling got scared?" },
          { when: "If they change the subject", say: "That's a good story too. What is that friend like?" },
        ],
      },
    ],
  },
];
