import type { WordEntry } from "./appendixTypes.ts";

/**
 * wordDictionaryEn.ts — 부록 낱말의 **영어판.**
 *
 * ## 🔴 id가 한국어판과 같다 — 그림 168장을 그대로 쓰기 위해서다
 * 낱말 그림은 `/assets/appendix/{id}.webp`이고 파일명이 곧 id다(`wordArt.ts`).
 * 영어 낱말에 새 id를 주면 **168장을 다시 구워야 한다.** 그래서 id를 그대로 두고
 * **그 그림이 여전히 보여 주는 영어 낱말**을 붙였다.
 *
 * 한국어가 의태어면(살금살금) 그림은 «그 동작을 하는 아이»라서 영어 동작어가 그대로 맞는다
 * (`tiptoe`). 사물이면 사물 이름이 맞는다(마룻바닥 → `floor`).
 * ⚠️ 그러므로 낱말을 바꿀 때는 **그 그림을 열어 보고** 바꿔야 한다. 뜻만 맞추면 그림이 어긋난다.
 *
 * ## 낱말을 고른 세 기준
 * ① **그림이 여전히 보여 주는가** — 이게 첫째다.
 * ② **교육부 초등 권장 어휘 안인가**(ADR-0040) — 밖이면 그림책 사물이거나 소리말이어야 한다.
 * ③ **운 가족이 있는가**(`rimeBank.ts`) — 3장이 운 놀이라 이게 놀이의 재료다.
 *    셋을 다 만족 못 하면 ①②를 지키고 `rime`을 비운다. **모든 낱말이 놀 필요는 없다** —
 *    한 판에 필요한 것은 다섯 중 **하나**뿐이다.
 *
 * ## 배경마다 낱말이 겹치지 않는다
 * 선택기가 한 배경 풀에서 3개를 뽑으므로(`selectAppendixWords`), 같은 배경 안에 같은 영어 낱말이
 * 둘 있으면 한 책에 같은 낱말이 두 번 실릴 수 있다. 배경이 다르면 겹쳐도 된다(한 책에 안 만난다).
 *
 * ## 아직 가족 테마뿐이다
 * 영어로 저작된 책이 가족 8권뿐이라(BACKLOG) 그 4배경만 옮겼다. 나머지 테마는 그 테마 책이
 * 영어로 나올 때 같은 규칙으로 늘린다 — 미리 채우면 그림을 안 보고 쓰게 된다.
 */

/** 거실 소파 (시드 0) */
const FAM_SOFA_EN: WordEntry[] = [
  { id: "f-sofa-salgeum", word: "tiptoe", role: "distinctive", pos: "verb", rime: "",
    gloss: "You walk on your toes so no one hears.",
    syllables: [], onsetKey: "t", partnerIds: ["f-sofa-joyong"] },
  /**
   * 저벅저벅 = 크게 내딛는 발소리. 그림은 «쿵쿵 걷는 아이»다.
   * `stomp`가 뜻으로는 가장 가까운데 `-omp` 가족이 둘뿐이라 판이 안 선다(은행 규칙: 넷 이상).
   * `thump`는 그 소리를 그대로 쓰면서 `-ump`(jump bump lump pump) 가족을 얻는다 —
   * 본문에도 실제로 `If it thumps, Dangdang wakes up.`으로 나온다.
   */
  { id: "f-sofa-jeobeok", word: "thump", role: "distinctive", pos: "sound", rime: "ump",
    gloss: "A big heavy step sound. Thump, thump!",
    syllables: [], onsetKey: "s", partnerIds: ["f-sofa-marutbadak"] },
  { id: "f-sofa-pposong", word: "dry", role: "distinctive", pos: "adjective", rime: "y",
    gloss: "Not wet at all. It feels soft on your hand.",
    syllables: [], onsetKey: "d", partnerIds: ["f-sofa-marutbadak"] },
  /* `-oor`는 아이 어휘에 door·floor·poor 셋뿐이라 은행에서 뺐다 — 운 없이 간다. */
  { id: "f-sofa-marutbadak", word: "floor", role: "distinctive", pos: "noun", rime: "",
    gloss: "The wood you stand on inside the house.",
    syllables: [], onsetKey: "f", partnerIds: ["f-sofa-jeobeok"] },
  { id: "f-sofa-joyong", word: "hush", role: "distinctive", pos: "sound", rime: "ush",
    gloss: "Very, very quiet. Hush now!",
    syllables: [], onsetKey: "h", partnerIds: ["f-sofa-salgeum"] },
  { id: "f-sofa-pangpare", word: "song", role: "distinctive", pos: "noun", rime: "ong",
    gloss: "A happy song that says something good is here.",
    syllables: [], onsetKey: "s", partnerIds: ["f-sofa-ppiik"] },
  { id: "f-sofa-ppiik", word: "squeak", role: "distinctive", pos: "sound", rime: "",
    gloss: "A thin little sound. Squeak!",
    syllables: [], onsetKey: "s", partnerIds: ["f-sofa-pangpare"] },
  { id: "f-sofa-sonjeondeung", word: "light", role: "distinctive", pos: "noun", rime: "ight",
    gloss: "You hold it to see in the dark.",
    syllables: [], onsetKey: "l", partnerIds: ["f-sofa-jeonyeokbit"] },
  /* 갈래 직접 지정 — `one still thing`은 물건을 못 고른다(검수 2026-08-23). */
  { id: "f-sofa-jeonyeokbit", word: "glow", role: "distinctive", pos: "noun", rime: "ow",
    gloss: "The soft warm light when the sun goes down.",
    syllables: [], onsetKey: "g", partnerIds: ["f-sofa-sonjeondeung"] },
  { id: "f-sofa-kkomjjak", word: "still", role: "distinctive", pos: "adjective", talk: "share", rime: "ill",
    gloss: "Not moving at all. Can you hold still?",
    syllables: [], onsetKey: "s", partnerIds: ["f-sofa-salgeum"] },
];

