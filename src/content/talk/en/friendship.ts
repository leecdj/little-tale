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
 * 🔴 **규칙 E (2026-10-11)** — 우정 = «먼저 나눠 주는 마음». 한국어판과 같은 쪽·같은 뼈대: 카드 1 = 지난 경험(`Have you ever …?`),
 *    카드 2 = 앞으로(`Would you like to …?`). 인용은 그 책 영어 본문에서 글자 그대로 가져왔다(위 주석).
 */
export const FRIENDSHIP_TALK_EN: readonly TalkBook[] = [
  /** 놀이터 / A = `friendship-s0A`. */
  {
    theme: "friendship", background: "놀이터", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 4 },
        say: [["A friend was crying all alone."], ["{주인공} stayed right there."], ["Then {주인공} said, ", { q: "“I won’t go.”" }]],
        ask: [["Have you ever stayed next to a lonely friend?"], ["How did your friend feel?"]],
        help: {
          learn: "This shows whether your child has reached out to a lonely friend.",
          why: "The hero stays instead of walking away, so children recall similar moments.",
        },
        follow: [
          { when: "If they answer right away", say: "How did you feel staying?" },
          { when: "If they say they don't know", say: "Seen someone alone at the playground?" },
          { when: "If they change the subject", say: "That's a good story too. Do you still play together?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["The two of them became friends at last."], ["Then {주인공} said, ", { q: "“Tomorrow let’s ride the seesaw together!”" }]],
        ask: [["Would you like to ask someone to play first?"], ["Who would you ask?"]],
        help: {
          learn: "This shows whether there is a friend your child wants to approach first.",
          why: "Reaching out first made a new friend, so children want to try it too.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to try it tomorrow?" },
          { when: "If they say they don't know", say: "Is someone in your class often alone?" },
          { when: "If they change the subject", say: "That's a good story too. What would you play?" },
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
        say: [["The friend was sad about not getting to swing."], ["Then {주인공} said, ", { q: "“Oh, I see. Thank you for telling me.”" }]],
        ask: [["Have you ever listened to a friend's feelings?"], ["What did your friend say?"]],
        help: {
          learn: "This shows whether your child has listened to a friend all the way through.",
          why: "The hero waits and finally hears the truth, so children recall listening too.",
        },
        follow: [
          { when: "If they answer right away", say: "Was your friend glad you listened?" },
          { when: "If they say they don't know", say: "Have you seen a friend look upset?" },
          { when: "If they change the subject", say: "That's a good story too. Who do you tell things to?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} gave the swing a gentle push."], ["Then the friend shouted, ", { q: "“Flying, flying!”" }]],
        ask: [["Would you like to let a friend go first?"], ["What would you let them have?"]],
        help: {
          learn: "This shows what your child is ready to share or give up for a friend.",
          why: "Pushing the swing made the friend smile, showing the joy of sharing first.",
        },
        follow: [
          { when: "If they answer right away", say: "What might your friend say?" },
          { when: "If they say they don't know", say: "How about turns on the swing?" },
          { when: "If they change the subject", say: "That's a good story too. What do you like about it?" },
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
        say: [["A wave rushed at the sandcastle."], ["{주인공} saved it without knowing whose it was."], ["Then {주인공} cheered, ", { q: "“Phew, we saved it!”" }]],
        ask: [["Have you ever protected a friend's things?"], ["What did you protect?"]],
        help: {
          learn: "This shows whether your child cares about other people's things too.",
          why: "The hero saves a stranger's sandcastle, so children recall similar moments.",
        },
        follow: [
          { when: "If they answer right away", say: "What did your friend say?" },
          { when: "If they say they don't know", say: "Have you kept a sibling's blocks safe?" },
          { when: "If they change the subject", say: "That's a good story too. Has someone protected yours?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The sandcastle’s owner came running."], ["Then {주인공} asked, ", { q: "“Want to build more together?”" }]],
        ask: [["Would you like to ask a friend to join you?"], ["Who would you ask?"]],
        help: {
          learn: "This shows who your child wants to play with, and what.",
          why: "Inviting someone new at the end shows a simple way to reach out first.",
        },
        follow: [
          { when: "If they answer right away", say: "What's good about doing it together?" },
          { when: "If they say they don't know", say: "Who would you build sandcastles with?" },
          { when: "If they change the subject", say: "That's a good story too. How do you play it?" },
        ],
      },
    ],
  },
  /** 나무 아지트 / B = `friendship-s1B`. */
  {
    theme: "friendship", background: "나무 아지트", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 3 },
        say: [["One chair in the tree house was empty."], ["{주인공} went looking for the hidden friend."]],
        ask: [["Have you ever invited a friend who was alone?"], ["What did they say?"]],
        help: {
          learn: "This shows whether your child has reached out to someone left out.",
          why: "The hero searches for the missing friend, so children recall inviting someone.",
        },
        follow: [
          { when: "If they answer right away", say: "Were they happy you asked?" },
          { when: "If they say they don't know", say: "Is anyone alone at school?" },
          { when: "If they change the subject", say: "That's a good story too. What did you play?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The hidden child climbed down slowly."], ["Then {주인공} asked, ", { q: "“Want to play in our tree house?”" }]],
        ask: [["Would you like to share your space with a friend?"], ["Who would you share with?"]],
        help: {
          learn: "This shows who your child would share their space or games with.",
          why: "Giving the empty seat to a new friend shows what sharing first looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to invite them over?" },
          { when: "If they say they don't know", say: "What would you do in your room together?" },
          { when: "If they change the subject", say: "That's a good story too. What is that friend like?" },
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
        say: [["The friend was always picked last."], ["Then {주인공} said, ", { q: "“It’s okay. I’ll go with you!”" }]],
        ask: [["Have you ever reached out to a friend first?"], ["How did your friend feel?"]],
        help: {
          learn: "This shows whether your child has reached out to a friend who was left out.",
          why: "Standing beside the friend picked last helps children recall reaching out.",
        },
        follow: [
          { when: "If they answer right away", say: "How did reaching out feel?" },
          { when: "If they say they don't know", say: "Seen a friend left out of a game?" },
          { when: "If they change the subject", say: "That's a good story too. Have you felt left out?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The friend kicked the ball with a big boom."], ["Then the friend said, ", { q: "“I can do it too!”" }]],
        ask: [["Would you like to give a friend the first turn?"], ["Who would you give it to?"]],
        help: {
          learn: "This shows whether your child can give up a turn, and for whom.",
          why: "The friend shines after getting the first turn, showing the joy of giving.",
        },
        follow: [
          { when: "If they answer right away", say: "What might your friend say?" },
          { when: "If they say they don't know", say: "How about turns on the slide?" },
          { when: "If they change the subject", say: "That's a good story too. What would you play together?" },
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
        say: [["There was one snack too few."], ["The friend at the back turned away quietly."], ["Then {주인공} called, ", { q: "“It’s only a picnic if we eat together!”" }]],
        ask: [["Have you ever shared a snack with a friend?"], ["What did you share?"]],
        help: {
          learn: "This shows your child's experience of sharing food and how it felt.",
          why: "Calling back the friend when snacks run short helps children recall sharing.",
        },
        follow: [
          { when: "If they answer right away", say: "How did sharing feel?" },
          { when: "If they say they don't know", say: "What if there's one cookie left?" },
          { when: "If they change the subject", say: "That's a good story too. What's your favorite snack?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["Everyone got a snack in the end."], ["Then {주인공} cheered, ", { q: "“Sharing all together tastes even better!”" }]],
        ask: [["Would you like to share something you love?"], ["Who would you share it with?"]],
        help: {
          learn: "This shows whether your child is willing to share even favorite things.",
          why: "Snacks taste better shared, which shows the joy of sharing first.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to share a snack tomorrow?" },
          { when: "If they say they don't know", say: "How about sharing with your sibling?" },
          { when: "If they change the subject", say: "That's a good story too. What do you love most?" },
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
        say: [["A little bird had hurt its wing."], ["Then {주인공} said, ", { q: "“I’ll help you for sure!”" }]],
        ask: [["Have you ever helped a friend who was hurt?"], ["How did you help?"]],
        help: {
          learn: "This shows how your child acts when a friend gets hurt.",
          why: "The hero offers to help the hurt bird, so children recall helping someone.",
        },
        follow: [
          { when: "If they answer right away", say: "How did you feel after?" },
          { when: "If they say they don't know", say: "What if a friend falls down?" },
          { when: "If they change the subject", say: "That's a good story too. Who helps you?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 8 },
        say: [["{주인공} spread the picnic blanket for the bird."], ["Then {주인공} said, ", { q: "“Let’s rest here.”" }]],
        ask: [["Would you like to share something you treasure?"], ["What would you lend?"]],
        help: {
          learn: "This shows whether your child would give a favorite thing to someone in need.",
          why: "Giving up the picnic blanket for the bird shows what sharing first looks like.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you lend it to?" },
          { when: "If they say they don't know", say: "Could you lend a stuffed animal?" },
          { when: "If they change the subject", say: "That's a good story too. What makes it special?" },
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
        say: [["Someone had left a lunchbox behind."], ["Then {주인공} said, ", { q: "“We have to find the owner!”" }]],
        ask: [["Have you ever found something someone lost?"], ["Whose was it?"]],
        help: {
          learn: "This shows whether your child helps others as if it were their own problem.",
          why: "Keeping the lost lunchbox safe helps children recall finding lost things.",
        },
        follow: [
          { when: "If they answer right away", say: "What did they say?" },
          { when: "If they say they don't know", say: "What if you found a friend's glove?" },
          { when: "If they change the subject", say: "That's a good story too. Have you lost something?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 10 },
        say: [["They found the lunchbox owner at last."], ["Then the friend said, ", { q: "“You even kept my lunchbox safe!”" }]],
        ask: [["Would you like to help a friend first?"], ["How would you help?"]],
        help: {
          learn: "This shows who your child wants to help, and how.",
          why: "The friend smiles because the hero kept watch, showing the joy of helping first.",
        },
        follow: [
          { when: "If they answer right away", say: "Who could you help tomorrow?" },
          { when: "If they say they don't know", say: "How about helping clean up?" },
          { when: "If they change the subject", say: "That's a good story too. What is that friend like?" },
        ],
      },
    ],
  },
];
