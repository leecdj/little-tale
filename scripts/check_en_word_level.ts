/**
 * check_en_word_level.ts — **영어 본문이 한국 아이가 아는 낱말로 쓰였는가**를 잰다.
 *
 * ## 왜 만들었나 (2026-08-23)
 * 편집장이 세 번 "낱말이 너무 어렵다"고 했고 세 번 다 맞았다. 그런데 고칠 때마다
 * **좋아졌는지 알 수가 없었다** — 자가 없었기 때문이다. 그래서 자를 먼저 세운다.
 * (미감 헌장 배치1이 `charter_audit.browser.js`를 먼저 세운 것과 같은 순서다.)
 *
 * ## 자는 내가 만들지 않았다 — 공식 기준이 이미 있다
 * **교육부 고시 제2022-33호 [별책 14] 영어과 교육과정 [별표 3] 기본 어휘.**
 * 3,000개 중 **\*표 800개가 초등 권장**이고, 명세가 이렇게 못박는다:
 *
 * > 학습 또는 평가에서 사용되는 어휘는 초등학교 … **90% 이상을 기본 어휘 목록에서 사용**할 것을 권장한다.
 *
 * 목록 원본 = `docs/content/en-level/moe-basic-vocab.json`(출처·추출 오차 주석 포함).
 *
 * ## 왜 90%가 아니라 85%인가 (편집장 확정 2026-08-23)
 * 90%는 **교과서 검정** 기준이지 그림책 기준이 아니다. 목록 밖 상위가
 * `teddy · sofa · ladybug · flour · dough · cushion · windowsill`인데 **전부 그림에 그려져 있는 사물**이라,
 * 이걸 바꾸면 그 이야기를 못 한다. 그래서 편집장이 고른 것은
 * **85% + 사물 예외 등재**다 — 그림이 뜻을 알려 주는 사물 이름은 `STORY_OBJECTS`에 이름으로 올리고 뺀다.
 *
 * 🔴 **예외는 "어려워서" 넣는 게 아니라 "그림이 대신 말해 줘서" 넣는다.** 판정 기준이 그거다.
 * 그림에 안 나오는 추상어(`obstacle`·`thankfully`)는 아무리 흔해도 예외가 될 수 없다.
 *
 * ## 명세가 정한 제외 (내 판단 아님 — 지침 5항)
 * 고유 명사·호칭·**감탄사**·로마자화된 우리말·알파벳·단위명·약어·**기수/서수**는
 * 기본 어휘로도, 새로 배워야 할 어휘로도 **세지 않는다**. 그래서 `Whoosh!`·`Wow!`·`one, two, three`는
 * 공짜다 — 영어 그림책이 소리말로 그림을 그리는 방식이 이 규격과 충돌하지 않는다.
 *
 * ## 래칫
 * `BASELINE`보다 낮아지면 실패한다. 좋아지면 **BASELINE을 올려** 되돌아가지 못하게 한다
 * (`check_type_scale.mjs`가 임의 활자 수를 내리기만 하는 것과 같은 장치, 방향만 반대).
 *
 * 사용: node scripts/check_en_word_level.ts [--lang en] [--list] [--update]
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { proseKeyOf } from "./bookProseFiles.ts";

/** 🔴 좋아지면 올린다. 내려서 통과시키지 않는다.
 *  ⚠️ **이 값은 책 세션 소관이다.** 챗 세션이 한 번 올렸다가 되돌렸다(2026-09-01) —
 *     책 코퍼스가 절반(9,545 토큰)일 때 잰 값이라, 나머지 24권이 들어오자 미달이 됐다.
 *     **부분 코퍼스로 래칫을 올리지 않는다.** 챗은 `BASELINE_CHAT`으로 따로 잰다. */
const BASELINE = 85.0;

/**
 * 챗의 기준선은 **따로 둔다**(`--scope chat`). 섞으면 한쪽이 다른 쪽을 가린다 —
 * 책 본문이 좋아지면서 챗이 나빠져도 합계는 그대로일 수 있다.
 * 챗은 문장이 더 짧고 카드 문구가 많아 분포가 다르므로, 같은 자로 재되 **눈금은 따로 읽는다.**
 *
 * ## 86.6 → 85.0 (편집장 판정 2026-09-01) — **내려서 통과시킨 것이 아니다**
 *
 * 🔴 이 값을 내리는 것은 원칙적으로 금지다(판례 #4). 그런데 이 건은 다르고, 왜 다른지를 적는다.
 *
 * **86.6은 «좋은 글»이 세운 값이 아니라 내 직역본이 세운 값이었다.** 챗을 한국어에서 한 줄씩
 * 옮겼더니 낱말이 좁아져 87.9%가 나왔고, 나는 그 숫자를 래칫으로 박았다. 그 뒤 편집장이
 * 「너무 직역이라 영어로는 이해가 안 된다」고 지적했고, 장면 단위로 **다시 써서** 86.1%가 됐다.
 *
 * 즉 이 0.5%p는 **글이 나빠져서 생긴 게 아니라 좋아져서 생겼다.** 확인한 사실 셋:
 * - 목록 밖 210종 354회가 대부분 **1~2회짜리 롱테일**이다. 사물·형용사·소리말을
 *   **전부 면제해도 +0.27%p**뿐이라 «예외 한둘로 넘는» 문제가 아니다.
 * - 세 라운드 눌러 83.4 → 86.1까지 올렸고, 더 누르면 문장이 다시 밋밋해진다(가족에서 실측).
 * - **85.0은 편집장이 책에 정한 값**이다(ADR-0040). 챗을 그 자와 같게 두는 것이지,
 *   챗만을 위해 새로 만든 헐거운 자가 아니다.
 *
 * 편집장 판정: 「지금 번역된 건 좋아서 기준선은 신경 안 써도 된다」(2026-09-01).
 *
 * ⚠️ **여기서 더 내리지 말 것.** 다음에 미달이 나면 그건 글이 나빠진 것이다 —
 *    이 주석을 근거로 또 내리면 자가 아니라 알리바이가 된다.
 * 🔴 저작이 안정되면 실측으로 **올린다**(`--scope chat --update`).
 */