/** 고소한 부엌 (시드 1) */
const FAM_KITCHEN_EN: WordEntry[] = [
  { id: "f-kitchen-jomul", word: "mix", role: "distinctive", pos: "verb", rime: "ix",
    gloss: "You push it and turn it with your fingers.",
    syllables: [], onsetKey: "m", partnerIds: ["f-kitchen-banjuk"] },
  /**
   * 🔴 `spoon`이 아니다 — **그림을 열어 보고 고쳤다**(검수 지적 2026-08-23).
   * `f-kitchen-jugeok.webp`는 납작한 나무 주걱이지 오목한 숟가락이 아니다. 운 가족(`-oon`)을
   * 얻으려고 그림과 다른 낱말을 붙이면 아이가 배우는 것은 **틀린 모양**이다 — 이 파일의
   * 첫째 기준이 «그림이 여전히 보여 주는가»인 이유다. 운은 포기하고 그림을 지킨다.
   */
  { id: "f-kitchen-jugeok", word: "paddle", role: "distinctive", pos: "noun", rime: "", branch: 0,
    gloss: "A flat wooden one. You mix and scoop with it.",
    syllables: [], onsetKey: "s", partnerIds: ["f-kitchen-banjuk"] },
  { id: "f-kitchen-daerong", word: "swing", role: "distinctive", pos: "verb", rime: "ing", branch: 1,
    gloss: "It hangs and moves side to side.",
    syllables: [], onsetKey: "s", partnerIds: ["f-kitchen-witae"] },
  { id: "f-kitchen-noreut", word: "brown", role: "distinctive", pos: "adjective", rime: "own",
    gloss: "Baked just right. Warm and brown!",
    syllables: [], onsetKey: "b", partnerIds: ["f-kitchen-gosohan"] },
  { id: "f-kitchen-witae", word: "fall", role: "distinctive", pos: "verb", rime: "all", branch: 1,
    gloss: "It looks like it will fall down soon!",
    syllables: [], onsetKey: "f", partnerIds: ["f-kitchen-daerong"] },
  { id: "f-kitchen-saekkamake", word: "black", role: "distinctive", pos: "adjective", rime: "",
    gloss: "Very, very dark. Too dark!",
    syllables: [], onsetKey: "b", partnerIds: ["f-kitchen-noreut"] },
  { id: "f-kitchen-apchima", word: "apron", role: "distinctive", pos: "noun", rime: "",
    gloss: "You wear it so your clothes stay clean.",
    syllables: [], onsetKey: "a", partnerIds: ["f-kitchen-milgaru"] },
  { id: "f-kitchen-milgaru", word: "flour", role: "distinctive", pos: "noun", rime: "",
    gloss: "White powder for making bread and cake.",
    syllables: [], onsetKey: "f", partnerIds: ["f-kitchen-banjuk"] },
  /* 🔴 `sweet`이 아니다 — 고소함은 단맛이 아니다(검수 지적). 영어 본문도 그 냄새를
     `A warm smell whooshed out.`으로 쓴다(s1A 10쪽). 책과 부록이 같은 말을 쓴다. */
  { id: "f-kitchen-gosohan", word: "warm", role: "distinctive", pos: "adjective", rime: "arm",
    gloss: "The good smell of something just baked.",
    syllables: [], onsetKey: "s", partnerIds: ["f-kitchen-noreut"] },
  /* 갈래 직접 지정 — `how you look`은 «생김새»로 읽힌다 — 언제 쓰는 말인지로(검수 2026-08-23). */
  { id: "f-kitchen-banjuk", word: "dough", role: "distinctive", pos: "noun", rime: "",
    gloss: "Flour and water, all squished together.",
    syllables: [], onsetKey: "d", partnerIds: ["f-kitchen-jomul"] },
  { id: "f-kitchen-duribeon", word: "look", role: "distinctive", pos: "verb", talk: "share", rime: "ook",
    gloss: "You turn your head this way and that way.",
    syllables: [], onsetKey: "l", partnerIds: ["f-kitchen-apchima"] },
];

