/**
 * companionCoverCrisis.ts — 미리보기 표지 "곤경의 순간" 결정론 저작 테이블 (48조합 전량).
 *
 * 배경(편집장 확정 2026-08-02): 표지는 서점 매대가 아니라 **채팅 중간에 뜨는 그림**이라
 * 관례("주인공+전제")보다 상황 설명이 우선한다. 현행 표지(티저 ①문장 = 놀이)는 글이 곤경으로
 * 훅을 거는 동안 그림은 평화로운 놀이를 보여 줘 글-그림이 부조화였다(6조합 12장 파일럿 실측:
 * A현행은 전부 "평화로운 놀이"로 읽히고 곤경 신호 0, B곤경형은 상황이 즉시 읽힘).
 *
 * 저작 원칙 (파일럿 실측 반영):
 *   - **곤경 정면** — 우는 조연·눈물 허용. 공포·무서운 얼굴·위험(피·상처 묘사) 금지.
 *   - **화자 제거** — 티저 ②문장의 화자(엄마·아빠·할머니·"한 친구"·요정 등)가 곤경 대상이
 *     아니면 장면에서 뺀다. 초상 없는 인물을 산문으로 서술하면 모델이 외형을 지어낸다
 *     (파일럿 실측: 무참조 "친구"가 주인공 미니 복제로 렌더).
 *   - **대사·인용부호·유도질문 금지** — 글자 오염원(sceneSafe와 같은 근거).
 *   - **목표 정합** — 아이가 고른 목표의 곤경/계기 순간만 그린다. ②문장이 다른 분기(조연
 *     구출)의 곤경이면 그 목표의 발견·결심 순간으로 저작한다(P18 미선택 목표 드롭과 같은 원리).
 *   - **물리 상태 강조** — 끼임·매달림·뒤집힘은 EN 행동에 wedged/stuck/about to fall을
 *     명시한다(파일럿 실측: 약하게 쓰면 곰인형이 소파 "옆"에 앉아 나옴).
 *
 * 조연 3원(源) — cast에 오르는 곤경 대상의 참조 초상 출처:
 *   - "palette"    : 팔레트 goalOpt.helpee 재사용(본편 20p와 같은 인물·같은 초상). 17조합.
 *   - "cover-only" : 팔레트에 없는 곤경 대상(사람 친구·다친 새)을 **표지 전용**으로 정의. 3조합.
 *     본편 팔레트에 넣지 않는 이유: 본편 이미지는 검수 통과한 라이브 품질이라 영향 반경을
 *     표지로 한정한다. 본편 등장 여부는 6테마 재저작 스프린트에서 재검토(파생 결정 2026-08-02).
 *   - (없음)       : 주인공 단독 — 발견·결심형. 28조합.
 *
 * 키 = [theme][seed][branch] — previewTeaserProse.TEASERS와 같은 정렬(branch = epGoalIdx).
 * 소비처: previewTeaserScene.ts(장면 조립) · story-questions(cover-only 초상 프리페치).
 */

/** 표지 곤경 장면의 조연 명세. kind가 초상 출처를 가른다(위 3원 주석). */
export type CoverCrisisHelpee =
  | { kind: "palette"; expression: string; action: string }
  | { kind: "cover-only"; name: string; trait: string; expression: string; action: string };

export type CoverCrisisScene = {
  /** 주인공 표정 — EMOTIONS 어휘가 아니라 자유 서술(EN 한 구절) */
  heroExpression: string;
  /** 주인공 행동(EN) — cast 라인과 sceneDescription 폴백 양쪽에 쓰인다 */
  heroAction: string;
  helpee?: CoverCrisisHelpee;
  /** 장면 서술(KO) — {주인공:이가}/{주인공:이는} 토큰, 인용부호·화자·유도질문 금지 */
  action: string;
  /** PAGE MOOD 단어 */
  emotion: string;
  /** coverArt 목표 상징물(prop)을 FIXED PROPS에 추가 */
  useCoverProp?: boolean;
  /** 이 장면 전용 추가 소품(EN) — coverArt prop이 곤경 순간과 안 맞을 때 대체 서술 */
  extraProps?: string[];
};

