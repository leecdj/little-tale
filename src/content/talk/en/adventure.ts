import type { TalkBook } from "../../../lib/talk/talkTypes.ts";
/**
 * Adventure — 8 books, English. 규칙·주의는 `./magic.ts` 머리 주석(§13.7)과 같다.
 *
 * 🔴 이 테마의 함정 — **「Are you scared?」가 세 권에 그대로 있다**(숲속 산책길/A · 시냇가/A ·
 *    초록 언덕/B). 조력자가 묻는 흔한 말이라 **권을 특정하는 열쇠가 못 된다** — 인용으로 쓰면
 *    `resolveTalkBook`이 후보를 좁히지 못한다. 권마다 **그 책에만 있는 줄**에서 뽑았다
 *    (「A bear!」 · 「Wow, the water is clapping its hands!」 · 「Yeah… but we have to save it.」).
 *
 * 🔴 한국어 규칙 C의 영어 짝 — **비유는 ①에 남고 ②는 실물을 묻는다.** 「the water is clapping
 *    its hands」는 ①에 그대로 두고, 질문은 「박수 치는 물」이 아니라 **시냇가**를 묻는다.
 */
export const ADVENTURE_TALK_EN: readonly TalkBook[] = [
  /** 숲속 산책길 / A = `adventure-s0A`. ①은 역할놀이(보물 찾기 대장). */
  {
    theme: "adventure", background: "숲속 산책길", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} tossed two big handfuls of leaves high."], ["Then {주인공} shouted, ", { q: "“I’m the treasure hunting boss!”" }]],
        ask: [["Would you like to be a treasure hunting boss?"], ["What would you look for first?"]],
        help: {
          learn: "What a child hunts for shows what they long for now. Ask where they would search.",
          why: "Being the boss of a hunt is a role children step into easily.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you show the treasure to?" },
          { when: "If they say they don't know", say: "Where would treasure hide?" },
          { when: "If they change the subject", say: "That's a good story too. Was there treasure there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["A big bear was fast asleep under the tree."], ["Then {주인공} whispered, ", { q: "“A bear!”" }]],
        ask: [["Have you ever said out loud that you were scared?"], ["Who did you tell?"]],
        help: {
          learn: "Saying scared out loud is a big step for a child. Ask what the other person said back.",
          why: "A child who can name fear can also ask for help.",
        },
        follow: [
          { when: "If they answer right away", say: "What did they say?" },
          { when: "If they say they don't know", say: "How about a dark night?" },
          { when: "If they change the subject", say: "That's a good story too. Were you scared then?" },
        ],
      },
    ],
  },
  /** 숲속 산책길 / B = `adventure-s0B`. */
  {
    theme: "adventure", background: "숲속 산책길", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} threw two big handfuls of fluffy leaves."], ["Then {주인공} shouted, ", { q: "“It’s leaf snow!”" }]],
        ask: [["Have you ever thrown leaves with both hands?"], ["What would you do with the leaves?"]],
        help: {
          learn: "What a child does with leaves shows the play they are deep in. Ask where they played.",
          why: "Play they do with their whole body comes back to them quickly.",
        },
        follow: [
          { when: "If they answer right away", say: "Who played with you?" },
          { when: "If they say they don't know", say: "Would you throw them or jump in?" },
          { when: "If they change the subject", say: "That's a good story too. Were there leaves there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 6 },
        say: [["Rumble, rumble! Dark clouds rolled closer."], ["Then {주인공} said, ", { q: "“Let’s hurry before the rain comes!”" }]],
        ask: [["Have you ever hurried so you would not be late?"], ["What did you do first?"]],
        help: {
          learn: "What a child does first in a hurry shows what they protect. Ask if they made it in time.",
          why: "Rushing is a feeling children know from mornings and sudden rain.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you get there?" },
          { when: "If they say they don't know", say: "How about when it starts to rain?" },
          { when: "If they change the subject", say: "That's a good story too. Were you in a hurry?" },
        ],
      },
    ],
  },
  /** 시냇가 / A = `adventure-s1A`. ①의 비유(물이 손뼉)는 그대로 두고 질문은 시냇가를 묻는다. */
  {
    theme: "adventure", background: "시냇가", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} hopped all the way to the stream."], ["Then {주인공} shouted, ", { q: "“Wow, the water is clapping its hands!”" }]],
        ask: [["Have you ever been to a stream like this?"], ["What would you do in the water?"]],
        help: {
          learn: "What a child does at a stream shows the play they want. Ask if the water felt cold.",
          why: "A place they have really been gives a child more to say.",
        },
        follow: [
          { when: "If they answer right away", say: "Who went with you?" },
          { when: "If they say they don't know", say: "What about a puddle after rain?" },
          { when: "If they change the subject", say: "That's a good story too. Was there water there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Thick mist turned the whole path white."], ["Then {주인공} said, ", { q: "“Which way is it?”" }]],
        ask: [["Have you ever been unsure which way to go?"], ["Which way did you go?"]],
        help: {
          learn: "How a child picks a direction shows how they decide. Ask what helped them choose.",
          why: "Being lost for a moment is a choice a child can describe step by step.",
        },
        follow: [
          { when: "If they answer right away", say: "Was it the right way?" },
          { when: "If they say they don't know", say: "How about a big new building?" },
          { when: "If they change the subject", say: "That's a good story too. Did you get lost there?" },
        ],
      },
    ],
  },
  /** 시냇가 / B = `adventure-s1B`. ①이 p2다 — 물소리를 따라가기로 하는 쪽. */
  {
    theme: "adventure", background: "시냇가", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 2 },
        say: [["A water sound trickled from deep in the forest."], ["Then {주인공} said, ", { q: "“Let’s follow the water!”" }]],
        ask: [["Have you ever followed a sound to find it?"], ["What would you hope to find?"]],
        help: {
          learn: "What a child hopes to find shows their curiosity right now. Ask if they went alone.",
          why: "Following a sound is a small adventure children take on their own.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you find it?" },
          { when: "If they say they don't know", say: "What sounds do you like?" },
          { when: "If they change the subject", say: "That's a good story too. Did you follow something?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The path to the waterfall was wet and slippery."], ["Then {주인공} cried, ", { q: "“Whoa!”" }]],
        ask: [["Have you ever slipped on something wet?"], ["How did you walk after that?"]],
        help: {
          learn: "How a child walks after slipping shows how they keep themselves safe. Ask who held them.",
          why: "A slip is a moment the body remembers better than words.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you fall?" },
          { when: "If they say they don't know", say: "What about a slippery floor?" },
          { when: "If they change the subject", say: "That's a good story too. Was it slippery there?" },
        ],
      },
    ],
  },
  /** 초록 언덕 / A = `adventure-s2A`. */
  {
    theme: "adventure", background: "초록 언덕", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} blew a dandelion and white seeds flew up."], ["Then {주인공} shouted, ", { q: "“It tickles! Achoo!”" }]],
        ask: [["Have you ever blown a dandelion?"], ["What would you do with the seeds?"]],
        help: {
          learn: "What a child does with seeds shows the play they want to try. Ask what they wished for.",
          why: "Blowing is a game a child can do with one breath.",
        },
        follow: [
          { when: "If they answer right away", say: "Where did they fly?" },
          { when: "If they say they don't know", say: "Would you blow them or catch them?" },
          { when: "If they change the subject", say: "That's a good story too. Were there flowers there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["Something white fluttered in a nest at the treetop."], ["Then {주인공} said, ", { q: "“My knees are wobbly.”" }]],
        ask: [["Have you ever felt wobbly in a high place?"], ["Who was with you then?"]],
        help: {
          learn: "Who stands beside a child up high shows who steadies them. Ask what that person said.",
          why: "A high place gives fear a shape a child can describe.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you climb up?" },
          { when: "If they say they don't know", say: "How about a tall ladder?" },
          { when: "If they change the subject", say: "That's a good story too. Was it high there?" },
        ],
      },
    ],
  },
  /** 초록 언덕 / B = `adventure-s2B`. */
  {
    theme: "adventure", background: "초록 언덕", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} jumped up the wide green hill."], ["Then {주인공} shouted, ", { q: "“Wow, it’s so wide up there!”" }]],
        ask: [["Have you ever climbed a wide open hill?"], ["What would you do up there again?"]],
        help: {
          learn: "What a child does on a hill shows how they want to move. Ask who climbed with them.",
          why: "Wide open places make children answer with their whole body.",
        },
        follow: [
          { when: "If they answer right away", say: "Who went up with you?" },
          { when: "If they say they don't know", say: "Would you run or roll down?" },
          { when: "If they change the subject", say: "That's a good story too. Was it wide there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The red kite was caught in the thorn bush."], ["Then {주인공} said, ", { q: "“Yeah… but we have to save it.”" }]],
        ask: [["Have you ever worried you could not get something out?"], ["How did you get it out?"]],
        help: {
          learn: "How a child frees something stuck shows how they solve problems. Ask who helped them.",
          why: "A stuck toy is a problem a child can picture at once.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it come free?" },
          { when: "If they say they don't know", say: "What about something under a bed?" },
          { when: "If they change the subject", say: "That's a good story too. Was it stuck there?" },
        ],
      },
    ],
  },
  /** 깜깜 동굴 / A = `adventure-s3A`. ①은 겪기 어려운 곳이라 「Would you like to go …?」 꼴. */
  {
    theme: "adventure", background: "깜깜 동굴", branch: "A",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["{주인공} held the lantern and stepped into the cave."], ["Then {주인공} shouted, ", { q: "“Wow! It’s really deep in here!”" }]],
        ask: [["Would you like to go into a deep cave?"], ["What would you do inside?"]],
        help: {
          learn: "What a child does in a cave shows how bold they feel. Ask if the dark would scare them.",
          why: "A place they have not been lets a child mix fear and excitement.",
        },
        follow: [
          { when: "If they answer right away", say: "Who would you bring?" },
          { when: "If they say they don't know", say: "Would you shout or tiptoe?" },
          { when: "If they change the subject", say: "That's a good story too. Was it dark there?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The lantern blinked out and nothing could be seen."], ["Then {주인공} cried, ", { q: "“Ah! It’s so dark!”" }]],
        ask: [["Have you ever been scared of the dark?"], ["Whose hand did you hold?"]],
        help: {
          learn: "Whose hand a child reaches for shows who steadies them. Ask what made the dark better.",
          why: "The dark is the first fear most children can name.",
        },
        follow: [
          { when: "If they answer right away", say: "Did it help?" },
          { when: "If they say they don't know", say: "How about a dark hallway?" },
          { when: "If they change the subject", say: "That's a good story too. Was it dark there?" },
        ],
      },
    ],
  },
  /** 깜깜 동굴 / B = `adventure-s3B`. */
  {
    theme: "adventure", background: "깜깜 동굴", branch: "B",
    items: [
      {
        n: 1, kind: "wish", scene: { page: 1 },
        say: [["Water drops rang inside the dark cave."], ["Then {주인공} shouted, ", { q: "“Oh, my voice is chasing me!”" }]],
        ask: [["Have you ever heard an echo come back?"], ["What would you say to the echo?"]],
        help: {
          learn: "What a child says to an echo is what they hold inside. Ask who they would say it to.",
          why: "An echo answers back, so a child speaks to it more freely.",
        },
        follow: [
          { when: "If they answer right away", say: "What did it say back?" },
          { when: "If they say they don't know", say: "Would you shout or whisper?" },
          { when: "If they change the subject", say: "That's a good story too. Did you hear an echo?" },
        ],
      },
      {
        n: 2, kind: "self", scene: { page: 7 },
        say: [["The bright stone sank into the deep puddle."], ["Then {주인공} said, ", { q: "“I can’t reach it!”" }]],
        ask: [["Have you ever wanted something just out of reach?"], ["How did you get it?"]],
        help: {
          learn: "What a child does when they cannot reach shows how they ask for help. Ask who helped.",
          why: "Out of reach is a problem a child meets on every high shelf.",
        },
        follow: [
          { when: "If they answer right away", say: "Did you get it?" },
          { when: "If they say they don't know", say: "How about a high shelf?" },
          { when: "If they change the subject", say: "That's a good story too. Was it far there?" },
        ],
      },
    ],
  },
];
