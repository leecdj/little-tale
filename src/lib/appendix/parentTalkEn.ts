import type { TalkPrompt } from "./parentTalk.ts";
import type { WordEntry } from "./appendixTypes.ts";

/**
 * parentTalkEn.ts — 부록 **4장(질문하기)의 영어판.**
 *
 * ## 왜 한국어판에 인자를 하나 더 다는 대신 파일을 나눴나
 * 한국어판(`parentTalk.ts`)은 **한국어 문법에 매여 있다** — 받침으로 조사를 고르고(`josa`),
 * 이름에 `이도`를 붙이고(`withIdo`), 품사를 `명사`·`의태어` 같은 **한국어 이름**으로 가른다.
 * 그 함수들 안에 `if (lang === "en")`을 심으면 두 문법이 한 함수에서 싸운다.
 * 자리를 나누고 **같은 계약**(`TalkPrompt` · 갈래 셋)만 공유한다.
 *
 * ## 갈래는 같다 — 아이가 몸으로 하는 일이 언어를 안 타기 때문이다
 *   fetch = 집에서 그런 것을 찾아온다  ·  act = 그 몸짓을 해 본다  ·  share = 내 이야기를 한다
 * 정답이 없는 자리라는 것도 같다(§3.5). 마지막 장을 «지는 판»으로 만들지 않는다.
 *
 * ## 🔴 품사가 갈래를 못 고르는 자리가 있다 — 전수 대입에서 드러났다
 * 검수가 53개 표제어를 네 틀에 전부 넣어 보고 비문을 찾았다(2026-08-23):
 *   `did`(해냈다) → `Can you show me how you did?`   — 시제가 깨진다
 *   `beat`(두근두근) → `how you beat?`               — 심장이 뛰는 것이지 때리는 것이 아니다
 *   `brave`(씩씩하게) → `one brave thing`            — 용감한 «물건»은 집에 없다
 * 한국어는 의태어·감탄사가 **품사 이름 안에** 있어서 품사로 갈래를 고를 수 있었는데,
 * 영어 품사(noun/verb/adjective)는 그 정보를 안 나른다.
 * → 어긋나는 낱말은 사전이 `talk`로 **직접 말한다**(`WordEntry.talk`). 품사는 기본값일 뿐이다.
 *
 * ## 어투
 * 부모가 아이에게 **소리 내어 건네는 말**이다. 짧고, 아이가 아는 낱말로, 물음표로 끝난다.
 */

/** 영어 품사 → 기본 갈래. 낱말이 `talk`로 직접 말하면 그쪽이 이긴다. */
export function kindForPosEn(pos: string): TalkPrompt["kind"] {
  if (pos === "noun" || pos === "adjective") return "fetch";
  if (pos === "verb") return "act";
  /* sound(소리말)는 흉내를 시키지 않고 **자기 이야기**를 하게 한다 —
     한국어판이 의태어를 act에서 share로 옮긴 것과 같은 판단(연기를 시키지 않는다). */
  return "share";
}

/** 갈래 이름 — 화면의 작은 꼬리표. 한국어판 `TALK_PROMPTS`의 영어판. */
export const TALK_PROMPTS_EN: readonly TalkPrompt[] = [
  { kind: "fetch", label: "Go and find" },
  { kind: "act", label: "Try it" },
  { kind: "share", label: "Tell me" },
] as const;

type TalkEntry = Pick<WordEntry, "word" | "pos"> & { talk?: WordEntry["talk"] };

export function promptForWordEn(entry: TalkEntry): TalkPrompt {
  const kind = entry.talk ?? kindForPosEn(entry.pos);
  return TALK_PROMPTS_EN.find((p) => p.kind === kind) ?? TALK_PROMPTS_EN[0];
}

/**
 * **셀 수 없는 것들** — 관사를 안 붙인다. `a flour`·`a dough`·`a snow`가 나왔다(전수 낭독에서).
 * 문법 검사로는 안 걸린다(관사와 첫소리는 맞으니까) — **읽어 봐야 걸리는 자리**라 목록으로 둔다.
 */
