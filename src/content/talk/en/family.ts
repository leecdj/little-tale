import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Family — 8 books, English. 규칙·주의는 `./magic.ts` 머리 주석(§13.7)과 같다.
 *
 * 🔴 이 테마의 함정 — **형제 분기가 첫 두 줄을 공유한다.** 고소한 부엌 A·B는 영어 본문 p1이
 *    「The kitchen smelled good. / A bag of flour sat on the table.」로 **똑같이 시작한다**.
 *    그래서 인용문을 그 줄들에서 뽑으면 두 권이 구분되지 않는다(`checkBranchUniqueness`가
 *    잡는다). A는 「I’m a flour snowman!」, B는 「This is my secret hideout!」 — **갈리는 줄**에서만 뽑았다.
 */
export const FAMILY_TALK_EN: readonly TalkBook[] = [
  /** 거실 소파 / A = `family-s0A`. ①이 p2다 — 달력의 빨간 별이 그 쪽에 있다. */
  {
    theme: "family", background: "거실 소파", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["A red star was marked on the wall calendar."], ["Then {주인공} shouted, ", { q: "“Today is the day!”" }]],
        ask: [["Have you ever marked a day on a calendar?"], ["What would you do first on that day?"]],
        help: {
          learn: "What a child does first on that day is the joy they count on. Ask who they would spend it with.",
          why: "A day they are waiting for brings out plans a child has already made.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you tell about it?" },
          { when: "If they say they don't know", say: "What day is coming soon?" },
          { when: "If they change the subject", say: "That's a good story too. Is there a day you wait for?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 6 },
        say: [["{주인공} crept back with the party box."], ["Then {주인공} said, ", { q: "“Oh no, Dangdang might be waking up!”" }]],
        ask: [["Have you ever felt jumpy hiding a surprise?"], ["Who did you want to surprise?"]],
        help: {
          learn: "Who a child wants to surprise shows who they love to please. Ask what the surprise was.",
          why: "A secret kept for someone else is a happy kind of nervous.",
        },
        follow: [
          { when: "If they answer right away", say: "Did they notice?" },
          { when: "If they say they don't know", say: "What about a gift you made?" },
          { when: "If they change the subject", say: "That's a good story too. Was it a secret?" },
        ],
      },
    ],
  },
  /** 거실 소파 / B = `family-s0B`. */
  {
    theme: "family", background: "거실 소파", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} stacked the cushions one on top of another."], ["Then {주인공} shouted, ", { q: "“Cushion castle, all done!”" }]],
        ask: [["Have you ever built a castle with cushions?"], ["What would you do inside the castle?"]],
        help: {
          learn: "What a child does inside their castle shows the play they want now. Ask who they would let in.",
          why: "A hideout they build themselves is a place they can describe easily.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you let inside?" },
          { when: "If they say they don't know", say: "Would you stack them high or wide?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a hideout there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The teddy bear was stuck tight on the sofa leg."], ["Then {주인공} said, ", { q: "“Oh no! It’s stuck even tighter!”" }]],
        ask: [["Have you ever made something worse while fixing it?"], ["Who did you call first?"]],
        help: {
          learn: "Who a child calls for help shows who they lean on. Ask what that person did.",
          why: "A moment of being stuck is easier to tell than a feeling.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it come out?" },
          { when: "If they say they don't know", say: "What about a knot in your shoelace?" },
          { when: "If they change the subject", say: "That's a good story too. Did you need help there?" },
        ],
      },
    ],
  },
  /** 고소한 부엌 / A = `family-s1A`. 인용은 **형제와 갈리는 줄**에서만(머리 주석). */
  {
    theme: "family", background: "고소한 부엌", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["A bag of flour sat on the kitchen table."], ["A white dot landed on {주인공}'s nose."], ["Then {주인공} shouted, ", { q: "“I’m a flour snowman!”" }]],
        ask: [["Have you ever touched flour with your hands?"], ["What would you make with it?"]],
        help: {
          learn: "What a child makes with flour shows the play they are deep in. Ask who they would give it to.",
          why: "Anything they can squish in their hands gets an answer fast.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you share it with?" },
          { when: "If they say they don't know", say: "Would you roll it or pat it?" },
          { when: "If they change the subject", say: "That's a good story too. Did you make something there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The star cookies puffed up more and more."], ["Then {주인공} said, ", { q: "“My heart is thumping, thump-thump!”" }]],
        ask: [["Have you ever felt excited while waiting?"], ["What were you waiting for?"]],
        help: {
          learn: "What a child waits for shows what they look forward to. Ask how long the wait felt.",
          why: "Waiting is a feeling children know from cookies and car rides.",
        },
        follow: [
          { when: "If they answer right away", say: "Was it worth the wait?" },
          { when: "If they say they don't know", say: "How about waiting for a holiday?" },
          { when: "If they change the subject", say: "That's a good story too. Did you wait there?" },
        ],
      },
    ],
  },
  /** 고소한 부엌 / B = `family-s1B`. ②는 p9 — 놀랐다가 마음이 놓이는 쪽. */
  {
    theme: "family", background: "고소한 부엌", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} crawled quietly under the kitchen table."], ["Then {주인공} shouted, ", { q: "“This is my secret hideout!”" }]],
        ask: [["Have you ever hidden in a quiet spot?"], ["What would you take in with you?"]],
        help: {
          learn: "What a child takes to a hideout is what they treasure most. Ask how they picked it.",
          why: "A space of their own shows where a child feels calm.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you let in?" },
          { when: "If they say they don't know", say: "Would you bring a snack or a toy?" },
          { when: "If they change the subject", say: "That's a good story too. Was it a quiet spot?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The tiger doll had slipped from a high place."], ["Then {주인공} said, ", { q: "“That was scary, huh? You’re safe now.”" }]],
        ask: [["Have you ever been scared and then relieved?"], ["Who did you hug then?"]],
        help: {
          learn: "Who a child hugs after a scare shows where they find comfort. Ask what calmed them down.",
          why: "Relief is easiest to talk about right after the scare is over.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it feel better?" },
          { when: "If they say they don't know", say: "What about a loud noise at night?" },
          { when: "If they change the subject", say: "That's a good story too. Were you scared there?" },
        ],
      },
    ],
  },
  /** 마당 그네 / A = `family-s2A`. ②는 p9 — 무당벌레를 일으켜 세우는 쪽. */
  {
    theme: "family", background: "마당 그네", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} swung up high over the garden."], ["Then {주인공} shouted, ", { q: "“Wow, so high!”" }]],
        ask: [["Have you ever swung up really high?"], ["What would you look down at?"]],
        help: {
          learn: "What a child looks down at shows the world they want to know. Ask if it felt scary.",
          why: "Swinging is something a child's body remembers on its own.",
        },
        follow: [
          { when: "If they answer right away", say: "Who pushed you?" },
          { when: "If they say they don't know", say: "How about the top of a slide?" },
          { when: "If they change the subject", say: "That's a good story too. Was it high there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The ladybug stepped down onto the dirt."], ["Then {주인공} shouted, ", { q: "“Wow! It stood up!”" }]],
        ask: [["Have you ever felt proud after helping?"], ["Who was happiest then?"]],
        help: {
          learn: "Who a child names shows whose joy they notice. Ask what they did to help.",
          why: "Pride is easier to tell when someone else was glad.",
        },
        follow: [
          { when: "If they answer right away", say: "What did you help with?" },
          { when: "If they say they don't know", say: "How about helping a pet?" },
          { when: "If they change the subject", say: "That's a good story too. Did you help there?" },
        ],
      },
    ],
  },
  /** 마당 그네 / B = `family-s2B`. ①은 역할(마당 대장)이라 「Would you like to be …?」 꼴. */
  {
    theme: "family", background: "마당 그네", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} hopped onto the swing in the yard."], ["Then {주인공} shouted, ", { q: "“I’m the boss of the yard!”" }]],
        ask: [["Would you like to be boss of the yard?"], ["What would you do first as boss?"]],
        help: {
          learn: "What a child does as boss shows the power they wish for. Ask who they would help first.",
          why: "Being in charge is a game children play on their own.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you help?" },
          { when: "If they say they don't know", say: "What rule would you make?" },
          { when: "If they change the subject", say: "That's a good story too. Were you in charge there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Badugi jumped and the snack plate wobbled."], ["Then {주인공} said, ", { q: "“No, the snack is for Grandpa!”" }]],
        ask: [["Have you ever rushed while running an errand?"], ["What were you carrying?"]],
        help: {
          learn: "What a child was carrying shows the job they were trusted with. Ask if it arrived safely.",
          why: "An errand is a small job a child remembers with pride.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you make it?" },
          { when: "If they say they don't know", say: "What about carrying a cup?" },
          { when: "If they change the subject", say: "That's a good story too. Were you in a hurry?" },
        ],
      },
    ],
  },
  /** 포근한 침대 / A = `family-s3A`. ②는 p5 — 베개를 안고 비밀을 말하지 않는 쪽. */
  {
    theme: "family", background: "포근한 침대", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["Starlight twinkled all across the night sky."], ["Then {주인공} said, ", { q: "“Is that star looking at me?”" }]],
        ask: [["Have you ever watched stars from your window?"], ["What would you do with that star?"]],
        help: {
          learn: "What a child wants from a star shows their night-time wish. Ask who they watched with.",
          why: "The night sky is a quiet place where children say more.",
        },
        follow: [
          { when: "If they answer right away", say: "Who was with you?" },
          { when: "If they say they don't know", say: "Would you name it or wish on it?" },
          { when: "If they change the subject", say: "That's a good story too. Was it night there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 5 },
        say: [["{주인공} hugged the pillow tight and feathers burst out."], ["Then {주인공} said, ", { q: "“It’s a secret!”" }]],
        ask: [["Do you have a secret you have not told?"], ["Who would you tell it to first?"]],
        help: {
          learn: "Who a child would tell shows who they trust most. Ask what makes that person safe.",
          why: "A secret is a feeling of closeness, not something to pry open.",
        },
        follow: [
          { when: "If they answer right away", say: "Would you tell me someday?" },
          { when: "If they say they don't know", say: "What about a happy secret?" },
          { when: "If they change the subject", say: "That's a good story too. Was it a secret?" },
        ],
      },
    ],
  },
  /** 포근한 침대 / B = `family-s3B`. */
  {
    theme: "family", background: "포근한 침대", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["Moonlight settled softly on the quilt."], ["Then {주인공} shouted, ", { q: "“This is the quiet, quiet room of stars!”" }]],
        ask: [["Have you ever played under a quilt?"], ["What would you do under there?"]],
        help: {
          learn: "What a child does under a quilt shows what makes bedtime happy. Ask what they need nearby.",
          why: "Bedtime play is a window into how a child settles down.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you bring under?" },
          { when: "If they say they don't know", say: "Would you take a light or a book?" },
          { when: "If they change the subject", say: "That's a good story too. Was it cozy there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["{주인공}'s eyelids kept drooping, slower and slower."], ["Then {주인공} said, ", { q: "“I’m not sleepy! Not sleepy at all!”" }]],
        ask: [["Have you ever been sleepy but wanted more?"], ["What did you want to keep doing?"]],
        help: {
          learn: "What a child wants to keep doing shows what they love most. Ask what finally helped them sleep.",
          why: "The last thing a child gives up at night is what they treasure.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you finish it?" },
          { when: "If they say they don't know", say: "How about one more story?" },
          { when: "If they change the subject", say: "That's a good story too. Were you sleepy there?" },
        ],
      },
    ],
  },
];