const BASELINE_CHAT = 85.0;

const VOCAB = "docs/content/en-level/moe-basic-vocab.json";
const DIR = "docs/content/book-prose-candidates";

/**
 * **그림이 뜻을 알려 주는 사물**만 여기 온다. 이야기의 무대·소품이라 이름을 바꾸면 이야기가 바뀐다.
 * ⚠️ 추상어·감정어·부사는 절대 여기 들어올 수 없다 — 그림이 대신 말해 주지 못하기 때문이다.
 * 늘릴 때는 그 낱말이 **그 쪽 삽화에 실제로 그려져 있는지** 보고 넣는다.
 */
const STORY_OBJECTS = new Set([
  /**
   * 2026-08-31 · 책 세션(en-books-10p). 6테마 48권 영어를 옮기며 나온 사물 — 전부 **그림에 그려져 있고**
   * 그 그림이 뜻을 알려 준다. 바꾸면 그 이야기를 못 한다(마법 테마는 요정이 주인공의 상대다).
   */
  "fairy", "fist", "clover", "acorn", "lantern", "kite", "hedgehog", "firefly", "unicorn", "dragon",
  "pond", "owl", "jelly", "cave", "crystal", "vine", "puddle",
  /**
   * 2026-09-01 · 편집장 「저 어휘 괜찮아」. 카드 그림이 그 새를 보여 준다 —
   * 둘 다 `the bird`로 두면 **같은 테마 안에서 새가 겹친다**(모험엔 파랑새, 우정엔 참새가 있다).
   */
  "magpie", "crow",
  // 집 안
  "sofa", "cushion", "pillow", "blanket", "windowsill", "fridge", "oven", "apron", "shelf",
  "closet", "hallway", "ceiling", "curtain", "rug", "drawer", "stool", "sleeve",
  // 부엌·먹을거리
  "flour", "dough", "lettuce", "tomato", "cookie", "pancake", "jam", "cupcake", "candle", "cutter",
  // 놀잇감·잔치
  "teddy", "ribbon", "balloon", "sticker", "crayon", "puzzle", "swing", "slide", "kite",
  // 마당·생물
  "yard", "ladybug", "puppy", "pup", "bug", "ant", "worm", "petal", "leaf", "twig", "sprinkler",
  "antenna", "antennae", "feather", "nest",
  // 사람 — 목록은 mother/father/grandmother로 적지만 그림책이 부르는 말은 이쪽이고,
  //          한국 아이가 영어 시간에 먼저 만나는 형태이기도 하다.
  "grandpa", "grandma", "mom", "dad", "mommy", "daddy",
  // 모험 테마 (2026-08-28) — 전부 그 쪽 삽화에 그려지는 무대·소품·생물이다.
  // cave·waterfall은 무대(yard 판례), bunny는 helpee 아기 토끼(puppy 판례).
  "cave", "waterfall", "treasure", "bunny", "footprint", "pebble", "crystal",
  "reed", "dandelion", "clover", "thorn", "acorn", "puddle", "burrow",
  "raindrop", "droplet", "mist", "fluff",
  // 우정 테마 (2026-08-28) — 놀이터·아지트·운동장·소풍 언덕의 무대·소품·생물(전부 삽화에 그려진다).
  "mat", "sandcastle", "sandbox", "jungle", "gym", "seesaw", "ladder",
  // 성장·마법·자연 (2026-09-01) — 전부 그 장면·카드에 그려지는 사물·생물이다.
  "hedgehog", "spider", "web", "vine", "clay", "pedal", "mic", "cloth", "maple", "dew", "pollen",
  // 2026-09-01 — 중고 등급이지만 **그 장면·카드에 그려지는 사물**이다(사물 예외의 기준 그대로).
  //   ⚠️ 여기 오는 것은 «어려워서»가 아니라 «그림이 대신 말해 줘서»다. 추상어는 못 온다.
  "leaf", "rainbow", "castle", "frog", "nest",
  // 가족 (2026-08-31) — 카드에 🐧 이모지가 찍혀 있다. **이모지가 곧 그림**이라 사물 예외 기준 그대로다.
  //   어휘를 맞추려다 "bird"로 바뀌어 있었다 — ADR-0040이 경고한 «쉽게 만들다 그림을 죽이는» 바로 그 경우.
  "penguin",
  "lunchbox", "tag", "seashell", "squirrel", "foam",
]);

