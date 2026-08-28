/**
 * companionSceneExtras.ts — [R3 2026-08-22] **산문이 부르는데 역할 표에는 없는 인물.**
 *
 * ## 왜 (편집장 실지적)
 * 가족 s2B p9 본문은 «옆집 강아지 바둑이»가 달려 나와 접시에 뛰어오르는 장면이다. 그런데 그림
 * 프롬프트의 캐스트는 주인공+조력자 둘뿐이고 거기에 «EXACTLY 2 CHARACTERS … NO ONE else» 와
 * «다른 동물 금지»가 붙는다 — **사건의 상대를 그리지 말라고 명령하고 있었다.** 조력자가 강아지로
 * 뽑히면 화면의 유일한 강아지가 조력자라, 모델은 조력자에게 바둑이 행동을 시킨다.
 *
 * 원인은 캐스트가 역할 표(hero·helper·helpee)에서만 나오고 **산문을 안 읽는다**는 것이었다.
 *
 * ## 캐스트가 아니라 별도 칸인 이유
 * 캐스트 줄은 **첨부된 참조 초상과 1:1로 묶여 있다**("matches the SECOND attached reference
 * portrait"). 조역에겐 초상이 없으므로 같은 칸에 넣으면 없는 초상을 가리키게 된다.
 * 그래서 «그려야 하지만 초상은 없는 인물»로 따로 세우고, 군중 금지에서 면제한다.
 *
 * ## 무엇을 여기 넣나 — «등장»만, «언급»은 아니다
 * 그림은 대사를 그리지 않는다. 「이건 엄마 별, 이건 아빠 별!」처럼 **대사 속에서만 불린 이름**은
 * 화면에 없다. 서술문이 그 인물의 행동·상태를 말할 때만 등재한다.
 * 후보 뽑기 = `node scripts/extract_scene_extras.mjs <테마>` (판정은 사람이 한다 — 결정 브리프 R3-나안).
 *
 * ## 저작 규칙
 * - `look` = EN 외형 한 줄. **조력자와 확연히 달라야 한다** — 같은 종이면 크기·색·표식을 갈라 적는다
 *   (시중 그림책 작법: 체형·색이 비슷한 둘은 시각적 혼동을 만든다).
 * - `action` = 그 쪽에서 하는 일. 산문이 이미 말하므로 **짧게**, 산문과 다투지 않게.
 * - 페이지 번호는 **15장 기준**(옛 20장 매핑 없음).
 */
import type { SceneExtra } from "./companionSceneSpec.ts";

/** 페이지(1..15) → 그 쪽에 실제로 서 있는 조역들. */
export type EpisodeSceneExtras = Partial<Record<number, SceneExtra[]>>;

// ── 가족 s2B(마당 그네 · 간식 배달) ──
// 조력자는 엄마·아빠·강아지·할머니로 회전한다. 바둑이는 **그중 무엇과도 겹치면 안 되는** 옆집 개다.
const BADUGI: SceneExtra = {
  name: "바둑이",
  // 🔴 조력자가 «강아지»로 뽑히면 한 화면에 개가 둘이다. 실측(2026-08-22 2차 렌더 p9): 색·목줄만
  //    갈라 적었더니 모델이 **한 마리로 합쳤다**(조력자의 크림색 몸 + 바둑이의 파란 목줄).
  //    그래서 색이 아니라 **실루엣**을 가른다 — 귀·주둥이·다리 길이는 접히지 않는다.
  look:
    "the neighbour's dog — a big long-eared hound: very long drooping ears that hang past the jaw, " +
    "a long muzzle, tall legs and a lean body, deep chestnut-and-white coat with a dark patch over " +
    "one eye, wearing a blue collar. It is a different breed and clearly taller than any dog in the " +
    "SCENE CAST — never small, never round, never cream-coloured",
};
const GRANDPA: SceneExtra = {
  name: "옆집 할아버지",
  look:
    "the neighbour grandfather — a kindly old man with white hair, round glasses, " +
    "a soft grey cardigan and slippers",
};

const FAMILY_S2_B_EXTRAS: EpisodeSceneExtras = {
  9: [{ ...BADUGI, action: "bursts out at the gate barking, nose up at the plate, jumping" }],
  10: [{ ...BADUGI, action: "keeps its eyes fixed on the plate, then settles and calms down" }],
  12: [{ ...GRANDPA, action: "takes the plate in both hands at the open gate" }],
  // p13은 «바둑이를 만났던 대문»으로 **회상**이라 화면에 없다 — 등재하지 않는다.
};

// ── 모험 s0A(숲속 산책길 A · 보물 찾기) ──
// p9~p11 내내 나무 아래에서 잠든 곰 — 이 책의 긴장 그 자체라 화면에 반드시 있다.
// 시드0 조력자는 강아지·파랑새 회전이라 실루엣 충돌 없음. 크기를 캐스트와 확연히 가른다.
const SLEEPING_BEAR: SceneExtra = {
  name: "곰",
  look:
    "a huge sleeping brown bear curled at the base of the big tree — round heavy body, small ears, " +
    "eyes closed, peaceful slow-breathing pose. Far larger than every SCENE CAST character, " +
    "never awake, never standing",
};
const ADVENTURE_S0A_EXTRAS: EpisodeSceneExtras = {
  9: [{ ...SLEEPING_BEAR, action: "sleeps under the tree, snoring softly" }],
  11: [{ ...SLEEPING_BEAR, action: "still fast asleep while the children tiptoe away with the treasure box" }],
  // p14 «곰 앞도 조용히 지나왔답니다»는 되짚기 회상 — 화면에 없다.
};

// ── 모험 s0B(숲속 산책길 B · 집 찾아주기) — p12 토끼 가족 재회 ──
// helpee(아기 토끼)는 캐스트다. 부모는 아기와 확연히 다르게 — 어른 크기로 가른다.
const RABBIT_MOM: SceneExtra = {
  name: "토끼 엄마",
  look:
    "the baby rabbit's mother — an adult rabbit clearly taller than the baby rabbit in the SCENE CAST, " +
    "soft beige fur, long upright ears, a tiny flower tucked by one ear",
};
const RABBIT_DAD: SceneExtra = {
  name: "토끼 아빠",
  look:
    "the baby rabbit's father — the tallest rabbit in the scene, grey-brown fur, " +
    "one ear gently folded, standing just behind the mother",
};
const ADVENTURE_S0B_EXTRAS: EpisodeSceneExtras = {
  12: [
    { ...RABBIT_MOM, action: "hugs the baby rabbit tight, then holds out a flower ring" },
    { ...RABBIT_DAD, action: "wraps the family hug from behind" },
  ],
};

/** [theme][seed][branch] — 미저작이면 undefined → 프롬프트 무변경(무회귀). */
const SCENE_EXTRAS: Record<string, Record<number, Array<EpisodeSceneExtras | undefined>>> = {
  family: {
    2: [undefined, FAMILY_S2_B_EXTRAS],
  },
  // 모험 전수 판정 2026-08-28: s1A·s2B·s3B의 «토끼»는 전부 helpee(아기 토끼)=캐스트,
  // s3A는 조역 0. 등장 조역은 아래 둘뿐이다.
  adventure: {
    0: [ADVENTURE_S0A_EXTRAS, ADVENTURE_S0B_EXTRAS],
  },
};

export function sceneExtrasFor(theme: string, seed: number, branch: number): EpisodeSceneExtras | undefined {
  return SCENE_EXTRAS[theme]?.[seed]?.[branch];
}
