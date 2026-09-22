/**
 * 책 본문 조판 — **긴 줄을 어디서 접을지 우리가 정한다.**
 *
 * 왜 (편집장 지적 2026-09-21): 저작 줄이 단 폭을 넘으면 브라우저가 알아서 접는데, 그 자리가
 * 뜻과 무관하다 — 「아기 오리가 뒤뚱뒤뚱 달려가 바람에 떨어진 / 이름표를 콕 물어 왔어요!」처럼
 * 꾸밈말과 꾸밈받는 말 사이가 갈린다. 편집장 판정은 «쉼표가 있으면 쉼표에서, 없으면 읽기 좋은
 * 자리에서 두 줄로». 48권 전부·앞으로 저작할 전부에 같은 규칙이 들어야 하므로 **저작본을 고치는
 * 대신 조판에 심는다** — 이름 길이에 따라 폭이 달라지는 것도 조판 시점에만 정확히 알 수 있다
 * (「루미는」 3자 vs 「서아린이는」 5자).
 *
 * ## 단 폭 = 22.4자 (브라우저 실측 2026-09-21)
 * 책 단은 화면이 넓어져도 **글자 수로는 일정**하다(치수를 `bookTypeScale.ts`가 비례로 쥐기 때문):
 *   데스크톱 1200px → 437px / 19.49px = 22.4자 · 1440px → 475px / 21.16px = 22.4자 · 모바일 23.2자.
 * 그래서 폭을 px가 아니라 **한글 글자 수**로 센다 — 결정론이라 테스트·감사에서 같은 답이 나온다.
 *
 * ## 글자 폭 표
 * 코퍼스 870자를 브라우저에서 한 자씩 재서 한글 1.0 기준으로 정규화했다. 한글 음절은 0.93~1.0이라
 * **전부 1.0으로 올림**한다 — 과대평가는 «접을 줄을 하나 더 접는» 쪽이고, 과소평가는 «넘치는 줄을
 * 놓치는» 쪽이다. 실측 대조(5,551줄): 불일치 27줄 전부 과대평가, 놓친 줄 0.
 */
import { TYPESET_OVERRIDES } from "./bookTypesetOverrides.ts";

/** 라틴 소문자·대문자·숫자 — 한글 1.0 기준 상대폭(Gowun Dodum + Newsreader 실측). */
const LATIN: Record<string, number> = {
  j: 0.26, l: 0.28, i: 0.29, f: 0.34, t: 0.36, I: 0.36, "-": 0.37, s: 0.4, r: 0.42, J: 0.43,
  z: 0.46, c: 0.46, a: 0.48, e: 0.49, g: 0.53, x: 0.54, v: 0.55, y: 0.55, o: 0.56, u: 0.57,
  k: 0.57, q: 0.58, b: 0.58, S: 0.59, d: 0.59, h: 0.6, p: 0.6, n: 0.61, F: 0.63, L: 0.65,
  P: 0.65, B: 0.68, E: 0.69, Z: 0.69, R: 0.69, T: 0.72, Y: 0.73, V: 0.76, A: 0.76, C: 0.76,
  X: 0.77, K: 0.78, w: 0.79, G: 0.81, D: 0.81, N: 0.83, U: 0.83, O: 0.84, Q: 0.84, H: 0.86,
  m: 0.88, M: 1, W: 1,
};

/** 문장부호·공백 — 좁은 글자들이라 빼먹으면 길이가 1~2자씩 부푼다. */
const PUNCT: Record<string, number> = {
  "'": 0.21, ".": 0.24, " ": 0.245, "‘": 0.25, "’": 0.25, ",": 0.25, ":": 0.25, ";": 0.25,
  "!": 0.28, '"': 0.37, "“": 0.44, "”": 0.44, "?": 0.46, "~": 0.56, "…": 0.69, "—": 0.74,
};