/**
 * **몸으로 보여줄 수 있는 동작**만 여기 온다 (ADR-0050 · 편집장 확정 2026-08-31).
 *
 * ## 왜 사물 예외만으로는 부족했나
 * ADR-0040의 사물 예외는 «그림이 뜻을 알려 준다»가 근거다. 그런데 이 제품의 절반은 **동작**이다 —
 * 카드가 «손뼉 짝짝», «콕콕 간지럽히기»를 말한다. `clap`을 피하려다 실제로
 * `start by hitting hands together`가 나왔다(2026-08-31 실측). 자를 지키려고 영어를 버린 것이다.
 *
 * ## 판정 기준 — 셋을 **모두** 만족해야 한다
 * ① **동사다.** 형용사·추상명사는 못 들어온다(`tasty`·`squeaky`·`slippery`는 그래서 기각).
 * ② **읽어 주는 어른이 그 자리에서 한 동작·한 소리로 보여줄 수 있다.**
 *    그게 사물 예외의 «그림»에 대응하는 장치다 — 몸이 그림 노릇을 한다.
 * ③ 이야기가 실제로 그 동작을 시킨다(카드나 행동 비트에 있다).
 *
 * 🔴 «아이가 알 것 같아서» 넣지 않는다. **보여줄 수 있어서** 넣는다. 그 차이가 이 목록을 지킨다.
 */
const BODY_ACTIONS = new Set([
  "clap", "tickle", "poke", "flap", "wiggle", "hum", "tilt",
  // 2026-08-31 추가 — 어른이 두 걸음이면 보여 준다(펭귄 걸음). 카드 🐧가 그 동작을 시킨다.
  "waddle", "pat",
  // 2026-08-31 — 전부 어른이 한 동작으로 보여 준다. 눈을 깜빡이고, 꼬리를 흔드는 시늉을 하고,
  //   손으로 물을 튀기고, 어깨를 들썩이며 웃는다. 이야기가 실제로 그 동작을 시킨다.
  "blink", "wag", "splash", "giggle",
  // 2026-09-01 — 어른이 그 자리에서 해 보인다: 흔들·뿌리기·빼꼼·끄덕·빙글·팔랑·털썩·쫑긋.
  "wobble", "sprinkle", "peek", "nod", "twirl", "flutter", "plop", "perk", "heap",
  /**
   * 2026-08-31 · **책 세션 등재**(en-books-10p). 챗 세션이 ADR-0050 기준 셋에 대조해
   * «들어올 수 있다»고 판정한 목록이다 — 판정은 챗, 등재는 책. 위 아홉과 겹치는 여섯은 한 번만 둔다.
   * ⚠️ `sparkle`·`twinkle`은 **일부러 뺐다** — 몸으로 못 보여 주고 소리도 아니다(빛 현상).
   *    사물 예외도 아니라 편집장 판정이 필요한 자리다(책 48권에 23회).
   */
  "hop", "peek", "nod", "flutter", "perk", "twirl", "plop",
  /** 2026-08-31 · 같은 기준(어른이 그 자리에서 보여 준다) — 주먹을 쥐고, 몸을 뒤뚱거린다. */
  "squeeze", "wobble",
]);

/**
 * [빛 2026-09-01 · 편집장 결정] ADR-0040 어휘 상한의 **셋째 문**.
 *
 * `sparkle`·`twinkle`은 ADR-0050의 몸 동작이 아니다 — 몸으로 보여 줄 수 없고, 소리말도 아니고,
 * 그림에 그려진 «사물»도 아니다. 그래서 기존 예외 셋 어디에도 안 들어간다.
 *
 * 그런데 **여섯 테마가 전부 이 감각 위에 서 있다** — 반짝 연못의 물빛, 수정 방, 별 조각, 반딧불,
 * 황금 나무, 마법 가루. 책 48권에 66회다. 다른 말로 풀면 «그 장면의 그림과 글이 어긋난다».
 * 편집장 판정(2026-09-01): **등재한다.**
 *
 * 🔴 이 예외를 늘리지 말 것. 여기 들어올 수 있는 것은 «그림 자체가 뜻을 알려 주는 **빛의 움직임**»
 *    뿐이고, 그 판정은 편집장이 한다. 형용사(shiny·fuzzy)는 이미 기각된 적이 있다 — 재론 금지.
 */
const LIGHT_WORDS = new Set(["sparkle", "twinkle", "glow", "shine", "shimmer"]);

/**
 * **제품이 모든 카드에 똑같이 반복하는 «틀»의 낱말** (ADR-0050 §3 · 편집장 확정 2026-09-01).
 *
 * ## 왜 셋째 문이 필요했나
 * 챗 어휘가 84.9%에서 막혔는데, 원인이 **`let` 673회** 하나였다 — 모든 카드가 「Let's …」로
 * 열리기 때문이다(569줄). 그 한 낱말이 전체 토큰의 2.0%라 이것만으로 84.9% ↔ 86.9%가 갈렸다.
 * 사물도 동작도 소리도 아니라 앞의 두 문으로는 못 들어온다.
 *
 * ## 판정 기준 — 셋을 **모두** 만족해야 한다
 * ① **이야기 내용이 아니다.** 이야기를 바꿔도 그대로다 — 어느 테마·어느 턴에나 같은 자리에 같은 모양.
 * ② **한 덩어리로 익힌다.** 아이는 「Let's」를 낱말이 아니라 «하자»라는 **한 신호**로 받는다.
 * ③ **그 틀이 제품의 형식이다.** 카드가 청유형인 것은 상호작용 설계다(ADR-0016 — 카드 탭 = 놀이 승낙).
 *
 * 🔴 명세 5항의 제외들(고유명사·감탄사·수사)과 **같은 취급**이다 — 어휘로 아예 세지 않는다.
 *    «배울 낱말»이 아니라 화면의 구조이기 때문이다.
 * 🔴 이야기 내용(`slippery`·`dragon`)은 ①에서 걸러진다. 늘릴 때 셋을 하나씩 대 볼 것.
 */
