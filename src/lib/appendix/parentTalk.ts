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
  /**
   * 아이가 **몸으로 무엇을 하는가**.
   *   fetch = 집에서 그런 것을 찾아온다 (사물·성질)
   *   act   = 그 몸짓을 직접 해 본다 (동사)
   *   share = 내 이야기를 한다 (의태어·감탄사·부사 — 무엇을 할 때 그런지, 누구에게 그랬는지)
   *
   * ⚠️ 종전 값은 `recall`·`open`·`distancing`(CROWD 술어)이었다. 이름이 교재 용어인 것도,
   *    `recall`이 정답 있는 질문을 만든 것도 2026-08-06에 함께 폐기됐다(아래 주석).
   */
  kind: "fetch" | "act" | "share";
  label: string;
}

/**
 * 🔴 **질문이 시험을 그만둔다 — 이제 심부름이다**(편집장 결정 2026-08-06).
 *
 * ## 무엇이 문제였나
 * 종전 세 갈래는 `떠올리기`·`상상하기`·`내 삶과 잇기`였고, 그중 첫 갈래가 이렇게 물었다:
 * `"성벽"이 책 어디서 나왔는지 기억나?` — 편집장 판정은 **"너무 교육식이어서 애들 기억도
 * 못 할 것 같은데"** 였다. 정확한 지적이다. 그건 대화가 아니라 **인출 시험**이고,
 * 정답이 있는 질문은 부록의 마지막 장을 **아이가 지는 판**으로 만든다.
 *
 * ## 그래서 무엇으로 바꿨나 — 집에서 찾아오기
 * 질문의 대상이 **책 속**에서 **지금 이 방**으로 옮겨간다:
 *   `성벽처럼 단단한 것, 집에서 하나만 찾아와 볼까?`
 * 이유 셋:
 *   ① **정답이 없다.** 아이가 가져오는 것이 곧 답이라 틀릴 수가 없다(§3.5 "채점 없는 자리").
 *   ② **어휘 전이(transfer)의 정의 그 자체다.** 책 안의 낱말이 내 세계의 물건에 붙는 순간
 *      그 낱말은 아이 것이 된다 — §1.2가 말하는 "뜻 설명"의 가장 강한 형태다.
 *   ③ **부모가 대화를 시작할 필요가 없다.** 아이가 뛰어갔다 돌아오는 것 자체가 대화의 시작이라
 *      부모는 "왜 그걸 골랐어?"만 하면 된다. 종전엔 부모가 먼저 질문을 읽어야 뭐라도 일어났다.
 *
 * ## 세 갈래
 * 낱말은 품사가 제각각이라(명사·의태어·형용사·동사) 하나의 틀로는 다 못 담는다. 그래서
 * **몸으로 할 수 있는 일**을 셋으로 나눈다 — 찾아오기 · 해 보기 · 이야기하기.
 * 어느 갈래를 쓸지는 `questionTemplateFor`가 **품사로** 고른다(사전에 이미 있는 값).
 *
 * 문장 전체를 낱말별로 저작하지 않는 이유는 종전과 같다: 표제어가 250개라 저작·검수 비용이
 * 서고, 품사만 알면 조사 처리로 전 표제어에 성립하는 틀이 나온다.
 */
export const TALK_PROMPTS: readonly TalkPrompt[] = [
  { kind: "fetch", label: "찾아오기" },
  { kind: "act", label: "해 보기" },
  { kind: "share", label: "이야기하기" },
] as const;

/** 질문 생성에 필요한 최소 낱말 정보 — 사전 전체를 끌고 다니지 않는다. */
export type TalkWord = Pick<WordEntry, "word" | "pos">;

/** `_shared/koreanJosa.ts` josa('이도/도')의 FE 미러(소스는 _shared가 진실 — FE 런타임 import 선례 없음).
 *  받침 있는 이름은 접미 '이'를 포함한다("주은이도"), 없으면 그냥 붙인다("하나도").
 *  비한글 종결은 원본과 동일하게 받침형("이도")으로 폴백. */