/** 사람 친구(표지 전용) — friendship 팔레트 helpee("새 친구")와 같은 서술 톤. 이름은 감정 중립
 *  (초상은 정체 참조지 무드 참조가 아니다 — "속상한 친구" 표정 고정 실측 교훈). */
const FRIEND_COVER_ONLY = {
  kind: "cover-only" as const,
  name: "친구",
  trait: "주인공과 같은 또래의 친구 — 크고 동그란 눈",
};

/** 다친 새(표지 전용) — friendship.goal.6. 상처·피 묘사 없이 처진 날개·떨림만. */
const BIRD_COVER_ONLY = {
  kind: "cover-only" as const,
  name: "작은 새",
  trait: "참새만 한 작은 새 — 하늘색 깃털, 크림색 배, 짧은 주황 부리, 크고 동그란 눈",
};

type CrisisTable = Record<string, ReadonlyArray<readonly [CoverCrisisScene, CoverCrisisScene]>>;

const CRISIS: CrisisTable = {
  adventure: [
    // seed0 (숲속 산책길): [보물 찾기, 아기 토끼 구출]
    [
      {
        heroExpression: "amazed, eyes wide",
        heroAction: "steps carefully toward the half-open treasure chest, drawn by its warm golden glow",
        action: "{주인공:이가} 숲길 저 끝에서 새어 나오는 금빛을 발견했어요. 반쯤 열린 보물 상자를 향해 한 걸음 한 걸음 다가가요.",
        emotion: "amazed",
        useCoverProp: true,
      },
      {
        heroExpression: "worried",
        heroAction: "rushes over and kneels down beside the crying baby rabbit to help",
        helpee: { kind: "palette", expression: "sad, big tears rolling down", action: "sits lost in the middle of the path, crying" },
        action: "아기 토끼가 숲길 한가운데 주저앉아 굵은 눈물을 뚝뚝 흘리고 있어요. {주인공:이가} 깜짝 놀라 달려와 무릎을 굽히고 아기 토끼를 걱정스럽게 들여다봐요.",
        emotion: "worried",
      },
    ],
    // seed1 (시냇가): [아기 토끼 구출, 무지개 폭포]
    [
      {
        heroExpression: "worried",
        heroAction: "kneels at the water's edge, reaching out both hands toward the tearful rabbit",
        helpee: { kind: "palette", expression: "sad, sniffling", action: "sits on a drifting leaf boat on the stream, far from home" },
        action: "아기 토끼가 시냇물에 떠내려온 나뭇잎 배 위에서 훌쩍이며 앉아 있어요. {주인공:이가} 물가에 무릎을 굽히고 두 손을 내밀어요.",
        emotion: "worried",
      },
      {
        heroExpression: "amazed",
        heroAction: "stands on tiptoe, gazing at the distant rainbow waterfall shimmering beyond the stream",
        action: "{주인공:이가} 시냇물 건너 저 멀리 아른아른 빛나는 무지개 폭포를 발견했어요. 까치발을 들고 눈을 동그랗게 뜨고 바라봐요.",
        emotion: "amazed",
        useCoverProp: true,
      },
    ],
    // seed2 (초록 언덕): [지도 조각 모으기, 연 되찾기]
    [
      {
        heroExpression: "determined",
        heroAction: "leaps up, reaching to catch a map piece tumbling in the wind",
        action: "낡은 지도 조각들이 바람에 흩날리며 언덕 위로 날아가요. {주인공:이가} 폴짝 뛰어올라 한 조각을 붙잡으려 손을 뻗어요.",
        emotion: "determined",
        extraProps: ["old treasure-map pieces — several torn cream parchment scraps with bold dark ink lines, tumbling and scattering in the wind"],
      },
      {
        heroExpression: "worried",
        heroAction: "runs up the hill, arm outstretched toward the red kite flying away",
        action: "빨간 연이 바람에 휙 날아가 하늘 저만치 작아지고 있어요. {주인공:이가} 연을 향해 손을 쭉 뻗으며 언덕을 달려 올라가요.",
        emotion: "worried",
        extraProps: ["the red kite — a bright red diamond kite with a yellow tail ribbon, drifting away high in the sky, its string trailing loose"],
      },
    ],
    // seed3 (깜깜 동굴): [수정 방 찾기, 반짝돌 찾기]
    [
      {
        heroExpression: "amazed, eyes wide with wonder",
        heroAction: "tiptoes deeper into the cave toward the soft crystal glow",
        action: "깜깜한 동굴 안쪽에서 연보라 수정 빛이 새어 나와요. {주인공:이가} 눈을 동그랗게 뜨고 빛이 나는 쪽으로 살금살금 다가가요.",
        emotion: "amazed",
        useCoverProp: true,
      },
      {
        heroExpression: "determined",
        heroAction: "chases after the glowing stone rolling across the cave floor, bending low to catch it",
        action: "반짝반짝 빛나는 돌이 동굴 바닥을 데굴데굴 굴러가고 있어요. {주인공:이가} 재빨리 몸을 숙여 반짝돌을 쫓아가요.",
        emotion: "determined",
        useCoverProp: true,
      },
    ],
  ],
  magic: [
    // seed0 (마법 숲): [아기 별 켜기, 요정 웃게 하기]
    [
      {
        heroExpression: "worried",
        heroAction: "kneels down with the wand, leaning close over the fallen little star",
        helpee: { kind: "palette", expression: "sad, glow faded", action: "lies dim and fallen on the soft moss, its light gone out" },
        action: "빛을 잃은 아기 별이 이끼 위에 톡 떨어져 힘없이 누워 있어요. {주인공:이가} 지팡이를 꼭 쥐고 무릎을 굽혀 아기 별을 들여다봐요.",
        emotion: "worried",
      },
      {
        heroExpression: "worried",
        heroAction: "leans in gently, holding the sparkling wand, to comfort the fairy",
        helpee: { kind: "palette", expression: "sad, teary eyes", action: "crying softly behind the big mushroom" },
        action: "커다란 버섯 뒤에서 꼬마 요정이 두 손으로 얼굴을 가리고 눈물을 흘리고 있어요. {주인공:이가} 지팡이를 든 채 몸을 숙여 요정을 걱정스럽게 바라봐요.",
        emotion: "worried",
      },
    ],
    // seed1 (마법사 탑): [요정 웃게 하기, 소원 꽃 피우기]
    [
      {
        heroExpression: "worried",
        heroAction: "reaches the top of the stairs and gently approaches the tearful fairy",
        helpee: { kind: "palette", expression: "sad, head down", action: "sits by the tower window, sniffling" },
        action: "탑 꼭대기 창가에서 꼬마 요정이 고개를 푹 숙이고 훌쩍이고 있어요. {주인공:이가} 계단을 다 올라와 요정 곁에 살며시 다가가요.",
        emotion: "worried",
      },
      {
        heroExpression: "worried",
        heroAction: "crouches before the sleeping wish flower, peering at it with concern",
        helpee: { kind: "palette", expression: "fast asleep, petals drooping", action: "sleeps deeply and cannot wake up" },
        action: "소원 꽃이 꽃잎을 축 늘어뜨린 채 새근새근 잠들어 깨어나지 못하고 있어요. {주인공:이가} 꽃 앞에 쪼그려 앉아 걱정스럽게 들여다봐요.",
        emotion: "worried",
      },
    ],
    // seed2 (반짝 연못): [소원 꽃 피우기, 커다란 문 열기]
    [
      {
        heroExpression: "worried",
        heroAction: "kneels at the pond's edge, reaching carefully toward the sleeping flower on the lily pad",
        helpee: { kind: "palette", expression: "fast asleep, petals drooping", action: "sleeps on the lily pad, unable to wake" },
        action: "연잎 위 소원 꽃이 깨어나지 못하고 새근새근 잠들어 있어요. {주인공:이가} 연못가에 무릎을 굽히고 꽃을 향해 조심스럽게 손을 뻗어요.",
        emotion: "worried",
      },
      {
        heroExpression: "determined",
        heroAction: "pushes hard against the huge mossy door with both hands",
        action: "이끼 낀 커다란 문이 연못가에 굳게 닫혀 있어요. {주인공:이가} 두 손으로 문을 힘껏 밀며 열려고 애써요.",
        emotion: "determined",
      },
    ],
    // seed3 (하늘 사탕성): [커다란 문 열기, 아기 별 켜기]
    [
      {
        heroExpression: "determined",
        heroAction: "pushes with all their might against the huge closed castle gate",
        action: "커다란 성문이 굳게 닫혀 꿈쩍도 하지 않아요. {주인공:이가} 구름 위에서 두 손으로 성문을 힘껏 밀어요.",
        emotion: "determined",
      },
      {
        heroExpression: "worried",
        heroAction: "climbs up the soft clouds and holds out a hand toward the dimmed little star",
        // 48장 전수 렌더(2026-08-02)에서 별이 밝게 빛나는 채로 나옴 — 꺼진 상태를 색으로 명시.
        helpee: { kind: "palette", expression: "sad, glow faded", action: "its light has gone OUT — dull matte grey-yellow with no glow, no sparkle, slumped over and hugging its knees at the castle top" },
        action: "성 꼭대기에서 아기 별이 빛을 잃어 잿빛으로 시무룩하게 웅크리고 있어요. {주인공:이가} 구름을 딛고 올라가 아기 별에게 손을 내밀어요.",
        emotion: "worried",
      },
    ],
  ],
  nature: [
    // seed0 (시냇가): [네잎클로버 찾기, 아기 새 둥지 찾아주기]
    [
      {
        heroExpression: "determined, eyes sparkling",
        heroAction: "parts the tall grass with both hands, searching intently",
        action: "{주인공:이가} 풀숲을 두 손으로 헤치며 숨어 있는 네잎클로버를 열심히 찾고 있어요. 눈이 반짝반짝 빛나요.",
        emotion: "determined",
        useCoverProp: true,
      },
      {
        heroExpression: "worried",
        heroAction: "looks up anxiously from below the tree, hands cupped ready to help",
        helpee: { kind: "palette", expression: "scared, trembling", action: "trembles beside the tilted nest on the branch" },
        action: "나뭇가지 위 둥지가 삐뚤게 기울어지고, 아기 새가 그 곁에서 파르르 떨고 있어요. {주인공:이가} 나무 아래에서 안타깝게 올려다보며 두 손을 모아요.",
        emotion: "worried",
      },
    ],
    // seed1 (꽃밭): [소원 꽃 깨우기, 반딧불이 만나기]
    [
      {
        heroExpression: "worried",
        heroAction: "crouches before the sleeping wish flower, chin in hands, watching with concern",
        action: "꽃밭 한가운데 소원 꽃이 깨어나지 못하고 새근새근 잠들어 있어요. {주인공:이가} 그 앞에 쪼그려 앉아 두 손으로 턱을 괴고 걱정스럽게 들여다봐요.",
        emotion: "worried",
      },
      {
        heroExpression: "curious, wide-eyed",
        heroAction: "sneaks closer on tiptoe, peering at the tiny glow in the grass",
        helpee: { kind: "palette", expression: "shy, peeking out", action: "hides in the tall grass, its little light blinking softly" },
        action: "풀숲 사이에서 작은 노란 불빛이 반짝 숨어 있어요. {주인공:이가} 발소리를 죽이고 살금살금 다가가 들여다봐요.",
        emotion: "curious",
      },
    ],
    // seed2 (큰 나무): [단풍잎 왕관 만들기, 아기 부엉이 도와주기]
    [
      {
        heroExpression: "focused, determined",
        heroAction: "gathers armfuls of colorful fallen leaves, planning a crown",
        action: "{주인공:이가} 발밑에 쌓인 알록달록 단풍잎을 두 손 가득 끌어모아요. 어떤 왕관을 만들지 눈을 반짝여요.",
        emotion: "determined",
      },
      {
        heroExpression: "gentle, concerned",
        heroAction: "stands on tiptoe, carefully peering into the tree hollow",
        helpee: { kind: "palette", expression: "timid, peeking out", action: "huddles inside the tree hollow, peeking out shyly" },
        action: "나무 구멍 안에서 아기 부엉이가 웅크린 채 빼꼼 내다보고 있어요. {주인공:이가} 발돋움을 하고 구멍 안을 조심스럽게 들여다봐요.",
        emotion: "worried",
      },
    ],
    // seed3 (단풍 언덕): [고슴도치 구하기, 황금빛 나무 찾아가기]
    [
      {
        heroExpression: "worried",
        heroAction: "kneels down, carefully brushing the leaves aside to free the hedgehog",
        helpee: { kind: "palette", expression: "startled, wiggling", action: "lies buried in the leaf pile, wiggling to get out" },
        action: "낙엽 더미 속에서 고슴도치가 파묻힌 채 꼬물꼬물 버둥거리고 있어요. {주인공:이가} 무릎을 굽히고 낙엽을 조심조심 걷어 내요.",
        emotion: "worried",
      },
      {
        heroExpression: "amazed",
        heroAction: "gazes up at the shimmering golden tree, arms full of fallen leaves",
        action: "언덕 꼭대기 황금빛 나무가 반짝반짝 빛나고 있어요. {주인공:이가} 단풍잎을 안은 채 눈을 동그랗게 뜨고 나무를 올려다봐요.",
        emotion: "amazed",
      },
    ],
  ],
  family: [
    // seed0 (거실 소파): [깜짝 파티, 곰인형 구하기]
    [
      {
        heroExpression: "playful, secretive grin",
        heroAction: "hides behind the sofa, finger to lips, sneaking out balloons and a paper garland",
        action: "{주인공:이가} 소파 뒤에 몸을 숨기고 풍선과 종이 고리를 살그머니 꺼내요. 입술에 손가락을 대고 조용히 웃어요.",
        emotion: "excited",
        useCoverProp: true,
      },
      {
        heroExpression: "worried, cheeks puffed with effort",
        heroAction: "kneels low, gripping the teddy bear's paws with both hands and pulling hard to free it",
        // ⚠️ 갇힘을 **상태**로 서술하면("밑에 끼여/숨어") CAST 규칙("모든 캐스트는 프레임에 보여야
        //   한다")과 충돌해 모델이 곰인형을 밖에 앉혀 그린다 — 3회 실측(파일럿 1회+강화 2회) 전부.
        //   그래서 **행동**으로 서술한다: 주인공이 당기는 구출 순간은 둘 다 보이면서 갇힘이 읽힌다.
        helpee: { kind: "palette", expression: "sad", action: "caught under the edge of the sofa, lower body still stuck beneath it, being pulled out" },
        action: "곰인형이 소파 밑에 반쯤 걸려 나오지 않아요. {주인공:이가} 무릎을 꿇고 곰인형의 두 팔을 꼭 잡아 힘껏 당기고 있어요.",
        emotion: "worried",
      },
    ],
    // seed1 (고소한 부엌): [별 쿠키 굽기, 호랑이 인형 구출]
    [
      {
        heroExpression: "determined, a dab of flour on one cheek",
        heroAction: "grips the star cookie cutter, gazing down at the dough with sleeves rolled up",
        action: "{주인공:이가} 팔을 걷어붙이고 별 모양 쿠키 틀을 꼭 쥐었어요. 밀가루가 살짝 묻은 얼굴로 반죽을 내려다봐요.",
        emotion: "determined",
        useCoverProp: true,
      },
      {
        heroExpression: "worried",
        heroAction: "stands below with both arms raised high, ready to catch",
        helpee: { kind: "palette", expression: "startled", action: "slides sideways off the top of the refrigerator, about to fall" },
        action: "냉장고 꼭대기에서 호랑이 인형이 비스듬히 미끄러져 떨어질 듯 매달려 있어요. {주인공:이가} 두 팔을 번쩍 들고 받을 준비를 해요.",
        emotion: "worried",
      },
    ],
    // seed2 (마당 그네): [무당벌레 구하기, 간식 배달]
    [
      {
        heroExpression: "worried",
        heroAction: "hops off the swing and kneels close to look at the flipped ladybug",
        // 48장 전수 렌더(2026-08-02)에서 뒤집힘이 안 나옴 — "등껍질이 잎에 닿고 배가 하늘"까지 명시.
        helpee: { kind: "palette", expression: "flustered, legs waving", action: "lies UPSIDE-DOWN on a leaf — round red spotted shell against the leaf, cream belly facing the sky, all six tiny legs waving helplessly in the air" },
        action: "잎사귀 위 무당벌레가 발라당 뒤집힌 채 짧은 다리를 버둥거리고 있어요. {주인공:이가} 그네에서 내려와 무릎을 굽히고 들여다봐요.",
        emotion: "worried",
      },
      {
        heroExpression: "focused, careful",
        heroAction: "carries the loaded snack tray with both hands, watching each careful step",
        action: "{주인공:이가} 따끈한 간식이 소복이 담긴 쟁반을 두 손으로 조심조심 들었어요. 흘리지 않으려고 발끝을 보며 한 걸음씩 걸어요.",
        emotion: "determined",
        useCoverProp: true,
      },
    ],
    // seed3 (포근한 침대): [별님 소원 빌기, 별 조각 비밀 찾기]
    [
      {
        heroExpression: "hopeful, eyes shining",
        heroAction: "kneels on the bed, hands clasped on the windowsill, gazing up at the brightest star",
        action: "{주인공:이가} 침대에 무릎을 꿇고 창턱에 두 손을 모았어요. 창밖 제일 밝은 별님을 올려다보며 소원을 빌 준비를 해요.",
        emotion: "hopeful",
        useCoverProp: true,
      },
      {
        heroExpression: "amazed, wide-eyed",
        heroAction: "lifts the pillow, discovering the glowing star shard underneath",
        action: "베개 밑에서 작은 별 조각이 은빛으로 반짝 빛나고 있어요. {주인공:이가} 베개를 살짝 들추고 눈을 동그랗게 뜨고 들여다봐요.",
        emotion: "amazed",
        useCoverProp: true,
      },
    ],
  ],
  friendship: [
    // seed0 (놀이터): [새 친구랑 손잡기, 속상한 친구 웃게 하기]
    [
      {
        heroExpression: "concerned",
        heroAction: "stops playing and looks over at the lonely friend with concern",
        helpee: { kind: "palette", expression: "sad, hugging knees", action: "sits alone beside the empty swing, hugging their knees" },
        action: "텅 빈 그네 곁에서 한 친구가 무릎을 안고 혼자 앉아 있어요. {주인공:이가} 놀다 말고 멈춰 서서 그 친구를 바라봐요.",
        emotion: "worried",
      },
      {
        heroExpression: "gentle, caring",
        heroAction: "crouches down in front of the sad friend, leaning in gently",
        helpee: { kind: "palette", expression: "sad, head down", action: "sits by the empty swing with head hanging low" },
        action: "한 친구가 텅 빈 그네 곁에서 고개를 푹 숙이고 앉아 있어요. {주인공:이가} 살며시 다가가 그 친구 앞에 쪼그려 앉아요.",
        emotion: "worried",
      },
    ],
    // seed1 (나무 아지트): [모래성 쌓기, 세 번째 친구 찾기]
    [
      {
        heroExpression: "surprised, leaning out",
        heroAction: "grips the hideout railing, leaning out to look down at the half-collapsed sandcastle below",
        action: "{주인공:이가} 나무 아지트 난간을 붙잡고 저 아래를 내려다봐요. 파도에 반쯤 무너진 모래성을 보고 눈이 동그래져요.",
        emotion: "surprised",
        extraProps: ["the half-collapsed sandcastle — a small pale sandcastle far below, one tower crumbled, seen from above"],
      },
      {
        heroExpression: "puzzled",
        heroAction: "stands before the empty stool, tilting head, looking around for the missing friend",
        action: "동그랗게 놓인 의자 셋 중 하나가 텅 비어 있어요. {주인공:이가} 빈 의자 앞에 서서 고개를 갸웃하며 주위를 두리번거려요.",
        emotion: "curious",
        useCoverProp: true,
      },
    ],
    // seed2 (잔디 운동장): [팀에 껴 주기, 간식 나누기]
    [
      {
        heroExpression: "worried",
        heroAction: "stops running and looks at the sad friend with concern",
        helpee: { ...FRIEND_COVER_ONLY, expression: "sad, head bowed", action: "sits alone at the edge of the field, head down" },
        action: "한 친구가 잔디밭 가장자리에 혼자 앉아 고개를 푹 숙이고 있어요. {주인공:이가} 달리기를 멈추고 걱정스러운 얼굴로 그 친구를 바라봐요.",
        emotion: "worried",
      },
      {
        heroExpression: "thoughtful, caring",
        heroAction: "stops mid-run, glancing between the snack basket and the sad friend",
        helpee: { ...FRIEND_COVER_ONLY, expression: "sad, slumped", action: "sits slumped beside the snack basket" },
        action: "간식 바구니 옆에서 한 친구가 시무룩하게 앉아 있어요. {주인공:이가} 달려오다 멈춰 서서 바구니와 친구를 번갈아 바라봐요.",
        emotion: "worried",
        extraProps: ["the snack basket — one woven picnic basket with a red checkered cloth, sitting closed on the grass"],
      },
    ],
    // seed3 (소풍 언덕): [다친 새 도와주기, 돗자리 주인 찾기]
    [
      {
        heroExpression: "worried",
        heroAction: "stops and approaches slowly, careful not to frighten the trembling bird",
        // 크기 명시 — 초상 참조는 스케일 정보가 없어 새가 주인공 절반만 하게 나온다(실측).
        helpee: { ...BIRD_COVER_ONLY, expression: "drooping, trembling", action: "a tiny bird small enough to fit in two hands, sitting on the grass with one wing drooping, trembling" },
        action: "작은 새가 풀밭에 내려앉아 한쪽 날개를 축 늘어뜨린 채 파르르 떨고 있어요. {주인공:이가} 놀라서 걸음을 멈추고 조심조심 다가가요.",
        emotion: "worried",
      },
      {
        heroExpression: "puzzled",
        heroAction: "stands by the empty picnic mat, tilting head, looking around for its owner",
        action: "빈 돗자리 위에 도시락과 밀짚모자만 덩그러니 남아 있어요. {주인공:이가} 돗자리 앞에 서서 고개를 갸웃하며 주인을 찾아 두리번거려요.",
        emotion: "curious",
        useCoverProp: true,
        extraProps: ["the lunchbox on the mat — a small closed lunchbox resting on the checkered picnic mat, its owner nowhere in sight"],
      },
    ],
  ],
  growth: [
    // seed0 (도서관): [책 읽기, 이야기 만들기]
    [
      {
        heroExpression: "determined",
        heroAction: "rolls up sleeves and stands squarely before the big thick book, fists clenched",
        action: "{주인공:이가} 팔을 걷어붙이고 커다란 두꺼운 책 앞에 딱 서서 두 주먹을 불끈 쥐어요.",
        emotion: "determined",
        useCoverProp: true,
      },
      {
        heroExpression: "determined, eyes shining",
        heroAction: "grips a pencil over the blank open notebook, ready to write the first word",
        action: "{주인공:이가} 새하얀 공책을 앞에 펼쳐 놓고 연필을 꼭 쥐었어요. 눈을 반짝이며 첫 글자를 쓸 준비를 해요.",
        emotion: "determined",
        useCoverProp: true,
      },
    ],
    // seed1 (작은 무대): [노래하기, 춤추기]
    [
      {
        heroExpression: "nervous but determined",
        heroAction: "stands at the microphone under the bright spotlight, taking a deep breath",
        action: "{주인공:이가} 환한 조명 아래 마이크 앞에 서서 두 손을 꼭 쥐었어요. 크게 숨을 들이쉬며 노래할 준비를 해요.",
        emotion: "determined",
        useCoverProp: true,
      },
      {
        heroExpression: "determined, poised",
        heroAction: "strikes the opening pose center-stage, gripping the ribbon wand",
        action: "{주인공:이가} 리본 막대를 꼭 쥐고 무대 한가운데에서 첫 동작을 잡아요. 반짝이는 조명이 머리 위로 쏟아져요.",
        emotion: "determined",
        useCoverProp: true,
      },
    ],
    // seed2 (미술 교실): [찰흙 인형 만들기, 그림 그리기]
    [
      {
        heroExpression: "focused",
        heroAction: "squeezes the lump of clay with both hands, picturing the shape to make",
        action: "{주인공:이가} 찰흙 덩이를 두 손으로 꾹 쥐고 어떤 모양을 만들지 곰곰이 그려 봐요. 소매를 걷어붙이고 준비를 마쳤어요.",
        emotion: "determined",
        useCoverProp: true,
      },
      {
        heroExpression: "focused, eyes shining",
        heroAction: "sits before the blank paper, brush in hand, eyeing the bright paints",
        action: "{주인공:이가} 붓을 꼭 쥐고 새하얀 도화지 앞에 앉아 있어요. 어떤 그림을 그릴지 눈을 반짝이며 물감을 바라봐요.",
        emotion: "determined",
        useCoverProp: true,
      },
    ],
    // seed3 (자전거 동산): [두발자전거 타기, 언덕 끝까지 오르기]
    [
      {
        heroExpression: "determined, lips pressed tight",
        heroAction: "grips the handlebars, one foot on the pedal, eyes fixed on the path ahead",
        action: "{주인공:이가} 자전거 손잡이를 꼭 쥐고 안장에 올라 발을 페달에 올렸어요. 입술을 꼭 다물고 저 앞 언덕길을 바라봐요.",
        emotion: "determined",
      },
      {
        heroExpression: "determined",
        heroAction: "pedals hard, starting up the long slope toward the flag at the top",
        action: "저 멀리 언덕 꼭대기에 빨간 깃발이 펄럭이고 있어요. {주인공:이가} 자전거 페달을 힘차게 밟으며 언덕을 오르기 시작해요.",
        emotion: "determined",
        useCoverProp: true,
      },
    ],
  ],
};

