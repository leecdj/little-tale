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
 * - 페이지 번호는 **그 장수 기준**이고, 표는 장수마다 따로 산다(`SCENE_EXTRAS_BY_COUNT`).
 *
 * ## 🔴 왜 접기(remap)가 아니라 «장수별 저작»인가 (10장 전환 · ADR-0047)
 * 조역은 **산문이 부르는 인물**이다. 쪽 번호는 그 산문 사건이 선 자리이지 좌표가 아니다.
 * 15장 키를 10장 책에 그대로 대면 옛 p9(위기)·p10(착지) 조역이 새 p9(**절정**)·p10(**마무리**)에
 * 서고, 옛 p12(할아버지)는 **아무 신호 없이 사라진다** — 이 전환이 막으려는 무음 사고 그대로다.
 * 기계적 재매핑도 답이 아니다: 흡수된 쪽(옛 13~15)의 조역을 어느 쪽으로 옮길지는 **저작 판단**이고,
 * 10장 산문 자체가 Phase 3에서 새로 저작된다. 그래서 그 장수 표가 없으면 **없다고 답한다** —
 * 이 파일의 원래 계약(«미저작 에피소드 = undefined = 프롬프트 무변경»)과 같은 규약이다.
 * 그 «없음»은 조용하지 않다: `scripts/check_scene_data.ts` 게이트 ③(조역 미등재)이 산문이 부르는
 * 인물마다 어긋남을 낸다 — 단 **이 스크립트는 CI에 안 걸린다**(콘텐츠 저작 때 손으로 돌린다).
 * 즉 «시끄러움»은 저작 시점 보장이지 커밋 게이트가 아니다. 10장 조역 저작은 Phase 3 «무대 컬럼 48벌»과 한 묶음이다.
 */
import type { SceneExtra } from "./companionSceneSpec.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import { PAGE_COUNT_15 } from "../pageMap15.ts";

/** 페이지(1..그 장수) → 그 쪽에 실제로 서 있는 조역들. */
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

// ── 우정 전수 등재 2026-08-28 ──
// 우정은 여섯 시드 모두 helpee가 없어(팔레트 실측) 이야기의 상대역(외톨이 친구·아이들·
// 다친 새·의사 선생님·돗자리 주인)이 전부 캐스트 밖이었다 — 등재 없이는 그림이 그들을
// 금지한다(가족 바둑이와 같은 사고 유형, 책 전체 규모). 시드1 조력자(아기 고양이·참새)와
// 다람쥐, 시드3 조력자(아기 오리)와 들새의 실루엣을 가른다.

// s0(놀이터) — 두 분기가 같은 «울던 친구» 원형을 공유한다.
const F_S0_FRIEND: SceneExtra = {
  name: "울던 친구",
  look:
    "the lonely friend — a child with a short black bob and a coral-pink hoodie, " +
    "slightly smaller than the hero, round teary eyes that slowly brighten through the story",
};
const FRIENDSHIP_S0A_EXTRAS: EpisodeSceneExtras = {
  3: [{ ...F_S0_FRIEND, action: "sits with their face buried in their knees" }],
  4: [{ ...F_S0_FRIEND, action: "speaks in a tiny voice, head down, then shakes their head" }],
  5: [{ ...F_S0_FRIEND, action: "sits quietly nearby, still looking sad" }],
  6: [{ ...F_S0_FRIEND, action: "slowly stands up and walks side by side" }],
  7: [{ ...F_S0_FRIEND, action: "crosses past the seesaw carefully with the group" }],
  8: [{ ...F_S0_FRIEND, action: "hesitates, then starts climbing the jungle gym one bar at a time" }],
  9: [{ ...F_S0_FRIEND, action: "slips on the jungle gym and clings to a bar" }],
  10: [{ ...F_S0_FRIEND, action: "breathes out in relief after being helped up" }],
  11: [{ ...F_S0_FRIEND, action: "faces the hero by the swing and takes the offered hand" }],
  12: [{ ...F_S0_FRIEND, action: "swings together, eyes sparkling" }],
  13: [{ ...F_S0_FRIEND, action: "stands with the hero in the warm afternoon light" }],
  14: [{ ...F_S0_FRIEND, action: "holds hands with the hero in the sunset glow" }],
  15: [{ ...F_S0_FRIEND, action: "squeezes the hero's hand tight and smiles" }],
};
const FRIENDSHIP_S0B_EXTRAS: EpisodeSceneExtras = {
  3: [{ ...F_S0_FRIEND, action: "sits with their face buried in their knees" }],
  4: [{ ...F_S0_FRIEND, action: "speaks in a small voice, then shakes their head" }],
  5: [{ ...F_S0_FRIEND, action: "silently looks over at the swing, then slowly stands" }],
  6: [{ ...F_S0_FRIEND, action: "walks toward the swing, reaches out a hand, then lowers it" }],
  7: [{ ...F_S0_FRIEND, action: "waits near the swing ahead of the group" }],
  8: [{ ...F_S0_FRIEND, action: "sits glumly beside the swing, barely smiling" }],
  9: [{ ...F_S0_FRIEND, action: "hangs their head, shoulders drooping" }],
  10: [{ ...F_S0_FRIEND, action: "sits between the others and shares their real feelings" }],
  11: [{ ...F_S0_FRIEND, action: "rides the swing while the hero gently pushes, laughing at last" }],
  12: [{ ...F_S0_FRIEND, action: "face bright and happy at the swing" }],
  13: [{ ...F_S0_FRIEND, action: "smiles confidently by the swing" }],
  // p14는 되짚기 서술 뒤에 친구의 라이브 대사("기다려 줘서 고마워")가 이어진다 — 화면에 있다(reviewer 지적).
  14: [{ ...F_S0_FRIEND, action: "stands close in the sunset, thanking the hero" }],
  15: [{ ...F_S0_FRIEND, action: "looks at the hero and smiles goodnight" }],
};

