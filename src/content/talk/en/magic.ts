import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Magic — 8 books, English. 저작 규칙 = 스펙 §13.4~§13.7, 게이트 = `npm run talk-content-en`.
 *
 * ## 🔴 영어는 번역이 아니다 — **그 책의 영어 본문에서** 짓는다
 * 인용문(“ ”)은 `resolveTalkBook`이 **A권·B권을 가르는 열쇠**다. 한국어 인용을 옮겨 적으면
 * 영어 본문에 그 문장이 없어 권을 특정하지 못하고, 그러면 **그 책은 조용히 낱말놀이 4장을
 * 받는다**(돈을 받고 안 준 쪽이 되고 로그도 안 남는다 — 한국어판에서 18권이 그렇게 사라진
 * 전례가 있다). 그래서 모든 `{ q }`는 `docs/content/book-prose-candidates/en/<권>-10p.json`에서
 * **글자 그대로** 가져왔다. 굽은 따옴표(’)까지 그대로다 — 곧은 따옴표로 바꾸면 못 찾는다.
 *
 * ## 말투 — 한국어 규칙 D의 영어 짝 (§13.7)
 * 한국어는 장면 줄을 「-었대」(전언)로 닫고 아이의 외침만 「-었어」로 둔다. 영어에는 그 전언
 * 어미가 없다. 같은 **일**을 하는 것은 어순이다: 장면은 **단순 과거 서술**, 아이가 소리 내어
 * 한 말은 **`Then {주인공} shouted, “…”`**로 세운다(한국어 「그러곤 … 하고 외쳤어」의 짝).
 *
 * ## 첫 질문 — 규칙 E의 영어 짝
 * 아이가 겪었을 법한 것은 **`Have you ever …?`**, 겪기 어려운 곳은 **`Would you like to …?`**,
 * 역할·상상은 **`Would you like …?`**. 셋 다 예·아니오로 답할 수 있다(그게 계약이다).
 * 둘째 줄이 장면을 묻는다 — 첫 줄에 의문사를 두지 않는다.
 *
 * ## 토큰
 * `{주인공}`만 쓴다. 한국어판의 `{주인공:이가}` 같은 조사 키는 영어에 없다(붙이면 `fillHero`가
 * 모르는 키라 이름만 남기고 조사는 버린다 — 조용히 틀리느니 아예 안 쓴다).
 */
/*
 * 🔴 **규칙 E2 (2026-10-11)** — 마법 = «친구 마음을 알아주는 다정함». 한국어판과 같은 쪽·같은 뼈대: 장면 3줄(친구의 어려움 → 주인공의 행동 → 책 속 대사),
 *    카드 1 = 다른 사람의 마음(`Have you ever seen …?`), 카드 2 = 아이 자신의 마음(`Have you ever felt …?`). 인용은 그 책 영어 본문에서 글자 그대로.
 */
