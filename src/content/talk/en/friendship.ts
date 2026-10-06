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
export const FRIENDSHIP_TALK_EN: readonly TalkBook[] = [
  /** 놀이터 / A = `friendship-s0A`. */
  {
    theme: "friendship", background: "놀이터", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} went down the slide with a whoosh."], ["Then {주인공} shouted, ", { q: "“I’m the playground boss!”" }]],
        ask: [["Have you ever gone down a slide?"], ["What would you try if you went again?"]],
        help: {
          learn: "What a child wants to try again shows the play they love. Ask who they played with.",
          why: "A slide is something almost every child can picture at once.",
        },
        follow: [
          { when: "If they answer right away", say: "Who went down with you?" },
          { when: "If they say they don't know", say: "Would you go fast or slow?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a slide there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The friend hung from the bar by two hands."], ["Then {주인공} shouted, ", { q: "“Hold on just a little longer!”" }]],
        ask: [["Have you ever worried a friend might fall?"], ["What did you say to them?"]],
        help: {
          learn: "What a child shouts in a scary moment shows how they care. Ask if the friend was okay.",
          why: "Worry for someone else is easier to tell than worry for themselves.",
        },
        follow: [
          { when: "If they answer right away", say: "Did your friend hear you?" },
          { when: "If they say they don't know", say: "How about someone climbing high?" },
          { when: "If they change the subject", say: "That's a good story too. Was anyone in trouble there?" },
        ],
      },
    ],
  },
  /** 놀이터 / B = `friendship-s0B`. */
  {
    theme: "friendship", background: "놀이터", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["The swing swayed slowly back and forth."], ["Then {주인공} shouted, ", { q: "“Zoom, let’s go!”" }]],
        ask: [["Have you ever swung gently on a swing?"], ["What would you do on the swing?"]],
        help: {
          learn: "What a child does on a swing shows the play they enjoy most. Ask who pushed them.",
          why: "Swinging is a rhythm a child's body remembers on its own.",
        },
        follow: [
          { when: "If they answer right away", say: "Who pushed you?" },
          { when: "If they say they don't know", say: "Would you swing high or low?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a swing there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The friend hung their head and drooped their shoulders."], ["Then {주인공} asked, ", { q: "“Did I do something wrong?”" }]],
        ask: [["Have you ever felt sorry without knowing the reason?"], ["What did you ask your friend?"]],
        help: {
          learn: "How a child checks on a friend shows how they mend things. Ask what the friend answered.",
          why: "Asking instead of guessing is a skill worth naming out loud.",
        },
        follow: [
          { when: "If they answer right away", say: "What did they say back?" },
          { when: "If they say they don't know", say: "How about a quiet friend?" },
          { when: "If they change the subject", say: "That's a good story too. Was your friend sad there?" },
        ],
      },
    ],
  },
  /** 나무 아지트 / A = `friendship-s1A`. */
  {
    theme: "friendship", background: "나무 아지트", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} climbed the ladder to the tree house."], ["Then {주인공} shouted, ", { q: "“This is my secret base!”" }]],
        ask: [["Have you ever made a secret base?"], ["What would you do in your base?"]],
        help: {
          learn: "What a child does in a base shows the time they want for themselves. Ask who they would call.",
          why: "A place of their own is somewhere a child can describe in detail.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you call over?" },
          { when: "If they say they don't know", say: "Would you put up a flag?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a hiding place?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Sea foam soaked the foot of the sandcastle."], ["Then {주인공} said, ", { q: "“Oh no! The castle will fall!”" }]],
        ask: [["Have you ever worried your tower would fall?"], ["How did you keep it standing?"]],
        help: {
          learn: "How a child protects what they built shows how they solve problems. Ask if it held.",
          why: "Something they stacked themselves is worth protecting to a child.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it stay up?" },
          { when: "If they say they don't know", say: "What about a tower of blocks?" },
          { when: "If they change the subject", say: "That's a good story too. Did something fall there?" },
        ],
      },
    ],
  },
  /** 나무 아지트 / B = `friendship-s1B`. ①은 인용 없이 — 열쇠는 ②가 든다(머리 주석). */
  {
    theme: "friendship", background: "나무 아지트", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["A little shell rolled right up to {주인공}'s feet."], ["Tiny letters were carved on the shell."]],
        ask: [["Have you ever written your own name somewhere?"], ["Whose name would you write on a shell?"]],
        help: {
          learn: "The name a child writes is the person they want close. Ask what they did together.",
          why: "Writing a name is a small way of saying who matters.",
        },
        follow: [
          { when: "If they answer right away", say: "What would you write next to it?" },
          { when: "If they say they don't know", say: "Who would you give the shell to?" },
          { when: "If they change the subject", say: "That's a good story too. Was that friend there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 9 },
        say: [["The child climbed down slowly and carefully."], ["Then {주인공} smiled and asked, ", { q: "“Want to play in our tree house?”" }]],
        ask: [["Have you ever asked someone to play first?"], ["What did your friend say?"]],
        help: {
          learn: "Asking first is a brave step for a child. Ask how they felt before they said it.",
          why: "Naming the moment they went first helps a child do it again.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you play together?" },
          { when: "If they say they don't know", say: "How about a new friend?" },
          { when: "If they change the subject", say: "That's a good story too. Did you ask first there?" },
        ],
      },
    ],
  },
  /** 잔디 운동장 / A = `friendship-s2A`. ②는 p6 — 친구들 앞에서 말하는 쪽. */
  {
    theme: "friendship", background: "잔디 운동장", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["A ball came rolling across the grassy field."], ["Then {주인공} shouted, ", { q: "“I’ll get it!”" }]],
        ask: [["Have you ever kicked a ball with friends?"], ["What game would you play on a field?"]],
        help: {
          learn: "The game a child picks shows the play they are deep in. Ask who they want on their team.",
          why: "Games with a ball are easy for a child to describe by doing.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would be on your team?" },
          { when: "If they say they don't know", say: "Would you kick it or catch it?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a ball there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 6 },
        say: [["The three of them stood in front of the team."], ["Then {주인공} asked, ", { q: "“Can we all play together?”" }]],
        ask: [["Have you ever felt shaky speaking in front of friends?"], ["What did you say?"]],
        help: {
          learn: "What a child managed to say shows the courage they already have. Ask what happened next.",
          why: "Speaking up is easier to talk about than the nerves behind it.",
        },
        follow: [
          { when: "If they answer right away", say: "What did they answer?" },
          { when: "If they say they don't know", say: "How about in front of a class?" },
          { when: "If they change the subject", say: "That's a good story too. Did you speak up there?" },
        ],
      },
    ],
  },
  /** 잔디 운동장 / B = `friendship-s2B`. ①이 p2다 — 소풍 바구니를 찾는 쪽. */
  {
    theme: "friendship", background: "잔디 운동장", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["Bread and fruit were piled inside a little basket."], ["Then {주인공} shouted, ", { q: "“It’s our class picnic basket!”" }]],
        ask: [["Have you ever packed a picnic basket?"], ["What would you put in the basket?"]],
        help: {
          learn: "What a child packs is the snack they love most. Ask who they would share it with.",
          why: "Food is something a child can name without thinking twice.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you share it with?" },
          { when: "If they say they don't know", say: "Would you bring a drink too?" },
          { when: "If they change the subject", say: "That's a good story too. Was there food there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["There were no snacks left for the last friend."], ["Then {주인공} said, ", { q: "“It’s only a picnic if we eat together!”" }]],
        ask: [["Have you ever been sad you had too little to share?"], ["How did you share it?"]],
        help: {
          learn: "How a child splits something small shows their sense of fairness. Ask how it turned out.",
          why: "Sharing too little is a problem children meet at every snack time.",
        },
        follow: [
          { when: "If they answer right away", say: "Was everyone okay?" },
          { when: "If they say they don't know", say: "What about one last cookie?" },
          { when: "If they change the subject", say: "That's a good story too. Did you share there?" },
        ],
      },
    ],
  },
  /** 소풍 언덕 / A = `friendship-s3A`. */
  {
    theme: "friendship", background: "소풍 언덕", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} let go of the balloon string gently."], ["Then {주인공} shouted, ", { q: "“Wow, it’s going so high!”" }]],
        ask: [["Have you ever let a balloon fly away?"], ["What would you do with a balloon?"]],
        help: {
          learn: "What a child does with a balloon shows the play they want now. Ask how it felt to let go.",
          why: "Letting go of a string is a moment a child remembers clearly.",
        },
        follow: [
          { when: "If they answer right away", say: "Where did it go?" },
          { when: "If they say they don't know", say: "Would you hold it or let it fly?" },
          { when: "If they change the subject", say: "That's a good story too. Was there a balloon there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The hurt bird tumbled down the hill to get away."], ["Then {주인공} said, ", { q: "“Let’s follow, quick!”" }]],
        ask: [["Have you ever hurried to catch up with someone?"], ["What were you following?"]],
        help: {
          learn: "What a child chases shows what they will not let go of. Ask if they caught up.",
          why: "Chasing is a feeling a child knows from every game of tag.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you catch up?" },
          { when: "If they say they don't know", say: "How about following a pet?" },
          { when: "If they change the subject", say: "That's a good story too. Were you in a hurry?" },
        ],
      },
    ],
  },
  /** 소풍 언덕 / B = `friendship-s3B`. */
  {
    theme: "friendship", background: "소풍 언덕", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["A colorful picnic blanket lay open on the hill."], ["Then {주인공} shouted, ", { q: "“The smell of grass tickles my nose!”" }]],
        ask: [["Have you ever played on a picnic blanket?"], ["What would you do on the blanket?"]],
        help: {
          learn: "What a child does on a blanket shows the outing they wish for. Ask who they would sit with.",
          why: "An outdoor picnic is a scene most children can picture at once.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would sit with you?" },
          { when: "If they say they don't know", say: "Would you eat or lie down?" },
          { when: "If they change the subject", say: "That's a good story too. Were you outside there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The name tag slipped away down the hill."], ["Then {주인공} said, ", { q: "“Oh no! We can’t find the owner without it!”" }]],
        ask: [["Have you ever lost something right out of your hands?"], ["How did you find it again?"]],
        help: {
          learn: "How a child searches shows how they handle loss. Ask who searched with them.",
          why: "Losing something is a small grief a child can tell in order.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you find it?" },
          { when: "If they say they don't know", say: "What about a dropped glove?" },
          { when: "If they change the subject", say: "That's a good story too. Did you lose something there?" },
        ],
      },
    ],
  },
];
