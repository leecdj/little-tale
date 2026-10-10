import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Friendship — 8 books, English. 규칙·주의는 `./magic.ts` 머리 주석(§13.7)과 같다.
 *
 * 🔴 이 테마의 함정 — **나무 아지트 / B의 ①은 쓸 수 있는 인용문이 없다.** 그 쪽(p1)의 대사가
 *    「Why is this here?」 하나뿐인데 `why`는 전면 금지다(아이에게 추궁으로 들린다 — 한국어
 *    ‘왜’ 금지의 짝). 그래서 ①은 **인용 없이** 세우고, 그 권을 특정하는 **열쇠는 ②가 든다**
 *    (「Want to play in our tree house?」). 권마다 인용이 하나씩 있으면 되지, 문항마다 있어야
 *    하는 게 아니다(`talkQuotesOf`는 권 단위로 센다).
 */
/*
 * 🔴 **규칙 E2 (2026-10-11)** — 우정 = «먼저 나눠 주는 마음». 한국어판과 같은 쪽·같은 뼈대: 장면 3줄(친구의 어려움 → 주인공의 행동 → 책 속 대사),
 *    카드 1 = 다른 사람의 마음(`Have you ever seen …?`), 카드 2 = 아이 자신의 마음(`Have you ever felt …?`). 인용은 그 책 영어 본문에서 글자 그대로.
 */
export const FRIENDSHIP_TALK_EN: readonly TalkBook[] = [
  /** 놀이터 / A = `friendship-s0A`. */
  {
    theme: "friendship", background: "놀이터", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The friend cried that nobody would play."], ["In the story, {주인공} stayed by the crying friend."], ["Then {주인공} promised, ", { q: "“I won’t go.”" }]],
        ask: [["Have you ever seen a friend crying alone?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The friend felt lonely with no one to play with."], ["In the story, {주인공} reached out a hand first."], ["Then the friend smiled, ", { q: "“Yes, I want to play with you!”" }]],
        ask: [["Have you ever felt sad with no one to play with?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
  /** 놀이터 / B = `friendship-s0B`. */
  {
    theme: "friendship", background: "놀이터", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 8 },
        say: [["The friend hung their head and said nothing."], ["In the story, {주인공} listened to the friend’s feelings."], ["Then {주인공} said, ", { q: "“Oh, I see. Thank you for telling me.”" }]],
        ask: [["Have you ever seen a friend upset but quiet?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["Nobody pushed the friend’s swing, and it hurt."], ["In the story, {주인공} gave the swing a gentle push."], ["Then the friend shouted, ", { q: "“Flying, flying!”" }]],
        ask: [["Have you ever felt hurt because nobody helped you?"], ["Who would you want to help you?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
  /** 나무 아지트 / A = `friendship-s1A`. */
  {
    theme: "friendship", background: "나무 아지트", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 8 },
        say: [["A wave rushed at the friend’s sandcastle."], ["In the story, {주인공} protected the sandcastle."], ["Then {주인공} cheered, ", { q: "“Phew, we saved it!”" }]],
        ask: [["Have you ever seen a friend’s things almost get broken?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The owner was worried the castle would fall."], ["In the story, {주인공} helped build it bigger."], ["Then {주인공} asked, ", { q: "“Want to build more together?”" }]],
        ask: [["Have you ever worried something special would get broken?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
  /** 나무 아지트 / B = `friendship-s1B`. */
  {
    theme: "friendship", background: "나무 아지트", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["A third friend was hiding all alone."], ["In the story, {주인공} went looking for that friend."], ["Then {주인공} said, ", { q: "“I will find who made these footprints!”" }]],
        ask: [["Have you ever seen a friend hiding all alone?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The hiding child really wanted to play too."], ["In the story, {주인공} shared the tree house."], ["Then {주인공} asked, ", { q: "“Want to play in our tree house?”" }]],
        ask: [["Have you ever wanted to play but couldn’t say so?"], ["What would you want a friend to say first?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
  /** 잔디 운동장 / A = `friendship-s2A`. */
  {
    theme: "friendship", background: "잔디 운동장", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The friend was always picked last and felt sad."], ["In the story, {주인공} stood next to that friend."], ["Then {주인공} said, ", { q: "“It’s okay. I’ll go with you!”" }]],
        ask: [["Have you ever seen a friend left out of a game?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["Everyone stared, and the friend froze."], ["In the story, {주인공} let the friend kick first."], ["Then the friend said, ", { q: "“I can do it too!”" }]],
        ask: [["Have you ever frozen because everyone was looking at you?"], ["What words would help you then?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
  /** 잔디 운동장 / B = `friendship-s2B`. */
  {
    theme: "friendship", background: "잔디 운동장", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["There were no snacks left for the friend at the back."], ["In the story, {주인공} called that friend back."], ["Then {주인공} said, ", { q: "“It’s only a picnic if we eat together!”" }]],
        ask: [["Have you ever seen a friend left out?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The friend felt hurt to get no share."], ["In the story, {주인공} made sure everyone had a snack."], ["Then {주인공} cheered, ", { q: "“Sharing all together tastes even better!”" }]],
        ask: [["Have you ever felt hurt when you didn’t get a share?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
  /** 소풍 언덕 / A = `friendship-s3A`. */
  {
    theme: "friendship", background: "소풍 언덕", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["A little bird had hurt its wing."], ["In the story, {주인공} decided to help the bird."], ["Then {주인공} said, ", { q: "“I’ll help you for sure!”" }]],
        ask: [["Have you ever seen a friend who was hurting?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 8 },
        say: [["The hurt bird got scared and ran away."], ["In the story, {주인공} gave the bird the picnic blanket."], ["Then {주인공} said, ", { q: "“Let’s rest here.”" }]],
        ask: [["Have you ever felt hurt and scared and wanted to hide?"], ["What would have helped you then?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
  /** 소풍 언덕 / B = `friendship-s3B`. */
  {
    theme: "friendship", background: "소풍 언덕", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["Someone had left a lunchbox behind."], ["In the story, {주인공} kept the lunchbox safe."], ["Then {주인공} said, ", { q: "“We have to find the owner!”" }]],
        ask: [["Have you ever seen a friend who lost something?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "Have you seen this at school?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The name tag’s owner was searching everywhere."], ["In the story, {주인공} gave the name tag back."], ["Then {주인공} asked, ", { q: "“Is this name tag yours?”" }]],
        ask: [["Have you ever lost something special and felt worried?"], ["Who would you want to help you?"]],
        help: {
          learn: "This shows whether your child has felt lonely or left out with friends lately.",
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