const FRAME_WORDS = new Set(["let"]);
// ⚠️ 이 집합은 **축약형(`Let's`)일 때만** 걸린다 — 위 스캔 루프의 `/['’]s$/` 검사 참조.

/** 명세 5항의 제외 — 감탄사·소리말. 그림책이 그림을 그리는 도구라 어휘로 세지 않는다. */
const INTERJECTIONS = new Set([
  "oh", "ah", "aha", "wow", "yippee", "ouch", "ow", "ugh", "shh", "shhh", "hmm", "huh", "hey",
  "yay", "oops", "phew", "whew", "whoa", "yum", "aw", "eek", "uh", "um", "psst", "hooray", "ooh",
  "whoosh", "thump", "woof", "poof", "plop", "pop", "crunch", "splash", "crash", "bang", "tap",
  "knock", "buzz", "ding", "rustle", "squish", "squash", "meow", "moo", "tick", "tock", "clang",
  "swish", "thud", "zoom", "vroom", "boing", "clink", "sizzle", "gurgle", "patter", "creak", "scrape",
  // 모험 테마 (2026-08-28) — 본문에서 전부 감탄·소리말로만 쓰인다(동사형 rumbled·roared는 그대로 센다).
  "yoo", "hoo", "achoo", "yikes", "drip", "rumble", "roar", "hop", "brrr", "squeak",
  // 우정 테마 (2026-08-28)
  "sniffle", "whee", "aah", "peekaboo",
  // 챗 소리말 (2026-08-31) — 노랫말·구령 조각이라 어휘가 아니다.
  "la", "ta", "da", "ho", "heave", "dong", "sniff",
  // 동물 울음·웃음소리 (2026-08-31) — 그림책이 소리로 그림을 그리는 도구다.
  "chirp", "quack", "haha", "hehe", "puff", "moo", "baa", "oink", "hiss", "purr",
  // 2026-09-01 — 개구리·올빼미 울음, 딸꾹질, 코골이, 빗소리. 전부 그림책이 소리로 그림을 그리는 도구다.
  "ribbit", "croak", "hoot", "hic", "snore", "gulp", "rattle", "pitter", "ha",
  // 2026-09-01 — 새 지저귐·말발굽·놀래키는 소리. 전부 그림책이 소리로 그리는 도구.
  "tweet", "clop", "boo", "clatter", "yip",
]);

const NUMERALS = new Set([
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "twenty", "thirty", "hundred", "thousand", "million", "billion",
  /**
   * 서수 — 명세 5항이 «기수/서수»를 제외로 정해 놓고 목록은 셋에서 끊겨 있었다(2026-09-01).
   * 조각 문구가 `fourth`·`fifth`를 쓰면서 드러났다. **새 예외가 아니라 빠진 항목**이다.
   */
  "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
]);

/** 아이가 지은 이름·등장인물 — 고유 명사라 명세가 세지 않는다. */
const PROPER = new Set(["dangdang", "byeoli", "baduk", "starland", "gominyeong",
  /** 동행 캐릭터 이름(밀리) — 챗의 화자다. 고유명사라 어휘로 세지 않는다(ADR-0048). */
  "milli",
]);

/**
 * 굴절 변이형 → 대표형. 명세 4항이 "대표형은 그 자체와 **모든 굴절 변이형**을 나타낸다"고 하므로
 * `was`는 `be`로, `their`는 `they`로 세야 한다. 규칙 접미사로 안 잡히는 것만 적는다.
 */
const IRREGULAR: Record<string, string> = {
  am: "be", are: "be", is: "be", was: "be", were: "be", been: "be", being: "be",
  has: "have", had: "have", having: "have", does: "do", did: "do", done: "do", doing: "do",
  went: "go", gone: "go", goes: "go", came: "come", got: "get", gotten: "get",
  became: "become", becomes: "become", becoming: "become",
  drank: "drink", drunk: "drink", lit: "light",
  rang: "ring", rung: "ring", lying: "lie", lain: "lie",
  said: "say", saw: "see", seen: "see", made: "make", took: "take", taken: "take",
  gave: "give", given: "give", found: "find", held: "hold", stood: "stand", sat: "sit",
  ran: "run", felt: "feel", kept: "keep", left: "leave", told: "tell", thought: "think",
  brought: "bring", began: "begin", broke: "break", broken: "break", caught: "catch",
  chose: "choose", fell: "fall", flew: "fly", forgot: "forget", grew: "grow", heard: "hear",
  hid: "hide", hidden: "hide", knew: "know", known: "know", lost: "lose", met: "meet",
  paid: "pay", rode: "ride", rose: "rise", sang: "sing", slept: "sleep", spoke: "speak",
  spent: "spend", stuck: "stick", swam: "swim", swung: "swing", threw: "throw", thrown: "throw",
  woke: "wake", wore: "wear", won: "win", wrote: "write", written: "write", drew: "draw",
  slid: "slide", shook: "shake", shaken: "shake", crept: "creep", knelt: "kneel",
  drawn: "draw", ate: "eat", eaten: "eat", blew: "blow", blown: "blow", shone: "shine",
  children: "child", feet: "foot", teeth: "tooth", men: "man", women: "woman", mice: "mouse",
  me: "i", my: "i", mine: "i", myself: "i",
  your: "you", yours: "you", yourself: "you", yourselves: "you",
  him: "he", his: "he", himself: "he", her: "she", hers: "she", herself: "she",
  its: "it", itself: "it", us: "we", our: "we", ours: "we", ourselves: "we",
  them: "they", their: "they", theirs: "they", themselves: "they",
  an: "a", these: "this", those: "that", wo: "will", ca: "can",
  better: "good", best: "good", worse: "bad", worst: "bad", more: "many", most: "many",
};

