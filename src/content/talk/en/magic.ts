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
export const MAGIC_TALK_EN: readonly TalkBook[] = [
  /** 마법 숲 / A = `magic-s0A`. ②는 p7 — 아기 별이 못 날아오르고 주인공 가슴이 뛰는 쪽. */
  {
    theme: "magic", background: "마법 숲", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} gathered stardust, and both hands sparkled."], ["Then {주인공} shouted, ", { q: "“My hands are magic hands!”" }]],
        ask: [["Would you like magic hands like that?"], ["What would you do with them first?"]],
        help: {
          learn: "What a child does with magic hands shows what they long for now. Ask who they would show it to.",
          why: "Children answer fastest about things they can do with their own hands.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you show it to?" },
          { when: "If they say they don't know", say: "What would you make appear?" },
          { when: "If they change the subject", say: "That's a good story too. Could magic hands help there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The baby star could not reach the sky."], ["{주인공}'s heart went thump, thump, thump."]],
        ask: [["Have you ever felt shaky when something went wrong?"], ["When was that?"]],
        help: {
          learn: "This shows when a child feels nervous. Young children name the scene, not the feeling.",
          why: "Asking when, not what, lets a child point to a moment they remember.",
        },
        follow: [
          { when: "If they answer right away", say: "Who was with you then?" },
          { when: "If they say they don't know", say: "How about a new place?" },
          { when: "If they change the subject", say: "That's a good story too. Was your heart fast then?" },
        ],
      },
    ],
  },
  /** 마법 숲 / B = `magic-s0B`. ②는 **`other`**(p3) — 48권 중 유일하게 남의 마음을 묻는 권. */
  {
    theme: "magic", background: "마법 숲", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["A silver mist spread through the magic forest."], ["{주인공} gathered stardust between the trees."], ["Then {주인공} shouted, ", { q: "“My hand is a magic hand!”" }]],
        ask: [["Would you like sparkly stardust like that?"], ["What would you do with the stardust?"]],
        help: {
          learn: "What a child does with stardust shows the play they love now. Ask where they would use it.",
          why: "Something they can hold in their hands is the easiest first question.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you share it with?" },
          { when: "If they say they don't know", say: "Would you sprinkle it or keep it?" },
          { when: "If they change the subject", say: "That's a good story too. Would stardust help there?" },
        ],
      },
      {
        n: 2, kind: "other", scene: { page: 3 },
        say: [["The little fairy hung its head low."], ["{주인공} sat down quietly beside the fairy."], ["Then {주인공} said, ", { q: "“You must feel really upset.”" }]],
        ask: [["Have you ever seen a friend look upset?"], ["What did you say to them?"]],
        help: {
          learn: "How a child comforts a friend shows the words they have for feelings. Ask what happened next.",
          why: "A friend's face is easier to talk about than their own heart.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it help your friend?" },
          { when: "If they say they don't know", say: "What would you say today?" },
          { when: "If they change the subject", say: "That's a good story too. Was anyone sad there?" },
        ],
      },
    ],
  },
  /** 마법사 탑 / A = `magic-s1A`. ①의 첫 질문은 **가 보고 싶은 곳** 꼴(아이가 겪기 어려운 곳). */
  {
    theme: "magic", background: "마법사 탑", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} pushed the round door open with a creak."], ["Everything in the tower was flying around."], ["Then {주인공} shouted, ", { q: "“I am the tower wizard!”" }]],
        ask: [["Would you like to visit a wizard tower?"], ["What magic would you do up there?"]],
        help: {
          learn: "The magic a child picks shows what they wish they could do. Ask who the magic would be for.",
          why: "A room full of flying things is easy to picture and easy to answer.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you show the magic to?" },
          { when: "If they say they don't know", say: "Would you make something fly?" },
          { when: "If they change the subject", say: "That's a good story too. Could magic help there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Sparkle dust burst out with every hiccup."], ["Then {주인공} said, ", { q: "“Oh no! The box will get buried!”" }]],
        ask: [["Have you ever worried your favorite thing would break?"], ["How did you keep it safe?"]],
        help: {
          learn: "What a child protects shows what matters most to them. Ask where they keep it now.",
          why: "Worry is easier to tell when it is about a thing, not about themselves.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it stay safe?" },
          { when: "If they say they don't know", say: "What about a toy someone else holds?" },
          { when: "If they change the subject", say: "That's a good story too. Were you worried then?" },
        ],
      },
    ],
  },
  /** 마법사 탑 / B = `magic-s1B`. ①은 역할(마법사가 되는 것)이라 「되고 싶었던 적」 꼴. */
  {
    theme: "magic", background: "마법사 탑", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["Creak! {주인공} pushed open the round door."], ["Things were floating all around the room."], ["Then {주인공} shouted, ", { q: "“I’m a little wizard!”" }]],
        ask: [["Have you ever wanted to be a wizard?"], ["What would you do first?"]],
        help: {
          learn: "What a child does first shows what they long for right now. Ask how they picked it.",
          why: "Being someone else is play that children already know how to do.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you do it for?" },
          { when: "If they say they don't know", say: "Would you make something float?" },
          { when: "If they change the subject", say: "That's a good story too. Would a wizard help there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Dark clouds hid the sun in a blink."], ["Then {주인공} said, ", { q: "“Oh no! The sunlight is hiding!”" }]],
        ask: [["Have you ever been startled when it went dark?"], ["Who did you look for first?"]],
        help: {
          learn: "Who a child looks for in the dark shows who makes them feel safe. Ask what that person said.",
          why: "The dark is a feeling every child has met at least once.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you find them?" },
          { when: "If they say they don't know", say: "How about when the lights go out?" },
          { when: "If they change the subject", say: "That's a good story too. Was it dark there?" },
        ],
      },
    ],
  },
  /** 반짝 연못 / A = `magic-s2A`. ①은 아이가 실제로 가 봤을 곳이라 「가본 적」 꼴. */
  {
    theme: "magic", background: "반짝 연못", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} stood by the bright, still water."], ["Boing! A water drop bounced up and down."], ["Then {주인공} shouted, ", { q: "“The water is so clear and shiny!”" }]],
        ask: [["Have you ever been to a pond like this?"], ["What would you do if you went again?"]],
        help: {
          learn: "A pond they remember shows where a child likes to play. Ask who took them there.",
          why: "Water play is something a child's body remembers well.",
        },
        follow: [
          { when: "If they answer right away", say: "Was the water cold?" },
          { when: "If they say they don't know", say: "What about a puddle after rain?" },
          { when: "If they change the subject", say: "That's a good story too. Was there water there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The water was deep, with no path to step on."], ["{주인공}'s heart went thump, thump, thump."]],
        ask: [["Have you ever been too scared to move?"], ["What did you do then?"]],
        help: {
          learn: "A moment a child froze shows what stops them. What they did next is how they cope.",
          why: "A moment of freezing is easier to tell than the word scared.",
        },
        follow: [
          { when: "If they answer right away", say: "Did someone help you?" },
          { when: "If they say they don't know", say: "How about a high place?" },
          { when: "If they change the subject", say: "That's a good story too. Were you scared then?" },
        ],
      },
    ],
  },
  /** 반짝 연못 / B = `magic-s2B`. */
  {
    theme: "magic", background: "반짝 연못", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} tiptoed to the edge of the water."], ["The morning light rippled like a mirror."], ["Then {주인공} shouted, ", { q: "“The water is a mirror!”" }]],
        ask: [["Have you ever been to a shiny pond?"], ["What would you do at the water?"]],
        help: {
          learn: "What a child does at the water shows the play they are drawn to. Ask who they would bring.",
          why: "Something they can see and touch gets the quickest answer.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you touch the water?" },
          { when: "If they say they don't know", say: "What about a puddle you saw?" },
          { when: "If they change the subject", say: "That's a good story too. Was there water there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Green moss was packed tight in the keyhole."], ["Then {주인공} said, ", { q: "“When will we get it all off?”" }]],
        ask: [["Have you ever felt stuck no matter what?"], ["Who do you ask when that happens?"]],
        help: {
          learn: "Who a child asks for help shows who they trust. Ask what that person did.",
          why: "Being stuck is a feeling children meet with blocks and buttons every day.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it work out?" },
          { when: "If they say they don't know", say: "What about a knot you cannot undo?" },
          { when: "If they change the subject", say: "That's a good story too. Was it hard there?" },
        ],
      },
    ],
  },
  /** 하늘 사탕성 / A = `magic-s3A`. ②는 p8 — 도와주고 기분이 좋았던 쪽. */
  {
    theme: "magic", background: "하늘 사탕성", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} touched the candy castle wall."], ["Then {주인공} shouted, ", { q: "“It smells like strawberries!”" }], ["Laughter floated all the way up to the clouds."]],
        ask: [["Would you like a wall like that?"], ["What flavor would you look for?"]],
        help: {
          learn: "The flavor they look for is the food a child loves most now. Ask who they would share it with.",
          why: "Taste is something a child knows with their whole body.",
        },
        follow: [
          { when: "If they answer right away", say: "Would you lick it or sniff it?" },
          { when: "If they say they don't know", say: "What is your favorite snack?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a sweet smell?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 8 },
        say: [["The jelly bear gobbled it all up in a flash."], ["Then the jelly bear said, ", { q: "“Thanks! Now I feel strong!”" }]],
        ask: [["Have you ever felt good after helping someone?"], ["What did you help with?"]],
        help: {
          learn: "What a child helped with shows what they can already do. Ask how the other person reacted.",
          why: "Helping is a moment a child remembers with pride.",
        },
        follow: [
          { when: "If they answer right away", say: "Who did you help?" },
          { when: "If they say they don't know", say: "What about helping at home?" },
          { when: "If they change the subject", say: "That's a good story too. Did you help there?" },
        ],
      },
    ],
  },
  /** 하늘 사탕성 / B = `magic-s3B`. 랜딩 부록 시연이 여는 권 — 영어 시연도 여기를 연다. */
  {
    theme: "magic", background: "하늘 사탕성", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} poked the sky candy castle wall."], ["Then {주인공} shouted, ", { q: "“This wall smells like strawberries!”" }]],
        ask: [["Would you like a candy castle like that?"], ["What would you do at the castle?"]],
        help: {
          learn: "What a child does at the castle shows what they wish for now. Ask who they would go with.",
          why: "A castle made of candy is easy to picture and fun to answer.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you bring along?" },
          { when: "If they say they don't know", say: "Would you taste it or climb it?" },
          { when: "If they change the subject", say: "That's a good story too. Was it sweet there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The candy wall was shiny and slippery."], ["Then {주인공} said, ", { q: "“Yikes, there’s nothing to hold on to!”" }]],
        ask: [["Is there a place you are scared to climb?"], ["How did you climb it?"]],
        help: {
          learn: "A place a child fears to climb shows where their body feels unsure. Ask what helped them.",
          why: "Climbing is a fear a child can point to with a finger.",
        },
        follow: [
          { when: "If they answer right away", say: "Did someone hold your hand?" },
          { when: "If they say they don't know", say: "How about a tall slide?" },
          { when: "If they change the subject", say: "That's a good story too. Was it high there?" },
        ],
      },
    ],
  },
];