/** 마당 그네 (시드 2) */
const FAM_YARD_EN: WordEntry[] = [
  { id: "f-yard-jeopsi", word: "plate", role: "distinctive", pos: "noun", rime: "ate", branch: 1,
    gloss: "You put your food on it.",
    syllables: [], onsetKey: "p", partnerIds: ["f-yard-daemun"] },
  { id: "f-yard-daemun", word: "gate", role: "distinctive", pos: "noun", branch: 1, rime: "ate",
    gloss: "The big door in front of the house.",
    syllables: [], onsetKey: "g", partnerIds: ["f-yard-choinjong"] },
  { id: "f-yard-beodung", word: "wiggle", role: "distinctive", pos: "verb", branch: 0, rime: "",
    gloss: "You move and move to get out.",
    syllables: [], onsetKey: "w", partnerIds: ["f-yard-padak"] },
  /* 갈래 직접 지정 — `how you rise`는 아이가 할 몸짓이 아니다(검수 2026-08-23). */
  { id: "f-yard-chagok", word: "stack", role: "distinctive", pos: "verb", rime: "",
    gloss: "You put them up, one on top of another.",
    syllables: [], onsetKey: "s", partnerIds: ["f-yard-jeopsi"] },
  /* 🔴 `rise`는 «how you rise?»도 «say rise»도 약했다(전수 낭독). 그림은 **김이 오르는 것**이라
     그 사물 이름이 맞다 — 셀 수 없어서 관사가 안 붙는다(MASS_NOUNS). */
  { id: "f-yard-morak", word: "steam", role: "distinctive", pos: "noun", rime: "",
    gloss: "The warm white cloud that goes up from hot food.",
    syllables: [], onsetKey: "r", partnerIds: ["f-yard-teotbat"] },
  { id: "f-yard-padak", word: "flap", role: "distinctive", pos: "verb", rime: "ap",
    gloss: "Wings go up and down, fast!",
    syllables: [], onsetKey: "f", partnerIds: ["f-yard-mudangbeolle"] },
  { id: "f-yard-mudangbeolle", word: "bug", role: "distinctive", pos: "noun", branch: 0, rime: "ug",
    gloss: "A little red one with black spots.",
    syllables: [], onsetKey: "b", partnerIds: ["f-yard-jeommunui"] },
  { id: "f-yard-otmaemusae", word: "neat", role: "distinctive", pos: "adjective", rime: "",
    gloss: "Your clothes are straight and tidy now.",
    syllables: [], onsetKey: "n", partnerIds: ["f-yard-kkachibal"] },
  /* 🔴 `bell`이 아니다 — 그림은 **벽에 붙은 버튼**이지 손에 드는 종이 아니고(검수 지적),
     영어 본문도 `doorbell`이라 부른다(s2B). 운(-ell)을 얻으려고 그림을 바꾸지 않는다. */
  { id: "f-yard-choinjong", word: "doorbell", role: "distinctive", pos: "noun", rime: "",
    gloss: "Press it to say you are here. Ding dong!",
    syllables: [], onsetKey: "b", partnerIds: ["f-yard-daemun"] },
  { id: "f-yard-kkachibal", word: "toe", role: "distinctive", pos: "noun", rime: "",
    gloss: "You stand up high on your toes.",
    syllables: [], onsetKey: "t", partnerIds: ["f-yard-otmaemusae"] },
  { id: "f-yard-jeommunui", word: "spot", role: "distinctive", pos: "noun", branch: 0, rime: "ot",
    gloss: "Little round marks, all over.",
    syllables: [], onsetKey: "s", partnerIds: ["f-yard-mudangbeolle"] },
  { id: "f-yard-teotbat", word: "garden", role: "distinctive", pos: "noun", rime: "",
    gloss: "A small place where food grows.",
    syllables: [], onsetKey: "g", partnerIds: ["f-yard-morak"] },
];