export function withIdo(name: string): string {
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

/**
 * 🔴 **품사가 갈래를 고른다** — 아이에게 시킬 수 있는 일이 낱말마다 다르기 때문이다.
 *
 * `찰방찰방`을 집에서 찾아올 수는 없고(그건 소리다), `성벽`을 흉내 낼 수도 없다(그건 물건이다).
 * 종전에도 품사 분기는 있었지만 **한 갈래 안에서만** 썼고, 나머지 두 갈래는 품사와 무관하게
 * 정답 있는 질문을 냈다. 이제 품사가 **갈래 자체**를 정한다.
 *
 * | 품사 | 갈래 | 아이가 하는 일 |
 * |---|---|---|
 * | 명사·형용사 | fetch | 집에서 그런 것을 찾아온다 |
 * | 동사 | act | 그 몸짓을 해 본다 |
 * | 의태어·감탄사·부사 | share | 언제·누구에게 그런지 이야기한다 |
 */
export function kindForPos(pos: string): TalkPrompt["kind"] {
  if (pos === "명사" || pos === "형용사") return "fetch";
  /* 🔴 **의태어가 act에서 share로 옮겨왔다**(편집장 결정 2026-08-06).
     종전 `"두근두근" 흉내를 한 번 내 볼까?`는 아이에게 **연기를 시키는** 질문이었다.
     지금은 `무엇을 할 때 두근두근해?` — 아이가 **자기 이야기를 하는** 질문이라 갈래가
     이야기하기다. 몸으로 흉내 내는 갈래(act)에는 동사만 남는다. */
  if (pos === "동사") return "act";
  return "share";
}

/**
 * 낱말 → 질문.
 *
 * ⚠️ **정답이 있는 질문을 만들지 않는다**(편집장 결정 2026-08-06). 어디서 나왔는지·무슨 뜻인지
 *    묻는 순간 이 장은 시험이 된다. 여기서 아이가 하는 일은 **가져오거나, 해 보거나, 말하는 것**
 *    뿐이고 셋 다 틀릴 수가 없다.
 * ⚠️ 문장은 **아이에게 건네는 말**이다(부모가 소리 내어 읽는다). 화면 안내문만 해요체다.
 *
 * 반환값에는 `{이름:이도}`/`{이름}` 토큰이 남아 있을 수 있다 — 치환은 `talkQuestionFor`가 한다.
 */
function questionTemplateFor(kind: TalkPrompt["kind"], entry: TalkWord): string {
  const w = entry.word;
  switch (kind) {
    case "fetch":
      // 사물은 그것과 **닮은 것**을 찾는다 — 성벽 자체는 집에 없지만 단단한 것은 있다.
      return entry.pos === "형용사"
        ? `집에서 ${w} 것을 하나만 찾아와 볼까?`
        : `${w}${josa(w, "이", "가")} 생각나는 물건, 집에서 하나만 찾아와 볼까?`;
    case "act":
      // 이제 이 갈래에는 동사만 온다(`kindForPos`) — 의태어는 share로 옮겼다.
      return `"${w}" 하는 걸 한 번만 해 볼까?`;
    default:
      /*
        🔴 **부사에 "언제 그랬는지"를 붙이면 비문이 된다**(감사 EDU-P0-004 · 2026-08-06).
           이 갈래는 한 틀을 돌려 쓰고 있었다.
             감탄사 → `언제 "고마워" 그랬는지` … 성립
             부사   → `언제 "수북이" 그랬는지` · `언제 "새하얗게" 그랬는지` … **비문**
           이 문장은 마지막 장에서 **부모가 소리 내어 읽는 유일한 대사**라 비문이 그대로 들린다.
           그래서 품사로 가른다.
        ⚠️ 기존 테스트(토큰·물음표·낱말 포함)는 비문을 못 잡는다 — 품사별 문장을 못 박는
           테스트를 `parentTalk.test.ts`에 함께 둔다.

        🔴 **감탄사·의태어 문장이 2026-08-06에 편집장 문안으로 교체됐다.**
           바뀐 이유는 문법이 아니라 **일상성**이다. 종전 둘은 생성기 출력이긴 했지만
           부모가 실제로 아이에게 건넬 말은 아니었다:
             감탄사 `{이름}도 언제 "고마워" 하고 말했는지 이야기해 줄래?` — 취조에 가깝다
             의태어 `"두근두근" 흉내를 한 번 내 볼까?`                  — 연기를 시킨다
           지금은 둘 다 **아이가 자기 경험을 떠올려 답하는** 질문이다.
           ⚠️ 이름 토큰이 사라졌다 — 감탄사 문장이 이름 없이도 완결된다.
      */
      if (entry.pos === "감탄사") return `누구에게 "${w}!" 하고 말해 본 적이 있어?`;
      /* 의태어는 `하다`가 붙는다(`두근두근하다`·`반짝반짝하다`) — 소리 흉내말도 마찬가지라
         (`콰아아하다`) 74개 전 표제어에서 성립한다.
         🔴 "무엇을 할 때 ~해?" → "어떤 것이 ~해?"(신선한 눈 QA 2026-08-07) — 행동어(바스락바스락)는
            둘 다 성립하지만 상태어(알록달록)에서 앞 틀이 어색했다. 품사에 상태/행동 축이 없어
            둘 다 성립하는 틀 하나로 통일한다. */
      if (entry.pos === "의태어") return `어떤 것이 ${w}해?`;
      return `"${w}"라는 말, 언제 쓰면 좋을까?`;
  }
}

/** 그 낱말이 받는 갈래 — 품사가 정한다(`kindForPos`). 화면은 이 하나만 띄운다. */
export function promptForWord(entry: TalkWord): TalkPrompt {
  const kind = kindForPos(entry.pos);
  return TALK_PROMPTS.find((p) => p.kind === kind) ?? TALK_PROMPTS[0];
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