/** 사물은 목록에 없으니 굴절 환원이 안 걸린다 — 복수·소유격을 직접 벗겨 본다. */
function isStoryObject(w: string): boolean {
  if (STORY_OBJECTS.has(w)) return true;
  for (const [suf, add] of [["ies", "y"], ["es", ""], ["s", ""]] as const) {
    if (w.endsWith(suf) && STORY_OBJECTS.has(w.slice(0, -suf.length) + add)) return true;
  }
  return false;
}

/**
 * **손으로 검증한 합성어**만 목록 안으로 센다.
 *
 * ⚠️ 처음엔 «두 조각이 모두 목록 안이면 합성어»라는 **부분문자열 탐색**으로 짰다가 되돌렸다
 * (검수 지적 2026-08-23). 그건 형태소 분석이 아니라 우연한 분할이라 `person`을 `per+son`으로,
 * `soon`을 `so+on`으로 크레딧했다. 지금 8권에서는 23개 중 21개가 우연히 맞았지만,
 * **남은 40권에서는 진짜 어려운 낱말이 쉬움으로 잘못 세어진다** — 자가 헐거워지는 방향의 오차라
 * 더 나쁘다. 그래서 목록으로 못박고, 늘릴 때는 사람이 한 개씩 확인한다.
 *
 * 등재 기준: **두 조각이 모두 기본 어휘 목록 안이고, 뜻이 두 조각의 합으로 읽히는 것.**
 * 아이가 `moon`과 `light`를 알면 `moonlight`를 새로 배울 필요가 없다 — 그게 이 예외의 근거다.
 */
const COMPOUNDS = new Set([
  // 자전거 손잡이. handle+bars 둘 다 목록 안 — 「handle」로 쓰면 영어가 아니다(편집장 검수 2026-09-01).
  "handlebars",
  // 빛·때
  "moonlight", "starlight", "sunlight", "sunshine", "goodnight", "birthday", "someday", "sometime", "sometimes",
  // 자리·방향
  "outside", "upside", "upstairs", "downstairs", "onto", "anywhere", "everywhere", "somewhere",
  // 것·사람
  "anything", "everything", "something",
  "anyone", "everyone", "someone", "anybody", "everybody", "somebody",
  "grandmother", "snowman",
  // 집·몸
  "doorbell", "bedroom", "bathroom", "playground", "fingernail", "tiptoe",
  // 그 밖
  "anyway", "cannot", "butterfly",
  /** `may + be`. 형태소로도 성립하고, 아이가 가장 먼저 만나는 낱말 축에 든다. */
]);

interface Vocab { elem: string[]; mid: string[] }
const vocab = JSON.parse(readFileSync(VOCAB, "utf8")) as Vocab;
const ELEM = new Set(vocab.elem);
const MID = new Set(vocab.mid);

/**
 * 🔴 **«이 낱말을 아는가»는 여기 한 곳에서만 판정한다.**
 * 집합을 하나 늘릴 때마다 `lemma()` 안 세 자리에 각각 넣어야 했고, 그래서 같은 결함을
 * **네 번** 냈다 — COMPOUNDS(tiptoed) · BODY_ACTIONS(tickled) · INTERJECTIONS(tweeting).
 * 원형은 등재됐는데 굴절형이 목록 밖으로 세어지는, 자가 헐거워지는 방향의 오차다.
 */
const known = (w: string) =>
  ELEM.has(w) || MID.has(w) || COMPOUNDS.has(w) || BODY_ACTIONS.has(w) || INTERJECTIONS.has(w) || LIGHT_WORDS.has(w);

