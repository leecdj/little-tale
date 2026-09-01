/**
 * check_chat_shape.ts — 영어 챗 저작이 **문장 모양 계약**을 지키는지 잰다.
 *
 * ## 왜 필요한가 (2026-08-31)
 * 조각은 프레임 **한가운데**에 꽂힌다. 뜻이 맞아도 모양이 틀리면 비문이 된다:
 *   `We ${value}!`            ← value가 원형이면 "We hug tight and say goodnight!"… 는 되지만
 *                                대문자로 시작하면 "We Hug tight…!"가 된다
 *   `Should we ${qFrag}?`     ← qFrag가 과거형이면 "Should we tiptoed past the sofa?"
 *   `This is ${background}.`  ← 배경이 문장이면 "This is The living room is here."
 *
 * 의미 감사(`audit_chat_en.ts`)가 뜻을 고치면서 모양을 깨뜨린 일이 실제로 있었다
 * (value 134개 중 34개가 과거형이 아니게 됨). 그래서 **뜻과 모양을 따로 잰다.**
 *
 * 사용: node scripts/check_chat_shape.ts [lang] [--list]
 */
import { readFileSync, existsSync } from "node:fs";
import { chatKindOf } from "./chatKind.ts";
import { turnOf } from "./chatTurn.ts";

const lang = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "en";
const FILE = `docs/content/chat-i18n/${lang}.json`;
if (!existsSync(FILE)) { console.error(`저작이 없다: ${FILE}`); process.exit(1); }

/** 불규칙 과거형 — `-ed`로 안 끝나는 것만. */
const PAST = new Set(["was", "were", "had", "did", "went", "came", "got", "said", "saw", "made", "took",
  "gave", "found", "held", "stood", "sat", "ran", "felt", "kept", "left", "told", "thought", "brought",
  "began", "broke", "caught", "chose", "fell", "flew", "forgot", "grew", "heard", "hid", "knew", "lost",
  "met", "paid", "rode", "rose", "sang", "slept", "spoke", "spent", "stuck", "swam", "swung", "threw",
  "woke", "wore", "won", "wrote", "drew", "slid", "shook", "crept", "knelt", "ate", "blew", "shone",
  "put", "let", "cut", "hit", "set", "read", "lit", "hung", "dug", "spun", "leapt", "sped",
  // 원형과 과거형이 같은 동사 — 이걸 빼면 «spread the blanket»이 원형으로 오판된다.
  "spread","shut","split","burst","cost","hurt","quit","cast","beat",
  // -ed로 안 끝나는 과거형을 더 채운다 — 빠지면 «과거형이 아니다»로 오탐이 난다.
  "laid","paid","fled","held","meant","felt","built","sent","lent","bent","swept","wept","dealt","knelt","leant",
  "rang","drank","sank","swam","began","rose","froze","stole","wove","tore","wore","bore",
  /**
   * 2026-09-01 · 자연스러움 재저작이 드러낸 누락. `struck`·`snuck`은 흔한 과거형인데 없어서
   * 「과거형이 아니다」로 **오탐**이 났다. 게이트가 틀리면 저작을 그 오탐에 맞춰 고치게 되고,
   * 그건 자를 문장에 맞추는 게 아니라 **문장을 잘못된 자에 맞추는** 것이다.
   */
  "struck","snuck","clung","flung","stung","strode","swore","spun","split","shrank","sprang"]);

/** 첫 «동사» — 앞에 붙은 부사(-ly)를 건너뛴다. «softly held»를 원형으로 오판하던 자리다. */
/** 원형과 과거형이 같은 동사 — 시제를 **판정할 수 없다**. 어느 쪽으로 쓰든 옳다. */
const INVARIANT = new Set(["put","cut","set","hit","let","read","spread","shut","split","burst","cost","hurt","quit","cast","beat",
  // "lay"는 «lie(눕다)의 과거»이면서 «lay(놓다)의 원형»이다 — 문맥 없이는 못 가른다.
  "lay",
  // wet/wet/wet · cost/cost/cost 류 — 원형과 과거형이 같다.
  "wet","bet","fit","shed","rid"]);
