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
 * 🔴 **규칙 E (2026-10-11)** — 마법 = «친구 마음을 알아주는 다정함». 한국어판과 같은 쪽·같은 뼈대: 카드 1 = 지난 경험(`Have you ever …?`),
 *    카드 2 = 앞으로(`Would you like to …?`). 인용은 그 책 영어 본문에서 글자 그대로 가져왔다(위 주석).
 */
export const MAGIC_TALK_EN: readonly TalkBook[] = [
  /** 마법 숲 / A = `magic-s0A`. */
  {
    theme: "magic", background: "마법 숲", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["{주인공} snuggled next to the baby star."], ["Then {주인공} said, ", { q: "“Don’t worry. I’ll light you up, I promise!”" }]],
        ask: [["Have you ever stayed with a friend who felt sad?"], ["What did you do?"]],
        help: {
          learn: "This shows whether your child notices a friend's sadness and stays close.",
          why: "The hero stays beside the dim star, so children recall times they comforted someone.",
        },
        follow: [
          { when: "If they answer right away", say: "How did your friend feel then?" },
          { when: "If they say they don't know", say: "What if a friend sat alone?" },
          { when: "If they change the subject", say: "That's a good story too. Who comforts you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The baby star twinkled brightly."], ["Then it said, ", { q: "“Thank you. You’re my very first friends.”" }]],
        ask: [["Has a friend ever said thank you to you?"], ["What had you done for them?"]],
        help: {
          learn: "This shows a kind act your child remembers, and how thanks made them feel.",
          why: "The star's thank-you at the end helps children remember being thanked.",
        },
        follow: [
          { when: "If they answer right away", say: "How did that feel?" },
          { when: "If they say they don't know", say: "Did a friend thank you at school?" },
          { when: "If they change the subject", say: "That's a good story too. Who would you thank?" },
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
        say: [["The little fairy lost the starlight."], ["Then {주인공} said softly, ", { q: "“You must feel so sad.”" }]],
        ask: [["Would you comfort a crying friend too?"], ["What would you say?"]],
        help: {
          learn: "This shows whether your child can put themselves in a crying friend's shoes.",
          why: "The hero names the fairy's sadness first, showing a simple way to comfort.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to practice what to say?" },
          { when: "If they say they don't know", say: "How about a gentle hug?" },
          { when: "If they change the subject", say: "That's a good story too. Who comforts you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The stardust landed on the fairy’s nose."], ["Then the fairy giggled, ", { q: "“Oh, it tickles! Ah, ah, achoo!”" }]],
        ask: [["Have you ever made a sad friend laugh?"], ["How did you do it?"]],
        help: {
          learn: "This shows the ways your child cheers up a friend.",
          why: "The fairy laughs at the sneeze, so children recall times they made someone smile.",
        },
        follow: [
          { when: "If they answer right away", say: "How did your friend look then?" },
          { when: "If they say they don't know", say: "Silly faces work too, right?" },
          { when: "If they change the subject", say: "That's a good story too. What makes you laugh?" },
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
        say: [["The fairy had the hiccups and felt alone."], ["{주인공} sat down right beside the fairy."]],
        ask: [["Have you ever gone over to a friend who was alone?"], ["What happened next?"]],
        help: {
          learn: "This shows whether your child reaches out to a friend who is on their own.",
          why: "The hero sits right beside the lonely fairy, so children recall reaching out.",
        },
        follow: [
          { when: "If they answer right away", say: "How did your friend feel?" },
          { when: "If they say they don't know", say: "Have you seen someone playing alone?" },
          { when: "If they change the subject", say: "That's a good story too. Do you still play together?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 8 },
        say: [["{주인공} sat gently next to the fairy."], ["Then {주인공} said, ", { q: "“Don’t cry, little hiccup. We’ll stay with you.”" }]],
        ask: [["Can you stay by a friend's side like that?"], ["Who would you stay with?"]],
        help: {
          learn: "This shows who your child wants to be there for.",
          why: "Staying close until the hiccups stop shows that being there is a kind of kindness.",
        },
        follow: [
          { when: "If they answer right away", say: "What could you do together?" },
          { when: "If they say they don't know", say: "How about holding their hand?" },
          { when: "If they change the subject", say: "That's a good story too. Who stays by you?" },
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
        say: [["The wishing flower would not wake up."], ["Then {주인공} said, ", { q: "“I’ll stay until it wakes up!”" }]],
        ask: [["Have you ever waited patiently for a friend?"], ["What were you waiting for?"]],
        help: {
          learn: "This shows whether your child can wait for a friend with patience.",
          why: "The hero decides to stay by the flower, so children recall times they waited.",
        },
        follow: [
          { when: "If they answer right away", say: "How did waiting feel?" },
          { when: "If they say they don't know", say: "Have you waited for a friend to finish?" },
          { when: "If they change the subject", say: "That's a good story too. Is waiting hard for you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The wishing flower finally bloomed."], ["Then {주인공} said, ", { q: "“I’ll wake you up again tomorrow morning!”" }]],
        ask: [["Would you like to look after a friend every day?"], ["How would you do it?"]],
        help: {
          learn: "This shows how your child wants to care for a friend day by day.",
          why: "Promising to come back tomorrow shows that kindness keeps going.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to say good morning to a friend?" },
          { when: "If they say they don't know", say: "How about checking on a plant every day?" },
          { when: "If they change the subject", say: "That's a good story too. Who looks after you?" },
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
        say: [["The flower in the pond would not bloom."], ["Then {주인공} asked, ", { q: "“How do I wake it up?”" }]],
        ask: [["Have you ever noticed what a friend needed?"], ["What did they need?"]],
        help: {
          learn: "This shows whether your child pays attention to what a friend needs.",
          why: "The hero asks how to help instead of guessing, so children recall noticing needs.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you help them get it?" },
          { when: "If they say they don't know", say: "What if a friend has no crayon?" },
          { when: "If they change the subject", say: "That's a good story too. What do you need sometimes?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The wishing flower woke up and smiled."], ["Then it said, ", { q: "“Thank you for waking me up!”" }]],
        ask: [["Have you ever felt happy after helping a friend?"], ["What did you do?"]],
        help: {
          learn: "This shows the good feeling your child gets from helping.",
          why: "The flower's thanks at the end helps children remember how good helping feels.",
        },
        follow: [
          { when: "If they answer right away", say: "How did you feel inside?" },
          { when: "If they say they don't know", say: "Have you helped a friend clean up?" },
          { when: "If they change the subject", say: "That's a good story too. Who has helped you?" },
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
        say: [["Someone was stuck behind the door."], ["Then {주인공} said, ", { q: "“I’ll open it for you, I promise!”" }]],
        ask: [["Have you ever helped a friend in trouble?"], ["What was the trouble?"]],
        help: {
          learn: "This shows whether your child steps in when a friend is stuck.",
          why: "The hero promises to open the door, so children recall helping someone in trouble.",
        },
        follow: [
          { when: "If they answer right away", say: "How did it turn out?" },
          { when: "If they say they don't know", say: "What if a friend can't open a lid?" },
          { when: "If they change the subject", say: "That's a good story too. Who helps you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The gatekeeper hopped right out."], ["Then {주인공} said, ", { q: "“Let’s play together every day now!”" }]],
        ask: [["Would you like to ask a new friend to play?"], ["Who would you ask?"]],
        help: {
          learn: "This shows whether your child wants to make new friends, and who.",
          why: "The new friendship at the end makes children want to reach out too.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you play together?" },
          { when: "If they say they don't know", say: "Is there someone new in your class?" },
          { when: "If they change the subject", say: "That's a good story too. What is that friend like?" },
        ],
      },
    ],
  },
  /** 하늘 사탕성 / A = `magic-s3A`. */
  {
    theme: "magic", background: "하늘 사탕성", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The jelly bear was too hungry to walk."], ["Then the bear said, ", { q: "“I’m too hungry to take one more step.”" }]],
        ask: [["Have you ever shared food with a hungry friend?"], ["What did you share?"]],
        help: {
          learn: "This shows whether your child shares when a friend needs it.",
          why: "A hungry friend is easy to picture, so children quickly recall sharing food.",
        },
        follow: [
          { when: "If they answer right away", say: "How did your friend look then?" },
          { when: "If they say they don't know", say: "Have you shared a snack at school?" },
          { when: "If they change the subject", say: "That's a good story too. What's your favorite snack?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The three of them picked candies and shared them."], ["Then {주인공} said, ", { q: "“Thank you, jelly bear! Let’s eat together again!”" }]],
        ask: [["Does food taste better when you share with friends?"], ["Who do you like to eat with?"]],
        help: {
          learn: "This shows how your child feels about sharing, and who they like to share with.",
          why: "Sharing candy at the end shows that sharing makes things sweeter.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to share a snack tomorrow?" },
          { when: "If they say they don't know", say: "How about sharing with your sibling?" },
          { when: "If they change the subject", say: "That's a good story too. What would you share?" },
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
        say: [["The baby star’s light had gone out."], ["Then {주인공} said, ", { q: "“I won’t leave you alone. I’ll light you up!”" }]],
        ask: [["Have you ever stayed by a friend having a hard time?"], ["What was hard for them?"]],
        help: {
          learn: "This shows whether your child stays close when a friend struggles.",
          why: "The hero promises not to leave, so children recall standing by a friend.",
        },
        follow: [
          { when: "If they answer right away", say: "How did you help?" },
          { when: "If they say they don't know", say: "What if a friend fell down?" },
          { when: "If they change the subject", say: "That's a good story too. Who stays by you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} took candy out of the pockets."], ["Then {주인공} said, ", { q: "“Here, star food! Eat them one by one.”" }]],
        ask: [["Can you give a friend what they need?"], ["What would you give?"]],
        help: {
          learn: "This shows whether your child can think about what a friend really needs.",
          why: "Feeding the hungry star shows that kindness means giving what someone needs.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you give it to?" },
          { when: "If they say they don't know", say: "What if a friend is cold?" },
          { when: "If they change the subject", say: "That's a good story too. What do you need today?" },
        ],
      },
    ],
  },
];
