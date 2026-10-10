import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Family — 8 books, English. 규칙·주의는 `./magic.ts` 머리 주석(§13.7)과 같다.
 *
 * 🔴 이 테마의 함정 — **형제 분기가 첫 두 줄을 공유한다.** 고소한 부엌 A·B는 영어 본문 p1이
 *    「The kitchen smelled good. / A bag of flour sat on the table.」로 **똑같이 시작한다**.
 *    그래서 인용문을 그 줄들에서 뽑으면 두 권이 구분되지 않는다(`checkBranchUniqueness`가
 *    잡는다). A는 「I’m a flour snowman!」, B는 「This is my secret hideout!」 — **갈리는 줄**에서만 뽑았다.
 */
/*
 * 🔴 **규칙 E2 (2026-10-11)** — 가족 = «사랑한다고 말하는 법». 한국어판과 같은 쪽·같은 뼈대: 장면 3줄(친구의 어려움 → 주인공의 행동 → 책 속 대사),
 *    카드 1 = 다른 사람의 마음(`Have you ever seen …?`), 카드 2 = 아이 자신의 마음(`Have you ever felt …?`). 인용은 그 책 영어 본문에서 글자 그대로.
 */
export const FAMILY_TALK_EN: readonly TalkBook[] = [
  /** 거실 소파 / A = `family-s0A`. */
  {
    theme: "family", background: "거실 소파", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 9 },
        say: [["It was Dangdang’s special day."], ["In the story, {주인공} got a secret surprise party ready."], ["Dangdang wagged its tail round and round."]],
        ask: [["Have you ever seen your family very happy?"], ["How do you think they felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Dangdang was always there, part of the family."], ["In the story, {주인공} told Dangdang how they felt."], ["Then {주인공} said, ", { q: "“Dangdang, let’s always be together”" }]],
        ask: [["Have you ever felt happy because of your family?"], ["When were you happiest?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
  /** 거실 소파 / B = `family-s0B`. */
  {
    theme: "family", background: "거실 소파", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 9 },
        say: [["The teddy bear was stuck in the dark."], ["In the story, {주인공} hugged the bear tight."], ["{주인공} patted the dust off its fur."]],
        ask: [["Have you ever hugged a family member who was scared?"], ["How do you think they felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The bear had been scared alone in the dark."], ["In the story, {주인공} said kind words to the bear."], ["Then {주인공} said, ", { q: "“From today, you are the king of this castle!”" }]],
        ask: [["Has your family ever hugged you when you were scared?"], ["What words did you like best?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
  /** 고소한 부엌 / A = `family-s1A`. */
  {
    theme: "family", background: "고소한 부엌", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["There was a star cookie cutter on the shelf."], ["In the story, {주인공} decided to make cookies for Mom."], ["Then {주인공} said, ", { q: "“We’ll bake them and share with Mom and everyone!”" }]],
        ask: [["Has your family ever made something for you?"], ["How do you think they felt making it?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The family star cookies made everyone feel warm."], ["In the story, {주인공} shared the cookies with the family."], ["Then {주인공} said, ", { q: "“Next time, let’s bake moon cookies together too!”" }]],
        ask: [["Have you ever felt warm inside with your family?"], ["When was that?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
  /** 고소한 부엌 / B = `family-s1B`. */
  {
    theme: "family", background: "고소한 부엌", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 9 },
        say: [["The tiger doll almost fell from up high."], ["In the story, {주인공} comforted the scared doll."], ["Then {주인공} said, ", { q: "“That was scary, huh? You’re safe now.”" }]],
        ask: [["Have you ever seen someone in your family get scared?"], ["How do you think they felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The tiger doll was still a little scared."], ["In the story, {주인공} said warm words to the doll."], ["Then {주인공} said, ", { q: "“Your place is here, not up high.”" }]],
        ask: [["Have you ever heard warm words when you were scared?"], ["Who said them?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
  /** 마당 그네 / A = `family-s2A`. */
  {
    theme: "family", background: "마당 그네", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["A ladybug was stuck on its back."], ["In the story, {주인공} spoke gently to the ladybug."], ["Then {주인공} said, ", { q: "“Don’t be scared, little bug. I’ll help you up.”" }]],
        ask: [["Have you ever spoken gently to a scared family member?"], ["How do you think they felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The ladybug got its strength back."], ["In the story, {주인공} waved a kind goodbye."], ["Then {주인공} called, ", { q: "“Ladybug, come visit our garden again!”" }]],
        ask: [["Have kind words from your family ever made you feel stronger?"], ["What did they say?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
  /** 마당 그네 / B = `family-s2B`. */
  {
    theme: "family", background: "마당 그네", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["Mom asked for a snack to go to Grandpa."], ["In the story, {주인공} happily took the job."], ["Then {주인공} said, ", { q: "“Yes! I’ll deliver it!”" }]],
        ask: [["Have you ever seen Grandma or Grandpa really happy?"], ["How do you think they felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Grandpa opened the door with a big smile."], ["In the story, {주인공} shared love with a snack."], ["Then Grandpa said, ", { q: "“Oh my, our little delivery kid is here!”" }]],
        ask: [["Have you ever felt happy when Grandma or Grandpa welcomed you?"], ["How did you feel then?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
  /** 포근한 침대 / A = `family-s3A`. */
  {
    theme: "family", background: "포근한 침대", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 8 },
        say: [["A cloud covered the big star."], ["In the story, {주인공} made a wish together with a friend."], ["Then {주인공} said, ", { q: "“This time, let’s do it together!”" }]],
        ask: [["Have you ever made a wish with your family?"], ["What do you think they wished for?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["It was time to go to sleep."], ["In the story, {주인공} said goodnight to the star."], ["Then {주인공} said, ", { q: "“Goodnight, star.”" }]],
        ask: [["Have you ever felt happy when family tucked you in?"], ["What do you like to hear at bedtime?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
  /** 포근한 침대 / B = `family-s3B`. */
  {
    theme: "family", background: "포근한 침대", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["Tiny writing was hidden on the star piece."], ["In the story, {주인공} decided to read it with a friend."], ["Then {주인공} said, ", { q: "“Okay, let’s solve the secret!”" }]],
        ask: [["Have you ever gotten a letter from your family?"], ["How do you think they felt writing it?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to your family?" },
          { when: "If they say they don't know", say: "What did their face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The star shared its feelings in a letter."], ["Then it read, ", { q: "“Your star is waiting outside the window!”" }], ["In the story, {주인공} read the letter out loud."]],
        ask: [["Have you ever felt happy because someone waited for you?"], ["Who waited for you?"]],
        help: {
          learn: "This shows when your child feels loved by the family.",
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
