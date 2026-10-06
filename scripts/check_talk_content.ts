/**
 * 토론 콘텐츠 게이트 — 스펙 §3.5. `npm run talk-content` · `npm run verify`에 편입.
 * 수치는 편집장 승인 기준형(magic s0A = 목업 v3.3)을 실측해 정한 예산이다
 * (한 줄 ≤ 8어절 · 도움말 행 ≤ 72자 · 칩 ≤ 30자 — 컨트롤러 판정 R2, 2026-10-01).
 * 물리적 자(눈금)는 하네스 넘침 검사다(데스크탑 576 / 폰 371) — 이 수치는 그 결과를 반영한 것.
 */
import { readFileSync, existsSync } from "node:fs";
import { TALK_BOOKS } from "../src/content/talk/index.ts";
import { lineToText } from "../src/lib/talk/fillHero.ts";
import { quoteCore, talkQuotesAllIn, talkQuotesOf } from "../src/lib/talk/resolveTalkBook.ts";
import { appendixBackgroundsFor, appendixThemes } from "../src/lib/appendix/wordDictionary.ts";
import { STORYBOOK_PAGE_COUNT } from "../src/lib/storyConstants.ts";
import type { TalkBook, TalkLine } from "../src/lib/talk/talkTypes.ts";

const HERO = "토리";
const EMOJI = /\p{Extended_Pictographic}/u;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
/* 인용문 정규화는 **런타임 모듈의 함수**를 쓴다(`quoteCore`) — 게이트가 제 것을 따로 가지면
   「게이트는 통과하는데 `resolveTalkBook`은 못 찾는다」가 성립한다. 판정의 자는 한 벌이다. */
const core = quoteCore;
/**
 * 어절 양 끝의 문장부호·따옴표를 떼고 정확히 그 낱말인지 본다 — 부분일치는 ‘왜가리’ 같은
 * 오탐을 낸다. 끝만 떼면 여는 따옴표에 붙은 “왜(대사 시작)가 빠져나간다(2026-10-01 재검토) — 양 끝을 뗀다.
 */
