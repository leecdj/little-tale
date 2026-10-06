/**
 * landingTalkDemo.ts — 첫 화면이 보여 주는 **속마음 질문 한 줄**의 출처(순수).
 *
 * ## 왜 있나 (2026-10-06 편집장 확정 — 릴스→랜딩 다리)
 * 릴스가 매일 증명하는 것은 「아이 속마음」인데 첫 화면 큰 글씨는 「동화를 만드는 아이로」였다.
 * 둘을 잇는 문장이 없어서, 릴스를 보고 온 부모가 기대한 것을 **Step 3까지 스크롤해야** 만났다.
 *
 * ## 🔴 장면을 떼고 **질문만** 남긴다 (편집장 2차 지시: 「한 줄로만, 볼드처럼」)
 * 첫 판은 「장면 + 질문」 두 줄이었는데 **사탕 성 장면이 이상했다**(편집장). 맞는 지적이다 —
 * 장면은 그 책을 읽은 사람에게만 뜻이 있고, 첫 화면에 온 부모는 그 책을 안 읽었다.
 * 질문만 남기면 **아무 맥락 없이도 서야** 하므로, 고르는 기준이 더 좁아진다(아래).
 *
 * ## 고르는 기준 — 자리가 아니라 **뜻**
 *   ① `kind: "self"` — **아이 자신**의 경험·감정을 묻는 문항만. `wish`(「이런 게 있으면
 *      좋겠어?」)는 **그 책의 물건**을 가리켜 장면 없이는 뜻이 없다. 사탕 성이 바로 그 갈래다.
 *   ② `{주인공}` 치환이 **없는** 문항만 — 첫 화면엔 아이 이름도 주인공 이름도 없다.
 *   ③ 테마는 `magic` 하나로 묶는다 — 랜딩 시연(`AppendixDemo`)이 여는 책의 테마와 같게.
 *      전 테마를 섞으면 질문은 좋아도 **아래 시연과 다른 세계**를 말하게 된다.
 * 셋을 통과한 것이 저작 순서대로 들어오고, 첫 **세 개**만 쓴다(도는 데모에 셋이면 충분하다).
 *
 * 🔴 문구를 여기 적지 않는다 — 저작(`TALK_BOOKS`)이 원본이다. 옮겨 적으면 저작이 바뀌는 날
 *    이쪽만 낡고, 그때 아무도 모른다.
 */
import { TALK_BOOKS } from "../../content/talk/index.ts";
import { lineToText } from "./fillHero.ts";

/**
 * 🔴 `AppendixDemo.tsx`의 `TALK_DEMO_SAMPLE`과 **같은 테마여야 한다**
 * (`landingTalkDemo.test.ts`가 그 파일을 읽어 대조한다).
 */
export const LANDING_TALK_THEME = "magic";

/** 도는 데모에 세우는 질문 수. 둘이면 「책마다 다르다」가 약하고, 넷부터는 안 보고 지나간다. */
const MAX_QUESTIONS = 3;

/**
 * 첫 화면이 번갈아 보여 주는 질문들. **한 줄짜리 완성 문장**이고 장면이 필요 없다.
 * 비면 호출부가 카드를 안 그린다(빈 카드보다 낫다).
 */
export const LANDING_TALK_QUESTIONS: readonly string[] = (() => {
  const out: string[] = [];
  for (const book of TALK_BOOKS) {
    if (book.theme !== LANDING_TALK_THEME) continue;
    for (const item of book.items) {
      if (item.kind !== "self") continue;          // ① 아이 자신에 대한 물음만
      const q = lineToText(item.ask[0], "");       // 이름 치환 없음 — 빈 이름으로 렌더
      if (!q.trim() || q.includes("{")) continue;  // ② 치환이 남으면 버린다
      if (!out.includes(q)) out.push(q);
    }
  }
  return out.slice(0, MAX_QUESTIONS);
})();
