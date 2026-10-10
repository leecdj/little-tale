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
 * 🔴 **규칙 E (2026-10-11)** — 가족 = «사랑한다고 말하는 법». 한국어판과 같은 쪽·같은 뼈대: 카드 1 = 지난 경험(`Have you ever …?`),
 *    카드 2 = 앞으로(`Would you like to …?`). 인용은 그 책 영어 본문에서 글자 그대로 가져왔다(위 주석).
 */
export const FAMILY_TALK_EN: readonly TalkBook[] = [
  /** 거실 소파 / A = `family-s0A`. */
  {
    theme: "family", background: "거실 소파", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 9 },
        say: [["{주인공} got a secret surprise party ready."], ["Dangdang wagged its tail round and round."]],
        ask: [["Have you ever surprised your family to make them happy?"], ["What did you do?"]],
        help: {
          learn: "This shows whether your child has shown love to family in their own way.",
          why: "The secret surprise party helps children recall making family happy.",
        },
        follow: [
          { when: "If they answer right away", say: "How did it feel when they smiled?" },
          { when: "If they say they don't know", say: "What did you do on Mom's special day?" },
          { when: "If they change the subject", say: "That's a good story too. When were you happiest?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Dangdang licked {주인공}’s hand."], ["Then {주인공} said, ", { q: "“Dangdang, let’s always be together”" }]],
        ask: [["Would you like to tell your family you love them?"], ["Who would you tell first?"]],
        help: {
          learn: "This shows who your child most wants to say I love you to.",
          why: "Wanting to stay together forever at the end makes children want to say it out loud.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to tell Mom right now?" },
          { when: "If they say they don't know", say: "How about saying it at bedtime?" },
          { when: "If they change the subject", say: "That's a good story too. What do you love about them?" },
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
        say: [["{주인공} hugged the teddy bear tight."], ["{주인공} patted the dust off its fur."]],
        ask: [["Have you ever given your family a big hug?"], ["Who did you hug?"]],
        help: {
          learn: "This shows whether your child shows love through hugs and touch.",
          why: "Hugging the rescued bear helps children recall hugging their family.",
        },
        follow: [
          { when: "If they answer right away", say: "How did they feel when you hugged them?" },
          { when: "If they say they don't know", say: "Do you hug Dad when he gets home?" },
          { when: "If they change the subject", say: "That's a good story too. When do you want a hug?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["{주인공} set the bear on top of the cushion castle."], ["Then {주인공} said, ", { q: "“From today, you are the king of this castle!”" }]],
        ask: [["Would you like to put your love into words?"], ["Who would you tell?"]],
        help: {
          learn: "This shows who your child would like to share caring words with.",
          why: "Crowning the teddy bear at the end shows a way to say you care out loud.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say?" },
          { when: "If they say they don't know", say: "Want to call Grandma and tell her?" },
          { when: "If they change the subject", say: "That's a good story too. What do you treasure most?" },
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
        say: [["{주인공} decided to bake star cookies."], ["Then {주인공} said, ", { q: "“We’ll bake them and share with Mom and everyone!”" }]],
        ask: [["Have you ever made something for your family?"], ["What did you make?"]],
        help: {
          learn: "This shows whether your child does things for family with them in mind.",
          why: "Baking cookies to share with Mom helps children recall making something.",
        },
        follow: [
          { when: "If they answer right away", say: "What did your family say?" },
          { when: "If they say they don't know", say: "Have you drawn a picture for them?" },
          { when: "If they change the subject", say: "That's a good story too. What do you like making?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The star cookies came out golden."], ["Then {주인공} said, ", { q: "“Next time, let’s bake moon cookies together too!”" }]],
        ask: [["Would you like to say thank you to your family?"], ["Who would you thank?"]],
        help: {
          learn: "This shows who in the family your child feels thankful to.",
          why: "A star cookie for each family member shows love in words and deeds.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to tell them at dinner?" },
          { when: "If they say they don't know", say: "How about writing a little note?" },
          { when: "If they change the subject", say: "That's a good story too. What did they do for you?" },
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
        say: [["The tiger doll almost fell from up high."], ["Then {주인공} said, ", { q: "“That was scary, huh? You’re safe now.”" }]],
        ask: [["Have you ever comforted someone in your family?"], ["How did you comfort them?"]],
        help: {
          learn: "This shows whether your child notices and soothes a family member's feelings.",
          why: "Patting the frightened tiger doll helps children recall comforting someone.",
        },
        follow: [
          { when: "If they answer right away", say: "How did that feel?" },
          { when: "If they say they don't know", say: "What do you do when your sibling cries?" },
          { when: "If they change the subject", say: "That's a good story too. Who comforts you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["{주인공} gave the tiger a new spot at the table."], ["Then {주인공} said, ", { q: "“Your place is here, not up high.”" }]],
        ask: [["Would you like to tell your family how you feel?"], ["What would you like to say?"]],
        help: {
          learn: "This shows the words your child would use to share their love.",
          why: "Kind words to a loved toy at the end show how to say what you feel.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to say it now?" },
          { when: "If they say they don't know", say: "How about saying I love you?" },
          { when: "If they change the subject", say: "That's a good story too. What do you like to hear?" },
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
        say: [["A ladybug was stuck on its back."], ["Then {주인공} said, ", { q: "“Don’t be scared, little bug. I’ll help you up.”" }]],
        ask: [["Have you ever said something kind to cheer up your family?"], ["What did you say?"]],
        help: {
          learn: "This shows whether your child uses kind words to encourage others.",
          why: "Gentle words to a scared ladybug help children recall cheering someone on.",
        },
        follow: [
          { when: "If they answer right away", say: "How did they feel hearing it?" },
          { when: "If they say they don't know", say: "What do you say when Mom is tired?" },
          { when: "If they change the subject", say: "That's a good story too. What words help you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The ladybug flew up into the air."], ["Then {주인공} called, ", { q: "“Ladybug, come visit our garden again!”" }]],
        ask: [["Would you like to give your family a warm hello?"], ["What would you say?"]],
        help: {
          learn: "This shows whether your child can greet family with warmth and love.",
          why: "Waving goodbye kindly at the end shows a simple way to share love.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to try it in the morning?" },
          { when: "If they say they don't know", say: "How about “Have a good day, I love you”?" },
          { when: "If they change the subject", say: "That's a good story too. What greeting do you like?" },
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
        say: [["Mom asked {주인공} to take a snack to Grandpa."], ["Then {주인공} said, ", { q: "“Yes! I’ll deliver it!”" }]],
        ask: [["Have you ever done a job for your family?"], ["What did you do?"]],
        help: {
          learn: "This shows whether your child has done something helpful for family.",
          why: "Saying yes to Mom right away helps children recall helping at home.",
        },
        follow: [
          { when: "If they answer right away", say: "What did they say after?" },
          { when: "If they say they don't know", say: "Have you set the table before?" },
          { when: "If they change the subject", say: "That's a good story too. What job do you like?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Grandpa gave {주인공} a candy."], ["Then Grandpa said, ", { q: "“Oh my, our little delivery kid is here!”" }]],
        ask: [["Would you like to tell Grandma or Grandpa you love them?"], ["What would you say?"]],
        help: {
          learn: "This shows what your child would like to say to their grandparents.",
          why: "Grandpa's warm welcome at the end makes children want to share their love too.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to say it on a video call?" },
          { when: "If they say they don't know", say: "How about sending a drawing?" },
          { when: "If they change the subject", say: "That's a good story too. What do you do at Grandma's?" },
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
        say: [["A cloud covered the star."], ["Then {주인공} said, ", { q: "“This time, let’s do it together!”" }]],
        ask: [["Have you ever made a wish with your family?"], ["What did you wish for?"]],
        help: {
          learn: "This shows a warm moment your child shared with family, and what they hope for.",
          why: "Waiting for the star together helps children recall moments with family.",
        },
        follow: [
          { when: "If they answer right away", say: "Did your wish come true?" },
          { when: "If they say they don't know", say: "What did you wish blowing out candles?" },
          { when: "If they change the subject", say: "That's a good story too. What's your wish now?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Starlight poured into the room."], ["Then {주인공} said, ", { q: "“Goodnight, star.”" }]],
        ask: [["Would you like to say I love you at bedtime?"], ["Who would you say it to?"]],
        help: {
          learn: "This shows who your child wants to say I love you to before sleep.",
          why: "Saying goodnight to the star at the end leads naturally into a bedtime hello.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to start tonight?" },
          { when: "If they say they don't know", say: "How about saying it with a hug?" },
          { when: "If they change the subject", say: "That's a good story too. What do you want to dream?" },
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
        say: [["The writing on the star piece was hard to read."], ["Then {주인공} said, ", { q: "“Okay, let’s solve the secret!”" }]],
        ask: [["Have you ever written a letter to your family?"], ["What did you write?"]],
        help: {
          learn: "This shows whether your child has shared feelings through writing or drawing.",
          why: "Reading a letter from a star helps children recall writing letters.",
        },
        follow: [
          { when: "If they answer right away", say: "How did they feel getting it?" },
          { when: "If they say they don't know", say: "A drawing card counts too. Made one?" },
          { when: "If they change the subject", say: "That's a good story too. Have you gotten a letter?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The star piece was a letter."], ["Then it read, ", { q: "“Your star is waiting outside the window!”" }]],
        ask: [["Would you like to write an I love you letter?"], ["Who would you write to?"]],
        help: {
          learn: "This shows who your child wants to share their love with in writing.",
          why: "One line in a letter can reach the heart, so children want to write one too.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to write it together?" },
          { when: "If they say they don't know", say: "You can draw it instead of writing." },
          { when: "If they change the subject", say: "That's a good story too. What would you draw on it?" },
        ],
      },
    ],
  },
];
