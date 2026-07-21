/**
 * 샷 스펙(콘티) — 선택 반영 배경의 단일 소스.
 * 키 = "{theme}.{seed}". 각 seed에 목표 2갈래(g0/g1), 각 목표에 act2·act3.
 * 원칙(검증됨): 막 = 소품 교체가 아니라 "샷(카메라·거리·초점) 전환".
 *   - act1(도입)=와이드 방(기존 씬 재활용) / act2=목표 액션 줌인 / act3=결과 페이오프 클로즈
 *   - 참조 이미지는 화풍·팔레트·세계 전용(프레이밍은 새로).
 * Phase 1 = family.1만 채움. Phase 2에서 나머지 23 seed × 2목표 확장.
 */
export const SHOT_SPEC = {
  "family.1": {
    ref: "family-3",                         // 이 seed의 도입 씬(스타일 참조 + act1)
    world: "a cozy home kitchen — warm wood cabinets, an arched window with a lace curtain, a farmhouse sink, a round wall clock, a checkered dining table, terracotta floor tiles, gentle cream-and-amber palette",
    goals: {
      "0": {
        name: "별 쿠키 굽기",
        a2: {
          shot: "PUSH IN CLOSE, a dynamic 3/4 angle on the OVEN and the counter (the wide room is mostly out of frame)",
          subject: "the oven glowing warm with star-shaped cookies baking on the rack inside; in the foreground on the counter a bowl of dough, a couple of star cookie cutters, a rolling pin and a light scatter of flour — busy, warm baking-in-progress",
        },
        a3: {
          shot: "a cozy TIGHT shot looking slightly DOWN at the table corner, shallow depth of field (background softly blurred)",
          subject: "a plate of finished golden star cookies front-and-center filling much of the frame, a small lit candle, a little pastel party bunting and a few sparkles — a warm celebration payoff",
        },
      },
      "1": {
        name: "호랑이 인형 구하기",
        a2: {
          shot: "a LOW upward close angle looking UP toward a high shelf / range-hood rail (the wide room is mostly out of frame)",
          subject: "a small orange tiger plush toy stuck up high, hooked on the rail; below it a little wooden chair pushed close and a long wooden spoon leaning up toward it — a 'we'll reach it!' rescue-in-progress (NO people, just the props)",
        },
        a3: {
          shot: "a TIGHT close shot on the tabletop, shallow depth of field (background softly blurred)",
          subject: "the rescued little tiger plush toy sitting upright and safe front-and-center on the checkered table, a warm lamp spotlight on it, a relieved cozy glow",
        },
      },
    },
  },

  "family.0": {
    ref: "family-2",                         // 거실 (도입 씬 = 스타일/세계 참조)
    world: "a cozy sunny living room — a plush cream sofa with polka-dot cushions (mustard, mint), a tall arched window with bright blue sky and a smiling little sun, a low arched bookshelf full of colourful books, a round wooden coffee table, a soft round rug, warm wood floor, gentle cream-and-pastel palette",
    goals: {
      "0": {
        name: "깜짝 파티 열기",
        a2: {
          shot: "a PUSH-IN mid shot on the coffee table and sofa corner (the wide room mostly out of frame)",
          subject: "a surprise party being set up — colourful balloons rising, a paper 'party' bunting half-strung above, a small wrapped gift and a party hat on the table, a few streamers — a joyful getting-ready bustle (NO people)",
        },
        a3: {
          shot: "a cozy TIGHT shot on the coffee table, shallow depth of field (background softly blurred)",
          subject: "a small celebration cake with one lit candle front-and-center, confetti and a couple of wrapped gifts, a pastel party bunting behind and warm sparkles — a happy surprise-party payoff",
        },
      },
      "1": {
        name: "곰인형 구하기",
        a2: {
          shot: "a LOW upward close angle looking UP toward the tall bookshelf top shelf (the wide room mostly out of frame)",
          subject: "a soft brown teddy bear (round ears, cream muzzle and paw pads, a red ribbon at its neck, black button eyes) stuck up high on the top shelf wedged between books; below it a small cushioned stool pushed close — a 'we'll reach it!' rescue-in-progress (NO people, just the bear and props)",
        },
        a3: {
          shot: "a TIGHT close shot on the sofa cushion, shallow depth of field (background softly blurred)",
          subject: "the rescued soft brown teddy bear (round ears, cream muzzle and paws, red neck ribbon, black button eyes) sitting upright and safe front-and-center on a polka-dot cushion, a warm lamp glow and cozy relieved sparkles",
        },
      },
    },
  },

  "family.2": {
    ref: "family-4",                         // 마당/정원 (도입 씬 = 스타일/세계 참조)
    world: "a warm golden garden yard — a big leafy tree with a wooden plank swing, a small cottage with a chimney in the distance, rolling amber hills, a cheerful border of daisies and colourful flowers, a soft stone stepping-path, gentle honey-gold palette",
    goals: {
      "0": {
        name: "무당벌레 구하기",
        a2: {
          // 실외 강앵커: 참조 정원이 와이드 구도라 flash가 base 씬을 재현 → EXTREME 클로즈업·대상 대형·배경 블러 강제.
          shot: "an EXTREME CLOSE-UP macro shot filling the frame with a single garden leaf, the wide yard reduced to a soft honey-gold blur (very shallow depth of field)",
          subject: "a little ladybug (a red domed shell with seven black dots, a black head with short antennae, six short legs, big round eyes) LARGE and front-and-center filling much of the frame, clearly flipped upside-down on its back with its six legs waving in the air looking a little stuck, a single blade of grass tilting in to help it flip back over — a gentle 'we'll help you up!' rescue-in-progress (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on a flower, shallow depth of field (background softly blurred)",
          subject: "the rescued little ladybug (red shell with seven black dots, big round eyes) sitting upright and happy front-and-center on a daisy, warm sunlight and a few sparkles — a relieved cozy glow",
        },
      },
      "1": {
        name: "간식 배달",
        a2: {
          // 실외 강앵커(위 무당벌레 주석 참조): TIGHT 클로즈업·바구니 대형·배경 블러.
          shot: "a TIGHT PUSH-IN close shot filling the frame with a picnic basket, the wide yard reduced to a soft honey-gold blur (very shallow depth of field)",
          subject: "a woven picnic basket LARGE and front-and-center filling much of the frame, brimming with snacks — a sandwich, an apple and a couple of round cookies — a checkered cloth folded over its edge, ready to be carried off on its delivery — a cheerful snack-delivery moment (NO people; NO text, NO labels, NO writing on any item — plain wrappers only)",
        },
        a3: {
          shot: "a cozy TIGHT shot on a picnic blanket under the tree, shallow depth of field (background softly blurred)",
          subject: "a spread of yummy snacks — a plate of fruit, some cookies and a juice cup — on a checkered blanket front-and-center, dappled warm light and a few sparkles — a happy snack-time payoff",
        },
      },
    },
  },

  "family.3": {
    ref: "family-5",                         // 해질녘 침실 (도입 씬 = 스타일/세계 참조)
    world: "a cozy dusk bedroom — a round window glowing with a sunset-to-night sky, a smiling crescent moon and scattered stars, soft yellow curtains, a small wooden bed with a pastel patchwork quilt, a mushroom-shaped night lamp on a stool, a little bookshelf, warm wood floor, drifting sparkles, a dreamy warm-pastel bedtime palette",
    goals: {
      "0": {
        name: "별님 소원 빌기",
        a2: {
          shot: "a close UPWARD shot toward the round window and the night sky (the wide room mostly out of frame)",
          subject: "the smiling crescent moon and bright stars filling the round window, a few extra-bright wish-stars twinkling and soft sparkles drifting in from the glass — a hushed 'making a wish' moment (NO people)",
        },
        a3: {
          shot: "a TIGHT cozy shot on the windowsill, shallow depth of field (background softly blurred)",
          subject: "a single bright glowing wish-star resting in a little cloud of sparkles front-and-center, warm dreamy light, the smiling crescent moon softly blurred behind — a gentle wish-granted payoff",
        },
      },
      "1": {
        name: "별 조각 비밀 찾기",
        a2: {
          shot: "a LOW close shot on the bedroom floorboards by the rug (the wide room mostly out of frame)",
          subject: "a small glowing star fragment — a chipped, softly shining golden star shard — resting on the floor with a faint trail of sparkle dust, a little magnifying glass leaning nearby as if investigating — a curious discovery-in-progress (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the bedside stool, shallow depth of field (background softly blurred)",
          subject: "the glowing star fragment opened front-and-center to reveal a soft swirl of magical sparkle-light and tiny floating stars spilling out, a warm wonder-glow — a 'secret revealed' payoff",
        },
      },
    },
  },
};