const hasExactWord = (t: string, word: string) =>
  t.trim().split(/\s+/).some((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") === word);

export type TalkLang = "ko" | "en";
/** 언어마다 셋 고정·순서 고정 — 화면의 칩 라벨이자 저작 계약이다. */
const CHIPS: Record<TalkLang, string> = {
  ko: "바로 대답하면|모른다고 하면|다른 얘기를 하면",
  en: "If they answer right away|If they say they don't know|If they change the subject",
};
/**
 * 🔴 **구조는 한 벌, 문장만 가른다.** 부록은 한국어판·영어판 **파일을 나눴는데**
 *    (`parentTalkEn.ts` 머리 주석 — 그쪽은 조사·받침에 함수가 통째로 매여 있었다), 여기는
 *    나누지 않았다. 이 함수가 보는 것의 절반(문항 2개·kind 순서·쪽 순서·`n` 자리번호·인용문이
 *    산문에 있는가·분기 모호성)은 **언어와 무관한 뒤장 기하**다. 그걸 복사하면 한쪽만 고치는
 *    날이 오고, 그날 영어 책의 플립 인덱스가 조용히 어긋난다. 갈리는 것은 `lintKo`/`lintEn`뿐이다.
 */
export function checkTalkBook(book: TalkBook, prose: string | null, lang: TalkLang = "ko"): string[] {
  const v: string[] = [];
  const at = (n: number, m: string) => v.push(`${book.theme}/${book.background}/${book.branch} 문항${n}: ${m}`);
  /* 예비(`spare`)는 자리 다툼이 없으므로 라벨만 갈라 둔다 — 「예비1」로 읽히면 어느 쪽이
     깨졌는지 한눈에 보인다. 문장 규칙 자체는 문항과 **완전히 같다**(아래 `lint`). */
  const atSpare = (n: number, m: string) => v.push(`${book.theme}/${book.background}/${book.branch} 예비${n}: ${m}`);
  if (book.items.length !== 2) v.push(`${book.theme}/${book.background}/${book.branch}: 문항 수 ${book.items.length} ≠ 2`);
  if (book.items[0]?.kind !== "wish") at(1, "kind는 wish");
  if (!["self", "other"].includes(book.items[1]?.kind ?? "")) at(2, "kind는 self 또는 other");
  if (!(book.items[0]?.scene.page < book.items[1]?.scene.page)) at(2, `쪽 순서 — ${book.items[0]?.scene.page} → ${book.items[1]?.scene.page}`);
  book.items.forEach((item, i) => {
    /* 🔴 `n`은 **자리 번호**다 — 리프 key가 `talk-img-${n}`·`talk-${n}`이라(`talkPages.tsx`)
       저작자가 번호를 잘못 적으면 react-pageflip이 재배치하는 배열 안에서 **key가 중복**된다
       (React가 리프를 잘못 짝지어 그 쪽이 통째로 빈다). 게이트가 숫자 하나로 막는다.
       ⚠️ `items`에만 건다 — 예비는 리프가 되지 않으므로 겹칠 key 자체가 없다(§12). */
    if (item.n !== i + 1) at(i + 1, `n은 자리 번호 ${i + 1}(지금 ${item.n}) — 리프 key가 겹친다`);
  });
  for (const it of book.items) lint(it, (m) => at(it.n, m));
  /* 예비 문항 풀(§12) — **문장 규칙은 똑같이** 받는다(꽂을 때 바로 써야 보관하는 의미가 있다).
     쪽 순서·종류 순서는 안 본다: 예비는 «자리»가 없고, `other`(p3)와 `together`(p10)가 한
     자리를 두고 겨루는 후보라 시간 순으로 줄 세울 대상이 아니다. */
  (book.spare ?? []).forEach((it, i) => lint(it, (m) => atSpare(i + 1, m)));
  return v;

  /** 한 문항의 문장 규칙 — 문항·예비가 **같은 함수**를 지난다(규칙이 두 벌이 되지 않는다). */
  function lint(it: TalkBook["items"][number], report: (m: string) => void): void {
    /* 🔴 **두 경로 모두 `lintShared`를 지난다.** 영어 분기를 넣을 때 한국어 쪽에서 이 호출을
       빠뜨렸고, 그러자 쪽 범위·칩 라벨·인용문 검사가 통째로 죽었는데 **게이트는 초록이었다**
       (검사가 사라지면 위반도 사라진다 — 2026-10-07, 테스트가 잡았다). 분기보다 공유가 먼저다. */
    lintShared(it, report);
    if (lang === "en") { lintEn(it, report); return; }
    /*
      🔴 **쪽 번호의 범위**(최종 전수 검수 Important ② · 2026-10-01). 종전 게이트는 「1번 쪽 <
         2번 쪽」만 봤다 — `0`·`11`·`70`이 전부 통과했고, 그러면 `buildTalkLeaves`가
         `pages.find(...)`에서 못 찾아 **그림 없는 쪽 객체로 폴백**한다(`talkPages.tsx:75`).
         화면에는 자리표시자가 서는데 밀리 ①은 「그 쪽 그림에 보이는 것」을 말하고 있다 =
         없는 삽화를 설명하는 지면이다. 94문항 저작에서 오타 한 번이면 나는 결함이라, 숫자가
         아니라 **본문 장수 상수**로 막는다(`STORYBOOK_PAGE_COUNT` — 15→10 전환 때 바뀐 값이다).
      ⚠️ 예비(`spare`)에도 건다 — 꽂히는 순간 같은 결함이 되고, 예비의 존재 이유가 「쓸 때
         바로 꽂을 수 있음」이다(`TalkBook.spare` 주석). 쪽 **순서**만 예비에서 빠진다.
    */
    const childLines: TalkLine[] = [...it.say, ...it.ask];
    for (const ln of childLines) {
      const t = lineToText(ln, HERO);
      if (words(t) > 8) report(`8어절 초과(${words(t)}): ${t}`);
      if (hasExactWord(t, "왜")) report(`‘왜’ 금지: ${t}`);
      if (/라고 말하며/.test(t)) report(`글말 연결어미: ${t}`);
      if (/[«»]/.test(t)) report(`«» 금지: ${t}`);
      if (EMOJI.test(t)) report(`이모지: ${t}`);
    }
    /*
      🔴 **규칙 D — 밀리는 «전해 주는 사람»이다**(스펙 §13.6 · 편집장 2026-10-06 승인).
         인용(“ ”)이 **없는** 장면 줄은 「-었대」로 끝나고, 인용이 **든** 줄은 「하고 외쳤어」를
         그대로 둔다(아이가 소리 내어 한 말을 전언으로 접지 않는다). 인용 줄 머리의
         「그래서·그랬더니·그러고는」은 「그러곤」으로 짧게.
      왜 기계가 보나: 이건 취향이 아니라 **닫힌 규칙**이고, 저작이 한 번 더 돌 때 조용히
         옛 말투로 되돌아간 전례가 바로 있다 — 1차 적용이 마법 8권을 건너뛰어 랜딩 시연이
         여는 책만 옛 말투로 남았고, **사람 눈이 아니라 시연 화면에서** 드러났다(2026-10-07).
         48권을 눈으로 다시 읽는 대신 여기서 센다.
      ⚠️ `say`에만 건다 — 질문(`ask`)은 아이에게 묻는 말이라 「-대」가 아니다.
    */
    for (const ln of it.say) {
      const t = lineToText(ln, HERO);
      const quoted = ln.some((p) => typeof p !== "string");
      if (!quoted && /어[.]$/.test(t)) report(`장면 줄은 「-대」로 끝난다(규칙 D · §13.6): ${t}`);
      if (quoted && /^(그래서|그랬더니|그러고는) /.test(t)) report(`인용 줄 머리는 「그러곤」(규칙 D · §13.6): ${t}`);
    }
    /*
      🔴 **첫 줄은 «예·아니오로 답할 수 있는 문»이다** — 그게 계약이고, 종결어미 목록은 그 계약의
         프록시다. 종전 자는 「있어?·좋겠어?」 **둘뿐**이라, 편집장이 돌려준 「이런 마법사 탑에
         가보고 싶어?」·「마법사가 되고 싶었던 적 있었어?」를 **둘 다 예·아니오로 답할 수 있는데도**
         걷어냈다(2026-10-06 회신). 프록시가 계약보다 좁으면 사람이 고친 좋은 문장이 죽는다.
      그래서 둘을 바꿨다 — ① 종결 목록을 네 가지로 넓히고, ② 대신 **의문사를 금지**한다.
         「뭘 하고 싶어?」는 종결만 보면 통과하지만 예·아니오로 답할 수 없다 — 종전 좁은 목록이
         우연히 막던 것을 이제 **이름을 불러** 막는다(넓히면서 느슨해지지 않게).
    */
    const first = lineToText(it.ask[0], HERO);
    if (it.ask.length > 0) {
      if (!/(있어|있었어|좋겠어|싶어)\?$/.test(first)) report(`ask 첫 줄은 경험 확인 꼴: ${first}`);
      /* 🔴 의문사 금지는 **「싶어?」로 끝나는 줄에만** 건다. 넓힌 종결은 그것 하나뿐이고,
         「~한 적 있어?」 꼴은 안긴 절에 의문사가 들어도 예·아니오로 답한다 — 실제로
         「너도 누구를 도와주고 기분이 좋았던 적 있어?」·「내가 뭘 잘못했나 싶어 미안한 적
         있어?」 두 문장이 전면 금지에 걸렸다(2026-10-06 실측). 자를 넓힌 자리만 잠근다. */
      if (/싶어\?$/.test(first)) {
        const wh = ["뭐", "뭘", "무엇", "무슨", "어떤", "어디", "언제", "누구", "누가", "어떻게", "몇"].find((w) => first.includes(w));
        if (wh) report(`ask 첫 줄에 의문사 ‘${wh}’ — 예·아니오로 답할 수 없다(장면 질문은 둘째 줄): ${first}`);
      }
    }
    /*
      🔴 **「나도 ~」 다리 문장 요구는 폐지됐다**(규칙 A · 편집장 2026-10-02 · 스펙 §13.4).
         게이트가 **요구하던** 줄이다 — 「나도 기다리는 동안 가슴이 콩닥거려.」 뒤에 곧바로
         「너도 가슴이 콩닥콩닥할 때가 있어?」가 와서, 다리가 **뒤따르는 질문을 미리 말해
         버렸다**. 이제 ①은 장면 두 줄이고 그다음이 바로 질문이다(장면 → 질문).
      ⚠️ 되살리지 말 것. 새 검사를 보태지도 않았다 — 편집장이 **푼** 규칙이다. 「소리말은
         ①에만」(규칙 B)은 낱말 목록이 열려 있어 기계가 아니라 사람 검수의 자다(조건 7).
    */
    for (const [k, t] of Object.entries(it.help)) {
      const trimmed = t.trim();
      if (t.length > 72) report(`도움말 ${k} 72자 초과(${t.length})`);
      if (/요[.!?]?$/.test(trimmed) && !/주세요[.!?]?$/.test(trimmed)) report(`도움말 ${k} 요 종결 — 합니다체로(‘~주세요’만 예외): ${t}`);
    }
    if (it.follow.length === 3) {
      for (const f of it.follow) if (f.say.length > 30) report(`칩 30자 초과: ${f.say}`);
      if (!it.follow[2].say.startsWith("그 얘기도 좋아")) report(`셋째 칩은 「그 얘기도 좋아」로 시작`);
    }
  }

  /**
   * 언어를 안 타는 것들 — **뒤장의 기하와 열쇠**다. 영어판을 따로 쓰면 이 절반이 복사되고,
   * 한쪽만 고치는 날 영어 책의 플립 인덱스가 조용히 어긋난다.
   */
  function lintShared(it: TalkBook["items"][number], report: (m: string) => void): void {
    /*
      🔴 **쪽 번호의 범위**(2026-10-01). 종전 게이트는 「1번 쪽 < 2번 쪽」만 봤다 — `0`·`11`·`70`이
         전부 통과했고, 그러면 `buildTalkLeaves`가 `pages.find(...)`에서 못 찾아 **그림 없는 쪽
         객체로 폴백**한다(`talkPages.tsx:75`). 화면엔 자리표시자가 서는데 밀리 ①은 「그 쪽 그림에
         보이는 것」을 말하고 있다 = 없는 삽화를 설명하는 지면이다. 숫자가 아니라 **본문 장수
         상수**로 막는다. ⚠️ 예비(`spare`)에도 건다 — 꽂히는 순간 같은 결함이다.
    */
    const page = it.scene.page;
    if (!Number.isInteger(page) || page < 1 || page > STORYBOOK_PAGE_COUNT) {
      report(`쪽 번호 ${page}는 1~${STORYBOOK_PAGE_COUNT} 밖 — 그 쪽 삽화가 없어 밀리가 없는 그림을 말한다`);
    }
    if (it.say.length < 1 || it.say.length > 3) report(`say는 1~3줄(${it.say.length})`);
    if (it.ask.length !== 2) report(`ask는 2줄(${it.ask.length})`);
    if (it.follow.length !== 3) report(`칩은 3개(${it.follow.length})`);
    else {
      const whens = it.follow.map((f) => f.when).join("|");
      if (whens !== CHIPS[lang]) report(`칩 라벨 고정 위반(${lang}): ${whens}`);
    }
    /* 🔴 인용문은 **그 책 본문에 글자 그대로** 있어야 한다 — `resolveTalkBook`이 A·B권을 가르는
       열쇠다. 영어도 같은 검사를 **영어 본문**으로 받는다(한국어 인용을 옮겨 적으면 여기서 죽는다). */
    if (prose !== null) {
      for (const ln of [...it.say, ...it.ask]) for (const p of ln) {
        if (typeof p !== "string" && !prose.includes(core(p.q))) report(`인용문이 산문에 없음: ${p.q}`);
      }
    }
  }

  /**
   * 영어 문장 규칙 — 한국어 규칙의 **뜻**을 옮긴 것이지 글자를 옮긴 것이 아니다.
   *
   * - **길이**: 한국어 8어절의 짝 = **12단어**. 영어 본문 48권 2,994줄 실측에서 97%가 12단어
   *   이하였다(중앙값 6). 자를 눈대중으로 정하지 않았다.
   * - **‘why’ 금지**: 한국어가 ‘왜’를 전면 금지한 이유와 같다 — 4~8세에게 추궁으로 들린다.
   * - **규칙 D의 짝**: 영어엔 전언 어미(「-대」)가 없다. 같은 일을 하는 것은 어순이라, 인용이
   *   든 `say` 줄은 **`Then …`**으로 연다(한국어 「그러곤 … 하고 외쳤어」의 짝).
   * - **첫 줄**: 조동사로 열고 물음표로 닫는다. 의문사로 시작하면 예·아니오로 답할 수 없다 —
   *   한국어처럼 「의문사 전면 금지」로 하지 않은 이유는 안긴 절의 의문사(`…ever seen what…`)가
   *   멀쩡하기 때문이다(한국어에서 전면 금지가 멀쩡한 두 문장을 잡은 실측이 있다).
   */
  function lintEn(it: TalkBook["items"][number], report: (m: string) => void): void {
    const EN_WORDS = 12, EN_HELP = 120, EN_CHIP = 55;
    const EN_OPENERS = /^(Have|Has|Do|Does|Did|Is|Are|Was|Were|Can|Could|Would|Will|Should)\b/;
    for (const ln of [...it.say, ...it.ask]) {
      const t = lineToText(ln, HERO);
      if (words(t) > EN_WORDS) report(`${EN_WORDS}단어 초과(${words(t)}): ${t}`);
      if (/\bwhy\b/i.test(t)) report(`‘why’ 금지 — 아이에게 추궁으로 들린다: ${t}`);
      if (/[«»]/.test(t)) report(`«» 금지: ${t}`);
      if (EMOJI.test(t)) report(`이모지: ${t}`);
    }
    for (const ln of it.say) {
      if (ln.some((p) => typeof p !== "string") && !/^Then /.test(lineToText(ln, HERO))) {
        report(`인용이 든 줄은 「Then …」으로 연다(규칙 D의 영어 짝 · §13.7): ${lineToText(ln, HERO)}`);
      }
    }
    const first = lineToText(it.ask[0], HERO);
    if (it.ask.length > 0) {
      if (!first.endsWith("?")) report(`ask 첫 줄은 물음표로 닫는다: ${first}`);
      if (!EN_OPENERS.test(first)) report(`ask 첫 줄은 예·아니오로 답하는 꼴(Have/Would/Is…)로 연다: ${first}`);
    }
    for (const [k, t] of Object.entries(it.help)) {
      if (t.length > EN_HELP) report(`도움말 ${k} ${EN_HELP}자 초과(${t.length})`);
      if (!/\.$/.test(t.trim())) report(`도움말 ${k}는 마침표로 닫는다(부모에게 건네는 안내문): ${t}`);
    }
    if (it.follow.length === 3) {
      for (const f of it.follow) if (f.say.length > EN_CHIP) report(`칩 ${EN_CHIP}자 초과: ${f.say}`);
      if (!it.follow[2].say.startsWith("That's a good story too")) report(`셋째 칩은 「That's a good story too」로 시작`);
    }
  }
}

/**
 * 배경 → 시드 인덱스(팔레트 순서) → 산문 파일.
 * 영어는 **같은 이름이 `en/` 아래** 있다(48권 전부) — 인용문 검사가 그 책의 **영어 본문**을 봐야
 * 한다. 한국어 산문으로 영어 인용을 검사하면 영원히 「산문에 없음」이 뜬다.
 */
export function proseAt(theme: string, background: string, branch: "A" | "B", lang: TalkLang = "ko"): string | null {
  const seed = appendixBackgroundsFor(theme).indexOf(background);
  if (seed < 0) return null;
  const dir = lang === "en" ? "docs/content/book-prose-candidates/en" : "docs/content/book-prose-candidates";
  const path = `${dir}/${theme}-s${seed}${branch}-10p.json`;
  if (!existsSync(path)) return null;
  return (JSON.parse(readFileSync(path, "utf8")).pages as string[]).join("\n");
}

/** 그 권 자신의 산문. 인용문 검사(`checkTalkBook`)가 쓴다. */
export const proseFor = (book: TalkBook, lang: TalkLang = "ko"): string | null =>
  proseAt(book.theme, book.background, book.branch, lang);

/** 형제 분기 — 한 (테마, 배경) 짝에는 A·B 둘뿐이다(팔레트 구조). */
const sibling = (branch: "A" | "B"): "A" | "B" => (branch === "A" ? "B" : "A");

/**
 * 🔴 **분기 모호성 — 저작 시점에 깨져야 하는 계약**(최종 전수 검수 Important ③ · 2026-10-01).
 *
 * FE는 그 책이 A인지 B인지 모른다. `resolveTalkBook`은 테마·배경이 같은 후보 중 **인용문이
 * 전부 그 책 산문에 있는 권이 정확히 하나일 때만** 돌려주고, 아니면 `null`을 낸다 — 그러면
 * 독자는 조용히 종전 낱말놀이 4장을 받는다. 그런데 **결제 문구는 플래그만 읽는다**
 * (`backMatterCopy`) — 이미 「속마음 질문 2장」을 약속한 상태다. 즉 모호한 권 하나가
 * 「돈 받고 안 준 쪽」이 되고, 아무 로그도 남지 않는다.
 *
 * 그래서 저작 때 묻는다: **그 권의 인용문 열쇠가 형제 분기의 산문으로도 전부 참이 되는가.**
 * 참이면 두 가지 중 하나가 일어난다 —
 *   ① 형제도 저작돼 있으면 후보가 둘이라 `null`(조용한 폴백 = 거짓 약속)
 *   ② 형제가 아직 저작 전이면, **형제 책을 읽는 독자에게 이 권의 문항이 뜬다**(더 나쁘다 —
 *      밀리가 그 책에 없는 장면을 말한다)
 * 둘 다 「인용문이 권을 특정하지 못한다」는 한 원인에서 나오므로 한 검사로 막는다.
 *
 * 판정식은 **런타임과 같은 함수**(`talkQuotesAllIn`)다 — 여기서 인용문을 다시 긁으면 두 셈이
 * 갈리는 날 게이트가 초록인 채 라이브만 못 고른다.
 */
export function checkBranchUniqueness(
  books: readonly TalkBook[],
  proseOf: (theme: string, background: string, branch: "A" | "B") => string | null = proseAt,
): string[] {
  const v: string[] = [];
  for (const b of books) {
    const other = sibling(b.branch);
    const otherProse = proseOf(b.theme, b.background, other);
    const quotes = talkQuotesOf(b);
    if (otherProse === null) {
      v.push(`${b.theme}/${b.background}: 분기 ${other} 산문 파일이 없어 ${b.branch}의 유일성을 증명할 수 없다 — 배경 이름·시드 확인`);
      continue;
    }
    if (quotes.length === 0) {
      v.push(`${b.theme}/${b.background}: 분기 ${b.branch}에 책 인용문({q})이 0개 — 열쇠가 없으면 ${other}와 구분되지 않는다(문항에 {q} 한 줄 이상)`);
      continue;
    }
    if (talkQuotesAllIn(b, otherProse)) {
      v.push(
        `${b.theme}/${b.background}: 분기 ${b.branch}의 인용문이 분기 ${other} 산문에도 전부 있다 — resolveTalkBook이 ${b.branch}/${other}를 구분하지 못한다(인용문: ${quotes.join(" / ")})`,
      );
    }
  }
  return v;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  /* `--lang en`이면 영어 코퍼스를 같은 자로 잰다. 산문도 영어 쪽을 본다(인용문 열쇠가 거기 있다). */
  const lang: TalkLang = process.argv.includes("--lang=en") || process.argv.includes("--lang") && process.argv[process.argv.indexOf("--lang") + 1] === "en" ? "en" : "ko";
  const { TALK_BOOKS_EN } = await import("../src/content/talk/en/index.ts");
  const corpus = lang === "en" ? TALK_BOOKS_EN : TALK_BOOKS;
  const violations: string[] = [];
  for (const b of corpus) {
    // 책 한 권이 망가져도(예상 못한 throw) 나머지 검사와 진행판은 계속 돈다 — fail-loud, fail-silent 금지.
    try {
      const prose = proseFor(b, lang);
      if (prose === null) violations.push(`${b.theme}/${b.background}/${b.branch}: 산문 파일 없음(배경 이름 또는 시드 확인)`);
      violations.push(...checkTalkBook(b, prose, lang));
    } catch (e) {
      violations.push(`${b.theme}/${b.background}/${b.branch}: 검사 중 예외 — ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  /* 분기 모호성 — 권별 검사가 아니라 (테마, 배경) 짝의 성질이라 따로 돈다. 영어는 **영어 산문**으로. */
  try {
    violations.push(...checkBranchUniqueness(corpus, (t, bg, br) => proseAt(t, bg, br, lang)));
  } catch (e) {
    violations.push(`분기 모호성 검사 중 예외 — ${e instanceof Error ? e.message : String(e)}`);
  }
  // 저작 진행판 — 테마별 몇 권이 들어왔나(미착수는 결함이 아니라 «아직»)
  for (const theme of appendixThemes()) {
    const have = corpus.filter((b) => b.theme === theme).length;
    console.log(`${theme.padEnd(10)} ${have}/8`);
  }
  if (violations.length) { console.error(violations.join("\n")); process.exit(1); }
  /*
    🔴 **분자를 항상 찍는다** — 「N/48권」은 플래그 ON의 선행조건이다. 결제 문구는 **언어를 보지
       않고** 모든 구매자에게 2+2를 약속하므로, 48권이 아닌 상태로 그 언어를 켜면 저작 안 된 권이
       조용히 낱말놀이 4장을 받는다 = 거짓 약속. 영어가 지금 그 상태라 **렌더가 닫혀 있다**
       (`src/content/talk/en/index.ts` 머리 주석). 숫자가 눈에 보여야 사람이 그 선행조건을 센다.
  */
  console.log(`talk-content${lang === "en" ? "-en" : ""}: ${corpus.length}/48권 · 위반 0`);
}
