/**
 * landingTalkDemo.ts — 랜딩이 보여 주는 **속마음 질문 한 장**의 출처(순수).
 *
 * ## 왜 있나 (2026-10-06 편집장 확정 — 릴스→랜딩 다리)
 * 릴스가 매일 증명하는 것은 「아이 속마음」인데 랜딩 첫 화면은 「동화를 만드는 아이로」였다.
 * 둘을 잇는 문장이 첫 화면에 없어서, 릴스를 보고 온 부모가 기대한 것을 **Step 3까지 스크롤해야**
 * 만났다. 그래서 그 카드 한 장을 첫 화면으로 올린다.
 *
 * ## 🔴 문구를 복제하지 않는다
 * 질문은 **샘플북의 저작 문항**이다(`MAGIC_TALK`). 랜딩에 옮겨 적으면 저작이 바뀌는 날 이쪽만
 * 낡고, 그때 아무도 모른다 — `AppendixDemo`가 같은 이유로 `resolveTalkBook`을 쓴다.
 * 그 파일은 이미 검수를 통과한 무거운 파일이라 **건드리지 않고**, 같은 두 함수를 여기서 다시
 * 불러 같은 책을 푼다. 대신 **두 곳이 같은 책을 보는지 테스트가 대조한다**(리팩터 대신 가드 —
 * `backMatterCopy.ts`가 `PageStrip`에 쓴 것과 같은 수법).
 *
 * ⚠️ 못 풀면 `null`이다. 호출부는 그러면 **카드를 안 그린다** — 빈 카드나 지어낸 문장보다 낫다.
 */
import { sampleBookById } from "../sampleBooks.ts";
import { resolveTalkBook } from "./resolveTalkBook.ts";
import { lineToText } from "./fillHero.ts";

/**
 * 🔴 `AppendixDemo.tsx`의 `TALK_DEMO_SAMPLE`과 **같은 id여야 한다**(`landingTalkDemo.test.ts`가
 * 그 파일을 읽어 대조한다). 두 자리가 다른 책을 보면 첫 화면과 Step 3이 다른 이야기를 말한다.
 */
export const LANDING_TALK_SAMPLE_ID = "magic-s3B";

const SAMPLE = sampleBookById(LANDING_TALK_SAMPLE_ID);
const BOOK = SAMPLE ? resolveTalkBook(SAMPLE) : null;

export interface LandingTalkCard {
  /** 책에서 무슨 일이 있었나 — 질문의 앞자리. */
  scene: string;
  /** 부모가 아이에게 읽어 주는 질문. */
  question: string;
}

/**
 * 첫 화면에 세울 한 장 — 저작 순서의 **첫 문항**이다.
 *
 * 🔴 왜 첫 문항인가: `MAGIC_TALK[0]` ①의 머리 주석이 *"첫 질문은 아이가 신나서 답하는 것으로
 *    시작한다 — 마음이 열린 뒤에 감정을 물으면 훨씬 잘 나온다"*고 적는다. 첫 화면에서 보여 줄
 *    것도 같은 이유로 그 문항이다(두 번째는 「떨린 적 있어?」로 무게가 있다).
 * 🔴 `say`/`ask`는 여러 줄이고 `{주인공}` 치환이 필요하다 — `lineToText`가 그걸 한다.
 *    **이름을 우리가 지어 넣지 않는다**(그 책의 주인공 이름이 들어간다).
 */
export const LANDING_TALK_CARDS: readonly LandingTalkCard[] = (() => {
  if (!BOOK || !SAMPLE) return [];
  const hero = SAMPLE.heroName;

  /**
   * 🔴 **자리가 아니라 뜻으로 정렬한다**(`AppendixDemo`가 샘플북을 고를 때와 같은 규율 —
   * 저작 순서가 바뀌면 자리로 고른 것은 조용히 다른 문항이 된다).
   * `kind: "self"`(아이 자신의 감정을 묻는 문항)가 **먼저** 선다. 첫 화면이 파는 것은
   * 「이런 게 있으면 좋겠어?」라는 상상이 아니라 **아이가 자기 얘기를 하는 순간**이기 때문이다
   * (편집장 2026-10-06 「진짜 속마음 꺼내는 것처럼」). 나머지는 저작 순서 그대로 뒤에 붙는다.
   */
  const ordered = [...BOOK.items].sort((a, b) => Number(b.kind === "self") - Number(a.kind === "self"));

  /**
   * 🔴 질문은 **첫 줄 하나만**이다. 저작의 둘째 줄은 아이가 답한 **뒤에** 묻는 후속 질문이라,
   * 한꺼번에 보이면 질문이 두 개로 읽혀 무엇에 답할지가 흐려진다(편집장 「깔끔하게 축약」).
   * 책에서 부모가 만나는 전체 문항은 그대로다 — 줄이는 것은 **첫 화면 미리보기**뿐이다.
   */
  return ordered
    .map((item) => ({
      scene: item.say.map((ln) => lineToText(ln, hero)).join(" "),
      question: lineToText(item.ask[0], hero),
    }))
    .filter((c) => c.scene.trim() !== "" && c.question.trim() !== "");
})();

/** 첫 화면이 처음 그리는 한 장 — 없으면 카드를 아예 안 그린다(빈 카드보다 낫다). */
export const LANDING_TALK_CARD: LandingTalkCard | null = LANDING_TALK_CARDS[0] ?? null;