// s1(나무 아지트) — 다람쥐 가족(걸림돌) + 분기별 새 친구.
const F_SQUIRRELS: SceneExtra = {
  name: "다람쥐 가족",
  look:
    "a squirrel family — one parent squirrel and two tiny baby squirrels, reddish-brown fur, " +
    "fluffy tails, huddled together on the path; clearly wild animals, not companions",
};
const F_S1A_SANDFRIEND: SceneExtra = {
  name: "모래성 친구",
  look:
    "the sandcastle's owner — a small child with sandy short hair, rolled-up pants and bare feet, " +
    "cheeks dusted with sand",
};
const FRIENDSHIP_S1A_EXTRAS: EpisodeSceneExtras = {
  7: [{ ...F_SQUIRRELS, action: "gathers in the middle of the path, then steps aside" }],
  11: [{ ...F_S1A_SANDFRIEND, action: "comes running from the beach, calling out about the sandcastle" }],
  12: [{ ...F_S1A_SANDFRIEND, action: "places a seashell on top of the castle together" }],
  13: [{ ...F_S1A_SANDFRIEND, action: "admires the finished castle below the treehouse" }],
  14: [{ ...F_S1A_SANDFRIEND, action: "laughs together in the fading light" }],
  15: [{ ...F_S1A_SANDFRIEND, action: "waves goodnight beside the sandcastle" }],
};
const F_S1B_TREEFRIEND: SceneExtra = {
  name: "나무 위 친구",
  look:
    "the child from the tree — wavy brown hair, a leaf-green shirt, quick shy eyes, " +
    "a little smaller than the hero",
};
const FRIENDSHIP_S1B_EXTRAS: EpisodeSceneExtras = {
  7: [{ ...F_SQUIRRELS, action: "gathers in the middle of the path, then happily steps aside" }],
  10: [{ ...F_S1B_TREEFRIEND, action: "peeks out from between the branches above" }],
  11: [{ ...F_S1B_TREEFRIEND, action: "climbs down carefully and nods yes" }],
  12: [{ ...F_S1B_TREEFRIEND, action: "hops up and down with joy" }],
  13: [{ ...F_S1B_TREEFRIEND, action: "writes their name in the empty spot on the shell" }],
  15: [{ ...F_S1B_TREEFRIEND, action: "sits in the third chair, laughing with the others" }],
};