/** 낱말 → 대표형. 아는 형태를 찾으면 거기서 멈춘다. */
function lemma(raw: string): string {
  let w = raw.toLowerCase().replace(/’/g, "'");
  if (w.endsWith("n't")) w = w.slice(0, -3);
  if (w.includes("'")) w = w.split("'")[0] || w;
  if (IRREGULAR[w]) w = IRREGULAR[w];
  if (known(w)) return w;
  const rules: Array<[string, number, string]> = [
    ["ies", 3, "y"], ["ied", 3, "y"], ["iest", 4, "y"], ["ier", 3, "y"],
    /** happily → happy. `-ly`(2자)보다 **먼저** 걸려야 한다 — 뒤에 두면 `happi`가 되고 안 걸린다. */
    ["ily", 3, "y"],
    ["ing", 3, ""], ["ed", 2, ""], ["es", 2, ""], ["s", 1, ""],
    ["er", 2, ""], ["est", 3, ""], ["ly", 2, ""],
  ];
  for (const [suf, cut, add] of rules) {
    if (w.endsWith(suf) && w.length - cut >= 2) {
      for (const cand of [w.slice(0, -cut) + add, w.slice(0, -cut), w.slice(0, -cut) + "e"]) {
        // COMPOUNDS·BODY_ACTIONS도 본다 — 원형은 등재됐는데 굴절형(`tiptoed`·`tickled`)이
        // 목록 밖으로 세어지던 결함. 예외를 열고도 그 낱말이 계속 잡히면 자를 의심할 것.
        if (known(cand)) return cand;
      }
    }
  }
  /**
   * 자음 겹침 — `ing`·`ed`만 보고 있어 **비교급·최상급·형용사화가 새고 있었다**
   * (`bigger`→`bigg`, `doggy`→`dogg`). 실측 2026-09-01: `bigger`·`doggy`·`foggy`·`muddy`·`sunny`가
   * 목록 밖으로 세어지고 있었는데 전부 목록 안 낱말의 활용형이다. 자가 헐거운 게 아니라
   * **빡빡한** 방향의 오차라 조용했다 — 그래서 더 오래 안 보였다.
   * ⚠️ `wobbly`는 이 규칙으로 **안 잡힌다**(겹자음이 아니라 `wobble`+`-y`의 e-탈락이다).
   *    처음에 예시로 적었다가 검수자가 실측으로 반증했다 — 남겨 둔다, 다음 사람이 또 그렇게 읽지 않도록.
   */
  for (const suf of ["ing", "ed", "er", "est", "y"]) {
    if (w.endsWith(suf) && w.length > suf.length + 2 && w[w.length - suf.length - 1] === w[w.length - suf.length - 2]) {
      const c = w.slice(0, -(suf.length + 1));
      if (known(c)) return c;
    }
  }
  return w;
}

const langArg = process.argv.indexOf("--lang");
const lang = langArg > 0 ? process.argv[langArg + 1] : "en";
const scopeArg = process.argv.indexOf("--scope");
/** book = 책 본문 후보(기본) · chat = 챗 문구 저작(`docs/content/chat-i18n`). */
const scope = scopeArg > 0 ? process.argv[scopeArg + 1] : "book";
if (scope !== "book" && scope !== "chat") { console.error(`--scope는 book|chat`); process.exit(1); }