export const MAGIC_TALK_EN: readonly TalkBook[] = [
  /** 마법 숲 / A = `magic-s0A`. */
  {
    theme: "magic", background: "마법 숲", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The baby star fell from the sky and felt sad."], ["In the story, {주인공} sat close to the baby star."], ["Then {주인공} said, ", { q: "“Don’t worry. I’ll light you up, I promise!”" }]],
        ask: [["Have you ever seen a friend looking sad?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The baby star was far from home and lonely."], ["In the story, {주인공} stayed with the star to the end."], ["Then the star said, ", { q: "“Thank you. You’re my very first friends.”" }]],
        ask: [["Have you ever felt lonely in a new place?"], ["Who would you want next to you?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
  /** 마법 숲 / B = `magic-s0B`. */
  {
    theme: "magic", background: "마법 숲", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 3 },
        say: [["The little fairy cried over the lost starlight."], ["In the story, {주인공} sat quietly by the fairy."], ["Then {주인공} said softly, ", { q: "“You must feel so sad.”" }]],
        ask: [["Have you ever seen a friend crying?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The fairy thought it was all her fault."], ["In the story, {주인공} made the fairy laugh with stardust."], ["Then the fairy giggled, ", { q: "“Oh, it tickles! Ah, ah, achoo!”" }]],
        ask: [["Have you ever felt upset because it seemed like your fault?"], ["What words would help you then?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
  /** 마법사 탑 / A = `magic-s1A`. */
  {
    theme: "magic", background: "마법사 탑", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The little fairy was crying from the hiccups."], ["In the story, {주인공} sat down beside the fairy."], ["Then {주인공} said, ", { q: "“I won’t leave you alone.”" }]],
        ask: [["Have you ever seen a friend crying all alone?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 8 },
        say: [["The fairy got scared when the hiccups wouldn’t stop."], ["In the story, {주인공} sat close to the fairy."], ["Then {주인공} said, ", { q: "“Don’t cry, little hiccup. We’ll stay with you.”" }]],
        ask: [["Have you ever been scared when your body wouldn’t listen?"], ["Who would you want next to you?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
  /** 마법사 탑 / B = `magic-s1B`. */
  {
    theme: "magic", background: "마법사 탑", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The wishing flower would not wake up."], ["In the story, {주인공} waited right by the flowerpot."], ["Then {주인공} said, ", { q: "“I’ll stay until it wakes up!”" }]],
        ask: [["Have you ever waited for a friend for a long time?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The flower couldn’t wake up on its own."], ["In the story, {주인공} promised to wake it every day."], ["Then {주인공} said, ", { q: "“I’ll wake you up again tomorrow morning!”" }]],
        ask: [["Have you ever needed help because it was too hard alone?"], ["Who would you want to help you?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
  /** 반짝 연못 / A = `magic-s2A`. */
  {
    theme: "magic", background: "반짝 연못", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The flower couldn’t bloom without water."], ["In the story, {주인공} looked for what the flower needed."], ["Then {주인공} asked, ", { q: "“How do I wake it up?”" }]],
        ask: [["Have you ever seen a friend who needed help?"], ["What do you think that friend needed?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The flower couldn’t open its petals alone."], ["In the story, {주인공} gave the flower the water it needed."], ["Then the flower said, ", { q: "“Thank you for waking me up!”" }]],
        ask: [["Have you ever felt stuck because you couldn’t do it alone?"], ["What would have helped you then?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
  /** 반짝 연못 / B = `magic-s2B`. */
  {
    theme: "magic", background: "반짝 연못", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The gatekeeper was stuck behind the door."], ["In the story, {주인공} decided to help."], ["Then {주인공} said, ", { q: "“I’ll open it for you, I promise!”" }]],
        ask: [["Have you ever seen a friend in trouble?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The gatekeeper felt stuck and all alone inside."], ["In the story, {주인공} asked the new friend to play."], ["Then {주인공} said, ", { q: "“Let’s play together every day now!”" }]],
        ask: [["Have you ever felt stuck and alone?"], ["Who would you want to be with you?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
  /** 하늘 사탕성 / A = `magic-s3A`. */
  {
    theme: "magic", background: "하늘 사탕성", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 8 },
        say: [["The jelly bear was too hungry to walk."], ["In the story, {주인공} shared food with the jelly bear."], ["Then the bear said, ", { q: "“Thank you! Full tummy, big muscles!”" }]],
        ask: [["Have you ever seen a friend with no energy?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The jelly bear felt too tired to take a step."], ["In the story, {주인공} shared candy with friends."], ["Then {주인공} said, ", { q: "“Thank you, jelly bear! Let’s eat together again!”" }]],
        ask: [["Have you ever felt too tired to do anything?"], ["What would you want someone to do?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
  /** 하늘 사탕성 / B = `magic-s3B`. */
  {
    theme: "magic", background: "하늘 사탕성", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["The baby star was so hungry its light went out."], ["In the story, {주인공} stayed by the baby star."], ["Then {주인공} said, ", { q: "“I won’t leave you alone. I’ll light you up!”" }]],
        ask: [["Have you ever seen a friend with no energy left?"], ["How do you think that friend felt?"]],
        help: {
          learn: "This shows whether your child notices how others feel and can put it into words.",
          why: "Asking about a story friend first lets children talk about feelings without pressure.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you say to that friend?" },
          { when: "If they say they don't know", say: "What did your friend's face look like?" },
          { when: "If they change the subject", say: "That's a good story too. How do you feel then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The baby star couldn’t say it was hungry."], ["In the story, {주인공} shared candy with the star."], ["Then {주인공} said, ", { q: "“Here, star food! Eat them one by one.”" }]],
        ask: [["Have you ever needed something but couldn’t say it?"], ["Who would you want to ask you first?"]],
        help: {
          learn: "This shows whether your child has been upset lately, and what comfort they want.",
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
