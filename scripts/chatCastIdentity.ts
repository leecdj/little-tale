/**
 * chatCastIdentity.ts — **이야기의 등장인물이 번역에서 일반명사로 뭉개지지 않았나.**
 *
 * ## 왜 있나 (라이브 실측 2026-09-01)
 * 플래그를 켜고 실제 응답을 보니 아이가 **🦄 카드를 눌렀는데 "baby horse"** 라고 나왔다.
 * 전수로 세어 보니 한 자리가 아니었다:
 *
 * | 한국어 | 영어가 된 것 | 뭉갠 횟수 |
 * |---|---|---|
 * | 요정 | the little one · the magic friend | 69 |
 * | 아기 용 | the baby animal | 52 |
 * | 부엉이 | the bird | 37 |
 * | 파랑새·참새 | the bird | 57 |
 * | 아기 유니콘 | baby horse | 18 |
 * | 고슴도치 | the little animal | 11 |
 *
 * 원인은 **어휘 단순화 패스**다. 「초등 목록 밖 낱말을 쉬운 말로」를 등장인물 이름에까지
 * 적용했다. 그런데 `unicorn`·`dragon`·`owl`·`fairy`·`hedgehog`는 **이미 `STORY_OBJECTS`에
 * 등재돼 있었다** — 게이트가 막은 게 아니라, 예외가 등재되기 전에 내 패스가 돌았고
 * 그 뒤로 아무도 다시 재지 않았다.
 *
 * 🔴 **이건 어휘 문제가 아니라 그림-글 어긋남이다.** 카드에 🦄가 그려져 있는데 글이 horse면
 *    ADR-0050이 「그림이 뜻을 알려 준다」며 예외를 연 바로 그 근거가 뒤집힌다.
 *
 * ## 무엇을 재나
 * 한국어 문구에 그 인물이 있으면 영어 문구에도 **그 인물의 이름**이 있어야 한다.
 * 대명사(she·it)로 받는 것은 허용하지 않는다 — 아이는 버블을 **하나씩** 듣기 때문에
 * 가리킬 대상이 그 버블 안에 없으면 누구 얘긴지 모른다.
 */

/** 한국어 표지 → 영어에서 반드시 나와야 할 이름. 정규식은 오탐을 피하려 좁게 잡는다. */
export const CAST: Array<{ ko: RegExp; en: RegExp; label: string }> = [
  // ⚠️ `용`은 한 글자라 «용기·용감»에 걸린다. 반드시 «아기 용»으로 좁힌다.
  { ko: /아기 용/, en: /\bdragons?\b/i, label: "아기 용 → dragon" },
  { ko: /요정/, en: /\bfairy|fairies\b/i, label: "요정 → fairy" },
  { ko: /부엉이/, en: /\bowls?\b/i, label: "부엉이 → owl" },
  { ko: /유니콘/, en: /\bunicorns?\b/i, label: "유니콘 → unicorn" },
  { ko: /고슴도치/, en: /\bhedgehogs?\b/i, label: "고슴도치 → hedgehog" },
  { ko: /다람쥐/, en: /\bsquirrels?\b/i, label: "다람쥐 → squirrel" },
  { ko: /파랑새/, en: /\bblue bird\b/i, label: "파랑새 → blue bird" },
  { ko: /참새/, en: /\blittle bird\b/i, label: "참새 → little bird" },
  /**
   * 🔴 **댕댕이는 «the puppy»다** — 편집장 확정. 음역(`Dangdang`)이 아니다.
   * 한 번 고쳤는데 **자연스러움 재저작이 여섯 줄에서 되살렸다**(2026-09-01) — 아무 게이트도
   * 그걸 안 봤기 때문이다. 이름 하나가 조용히 돌아오는 건 이 리포에서 두 번째다.
   */
  { ko: /댕댕이/, en: /\bpupp(y|ies)\b/i, label: "댕댕이 → the puppy (Dangdang 금지)" },
  /**
   * 편집장 판정 2026-09-01: 「저 어휘 괜찮아」 — `magpie`·`crow`를 **그대로 쓴다.**
   * 초등 권장 어휘 밖이지만 ADR-0050의 사물 예외와 같은 근거다 — **카드 그림이 그 새를 보여 준다.**
   * 그 전까지 둘 다 `the bird`였는데, adventure엔 파랑새·friendship엔 참새가 이미 있어
   * **같은 테마 안에서 새가 겹쳤다.** 이름을 주는 쪽이 아이에게 더 분명하다.
   */
  { ko: /까치/, en: /\bmagpies?\b/i, label: "까치 → magpie" },
  { ko: /까마귀/, en: /\bcrows?\b/i, label: "까마귀 → crow" },
];

/**
 * 편집장 판정 대기 — 게이트를 통과시키되 «남아 있다»고 말한다.
 * 지금은 비어 있다(까치·까마귀는 2026-09-01에 판정이 나와 위 `CAST`로 올라갔다).
 * 새로 «부를 이름이 없는» 인물이 생기면 여기 넣어 보고서에 계속 뜨게 한다 — 조용히 잊히지 않도록.
 */
export const PENDING: Array<{ ko: RegExp; now: string; label: string }> = [];