/** 재는 대상 = [어디서 왔나, 그 텍스트]. 책은 쪽 단위, 챗은 문구 단위. */
const samples: Array<[string, string]> = [];
if (scope === "book") {
  const dir = `${DIR}/${lang}`;
  if (!existsSync(dir)) { console.error(`후보 폴더가 없다: ${dir}`); process.exit(1); }
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const book = proseKeyOf(file);
    const pages = (JSON.parse(readFileSync(`${dir}/${file}`, "utf8")) as { pages: string[] }).pages;
    pages.forEach((page, pi) => samples.push([`${book} ${pi + 1}쪽`, page]));
  }
} else {
  const f = `docs/content/chat-i18n/${lang}.json`;
  if (!existsSync(f)) { console.error(`챗 저작이 없다: ${f}`); process.exit(1); }
  const data = JSON.parse(readFileSync(f, "utf8")) as Record<string, { ko?: string; en?: string } | string>;
  for (const [key, raw] of Object.entries(data)) {
    const text = typeof raw === "string" ? raw : raw?.[lang as "en"] ?? raw?.en;
    if (typeof text === "string" && text.trim()) samples.push([key, text]);
  }
  /**
   * [영어 챗 P5] 챗 화면 문구가 저작 표에만 있는 게 아니다 — **프런트 복사본**으로 사는 것이
   * 둘 있다(팔레트가 서버에만 있어 프런트가 import를 못 한다는 이 리포의 기존 관례).
   * 게이트가 표만 보면 이 문구들은 **아무도 재지 않는다** — 어려운 낱말이 여기로 새면 조용하다.
   * 아이가 읽는 글자면 어디 살든 같은 자로 잰다.
   * ⚠️ 새 프런트 영어 문구를 만들면 여기에 더한다. 안 더하면 그 문구는 측정 밖이다.
   */
  if (lang === "en") {
    /**
     * 🔴 **표 하나가 중첩으로 자라면 게이트가 통째로 죽는다** — 2026-09-01에 실제로 그랬다
     *    (`demo`가 객체가 되면서 `page.replace is not a function`, `verify`가 거기서 멈춰
     *    뒤따르는 게이트 7종이 며칠 안 돌았다). 그래서 **모든 프런트 표를 이 walker로 넣는다.**
     *
     * ⚠️ 문자열도 객체도 아니면 **던진다.** `String()`으로 감싸거나 버리면 그 문구가
     *    검사에서 조용히 빠지는데, 이 게이트는 「빠진 것」이 안 보이는 종류라 그게 가장 나쁘다.
     *
     * (형제 세션 지적 2026-09-02: 아래 표들이 `v as string` 캐스팅이라 walker를 안 타고 있었다 —
     *  그 표가 중첩으로 자라는 날 **같은 자리에서 세 번째로** 터진다.)
     */
    const pushDeep = (prefix: string, v: unknown): void => {
      if (typeof v === "string") { samples.push([prefix, v]); return; }
      if (v && typeof v === "object") {
        for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) pushDeep(`${prefix}.${k2}`, v2);
        return;
      }
      throw new Error(`${prefix}: 문자열도 객체도 아니다(${typeof v}) — 카피 구조가 바뀌었다`);
    };
    const { GAME_OFFER_LINES_EN, GAME_OFFER_FALLBACK_EN } = await import("../src/lib/gameOfferCopy.ts");
    for (const [k, v] of Object.entries(GAME_OFFER_LINES_EN)) pushDeep(`ui.gameOffer.${k}`, v);
    samples.push(["ui.gameOffer.fallback", GAME_OFFER_FALLBACK_EN]);
    const { companionWrapUpText, WRAP_UP_THEMES_EN } = await import("../src/lib/companionWrapUp.ts");
    for (const t of WRAP_UP_THEMES_EN as string[]) {
      samples.push([`ui.wrapUp.${t}`, companionWrapUpText(t, undefined, "en")]);
    }
    // 챗 화면의 «틀» 문구 — 화자 이름표·시작 관문·장면 사이·버튼. 아이가 읽는 글자다.
    const { chatShellCopy } = await import("../src/lib/chatShellCopy.ts");
    for (const [k, v] of Object.entries(chatShellCopy("en") as Record<string, string>)) {
      /* 🔴 `{name}`만 걷어내던 것을 **자리표시자 전부**로 넓혔다(2026-09-02). 새로 붙은
         `{n}`·`{total}`이 낱말로 세어져 어휘 비율을 깎고 있었다 — 자리에 들어가는 것은
         값이지 아이가 배울 낱말이 아니다. */
      samples.push([`ui.shell.${k}`, v.replace(/\{[^}]*\}/g, " ")]);
    }
    /* 책·부록 화면의 «틀» 문구 (ADR-0052 · 2026-09-03). 🔴 부록 영어가 그전엔 **아무도 안
       재고 있었다** — 인라인 삼항으로 흩어져 있어서다(「Just did it」·「My book, p.N」).
       표로 모은 이유의 절반이 이 측정이다. */
    const { bookShellCopy } = await import("../src/lib/bookShellCopy.ts");
    for (const [k, v] of Object.entries(bookShellCopy("en") as Record<string, string>)) {
      samples.push([`ui.book.${k}`, v.replace(/\{[^}]*\}/g, " ")]);
    }
    /* 작가의 편지 영어판 (ADR-0052 5-B). 🔴 브랜드 원문이라 **사람 검수가 최종 게이트**지만,
       그렇다고 어휘 수준을 «안 재는» 것과는 다르다 — 아이에게 읽어 주는 36줄이다.
       측정만 하고 판정은 사람이 한다(이 게이트는 전체 비율 하나로만 말한다). */
    const { LETTER_EN_SAMPLES } = await import("../src/lib/authorLetter.ts");
    for (const [k, v] of Object.entries(LETTER_EN_SAMPLES)) samples.push([`ui.letter.${k}`, v]);
    /* 게임 화면의 글자.
     * 🔴 **중첩을 펼친다**(2026-09-01 복구). 한때 이 루프가 값을 전부 문자열로 가정했는데
     *    `demo`가 객체로 늘어나면서(`{tap, tapJump, …}`) `page.replace is not a function`으로
     *    **게이트가 통째로 죽었다** — 그리고 `npm run verify`가 여기서 멈춰 뒤따르는 게이트
     *    7종(chat-shape·chat-cast·en-snapshot·en-frag·en-consistency·helper-collision·
     *    theme-pipeline)이 며칠간 한 번도 안 돌았다. 카피가 자라도 게이트는 따라가야 한다. */
    const { gameStageCopy } = await import("../src/components/games/gameStageCopy.ts");
    for (const [k, v] of Object.entries(gameStageCopy("en") as Record<string, unknown>)) {
      pushDeep(`ui.game.${k}`, v);
    }
    // 조각을 모았을 때의 한 줄(다섯 서수)
    const { fragmentMessage } = await import("../src/lib/sceneProgress.ts");
    for (let i = 1; i <= 5; i++) samples.push([`ui.fragment.${i}`, fragmentMessage(i, "en")]);
  }
}

let total = 0, inElem = 0, inMid = 0;
const off = new Map<string, number>();
const compounds = new Map<string, number>();
const offWhere = new Map<string, string>();