/** 곤경 장면 조회 — 미저작이면 null(호출부가 현행 놀이+coverArt 경로로 폴백 = 무회귀). */
export function coverCrisisFor(theme: string, seed: number, branch: 0 | 1): CoverCrisisScene | null {
  return CRISIS[theme]?.[seed]?.[branch] ?? null;
}

/**
 * 표지 전용 조연 정의(goalId 기준) — story-questions가 초상 프리페치를 앞당길 때 쓴다.
 * 팔레트 helpee가 있는 목표는 여기 없다(coverArtFor(goalId)?.helpee 경로가 담당).
 * ⚠️ CRISIS 테이블의 cover-only 항목과 이 맵은 테스트(companionCoverCrisis.test.ts)가 정렬을 강제한다.
 */
const COVER_ONLY_HELPEE: Record<string, { name: string; trait: string }> = {
  "friendship.goal.5": { name: FRIEND_COVER_ONLY.name, trait: FRIEND_COVER_ONLY.trait },
  "friendship.goal.3": { name: FRIEND_COVER_ONLY.name, trait: FRIEND_COVER_ONLY.trait },
  "friendship.goal.6": { name: BIRD_COVER_ONLY.name, trait: BIRD_COVER_ONLY.trait },
};

export function coverOnlyHelpeeFor(goalId: string | undefined): { name: string; trait: string } | null {
  if (!goalId) return null;
  return COVER_ONLY_HELPEE[goalId] ?? null;
}