// s2(잔디 운동장) — 팀 아이들(군중) + 분기별 친구.
const F_TEAMKIDS: SceneExtra = {
  name: "팀 아이들",
  look:
    "three team kids in bright play clothes, drawn smaller in the background, " +
    "each one different in hair and color, never identical",
};
const F_S2A_SHYFRIEND: SceneExtra = {
  name: "수줍은 친구",
  look:
    "the shy new teammate — a child with two short pigtails and a sunny-yellow t-shirt, " +
    "slightly smaller than the hero, bashful at first and beaming later",
};
const FRIENDSHIP_S2A_EXTRAS: EpisodeSceneExtras = {
  2: [{ ...F_TEAMKIDS, action: "chase the rolling ball one after another" }],
  3: [{ ...F_S2A_SHYFRIEND, action: "sits alone at the edge of the field, head lowered" }],
  4: [{ ...F_S2A_SHYFRIEND, action: "fidgets, lips moving without words" },
      { ...F_TEAMKIDS, action: "play in their spots across the field" }],
  5: [{ ...F_S2A_SHYFRIEND, action: "stands up beside the hero" }],
  6: [{ ...F_S2A_SHYFRIEND, action: "walks along the white line, nodding softly" },
      { ...F_TEAMKIDS, action: "kick the ball far in the background" }],
  7: [{ ...F_S2A_SHYFRIEND, action: "crosses the wet grass with the group" }],
  8: [{ ...F_S2A_SHYFRIEND, action: "stands beside the hero in front of the team" },
      { ...F_TEAMKIDS, action: "gather around, listening" }],
  9: [{ ...F_S2A_SHYFRIEND, action: "freezes stiff, face turning red" },
      { ...F_TEAMKIDS, action: "murmur among themselves" }],
  10: [{ ...F_S2A_SHYFRIEND, action: "relaxes their shoulders and steps up to the ball again" }],
  11: [{ ...F_S2A_SHYFRIEND, action: "kicks the ball hard and beams" },
      { ...F_TEAMKIDS, action: "clap and cheer" }],
  12: [{ ...F_S2A_SHYFRIEND, action: "stands in the middle holding the hero's hand" },
      { ...F_TEAMKIDS, action: "celebrate around them" }],
  13: [{ ...F_S2A_SHYFRIEND, action: "stands side by side with the hero, nodding" }],
  14: [{ ...F_S2A_SHYFRIEND, action: "smiles and talks about the day" }],
  15: [{ ...F_S2A_SHYFRIEND, action: "rolls the ball gently to the hero" }],
};
const F_S2B_LASTFRIEND: SceneExtra = {
  name: "줄 끝 친구",
  look:
    "the last-in-line friend — a small child with round glasses and a striped shirt, " +
    "quiet and polite, smaller than the hero",
};
const FRIENDSHIP_S2B_EXTRAS: EpisodeSceneExtras = {
  1: [{ ...F_TEAMKIDS, action: "come gathering one by one onto the field" }],
  2: [{ ...F_TEAMKIDS, action: "chase after the rolling ball" }],
  4: [{ ...F_TEAMKIDS, action: "crowd around the snack basket, hands out" }],
  6: [{ ...F_TEAMKIDS, action: "sit in a circle on the picnic mat" }],
  8: [{ ...F_TEAMKIDS, action: "take snacks one by one in turn" }],
  9: [{ ...F_S2B_LASTFRIEND, action: "quietly turns away with empty hands" },
      { ...F_TEAMKIDS, action: "hold their snacks, looking over" }],
  10: [{ ...F_S2B_LASTFRIEND, action: "receives a snack at last, eyes wide" }],
  11: [{ ...F_S2B_LASTFRIEND, action: "holds up their snack with everyone" },
      { ...F_TEAMKIDS, action: "cheer the sharing chant all together" }],
  12: [{ ...F_TEAMKIDS, action: "share snacks and laugh in the warm light" }],
  13: [{ ...F_S2B_LASTFRIEND, action: "catches the rolled ball and giggles" }],
  15: [{ ...F_S2B_LASTFRIEND, action: "waves goodbye in the evening light" }],
};