const first = (s: string) => {
  const ws = s.trim().toLowerCase().split(/[\s-]+/).map((w) => w.replace(/[^a-z]/g, "")).filter(Boolean);
  /** 동사 앞에 올 수 있는 것들 — 부사(-ly)·수량사·소리말. 이걸 동사로 오인하면 오탐이 난다
   *  («all waved our hands»의 all, «heave-ho lifted»의 heave). */
  const SKIP = new Set(["all", "both", "then", "so", "just", "now", "also", "even", "again",
    "together", "up", "down", "off", "out", "away", "back", "heave", "ho", "ta", "da", "la"]);
  for (const w of ws) { if (!w.endsWith("ly") && !SKIP.has(w)) return w; }
  return ws[0] ?? "";
};
const isPast = (s: string) => { const w = first(s); return w.endsWith("ed") || PAST.has(w); };
/** 이모지·따옴표를 건너뛴 첫 «글자»가 대문자인가. */
const startsUpper = (s: string) => {
  const m = s.trim().match(/[A-Za-z]/);
  return !!m && m[0] === m[0].toUpperCase();
};


/**
 * 밀리가 **말하는** 줄 — 영어는 주어를 못 지운다.
 * 한국어는 「살금살금 건넜어」로 끝나지만 영어 «Tiptoed quietly.»는 파편이다.
 * (편집장 지적 2026-08-31 — 「Walked like a bird! Walked without slipping.」)
 */
const SPOKEN_PROSE = new Set(["result", "bubble", "greeting", "summary"]);
/** 주어 없이 바로 과거동사로 시작하는 문장을 잡는다. 따옴표 안 외침("Found it!")은 정상이다. */
const BARE_PAST = /^(walked|took|tiptoed|held|got|went|ran|jumped|looked|pulled|pushed|blew|caught|opened|closed|climbed|hid|waited|shook|turned|spread|placed|brought|carried|dropped|picked|reached|stepped|started|made|gave|found|sat|stood|moved|covered|lifted|rolled|swung|waved|patted|peeked|sniffed|wagged|smiled|laughed|shouted|called|sang|danced|clapped|hopped|slid|bowed|waddled|blew|threw|flew|hung|put)\b/i;
function barePastSentences(en: string): string[] {
  // ⚠️ «…»·«...»는 문장 끝이 아니라 **한 문장 안의 뜸**이다. 여기서 자르면
  //    «we... took the ball out!»의 뒷조각이 주어 없는 문장으로 오인된다.
  return en.replace(/\.{3}|…/g, "\u0001")
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.replace(/\u0001/g, "…"))
    .map((x) => x.trim())
    .filter((x) => x && !/^["'“”‘’]/.test(x))          // 따옴표로 열리면 인용 — 파편이 아니다
    // 🔴 이름 토큰({주인공}·{이름})이 앞에 오면 **그게 주어다** — 벗겨내면 오탐이 난다.
    .filter((x) => !/^\{[^}]*\}/.test(x.trim()))
    /**
     * 🔴 **동사 앞에 붙은 부사·소리말을 건너뛰고 본다** (검수 지적 2026-09-01).
     * 옛 판은 문장 맨 앞의 구두점만 벗기고 그 자리에서 `^` 앵커로 봤다. 그래서
     * 「Woo~ Waved my arms…」·「Quickly hid my things…」처럼 **동사가 첫 낱말이 아니면**
     * 주어가 없어도 통과했다 — 네 줄이 그렇게 살아남았다.
     * 바로 위 `first()`는 이미 같은 SKIP 처리를 하고 있었는데 여기만 안 했다.
     */
    .filter((x) => BARE_PAST.test(stripLead(x)));
}

/**
 * 문장 앞의 «동사가 아닌 것»을 걷어낸다 — 구두점·이모지, 그리고 부사(-ly)·소리말·접속부사.
 * ⚠️ 이름 토큰은 **걷어내지 않는다**. 그건 주어이고, 벗기면 주어 없는 문장으로 오인된다
 *    (그래서 위 filter가 `{…}`로 시작하는 문장을 먼저 뺀다).
 */
