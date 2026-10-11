import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Growth — 8 books, English. 규칙·주의는 `./magic.ts` 머리 주석(§13.7)과 같다.
 *
 * 🔴 이 테마의 함정 — **「Should we give up?」 꼴이 세 권에 있다**(도서관/A · 미술 교실/A ·
 *    자전거 동산/A). 형제 분기끼리는 안 겹치므로 `checkBranchUniqueness`에는 안 걸리지만,
 *    **세 권의 ②가 같은 말을 인용하면 아이에게 같은 책으로 읽힌다.** 권마다 그 장면에만 있는
 *    줄을 골랐다(「We still have half left…」 · 「Stick it on, and it falls off!」 ·
 *    「Whoa, I can’t do it alone!」).
 *
 * 🔴 미술 교실/A의 p2 대사 「Why do you keep lying down?」는 **쓰지 않았다** — `why` 금지.
 */
/*
 * 🔴 **규칙 E2 (2026-10-11)** — 성장 = «넘어져도 다시 일어나는 힘». 한국어판과 같은 쪽·같은 뼈대: 장면 3줄(친구의 어려움 → 주인공의 행동 → 책 속 대사),
 *    카드 1 = 다른 사람의 마음(`Have you ever seen …?`), 카드 2 = 아이 자신의 마음(`Have you ever felt …?`). 인용은 그 책 영어 본문에서 글자 그대로.
 */
export const GROWTH_TALK_EN: readonly TalkBook[] = [
  /** 도서관 / A = `growth-s0A`. */
  {
    theme: "growth", background: "도서관", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The book was so long that eyes got sleepy."], ["Then {주인공} said, ", { q: "“We still have half left... should we give up?”" }], ["In the story, {주인공} turned the page again anyway."]],
        ask: [["Have you ever seen a friend who wanted to give up?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["So many pages were left, and it felt tiring."], ["In the story, {주인공} read page by page to the end."], ["Then {주인공} shouted, ", { q: "“I read it all! The real end!”" }]],
        ask: [["Have you ever felt tired because something was too long?"], ["What words would help you then?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
  /** 도서관 / B = `growth-s0B`. */
  {
    theme: "growth", background: "도서관", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The mind went blank and the pencil stopped."], ["Then {주인공} said, ", { q: "“I don’t know. Not one bit!”" }], ["In the story, {주인공} picked up the pencil again."]],
        ask: [["Have you ever seen a friend upset about getting stuck?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["It got stuck again on the fourth line."], ["In the story, {주인공} kept writing to the end."], ["Then {주인공} shouted, ", { q: "“Wow! It’s my very own storybook!”" }]],
        ask: [["Have you ever felt your mind go blank?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
  /** 작은 무대 / A = `growth-s1A`. */
  {
    theme: "growth", background: "작은 무대", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The bright lights made the words disappear."], ["Then {주인공} said, ", { q: "“Huh? All the words are gone!”" }], ["In the story, {주인공} took a breath and sang again."]],
        ask: [["Have you ever seen a friend freeze up?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["Everyone was watching, and the stage felt shaky."], ["In the story, {주인공} sang to the end, even when nervous."], ["Then {주인공} said, ", { q: "“Wait! I’m singing right now!”" }]],
        ask: [["Have you ever felt nervous in front of people?"], ["What gave you courage then?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
  /** 작은 무대 / B = `growth-s1B`. */
  {
    theme: "growth", background: "작은 무대", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["Feet got all tangled up on the stage."], ["Then {주인공} cried, ", { q: "“Whoa! The stage is spinning round and round!”" }], ["In the story, {주인공} almost fell but danced again."]],
        ask: [["Have you ever seen a friend embarrassed by a mistake?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["There was a worry about making a mistake."], ["In the story, {주인공} danced to the end, just as practiced."], ["Then {주인공} cheered, ", { q: "“I danced all the way to the end!”" }]],
        ask: [["Have you ever worried about making a mistake?"], ["What words would help you then?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
  /** 미술 교실 / A = `growth-s2A`. */
  {
    theme: "growth", background: "미술 교실", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The clay arm kept falling off."], ["Then {주인공} said, ", { q: "“Stick it on, and it falls off!”" }], ["In the story, {주인공} tried sticking it on again."]],
        ask: [["Have you ever seen a friend get angry when things went wrong?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["It kept falling, and quitting seemed easier."], ["In the story, {주인공} tried a new way and made it."], ["Then {주인공} said, ", { q: "“I made it. I did it!”" }]],
        ask: [["Have you ever felt angry when things kept going wrong?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
  /** 미술 교실 / B = `growth-s2B`. */
  {
    theme: "growth", background: "미술 교실", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["Water spilled and smudged the whole picture."], ["Then {주인공} cried, ", { q: "“My picture! It’s all smudged!”" }], ["In the story, {주인공} picked up the brush again."]],
        ask: [["Have you ever seen a friend cry over a ruined picture?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The picture, made with so much work, was ruined."], ["In the story, {주인공} painted it again from the start."], ["Then {주인공} cheered, ", { q: "“I painted it! I really, truly painted it!”" }]],
        ask: [["Have you ever been sad when something you made got ruined?"], ["What words would help you then?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
  /** 자전거 동산 / A = `growth-s3A`. */
  {
    theme: "growth", background: "자전거 동산", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The hand holding the saddle let go."], ["Then {주인공} cried, ", { q: "“Whoa, I can’t do it alone!”" }], ["In the story, {주인공} pedaled again anyway."]],
        ask: [["Have you ever seen a friend scared to do it alone?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["Riding alone felt scary, like falling might happen."], ["In the story, {주인공} rode alone all the way."], ["Then {주인공} shouted, ", { q: "“I did it! I rode all by myself!”" }]],
        ask: [["Have you ever been scared to do something alone?"], ["Who would you want next to you?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
  /** 자전거 동산 / B = `growth-s3B`. */
  {
    theme: "growth", background: "자전거 동산", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The legs had no strength left."], ["Then {주인공} said, ", { q: "“I guess this is it.”" }], ["In the story, {주인공} rested, then got back on."]],
        ask: [["Have you ever seen a friend too tired to go on?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did you say to that friend?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The top was still far, and it was tiring."], ["In the story, {주인공} climbed one turn at a time."], ["Then {주인공} shouted, ", { q: "“The top! I made it all the way up!”" }]],
        ask: [["Have you ever felt so tired you wanted to stop?"], ["What words would help you then?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what words help.",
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
