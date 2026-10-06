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
export const GROWTH_TALK_EN: readonly TalkBook[] = [
  /** 도서관 / A = `growth-s0A`. ①이 p2다 — 큼직한 이야기책을 드는 쪽. */
  {
    theme: "growth", background: "도서관", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["{주인공} lifted the big storybook with both hands."], ["Then {주인공} said, ", { q: "“How many sleeps until I read it all?”" }]],
        ask: [["Have you ever read a really big book?"], ["What would you look for inside it?"]],
        help: {
          learn: "What a child looks for in a book shows what they want to know. Ask which stories they like.",
          why: "A book they can hold makes the question real and easy.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would read it with you?" },
          { when: "If they say they don't know", say: "Would you look at pictures first?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a book there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The words looked more and more packed together."], ["Then {주인공} said, ", { q: "“We still have half left" }, "...”"]],
        ask: [["Have you ever worried you had too much to do?"], ["What were you doing then?"]],
        help: {
          learn: "What a child was in the middle of shows what feels heavy to them. Ask what helped them go on.",
          why: "Too much to do is easier to tell as a task than as a feeling.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you finish it?" },
          { when: "If they say they don't know", say: "How about a big pile of toys?" },
          { when: "If they change the subject", say: "That's a good story too. Was it a lot there?" },
        ],
      },
    ],
  },
  /** 도서관 / B = `growth-s0B`. ①이 p2다 — 새하얀 공책이 나오는 쪽. */
  {
    theme: "growth", background: "도서관", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["A snowy white notebook had not one word inside."], ["Then {주인공} said, ", { q: "“Should I write my story here?”" }]],
        ask: [["Have you ever been given a brand new notebook?"], ["What story would you write in it?"]],
        help: {
          learn: "The story a child would write is what sits in their heart. Ask who they would read it to.",
          why: "An empty page invites a child to put themselves on it.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you read it to?" },
          { when: "If they say they don't know", say: "Would you write or draw first?" },
          { when: "If they change the subject", say: "That's a good story too. Could you write that down?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The pencil would not move at all."], ["Then {주인공} said, ", { q: "“I don’t know. Not one bit!”" }]],
        ask: [["Have you ever felt stuck with no idea?"], ["Who did you tell about it?"]],
        help: {
          learn: "Who a child turns to when stuck shows who unblocks them. Ask what that person said.",
          why: "Having no ideas feels like failing, so naming it helps a child relax.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it help?" },
          { when: "If they say they don't know", say: "How about a hard drawing?" },
          { when: "If they change the subject", say: "That's a good story too. Was it hard there?" },
        ],
      },
    ],
  },
  /** 작은 무대 / A = `growth-s1A`. ①은 겪기 어려운 곳이라 「Would you like to …?」 꼴. */
  {
    theme: "growth", background: "작은 무대", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["The little stage lights turned on."], ["Then {주인공} shouted, ", { q: "“Today, I’m going to sing!”" }]],
        ask: [["Would you like to stand on a stage?"], ["What song would you sing up there?"]],
        help: {
          learn: "The song a child picks is what they love most right now. Ask who they want watching.",
          why: "A stage lets a child say out loud what they are proud of.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you want watching?" },
          { when: "If they say they don't know", say: "Would you sing or dance?" },
          { when: "If they change the subject", say: "That's a good story too. Did you perform there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["{주인공}'s mouth moved with no sound coming out."], ["Then {주인공} said, ", { q: "“Huh? All the words are gone!”" }]],
        ask: [["Have you ever felt shaky in front of people?"], ["Who were you standing in front of?"]],
        help: {
          learn: "Who a child stands in front of shows where the nerves come from. Ask what calmed them.",
          why: "Naming the audience makes a vague fear small enough to hold.",
        },
        follow: [
          { when: "If they answer right away", say: "What happened next?" },
          { when: "If they say they don't know", say: "How about in front of grown-ups?" },
          { when: "If they change the subject", say: "That's a good story too. Were you nervous there?" },
        ],
      },
    ],
  },
  /** 작은 무대 / B = `growth-s1B`. ①은 상상(빛 동그라미)이라 「Would you like …?」 유지. */
  {
    theme: "growth", background: "작은 무대", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["A round light sparkled in the middle of the stage."], ["Then {주인공} shouted, ", { q: "“A shiny yellow circle of light!”" }]],
        ask: [["Would you like a circle of light like that?"], ["What would you do on top of it?"]],
        help: {
          learn: "What a child does in the spotlight shows the play they want to try. Ask if they want company.",
          why: "A bright circle marks a place where a child can be the center.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would watch you?" },
          { when: "If they say they don't know", say: "Would you dance or spin?" },
          { when: "If they change the subject", say: "That's a good story too. Was it bright there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["{주인공}'s feet got all tangled up."], ["Then {주인공} said, ", { q: "“Whoa! The stage is spinning round and round!”" }]],
        ask: [["Have you ever been scared you might fall?"], ["What did you grab onto?"]],
        help: {
          learn: "What a child grabs shows what they trust to hold them. Ask if someone was nearby.",
          why: "Losing balance is a fear a child can act out with their body.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you stay up?" },
          { when: "If they say they don't know", say: "How about on a wobbly step?" },
          { when: "If they change the subject", say: "That's a good story too. Did you wobble there?" },
        ],
      },
    ],
  },
  /** 미술 교실 / A = `growth-s2A`. p2의 「Why …」 대사는 쓰지 않았다(머리 주석). */
  {
    theme: "growth", background: "미술 교실", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["One lump of clay stood out on the table."], ["Then {주인공} shouted, ", { q: "“Let’s make a doll!”" }]],
        ask: [["Have you ever squished clay in your hands?"], ["What would you make with it?"]],
        help: {
          learn: "What a child makes with clay is the picture in their head. Ask where they would keep it.",
          why: "Clay answers back to a child's hands, so the words come easily.",
        },
        follow: [
          { when: "If they answer right away", say: "What color would it be?" },
          { when: "If they say they don't know", say: "Would you roll it or squash it?" },
          { when: "If they change the subject", say: "That's a good story too. Did you make something there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The clay arm fell off, and the leg rolled away."], ["Then {주인공} said, ", { q: "“Stick it on, and it falls off!”" }]],
        ask: [["Have you ever been upset when something kept failing?"], ["What kept going wrong?"]],
        help: {
          learn: "What keeps failing shows where a child is pushing themselves. Ask if they tried again.",
          why: "A task that will not work is easier to tell than the frustration itself.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it work in the end?" },
          { when: "If they say they don't know", say: "How about a tower that keeps falling?" },
          { when: "If they change the subject", say: "That's a good story too. Was it tricky there?" },
        ],
      },
    ],
  },
  /** 미술 교실 / B = `growth-s2B`. */
  {
    theme: "growth", background: "미술 교실", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["A snow-white sheet of paper waited on the desk."], ["Then {주인공} shouted, ", { q: "“Let’s paint a picture together!”" }]],
        ask: [["Have you ever drawn on a blank white page?"], ["What would you draw on it?"]],
        help: {
          learn: "What a child draws is what they picture most often. Ask what colors they would use.",
          why: "A blank page is an invitation a child answers without hesitating.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you show it to?" },
          { when: "If they say they don't know", say: "Would you draw big or small?" },
          { when: "If they change the subject", say: "That's a good story too. Could you draw that?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Water poured over the paper and the colors ran."], ["Then {주인공} said, ", { q: "“My picture! It’s all smudged!”" }]],
        ask: [["Have you ever wanted to cry when your work got ruined?"], ["Who was beside you then?"]],
        help: {
          learn: "Who stays beside a child when something breaks is who comforts them. Ask what they did next.",
          why: "Ruined work is a loss a child feels in their whole body.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you make it again?" },
          { when: "If they say they don't know", say: "How about a torn page?" },
          { when: "If they change the subject", say: "That's a good story too. Did something break there?" },
        ],
      },
    ],
  },
  /** 자전거 동산 / A = `growth-s3A`. ①이 p2다. */
  {
    theme: "growth", background: "자전거 동산", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["{주인공} gave the bike bell a ring, ding-ding."], ["Then {주인공} said, ", { q: "“Oh? You don’t have training wheels!”" }]],
        ask: [["Have you ever ridden a two-wheel bike?"], ["Where would you ride it to?"]],
        help: {
          learn: "Where a child would ride shows the place they want to reach. Ask if they have fallen before.",
          why: "A bike is a first taste of going somewhere on their own.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would ride with you?" },
          { when: "If they say they don't know", say: "Would you ring the bell?" },
          { when: "If they change the subject", say: "That's a good story too. Did you ride there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The hand holding the saddle had let go."], ["Then {주인공} said, ", { q: "“Whoa, I can’t do it alone!”" }]],
        ask: [["Have you ever been scared to do something alone?"], ["What did you try by yourself?"]],
        help: {
          learn: "What a child tried alone shows where they are growing. Ask how it felt afterward.",
          why: "Doing it alone is the exact edge where a child is stretching.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you manage it?" },
          { when: "If they say they don't know", say: "How about sleeping alone?" },
          { when: "If they change the subject", say: "That's a good story too. Were you alone there?" },
        ],
      },
    ],
  },
  /** 자전거 동산 / B = `growth-s3B`. ①이 p2다. */
  {
    theme: "growth", background: "자전거 동산", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["A tall tree stood at the very top of the hill."], ["Then {주인공} said, ", { q: "“Can I get all the way up there?”" }]],
        ask: [["Have you ever climbed to the top of a hill?"], ["What would you look for from up there?"]],
        help: {
          learn: "What a child wants to see from the top is the view they are after. Ask if it was hard.",
          why: "A top they can see from below makes the goal easy to name.",
        },
        follow: [
          { when: "If they answer right away", say: "Who climbed with you?" },
          { when: "If they say they don't know", say: "Would you walk or ride up?" },
          { when: "If they change the subject", say: "That's a good story too. Was it high there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["{주인공} slid off the bike, all worn out."], ["Then {주인공} said, ", { q: "“My legs have no strength left.”" }]],
        ask: [["Have you ever sat down because you ran out of energy?"], ["When did you get that tired?"]],
        help: {
          learn: "When a child runs out of energy shows how far they push. Ask what got them moving again.",
          why: "Tiredness is a feeling a child can point to in their legs.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you get up again?" },
          { when: "If they say they don't know", say: "How about a long walk?" },
          { when: "If they change the subject", say: "That's a good story too. Were you tired there?" },
        ],
      },
    ],
  },
];