for (const [where, page] of samples) {
  {
    // 슬롯 토큰과 이름 토큰은 본문이 아니다 — 아이가 고른 카드가 들어앉는 자리다.
    // 토큰을 지운 자리에 소유격 `'s`가 홀로 남는다({주인공}'s → 's). 함께 지운다.
    // ⚠️ 순서가 중요하다 — 토큰을 먼저 지우면 그 뒤에 붙은 소유격 규칙이 영영 안 걸린다
    //    (실제로 그 버그로 `s`가 8회 어휘로 세어졌다).
    const clean = page
      // 소유격은 낱말이 아니다 — 어디에 붙어 있든 먼저 뗀다.
      // 🔴 단 `let's`는 **비껴간다** — 그건 소유격이 아니라 축약형이고, 여기서 지우면
      //    뒤에서 «틀의 let(Let's)»과 «내용의 let(Don't let it go)»을 못 가른다(검수 지적 2026-09-01).
      .replace(/(?<!\blet)[’']s\b/gi, "")
      .replace(/%[A-Z0-9_]+%/g, " ")
      .replace(/\{[^}]*\}/g, " ");
    for (const raw of clean.match(/[A-Za-z][A-Za-z’']*/g) ?? []) {
      const bare = raw.toLowerCase().replace(/’/g, "'").split("'")[0];
      if (!bare) continue;
      if (PROPER.has(bare) || INTERJECTIONS.has(bare) || NUMERALS.has(bare)) continue;
      // 🔴 틀 낱말은 **축약형일 때만** 뺀다 — `Let's`는 카드의 틀이지만
      //    「Don't let the balloons go pop!」의 let은 **이야기 내용**이다(ADR-0050 §3 기준 ①).
      //    검수 지적 2026-09-01: bare만 보면 그 둘을 못 가른다(673회 중 12회가 내용이었다).
      if (FRAME_WORDS.has(bare) && /['’]s$/i.test(raw)) continue;
      // 🔴 굴절형도 소리말이다 — chirping·rustling·snoring. 원형만 보면 계속 새어 나간다
      //    (COMPOUNDS·BODY_ACTIONS에서 같은 결함을 두 번 고쳤다).
      if (INTERJECTIONS.has(lemma(raw))) continue;
      const l = lemma(raw);
      if (isStoryObject(l) || isStoryObject(bare)) continue;  // 그림이 말해 주는 사물(복수형 포함)
      if (BODY_ACTIONS.has(l) || BODY_ACTIONS.has(bare)) continue;  // 몸이 보여 주는 동작(ADR-0050)
      if (LIGHT_WORDS.has(l) || LIGHT_WORDS.has(bare)) continue;    // 그림이 보여 주는 빛의 움직임(편집장 2026-09-01)
      total++;
      if (ELEM.has(l)) inElem++;
      else if (COMPOUNDS.has(l)) { inElem++; compounds.set(l, (compounds.get(l) ?? 0) + 1); }
      else if (MID.has(l)) inMid++;
      else {
        off.set(l, (off.get(l) ?? 0) + 1);
        if (!offWhere.has(l)) offWhere.set(l, where);
      }
    }
  }
}

const pct = (inElem / total) * 100;
const withMid = ((inElem + inMid) / total) * 100;
const ranked = [...off.entries()].sort((a, b) => b[1] - a[1]);

const LIMIT = scope === "chat" ? BASELINE_CHAT : BASELINE;
console.log(`영어 ${scope === "chat" ? "챗 문구" : "본문"} 낱말 수준 — 교육부 초등 권장 어휘(별표 800) 기준`);
console.log(`  어휘 토큰 ${total} · 초등 목록 안 ${pct.toFixed(1)}% · 중고 포함 ${withMid.toFixed(1)}%`);
console.log(`  목록 밖 ${ranked.length}종 ${[...off.values()].reduce((a, b) => a + b, 0)}회`);
console.log(`  기준선 ${LIMIT}% (편집장 확정 — 90%는 교과서 검정 기준이라 그림책엔 사물 예외를 둔다)`);

if (process.argv.includes("--compounds")) {
  console.log("\n합성어 규칙이 크레딧한 낱말:");
  for (const [w, n] of [...compounds].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(3)}회  ${w}`);
  }
}

/** `--json` = 기계가 읽는다. 다음 공정(어려운 낱말 다시 옮기기)이 stdout을 파싱하지 않게. */
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({
    scope, lang, total, pct: Number(pct.toFixed(2)), limit: LIMIT,
    off: ranked.map(([w, n]) => ({ word: w, n, where: offWhere.get(w) })),
  }));
  process.exit(pct + 0.05 < LIMIT ? 1 : 0);
}

if (process.argv.includes("--list")) {
  console.log("\n목록 밖 낱말(빈도순):");
  for (const [w, n] of ranked) console.log(`  ${String(n).padStart(3)}회  ${w.padEnd(18)} ${offWhere.get(w)}`);
}

if (process.argv.includes("--update")) {
  const src = readFileSync("scripts/check_en_word_level.ts", "utf8");
  // 그 scope의 상수만 올린다 — 책을 재고 챗 눈금을 올리면 자가 헐거워진다.
  const name = scope === "chat" ? "BASELINE_CHAT" : "BASELINE";
  writeFileSync("scripts/check_en_word_level.ts",
    src.replace(new RegExp(`const ${name} = [\\d.]+;`), `const ${name} = ${pct.toFixed(1)};`));
  console.log(`\n${name} 기준선을 ${pct.toFixed(1)}%로 올렸다.`);
  process.exit(0);
}

if (pct + 0.05 < LIMIT) {
  console.error(`\n❌ 기준선 미달 — ${pct.toFixed(1)}% < ${LIMIT}%`);
  console.error(`   목록 밖 상위: ${ranked.slice(0, 12).map(([w, n]) => `${w}(${n})`).join(", ")}`);
  console.error(`   고치는 법: 목록 안 낱말로 바꾸거나 · 그림이 뜻을 알려 주는 **사물**이면 STORY_OBJECTS ·`);
  console.error(`             어른이 몸으로 보여줄 수 있는 **동사**면 BODY_ACTIONS(ADR-0050). 형용사는 둘 다 안 된다.`);
  console.error(`   ⚠️ 기준선을 내려서 통과시키지 말 것 — 그건 화면이 아니라 자를 고치는 것이다(판례 #4).`);
  process.exit(1);
}
console.log(`\n✅ 통과 (${pct.toFixed(1)}% ≥ ${LIMIT}%)`);