// s3(소풍 언덕) — A: 다친 들새 + 의사 선생님 / B: 돗자리 주인 친구.
// ⚠️ 시드3 조력자에 «아기 오리»가 있다 — 들새는 오리가 아니게 못박는다(실루엣 분리).
const F_S3_BIRD: SceneExtra = {
  name: "다친 들새",
  look:
    "a tiny wild songbird with soft brown feathers and one drooping wing — " +
    "NOT a duck, no webbed feet, much smaller than every SCENE CAST animal",
};
const F_S3_DOCTOR: SceneExtra = {
  name: "의사 선생님",
  look:
    "a kindly grown-up doctor on a picnic — a woman with hair in a low bun and small round glasses, " +
    "a light white coat open over casual picnic clothes, carrying a small first-aid bag",
};
const FRIENDSHIP_S3A_EXTRAS: EpisodeSceneExtras = {
  3: [{ ...F_S3_BIRD, action: "huddles small on the corner of the picnic mat" }],
  4: [{ ...F_S3_BIRD, action: "blinks without moving, one wing drooping" }],
  5: [{ ...F_S3_BIRD, action: "rests beside the children" }],
  6: [{ ...F_S3_BIRD, action: "curls up and rests in the sheltered spot" }],
  8: [{ ...F_S3_BIRD, action: "lifts its head a little" }],
  9: [{ ...F_S3_BIRD, action: "tumbles down the hill in a fright" }],
  10: [{ ...F_S3_BIRD, action: "is settled gently onto the picnic mat" }],
  11: [{ ...F_S3_BIRD, action: "gets its wing splinted, looking up at the hero" },
       { ...F_S3_DOCTOR, action: "kneels down and gently splints the wing with a twig" }],
  12: [{ ...F_S3_BIRD, action: "blinks peacefully, resting" }],
  13: [{ ...F_S3_BIRD, action: "sits up and stretches its wing a little" }],
  // p15 "잘 자, 새야"가 새를 호격으로 부른다 — 퇴장이 서술된 적 없어 그 자리에 있다(reviewer 지적).
  15: [{ ...F_S3_BIRD, action: "rests quietly nearby as evening comes" }],
};
const F_S3B_OWNER: SceneExtra = {
  name: "돗자리 주인 친구",
  look:
    "the picnic mat's owner — a child in a sky-blue shirt with a small satchel, " +
    "cradling a tiny brown wild bird gently in their arms (the bird is NOT a duck)",
};
const F_S3B_PICNICKID: SceneExtra = {
  name: "소풍 온 아이",
  look: "a picnicking child sitting on the grass nearby with their own lunchbox",
};
const FRIENDSHIP_S3B_EXTRAS: EpisodeSceneExtras = {
  4: [{ ...F_S3B_PICNICKID, action: "looks up and answers, pointing to their own lunchbox" }],
  10: [{ ...F_S3B_OWNER, action: "comes running from afar, calling out" }],
  11: [{ ...F_S3B_OWNER, action: "stands holding the little bird, receiving the name tag" }],
  12: [{ ...F_S3B_OWNER, action: "sits down at the picnic mat, relieved and grateful" }],
  13: [{ ...F_S3B_OWNER, action: "packs up the bag and lunchbox happily" }],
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
  friendship: {
    0: [FRIENDSHIP_S0A_EXTRAS, FRIENDSHIP_S0B_EXTRAS],
    1: [FRIENDSHIP_S1A_EXTRAS, FRIENDSHIP_S1B_EXTRAS],
    2: [FRIENDSHIP_S2A_EXTRAS, FRIENDSHIP_S2B_EXTRAS],
    3: [FRIENDSHIP_S3A_EXTRAS, FRIENDSHIP_S3B_EXTRAS],
  },
};

/**
 * 장수별 조역 표. 위 `SCENE_EXTRAS`의 쪽 번호는 **15장 산문** 기준이다.
 * 10장 벌은 Phase 3에서 10장 산문과 함께 저작한다 — 여기 줄이 생기기 전까지 10장 책은 조역이 없다.
 */
const SCENE_EXTRAS_BY_COUNT: Record<number, typeof SCENE_EXTRAS> = {
  [PAGE_COUNT_15]: SCENE_EXTRAS,
};

export function sceneExtrasFor(
  theme: string,
  seed: number,
  branch: number,
  count: number = STORYBOOK_PAGE_COUNT,
): EpisodeSceneExtras | undefined {
  // 그 장수 표가 없으면 «없다»고 답한다. 15장 키를 다른 장수에 대는 것보다 **낫다** —
  // 틀린 쪽에 인물을 세우는 대신 안 세우고, 그 사실은 check_scene_data 게이트 ③이 낸다.
  return SCENE_EXTRAS_BY_COUNT[count]?.[theme]?.[seed]?.[branch];
}
