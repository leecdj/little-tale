import type { WordEntry } from "./appendixTypes.ts";

/**
 * 슬롯 5 — 부모와 나누는 대화(스펙 §3.5).
 *
 * 왜 채점이 없는가: §1.2의 child-analytic talk 효과는 **아이가 말할 때** 나온다.
 * 앱이 3지선다로 채점하는 건 토론이 아니라 시험이다. 그래서 여기는 **정답이 없는 자리**다.
 *
 * 어투는 **부모 대상 해요체**(`docs/PRODUCT.md` 부모 카피 규칙) — 아이 대사 규칙이 아니다.
 */
export interface TalkPrompt {
  /** CROWD 어디에 해당하는가 — 부모에게 왜 이 질문인지 보여준다. */
  kind: "recall" | "open" | "distancing";
  label: string;
}

/**
 * 🔴 **질문이 고른 낱말을 문다**(편집장 지적 2026-08-06).
 *
 * 종전엔 테마 무관 3문장("오늘 이야기에서 가장 재미있었던 데가 어디였어?")을 낱말 순서로
 * 돌려 배정했다 — 아이가 "찰방찰방"을 골랐는데 질문이 그 낱말과 **아무 상관이 없었다.**
 * 고르는 일이 질문을 여는 열쇠일 뿐, 무엇을 고르든 같은 말이 나오니 고르는 의미가 없었다.
 *
 * 이제 질문은 `talkQuestionFor(prompt, name, entry)`가 **그 낱말로** 만든다.
 * 문장 전체를 낱말별로 저작하지 않는 이유: 표제어가 250개라 저작·검수 비용이 서고,
 * 품사(사전에 이미 있다)만 알면 조사 처리로 전 표제어에 성립하는 틀이 나온다.
 */
export const TALK_PROMPTS: readonly TalkPrompt[] = [
  { kind: "recall", label: "떠올리기" },
  { kind: "open", label: "상상하기" },
  { kind: "distancing", label: "내 삶과 잇기" },
] as const;

/** 질문 생성에 필요한 최소 낱말 정보 — 사전 전체를 끌고 다니지 않는다. */
export type TalkWord = Pick<WordEntry, "word" | "pos">;

/** `_shared/koreanJosa.ts` josa('이도/도')의 FE 미러(소스는 _shared가 진실 — FE 런타임 import 선례 없음).
 *  받침 있는 이름은 접미 '이'를 포함한다("주은이도"), 없으면 그냥 붙인다("하나도").
 *  비한글 종결은 원본과 동일하게 받침형("이도")으로 폴백. */
function withIdo(name: string): string {
  const c = name.charCodeAt(name.length - 1);
  const isHangul = c >= 0xac00 && c <= 0xd7a3;
  const noBatchim = isHangul && (c - 0xac00) % 28 === 0;
  return `${name}${noBatchim ? "도" : "이도"}`;
}

/** 마지막 글자의 받침 코드. 0 = 받침 없음, 8 = ㄹ, 비한글 = null(받침형으로 폴백 — withIdo와 같은 관례). */
function batchimOf(word: string): number | null {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return null;
  return (c - 0xac00) % 28;
}

/** 을/를 · 이/가 — 받침 유무로 고른다. */
function josa(word: string, withBatchim: string, without: string): string {
  return batchimOf(word) === 0 ? without : withBatchim;
}

/** (으)로 — ㄹ 받침은 "로"다("연필로"가 아니라 "물로"류). */
function euroRo(word: string): string {
  const b = batchimOf(word);
  return b === 0 || b === 8 ? "로" : "으로";
}

/**
 * 낱말 → 질문. **품사가 틀을 고른다** — "풀숲 흉내 내 볼까?"나 "찰방찰방을 본 적 있어?"처럼
 * 품사가 어긋난 문장을 내지 않기 위해서다. 품사는 사전(`wordDictionary.ts`)이 이미 갖고 있다.
 *
 * 반환값에는 `{이름:이도}`/`{이름}` 토큰이 남아 있을 수 있다 — 치환은 `talkQuestionFor`가 한다.
 */
function questionTemplateFor(kind: TalkPrompt["kind"], entry: TalkWord): string {
  const w = entry.word;
  switch (kind) {
    case "recall":
      // "N쪽 다시 읽기" 버튼이 바로 아래에 있다 — 기억이 안 나면 그 길로 확인하러 간다.
      return `"${w}"${josa(w, "이", "가")} 책 어디서 나왔는지 기억나?`;
    case "open":
      return `"${w}"${euroRo(w)} 새로운 이야기를 지어 볼까?`;
    case "distancing":
      switch (entry.pos) {
        case "의태어":
          return `{이름:이도} "${w}" 흉내 내 볼 수 있어?`;
        case "명사":
          return `{이름:이도} ${w}${josa(w, "을", "를")} 본 적 있어? 어디서 봤어?`;
        case "동사":
          return `{이름:이도} "${w}" 하고 말한 적 있어? 언제였어?`;
        case "형용사":
          return `우리 곁에서 ${w} 것을 같이 찾아볼까?`;
        default: // 부사 등 — "도무지 해 본 적 있어?"처럼 틀이 어긋나는 품사는 쓰임을 묻는다.
          return `"${w}"라는 말은 언제 쓰면 좋을까?`;
      }
  }
}

/** 질문을 만든다 — 낱말이 틀을 고르고, 이름 자리를 채운다. 이름이 없으면 **조사까지 함께**
 *  지운다. 토큰만 지우면 "도 그런 적 있어?"가 남는다(2026-08-04 실측, 라이브 결함). */
export function talkQuestionFor(prompt: TalkPrompt, authorName: string, entry: TalkWord): string {
  const q = questionTemplateFor(prompt.kind, entry);
  const name = authorName.trim();
  if (!name) return q.replace(/\{이름(?::[가-힣]+)?\}(?:이?도)?\s*/g, "").trim();
  return q
    .replace(/\{이름:이도\}/g, withIdo(name))
    .replace(/\{이름\}/g, name);
}

/** 본문에서 그 낱말이 **처음 나오는** 쪽. 없으면 null. */
export function firstPageWithWord(
  pages: readonly { number: number; content?: string }[],
  word: string,
): number | null {
  for (const p of [...pages].sort((a, b) => a.number - b.number)) {
    if (typeof p.content === "string" && p.content.includes(word)) return p.number;
  }
  return null;
}

/**
 * 부모가 보는 "오늘의 낱말" 목록 — 낱말·품사·뜻·나온 쪽.
 *
 * 나온 쪽이 있으면 부모가 그리로 가서 다시 읽어준다 → §1.2의 **반복 읽기**가 여기서 발생한다.
 * 못 찾으면 `page: null`로 두고 링크를 숨긴다(거짓 링크보다 없는 게 낫다).
 * `pos`는 질문 틀 선택에 쓴다(`questionTemplateFor`).
 */
export function todayWords(
  words: readonly WordEntry[],
  pages: readonly { number: number; content?: string }[],
): Array<{ id: string; word: string; pos: string; gloss: string; page: number | null }> {
  return words.map((w) => ({
    id: w.id,
    word: w.word,
    pos: w.pos,
    gloss: w.gloss,
    page: firstPageWithWord(pages, w.word),
  }));
}
