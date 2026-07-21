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

  // magic — 목표쌍은 로테이션(GOAL_PAIR_INDEX 미등재). 전 씬 실외/와이드라 act2는 강앵커(EXTREME 클로즈업) 필수.
  //   helpee 정체(아기 별·꼬마 요정·소원 꽃)는 팔레트 trait 그대로. 요정은 '손가락만 한 sprite'로 작게(프로타고니스트 X).
  "magic.0": {
    ref: "magic-5",                          // 마법 황혼 숲
    world: "an enchanted twilight forest — a winding stone stepping-path, tall trees with teal, purple and green glowing foliage and drifting firefly sparkles, colourful spotted toadstool mushrooms, little flowers, a smiling crescent moon and stars in a dusk gradient sky, soft magical wisps, a dreamy purple-teal-peach palette",
    goals: {
      "0": {
        name: "아기 별 켜기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a mossy rock by the path, the forest reduced to a soft dusk blur (very shallow depth of field)",
          subject: "a little baby star (a palm-sized yellow five-pointed star with a chubby body, tiny arms and legs, big round eyes) LARGE and front-and-center, its glow gone dim and dull looking a little sad, a few tiny sparkles gathering to help relight it — a gentle 'let's light you up again!' rescue-in-progress (NO people, just the little star)",
        },
        a3: {
          shot: "a TIGHT close shot on the mossy rock, shallow depth of field (background softly blurred)",
          subject: "the baby star (yellow five-pointed star, chubby body, tiny arms and legs, big round eyes) front-and-center now glowing bright and warm and beaming happily, a burst of golden sparkles around it — a joyful relit payoff (NO people)",
        },
      },
      "1": {
        name: "요정 웃게 하기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a big glowing mushroom cap, the forest reduced to a soft dusk blur (very shallow depth of field)",
          subject: "a tiny finger-sized fairy sprite (light-pink bob hair, a light-purple dress, translucent butterfly wings, big round eyes) LARGE in frame sitting on the mushroom cap looking teary and a little sad, a couple of cheerful sparkles floating up to comfort her — a gentle 'let's make you smile!' moment (NO people, just the tiny fairy sprite)",
        },
        a3: {
          shot: "a TIGHT close shot on the glowing mushroom cap, shallow depth of field (background softly blurred)",
          subject: "the tiny finger-sized fairy sprite (light-pink bob hair, light-purple dress, translucent butterfly wings, big round eyes) front-and-center now beaming with a big happy smile, wings sparkling, a swirl of joyful glitter around her — a happy cheered-up payoff (NO people)",
        },
      },
    },
  },

  "magic.1": {
    ref: "magic-3",                          // 떠 있는 마법 탑
    world: "a magical floating wizard tower — a lavender conical-roofed stone tower drifting above soft rolling hills, encircled by a glowing teal magic ring, a large floating cyan crystal nearby, glowing teal-spotted mushrooms, a stone path, a smiling sun peeking from a cloud, drifting sparkles and swirls, a warm peach-and-lavender dusk palette",
    goals: {
      "0": {
        name: "요정 웃게 하기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on the tower's little stone window ledge, the hills reduced to a soft peach blur (very shallow depth of field)",
          subject: "a tiny finger-sized fairy sprite (light-pink bob hair, a light-purple dress, translucent butterfly wings, big round eyes) LARGE in frame perched on the ledge looking teary and downcast, a few gentle sparkles drifting up to cheer her — a 'let's make you smile!' moment (NO people, just the tiny fairy sprite)",
        },
        a3: {
          shot: "a TIGHT close shot on the window ledge, shallow depth of field (background softly blurred)",
          subject: "the tiny finger-sized fairy sprite (light-pink bob hair, light-purple dress, translucent butterfly wings, big round eyes) front-and-center beaming with a big happy smile, wings sparkling, joyful glitter swirling — a happy payoff (NO people)",
        },
      },
      "1": {
        name: "소원 꽃 피우기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a mossy stone at the tower's base, the hills reduced to a soft peach blur (very shallow depth of field)",
          subject: "a wish flower (a fist-sized pink flower with layered round petals, a light-green stem with two leaves, a small round face in its centre) LARGE and front-and-center, its petals still closed and drooping shyly, gentle magic sparkles coaxing it to open — a 'let's help you bloom!' moment (NO people, just the flower)",
        },
        a3: {
          shot: "a TIGHT close shot on the mossy stone, shallow depth of field (background softly blurred)",
          subject: "the wish flower (pink layered petals, a light-green stem with two leaves, a small happy round face in its centre) front-and-center now fully bloomed and beaming, a soft burst of sparkles — a joyful bloomed payoff (NO people)",
        },
      },
    },
  },

  "magic.2": {
    ref: "magic-2",                          // 반짝이는 연못 초원
    world: "a sparkling magical pond meadow — a clear blue pond dotted with drifting glowing orbs, soft green rolling hills, glowing teal-spotted mushrooms, little flowers, a gentle dirt path down to the water, a smiling sun in fluffy pastel clouds, a bright cheerful pastel palette",
    goals: {
      "0": {
        name: "소원 꽃 피우기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on the grassy pond edge, the meadow reduced to a soft pastel blur (very shallow depth of field)",
          subject: "a wish flower (a fist-sized pink flower with layered round petals, a light-green stem with two leaves, a small round face in its centre) LARGE and front-and-center, its petals still closed and drooping shyly, gentle sparkles coaxing it to open — a 'let's help you bloom!' moment (NO people, just the flower)",
        },
        a3: {
          shot: "a TIGHT close shot on the pond edge, shallow depth of field (background softly blurred)",
          subject: "the wish flower (pink layered petals, a light-green stem with two leaves, a small happy round face) front-and-center now fully bloomed and beaming, a soft burst of sparkles mirrored in the water — a joyful bloomed payoff (NO people)",
        },
      },
      "1": {
        name: "커다란 문 열기",
        a2: {
          shot: "a TIGHT PUSH-IN close shot filling the frame with a big magical door standing in the meadow, the hills reduced to a soft pastel blur (very shallow depth of field)",
          subject: "a big sparkling magical door LARGE and front-and-center, ornate and glowing softly, a shiny keyhole and a little golden key floating up toward it, wisps of magic curling around the frame — a 'let's open it!' moment (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the doorway, shallow depth of field (background softly blurred)",
          subject: "the big magical door front-and-center now swung open, a warm glowing burst of magical light and sparkles spilling out through the doorway — a wondrous 'door opened!' payoff (NO people)",
        },
      },
    },
  },

  "magic.3": {
    ref: "magic-4",                          // 떠 있는 사탕 성
    world: "a whimsical floating candy castle — a cream-and-frosting castle on a fluffy cloud island trimmed with candy canes and gumdrops and a swirl of cream on top, drifting above green rolling hills with a rainbow candy-dot path and little flowers, a smiling sun, a warm golden-cream sky, a sweet candyland palette",
    goals: {
      "0": {
        name: "커다란 문 열기",
        a2: {
          shot: "a TIGHT PUSH-IN close shot filling the frame with the candy castle's big front door, the sky and hills reduced to a soft cream blur (very shallow depth of field)",
          subject: "the castle's big sparkling candy door LARGE and front-and-center, framed with candy canes and icing, a shiny keyhole and a little golden key floating toward it, magic wisps around it — a 'let's open it!' moment (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the doorway, shallow depth of field (background softly blurred)",
          subject: "the big candy door front-and-center now swung open, a warm glowing burst of magical light and sparkles spilling out — a wondrous 'door opened!' payoff (NO people)",
        },
      },
      "1": {
        name: "아기 별 켜기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a fluffy edge of the cloud island, the candy castle reduced to a soft cream blur (very shallow depth of field)",
          subject: "a little baby star (a palm-sized yellow five-pointed star with a chubby body, tiny arms and legs, big round eyes) LARGE and front-and-center, its glow gone dim and dull looking a little sad, a few tiny sparkles gathering to help relight it — a 'let's light you up again!' moment (NO people, just the little star)",
        },
        a3: {
          shot: "a TIGHT close shot on the cloud, shallow depth of field (background softly blurred)",
          subject: "the baby star (yellow five-pointed star, chubby body, tiny arms and legs, big round eyes) front-and-center now glowing bright and warm and beaming happily, a burst of golden sparkles around it — a joyful relit payoff (NO people)",
        },
      },
    },
  },

  // friendship — 목표 다수가 '사람 친구'라 배경 NO-people 유지 위해 상징·사물로 표현(사용자 확정).
  //   손잡기=두 그네+하트 / 친구 웃게=응원 선물 / 세번째 친구=기다리는 셋째 컵 / 팀=공+여분 조끼 /
  //   다친 새=작은 새(동물이라 묘사 OK) / 돗자리 주인=잃어버린 물건 되돌려주기. 전 씬 실외라 act2 강앵커.
  "friendship.0": {
    ref: "friendship-1",                     // 놀이터
    world: "a sunny playground — a blue-railed yellow slide, a swing set with two little swings, a soft dirt path, green trees and bushes, cheerful little flowers, a smiling sun in a fluffy cloud, a bright cheerful daytime palette",
    goals: {
      "0": {
        name: "새 친구랑 손잡기",
        a2: {
          shot: "a TIGHT PUSH-IN close shot on the two playground swings side by side, the rest of the playground reduced to a soft blur (very shallow depth of field)",
          subject: "the two little swings hanging right next to each other and gently swaying together, a warm glowing heart of sparkles floating between them — a symbol of two new friends about to be together (NO people, just the swings and the heart)",
        },
        a3: {
          shot: "a TIGHT close shot on the two swings, shallow depth of field",
          subject: "the two swings side by side tied together with a little friendship ribbon, a bright happy burst of heart-sparkles between them — a warm 'new friends!' payoff (NO people)",
        },
      },
      "1": {
        name: "속상한 친구 웃게 하기",
        a2: {
          shot: "a TIGHT PUSH-IN close shot on a swing seat, the playground reduced to a soft blur (very shallow depth of field)",
          subject: "a cheer-up gift resting on the swing seat — a small posy of bright flowers, a little balloon and a folded card with a heart — gathered to make a sad friend smile (NO people; NO text)",
        },
        a3: {
          shot: "a TIGHT close shot on the swing seat, shallow depth of field",
          subject: "the cheer-up gift front-and-center — posy, balloon and heart-card now tied with a cheerful ribbon, a burst of happy sparkles — a warm 'all better, smile!' payoff (NO people; NO text)",
        },
      },
    },
  },

  "friendship.1": {
    ref: "friendship-2",                     // 트리하우스 소풍 마당
    world: "a cheerful treehouse picnic yard — a big leafy tree with a little peaked-roof treehouse and a rope ladder, a swing hanging from a branch, a checkered picnic blanket with a basket and a book, party bunting strung above, little flowers, a smiling sun, a bright daytime palette",
    goals: {
      "0": {
        name: "모래성 쌓기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a little sandbox in the yard, the yard reduced to a soft blur (very shallow depth of field)",
          subject: "a half-built sandcastle in a sandbox LARGE and front-and-center, with a bucket, a little spade, some sand-moulds and a couple of shells — a busy 'building it together' sand-play in progress (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the sandbox, shallow depth of field",
          subject: "a finished sandcastle with little towers and a tiny flag front-and-center, shells and a bucket beside it, a burst of cheerful sparkles — a proud 'we built it!' payoff (NO people)",
        },
      },
      "1": {
        name: "세 번째 친구 찾기",
        a2: {
          shot: "a TIGHT PUSH-IN close shot on the picnic blanket, the yard reduced to a soft blur (very shallow depth of field)",
          subject: "two little cups of juice set out side by side on the checkered blanket and a third empty cup placed beside them with a welcoming sparkle above it — waiting for a third friend to join (NO people, just the cups)",
        },
        a3: {
          shot: "a TIGHT close shot on the picnic blanket, shallow depth of field",
          subject: "three little cups of juice now set out together in a happy row on the blanket, a burst of cheerful sparkles — a warm 'three friends now!' payoff (NO people)",
        },
      },
    },
  },

  "friendship.2": {
    ref: "friendship-3",                     // 해질녘 축구장
    world: "a friendly soccer field at golden dusk — a white goal net with a black-and-white soccer ball, a grassy field, party bunting, soft bushes and little flowers, a smiling sun setting, a warm dusk palette",
    goals: {
      "0": {
        name: "팀에 껴 주기",
        a2: {
          shot: "a TIGHT PUSH-IN close shot on the soccer ball in front of the goal, the field reduced to a soft dusk blur (very shallow depth of field)",
          subject: "a black-and-white soccer ball front-and-center with a bright team bib laid out beside it as if saved for a new teammate — a welcoming 'come join the team!' moment (NO people; NO text)",
        },
        a3: {
          shot: "a TIGHT close shot on the ball, shallow depth of field",
          subject: "the soccer ball front-and-center now with the team bib and a couple of little pennant flags, a cheerful burst of sparkles — a warm 'you're on the team!' payoff (NO people; NO text)",
        },
      },
      "1": {
        name: "간식 나누기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a snack tray at the field's edge, the field reduced to a soft dusk blur (very shallow depth of field)",
          subject: "a snack tray LARGE and front-and-center with snacks laid out to share — orange slices, a couple of round cookies and two little cups — a friendly 'let's share!' spread (NO people; NO text, NO labels)",
        },
        a3: {
          shot: "a TIGHT close shot on the snack tray, shallow depth of field",
          subject: "the shared snacks front-and-center neatly split into two happy portions, a burst of cheerful sparkles — a warm 'shared it!' payoff (NO people; NO text)",
        },
      },
    },
  },

  "friendship.3": {
    ref: "friendship-4",                     // 가을 소풍 초원
    world: "a cozy autumn picnic meadow — a big orange autumn tree, a checkered picnic blanket with a basket, a small lily-pad pond, party bunting, little flowers, a smiling sun, rolling hills, a warm golden-autumn palette",
    goals: {
      "0": {
        name: "다친 새 도와주기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on the grass under the tree, the meadow reduced to a soft golden blur (very shallow depth of field)",
          subject: "a little round songbird (a small plump bird with soft brown-and-cream feathers, a tiny orange beak, big round eyes) LARGE and front-and-center sitting on the grass with one wing drooping a little looking hurt, a soft leaf and a few gentle sparkles gathering to help it — a gentle 'let's help you!' rescue-in-progress (NO people, just the little bird)",
        },
        a3: {
          shot: "a TIGHT close shot on the grass, shallow depth of field",
          subject: "the little songbird (soft brown-and-cream feathers, tiny orange beak, big round eyes) front-and-center now perked up and happy with both wings spread ready to fly, a burst of cheerful sparkles — a joyful 'all better!' payoff (NO people)",
        },
      },
      "1": {
        name: "돗자리 주인 찾기",
        a2: {
          shot: "a TIGHT PUSH-IN close shot on the picnic blanket, the meadow reduced to a soft golden blur (very shallow depth of field)",
          subject: "the checkered picnic blanket with a little lost sun-hat and a small wooden toy left on it, a gentle trail of sparkles curling up from them — a curious 'whose is this? let's find them!' moment (NO people; NO text)",
        },
        a3: {
          shot: "a TIGHT close shot on the blanket, shallow depth of field",
          subject: "the little sun-hat and wooden toy front-and-center now tied with a friendly ribbon ready to return to their owner, a warm burst of sparkles — a happy 'found the owner!' payoff (NO people; NO text)",
        },
      },
    },
  },
};