/** 포근한 침대 (시드 3) */
const FAM_BED_EN: WordEntry[] = [
  { id: "f-bed-poljjak", word: "hop", role: "distinctive", pos: "verb", rime: "op",
    gloss: "Little jumps, up and up!",
    syllables: [], onsetKey: "h", partnerIds: ["f-bed-monggeul"] },
  { id: "f-bed-monggeul", word: "warm", role: "distinctive", pos: "adjective", rime: "arm",
    gloss: "Your heart feels soft and warm inside.",
    syllables: [], onsetKey: "w", partnerIds: ["f-bed-poljjak"] },
  { id: "f-bed-heurit", word: "fuzzy", role: "distinctive", pos: "adjective", rime: "",
    gloss: "Hard to see. Everything looks fuzzy.",
    syllables: [], onsetKey: "f", partnerIds: ["f-bed-nunkkeopul"] },
  { id: "f-bed-nunbora", word: "snow", role: "distinctive", pos: "noun", rime: "ow",
    gloss: "White snow flying all around in the wind.",
    syllables: [], onsetKey: "s", partnerIds: ["f-bed-changteul"] },
  { id: "f-bed-nunkkeopul", word: "eye", role: "distinctive", pos: "noun", rime: "",
    gloss: "It opens and closes when you sleep.",
    syllables: [], onsetKey: "e", partnerIds: ["f-bed-heurit"] },
  /* 갈래 직접 지정 — `one extra thing`은 «여분»으로 뜻이 샌다(검수 2026-08-23). */
  { id: "f-bed-euneunhi", word: "soft", role: "distinctive", pos: "adjective", rime: "",
    gloss: "Not too bright. The light spreads softly.",
    syllables: [], onsetKey: "s", partnerIds: ["f-bed-nunbora"] },
  /* 🔴 `extra`는 «여분»으로 읽히고 «When do you feel extra?»는 느낌말이 아니다(전수 낭독).
     유난히는 «다른 때보다 더»라 아이 말로는 special이 가깝다. */
  { id: "f-bed-yunanhi", word: "special", role: "distinctive", pos: "adjective", talk: "share", rime: "",
    gloss: "More than other days. Something special!",
    syllables: [], onsetKey: "e", partnerIds: ["f-bed-euneunhi"] },
  { id: "f-bed-deongdara", word: "follow", role: "distinctive", pos: "verb", rime: "ow",
    gloss: "You do it too, because your friend did.",
    syllables: [], onsetKey: "f", partnerIds: ["f-bed-poljjak"] },
  { id: "f-bed-changteul", word: "window", role: "distinctive", pos: "noun", rime: "ow",
    gloss: "You look outside through it.",
    syllables: [], onsetKey: "w", partnerIds: ["f-bed-nunbora"] },
  { id: "f-bed-gitteol", word: "feather", role: "distinctive", pos: "noun", rime: "",
    gloss: "A bird's soft, light little thing.",
    syllables: [], onsetKey: "f", partnerIds: ["f-bed-nunkkeopul"] },
];

/**
 * 범용 낱말 — 여러 책에 걸치는 것. 한국어판 `UNIVERSAL`과 **같은 id**를 쓴다.
 *
 * 🔴 처음엔 `u-hop`·`u-shine` 같은 **새 id**를 지어 붙였다가 되돌렸다(검수 지적 2026-08-23).
 * 그림은 `/assets/appendix/{id}.webp`이고 범용 그림은 한국어 id로만 구워져 있다
 * (`u-kungkwang`·`u-dugeun`·…). 새 id를 쓰면 **매 영어책의 다섯 낱말 중 둘이 그림 없이** 나간다 —
 * 게다가 범용은 여섯이 다 운을 가져서 3장 anchor로 자주 뽑히므로, 하필 «보상» 자리가 빈다.
 * 조용히 빠지는 결함이라(`onError`) 화면을 열어도 «원래 그런가 보다»로 보인다.
 * → 고유어와 **같은 규칙**으로 돌아온다: id는 한국어판 것, 낱말은 그 그림이 보여 주는 영어.
 *
 * 낱말은 되도록 운 가족을 채운다 — 어느 책이든 이 둘은 실리므로, 그 책의 고유어 셋에 운이
 * 하나도 없어도 3장이 설 수 있다.
 */