/** 한 줄의 폭 — 한글 글자 수 단위. 표에 없는 글자(한자·이모지 등)는 한글 폭으로 본다. */
export function lineWidth(line: string): number {
  let w = 0;
  for (const c of line) w += PUNCT[c] ?? LATIN[c] ?? (/[0-9]/.test(c) ? 0.6 : 1);
  return w;
}

/**
 * 단 폭 기본값(한글 글자 수) — **데스크톱 실측 22.4.** 화면이 넓어져도 데스크톱은 이 값이 일정하다
 * (`bookTypeScale.ts`가 글자·여백을 리프에 비례로 쥔다: 1200px→22.4 · 1440px→22.4).
 *
 * 🔴 **폰은 다르다.** 폰은 글자 크기가 고정(17px)인데 상자만 화면 따라 줄어서 단 폭이 **가변**이다 —
 *    500px에서 21.1자, **360px에서 18자**(에뮬레이션 실측). 그래서 화면은 이 상수를 쓰지 않고
 *    `BookProse`가 **자기 폭을 재서** 넘긴다. 이 값은 잴 수 없는 자리(감사 스크립트·게이트·테스트)의
 *    기준선일 뿐이다.
 */
export const BOOK_COLUMN_CHARS = 22.4;

/**
 * **가장 좁은 실기기**의 단 폭 — 360px 폰에서 18자(에뮬레이션 실측: 단 279px ÷ 17px ÷ 0.91).
 * 저작 게이트는 여기 맞춰 본다. 화면은 제 폭을 재서 더 넓게 쓰지만, 「접을 자리가 없는 문장」은
 * 가장 좁은 데서 드러나기 때문이다 — 22.4자로만 보면 6줄을 놓쳤다(실측).
 */
export const NARROW_COLUMN_CHARS = 18;

/**
 * 한글 한 글자의 폭 ÷ 글자 크기 — 세 크기에서 모두 0.91로 같았다(실측 19.49/21.42 · 15.48/17 ·
 * 21.16/23.25). 화면이 제 단 폭을 «글자 수»로 환산할 때 쓴다.
 */
export const HANGUL_EM = 0.91;

/** 잰 픽셀 폭과 글자 크기로 단 폭(글자 수)을 낸다. 못 재면 기본값. */
export function columnCharsFrom(widthPx: number, fontPx: number): number {
  if (!(widthPx > 0) || !(fontPx > 0)) return BOOK_COLUMN_CHARS;
  return widthPx / (HANGUL_EM * fontPx);
}

/** 끊을 자리 등급 — 작을수록 좋은 자리. 편집장 판정: 쉼표 우선, 없으면 읽기 좋은 자리. */
const BREAK_RANK = { sentence: 0, comma: 1, clause: 2, particle: 3, plain: 4, adnominal: 5 } as const;

/**
 * 연결어미 — 절이 끝나는 자리라 여기서 접으면 뜻이 안 갈린다.
 *
 * ⚠️ **단음절 어미는 명사·부사에도 걸린다**(혼자·한가운데·마룻바닥「에서」). 알고 두는 한계다 —
 *    고치려면 낱말이 용언인지 알아야 하는데 그 판정기가 없고, 좁히는 실험에서 **편집장이 이미
 *    승인한 줄 3개가 조용히 바뀌었다**(2026-09-21). 검수받은 출력을 흔드느니 그 줄은
 *    `bookTypesetOverrides.ts`(편집장이 고른 자리)가 덮는다.
 */
const CLAUSE_END = /(고|서|며|자|면|데|만|게|다가|지만|는데|아서|어서|고서|려고|니까|도록|자마자)$/;
/**
 * -아/어 연결형(찾아·달려가·불어) — 편집장이 「…산딸기를 찾아 / 친구 앞에」를 고른 자리다.
 * 🔴 단, **뒤에 용언이 오면 한 덩어리**라 여기서 접으면 안 된다:
 *   보조용언(찾아 **주었어요** · 막아 **주었어요**) · 이어지는 동사(쓸어 **모아** · 불어 **헤치며**).
 *   실측으로 확인한 구분이다 — 이 조건 없이 넣었다가 「…길을 찾아 / 주었어요」가 3건 나왔다.
 */
