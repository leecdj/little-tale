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
          // [스토리 동기화 2026-08-03] 팔레트 1753은 "**냉장고 위**에 대롱대롱 매달려 떨어질 것 같아" —
          //   구 콘티(선반/후드 레일)는 챗 문장과 다른 장소였다. 냉장고로 교정 + 낙하 임박을 명시.
          shot: "a LOW upward close angle looking UP at the TOP of a tall kitchen FRIDGE (the wide room is mostly out of frame)",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: a tall cream-and-mint rounded retro FRIDGE fills most of the frame, and on its very top edge a small orange tiger plush toy (black stripes, cream muzzle and belly, big round eyes) lies half over the edge slipping off, one paw dangling in mid-air — clearly about to fall at any moment; far below it a little wooden chair pushed close and a long wooden spoon leaning up toward it — a tense 'we'll catch you!' rescue-in-progress (NO people, just the props)",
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
          // [스토리 동기화 2026-08-03] 팔레트 1663·1668·1700은 "**소파 밑**엔 곰인형 발이 삐죽 / 꽉 껴서 안 움직여 /
          //   소파 밑이 깜깜해 손전등을 비춘다" — 구 콘티(책장 맨 위)는 장소가 통째로 달랐다.
          //   무대 명도 주의: 어두운 건 소파 밑 틈뿐, 바닥·러그는 밝게 유지(stage-air가 −12% 더 깎는다).
          shot: "a very LOW floor-level close shot at the front edge of the cream sofa, looking INTO the narrow gap underneath it (the wide room mostly out of frame)",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: the shadowed gap under the plush cream sofa runs across the middle of the frame, and out of that gap one cream paw pad and one round ear of a soft brown teddy bear (cream muzzle and paw pads, a red ribbon at its neck, black button eyes) stick OUT, the bear clearly wedged in tight UNDER the sofa and unable to move, the rest of it hidden in the shadow beneath (do NOT draw the bear sitting free on the floor in front of the sofa — most of it must be under there); a small torch lying on the warm wood floor throws a soft round golden beam into the gap with dust sparkles floating in the light — a 'we'll get you out!' rescue-in-progress (NO people, just the bear and props). Keep the floor, rug and sofa fabric bright and warm — only the narrow gap is shadowed.",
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
          // [렌더 실패 교정 2026-08-03] 콘티는 맞았는데 flash가 "뒤집힘"을 무시하고 등껍질이 위로 온 정상 자세를 그렸다
          //   (모델이 무당벌레 = 등껍질 뷰라는 강한 사전확률을 가짐). → 무엇이 보이고 무엇이 안 보이는지를 못박는다.
          subject: "a little ladybug lying BELLY-UP on its back on the leaf, LARGE and front-and-center filling much of the frame: its pale cream underside faces the viewer and its six thin black legs point straight UP into the air and wave helplessly, its black head with short antennae tilted back, big round eyes looking worried and asking for help; the red shell with black dots is UNDERNEATH against the leaf and shows only as a red rim around its body (do NOT draw the ladybug the usual way up with the spotted shell facing the viewer) — it clearly cannot turn itself over; a single blade of grass tilting in to help it flip back over — a gentle 'we'll help you up!' rescue-in-progress (NO people)",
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
    ref: "family-5",                         // 밤 침실 (도입 씬 = 스타일/세계 참조)
    // [시간대 교정 2026-08-05] 챗 첫 비트가 "창밖엔 별들이 유난히 초롱초롱해"(팔레트 시드3 senseChat)라
    //   도입부터 밤이다. 구 문구는 "dusk / sunset-to-night"였고 데스크탑 도입 자산은 아예 해 뜬 낮이었다
    //   (bg_base_scenes.mjs "family-5" keepPlace로 재저작). 밤 하늘 = act1·act2·act3 공통 전제.
    world: "a cozy night-time bedroom — a round window filled with a deep blue-violet STARRY NIGHT sky, a smiling crescent moon and many twinkling stars (only a thin warm peach glow at the very bottom horizon), soft yellow curtains, a small wooden bed with a pastel patchwork quilt, a mushroom-shaped night lamp glowing on a stool, a little bookshelf, warm wood floor, drifting sparkles, a dreamy warm-pastel bedtime palette kept bright enough to read chat text over",
    goals: {
      "0": {
        name: "별님 소원 빌기",
        a2: {
          shot: "a close UPWARD shot toward the round window and the night sky (the wide room mostly out of frame)",
          subject: "the smiling crescent moon and bright stars filling the round window, a few extra-bright wish-stars twinkling and soft sparkles drifting in from the glass — a hushed 'making a wish' moment (NO people)",
        },
        a3: {
          // act2(방 안에서 창을 올려다봄)·도입(방 와이드)과 대비 → 창을 넘어 밤하늘로 나가는 클로즈업(방을 완전히 벗어남).
          shot: "looking OUT THROUGH the round window into the open night sky — the bedroom left behind, out of frame entirely — a dreamy wide starfield",
          subject: "a big bright shooting wish-star streaking across the night sky front-and-center, its wish-light and a trail of tiny stars and sparkles pouring back toward the viewer, the smiling crescent moon glowing nearby — a magical wish-granted payoff (NO people; NO text)",
        },
      },
      "1": {
        name: "별 조각 비밀 찾기",
        a2: {
          // [스토리 동기화 2026-08-03] 팔레트 1957·1963은 "**베개 밑**에 별 조각 / 베개를 들춰 보니 빛이 새어 나온다" —
          //   구 콘티(마룻바닥 + 돋보기)는 장소도 소품도 챗에 없던 것이었다.
          shot: "a TIGHT close shot at pillow level on the head of the cozy bed (the wide room mostly out of frame)",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: a soft cream pillow fills most of the frame, one corner of it lifted just enough that a warm golden light spills OUT from underneath, and the tip of a small glowing golden star fragment peeks out from under the pillow; a faint trail of sparkle dust drifts up from the gap onto the quilt — a hushed 'something is hidden here' discovery-in-progress (NO people)",
        },
        a3: {
          shot: "a TIGHT close shot on the bedside stool, shallow depth of field (background softly blurred)",
          // [스토리 동기화 2026-08-03] 팔레트 2009는 "마지막 글자를 읽는 순간 별 조각이 **환하게 빛났어** — 별에서 온 편지".
          //   구 콘티의 "opened(열려서)"를 flash가 **깨진 조각**으로 렌더했다 → 온전함을 명시하고, 글씨는 빛의 결로만
          //   표현한다(STYLE_BASE의 NO letters와 충돌 회피).
          subject: "the golden star fragment WHOLE and unbroken (not cracked, not shattered, not split apart) resting front-and-center and glowing brightly from within, a soft ribbon of shimmering light curling across its surface like handwriting made of light (no readable letters), tiny floating sparkles rising around it, a warm wonder-glow — a 'the secret lit up' payoff",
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
          // [스토리 동기화 2026-08-03] 팔레트 1119·1129는 "창문 앞 소원 꽃 **화분**이 **쿨쿨 잠들어** / 새근새근" —
          //   구 콘티의 "shy하게 오므린"은 부끄러움이지 잠이 아니었다(데스크탑에서 특히 안 읽힘). 잠을 못박는다.
          shot: "an EXTREME CLOSE-UP macro shot on the wish-flower's clay POT on the tower windowsill, the tower room reduced to a soft peach blur (very shallow depth of field)",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: a wish flower in a small clay pot LARGE and front-and-center filling much of the frame — the fist-sized pink flower with layered round petals and a small round face in its centre is FAST ASLEEP: its petals folded shut around the face like a blanket, its eyes closed in two soft curved sleeping lines, its whole bloom nodding heavily over to one side on a drooping light-green stem that arches out of the clay pot — the bloom stays firmly JOINED to the top of that stem and must never float free of it; ⚠️ show NO sleep bubbles and no floating props at all — sleep is carried ONLY by the shut eyes and the heavy nodding bloom (3연속 실측: 잠 방울을 넣으라고 하면 flash가 그 옆에 반드시 Zzz 글자를 그렸고, 글자 금지 지시로는 못 막았다 — 소품 자체를 뺀다); one thin ray of morning light and a few gentle magic sparkles reaching in to wake it — a 'let's wake you up!' moment (NO people, just the flower)",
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
          // [스토리 동기화 2026-08-03] 팔레트 1217은 "**연잎 위** 소원 꽃이 **안 일어나**" — 물가 풀밭이 아니라 연잎 위,
          //   그리고 shy가 아니라 잠. magic.1과 같은 잠 서술을 쓴다(같은 꽃, 같은 상태).
          shot: "an EXTREME CLOSE-UP macro shot on one broad green LILY PAD floating on the still pond, the meadow reduced to a soft pastel blur (very shallow depth of field)",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: a wish flower sitting on a broad green lily pad LARGE and front-and-center filling much of the frame — the fist-sized pink flower with layered round petals and a small round face in its centre is FAST ASLEEP: its petals folded shut around the face like a blanket, its eyes closed in two soft curved sleeping lines, its whole bloom nodding heavily over to one side on a drooping light-green stem, three little round soap-like sleep bubbles drifting up beside it — plain empty bubbles only: do NOT draw the letter Z, do NOT draw \"Zzz\", no letters or symbols of any kind anywhere in the picture; still water and a few gentle sparkles around the pad coaxing it awake — a 'let's wake you up!' moment (NO people, just the flower)",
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
          // [감정 강화 2026-08-03] 목표 라벨이 "**다친 새** 도와주기"인데 구 콘티는 "a little hurt"라 렌더가 멀쩡한 새를 그렸다.
          //   4~8세용이라 상처·피는 금지 — 다침은 **접히지 않는 날개 + 표정**으로만 전한다.
          subject: "a little round songbird (soft brown-and-cream feathers, a tiny orange beak, big round eyes) LARGE and front-and-center sitting low on the grass, the little bird has TOPPLED over onto one side and is propped low against the grass, and the wing on that side lies SPLAYED FLAT OUT across the grass like a dropped paper fan — its feathers spread wide and touching the ground, stretched away from the body and plainly unable to fold back in — while the other wing stays folded small against its body; its eyes are wide and watery with the brows tilted up in the middle and its beak in a small worried line, its body hunched small — it plainly needs help (no blood, no wound, no bandage — the drooping wing and the face carry it); a soft green leaf laid beside it like a blanket and a few gentle sparkles gathering to help — a tender 'let's help you!' rescue-in-progress (NO people, just the little bird)",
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
          // ◐→강화(round2): 데스크탑 렌더가 a2 매크로보다 넓어져 와이드로 후퇴 → 익스트림 타이트 유지 + 로우 히어로 앵글로 a2와 차별.
          shot: "an EXTREME CLOSE-UP from a slightly LOW hero angle looking up at the single glowing four-leaf clover against a soft bokeh of golden light, the clover filling much of the frame, the woodland reduced to a creamy blur (very shallow depth of field) — stay TIGHT, do NOT widen out; the stream and trees almost entirely OUT of frame",
          subject: "the lucky four-leaf clover LARGE and front-and-center — it has EXACTLY FOUR distinct heart-shaped green leaves (count them: four leaves, NOT three), now glowing with a warm golden lucky sparkle and a little burst of sparkles radiating around it, dewy and radiant — a joyful 'lucky clover!' close payoff (exactly ONE clover with FOUR leaves; NO people; NO text; keep the background a soft blur, do NOT reveal the whole meadow)",
        },
      },
      "1": {
        name: "아기 새 둥지 찾아주기",
        a2: {
          // [스토리 동기화 2026-08-03] 팔레트 4224·4231은 "**나무 위 둥지가 아슬아슬 기울어**져 새들이 집을 잃을 것 같아".
          //   구 콘티는 땅 위 길 잃은 새 + 멀쩡한 빈 둥지라 위기가 사라졌다. 아기 새 색도 교정 —
          //   helpee 정본(4587)은 "**노란 솜털** 아기 새"인데 라이브 그림은 파란 새였다.
          // ⚠️ 3차 시도: "기울어진 둥지"를 직접 지시하면 flash가 매번 수평 둥지를 그렸다(모델의 강한 사전확률).
          //    → 기울기를 둥지가 아니라 **부러져 처진 가지의 기하**에 실어 준다. 둥지는 그 경사면에 얹히면 따라 기운다.
          shot: "a LOW upward close angle looking UP at a SNAPPED branch that sags steeply downward at a diagonal, the stream valley reduced to a soft blur (very shallow depth of field)",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: the branch has cracked near the trunk and droops down a steep slope across the frame, and a small woven twig nest LARGE and front-and-center rests on that steep slope so it leans hard downhill, its low rim almost spilling and its base half off the wood, a few loose twigs pulling free and drifting down; clinging to its tilted rim a tiny YELLOW downy baby bird (plump round body, short orange beak, small wings tucked close, big round eyes) with its eyes wide and brows tilted up in alarm, leaning back from the drop — a tense 'we have to fix your nest!' rescue-in-progress (NO people, just the nest and the little bird)",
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

  // adventure — 목표쌍 = 백엔드 GOAL_PAIR_INDEX.adventure [[0,1],[1,2],[3,4],[5,6]]. 전 씬 실외라 act2 강앵커.
  //   아기 토끼 helpee(goal.1/4/6)는 팔레트 trait 그대로(크림색·쫑긋 세운 긴 귀·하늘색 스카프 — 사용자 확정 2026-07-22, 정체성=세운 귀).
  //   ⚠️ 지도 조각은 글자 리스크 → 백지 양피지 + 별 표식만. ⚠️ 동굴(s3)은 어둠 금지 — 수정 발광으로 전체를 밝게.
  "adventure.0": {
    ref: "adventure-1",                      // 숲 산책길 (도입 씬 = 스타일/세계 참조)
    world: "a sunny forest walking path — a winding sandy trail through leafy green woods, a wooden signpost, soft blue mountains and a smiling sun on the horizon, a few autumn-orange trees, wildflowers, warm golden light",
    goals: {
      "0": {
        name: "보물 찾기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot low on the sandy trail, the forest reduced to a soft green blur (very shallow depth of field)",
          subject: "a trail of little sparkling pebbles glittering along the path LARGE in frame, leading toward a small wooden treasure chest half-hidden behind a bush at the path's bend, its lid still closed with a soft golden glow seeping out — an exciting 'the treasure is near!' moment (NO people; NO text)",
        },
        a3: {
          shot: "a TIGHT close shot on the treasure chest on the trail, shallow depth of field",
          subject: "the small wooden treasure chest front-and-center now wide open, glowing warmly and brimming with colourful gems and a couple of gold coins that are completely PLAIN smooth discs — NO symbols, NO letters, NO numbers, NO markings stamped on any coin, a big burst of golden sparkles — a joyful 'we found it!' payoff (NO people; NO text, NO letters on anything)",
        },
      },
      "1": {
        name: "아기 토끼 구출",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot at the grassy edge of the trail, the forest reduced to a soft blur (very shallow depth of field)",
          subject: "a small cream baby rabbit (white belly and paws, its two long ears standing UP tall and straight above its head (light-pink inside) — upright pointy bunny ears, both ears pointing UP, a sky-blue scarf around its neck, big round eyes) LARGE and front-and-center sitting in the tall grass looking a little lost and teary, drawn in the SAME simple flat picture-book style as the reference (flat shapes, soft flat colours — NO airbrushed realism, NO glossy 3D shading), a few gentle sparkles gathering to comfort it — a caring 'we'll help you!' rescue-in-progress (NO people, just the little rabbit)",
        },
        a3: {
          shot: "a TIGHT close shot on the sunny trail, shallow depth of field",
          subject: "IMPORTANT: the rabbit has two long ears standing UP tall and straight above its head — upright pointy bunny ears pointing UP, never drooping. The cream baby rabbit (sky-blue scarf, big round eyes) front-and-center now perked up and beaming, doing a happy little hop with a burst of warm sparkles around it — a relieved 'all safe!' payoff (NO people)",
        },
      },
    },
  },

  "adventure.1": {
    ref: "adventure-5",                      // 시냇가 (도입 씬 = 스타일/세계 참조)
    world: "a gentle woodland stream valley — a winding pale-blue stream between soft green flowery banks, scattered leafy trees, rolling hills, a smiling sun, warm golden afternoon light",
    goals: {
      "0": {
        name: "토끼 집 데려다주기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot on the stream bank, the valley reduced to a soft blur (very shallow depth of field)",
          // [감정 동기화 2026-08-03] 팔레트 461은 "우리 집은 무지개 폭포 옆인데 길을 잃었어…" 토끼가 **훌쩍였어**.
          //   구 콘티의 "looking hopefully"는 챗의 감정을 뒤집었다 → 우는 얼굴로 교정.
          //   ⚠️ 귀는 반드시 **위로 선 채** 유지(토끼 정본 디자인 앵커) — 슬픔은 얼굴로만 준다.
          //   샷도 강앵커 이식: 이 슬롯은 EXTREME 클로즈업 지시를 무시하고 와이드 풍경으로 렌더됐었다.
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: a small cream baby rabbit (white belly and paws, its two long ears standing UP tall and straight above its head with light-pink insides — upright pointy bunny ears, BOTH EARS POINTING UP, a sky-blue scarf) LARGE and front-and-center filling much of the frame, sitting on the stream bank and CRYING softly: its big round eyes brimming and glassy with one fat tear rolling down its cheek, brows tilted up in the middle, mouth a small wobbly frown, head lowered and shoulders slumped, its damp fur clumped from the water; far behind it, small and soft in the blurred distance, a tiny cozy burrow-house with a round wooden door glows warmly a long way off — a tender 'we'll take you home' moment (NO people, just the rabbit)",
        },
        a3: {
          shot: "a TIGHT close shot on the burrow-house by the stream, shallow depth of field",
          subject: "IMPORTANT: the rabbit has two long ears standing UP tall and straight above its head — upright pointy bunny ears pointing UP, never drooping. The cream baby rabbit (sky-blue scarf, big round eyes) front-and-center standing happily at the round door of its cozy burrow-house, warm light spilling from the doorway, a burst of cozy sparkles — a warm 'home at last!' payoff (NO people)",
        },
      },
      "1": {
        name: "무지개 폭포",
        a2: {
          shot: "a PUSH-IN three-quarter shot up the stream toward a waterfall, the banks reduced to a soft blur (shallow depth of field)",
          subject: "a small sparkling waterfall ahead with a soft RAINBOW arcing through its mist, the pale-blue stream leading toward it and a few glittering droplets in the air — a wondrous 'there it is, let's go!' moment (NO people; NO text)",
        },
        a3: {
          shot: "a TIGHT close shot at the foot of the rainbow waterfall, shallow depth of field",
          subject: "the rainbow waterfall front-and-center in full shimmer, and on a mossy stone at its foot a few round glassy rainbow marbles glowing softly in a little cluster of sparkles — a magical 'rainbow marbles!' payoff (NO people)",
        },
      },
    },
  },

  "adventure.2": {
    ref: "adventure-6",                      // 초록 언덕 (오늘 저작한 도입 씬 = 스타일/세계 참조)
    world: "breezy bright-green rolling grassy hills — a soft winding dirt path climbing the biggest hill, gentle wind swirl-lines and drifting leaves, wildflower patches and round bushes, a smiling sun peeking from fluffy clouds, fresh cheerful light",
    goals: {
      "0": {
        name: "지도 조각 모으기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot low on the grassy hillside, the hills reduced to a soft blur (very shallow depth of field)",
          subject: "three torn pieces of plain cream parchment paper — completely BLANK, with soft torn edges and NO writing, NO letters, NO symbols on them — fluttering on the breeze, one caught on a little bush, gentle wind swirls carrying them — a busy 'catch the map pieces!' chase-in-progress (NO people; strictly NO text anywhere)",
        },
        a3: {
          shot: "a TIGHT close shot looking slightly DOWN at a flat mossy stone on the hilltop, shallow depth of field",
          subject: "the parchment pieces now joined into one little map resting on the stone, showing ONLY a simple dotted trail line and a small red STAR sticker at its end (no letters, no numbers, no X, nothing written), held at one corner by a pretty pebble, a soft burst of sparkles — a proud 'the map is whole!' payoff (NO people; strictly NO text)",
        },
      },
      "1": {
        name: "연 되찾기",
        a2: {
          shot: "a LOW upward close angle looking UP into a tall tree at the hill's edge, the sky softly blurred behind",
          // [감정 동기화 2026-08-03] 팔레트 561은 "바람이 내 연을 데려갔어…"라며 토끼가 **훌쩍여**.
          //   "gazing up hopefully" → 우는 얼굴로 교정. 귀는 위로 선 채 유지(정본 앵커).
          subject: "a bright red diamond kite with a long wavy tail tangled high in the branches, its ribbons fluttering helplessly in the wind, clearly far out of reach; below at the trunk a small cream baby rabbit (its two long ears standing UP tall and straight above its head, sky-blue scarf) looking up at it and CRYING: big round eyes brimming and glassy with a tear on its cheek, brows tilted up in the middle, mouth a small wobbly frown, one paw reaching uselessly up toward the kite — a tender 'we'll get your kite back!' rescue-in-progress (NO people, just the rabbit and the kite)",
        },
        a3: {
          shot: "a PUSH-IN three-quarter shot on the breezy hilltop, shallow depth of field",
          subject: "the red diamond kite flying HIGH and free again with its long rainbow-ribbon tail dancing in the wind, and below on the grass the cream baby rabbit (both long ears standing UP tall and straight above its head, sky-blue scarf) doing a joyful little hop, a burst of happy sparkles — a triumphant 'the kite is back!' payoff (NO people)",
        },
      },
    },
  },

  "adventure.3": {
    ref: "adventure-3",                      // 깜깜 동굴 입구 (도입 씬 = 스타일/세계 참조) — ⚠️ 어둠 금지, 수정 발광으로 밝게
    world: "a cozy cave mouth among amber evening hills — a round pebble-stone path leading to the cave opening between big smooth rocks, snowy peaks behind, golden bushes, soft purple-amber dusk light",
    goals: {
      "0": {
        name: "수정 방 찾기",
        a2: {
          shot: "a PUSH-IN close shot just inside the cave opening, the entrance rocks softly blurred at the frame edges",
          subject: "the cave passage glowing WARM and BRIGHT with clusters of pastel crystals — pink, teal and lavender — sprouting from the walls and lighting everything in a soft cheerful glow, a trail of little sparkles leading deeper toward an even brighter glow ahead — an exciting 'the crystal room is close!' moment. IMPORTANT: bright and softly lit EVERYWHERE — NO dark areas, NO deep shadows, NO black; the crystal glow fills the whole picture like daylight (NO people)",
        },
        a3: {
          // act2(입구에서 통로를 들여다봄)와 대비 → 방 안에서 천장을 올려다보는 앵글.
          shot: "a dramatic UPWARD shot from INSIDE the round crystal chamber, the camera tilted UP toward the crystal ceiling — a very different angle from the tunnel-perspective act2",
          subject: "the inside of the round crystal chamber seen looking UP — towering pastel crystals (pink, teal, gold) rising all around the frame edges and arching toward a bright glowing point overhead where they nearly meet like a dome, the whole room shining warm and BRIGHT like a lantern, a big burst of sparkles raining gently down from above — a breathtaking 'we're right inside the crystal room!' payoff. IMPORTANT: bright everywhere, NO dark corners, NO deep shadows (NO people)",
        },
      },
      "1": {
        // 몰입 불변식: s3의 act2/act3 콘티는 전부 동굴 '안' — cave mouth(밖)·dusk 콘티 금지(입구는 도입 씬 몫).
        name: "반짝돌 찾기",
        a2: {
          shot: "an EXTREME CLOSE-UP macro shot low on the smooth stone floor INSIDE the cave passage, the glowing walls reduced to a soft blur (very shallow depth of field)",
          subject: "a faint glittering trail winding across the smooth cave floor where a runaway sparkle-stone rolled deeper inside, and following it a small cream baby rabbit (white belly, its two long ears standing UP tall and straight above its head, sky-blue scarf, big round eyes) sniffing along the trail, clusters of pastel crystals — pink, teal and lavender — glowing warmly on the passage walls around them — a curious 'where did it roll?' search-in-progress. IMPORTANT: bright and softly lit EVERYWHERE — NO dark areas, NO deep shadows, NO black; the crystal glow fills the whole picture like daylight (NO people, just the rabbit)",
        },
        a3: {
          // 1롤 실패 모드 봉쇄: ①와이드가 아치 너머 바깥 하늘을 그림 → 출구·하늘 금지 명시 ②모바일 벽이 회색 gloom → a2와 같은 'like daylight' 강도로.
          shot: "a TIGHT close shot on a flat glowing rock deep INSIDE the crystal cave, warm glowing cave walls and pastel crystals filling the ENTIRE background — NO cave opening, NO sky, NO outside world visible anywhere (shallow depth of field)",
          subject: "IMPORTANT: the rabbit has two long ears standing UP tall and straight above its head — upright pointy bunny ears pointing UP, never drooping. The cream baby rabbit (sky-blue scarf, big round eyes) front-and-center happily nuzzling its found sparkle-stone — a small round pebble glowing softly like a little star — on the flat rock, pastel crystals (pink, teal and lavender) shining warm and BRIGHT all around, a burst of warm sparkles — a sweet 'found it!' payoff. IMPORTANT: bright and softly lit EVERYWHERE — NO dark areas, NO deep shadows, NO black, NO grey gloom; the warm crystal glow fills the whole picture like daylight (NO people)",
        },
      },
    },
  },

  // growth — 자기성취형(helpee 없음, 사람 금지 유지): 목표를 사물·흔적으로 표현. 목표쌍 = goalPairs 시드순.
  //   실내 3씬(도서관·무대·미술실)은 base가 이미 근경이라 PUSH-IN 위주. ⚠️ 책·공책·캔버스 전부 글자 금지(그림만).
  "growth.0": {
    ref: "growth-6",                         // 도서관 (오늘 저작한 도입 씬)
    world: "a cozy children's library indoors — warm wooden bookshelves full of colourful plain books (no writing anywhere), an arched window with soft golden light, a mint-green round rug with plump cushions, a low round table, a floor lamp and a little potted plant, gentle mint-and-cream pastel palette",
    goals: {
      "0": {
        name: "책 읽기",
        a2: {
          shot: "a PUSH-IN close shot on the reading nook — the low table and cushion corner (the wide room mostly out of frame), shallow depth of field",
          subject: "a big storybook lying OPEN mid-read on the cushion, its pages showing only colourful picture illustrations (strictly no letters), a pretty ribbon bookmark draped over one page, a small proud pile of two already-finished closed books beside it, the warm lamp glow — a cozy 'reading, page by page!' challenge-in-progress (NO people; NO text on any page or cover)",
        },
        a3: {
          shot: "a TIGHT close shot looking slightly DOWN at the low table, shallow depth of field",
          subject: "the storybook now CLOSED on top of a neat little stack of finished books front-and-center, the ribbon bookmark resting on it, a burst of golden star-sparkles rising above the stack — a proud 'read it all!' payoff (NO people; NO text on any cover)",
        },
      },
      "1": {
        name: "이야기 만들기",
        a2: {
          shot: "a PUSH-IN close shot on the low round table by the window, shallow depth of field",
          subject: "a plain notebook lying open with completely BLANK cream pages, colourful crayons scattered ready around it, and a soft swirl of imagination-sparkles — tiny stars, a little cloud, a tiny crescent moon — floating up from the pages — a dreamy 'my story is beginning!' moment (NO people; strictly NO letters, NO words anywhere)",
        },
        a3: {
          shot: "a TIGHT close shot looking slightly DOWN at the notebook on the table, shallow depth of field",
          subject: "the notebook front-and-center now filled with a joyful child-style crayon DRAWING — a smiling sun over a green hill and a little house, pure picture with NO writing — crayons resting beside it and a burst of proud sparkles — a happy 'my own story!' payoff (NO people; strictly NO letters or numbers)",
        },
      },
    },
  },

  "growth.1": {
    ref: "growth-7",                         // 작은 무대 (오늘 저작한 도입 씬)
    world: "a small cozy indoor stage — soft rose-pink curtains tied open, a warm round spotlight on the wooden stage floor, a string of pastel star garlands above, a tiny microphone stand, flat floor cushions for the audience below, warm honey light",
    goals: {
      "0": {
        name: "노래하기",
        a2: {
          // 거리 사다리(사용자 확정 2026-07-23): 도입 wide → a2 EXTREME 매크로. 각도 아닌 거리로 차별화 + 강한 override.
          shot: "an EXTREME CLOSE-UP macro shot FILLING the frame with just the microphone head in the warm spotlight — the wide stage, BOTH curtains and the audience cushions are ALL out of frame (very shallow depth of field, soft dark blur behind)",
          subject: "THIS IS A TIGHT MACRO, NOT THE WIDE STAGE: the little microphone glowing warm and LARGE in the frame, a gentle stream of pastel music notes floating up from it, a few star-sparkles — an intimate 'the song is starting!' moment. Do NOT show the full symmetric stage or both curtains (NO people; NO text)",
        },
        a3: {
          // act2(마이크 매크로)·도입(무대 전경 wide)과 대비 → MEDIUM 거리(둘 다와 다른 거리). 각도 회전 폐기(flash 2R 거부).
          shot: "a MEDIUM shot of the spotlit performance spot, framed noticeably CLOSER than the wide intro — the microphone stand mid-frame with only ONE curtain edge at the side, clearly tighter than the full-stage intro (this is NOT the wide symmetric stage, and NOT a macro either)",
          subject: "confetti, ribbons and star-sparkles raining down through the warm spotlight beam around the microphone, the star garland glowing above — a joyful 'what a wonderful song!' payoff at medium distance. IMPORTANT: do NOT pull back to the full wide stage of the intro (NO people; NO text)",
        },
      },
      "1": {
        name: "춤추기",
        a2: {
          // 거리 사다리: 도입 wide → a2 바닥 클로즈(탑다운). 무대 전경을 프레임 밖으로 밀어내는 override.
          shot: "a CLOSE shot looking straight DOWN at the spotlit stage floor, FILLING the frame with the floor — the wide stage, curtains and audience are out of frame (shallow depth of field)",
          subject: "THIS IS A TIGHT FLOOR CLOSE, NOT THE WIDE STAGE: the warm circular spotlight on the wooden floor with a playful trail of small glowing star-shaped footprints curving across it, two colourful ribbon streamers — a twirling 'the dance has begun!' moment. Do NOT show the full symmetric stage or both curtains (NO people; NO text)",
        },
        a3: {
          // act2(바닥 탑다운 클로즈)·도입(무대 전경 wide)과 대비 → MEDIUM 거리. 각도 회전 폐기(flash 2R 거부).
          shot: "a MEDIUM shot of the spotlit stage centre framed noticeably CLOSER than the wide intro — only ONE curtain edge at the side, clearly tighter than the full-stage intro (this is NOT the wide symmetric stage, and NOT the top-down floor of act2)",
          subject: "big joyful ribbon swirls, confetti and star-sparkles spiralling down through the warm spotlight beam, the star garland glowing above — a delighted 'what a dance!' payoff at medium distance. IMPORTANT: do NOT pull back to the full wide stage of the intro (NO people; NO text)",
        },
      },
    },
  },

  "growth.2": {
    ref: "growth-8",                         // 미술 교실 (오늘 저작한 도입 씬)
    world: "a bright cheerful art classroom indoors — arched windows with soft daylight, a wooden easel, a low craft table with paint pots and brushes and pale clay, colourful plain aprons on wall hooks, a round rug, warm pastel palette",
    goals: {
      "0": {
        name: "찰흙 인형 만들기",
        a2: {
          shot: "an EXTREME CLOSE-UP shot on the craft table top, the classroom reduced to a soft blur (very shallow depth of field)",
          subject: "an UNFINISHED clay teddy bear on the wooden board LARGE in frame — ONLY a smooth round ball body and a smaller ball head stacked on it, NOTHING else attached: NO arms, NO legs, NO ears yet; two separate small clay balls lie NEXT to it on the board waiting to become its arms, a wooden modelling stick nearby, soft clay crumbs — a hands-busy 'still making it!' moment (NO people; CRITICAL: the bear is INCOMPLETE — body and head only, no limbs on the figure)",
        },
        a3: {
          shot: "a TIGHT close shot on the craft table, shallow depth of field",
          subject: "the finished little clay teddy bear standing proudly front-and-center on the wooden board — round body, head, both arms and legs attached, a tiny clay heart held in its paws — with a burst of proud sparkles around it — a beaming 'I made it myself!' payoff (NO people)",
        },
      },
      "1": {
        name: "그림 그리기",
        a2: {
          shot: "a PUSH-IN close shot on the wooden easel by the window, shallow depth of field",
          subject: "the easel's canvas now holding a light pencil sketch — a simple outline of a smiling sun above a hill, still uncoloured — with a loaded paintbrush resting on the easel tray and open paint pots below, a couple of paint drips on the tray — a focused 'the painting has started!' moment (NO people; NO letters, picture only)",
        },
        a3: {
          shot: "a TIGHT close shot on the finished canvas on the easel, shallow depth of field",
          subject: "the canvas front-and-center now a bright finished child-style painting — a big smiling sun over a green hill with little flowers, bold happy colours (pure picture, strictly NO letters) — the brush resting proudly on the tray, a burst of colourful sparkles — a glowing 'my masterpiece!' payoff (NO people)",
        },
      },
    },
  },

  "growth.3": {
    ref: "growth-9",                         // 자전거 동산 (오늘 저작한 도입 씬)
    world: "a gentle grassy practice hill in a park — a smooth curving light dirt path rolling up the green slope toward a tiny pennant flag at the hilltop, tulips and little flowers, round bushes, a smiling sun and fluffy clouds, fresh encouraging morning light",
    goals: {
      "0": {
        name: "두발자전거 타기",
        a2: {
          // ◐→재저작(round2): flash가 "beside the path close" 카메라무브를 무시하고 참조 와이드를 복사 → 피사체(자전거)를 전경 지배로 강제.
          shot: "an EXTREME CLOSE PUSH-IN with the little red bicycle LARGE and dominant filling most of the foreground, rolling toward the camera at a dynamic 3/4 angle, the hill / path / pennant flag reduced to a soft creamy blur (very shallow depth of field) — the wide meadow almost entirely OUT of frame",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE WIDE FRAMING: draw the small cheerful red bicycle BIG in the near foreground rolling gently on its own TWO wheels (no rider — NO people), a colourful streamer streaming from its handlebar and soft speed-swirls trailing behind it, the two little detached training wheels lying discarded small in the near grass; everything behind is a gentle blur — a wobbly-but-brave 'riding on two wheels!' close-up (exactly ONE bicycle; NO text)",
        },
        a3: {
          // act2(측면 프로필로 굴러가는 자전거)와 대비 → 정면 히어로 앵글로 자전거를 트로피처럼.
          shot: "a low FRONT-ON hero shot looking straight at the FRONT of the parked red bicycle at the hilltop — handlebars and front wheel facing the camera, a clearly different angle from the side-profile act2 — a radiant sunburst behind it",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE: the reference shows a bicycle waiting at the BOTTOM of the path — here it has ALREADY RIDDEN UP, so the bottom of the path is completely EMPTY (nothing there). Draw exactly ONE little red bicycle seen FROM THE FRONT, parked proudly on its kickstand at the very TOP of the hill with the pennant flag standing right behind it, handlebar streamer dancing, a big radiant golden sunburst and sparkles framing it — a triumphant 'I can ride!' payoff (NO people; NO text on the flag; count the bicycles: exactly one)",
        },
      },
      "1": {
        name: "언덕 끝까지 오르기",
        a2: {
          // ◐→재저작(round2): 와이드 복사 + 참조의 자전거 불청객 복사 → 로우 업워드 POV로 구도를 근본 변경, 자전거 명시 제외.
          shot: "a LOW upward POV from the foot of the climbing path looking STEEPLY UP the curving dirt path toward the tiny RED pennant flag far at the hilltop, the rising path filling the lower-and-center frame, the side meadow reduced to a soft blur (shallow depth of field) — a genuinely different up-the-slope angle, NOT the wide reference",
          subject: "THIS PICTURE OVERRIDES THE REFERENCE: the rising dirt path LARGE in the foreground with a gentle trail of encouraging sparkles floating up it like stepping lights, a water bottle resting on a flat stone at the path's edge near the camera, a small RED triangular pennant flag (same red as the reference flag, NOT teal or striped) distant at the very top — a determined 'almost to the top!' climb-in-progress (NO people; NO bicycle anywhere in frame; NO text)",
        },
        a3: {
          // act2(길을 올려다봄)와 대비 → 정상에서 계곡을 내려다보는 반대 앵글(파노라마 보상 뷰).
          shot: "a high summit-viewpoint shot from the very TOP just behind the pennant flag, looking OUT and slightly DOWN over a wide valley far below — the reverse of the looking-up climb in act2",
          subject: "the little pennant flag LARGE in the near corner of the frame at the summit, and beyond and below it a vast sweeping panorama of soft rolling green hills, tulip patches and the tiny winding path far down below — clearly the rewarding VIEW after reaching the very top — golden sparkles drifting, a breathless happy 'made it to the top of the world!' payoff (exactly one pennant flag; NO people; NO text on the flag)",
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
          // [스토리 동기화 2026-08-03] 팔레트 4509·4536은 "낙엽에 **파묻힌** 고슴도치 / 낙엽 더미 밖으로 무사히 나왔어" —
          //   구 콘티의 "a bit shy(수줍음)"는 곤경이 아니었다. 파묻힘 + 도움을 청하는 얼굴로 교정.
          subject: "a little hedgehog BURIED in the leaf pile up to its shoulders and stuck, LARGE and front-and-center — only its cream face, its little black nose and one outstretched front paw reach out above the leaves (short brown quills just visible under the leaves behind), its big round eyes wide and pleading with the brows tilted up in the middle, mouth a small worried line, the paw reaching straight toward the viewer asking to be pulled out; drifts of red and gold leaves pressing in around it and a gentle sparkle beside it — a 'hold on, we'll get you out!' rescue-in-progress (NO people, just the hedgehog in the leaves)",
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
