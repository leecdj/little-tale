/**
 * bookTransitionRules.ts — 이음말 감사의 **순수 규칙**. CLI와 테스트가 같은 이것을 쓴다.
 *
 * 🔴 왜 분리했나: 규칙이 `audit_book_transition.ts` 안에 있었는데 그 파일은 top-level await가
 * 있어 **import가 안 됐다.** 그래서 시험을 쓰려면 규칙을 베껴 적어야 했는데, 베낀 시험은
 * 「데이터 모양이 맞나」만 재고 「그 줄이 그렇게 판정하나」는 안 잰다(DEV-LESSONS: 베낀 테스트).
 * 경로가 하나면 베낄 것이 없다.
 */

// ── 축 2: 한↔영 이음말 정합 (결정론) ──────────────────────────────────────────

/** 한국어 전환 표지 — 줄 «머리»에 서는 것만. 실측 상위 어절에서 뽑았다(추측 아님). */
export const KO_HEAD = ["그때", "그런데", "하지만", "그러자", "그러곤", "그러고는", "그러다", "그리고",
  "이윽고", "드디어", "마침내", "어느새", "그래도", "그럼", "오히려", "이제", "다시", "대신",
  "그래서", "먼저", "이번엔", "이번에는", "다음엔", "다음에는", "다음에도", "또", "잠시 후", "얼마 뒤", "때마침", "마침", "곧"];
/** EN만 판정의 반증용 — 머리가 아니어도 한국어가 전환을 표시하고 있는가. */
const KO_ANY = [...KO_HEAD, "그러며", "하더니", "더니", "자마자", "순간"];

/** 영어는 전환을 문장 «안»에서도 받는다(「finally reached」) — KO만 판정엔 이 넓은 집합을 쓴다. */
const EN_ANY_WORDS = ["just then", "just as", "then", "but", "suddenly", "all at once", "finally", "at last",
  "soon", "now", "again", "still", "instead", "yet", "however", "meanwhile", "before long",
  "in no time", "once more", "right away", "that's when", "that’s when", "this time",
  "next time", "after that", "later", "by then", "as soon as", "the moment",
  /* 「다시」를 영어가 받는 흔한 두 말 — 실측: went **back** to the sofa · Even with **another** shake */
  "back", "another"];
/** 맨접속은 «머리»에 설 때만 전환으로 친다 — 문장 안 and·so는 접속이지 전환이 아니다(오탐 350건 실측). */
const EN_HEAD_ONLY = ["and", "so", "next"];
const EN_ANY_RE = new RegExp(`(^|[^\\w])(${EN_ANY_WORDS.join("|")})([^\\w]|$)`, "i");
/** 「next to」는 자리를 가리키는 말이지 전환이 아니다. */
const EN_POSITIONAL = /\bnext to\b/i;