const CONNECT_AE_END = /(아|어|여|해)$/;
/** 보조용언 활용형 — 앞말과 한 동작이다. */
const AUX_NEXT = /^(주[었시겠는]|줬|주려|버렸|버리|놓[았고는]|두[었고는]|봤|보았|냈|내[었고]|대[었고])/;
/** 이어지는 용언(연결형·종결형) — 「쓸어 모아」처럼 두 동사가 한 동작을 이룬다. */
const VERBAL_NEXT = /(아|어|여|고|며|지|게)$/;
/** 격조사 — 어구가 끝나는 자리(절 경계 다음으로 좋다). */
const PARTICLE_END = /(은|는|이|가|을|를|에|에서|으로|로|와|과|도|까지|부터|에게|한테)$/;
/** 관형격 «의» — 뒤 명사를 꾸미므로 여기서 접으면 「나무의 / 낮은 구멍」처럼 갈린다. */
const ADNOMINAL_END = /의$/;

/**
 * **꾸밈말과 꾸밈받는 말을 가르지 않는다** — 편집장이 손으로 고른 자리를 규칙이 못 맞힌 원인이
 * 두 번 다 이것이었다(「나무의 / 낮은 구멍」·「바람에 떨어진 / 이름표를」).
 *
 * 앞말이 부사어(…에·…로·…와)이고 뒷말이 관형형(받침 ㄴ/ㄹ — 떨어진·낮은·달리던)이면 그 둘은
 * 한 덩어리다(「바람에 떨어진」). 🔴 뒷말만 보고 막으면 안 된다 — 「…쓸어 모아 / 커다란 낙엽
 * 산을」처럼 꾸밈말과 꾸밈받는 말이 **둘 다 뒷줄에 있는** 멀쩡한 자리까지 막는다(실측).
 */