const UNIVERSAL_EN: WordEntry[] = [
  { id: "u-kungkwang", word: "bump", role: "universal", pos: "sound", rime: "ump",
    gloss: "A big heavy sound. Bump, bump!",
    syllables: [], onsetKey: "b", partnerIds: [] },
  /* 🔴 `beat`(동사)이면 «how you beat?»가 되어 «때린다»로 읽힌다(검수 전수 대입).
     두근두근은 몸으로 흉내 낼 것이 아니라 **마음 이야기**라 낱말째 바꾼다. */
  /* 갈래 직접 지정 — 용감한 «물건»은 집에 없다 — 마음말이다(검수 2026-08-23). */
  { id: "u-dugeun", word: "excited", role: "universal", pos: "adjective", talk: "share", rime: "",
    gloss: "Your heart goes fast, like it is dancing.",
    syllables: [], onsetKey: "b", partnerIds: [] },
  { id: "u-ssikssik", word: "brave", role: "universal", pos: "adjective", talk: "share", rime: "ave",
    gloss: "You are not afraid. You go and do it.",
    syllables: [], onsetKey: "b", partnerIds: [] },
  /* 갈래 직접 지정 — 뿌듯한 «물건»은 집에 없다 — 마음말이다(검수 2026-08-23). */
  { id: "u-salmyeosi", word: "slow", role: "universal", pos: "adjective", rime: "ow",
    gloss: "Soft and slow, so nobody hears.",
    syllables: [], onsetKey: "s", partnerIds: [] },
  { id: "u-ppudeus", word: "glad", role: "universal", pos: "adjective", talk: "share", rime: "ad",
    gloss: "Your heart feels full and happy.",
    syllables: [], onsetKey: "g", partnerIds: [] },
  /* `thank` 하나는 목적어가 없어 어색하다 — 아이가 실제로 말하는 형태로. */
  { id: "u-jumeok", word: "thank you", role: "universal", pos: "phrase", talk: "share", rime: "",
    gloss: "You say it when someone helps you.",
    syllables: [], onsetKey: "t", partnerIds: [] },
  /* 🔴 `did` 하나면 «how you did?»로 시제가 깨진다(검수). 아이가 실제로 외치는 말로 바꾼다. */
  { id: "u-bulkkeun", word: "did it", role: "universal", pos: "phrase", talk: "share", rime: "",
    gloss: "You tried and tried, and you did it!",
    syllables: [], onsetKey: "d", partnerIds: [] },
  { id: "u-banjjak", word: "bright", role: "universal", pos: "adjective", rime: "ight",
    gloss: "It shines on and off, again and again.",
    syllables: [], onsetKey: "b", partnerIds: [] },
  { id: "u-dahaeng", word: "count", role: "universal", pos: "verb", rime: "",
    gloss: "One, then one more. One at a time.",
    syllables: [], onsetKey: "c", partnerIds: [] },
  { id: "u-deundeun", word: "safe", role: "universal", pos: "adjective", rime: "",
    gloss: "Nothing bad happened. You are safe now.",
    syllables: [], onsetKey: "s", partnerIds: [] },
];

/** (theme, background) → 그 배경의 영어 고유어. 키는 한국어판과 같은 문자열이다. */
// ── adventure — 영어 표제어 (2026-08-28) ─────────────────────────────────
// 🔴 id·분기·**배열 순서**가 한국어판(wordDictionary.ts)과 1:1이다 — 선택기가 해시 뽑기라
//    순서가 어긋나면 한·영이 다른 낱말을 뽑고, 그림(한국어 id 파일)이 어긋난다.
// 초안 = gen_appendix_en_draft.ts → 그림 55장 육안 대조 후 수정: stream 배경 간 중복(개울물→brook),
// splash 중복(콰아아→roar), 반짝돌→blue stone(본문과 통일), 등불→lantern(본문 lantern),
// 빈자리→empty spot(지도의 빈칸이지 의자가 아니다), soft·bright는 가족판과 중복이라 fluffy·shining으로.
const ADV_FOREST_EN: WordEntry[] = [
  { id: "a-forest-sanchaekgil", word: "path", role: "distinctive", pos: "noun", rime: "",
    gloss: "A path is for walking, step by step.",
    syllables: [], onsetKey: "p", partnerIds: ["a-forest-poksin"] },
  { id: "a-forest-poksin", word: "fluffy", role: "distinctive", pos: "adjective", rime: "",
    gloss: "Fluffy things feel soft, like a pile of leaves.",
    syllables: [], onsetKey: "f", partnerIds: ["a-forest-sanchaekgil"] },
  { id: "a-forest-baseurak", word: "crunch", role: "distinctive", pos: "sound", rime: "",
    gloss: "Crunch! The sound of dry leaves under your feet.",
    syllables: [], onsetKey: "c", partnerIds: ["a-forest-sanchaekgil"] },
  { id: "a-forest-joyakdol", word: "pebble", role: "distinctive", pos: "noun", rime: "", branch: 0,
    gloss: "A pebble is a small, round stone.",
    syllables: [], onsetKey: "p", partnerIds: ["a-forest-banjjagi"] },
  { id: "a-forest-balgeoreum", word: "step", role: "distinctive", pos: "noun", rime: "", branch: 0, talk: "act",
    gloss: "A step is one move of your foot.",
    syllables: [], onsetKey: "s", partnerIds: ["a-forest-sanchaekgil"] },
  { id: "a-forest-keodaran", word: "big", role: "distinctive", pos: "adjective", rime: "ig", branch: 0,
    gloss: "Big means very, very large.",
    syllables: [], onsetKey: "b", partnerIds: ["a-forest-poksin"] },
  { id: "a-forest-doran", word: "whisper", role: "distinctive", pos: "verb", rime: "", branch: 0,
    gloss: "You whisper when you talk very softly.",
    syllables: [], onsetKey: "w", partnerIds: ["a-forest-iyagi"] },
  { id: "a-forest-iyagi", word: "story", role: "distinctive", pos: "noun", rime: "", branch: 0,
    gloss: "A story is something you tell or read.",
    syllables: [], onsetKey: "s", partnerIds: ["a-forest-doran"] },
  { id: "a-forest-banjjagi", word: "sparkle", role: "distinctive", pos: "noun", rime: "", branch: 0,
    gloss: "A sparkle is a tiny bit of shining light.",
    syllables: [], onsetKey: "s", partnerIds: ["a-forest-joyakdol"] },
  { id: "a-forest-deureureong", word: "snore", role: "distinctive", pos: "sound", rime: "", branch: 0, talk: "act",
    gloss: "A snore is the sound of deep, deep sleep.",
    syllables: [], onsetKey: "s", partnerIds: ["a-forest-keodaran"] },
  { id: "a-forest-tokkine", word: "bunny home", role: "distinctive", pos: "noun", rime: "", branch: 1, talk: "share",
    gloss: "The bunny home is where the bunny family lives.",
    syllables: [], onsetKey: "b", partnerIds: ["a-forest-keullobeo"] },
  { id: "a-forest-keullobeo", word: "clover", role: "distinctive", pos: "noun", rime: "", branch: 1,
    gloss: "A clover is a little plant with three round leaves.",
    syllables: [], onsetKey: "c", partnerIds: ["a-forest-kkotbanji"] },
  { id: "a-forest-gaeulmul", word: "brook", role: "distinctive", pos: "noun", rime: "ook", branch: 1, talk: "share",
    gloss: "A brook is a small stream of water.",
    syllables: [], onsetKey: "b", partnerIds: ["a-forest-mulungdeongi"] },
  { id: "a-forest-kkotbanji", word: "flower ring", role: "distinctive", pos: "noun", rime: "", branch: 1,
    gloss: "A flower ring is a ring made of flowers.",
    syllables: [], onsetKey: "f", partnerIds: ["a-forest-tokkine"] },
  { id: "a-forest-mulungdeongi", word: "puddle", role: "distinctive", pos: "noun", rime: "", branch: 1, talk: "share",
    gloss: "A puddle is rain water resting in a dip.",
    syllables: [], onsetKey: "p", partnerIds: ["a-forest-bitbangul"] },
  { id: "a-forest-bitbangul", word: "raindrop", role: "distinctive", pos: "noun", rime: "op", branch: 1, talk: "share",
    gloss: "A raindrop is one little drop of rain.",
    syllables: [], onsetKey: "r", partnerIds: ["a-forest-gaeulmul"] },
];