const unquote = (l: string) => l.trim().replace(/^[“"']/, "");
/**
 * 🔴 **대사 줄은 뺀다.** 「“이제 코앞이야!”」의 「이제」는 인물이 말하는 「now」지
 * 이야기를 잇는 표지가 아니다 — 영어 「“We’re almost there!”」가 옳은데 정합 검사가
 * 「영어가 흘렸다」고 잡았다(편집장 회신에서 드러남 2026-09-04).
 * 전환 표지는 **내레이터의 말**이다. 따옴표 안은 그 층이 아니다.
 */
export const koHead = (l: string) => {
  if (/^\s*[“"']/.test(l)) return undefined;
  return KO_HEAD.find((k) => l.trim().startsWith(k));
};
const koAny = (l: string) => KO_ANY.find((k) => l.includes(k));
/**
 * 🔴 두 방향은 **같은 자를 쓰면 안 된다**(2026-09-04 실측: 같이 쓰면 EN만이 6→77로 부푼다).
 * - KO만 판정: 한국어가 머리에 표지를 세웠는데 영어가 **어디에도** 안 받았는가 → `enMark`(줄 전체)
 * - EN만 판정: 영어가 **머리에** 표지를 세웠는데 한국어엔 없는가 → `enHead`(줄 머리)
 * 영어는 전환을 문장 안에서도 받지만(「finally reached」), 문장 안의 then·but은 접속이지 전환이 아니다.
 */
export function enHead(l: string): string | undefined {
  const t = unquote(l);
  if (EN_POSITIONAL.test(t)) return undefined;
  return [...EN_HEAD_ONLY, ...EN_ANY_WORDS].find((w) => new RegExp(`^${w}\\b`, "i").test(t));
}

export function enMark(l: string): string | undefined {
  const t = unquote(l);
  if (EN_POSITIONAL.test(t)) return undefined;
  const head = EN_HEAD_ONLY.find((w) => new RegExp(`^${w}\\b`, "i").test(t));
  if (head) return head;
  const m = EN_ANY_RE.exec(t);
  return m ? m[2] : undefined;
}

/**
 * 축 1 제안을 **결정론으로 거른다.** 프롬프트에 다 썼는데도 모델이 어긴 것들이다
 * (편집장이 첫 판에서 즉시 발견, 2026-09-04). 층을 지킨다 —
 * 「어디가 튀는가」는 의미(L2), 「거기 붙여도 되는가」는 계약(여기)이다.
 */
export const ALLOWED_ADD = ["그때", "그러고는", "그리고", "하지만", "그런데", "그러자", "어느새", "이윽고", "그러다"];
/**
 * 줄의 **첫 마디**가 이미 뒤를 당기고 있으면 이음말은 군더더기다.
 * 🔴 초판은 줄 «끝»(`…$`)을 봤는데 실제 사례는 전부 줄 «앞»에 있었다 —
 * 「밟자마자 뿅! 몸이 튀어…」·「{주인공:이가} 속상해하자, %HELPER_가%…」. 자를 반대로 들었다.
 * 그래서 첫 쉼표(또는 앞 20자) 안에서만 찾는다.
 */
/* 🔴 「는 순간」을 넣었다가 **편집장의 바로 그 예시를 지웠다**(family-s3A p5L5,
   「베개를 꼭 끌어안는 순간, 퍽!」). 「X하는 순간, Y」는 줄 **안**을 잇는 구문이지
   **앞줄**과 잇는 말이 아니다 — 편집장이 이 줄에 「그때」가 필요하다고 직접 말했다.
   과필터는 안 보인다: 이 한 줄이 조용히 사라졌으면 감사 전체가 무의미했다. */
const LINK_ENDING = /(?:자마자|더니|[가-힣]자,)/;
/** 줄 «끝»이 다음 줄을 당기는가 — 이건 앞줄을 볼 때 쓴다(줄 «앞»을 보는 LINK_ENDING과 다른 자다). */
export const LINK_TAIL = /(?:순간|때|면서|고|며|자|는데|은데|지만|아서|어서|해서),?\s*(?:…|\.\.\.)?$/;
const ALREADY_LINKED = (line: string) => {
  const head = line.split(/[,!?.]/)[0].slice(0, 24) + (line.includes(",") ? "," : "");
  return LINK_ENDING.test(head);
};

export function rejectAdd(before: string, add: string, lineNo: number): string | undefined {
  if (lineNo === 1) return "쪽 첫 줄 — 이을 앞이 없다";
  if (/^\s*[“"']/.test(before)) return "대사 줄 — 따옴표 안에 이음말이 들어간다";
  if (koHead(before)) return `이미 「${koHead(before)}」로 열린다`;
  if (!ALLOWED_ADD.includes(add)) return `허용 목록 밖 이음말 「${add}」 — 문어체·조어 위험`;
  if (ALREADY_LINKED(before.trim())) return "앞 어절이 이미 이어 준다(-자/-자마자/-더니/-순간)";
  return undefined;
}

export type Gap = { book: string; page: number; line: number; ko: string; en: string; kind: "KO만" | "EN만"; mark: string };

/**
 * **사람이 보고 「이대로 둔다」고 정한 자리.** 검출기를 무디게 만들지 않으려고 여기 둔다 —
 * 규칙을 넓히면 다른 진짜 결함까지 조용히 지워지지만, 목록은 각 줄에 **이유와 날짜**가 남는다.
 * 🔴 늘리기 전에 먼저 물을 것: 「검출기가 틀린 건가, 본문이 옳은 건가?」
 *    2026-09-04에 열 건 중 **여덟이 검출기 결함**이었다(대사 줄·앞줄 연결·사전 구멍).
 *    목록에 넣는 것은 그 셋 중 어느 것도 아닐 때뿐이다.
 */
export const REVIEWED_EXCEPTIONS: Array<{ at: string; why: string }> = [
  { at: "family-s3B/7/1",
    why: "「어느새 밤이 깊어지고 있었어요 / The night was getting late」 — 진행형이 「어느새」를 받는다고 보고 편집장이 안 고름(2026-09-04 회신)" },
  { at: "friendship-s2B/8/4",
    why: "「친구 손에도 간식이 들렸지요 / Now the friend had a snack too」 — 「~도」를 「Now … too」로 옮긴 자리. 편집장이 안 고름(2026-09-04 회신)" },
];
const EXCEPTED = new Set(REVIEWED_EXCEPTIONS.map((e) => e.at));

export function findParityGaps(books: Array<{ key: string; ko: string[]; en: string[] }>): Gap[] {
  const out: Gap[] = [];
  for (const b of books) {
    b.ko.forEach((p, pi) => {
      const kl = p.split("\n"), el = (b.en[pi] ?? "").split("\n");
      if (kl.length !== el.length) return; // 줄 수가 다르면 짝을 못 맞춘다(다른 게이트 몫)
      kl.forEach((k, li) => {
        const e = el[li] ?? "";
        const kh = koHead(k);
        if (EXCEPTED.has(`${b.key}/${pi + 1}/${li + 1}`)) return;
        const base = { book: b.key, page: pi + 1, line: li + 1, ko: k.trim(), en: e.trim() };
        if (kh && !enMark(e)) { out.push({ ...base, kind: "KO만", mark: kh }); return; }
        if (kh || koAny(k)) return;
        /* 🔴 EN만 판정의 세 가지 정상 (2026-09-04 · 편집장 회신 뒤 전수 재분류에서 드러남).
           여섯 건을 「영어가 지어냈다」고 잡았는데 **여섯 다 본문이 옳고 검출기가 틀렸다**:
           ① **대사 줄** — KO만 판정엔 이미 제외를 걸어 놓고 이쪽엔 안 걸었다.
              「“만나서 정말 반가워!” / “So nice to meet you!”」의 So는 강조지 접속이 아니다.
           ② **앞 한국어 줄이 이미 이어 준다** — 「~하려던 순간,」·「~들여다보고,」로 끝나면
              한국어는 그 줄에서 잇고 영어는 **다음 줄 머리**에서 잇는다. 표지가 한 줄 옮겨
              앉았을 뿐 쪽 안에서는 짝이 맞는다. 줄 단위로만 보면 이게 안 보인다.
           ③ 한국어 표지를 내 사전이 몰랐다(「다음에도」) — 사전 구멍이지 본문 결함이 아니다. */
        if (/^\s*[“"']/.test(k)) return;                       // ①
        const prev = li > 0 ? kl[li - 1] : "";
        if (LINK_TAIL.test(prev.trim())) return;                // ②
        const eh = enHead(e);
        if (eh) out.push({ ...base, kind: "EN만", mark: eh });
      });
    });
  }
  return out;
}

/** 공백·토큰을 뺀 글자 수 — check_book_prose.ts의 분량(글자) 게이트와 같은 셈법. */
export const charsOf = (page: string) =>
  page.replace(/[\s%{}A-Z_:가-힣]*?%|\{[^}]+\}/g, "").replace(/\s/g, "").length;
