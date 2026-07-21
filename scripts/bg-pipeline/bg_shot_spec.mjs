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

  // friendship — 사람이 꼭 필요한 목표는 순수 뒷모습(얼굴 0)으로 직접 표현(사용자 확정, 손잡기에서 검증).
  //   뒷모습 5종 = 손잡기·친구 웃게·세번째 친구·팀 껴주기·간식 나누기 /
  //   사물·동물 유지 = 모래성·다친 새·돗자리 주인. 전 씬 실외라 act2 강앵커.
  "friendship.0": {
    ref: "friendship-1",                     // 놀이터
    world: "a sunny playground — a blue-railed yellow slide, a swing set with two little swings, a soft dirt path, green trees and bushes, cheerful little flowers, a smiling sun in a fluffy cloud, a bright cheerful daytime palette",
    goals: {
      "0": {
        name: "새 친구랑 손잡기",
        // 사람이 꼭 필요한 목표 → 뒷모습만(얼굴 없음, 사용자 확정). 배경 NO-face 유지하며 '손잡기'를 직접 표현.
        a2: {
          shot: "a PUSH-IN medium-close shot low behind two little children on the playground, the rest reduced to a soft blur (shallow depth of field)",
          subject: "two small children seen ONLY from behind (backs of their heads and shoulders, no faces at all) standing close together and just reaching out toward each other's hands, warm sparkles drifting between them — a shy 'making a new friend' moment (children shown from behind only, never a face)",
        },
        a3: {
          shot: "a cozy shot from behind two little children on the playground, shallow depth of field",
          subject: "the two small children seen from behind (backs of heads and shoulders, no faces) now holding hands together and looking off toward the sunny playground, a bright warm burst of heart-sparkles above them — a happy 'new friends, hand in hand!' payoff (children from behind only, never a face)",
        },
      },
      "1": {
        name: "속상한 친구 웃게 하기",
        // 사람이 꼭 필요한 목표 → 뒷모습만(얼굴 없음). 속상함은 표정이 아니라 자세(풀죽은 어깨·숙인 고개)로.
        a2: {
          shot: "a PUSH-IN medium-close shot low behind the swing set, the playground reduced to a soft blur (shallow depth of field)",
          subject: "exactly TWO small children and no other people anywhere, seen ONLY from behind (backs of their heads and shoulders, no faces at all) — the camera is directly BEHIND both children and BOTH face away toward the slide in the distance: one sits slumped on a swing with head bowed and shoulders drooping looking sad (we see only the back of the seated child through the swing ropes — the swing faces AWAY from the camera), the other stands close beside the swing holding out a small posy of bright flowers and a little balloon at arm's length to cheer them up — a caring 'don't be sad, I'm here' moment (both children the same small size, shown from behind only, never a face, never a profile; NO text)",
        },
        a3: {
          shot: "a PUSH-IN medium shot low directly behind the wooden swing set, its A-frame posts near the left and right edges of the frame, the playground reduced to a soft blur (shallow depth of field)",
          subject: "exactly TWO small children and no other people anywhere, seen from behind (backs of heads and shoulders, no faces) sitting side by side on the two swings that BOTH hang from the same top bar of this one swing-set frame (no swing floats anywhere else in the picture), heads up and swinging gently together, the little balloon tied to a swing chain and a bright burst of happy sparkles above them — a warm 'smiling again, together!' payoff (children from behind only, never a face; NO text)",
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
        // 뒷모습만. 카메라를 다가가는 셋째 '뒤'에 두면 세 아이 전원이 등을 보인 채 합류 서사가 읽힘.
        a2: {
          shot: "a PUSH-IN medium shot low behind a little child walking toward the picnic blanket, the yard reduced to a soft blur (shallow depth of field)",
          subject: "a third small child nearest the camera seen ONLY from behind (back of head and shoulders, no face at all) walking in toward the checkered picnic blanket ahead, where two other small children sit side by side also seen only from behind, one raising an arm high in a happy welcoming wave, a gentle trail of welcoming sparkles curling toward the blanket — a warm 'come join us!' moment (all children the same small size, shown from behind only, never a face)",
        },
        a3: {
          shot: "a cozy shot from behind the picnic blanket, shallow depth of field",
          subject: "three small children seen from behind (backs of heads and shoulders, no faces) now sitting together in a happy row on the checkered picnic blanket looking off toward the treehouse, a bright burst of cheerful sparkles above them — a warm three-friends-together payoff (children from behind only, never a face; draw NO text, NO letters, NO words anywhere in the picture)",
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
        // 뒷모습만. 합류하는 아이를 카메라 앞에 두고, 노는 아이들이 조끼를 들어 부르는 구도.
        a2: {
          shot: "a PUSH-IN medium shot low behind a little child at the edge of the field, the dusk field reduced to a soft blur (shallow depth of field)",
          subject: "a small child nearest the camera seen ONLY from behind (back of head and shoulders, no face at all) standing a little shyly at the field's edge, while ahead two other small children also seen only from behind play with the black-and-white soccer ball near the goal, one of them holding the spare bright team bib up high and waving it as an invitation — a welcoming 'come join the team!' moment (all children the same small size, shown from behind only, never a face; NO text, NO numbers on the bib)",
        },
        a3: {
          shot: "a cozy shot from behind the three little children in front of the goal, shallow depth of field",
          subject: "three small children seen from behind (backs of heads and shoulders, no faces) now standing together in a happy row facing the goal, the child in the MIDDLE clearly WEARING the bright yellow team bib over their shirt (the bib is ON the middle child's back, plainly visible), the soccer ball resting on the grass ahead of them, a cheerful burst of sparkles above — a warm 'you're on the team!' payoff (children from behind only, never a face; NO text, NO numbers on the bib)",
        },
      },
      "1": {
        name: "간식 나누기",
        // 뒷모습만. 나눔은 두 아이 사이 트레이 + 건네는 팔 동작으로.
        a2: {
          shot: "a PUSH-IN medium-close shot low behind two little children sitting on the grass at the field's edge, the dusk field reduced to a soft blur (shallow depth of field)",
          subject: "two small children seen ONLY from behind (backs of their heads and shoulders, no faces at all) sitting side by side on the grass, a small snack tray between them with orange slices, a couple of round cookies and two little cups, one child reaching an arm across to pass a snack to the other — a friendly 'let's share!' moment (both children the same small size, shown from behind only, never a face; NO text, NO labels)",
        },
        a3: {
          shot: "a cozy shot from behind the two children on the grass, shallow depth of field",
          subject: "the two small children seen from behind (backs of heads and shoulders, no faces) sitting close together, heads leaning gently toward each other, each holding their little share of the snack, a warm burst of cheerful sparkles above them — a happy snack-shared payoff (children from behind only, never a face; draw NO text, NO letters, NO words anywhere in the picture)",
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

  // nature — 목표가 전부 동물·식물·사물(사람 문제 없음). helpee 팔레트 trait 없어 generic-cute로.
  //   전 씬 실외라 act2 강앵커. tree hollow(부엉이)·leaf pile(고슴도치)는 base 씬 요소 활용.
  "nature.0": {
    ref: "nature-1",                         // 숲속 시냇가
    world: "a sunny woodland stream — a gentle winding blue stream, big leafy green trees, a smiling sun, fluffy clouds, colourful wildflowers, fluttering butterflies, soft green hills, a bright cheerful daytime palette",
    goals: {
      "0": {
        name: "네잎클로버 찾기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a patch of clover by the stream, the woodland reduced to a soft blur (very shallow depth of field)",
          subject: "a lucky bright-green four-leaf clover LARGE and front-and-center standing out among ordinary three-leaf clovers, a soft sparkle highlighting it — a 'found the lucky one!' discovery-in-progress (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the clover patch, shallow depth of field",
          subject: "the four-leaf clover front-and-center now glowing with a warm lucky sparkle, a little burst of sparkles around it — a joyful 'lucky clover!' payoff (NO people)",
        },
      },
      "1": {
        name: "아기 새 둥지 찾아주기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a mossy branch, the forest reduced to a soft blur (very shallow depth of field)",
          subject: "a tiny fluffy baby bird (soft downy feathers, a tiny orange beak, big round eyes) LARGE and front-and-center looking a little lost, a small woven twig nest resting nearby ready for it — a gentle 'let's find your nest!' rescue-in-progress (NO people, just the little bird and the nest)",
        },
        a3: {
          shot: "a TIGHT close shot on the branch, shallow depth of field",
          subject: "the fluffy baby bird front-and-center now cozy and happy settled in its woven twig nest, a burst of cheerful sparkles — a warm 'home at last!' payoff (NO people)",
        },
      },
    },
  },

  "nature.1": {
    ref: "nature-2",                         // 꽃 초원
    world: "a sunny wildflower meadow — a gentle winding dirt path, rolling green hills dotted with colourful wildflowers, leafy trees, fluttering butterflies, a smiling sun, fluffy clouds, a bright cheerful daytime palette",
    goals: {
      "0": {
        name: "소원 꽃 깨우기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a flower in the meadow, the meadow reduced to a soft blur (very shallow depth of field)",
          subject: "a sleepy wish flower (a soft pastel-pink bud with a little closed sleeping face, a green stem and two leaves) LARGE and front-and-center still curled up asleep, gentle warm sparkles drifting down to wake it — a gentle 'time to wake up!' moment (NO people, just the flower)",
        },
        a3: {
          shot: "a TIGHT close shot on the flower, shallow depth of field",
          subject: "the wish flower front-and-center now fully open and awake with a bright happy little face, petals spread, a burst of warm sparkles — a joyful 'good morning!' payoff (NO people)",
        },
      },
      "1": {
        name: "반딧불이 만나기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on tall grass at soft golden dusk, the meadow reduced to a warm blur (very shallow depth of field)",
          subject: "a couple of glowing fireflies (tiny round bugs with soft glowing golden tails) front-and-center drifting among the grass with a warm bokeh glow — a gentle 'meeting the fireflies' moment (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the grass at dusk, shallow depth of field",
          subject: "several fireflies front-and-center glowing warmly together in a little cluster of golden light and sparkles — a magical 'fireflies!' payoff (NO people)",
        },
      },
    },
  },

  "nature.2": {
    ref: "nature-3",                         // 연못 + 나무 구멍
    world: "a serene pond glade — a big old tree with a round hollow in its trunk, a calm pond with lily pads and water-lilies, cattail reeds, a smiling sun, soft clouds, little flowers, warm golden-hour light",
    goals: {
      "0": {
        name: "단풍잎 왕관 만들기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on the grassy pond bank, the pond reduced to a soft blur (very shallow depth of field)",
          subject: "a half-made crown woven from colourful maple leaves (red, orange, gold) LARGE and front-and-center with a few loose leaves and a little vine beside it — a busy 'weaving a leaf crown' in progress (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the bank, shallow depth of field",
          subject: "a finished colourful maple-leaf crown front-and-center resting on a mossy stone, a burst of warm sparkles — a proud 'a crown of leaves!' payoff (NO people)",
        },
      },
      "1": {
        name: "아기 부엉이 도와주기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on the round tree hollow, the glade reduced to a soft blur (very shallow depth of field)",
          subject: "a little baby owl (a small round fluffy owl with big round eyes, tiny ear-tufts, soft speckled feathers) LARGE and front-and-center peeking out from the round tree hollow looking a little unsure, a gentle sparkle inviting it — a 'let's help you, little owl!' moment (NO people, just the owl in the hollow)",
        },
        a3: {
          shot: "a TIGHT close shot on the tree hollow, shallow depth of field",
          subject: "the fluffy baby owl front-and-center now perched happily at the edge of its cozy hollow, bright-eyed and content, a burst of warm sparkles — a happy 'safe and sound!' payoff (NO people)",
        },
      },
    },
  },

  "nature.3": {
    ref: "nature-4",                         // 가을 언덕
    world: "an autumn hills countryside — rolling golden hills with a gentle winding path, warm autumn trees in orange, red and gold, a soft rising sun, fluffy clouds, fallen leaves scattered on the path, little flowers, a warm golden-autumn palette",
    goals: {
      "0": {
        name: "고슴도치 구하기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on a pile of autumn leaves, the hills reduced to a soft golden blur (very shallow depth of field)",
          subject: "a little hedgehog (a small round hedgehog with soft brown quills, a tiny pointed face, a little black nose and big round eyes) LARGE and front-and-center peeking out from a cozy pile of red and gold leaves looking a bit shy, a gentle sparkle beside it — a 'there you are, let's help you!' rescue-in-progress (NO people, just the hedgehog in the leaves)",
        },
        a3: {
          shot: "a TIGHT close shot on the leaf pile, shallow depth of field",
          subject: "the little hedgehog front-and-center now out and happy sitting on the autumn leaves, bright-eyed and content, a burst of warm sparkles — a joyful 'safe!' payoff (NO people)",
        },
      },
      "1": {
        name: "황금빛 나무 찾아가기",
        a2: {
          shot: "a PUSH-IN three-quarter shot on a single glowing GOLDEN tree standing among the autumn hills, the rest reduced to a soft golden blur (shallow depth of field)",
          subject: "a magical golden-leaved tree glowing warmly front-and-center, its golden leaves shimmering and a soft trail of golden sparkles drifting from it, the winding path leading toward it — a wondrous 'let's go to the golden tree!' moment (NO people)",
        },
        a3: {
          shot: "a TIGHT cozy shot at the foot of the golden tree, shallow depth of field",
          subject: "the glowing golden tree front-and-center in full radiant shimmer, a warm burst of golden light and drifting golden leaves and sparkles — a magical 'we made it!' payoff (NO people)",
        },
      },
    },
  },
};