const ADV_STREAM_EN: WordEntry[] = [
  { id: "a-stream-mujigae", word: "rainbow", role: "distinctive", pos: "noun", rime: "ow", talk: "share",
    gloss: "A rainbow is a bridge of seven colors.",
    syllables: [], onsetKey: "r", partnerIds: ["a-stream-pokpo"] },
  { id: "a-stream-mulgogi", word: "fish", role: "distinctive", pos: "noun", rime: "",
    gloss: "A fish swims in the water with its fins.",
    syllables: [], onsetKey: "f", partnerIds: ["a-stream-sinaetga"] },
  { id: "a-stream-sinaetga", word: "stream", role: "distinctive", pos: "noun", rime: "", talk: "share",
    gloss: "A stream is a small river you can hop over.",
    syllables: [], onsetKey: "s", partnerIds: ["a-stream-mulsori"] },
  { id: "a-stream-kwaaa", word: "roar", role: "distinctive", pos: "sound", rime: "",
    gloss: "ROAR! The big sound of falling water.",
    syllables: [], onsetKey: "r", partnerIds: ["a-stream-pokpo"] },
  { id: "a-stream-mulsori", word: "water sound", role: "distinctive", pos: "noun", rime: "", talk: "share",
    gloss: "A water sound is what water says as it moves.",
    syllables: [], onsetKey: "w", partnerIds: ["a-stream-sinaetga"] },
  { id: "a-stream-naranhi", word: "together", role: "distinctive", pos: "adverb", rime: "",
    gloss: "Together means side by side, not alone.",
    syllables: [], onsetKey: "t", partnerIds: ["a-stream-bawi"] },
  { id: "a-stream-bawi", word: "rock", role: "distinctive", pos: "noun", rime: "ock",
    gloss: "A rock is a big, hard stone.",
    syllables: [], onsetKey: "r", partnerIds: ["a-stream-pokpo"] },
  { id: "a-stream-mulbora", word: "spray", role: "distinctive", pos: "noun", rime: "", branch: 0, talk: "share",
    gloss: "Spray is water flying up in tiny drops.",
    syllables: [], onsetKey: "s", partnerIds: ["a-stream-mujigae"] },
  { id: "a-stream-mulnori", word: "splash", role: "distinctive", pos: "sound", rime: "", branch: 0,
    gloss: "Splash! The happy sound of playing in water.",
    syllables: [], onsetKey: "s", partnerIds: ["a-stream-mulgogi"] },
  { id: "a-stream-jangnan", word: "playful", role: "distinctive", pos: "adjective", rime: "", branch: 0, talk: "act",
    gloss: "Playful means full of fun and little tricks.",
    syllables: [], onsetKey: "p", partnerIds: ["a-stream-mulnori"] },
  { id: "a-stream-galdae", word: "reed", role: "distinctive", pos: "noun", rime: "", branch: 1, talk: "share",
    gloss: "A reed is a tall grass that grows by water.",
    syllables: [], onsetKey: "r", partnerIds: ["a-stream-pokpo"] },
  { id: "a-stream-pokpo", word: "waterfall", role: "distinctive", pos: "noun", rime: "all", branch: 1, talk: "share",
    gloss: "A waterfall is water pouring down from high up.",
    syllables: [], onsetKey: "w", partnerIds: ["a-stream-kwaaa"] },
];

