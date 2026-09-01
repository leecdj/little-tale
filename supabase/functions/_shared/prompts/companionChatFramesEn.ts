/**
 * companionChatFramesEn.ts — 영어 챗이 **그 자리에서 짓는** 문장들.
 *
 * ## 🔴 이 파일은 `koreanJosa.ts`를 import 하지 않는다
 * 그게 «영어 경로가 조사를 안 탄다»를 지키는 방법이다. 못 부르게 하는 가장 확실한 길은
 * 손이 닿지 않는 것이라, 규율이 아니라 **의존성**으로 막는다.
 * `companionChatFrames.test.ts`가 이 파일에 그 import가 없음을 검사한다.
 *
 * ## 레지스터 — «native처럼, 그런데 어렵지 않게» (편집장 2026-08-31)
 * 읽는 아이는 미국 아이가 아니라 **영어를 배우는 한국 아이**다(ADR-0040). 그래서:
 * - 낱말은 **교육부 초등 권장 어휘 800** 안에서 고른다. 자 = `scripts/check_en_word_level.ts`
 * - 문장은 **짧게**. 어려운 낱말을 쉬운 낱말로 바꾸는 게 아니라 **문장을 짧게 나눈다**
 *   (`theme-pipeline.md:88` — "쉽게 만들다 그림을 죽이지 말 것")
 * - 직역하지 않는다. 한국어 어순을 옮기면 어휘가 쉬워도 영어가 아니다
 *
 * ## 🔴 저작 계약 — P2·P3의 영어 팔레트가 지켜야 할 문장 모양
 * 아래 프레임이 조각을 **문장 한가운데 꽂는다.** 그래서 영어 저작은 모양이 정해져 있다:
 *
 * | 조각 | 들어가는 자리 | 모양 | 보기 |
 * |---|---|---|---|
 * | `value`  | `We ___!`            | **과거형 동사구** | `tiptoed past the sofa` |
 * | `qFrag`  | `Should we ___, or ___?` | **동사원형구**   | `look under the pillow` |
 * | `label`  | `Just then, ___ and ___ came over!` | **명사구** | `Mom` · `the puppy` |
 * | 배경     | `This is ___.`       | **명사구**       | `the living room sofa` |
 *
 * 이 계약이 깨지면 문장이 비문이 된다 — 낱말만 옮기고 모양을 안 맞추면 «We to run fast!»가 된다.
 * 계약은 `companionChatFrames.test.ts`가 대표 예시로 고정하고, 전수 판정은 P6의 누출 가드가 한다.
 */
import type { ChatFrames } from "./companionChatFrames.ts";

/**
 * 이름 토큰 치환 — 영어엔 조사가 없으니 **이름만 꽂는다.**
 * 한국어판의 열한 토큰을 그대로 받는다(저작이 공유 팔레트라 같은 토큰이 온다).
 * 호격(`{이름:호격}`)도 이름 그대로다 — 영어는 부를 때 이름이 안 바뀐다.
 */
function subNamesEn(s: string, childName: string, heroName: string): string {
  return s
    .replace(/\{이름:[^}]*\}/g, childName)
    .replace(/\{주인공:[^}]*\}/g, heroName)
    .replace(/\{이름\}/g, childName)
    .replace(/\{주인공\}/g, heroName);
}

export const EN_FRAMES: ChatFrames = {
  subNames: subNamesEn,

  resultIdle: () => "Our story keeps going!",

  /**
   * `last` = 그 카드의 영어 value(과거형 동사구) — 위 저작 계약 참조.
   *
   * 🔴 **서술은 «I»다**(편집장 판정 2026-09-01). 한국어 프레임은 「우리가 …」이지만
   * 영어에서 `We ${last}!`는 **누가 했는지를 흐린다** — 아이가 고른 행동을 밀리가 알려 주는
   * 자리이므로 화자가 하나여야 한다. 질문(`Should we …?`)은 반대로 **we가 맞다** —
   * 거기는 같이 정하자는 자리다. 「이야기」는 둘의 것이라 `Our story`는 그대로 둔다.
   */
  resultCausal: (last) => `I ${last}! Our story took one more step!`,

  exploreQuestion: (a, b) => `Oh, what is that? A ${a}! And a ${b} too! Where should we run first?`,

  goalQuestion: (qA, qB) => `Should we ${qA}, or ${qB}?`,

  // 상시 경로 — 조력자 둘이 다가오는 Q4.
  helperArrival: (a, b, tail) => `Just then, ${a} and ${b} came over! ${tail}`,
  helperTail: () => "They both want to help us!",
  helperLead: () => "Who should we go with?",

  midQuestion: (dest, qA, qB) => `${dest} Should we ${qA}, or ${qB}?`,
  advanceQuestion: () => "How should we go?",

  celebrateLead: () => "We did it! It is all thanks to you! How should we show we are happy?",

  restLead: () => "Phew. All that playing made me sleepy...",
  restTail: () => "What should we do to rest?",

  farewellQuestion: () => "I do not want to go yet! Before we say goodbye, what should we do?",
  farewellSignal: () => "The sky has turned sunset orange. It must be time to go home...",

  /**
   * 영어엔 «-기 → -ㄹ까» 같은 어미 변환이 없다. 저작 `qFrag`가 있으면 그것을 쓴다.
   *
   * 🔴 **없으면 `value`로 떨어지는데, 그건 비문이 될 수 있다** —
   *    `value`는 과거형 계약이라 «Should we tiptoed past the sofa?»가 된다(reviewer 2026-08-31).
   *    한국어는 어미 변환으로 이 자리를 메우지만 영어엔 그런 장치가 없다.
   *
   *    그래서 이 폴백은 **안전망이 아니라 마지막 수단**이고, 진짜 방어는 저작 게이트다:
   *    «한국어에 qFrag가 있는 카드는 영어에도 qFrag가 있어야 한다»를
   *    `chatI18nCoverage.test.ts`가 강제한다. 폴백이 실제로 도는 상황 = 게이트가 뚫린 상황.
   */
  qFragFallback: (o) => o.qFrag ?? o.value,

  greetingFallback: (bg) => `Hi! I am Milli. This is ${bg}. Let's have a fun adventure here today!`,
};