function stripLead(x: string): string {
  let t = x.replace(/^[^A-Za-z{]*/, "");
  for (;;) {
    const m = t.match(/^([A-Za-z]+)[^A-Za-z]*/);
    if (!m) return t;
    const w = m[1].toLowerCase();
    if (!w.endsWith("ly") && !LEAD_SKIP.has(w)) return t;
    t = t.slice(m[0].length);
  }
}

/** 동사 앞에 올 수 있는 말 — 부사(-ly는 규칙으로)·소리말·접속부사. `first()`의 SKIP과 같은 뜻이다. */
const LEAD_SKIP = new Set(["all", "both", "then", "so", "just", "now", "also", "even", "again",
  "together", "up", "down", "off", "out", "away", "back", "heave", "ho", "ta", "da", "la",
  "woo", "whoa", "wow", "oh", "ah", "aha", "yay", "oops", "phew", "whoosh", "splash", "boing",
  "hop", "tap", "pat", "swish", "thud", "pop", "crunch", "zoom", "whee", "yippee", "hooray"]);

type Bad = { key: string; kind: string; why: string; en: string };
const bad: Bad[] = [];
const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en?: string }>;
let checked = 0;

for (const [key, v] of Object.entries(data)) {
  const en = v.en?.trim();
  if (!en) continue;
  const kind = chatKindOf(key);
  checked++;
  const bare = first(en);
  const undecidable = INVARIANT.has(bare);   // 시제를 판정할 수 없는 동사
  if (kind === "value") {
    // `We ___!` 자리 — 과거형 동사구, 문장 한가운데라 소문자로 시작한다
    if (!undecidable && !isPast(en)) bad.push({ key, kind, why: "과거형이 아니다 (We ___! 자리)", en });
    else if (startsUpper(en)) bad.push({ key, kind, why: "문장 한가운데인데 대문자로 시작한다", en });
  } else if (kind === "qFrag") {
    // `Should we ___?` 자리 — 동사원형구
    if (!undecidable && isPast(en)) bad.push({ key, kind, why: "과거형이다 (Should we ___? 자리)", en });
    else if (startsUpper(en)) bad.push({ key, kind, why: "문장 한가운데인데 대문자로 시작한다", en });
  } else if (kind === "background") {
    // `This is ___.` 자리 — 명사구
    if (/[.!?]$/.test(en)) bad.push({ key, kind, why: "문장이다 (This is ___. 자리엔 명사구)", en });
    else if (startsUpper(en)) bad.push({ key, kind, why: "문장 한가운데인데 대문자로 시작한다", en });
  }
  /**
   * 🔴 **문장 한가운데 꽂히는 조각은 종결부호로 끝나지 않는다.**
   * `We ${value}!`·`Should we ${qFrag}?`·`This is ${background}.` 자리라
   * 조각이 마침표를 달고 오면 «We held the bear's hand tight.! …»가 된다.
   * ⚠️ 지금까지 안 터진 것은 계약이 아니라 **우연**이었다 — 형제 `result`가 가리거나
   *    Q10이 마지막 턴이라 다음 렌더가 없었다(검수 지적 2026-09-01).
   */
  if ((kind === "value" || kind === "qFrag" || kind === "background") && /[.!?]$/.test(en)) {
    bad.push({ key, kind, why: "종결부호로 끝난다 (프레임에 꽂으면 구두점이 겹친다)", en });
  }
  /**
   * 🔴 **한 문구 안에서 같은 사람을 두 이름으로 부르지 않는다.**
   * `{주인공}`이 든 문구에 서술 «I»가 같이 있으면 아이가 읽을 때 배우가 둘로 갈린다:
   * 「As I turned the pages … {주인공} stopped … I could not move」— 세 문장, 한 사람, 두 이름.
   *
   * 왜 생겼나: 인칭 패스가 «밀리가 «나»라고 말한다»(편집장 판정)를 서술에 적용했는데,
   * `{주인공}` 토큰이 든 문구는 **배우가 주인공이지 밀리가 아니다**. 패스가 그 구분을 안 했다.
   * 30건이 게이트를 다 통과한 채 살아 있었다 — 모양도 어휘도 멀쩡했기 때문이다.
   *
   * ⚠️ **따옴표 안은 뺀다** — 「"I heard your wish~" the star whispered」의 «I»는 별님이다.
   */
  {
    const narration = en.replace(/"[^"]*"/g, " ");
    if (en.includes("{주인공}") && /\b(?:I|my|me|myself)\b/.test(narration)) {
      bad.push({ key, kind, why: "{주인공}과 서술 «I»가 한 문구에 같이 있다 (배우가 둘로 갈린다)", en });
    }
  }
  /**
   * 🔴 **카드 그림문자는 번역에서 사라지면 안 된다.**
   * 한국어 카드는 「🦄 아기 유니콘이랑 같이 가자!」처럼 **그림 하나 + 말 한 줄**이다.
   * 그 그림이 4~8세에게는 글자보다 먼저 읽히는 신호인데, 영어판 **249장에서 통째로 사라져
   * 있었다**(라이브 실측 2026-09-01 — 같은 카드가 한국어 아이에겐 그림, 영어 아이에겐 맨 글자).
   * 818장 중 569장은 지켜졌으니 «없애기로 한 것»도 아니었다 — 그냥 샜다.
   */
  if (kind === "display" && v.ko) {
    const lead = /^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]+/u;
    if (lead.test(v.ko) && !lead.test(en)) {
      bad.push({ key, kind, why: "한국어 카드엔 있는 그림문자가 영어에서 사라졌다", en });
    }
  }
  /**
   * 🔴 **인칭을 바꾸다 문법이 깨진 자리** (편집장 지적 2026-09-01).
   *
   *     Today, I're going to play a fun game!
   *
   * `we're → I'm` 치환이 `we` 하나만 바꾸고 `'re`를 남겼다. 다섯 줄이 이 꼴로 라이브 직전까지
   * 갔다 — 모양·어휘·인물 게이트가 전부 통과시켰다. **주어를 바꾸면 동사가 따라와야 한다**는
   * 것을 아무도 안 봤기 때문이다.
   *
   * 인칭 패스는 앞으로도 돈다(편집장 판정이 바뀔 때마다). 그래서 규칙으로 고정한다.
   */
  {
    const bad2 = [
      [/\bI['’]re\b/, "I're — 주어만 바꾸고 동사를 안 바꿨다 (I'm)"],
      [/\bI are\b/, "I are (I am)"],
      [/\bI were\b/, "I were (I was)"],
      [/\bI has\b/, "I has (I have)"],
      [/\bwe['’]m\b/i, "we'm (we're)"],
      [/\bwe am\b/i, "we am (we are)"],
      [/\bthey['’]s\b/i, "they's (they're)"],
      /**
       * 🔴 `Shall`은 **내 저작 프롬프트가 스스로 금지한 말**이다(「adult, formal English.
       * Never use it」). 그런데 아홉 곳이 그대로 나갔다 — 검수가 다섯을 짚었고 훑어 보니 아홉이었다.
       * 프롬프트에 적은 금칙은 지켜지지 않는다. **기계가 봐야 지켜진다.**
       */
      [/\bShall (I|we|you)\b/i, "Shall — 4~8세 영어가 아니다 (Want to…? / Should we…?)"],
    ] as const;
    for (const [rx, why] of bad2) {
      if (rx.test(en)) bad.push({ key, kind, why: `주어-동사 불일치: ${why}`, en });
    }
    /** 한 문장 안에서 «my»와 «our»가 섞이면 누구 것인지 갈린다. */
    const narr = en.replace(/"[^"]*"/g, " ");
    if (/\bmy\b/.test(narr) && /\bour\b/.test(narr)) {
      bad.push({ key, kind, why: "한 문구에 my와 our가 섞였다 (누구 것인지 갈린다)", en });
    }
  }
  if (kind === "question") {
    if (!en.endsWith("?")) bad.push({ key, kind, why: "물음표로 안 끝난다", en });
  }
  /**
   * 🔴 **작별 대목(Q10)에서 «인사»는 goodbye다.**
   * 한 줄만 떼어 보면 「인사하자」는 hi도 맞아서, 한 줄씩 보는 감사도 대목 단위 감사도
   * 이걸 놓쳤다(2026-08-31 편집장이 잡음 — 「이마를 콩 맞대고 인사하자」→ `say hi`).
   * 기계 판정이 두 번 놓친 부류라 **규칙으로 고정한다.**
   */
  if (turnOf(key) === 10 && /\b(say|said|saying)\s+(hi|hello)\b/i.test(en)) {
    bad.push({ key, kind, why: "작별 대목인데 인사말이 hi/hello다 (goodbye여야 한다)", en });
  }

  if (SPOKEN_PROSE.has(kind)) {
    for (const frag of barePastSentences(en)) {
      bad.push({ key, kind, why: "주어 없이 과거동사로 시작한다 (영어는 주어를 못 지운다)", en: frag });
    }
  }

  /**
   * 🔴 **주인공은 성별이 없다.** 아이가 지은 캐릭터라 he/she/they 중 무엇인지 아무도 모른다.
   * 그래서 대명사로 부르지 않고 **이름을 반복**한다(편집장 지적 — 책 세션 2026-08-31).
   * 챗은 밀리가 «we/you»로 말해 대체로 안전하지만, 3인칭 서술(요약)이 새는 자리다.
   * ⚠️ they/them이 **사물이나 조력자 둘**을 가리키는 것은 정상이라, `{주인공}`이 같은 줄에
   *    있을 때만 본다 — 그 줄에서 대명사가 누구를 가리키는지 기계가 가릴 수 없기 때문이다.
   */
  if (/\{주인공\}/.test(en) && /\b(he|she|his|her|him|hers|their|theirs)\b/i.test(en)) {
    bad.push({ key, kind, why: "주인공을 대명사로 부른다 (성별을 모른다 — 이름을 반복할 것)", en });
  }

  /**
   * 🔴 **서술은 과거다.** 한국어 「-니·-더니·-자」는 «했더니 이런 게 있더라»는 **발견**을 여는데,
   * `When A, B`(현재형)로 옮기면 «그럴 때마다 그렇다»는 일반 규칙이 된다 — 이야기가 설명문이 된다.
   * (편집장 지적 2026-09-01 — 「손전등을 비추니」 → `When I shine the light, the teddy is stuck`)
   */
  if (SPOKEN_PROSE.has(kind) && /\bWhen (I|we|you) (shine|look|open|push|pull|touch|press|blow|throw|shake|turn|lift|drop|hold|see|go|come|run|walk|jump|say|call|find)\b/i.test(en)) {
    bad.push({ key, kind, why: "서술이 현재형 When 절이다 (발견의 박자가 죽는다 — 과거로)", en });
  }

  /**
   * **카드 문구 길이** — 실측으로 정한 상한이다(추정 아님).
   *
   * 카드는 한국어 최장 **24자** 기준으로 설계됐는데 영어는 최장 **57자**로 2.4배다.
   * 그래서 브라우저로 직접 쟀다(2026-09-01, `/_design` · 최장 4장 · 390×844와 1440×900):
   *   `scrollHeight === clientHeight` — **잘림 0**. 카드가 세로로 늘어 3줄까지 받아낸다.
   *
   * 그래서 «자르지 마라»가 아니라 «**재 본 데까지만**»이 상한이다. 65자는 실측 57에
   * 여유를 둔 값 — 넘으면 4줄이 되어 카드 높이가 다시 커지므로 그때 또 재야 한다.
   */
  if (kind === "display" && en.length > 65) {
    bad.push({ key, kind, why: `카드 문구가 ${en.length}자 (실측 상한 65 — 넘으면 브라우저로 다시 잴 것)`, en });
  }

  // 토큰 보존은 종류를 안 가린다
  const koTokens = (v.ko.match(/\{[^}]*\}/g) ?? []).map((t) => t.replace(/:[^}]*/, ""));
  for (const t of new Set(koTokens)) {
    if (!en.includes(t)) bad.push({ key, kind, why: `이름 토큰 ${t}가 사라졌다`, en });
  }
}

console.log(`영어 챗 모양 계약 — ${checked}개 검사 · 어긋남 ${bad.length}개`);
if (bad.length && process.argv.includes("--list")) {
  const byWhy = new Map<string, Bad[]>();
  for (const b of bad) { const k = b.why.replace(/\{[^}]*\}/, "{토큰}"); (byWhy.get(k) ?? byWhy.set(k, []).get(k)!).push(b); }
  for (const [why, list] of byWhy) {
    console.log(`\n  ${why} — ${list.length}개`);
    for (const b of list.slice(0, 8)) console.log(`    ${b.key}\n      ${b.en.slice(0, 70)}`);
  }
}
if (bad.length) {
  console.error(`\n❌ 모양 계약 위반 ${bad.length}개 — 프레임에 꽂으면 비문이 된다`);
  process.exit(1);
}
console.log("\n✅ 통과");