const ADV_HILL_EN: WordEntry[] = [
  { id: "a-hill-mindeulle", word: "dandelion", role: "distinctive", pos: "noun", rime: "",
    gloss: "A dandelion is a yellow flower that turns white and fluffy.",
    syllables: [], onsetKey: "d", partnerIds: ["a-hill-hwiiing"] },
  { id: "a-hill-ganjireowo", word: "ticklish", role: "distinctive", pos: "adjective", rime: "",
    gloss: "Ticklish means a touch makes you giggle.",
    syllables: [], onsetKey: "t", partnerIds: ["a-hill-mindeulle"] },
  { id: "a-hill-hwiiing", word: "whoosh", role: "distinctive", pos: "sound", rime: "",
    gloss: "Whoosh! The sound of wind rushing by.",
    syllables: [], onsetKey: "w", partnerIds: ["a-hill-mindeulle"] },
  { id: "a-hill-saehayake", word: "white", role: "distinctive", pos: "adjective", rime: "", branch: 0,
    gloss: "White is the color of snow and dandelion fluff.",
    syllables: [], onsetKey: "w", partnerIds: ["a-hill-mindeulle"] },
  { id: "a-hill-majimak", word: "last", role: "distinctive", pos: "noun", rime: "", branch: 0, talk: "share",
    gloss: "Last means the very end one.",
    syllables: [], onsetKey: "l", partnerIds: ["a-hill-bomuljido"] },
  { id: "a-hill-dallideon", word: "run", role: "distinctive", pos: "verb", rime: "un", branch: 0,
    gloss: "You run when you move fast on your feet.",
    syllables: [], onsetKey: "r", partnerIds: ["a-hill-hwiiing"] },
  { id: "a-hill-bomuljido", word: "treasure map", role: "distinctive", pos: "noun", rime: "", branch: 0,
    gloss: "A treasure map shows where treasure hides.",
    syllables: [], onsetKey: "t", partnerIds: ["a-hill-chanchanhi"] },
  { id: "a-hill-chanchanhi", word: "check", role: "distinctive", pos: "verb", rime: "", branch: 0,
    gloss: "You check something by looking slowly and well.",
    syllables: [], onsetKey: "c", partnerIds: ["a-hill-bomuljido"] },
  { id: "a-hill-binjari", word: "empty spot", role: "distinctive", pos: "noun", rime: "", branch: 0,
    gloss: "An empty spot is a space with nothing in it yet.",
    syllables: [], onsetKey: "e", partnerIds: ["a-hill-majimak"] },
  { id: "a-hill-gasinamu", word: "thorn bush", role: "distinctive", pos: "noun", rime: "", branch: 1, talk: "share",
    gloss: "A thorn bush is a bush with sharp points.",
    syllables: [], onsetKey: "t", partnerIds: ["a-hill-jangaji"] },
  { id: "a-hill-jogakdeul", word: "piece", role: "distinctive", pos: "noun", rime: "", branch: 1,
    gloss: "A piece is one small part of something bigger.",
    syllables: [], onsetKey: "p", partnerIds: ["a-hill-bitalgil"] },
  { id: "a-hill-bitalgil", word: "slope", role: "distinctive", pos: "noun", rime: "", branch: 1, talk: "share",
    gloss: "A slope is a path that leans up or down.",
    syllables: [], onsetKey: "s", partnerIds: ["a-hill-jogakdeul"] },
  { id: "a-hill-jangaji", word: "twig", role: "distinctive", pos: "noun", rime: "ig", branch: 1,
    gloss: "A twig is a thin little branch from a tree.",
    syllables: [], onsetKey: "t", partnerIds: ["a-hill-gasinamu"] },
  { id: "a-hill-yeonjul", word: "kite string", role: "distinctive", pos: "noun", rime: "", branch: 1,
    gloss: "A kite string is the long string that holds a kite.",
    syllables: [], onsetKey: "k", partnerIds: ["a-hill-hwolhwol"] },
  { id: "a-hill-hwolhwol", word: "fly", role: "distinctive", pos: "verb", rime: "y", branch: 1,
    gloss: "To fly is to go up, up into the sky.",
    syllables: [], onsetKey: "f", partnerIds: ["a-hill-yeonjul"] },
];