const MASS_NOUNS = new Set(["flour", "dough", "snow", "steam", "water", "milk", "rain", "sand", "bread", "rice", "lettuce", "foam", "grass", "dirt", "writing",
  /* [3테마 영어 부록 2026-09-01] 새 표제어에서 `a paint`·`a mud`·`a clay`가 나왔다(검수 실행 검증). */
  "paint", "clay", "gravel", "stardust", "moss", "glitter", "mud", "paper", "laughter", "teasing"]);

/**
 * 명사 앞자리 — 셀 수 없으면 관사 없이, 아니면 첫 소리에 맞는 관사와 함께.
 *
 * 🔴 **복합어는 끝 단어로도 본다**(2026-09-01). 정확일치만 보던 옛 판정은 `tall grass`를 놓쳤다 —
 * `grass`는 이미 목록에 있었는데 **문자열이 달라서** `a tall grass`가 나갔다. 영어의 가산성은
 * 머리 단어(마지막 명사)가 정한다.
 */
export function nounPhrase(word: string): string {
  const w = word.trim().toLowerCase();
  const head = w.split(/\s+/).at(-1) ?? w;
  return MASS_NOUNS.has(w) || MASS_NOUNS.has(head) ? word : `${articleFor(word)} ${word}`;
}

/**
 * `a` / `an` — 첫 **소리**로 고른다.
 *
 * 없으면 `a apron`·`a eye`가 나온다(검수 전수 대입에서 실제로 나왔고, 둘 다 라이브 낱말이다).
 * 한국어판이 받침으로 조사를 고르는 자리(`josa`)에 정확히 대응한다 — 그 대응이 통째로 빠져 있었다.
 * ⚠️ 철자가 아니라 소리다: `hour`는 `an`, `one`은 `a`. 지금 사전에는 그런 낱말이 없지만
 *    사전이 늘어날 때를 위해 예외를 적어 둔다(테스트가 전수로 지킨다).
 */
export function articleFor(word: string): "a" | "an" {
  const w = word.trim().toLowerCase();
  if (/^(hour|honest|honou?r)/.test(w)) return "an";     // 묵음 h
  if (/^(one|once|uni|use|user|euro)/.test(w)) return "a"; // 자음처럼 소리 나는 모음 철자
  return /^[aeiou]/.test(w) ? "an" : "a";
}

/**
 * 질문 한 줄.
 *
 * ⚠️ 이름이 비어도 문장이 성립해야 한다 — 한국어판이 «도 그런 적 있어?»가 남는 라이브 결함을
 *    겪었고(2026-08-04), 영어 서사에서도 «out of book»(관사 누락)을 겪었다. 그래서 이름은
 *    **호격**으로만 쓰고(문장 끝 쉼표절), 없으면 그 절째 지운다.
 */
export function talkQuestionForEn(prompt: TalkPrompt, authorName: string, entry: TalkEntry): string {
  const w = entry.word;
  let q: string;
  switch (prompt.kind) {
    case "fetch":
      /* 사물은 그것과 **닮은 것**을 찾는다 — 성벽 자체는 집에 없지만 단단한 것은 있다.
         형용사는 «그런 것», 명사는 «그것이 생각나는 것»으로 갈린다(한국어판과 같은 분기). */
      q = entry.pos === "adjective"
        ? `Can you find one ${w} thing in our house, {이름}?`
        : `Can you find something that makes you think of ${nounPhrase(w)}, {이름}?`;
      break;
    case "act":
      q = `Can you show me how you ${w}, {이름}?`;
      break;
    default:
      /* share 안에서도 셋으로 갈린다 — 한 틀을 돌려 쓰면 비문이 난다(한국어판이 부사에
         «언제 그랬는지»를 붙여 겪은 그 사고, 감사 EDU-P0-004).
           소리말   → 언제 그 소리가 나는지
           마음말   → 언제 그런 기분인지 (brave·glad·excited — 물건으로 찾아올 수 없다)
           그 밖    → 언제 쓰는 말인지 */
      q = entry.pos === "sound" ? `When do you hear ${articleFor(w)} ${w} sound, {이름}?`
        : entry.pos === "adjective" ? `When do you feel ${w}, {이름}?`
        : `When would you say "${w}", {이름}?`;
  }
  const name = authorName.trim();
  return name
    ? q.replace(/\{이름\}/g, name)
    : q.replace(/,\s*\{이름\}/g, "").replace(/\{이름\}/g, "").trim();
}