const ADVERBIAL_END = /(에|에서|로|으로|와|과)$/;
/** 받침이 ㄴ/ㄹ이면 관형형일 수 있다(낡은·떨어진·달리던·여는). */
function looksAdnominal(word: string): boolean {
  const last = word.replace(/[”"'’.,!?…]+$/, "").slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return false;
  const jong = code % 28;
  return jong === 4 /* ㄴ */ || jong === 8 /* ㄹ */;
}
/**
 * 부사어 + **동사 관형형**(「바람에 / 떨어진」) — 부사어가 그 동사의 자리라 한 덩어리다.
 * 🔴 형용사 관형형은 제외한다(「사이로 / **파란** 빛이」·「끝에 / **아슬아슬**」) — 그 부사어는
 *    뒤 낱말이 아니라 문장의 본동사에 붙으므로 가르는 게 결함이 아니다(좁은 폰 실측에서 적발).
 *    구분은 어미로 한다: -지다/-히다/-리다/-나다/-들다 계열의 관형형만 본다.
 */
const VERB_ADNOMINAL = /(진|힌|린|인|난|든|운|킨|친|뜬|쓴)$/;
function splitsModifierPair(prevWord: string, nextWord: string): boolean {
  const next = nextWord.replace(/[”"'’.,!?…]+$/, "");
  return ADVERBIAL_END.test(prevWord) && looksAdnominal(next) && VERB_ADNOMINAL.test(next);
}

/** 부사어+관형형을 가르는 벌점 — 등급 1단계(20점)보다 크게 줘서 균형보다 뜻을 먼저 본다. */
const MODIFIER_PENALTY = 24;
/**
 * 앞말이 관형형으로 보일 때의 벌점(「낡은 / 종이를」 방지). 주제격 「루미는」도 같은 받침이라
 * 오탐이 섞인다 — 그래서 **등급 한 단계보다 작게** 준다: 진짜 관형형이면 옆자리에 밀리고,
 * 달리 접을 데가 없으면 그대로 쓴다.
 */
const ADNOMINAL_PREV_PENALTY = 12;

/**
 * 영어 줄의 자리 고르기 — 한국어 규칙(조사·연결어미)이 영어엔 없어서 전부 «그냥 띄어쓰기»로
 * 깎였다(감사 실측 237줄). 영어 조판의 실제 관례는 둘이다:
 *   ① 기능어(the·a·of·to…)를 줄 끝에 매달지 않는다 — 다음 낱말과 한 덩어리로 읽히기 때문
 *   ② 접속사(and·but·so…)는 **새 줄을 여는** 자리라 그 앞에서 접으면 뜻이 안 갈린다
 */
const EN_DANGLING = new Set(["the", "a", "an", "of", "to", "in", "on", "at", "for", "with",
  "from", "into", "over", "under", "by", "as", "his", "her", "its", "their", "my", "your"]);
const EN_CONJUNCTION = new Set(["and", "but", "so", "then", "when", "while", "because",
  "until", "after", "before", "as", "if"]);
const isEnWord = (w: string) => /^[A-Za-z’']+$/.test(w);

type Candidate = { at: number; rank: number; prev?: string; next?: string };

function candidates(line: string): Candidate[] {
  const out: Candidate[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const c = line[i], next = line[i + 1];
    if (/[.!?]/.test(c) && /\s/.test(next)) out.push({ at: i + 1, rank: BREAK_RANK.sentence });
    else if (c === "," && /\s/.test(next)) out.push({ at: i + 1, rank: BREAK_RANK.comma });
    else if (c === " ") {
      const strip = (w: string) => w.replace(/[”“"'’.,!?…]+$/, "").replace(/^[“"'‘]+/, "");
      const word = strip(line.slice(0, i).trim().split(/\s+/).pop() ?? "");
      const nextWord = strip(line.slice(i + 1).trim().split(/\s+/)[0] ?? "");
      const aeClause = CONNECT_AE_END.test(word) && !AUX_NEXT.test(nextWord) && !VERBAL_NEXT.test(nextWord);
      const rank = isEnWord(word) || isEnWord(nextWord)
        ? (EN_DANGLING.has(word.toLowerCase()) ? BREAK_RANK.adnominal
          : EN_CONJUNCTION.has(nextWord.toLowerCase()) ? BREAK_RANK.clause
          : BREAK_RANK.particle)
        : ADNOMINAL_END.test(word) ? BREAK_RANK.adnominal
        : CLAUSE_END.test(word) || aeClause ? BREAK_RANK.clause
        : PARTICLE_END.test(word) ? BREAK_RANK.particle
        : BREAK_RANK.plain;
      out.push({ at: i + 1, rank, prev: word, next: nextWord });
    }
  }
  return out;
}

/** 조각이 이보다 짧으면 고아처럼 보인다 — 「외쳤어요.」 정도(4자)가 하한. */
const MIN_PART = 4;

export type Break = { head: string; tail: string; rank: number };

/** 한 번 접는다. 접을 자리가 없으면 null(=사람이 다시 써야 하는 줄). */
export function bestBreak(line: string, cap = BOOK_COLUMN_CHARS): Break | null {
  const total = lineWidth(line);
  let best: (Break & { score: number }) | null = null;
  for (const c of candidates(line)) {
    /* 🔴 **접는 자리의 공백을 버리지 않는다.** 조각을 양쪽 다 trim하면 그 공백이 어디에도 안 남아
       화면엔 줄바꿈으로 보여도 `textContent`(복사·스크린리더·찾기)에서는 낱말이 붙는다
       (「달려가바람에」 — 독립 검수 실측). 그래서 **앞 조각이 공백을 데리고 간다.** */
    let end = c.at;
    while (line[end] === " ") end += 1;
    const head = line.slice(0, end), tail = line.slice(end);
    if (!head.trim() || !tail.trim()) continue;
    // 닫는 따옴표·문장부호가 홀로 다음 줄로 내려가면 안 된다(「야호~! / " 하고」 실측 사고).
    if (/^[”"'’.,!?…]/.test(tail)) continue;
    const wh = lineWidth(head.trimEnd()), wt = lineWidth(tail);
    if (Math.min(wh, wt) < MIN_PART) continue;
    const prevWord = (c.prev ?? head.trim().split(/\s+/).pop() ?? "").replace(/[”"'’.,!?…]+$/, "");
    const nextWord = c.next ?? tail.split(/\s+/)[0] ?? "";
    const modifierSplit = splitsModifierPair(prevWord, nextWord);
    /* 앞말이 관형형꼴이면 뒤 낱말이 그 꾸밈을 받는다 — 등급과 무관하게 본다.
       「친구가 그네 쪽으로 **한** / 걸음씩」은 조사 등급이 아니라 «그냥 띄어쓰기»였는데도 뽑혔다. */
    const adnominalPrev = looksAdnominal(prevWord);
    const overflow = (wh > cap ? 1 : 0) + (wt > cap ? 1 : 0);
    const score = overflow * 1000 + c.rank * 20 + (modifierSplit ? MODIFIER_PENALTY : 0)
      + (adnominalPrev ? ADNOMINAL_PREV_PENALTY : 0) + (Math.abs(wh - wt) / total) * 10;
    if (!best || score < best.score) best = { head, tail, rank: c.rank, score };
  }
  return best ? { head: best.head, tail: best.tail, rank: best.rank } : null;
}

/**
 * 편집장이 직접 고른 자리를 찾는다(`bookTypesetOverrides.ts`).
 *
 * 키는 **주인공 이름을 지운 줄**인데 조판 시점엔 그 이름이 무엇인지 모른다 — 그래서 낱말을 하나씩
 * `*`로 덮어 가며 찾는다(줄당 최대 낱말 수만큼, 12회 안쪽). 덮지 않은 원문도 먼저 본다.
 */
export function overrideFor(line: string): number[] | undefined {
  const exact = TYPESET_OVERRIDES[line];
  if (exact) return exact;
  const parts = line.split(/(\s+)/);
  for (let i = 0; i < parts.length; i += 2) {
    if (!parts[i]) continue;
    const masked = parts.map((w, k) => (k === i ? "*" : w)).join("");
    const hit = TYPESET_OVERRIDES[masked];
    if (hit) return hit;
  }
  return undefined;
}

/** 낱말 번호로 자른다 — 접는 공백은 앞 조각이 데려간다(원문 복원 계약). */
function splitAtWords(line: string, at: number[]): string[] {
  if (!at.length) return [line];
  const out: string[] = [];
  let word = 0, start = 0, i = 0;
  const marks = new Set(at);
  while (i < line.length) {
    if (line[i] === " ") {
      let end = i;
      while (line[end] === " ") end += 1;
      word += 1;
      if (marks.has(word)) { out.push(line.slice(start, end)); start = end; }
      i = end;
    } else i += 1;
  }
  out.push(line.slice(start));
  return out.filter((s) => s.trim());
}

/**
 * 한 저작 줄을 화면 줄들로 조판한다. 단 폭 안이면 그대로 한 줄.
 * 넘치면 가장 좋은 자리에서 접고, 조각이 아직 넘치면 또 접는다(영어 두 문장 줄이 여기 걸린다).
 *
 * **편집장이 고른 자리가 있으면 그것이 규칙을 이긴다** — 그게 편집판의 뜻이다. 다만 그 조각이
 * 좁은 화면에서 또 넘치면 규칙이 그 안에서 한 번 더 접는다(안 그러면 폰에서 아무 데나 갈린다).
 */
export function typesetLine(line: string, cap = BOOK_COLUMN_CHARS): string[] {
  const chosen = overrideFor(line.trimEnd());
  if (chosen) return splitAtWords(line, chosen).flatMap((p) => byRule(p, cap));
  return byRule(line, cap);
}

function byRule(line: string, cap: number): string[] {
  if (lineWidth(line.trimEnd()) <= cap) return [line];
  const br = bestBreak(line, cap);
  if (!br) return [line];
  return [...byRule(br.head, cap), ...byRule(br.tail, cap)];
}
