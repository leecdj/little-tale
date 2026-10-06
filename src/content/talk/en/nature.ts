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
export const NATURE_TALK_EN: readonly TalkBook[] = [
  /** 시냇가 / A = `nature-s0A`. ①이 p2다 — 클로버 밭을 발견하는 쪽. */
  {
    theme: "nature", background: "시냇가", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["{주인공} gently pushed the grass aside."], ["Then {주인공} shouted, ", { q: "“Look at all these leaves!”" }]],
        ask: [["Have you ever looked for a clover?"], ["What would you hunt for in a clover patch?"]],
        help: {
          learn: "What a child hunts for shows what they wish for now. Ask if they ever found a lucky one.",
          why: "Searching close to the ground is something small hands do well.",
        },
        follow: [
          { when: "If they answer right away", say: "Who looked with you?" },
          { when: "If they say they don't know", say: "Would you pick one or leave it?" },
          { when: "If they change the subject", say: "That's a good story too. Were there flowers there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The tall grass wrapped around them and the path was gone."], ["Then {주인공} said, ", { q: "“Where are we? There’s no path!”" }]],
        ask: [["Have you ever been scared after losing your way?"], ["How did you find the way back?"]],
        help: {
          learn: "How a child finds the way back shows how they steady themselves. Ask who was with them.",
          why: "Being lost is a fear a child can tell as a sequence of steps.",
        },
        follow: [
          { when: "If they answer right away", say: "Who found you?" },
          { when: "If they say they don't know", say: "How about a big crowded place?" },
          { when: "If they change the subject", say: "That's a good story too. Did you get lost there?" },
        ],
      },
    ],
  },
  /** 시냇가 / B = `nature-s0B`. */
  {
    theme: "nature", background: "시냇가", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["A fish tickled {주인공}'s toes in the stream."], ["Then {주인공} shouted, ", { q: "“Wow, the water is so clear!”" }]],
        ask: [["Have you ever put your feet in water?"], ["What would you try in a stream?"]],
        help: {
          learn: "What a child tries in water shows the play their body wants. Ask what touched their feet.",
          why: "Water on bare feet is a memory that comes back quickly.",
        },
        follow: [
          { when: "If they answer right away", say: "Was it cold?" },
          { when: "If they say they don't know", say: "Would you splash or wade?" },
          { when: "If they change the subject", say: "That's a good story too. Was there water there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The nest tipped and a baby bird almost slid out."], ["Then {주인공} shouted, ", { q: "“No, don’t fall!”" }]],
        ask: [["Have you ever been scared something would fall?"], ["What did you hold on to?"]],
        help: {
          learn: "What a child grabs shows what they trust to keep them safe. Ask if it helped.",
          why: "Almost falling is a moment the body remembers before the words come.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it stay safe?" },
          { when: "If they say they don't know", say: "How about on a high chair?" },
          { when: "If they change the subject", say: "That's a good story too. Was it wobbly there?" },
        ],
      },
    ],
  },
  /** 꽃밭 / A = `nature-s1A`. */
  {
    theme: "nature", background: "꽃밭", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["A butterfly brushed past {주인공}'s nose."], ["Then {주인공} shouted, ", { q: "“Look at all the flowers!”" }]],
        ask: [["Have you ever been to a field full of flowers?"], ["What would you do in a flower field?"]],
        help: {
          learn: "What a child does among flowers shows the outing they want. Ask which color they like.",
          why: "Flowers and butterflies are things a child can already name.",
        },
        follow: [
          { when: "If they answer right away", say: "What color was it?" },
          { when: "If they say they don't know", say: "Would you smell them or pick them?" },
          { when: "If they change the subject", say: "That's a good story too. Were there flowers there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The petals did not move at all."], ["Then {주인공} said, ", { q: "“Was I too quiet? Wake uuup!”" }]],
        ask: [["Have you ever found waiting really hard?"], ["What were you waiting for?"]],
        help: {
          learn: "What a child waits for shows what they want badly. Ask how they passed the time.",
          why: "A long wait is a feeling children meet far more often than adults think.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it finally come?" },
          { when: "If they say they don't know", say: "How about waiting in a line?" },
          { when: "If they change the subject", say: "That's a good story too. Did you wait there?" },
        ],
      },
    ],
  },
  /** 꽃밭 / B = `nature-s1B`. ①은 겪기 어려운 것이라 「Would you like to meet …?」(머리 주석). */
  {
    theme: "nature", background: "꽃밭", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["A tiny yellow light blinked between the bushes."], ["Then {주인공} said, ", { q: "“Could it be a firefly?”" }]],
        ask: [["Would you like to meet a firefly?"], ["What would you do if one came close?"]],
        help: {
          learn: "What a child does with a tiny light shows how gentle they want to be. Ask if they would touch it.",
          why: "A light that hides invites a child to be careful rather than grabby.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you show it to?" },
          { when: "If they say they don't know", say: "Would you catch it or watch it?" },
          { when: "If they change the subject", say: "That's a good story too. Was it dark there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The light hid deeper behind the leaf."], ["Then {주인공} said, ", { q: "“Maybe we were too scary" }, "...”"]],
        ask: [["Have you ever felt sorry for startling someone?"], ["What did you do for them?"]],
        help: {
          learn: "How a child makes up for a fright shows their care. Ask if the other one came back.",
          why: "Saying sorry is easier to talk about as an action than as a word.",
        },
        follow: [
          { when: "If they answer right away", say: "Did they feel better?" },
          { when: "If they say they don't know", say: "How about startling a pet?" },
          { when: "If they change the subject", say: "That's a good story too. Was anyone startled there?" },
        ],
      },
    ],
  },
  /** 큰 나무 / A = `nature-s2A`. ①이 p2다 — 단풍잎이 모여 있는 쪽. */
  {
    theme: "nature", background: "큰 나무", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["Yellow and orange leaves were gathered on the ground."], ["Then {주인공} shouted, ", { q: "“They’re so colorful and pretty!”" }]],
        ask: [["Have you ever gathered fallen leaves?"], ["What would you make with the leaves?"]],
        help: {
          learn: "What a child makes with leaves shows the crafting they love. Ask where they gathered them.",
          why: "Collecting is a game a child plays with their eyes and hands at once.",
        },
        follow: [
          { when: "If they answer right away", say: "Where did you find them?" },
          { when: "If they say they don't know", say: "Would you stack them or glue them?" },
          { when: "If they change the subject", say: "That's a good story too. Were there leaves there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["All the gathered leaves flew up and away."], ["Then {주인공} shouted, ", { q: "“No! Leaves, don’t go!”" }]],
        ask: [["Have you ever lost something you worked to collect?"], ["What were you collecting?"]],
        help: {
          learn: "What a child collects shows what they treasure. Ask how they felt when it was gone.",
          why: "Losing a collection is a real grief at this age, not a small thing.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you gather more?" },
          { when: "If they say they don't know", say: "How about a sticker you lost?" },
          { when: "If they change the subject", say: "That's a good story too. Did you lose something there?" },
        ],
      },
    ],
  },
  /** 큰 나무 / B = `nature-s2B`. ②는 p9 — 엄마 부엉이를 찾아내는 쪽. */
  {
    theme: "nature", background: "큰 나무", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} came to the foot of the big tree."], ["Then {주인공} shouted, ", { q: "“Wow! It could touch the clouds!”" }]],
        ask: [["Would you like a tree that tall?"], ["What would you look for from up there?"]],
        help: {
          learn: "What a child wants to see from a treetop shows their curiosity. Ask if they would climb it.",
          why: "A tree that reaches the clouds is easy to picture and fun to answer.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would climb with you?" },
          { when: "If they say they don't know", say: "Would you climb or swing?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a tree there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} looked up between the high branches."], ["Then {주인공} shouted, ", { q: "“Found her! It’s the mom owl!”" }]],
        ask: [["Have you ever been glad to find something lost?"], ["What did you find?"]],
        help: {
          learn: "What a child found shows what they did not want to lose. Ask where it turned up.",
          why: "Relief after a search is a story a child can tell from start to end.",
        },
        follow: [
          { when: "If they answer right away", say: "Where was it hiding?" },
          { when: "If they say they don't know", say: "How about a missing toy?" },
          { when: "If they change the subject", say: "That's a good story too. Did you find it there?" },
        ],
      },
    ],
  },
  /** 단풍 언덕 / A = `nature-s3A`. */
  {
    theme: "nature", background: "단풍 언덕", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} tossed a bunch of leaves into the air."], ["Then {주인공} shouted, ", { q: "“It’s snowing, red snow!”" }]],
        ask: [["Have you ever stepped on crunchy fallen leaves?"], ["What would you try on a leafy hill?"]],
        help: {
          learn: "What a child tries on a hill shows the play their body wants. Ask what sound the leaves made.",
          why: "Crunching leaves is a sound and a feeling at the same time.",
        },
        follow: [
          { when: "If they answer right away", say: "What sound did it make?" },
          { when: "If they say they don't know", say: "Would you stomp or throw them?" },
          { when: "If they change the subject", say: "That's a good story too. Were there leaves there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The wind heaped the leaves and the tiny nose vanished."], ["Then {주인공} said, ", { q: "“Oh no! It’s buried even deeper!”" }]],
        ask: [["Have you ever lost something twice in a row?"], ["Where did you look again?"]],
        help: {
          learn: "Where a child looks again shows how they keep going. Ask who kept looking with them.",
          why: "Losing the same thing twice is a frustration worth naming out loud.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you find it?" },
          { when: "If they say they don't know", say: "How about something under a sofa?" },
          { when: "If they change the subject", say: "That's a good story too. Did it go missing there?" },
        ],
      },
    ],
  },
  /** 단풍 언덕 / B = `nature-s3B`. ①이 p2다 — 황금빛 나무를 보는 쪽. */
  {
    theme: "nature", background: "단풍 언덕", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["Through the branches, a golden tree peeked out."], ["Then {주인공} shouted, ", { q: "“Wow, so bright!”" }]],
        ask: [["Would you like a golden tree like that?"], ["What would you do if you reached it?"]],
        help: {
          learn: "What a child does at the golden tree shows what they long for. Ask who they would bring.",
          why: "A shining goal far away is something a child can point at.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you take along?" },
          { when: "If they say they don't know", say: "Would you touch it or just look?" },
          { when: "If they change the subject", say: "That's a good story too. Was it shiny there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Every step sank deeper into the hollow."], ["Then {주인공} said, ", { q: "“How do we get across?”" }]],
        ask: [["Have you ever wanted to quit when nothing worked?"], ["How did you try again?"]],
        help: {
          learn: "How a child tries again shows what keeps them going. Ask who cheered them on.",
          why: "Wanting to quit is honest, and naming it makes trying again possible.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it work that time?" },
          { when: "If they say they don't know", say: "How about a puzzle that is too hard?" },
          { when: "If they change the subject", say: "That's a good story too. Was it hard there?" },
        ],
      },
    ],
  },
];
