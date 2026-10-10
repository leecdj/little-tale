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
 * 🔴 **규칙 E (2026-10-11)** — 성장 = «넘어져도 다시 하는 힘». 한국어판과 같은 쪽·같은 뼈대: 카드 1 = 지난 경험(`Have you ever …?`),
 *    카드 2 = 앞으로(`Would you like to …?`). 인용은 그 책 영어 본문에서 글자 그대로 가져왔다(위 주석).
 */
export const GROWTH_TALK_EN: readonly TalkBook[] = [
  /** 도서관 / A = `growth-s0A`. */
  {
    theme: "growth", background: "도서관", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 7 },
        say: [["The book was so long that {주인공} got sleepy."], ["Then {주인공} said, ", { q: "“We still have half left... should we give up?”" }]],
        ask: [["Have you ever wanted to quit in the middle?"], ["Did you keep going to the end?"]],
        help: {
          learn: "This shows how your child feels when things get hard, and what they do.",
          why: "The hero says out loud they want to quit, so children share honestly too.",
        },
        follow: [
          { when: "If they answer right away", say: "How did it feel to finish?" },
          { when: "If they say they don't know", say: "Ever wanted to quit a puzzle?" },
          { when: "If they change the subject", say: "That's a good story too. Who helped you then?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} read one page at a time to the end."], ["Then {주인공} shouted, ", { q: "“I read it all! The real end!”" }]],
        ask: [["Is there something you want to finish all the way?"], ["What would you like to try?"]],
        help: {
          learn: "This shows a challenge your child wants to see through right now.",
          why: "Finishing by going bit by bit shows the power of trying again.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to do it bit by bit?" },
          { when: "If they say they don't know", say: "How about reading a long picture book?" },
          { when: "If they change the subject", say: "That's a good story too. What makes you want to try?" },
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
        say: [["{주인공}’s mind went blank and the pencil stopped."], ["Then {주인공} said, ", { q: "“I don’t know. Not one bit!”" }]],
        ask: [["Have you ever felt stuck and upset?"], ["What did you do?"]],
        help: {
          learn: "This shows how your child feels when stuck, and what they do next.",
          why: "Seeing the hero stuck and upset helps children share similar moments.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it work when you tried again?" },
          { when: "If they say they don't know", say: "Ever got stuck writing letters?" },
          { when: "If they change the subject", say: "That's a good story too. Who helps when you're stuck?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["Line by line, the notebook became a storybook."], ["Then {주인공} shouted, ", { q: "“Wow! It’s my very own storybook!”" }]],
        ask: [["Would you like to try again even when stuck?"], ["What would you try again?"]],
        help: {
          learn: "This shows whether your child is ready to try again after feeling stuck.",
          why: "Writing one line at a time to finish the book shows the power of trying again.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to try it one line at a time?" },
          { when: "If they say they don't know", say: "Want to make your own storybook?" },
          { when: "If they change the subject", say: "That's a good story too. How does it work?" },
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
        say: [["The bright lights made the words disappear."], ["Then {주인공} said, ", { q: "“Huh? All the words are gone!”" }]],
        ask: [["Have you ever been too nervous to do it right?"], ["What did you do next?"]],
        help: {
          learn: "This shows how your child copes when nerves get in the way.",
          why: "Forgetting the words on stage helps children talk about nervous moments.",
        },
        follow: [
          { when: "If they answer right away", say: "How was it when you tried again?" },
          { when: "If they say they don't know", say: "Ever felt nervous at show and tell?" },
          { when: "If they change the subject", say: "That's a good story too. When do you feel most nervous?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} took a breath and sang again."], ["Then {주인공} said, ", { q: "“Wait! I’m singing right now!”" }]],
        ask: [["Would you like to try again, even if you feel nervous?"], ["Where would you try it?"]],
        help: {
          learn: "This shows whether your child wants to try a nerve-racking thing again.",
          why: "Catching a breath and singing again shows the power of trying again.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to practice at home first?" },
          { when: "If they say they don't know", say: "How about singing for the family?" },
          { when: "If they change the subject", say: "That's a good story too. What songs do you like?" },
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
        say: [["{주인공}’s feet got all tangled up."], ["Then {주인공} cried, ", { q: "“Whoa! The stage is spinning round and round!”" }]],
        ask: [["Have you ever fallen down while trying something?"], ["Did you try again?"]],
        help: {
          learn: "This shows how your child handles a tumble and whether they try again.",
          why: "Wobbly, tangled feet are familiar, so children connect it to their own day.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it go better next time?" },
          { when: "If they say they don't know", say: "Ever fallen while running?" },
          { when: "If they change the subject", say: "That's a good story too. Who helps you up?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["This time, hands and feet matched the beat."], ["Then {주인공} cheered, ", { q: "“I danced all the way to the end!”" }]],
        ask: [["Is there something you would like to practice and try again?"], ["What would you practice?"]],
        help: {
          learn: "This shows what your child wants to practice and get better at.",
          why: "Counting beats and dancing again to the end shows the power of practice.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to practice a little every day?" },
          { when: "If they say they don't know", say: "How about jump rope?" },
          { when: "If they change the subject", say: "That's a good story too. Who is good at it?" },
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
        say: [["The clay arm kept falling off."], ["Then {주인공} said, ", { q: "“Stick it on, and it falls off!”" }]],
        ask: [["Have you ever been upset when something kept failing?"], ["What did you do?"]],
        help: {
          learn: "This shows how your child feels when things keep going wrong.",
          why: "Watching the clay arm fall again and again helps children share frustrations.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it work in the end?" },
          { when: "If they say they don't know", say: "Ever had blocks keep falling down?" },
          { when: "If they change the subject", say: "That's a good story too. What do you do when upset?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["They tried a new way, and the doll stood tall."], ["Then {주인공} said, ", { q: "“I made it. I did it!”" }]],
        ask: [["Would you like to keep trying even when it fails?"], ["What would you make again?"]],
        help: {
          learn: "This shows whether your child is willing to try again after failing.",
          why: "Changing the way and trying until the doll stands shows real grit.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to play with clay together?" },
          { when: "If they say they don't know", say: "How about building the block tower again?" },
          { when: "If they change the subject", say: "That's a good story too. How do you make it?" },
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
        say: [["Water spilled and smudged the whole picture."], ["Then {주인공} cried, ", { q: "“My picture! It’s all smudged!”" }]],
        ask: [["Have you ever been sad because you messed up?"], ["What did you do next?"]],
        help: {
          learn: "This shows how your child feels and acts after a mistake.",
          why: "A ruined picture is easy to relate to, so children open up about mistakes.",
        },
        follow: [
          { when: "If they answer right away", say: "How did it go when you tried again?" },
          { when: "If they say they don't know", say: "Ever spilled paint on a drawing?" },
          { when: "If they change the subject", say: "That's a good story too. Who cheered you up?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} painted again and finished it."], ["Then {주인공} cheered, ", { q: "“I painted it! I really, truly painted it!”" }]],
        ask: [["Would you like to draw again even after a mess?"], ["What would you draw?"]],
        help: {
          learn: "This shows whether your child can start fresh after a mistake.",
          why: "Finishing the picture after the spill shows the power of trying again.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to draw together now?" },
          { when: "If they say they don't know", say: "How about drawing your family?" },
          { when: "If they change the subject", say: "That's a good story too. What's your favorite color?" },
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
        say: [["The hand holding the saddle let go."], ["Then {주인공} cried, ", { q: "“Whoa, I can’t do it alone!”" }]],
        ask: [["Have you ever been scared of falling?"], ["Did you try again anyway?"]],
        help: {
          learn: "This shows how your child handles fear and whether they keep trying.",
          why: "Wobbling alone on the bike helps children recall scary but brave moments.",
        },
        follow: [
          { when: "If they answer right away", say: "How was it when you tried again?" },
          { when: "If they say they don't know", say: "What about your first scooter ride?" },
          { when: "If they change the subject", say: "That's a good story too. Does falling hurt a lot?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} rode all the way without stopping."], ["Then {주인공} shouted, ", { q: "“I did it! I rode all by myself!”" }]],
        ask: [["Is there something you would like to do all by yourself?"], ["What would you like to do?"]],
        help: {
          learn: "This shows what your child wants to manage on their own.",
          why: "Pedaling on after almost falling shows the power of trying again.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to practice this weekend?" },
          { when: "If they say they don't know", say: "How about a two-wheel bike?" },
          { when: "If they change the subject", say: "That's a good story too. What makes you want to try?" },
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
        say: [["{주인공}’s legs ran out of strength."], ["Then {주인공} said, ", { q: "“I guess this is it.”" }]],
        ask: [["Have you ever stopped because you were too tired?"], ["Did you try again?"]],
        help: {
          learn: "This shows how your child responds when they feel worn out.",
          why: "Seeing the hero stop to rest helps children talk about feeling tired.",
        },
        follow: [
          { when: "If they answer right away", say: "Could you do it when you tried again?" },
          { when: "If they say they don't know", say: "What about climbing lots of stairs?" },
          { when: "If they change the subject", say: "That's a good story too. What helps when it's hard?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["{주인공} pedaled one turn at a time to the top."], ["Then {주인공} shouted, ", { q: "“The top! I made it all the way up!”" }]],
        ask: [["Would you like to try again, little by little?"], ["What would you try?"]],
        help: {
          learn: "This shows whether your child will break a hard task into small steps.",
          why: "Reaching the top one turn at a time shows the power of trying again.",
        },
        follow: [
          { when: "If they answer right away", say: "Want to take just one step today?" },
          { when: "If they say they don't know", say: "How about climbing to a hilltop?" },
          { when: "If they change the subject", say: "That's a good story too. What's at the top?" },
        ],
      },
    ],
  },
];