const ADV_CAVE_EN: WordEntry[] = [
  { id: "a-cave-meari", word: "echo", role: "distinctive", pos: "noun", rime: "", talk: "share",
    gloss: "An echo is your own sound coming back to you.",
    syllables: [], onsetKey: "e", partnerIds: ["a-cave-deungbul"] },
  { id: "a-cave-mulbangul", word: "drop", role: "distinctive", pos: "noun", rime: "op",
    gloss: "A drop is a tiny round bit of water.",
    syllables: [], onsetKey: "d", partnerIds: ["a-cave-deungbul"] },
  { id: "a-cave-degul", word: "roll", role: "distinctive", pos: "verb", rime: "",
    gloss: "Round things roll over and over.",
    syllables: [], onsetKey: "r", partnerIds: ["a-cave-mulbangul"] },
  { id: "a-cave-deungbul", word: "lantern", role: "distinctive", pos: "noun", rime: "",
    gloss: "A lantern is a little light you carry in the dark.",
    syllables: [], onsetKey: "l", partnerIds: ["a-cave-mulbangul"] },
  { id: "a-cave-geuryeojyeo", word: "draw", role: "distinctive", pos: "verb", rime: "", branch: 0,
    gloss: "You draw a picture with lines and colors.",
    syllables: [], onsetKey: "d", partnerIds: ["a-cave-hanadul"] },
  { id: "a-cave-chajanael", word: "find", role: "distinctive", pos: "verb", rime: "", branch: 0, talk: "share",
    gloss: "You find something that was hiding.",
    syllables: [], onsetKey: "f", partnerIds: ["a-cave-geuryeojyeo"] },
  { id: "a-cave-eodukhan", word: "dim", role: "distinctive", pos: "adjective", rime: "", branch: 0, talk: "share",
    gloss: "Dim means only a little bit of light.",
    syllables: [], onsetKey: "d", partnerIds: ["a-cave-deungbul"] },
  { id: "a-cave-hanadul", word: "one by one", role: "distinctive", pos: "adverb", rime: "", branch: 0, talk: "share",
    gloss: "One by one means one at a time, in order.",
    syllables: [], onsetKey: "o", partnerIds: ["a-cave-geuryeojyeo"] },
  { id: "a-cave-sechage", word: "strong", role: "distinctive", pos: "adjective", rime: "ong", branch: 0,
    gloss: "Strong means full of power, like a big wind.",
    syllables: [], onsetKey: "s", partnerIds: ["a-cave-meari"] },
  { id: "a-cave-banjjakdol", word: "blue stone", role: "distinctive", pos: "noun", rime: "", branch: 1,
    gloss: "The blue stone shines with a little blue light.",
    syllables: [], onsetKey: "b", partnerIds: ["a-cave-meari"] },
  { id: "a-cave-nunbusige", word: "shining", role: "distinctive", pos: "adjective", rime: "ing", branch: 1, talk: "share",
    gloss: "Shining means giving off bright, bright light.",
    syllables: [], onsetKey: "s", partnerIds: ["a-cave-banjjakdol"] },
  { id: "a-cave-pyeongpyeonghan", word: "flat", role: "distinctive", pos: "adjective", rime: "at", branch: 1,
    gloss: "Flat means smooth with no bumps.",
    syllables: [], onsetKey: "f", partnerIds: ["a-cave-gallimgil"] },
  { id: "a-cave-gallimgil", word: "fork", role: "distinctive", pos: "noun", rime: "", branch: 1, talk: "share",
    gloss: "A fork in the path is where it splits in two.",
    syllables: [], onsetKey: "f", partnerIds: ["a-cave-meari"] },
  { id: "a-cave-ureumsori", word: "cry", role: "distinctive", pos: "sound", rime: "y", branch: 1,
    gloss: "A cry is the sound of someone feeling sad.",
    syllables: [], onsetKey: "c", partnerIds: ["a-cave-banjjakdol"] },
];

export const EN_DISTINCTIVE: Record<string, WordEntry[]> = {
  "family/거실 소파": FAM_SOFA_EN,
  "family/고소한 부엌": FAM_KITCHEN_EN,
  "family/마당 그네": FAM_YARD_EN,
  "family/포근한 침대": FAM_BED_EN,
  "adventure/숲속 산책길": ADV_FOREST_EN,
  "adventure/시냇가": ADV_STREAM_EN,
  "adventure/초록 언덕": ADV_HILL_EN,
  "adventure/깜깜 동굴": ADV_CAVE_EN,
};

export const EN_UNIVERSAL: WordEntry[] = UNIVERSAL_EN;

/** 그 배경의 영어 고유어. 아직 안 옮긴 테마면 빈 배열 — 호출부가 한국어로 떨어뜨린다. */
export function enDistinctiveWordsFor(theme: string, background: string, branch: 0 | 1): WordEntry[] {
  const pool = EN_DISTINCTIVE[`${theme}/${background}`] ?? [];
  // 분기 꼬리표가 붙은 표제어는 그 분기의 책에만 실린다(한국어판과 같은 규칙).
  return pool.filter((w) => w.branch === undefined || w.branch === branch);
}
