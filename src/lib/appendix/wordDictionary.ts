import type { WordEntry } from "./appendixTypes.ts";

/**
 * 부록 단어 사전 — **저작물**.
 *
 * 키가 `${theme}/${background}`인 이유: 런타임에 오는 것은 `factPack`이고
 * 거기에 배경이 그대로 실린다(`companionBook.ts:359` `keyLocations: [state.background]`).
 * 그리고 시드 ↔ 배경이 1:1이라 이 키 하나로 시드가 특정된다.
 *
 * ⚠️ 분기 A·B는 **같은 배경을 공유**한다 → 같은 풀에서 5개씩 뽑는다.
 *    겹침을 줄이는 것은 선택기의 몫이다(`selectAppendixWords`).
 *
 * 저작 규칙(스펙 §3.4 · `voice-bible.md`):
 *  - gloss는 **한 문장 · 존댓말** · 그 낱말보다 쉬운 말로만.
 *  - **대시(—) 금지 · 문어체(사뿐히·살포시류) 금지.**
 *  - 낱말 자신을 뜻풀이에 쓰지 않는다.
 *  - 표제어는 **그 책 산문에 실제로 나오는 형태**여야 한다(테스트가 강제).
 *
 * ## 🔴 「범용어」 칸을 없앴다 (2026-09-01 · 편집장 회신 「안 A′ 이관」)
 *
 * 예전엔 «어느 책에나 실리는 교육용 낱말» 10개를 따로 두고 5낱말 중 2개를 거기서 뽑았다.
 * 재저작(v4)이 산문을 갈아엎는 동안 그 가정이 무너졌는데, 이를 지키던 게이트 2건은
 * 2026-08-07에 «전환기 보류»로 꺼진 뒤 다시 켜지지 않았다. 실측하니 **라이브에서 아이가
 * 받는 5낱말 중 24%가 그 책에 없었다**(240개 중 58개 · 36/48권).
 *
 * 다시 뽑을 수도 없었다 — **48권 전부에 있는 표제어는 「그때」 하나**(불용어)였다.
 * 그래서 범용 칸을 없애고, 살아남은 정서·태도 낱말을 아래 `SHARED`에 두되
 * **그 책 산문에 실제로 나오는 배경 풀에만** 꽂는다. 이제 다섯 개 전부가 그 책의 낱말이다.
 *
 * ⚠️ 어느 배경에 무엇이 꽂히는지는 **산문에서 파생되는 사실**이다. 손으로 고치지 말고
 *    `node scripts/appendix_pool_repair.ts`가 내는 지시서를 따른다. 산문이 바뀌면
 *    `wordDictionary.test.ts`의 실재 게이트가 먼저 붉어진다.
 *
 * 후보 출처: `scripts/appendix_word_scan.ts` (책 산문 vs 챗 대사 대조).
 * gloss는 AI 초안이며 **사람 검수 대상**이다(커널 분담 조항).
 */

// ── nature / 시냇가 (시드 0) ──────────────────────────────────────────────
const NATURE_STREAM: WordEntry[] = [
  { id: "n-stream-joljol", word: "졸졸졸", role: "distinctive", pos: "의태어",
    gloss: "물이 가늘게 이어서 흐르는 소리예요.",
    syllables: ["졸", "졸", "졸"], onsetKey: "졸", partnerIds: ["n-stream-sinaetmul"] },
  { id: "n-stream-sinaetmul", word: "시냇물", role: "distinctive", pos: "명사",
    gloss: "들이나 산에서 좁게 흐르는 작은 물줄기예요.",
    syllables: ["시", "냇", "물"], onsetKey: "시", partnerIds: ["n-stream-joljol"] },
  { id: "n-stream-clover", word: "네잎클로버", role: "distinctive", pos: "명사",
    gloss: "잎이 네 장 달린 풀이에요. 아주 드물어서 찾으면 기분이 좋아요.",
    syllables: ["네", "잎", "클", "로", "버"], onsetKey: "네", partnerIds: ["n-stream-pulsup"], branch: 0 },
  { id: "n-stream-dungji", word: "둥지", role: "distinctive", pos: "명사",
    gloss: "새가 알을 낳고 새끼를 기르려고 만든 집이에요.",
    syllables: ["둥", "지"], onsetKey: "둥", partnerIds: ["n-stream-doldari"], branch: 1 },
  { id: "n-stream-doldari", word: "돌다리", role: "distinctive", pos: "명사",
    gloss: "물 위에 돌을 놓아 건너다니게 만든 길이에요.",
    syllables: ["돌", "다", "리"], onsetKey: "돌", partnerIds: ["n-stream-sinaetmul"] },
  { id: "n-stream-jinheuktang", word: "진흙탕", role: "distinctive", pos: "명사",
    gloss: "물과 흙이 섞여 발이 푹 빠지는 곳이에요.",
    syllables: ["진", "흙", "탕"], onsetKey: "진", partnerIds: ["n-stream-jilpeok"] },
  { id: "n-stream-jilpeok", word: "질퍽질퍽", role: "distinctive", pos: "의태어",
    gloss: "땅이 물기가 많아 발이 자꾸 빠지는 느낌이에요.",
    syllables: ["질", "퍽", "질", "퍽"], onsetKey: "질", partnerIds: ["n-stream-jinheuktang"] },
  { id: "n-stream-chalbang", word: "찰방찰방", role: "distinctive", pos: "의태어",
    gloss: "얕은 물을 밟거나 두드릴 때 나는 소리예요.",
    syllables: ["찰", "방", "찰", "방"], onsetKey: "찰", partnerIds: ["n-stream-joljol"] },
  { id: "n-stream-pulsup", word: "풀숲", role: "distinctive", pos: "명사",
    gloss: "풀이 빽빽하게 자라 우거진 곳이에요.",
    syllables: ["풀", "숲"], onsetKey: "풀", partnerIds: ["n-stream-clover"], branch: 0 },
];

// ── nature / 꽃밭 (시드 1) ────────────────────────────────────────────────
const NATURE_FLOWERS: WordEntry[] = [
  { id: "n-flower-sallang", word: "살랑살랑", role: "distinctive", pos: "의태어",
    gloss: "바람이 부드럽게 자꾸 부는 모습이에요.",
    syllables: ["살", "랑", "살", "랑"], onsetKey: "살", partnerIds: ["n-flower-holssi"] },
  { id: "n-flower-holssi", word: "홀씨", role: "distinctive", pos: "명사",
    gloss: "바람을 타고 멀리 날아가는 아주 작은 씨앗이에요.",
    syllables: ["홀", "씨"], onsetKey: "홀", partnerIds: ["n-flower-pallang"] },
  { id: "n-flower-pallang", word: "팔랑팔랑", role: "distinctive", pos: "의태어",
    gloss: "가벼운 것이 바람에 나부끼며 나는 모습이에요.",
    syllables: ["팔", "랑", "팔", "랑"], onsetKey: "팔", partnerIds: ["n-flower-holssi"] },
  { id: "n-flower-domuji", word: "도무지", role: "distinctive", pos: "부사",
    gloss: "아무리 애를 써도 전혀 안 될 때 쓰는 말이에요.",
    syllables: ["도", "무", "지"], onsetKey: "도", partnerIds: ["n-flower-kkotip"], branch: 0 },
  { id: "n-flower-seureureu", word: "스르르", role: "distinctive", pos: "의태어",
    gloss: "소리 없이 부드럽게 풀리거나 열리는 모습이에요.",
    syllables: ["스", "르", "르"], onsetKey: "스", partnerIds: ["n-flower-kkotip"], branch: 0 },
  { id: "n-flower-banditbul", word: "반딧불이", role: "distinctive", pos: "명사",
    gloss: "밤에 꽁무니에서 빛을 내며 나는 작은 벌레예요.",
    syllables: ["반", "딧", "불", "이"], onsetKey: "반", partnerIds: ["n-flower-kkotip"], branch: 1 },
  { id: "n-flower-kkotip", word: "꽃잎", role: "distinctive", pos: "명사",
    gloss: "꽃에서 색깔이 예쁘게 펼쳐지는 얇은 부분이에요.",
    syllables: ["꽃", "잎"], onsetKey: "꽃", partnerIds: ["n-flower-sallang"], branch: 0 },
];

// ── nature / 큰 나무 (시드 2) ─────────────────────────────────────────────
const NATURE_BIGTREE: WordEntry[] = [
  { id: "n-tree-allokdallok", word: "알록달록", role: "distinctive", pos: "의태어",
    gloss: "여러 가지 빛깔이 섞여 있는 모습이에요.",
    syllables: ["알", "록", "달", "록"], onsetKey: "알", partnerIds: ["n-tree-danpungip"] },
  { id: "n-tree-danpungip", word: "단풍잎", role: "distinctive", pos: "명사",
    gloss: "가을에 빨갛거나 노랗게 물든 나뭇잎이에요.",
    syllables: ["단", "풍", "잎"], onsetKey: "단", partnerIds: ["n-tree-allokdallok"] },
  { id: "n-tree-poksin", word: "폭신폭신", role: "distinctive", pos: "의태어",
    gloss: "눌렀을 때 부드럽게 들어갔다 돌아오는 느낌이에요.",
    syllables: ["폭", "신", "폭", "신"], onsetKey: "폭", partnerIds: ["n-tree-basarak"] },
  { id: "n-tree-basarak", word: "바스락바스락", role: "distinctive", pos: "의태어",
    gloss: "마른 잎이나 종이를 밟을 때 나는 소리예요.",
    syllables: ["바", "스", "락", "바", "스", "락"], onsetKey: "바", partnerIds: ["n-tree-sagak"] },
  { id: "n-tree-sagak", word: "사각사각", role: "distinctive", pos: "의태어",
    gloss: "가볍고 메마른 것이 스칠 때 나는 소리예요.",
    syllables: ["사", "각", "사", "각"], onsetKey: "사", partnerIds: ["n-tree-basarak"], branch: 1 },
  { id: "n-tree-namuppuri", word: "나무뿌리", role: "distinctive", pos: "명사",
    gloss: "나무를 땅에 붙잡아 주고 물을 빨아들이는 부분이에요.",
    syllables: ["나", "무", "뿌", "리"], onsetKey: "나", partnerIds: ["n-tree-hooljjeok"] },
  { id: "n-tree-hooljjeok", word: "훌쩍훌쩍", role: "distinctive", pos: "의태어",
    gloss: "코를 들이마시며 조용히 우는 모습이에요.",
    syllables: ["훌", "쩍", "훌", "쩍"], onsetKey: "훌", partnerIds: ["n-tree-allokdallok"], branch: 1 },
];

// ── nature / 단풍 언덕 (시드 3) ───────────────────────────────────────────
const NATURE_AUTUMN: WordEntry[] = [
  { id: "n-hill-subuki", word: "수북이", role: "distinctive", pos: "부사",
    gloss: "쌓인 것이 높고 많은 모습이에요.",
    syllables: ["수", "북", "이"], onsetKey: "수", partnerIds: ["n-hill-deomi"], branch: 0 },
  { id: "n-hill-jjogeuryeo", word: "쪼그려", role: "distinctive", pos: "동사",
    gloss: "무릎을 굽혀 몸을 작게 앉는 거예요.",
    syllables: ["쪼", "그", "려"], onsetKey: "쪼", partnerIds: ["n-hill-goseumdochi"] },
  { id: "n-hill-goseumdochi", word: "고슴도치", role: "distinctive", pos: "명사",
    gloss: "등에 뾰족한 가시가 잔뜩 난 작은 동물이에요.",
    syllables: ["고", "슴", "도", "치"], onsetKey: "고", partnerIds: ["n-hill-jjogeuryeo"], branch: 0 },
  { id: "n-hill-ungdeongi", word: "웅덩이", role: "distinctive", pos: "명사",
    gloss: "땅이 움푹 파여서 물이나 잎이 고이는 곳이에요.",
    syllables: ["웅", "덩", "이"], onsetKey: "웅", partnerIds: ["n-hill-kkokdaegi"], branch: 1 },
  { id: "n-hill-kkokdaegi", word: "꼭대기", role: "distinctive", pos: "명사",
    gloss: "가장 높은 데를 말해요.",
    syllables: ["꼭", "대", "기"], onsetKey: "꼭", partnerIds: ["n-hill-ungdeongi"] },
  { id: "n-hill-hwanggeumbit", word: "황금빛", role: "distinctive", pos: "명사",
    gloss: "금처럼 누렇게 반짝이는 빛깔이에요.",
    syllables: ["황", "금", "빛"], onsetKey: "황", partnerIds: ["n-hill-banjjagineun"], branch: 1 },
  { id: "n-hill-banjjagineun", word: "반짝이는", role: "distinctive", pos: "형용사",
    gloss: "빛이 나서 눈에 띄는 모습이에요.",
    syllables: ["반", "짝", "이", "는"], onsetKey: "반", partnerIds: ["n-hill-hwanggeumbit"], branch: 1 },
  { id: "n-hill-deomi", word: "낙엽 더미", role: "distinctive", pos: "명사",
    gloss: "떨어진 잎이 한곳에 잔뜩 쌓인 거예요.",
    syllables: ["낙", "엽", " ", "더", "미"], onsetKey: "낙", partnerIds: ["n-hill-subuki"], branch: 0 },
];

// ── adventure / 숲속 산책길 (시드 0) ─────────────────────────────────────
const ADV_FOREST: WordEntry[] = [
  { id: "a-forest-sanchaekgil", word: "산책길", role: "distinctive", pos: "명사",
    gloss: "천천히 걸어 다니라고 난 길이에요.",
    syllables: ["산", "책", "길"], onsetKey: "산", partnerIds: ["a-forest-poksin"] },
  { id: "a-forest-poksin", word: "폭신한", role: "distinctive", pos: "형용사",
    gloss: "눌렀을 때 부드럽게 들어가는 느낌이에요.",
    syllables: ["폭", "신", "한"], onsetKey: "폭", partnerIds: ["a-forest-sanchaekgil"] },
  { id: "a-forest-baseurak", word: "바스락", role: "distinctive", pos: "의태어",
    gloss: "마른 잎을 밟을 때 나는 가벼운 소리예요.",
    syllables: ["바", "스", "락"], onsetKey: "바", partnerIds: ["a-forest-sanchaekgil"], branch: 0 },
  { id: "a-forest-joyakdol", word: "조약돌", role: "distinctive", pos: "명사",
    gloss: "물가에 있는 작고 동글동글한 돌이에요.",
    syllables: ["조", "약", "돌"], onsetKey: "조", partnerIds: ["a-forest-keodaran"], branch: 0 },
  { id: "a-forest-keodaran", word: "커다란", role: "distinctive", pos: "형용사",
    gloss: "아주 큰 것을 가리켜요.",
    syllables: ["커", "다", "란"], onsetKey: "커", partnerIds: ["a-forest-poksin"], branch: 0 },
  { id: "a-forest-deureureong", word: "드르렁", role: "distinctive", pos: "의태어",
    gloss: "깊이 잠들어 코를 골 때 나는 소리예요.",
    syllables: ["드", "르", "렁"], onsetKey: "드", partnerIds: ["a-forest-keodaran"], branch: 0 },
  { id: "a-forest-tokkine", word: "토끼네", role: "distinctive", pos: "명사",
    gloss: "토끼가 사는 집이나 토끼네 식구를 말해요.",
    syllables: ["토", "끼", "네"], onsetKey: "토", partnerIds: ["a-forest-keullobeo"], branch: 1 },
  { id: "a-forest-keullobeo", word: "클로버", role: "distinctive", pos: "명사",
    gloss: "잎이 세 장씩 나는 작고 동그란 풀이에요.",
    syllables: ["클", "로", "버"], onsetKey: "클", partnerIds: ["a-forest-kkotbanji"], branch: 1 },
  { id: "a-forest-gaeulmul", word: "개울물", role: "distinctive", pos: "명사",
    gloss: "작은 개울에 흐르는 물이에요.",
    syllables: ["개", "울", "물"], onsetKey: "개", partnerIds: ["a-forest-mulungdeongi"], branch: 1 },
  { id: "a-forest-kkotbanji", word: "꽃반지", role: "distinctive", pos: "명사",
    gloss: "꽃으로 만들어 손가락에 끼는 반지예요.",
    syllables: ["꽃", "반", "지"], onsetKey: "꽃", partnerIds: ["a-forest-tokkine"], branch: 1 },
  { id: "a-forest-mulungdeongi", word: "물웅덩이", role: "distinctive", pos: "명사",
    gloss: "땅이 파여 물이 고인 곳이에요.",
    syllables: ["물", "웅", "덩", "이"], onsetKey: "물", partnerIds: ["a-forest-bitbangul"], branch: 1 },
  { id: "a-forest-bitbangul", word: "빗방울", role: "distinctive", pos: "명사",
    gloss: "하늘에서 떨어지는 비의 한 방울이에요.",
    syllables: ["빗", "방", "울"], onsetKey: "빗", partnerIds: ["a-forest-gaeulmul"], branch: 1 },
];

// ── adventure / 시냇가 (시드 1) ──────────────────────────────────────────
const ADV_STREAM: WordEntry[] = [
  { id: "a-stream-mujigae", word: "무지개", role: "distinctive", pos: "명사",
    gloss: "비 온 뒤 하늘에 뜨는 일곱 빛깔 다리예요.",
    syllables: ["무", "지", "개"], onsetKey: "무", partnerIds: ["a-stream-pokpo"] },
  { id: "a-stream-mulgogi", word: "물고기", role: "distinctive", pos: "명사",
    gloss: "물속에서 지느러미로 헤엄치는 동물이에요.",
    syllables: ["물", "고", "기"], onsetKey: "물", partnerIds: ["a-stream-sinaetga"] },
  { id: "a-stream-sinaetga", word: "시냇가", role: "distinctive", pos: "명사",
    gloss: "작은 물줄기가 흐르는 곳 옆이에요.",
    syllables: ["시", "냇", "가"], onsetKey: "시", partnerIds: ["a-stream-mulsori"] },
  { id: "a-stream-kwaaa", word: "콰아아", role: "distinctive", pos: "의태어",
    gloss: "물이 세차게 쏟아질 때 나는 소리예요.",
    syllables: ["콰", "아", "아"], onsetKey: "콰", partnerIds: ["a-stream-pokpo"] },
  { id: "a-stream-mulsori", word: "물소리", role: "distinctive", pos: "명사",
    gloss: "물이 흐르거나 떨어질 때 나는 소리예요.",
    syllables: ["물", "소", "리"], onsetKey: "물", partnerIds: ["a-stream-sinaetga"] },
  { id: "a-stream-bawi", word: "바위", role: "distinctive", pos: "명사",
    gloss: "아주 크고 단단한 돌이에요.",
    syllables: ["바", "위"], onsetKey: "바", partnerIds: ["a-stream-pokpo"] },
  { id: "a-stream-mulbora", word: "물보라", role: "distinctive", pos: "명사",
    gloss: "물이 부딪쳐 안개처럼 흩어지는 거예요.",
    syllables: ["물", "보", "라"], onsetKey: "물", partnerIds: ["a-stream-mujigae"], branch: 0 },
  { id: "a-stream-galdae", word: "갈대", role: "distinctive", pos: "명사",
    gloss: "물가에서 자라는 키가 큰 풀이에요.",
    syllables: ["갈", "대"], onsetKey: "갈", partnerIds: ["a-stream-pokpo"], branch: 1 },
  { id: "a-stream-pokpo", word: "폭포", role: "distinctive", pos: "명사",
    gloss: "높은 곳에서 물이 쏟아져 내리는 곳이에요.",
    syllables: ["폭", "포"], onsetKey: "폭", partnerIds: ["a-stream-kwaaa"], branch: 1 },
];

// ── adventure / 초록 언덕 (시드 2) ───────────────────────────────────────
const ADV_HILL: WordEntry[] = [
  { id: "a-hill-mindeulle", word: "민들레", role: "distinctive", pos: "명사",
    gloss: "노란 꽃이 지면 하얀 홀씨가 되는 풀이에요.",
    syllables: ["민", "들", "레"], onsetKey: "민", partnerIds: ["a-hill-hwiiing"] },
  { id: "a-hill-ganjireowo", word: "간지러워", role: "distinctive", pos: "형용사",
    gloss: "살갗이 근질근질해서 웃음이 나는 느낌이에요.",
    syllables: ["간", "지", "러", "워"], onsetKey: "간", partnerIds: ["a-hill-mindeulle"] },
  { id: "a-hill-hwiiing", word: "휘이잉", role: "distinctive", pos: "의태어",
    gloss: "바람이 길게 지나갈 때 나는 소리예요.",
    syllables: ["휘", "이", "잉"], onsetKey: "휘", partnerIds: ["a-hill-mindeulle"] },
  { id: "a-hill-saehayake", word: "새하얗게", role: "distinctive", pos: "부사",
    gloss: "아주 하얗게 보이는 모습이에요.",
    syllables: ["새", "하", "얗", "게"], onsetKey: "새", partnerIds: ["a-hill-mindeulle"], branch: 0 },
  { id: "a-hill-majimak", word: "마지막", role: "distinctive", pos: "명사",
    gloss: "맨 끝을 말해요.",
    syllables: ["마", "지", "막"], onsetKey: "마", partnerIds: ["a-hill-bomuljido"], branch: 0 },
  { id: "a-hill-dallideon", word: "달리던", role: "distinctive", pos: "동사",
    gloss: "빠르게 뛰어가고 있던 거예요.",
    syllables: ["달", "리", "던"], onsetKey: "달", partnerIds: ["a-hill-hwiiing"], branch: 0 },
  { id: "a-hill-bomuljido", word: "보물지도", role: "distinctive", pos: "명사",
    gloss: "보물이 숨겨진 곳을 알려 주는 지도예요.",
    syllables: ["보", "물", "지", "도"], onsetKey: "보", partnerIds: ["a-hill-chanchanhi"], branch: 0 },
  { id: "a-hill-chanchanhi", word: "찬찬히", role: "distinctive", pos: "부사",
    gloss: "서두르지 않고 꼼꼼하게 살펴보는 모습이에요.",
    syllables: ["찬", "찬", "히"], onsetKey: "찬", partnerIds: ["a-hill-bomuljido"], branch: 0 },
  { id: "a-hill-binjari", word: "빈자리", role: "distinctive", pos: "명사",
    gloss: "채워지지 않고 비어 있는 자리예요.",
    syllables: ["빈", "자", "리"], onsetKey: "빈", partnerIds: ["a-hill-majimak"], branch: 0 },
  { id: "a-hill-gasinamu", word: "가시나무", role: "distinctive", pos: "명사",
    gloss: "줄기에 뾰족한 가시가 난 나무예요.",
    syllables: ["가", "시", "나", "무"], onsetKey: "가", partnerIds: ["a-hill-jangaji"], branch: 1 },
  { id: "a-hill-jogakdeul", word: "조각들", role: "distinctive", pos: "명사",
    gloss: "하나였던 것이 나뉜 작은 부분들이에요.",
    syllables: ["조", "각", "들"], onsetKey: "조", partnerIds: ["a-hill-bitalgil"], branch: 1 },
  { id: "a-hill-bitalgil", word: "비탈길", role: "distinctive", pos: "명사",
    gloss: "한쪽으로 기울어진 언덕길이에요.",
    syllables: ["비", "탈", "길"], onsetKey: "비", partnerIds: ["a-hill-jogakdeul"], branch: 1 },
  { id: "a-hill-jangaji", word: "잔가지", role: "distinctive", pos: "명사",
    gloss: "나무에서 갈라져 나온 가늘고 작은 가지예요.",
    syllables: ["잔", "가", "지"], onsetKey: "잔", partnerIds: ["a-hill-gasinamu"], branch: 1 },
  { id: "a-hill-yeonjul", word: "연줄", role: "distinctive", pos: "명사",
    gloss: "연을 붙잡아 두는 길고 튼튼한 실이에요.",
    syllables: ["연", "줄"], onsetKey: "연", partnerIds: ["a-hill-hwolhwol"], branch: 1 },
  { id: "a-hill-hwolhwol", word: "훨훨", role: "distinctive", pos: "의태어",
    gloss: "새나 연이 하늘을 시원하게 나는 모습이에요.",
    syllables: ["훨", "훨"], onsetKey: "훨", partnerIds: ["a-hill-yeonjul"], branch: 1 },
];

// ── adventure / 깜깜 동굴 (시드 3) ───────────────────────────────────────
const ADV_CAVE: WordEntry[] = [
  { id: "a-cave-meari", word: "메아리", role: "distinctive", pos: "명사",
    gloss: "소리가 부딪쳐 되돌아오는 거예요.",
    syllables: ["메", "아", "리"], onsetKey: "메", partnerIds: ["a-cave-deungbul"] },
  { id: "a-cave-mulbangul", word: "물방울", role: "distinctive", pos: "명사",
    gloss: "동그랗게 맺힌 아주 작은 물이에요.",
    syllables: ["물", "방", "울"], onsetKey: "물", partnerIds: ["a-cave-deungbul"] },
  { id: "a-cave-degul", word: "데굴데굴", role: "distinctive", pos: "의태어",
    gloss: "동그란 것이 계속 굴러가는 모습이에요.",
    syllables: ["데", "굴", "데", "굴"], onsetKey: "데", partnerIds: ["a-cave-mulbangul"] },
  { id: "a-cave-deungbul", word: "등불", role: "distinctive", pos: "명사",
    gloss: "어두운 곳을 밝혀 주는 불이에요.",
    syllables: ["등", "불"], onsetKey: "등", partnerIds: ["a-cave-mulbangul"] },
  { id: "a-cave-geuryeojyeo", word: "그려져", role: "distinctive", pos: "동사",
    gloss: "그림이 되어 나타난 거예요.",
    syllables: ["그", "려", "져"], onsetKey: "그", partnerIds: ["a-cave-hanadul"], branch: 0 },
  { id: "a-cave-chajanael", word: "찾아낼", role: "distinctive", pos: "동사",
    gloss: "숨어 있는 것을 끝내 찾는 거예요.",
    syllables: ["찾", "아", "낼"], onsetKey: "찾", partnerIds: ["a-cave-geuryeojyeo"], branch: 0 },
  { id: "a-cave-eodukhan", word: "어둑한", role: "distinctive", pos: "형용사",
    gloss: "빛이 조금뿐이라 어스름하게 어두운 거예요.",
    syllables: ["어", "둑", "한"], onsetKey: "어", partnerIds: ["a-cave-deungbul"], branch: 0 },
  { id: "a-cave-hanadul", word: "하나둘", role: "distinctive", pos: "부사",
    gloss: "하나, 둘 하고 차례로 이어지는 모습이에요.",
    syllables: ["하", "나", "둘"], onsetKey: "하", partnerIds: ["a-cave-geuryeojyeo"], branch: 0 },
  { id: "a-cave-sechage", word: "세차게", role: "distinctive", pos: "부사",
    gloss: "아주 힘차고 강하게 몰아치는 모습이에요.",
    syllables: ["세", "차", "게"], onsetKey: "세", partnerIds: ["a-cave-meari"], branch: 0 },
  { id: "a-cave-banjjakdol", word: "반짝돌", role: "distinctive", pos: "명사",
    gloss: "빛을 받으면 반짝 빛나는 돌이에요.",
    syllables: ["반", "짝", "돌"], onsetKey: "반", partnerIds: ["a-cave-meari"], branch: 1 },
  { id: "a-cave-nunbusige", word: "눈부시게", role: "distinctive", pos: "부사",
    gloss: "빛이 너무 밝아 눈을 못 뜰 만큼이에요.",
    syllables: ["눈", "부", "시", "게"], onsetKey: "눈", partnerIds: ["a-cave-banjjakdol"], branch: 1 },
  { id: "a-cave-ureumsori", word: "울음소리", role: "distinctive", pos: "명사",
    gloss: "울 때 나는 소리예요.",
    syllables: ["울", "음", "소", "리"], onsetKey: "울", partnerIds: ["a-cave-banjjakdol"], branch: 1 },
];

// ── magic / 마법 숲 (시드 0) ─────────────────────────────────────────────
const MAGIC_FOREST: WordEntry[] = [
  { id: "m-forest-simuruk", word: "시무룩하게", role: "distinctive", pos: "부사",
    gloss: "기분이 상해서 말없이 뾰로통한 모습이에요.",
    syllables: ["시", "무", "룩", "하", "게"], onsetKey: "시", partnerIds: ["m-forest-jaetbit"], branch: 0 },
  { id: "m-forest-chorong", word: "초롱초롱", role: "distinctive", pos: "의태어",
    gloss: "눈이나 별빛이 아주 맑고 밝게 빛나는 모습이에요.",
    syllables: ["초", "롱", "초", "롱"], onsetKey: "초", partnerIds: ["m-forest-byeolgaru"], branch: 0 },
  { id: "m-forest-ipkkori", word: "입꼬리", role: "distinctive", pos: "명사",
    gloss: "입술의 양쪽 끝이에요. 기분이 좋으면 위로 올라가요.",
    syllables: ["입", "꼬", "리"], onsetKey: "입", partnerIds: ["m-forest-gwitsongmal"], branch: 1 },
  { id: "m-forest-gwitsongmal", word: "귓속말", role: "distinctive", pos: "명사",
    gloss: "남이 못 듣게 귀에 대고 아주 작게 하는 말이에요.",
    syllables: ["귓", "속", "말"], onsetKey: "귓", partnerIds: ["m-forest-useumkkot"], branch: 0 },
  { id: "m-forest-useumkkot", word: "웃음꽃", role: "distinctive", pos: "명사",
    gloss: "여럿이 즐겁게 웃는 모습을 꽃이 핀 것에 빗대어 부르는 말이에요.",
    syllables: ["웃", "음", "꽃"], onsetKey: "웃", partnerIds: ["m-forest-kkareureu"], branch: 1 },
  { id: "m-forest-byeolgaru", word: "별가루", role: "distinctive", pos: "명사",
    gloss: "별에서 떨어진 아주 작고 반짝이는 알갱이예요.",
    syllables: ["별", "가", "루"], onsetKey: "별", partnerIds: ["m-forest-chorong"] },
  { id: "m-forest-jejari", word: "제자리", role: "distinctive", pos: "명사",
    gloss: "원래 있어야 하는 바로 그 자리예요.",
    syllables: ["제", "자", "리"], onsetKey: "제", partnerIds: ["m-forest-byeolgaru"], branch: 0 },
  { id: "m-forest-kkareureu", word: "까르르", role: "distinctive", pos: "의태어",
    gloss: "아이들이 신나서 크게 터뜨리는 웃음소리예요.",
    syllables: ["까", "르", "르"], onsetKey: "까", partnerIds: ["m-forest-useumkkot"], branch: 1 },
  { id: "m-forest-jaetbit", word: "잿빛", role: "distinctive", pos: "명사",
    gloss: "다 타고 남은 재처럼 흐릿한 회색이에요.",
    syllables: ["잿", "빛"], onsetKey: "잿", partnerIds: ["m-forest-simuruk"] },
];

// ── magic / 마법사 탑 (시드 1) ───────────────────────────────────────────
const MAGIC_TOWER: WordEntry[] = [
  { id: "m-tower-dungsil", word: "둥실둥실", role: "distinctive", pos: "의태어",
    gloss: "가벼운 것이 공중이나 물 위에 떠서 천천히 움직이는 모습이에요.",
    syllables: ["둥", "실", "둥", "실"], onsetKey: "둥", partnerIds: ["m-tower-changteok"], branch: 1 },
  { id: "m-tower-ureureung", word: "우르릉", role: "distinctive", pos: "의태어",
    gloss: "천둥이나 무거운 것이 크게 울리는 소리예요.",
    syllables: ["우", "르", "릉"], onsetKey: "우", partnerIds: ["m-tower-meokgureum"] },
  { id: "m-tower-ttalkkuk", word: "딸꾹질", role: "distinctive", pos: "명사",
    gloss: "숨이 저절로 끊기면서 이상한 소리가 자꾸 나는 거예요.",
    syllables: ["딸", "꾹", "질"], onsetKey: "딸", partnerIds: ["m-tower-sareureu"], branch: 0 },
  { id: "m-tower-meokgureum", word: "먹구름", role: "distinctive", pos: "명사",
    gloss: "비가 오려고 할 때 끼는 검고 두꺼운 구름이에요.",
    syllables: ["먹", "구", "름"], onsetKey: "먹", partnerIds: ["m-tower-noeul"], branch: 1 },
  { id: "m-tower-sareureu", word: "사르르", role: "distinctive", pos: "의태어",
    gloss: "굳었던 것이 소리 없이 부드럽게 풀리는 모습이에요.",
    syllables: ["사", "르", "르"], onsetKey: "사", partnerIds: ["m-tower-ttalkkuk"] },
  { id: "m-tower-gijigae", word: "기지개", role: "distinctive", pos: "명사",
    gloss: "잠에서 깨어 팔다리를 쭉 펴는 거예요.",
    syllables: ["기", "지", "개"], onsetKey: "기", partnerIds: ["m-tower-changteok"], branch: 1 },
  { id: "m-tower-changteok", word: "창턱", role: "distinctive", pos: "명사",
    gloss: "창문 아래에 선반처럼 튀어나온 부분이에요.",
    syllables: ["창", "턱"], onsetKey: "창", partnerIds: ["m-tower-dungsil"] },
  { id: "m-tower-noeul", word: "노을", role: "distinctive", pos: "명사",
    gloss: "해가 뜨거나 질 때 하늘이 붉게 물드는 거예요.",
    syllables: ["노", "을"], onsetKey: "노", partnerIds: ["m-tower-meokgureum"], branch: 1 },
];

// ── magic / 반짝 연못 (시드 2) ───────────────────────────────────────────
const MAGIC_POND: WordEntry[] = [
  /* [2026-09-02] 「시들시들」에서 바뀌었다 — 이 책의 소원 꽃은 **시든 것이 아니라 잠든 것**이다.
     챗 카드(「잠자는 소원 꽃을 활짝 깨워 줄까」)와 그림 정본(`MAG1_WISHFLOWER_ASLEEP`)이 둘 다
     «잠듦»인데 산문 하나만 «시듦»으로 흘러 있었다. 부록은 산문에서 뽑으므로 그 드리프트를
     따라가 있었다 — 산문을 되돌리면서 이 낱말도 함께 옮긴다(부록의 계약 = 그 책에 있는 낱말). */
  { id: "m-pond-kkubeok", word: "꾸벅꾸벅", role: "distinctive", pos: "의태어",
    gloss: "졸려서 고개가 자꾸 앞으로 숙여지는 모습이에요.",
    syllables: ["꾸", "벅", "꾸", "벅"], onsetKey: "꾸", partnerIds: ["m-pond-ikki"], branch: 0 },
  { id: "m-pond-josim", word: "조심조심", role: "distinctive", pos: "부사",
    gloss: "다치거나 망가뜨릴까 봐 아주 살피면서 하는 모습이에요.",
    syllables: ["조", "심", "조", "심"], onsetKey: "조", partnerIds: ["m-pond-mungori"], branch: 1 },
  { id: "m-pond-jamulsoe", word: "자물쇠", role: "distinctive", pos: "명사",
    gloss: "문이나 상자를 잠가서 아무나 못 열게 하는 물건이에요.",
    syllables: ["자", "물", "쇠"], onsetKey: "자", partnerIds: ["m-pond-mungori"], branch: 1 },
  { id: "m-pond-munjigi", word: "문지기", role: "distinctive", pos: "명사",
    gloss: "문 앞을 지키면서 드나드는 것을 살피는 이예요.",
    syllables: ["문", "지", "기"], onsetKey: "문", partnerIds: ["m-pond-jamulsoe"], branch: 1 },
  { id: "m-pond-mungori", word: "문고리", role: "distinctive", pos: "명사",
    gloss: "문을 열고 닫을 때 손으로 잡는 부분이에요.",
    syllables: ["문", "고", "리"], onsetKey: "문", partnerIds: ["m-pond-kkiik"], branch: 1 },
  { id: "m-pond-kkiik", word: "끼이익", role: "distinctive", pos: "의태어",
    gloss: "무거운 문이 천천히 열릴 때 길게 나는 소리예요.",
    syllables: ["끼", "이", "익"], onsetKey: "끼", partnerIds: ["m-pond-munteum"], branch: 1 },
  { id: "m-pond-jeomanchi", word: "저만치", role: "distinctive", pos: "부사",
    gloss: "조금 떨어진 저쪽에라는 뜻이에요.",
    syllables: ["저", "만", "치"], onsetKey: "저", partnerIds: ["m-pond-hangaunde"], branch: 0 },
  { id: "m-pond-hangaunde", word: "한가운데", role: "distinctive", pos: "명사",
    gloss: "어떤 곳의 딱 중간이에요.",
    syllables: ["한", "가", "운", "데"], onsetKey: "한", partnerIds: ["m-pond-jeomanchi"], branch: 0 },
  { id: "m-pond-ikki", word: "이끼", role: "distinctive", pos: "명사",
    gloss: "축축한 돌이나 나무에 붙어 자라는 아주 작고 푸른 풀이에요.",
    syllables: ["이", "끼"], onsetKey: "이", partnerIds: ["m-pond-kkubeok"], branch: 1 },
  { id: "m-pond-mulgyeol", word: "물결", role: "distinctive", pos: "명사",
    gloss: "바람이나 움직임에 물이 오르내리며 생기는 주름이에요.",
    syllables: ["물", "결"], onsetKey: "물", partnerIds: ["m-pond-yeonip"], branch: 0 },
  { id: "m-pond-mulbit", word: "물빛", role: "distinctive", pos: "명사",
    gloss: "물이 머금은 맑고 푸르스름한 빛깔이에요.",
    syllables: ["물", "빛"], onsetKey: "물", partnerIds: ["m-pond-mulgyeol"], branch: 0 },
  { id: "m-pond-yeonip", word: "연잎", role: "distinctive", pos: "명사",
    gloss: "연꽃의 넓고 동그란 잎이에요. 물 위에 둥둥 떠 있어요.",
    syllables: ["연", "잎"], onsetKey: "연", partnerIds: ["m-pond-hangaunde"], branch: 0 },
  { id: "m-pond-bitgaru", word: "빛가루", role: "distinctive", pos: "명사",
    gloss: "빛이 아주 작은 알갱이처럼 반짝이며 날리는 거예요.",
    syllables: ["빛", "가", "루"], onsetKey: "빛", partnerIds: ["m-pond-yeonip"], branch: 0 },
  { id: "m-pond-munteum", word: "문틈", role: "distinctive", pos: "명사",
    gloss: "문과 문틀 사이에 생긴 좁은 사이예요.",
    syllables: ["문", "틈"], onsetKey: "문", partnerIds: ["m-pond-kkiik"], branch: 1 },
];

// ── magic / 하늘 사탕성 (시드 3) ─────────────────────────────────────────
const MAGIC_CASTLE: WordEntry[] = [
  { id: "m-castle-mikkeul", word: "미끌미끌", role: "distinctive", pos: "의태어",
    gloss: "표면이 아주 매끄러워 발이 자꾸 밀리는 느낌이에요.",
    syllables: ["미", "끌", "미", "끌"], onsetKey: "미", partnerIds: ["m-castle-seongbyeok"], branch: 1 },
  { id: "m-castle-munggae", word: "뭉게뭉게", role: "distinctive", pos: "의태어",
    gloss: "구름이나 연기가 자꾸 크게 피어오르는 모습이에요.",
    syllables: ["뭉", "게", "뭉", "게"], onsetKey: "뭉", partnerIds: ["m-castle-satangseong"] },
  { id: "m-castle-satangseong", word: "사탕성", role: "distinctive", pos: "명사",
    gloss: "사탕으로 지은 커다란 성이에요.",
    syllables: ["사", "탕", "성"], onsetKey: "사", partnerIds: ["m-castle-deolkeong"], branch: 0 },
  { id: "m-castle-deolkeong", word: "덜커덩", role: "distinctive", pos: "의태어",
    gloss: "무겁고 단단한 것이 한 번 크게 흔들리는 소리예요.",
    syllables: ["덜", "커", "덩"], onsetKey: "덜", partnerIds: ["m-castle-pareureu"], branch: 0 },
  { id: "m-castle-pareureu", word: "파르르", role: "distinctive", pos: "의태어",
    gloss: "춥거나 놀라서 몸이 가늘게 떨리는 모습이에요.",
    syllables: ["파", "르", "르"], onsetKey: "파", partnerIds: ["m-castle-kkoreureuk"], branch: 1 },
  { id: "m-castle-kkoreureuk", word: "꼬르륵", role: "distinctive", pos: "의태어",
    gloss: "배가 고플 때 배 속에서 나는 소리예요.",
    syllables: ["꼬", "르", "륵"], onsetKey: "꼬", partnerIds: ["m-castle-ppuing"], branch: 1 },
  { id: "m-castle-ppuing", word: "뿌잉뿌잉", role: "distinctive", pos: "의태어",
    gloss: "말랑한 것이 눌렸다가 되튀어 오를 때 나는 소리예요.",
    syllables: ["뿌", "잉", "뿌", "잉"], onsetKey: "뿌", partnerIds: ["m-castle-mikkeul"], branch: 1 },
  { id: "m-castle-simsul", word: "심술", role: "distinctive", pos: "명사",
    gloss: "괜히 남을 귀찮게 하고 싶어지는 얄미운 마음이에요.",
    syllables: ["심", "술"], onsetKey: "심", partnerIds: ["m-castle-kkoreureuk"], branch: 0 },
  { id: "m-castle-seongbyeok", word: "성벽", role: "distinctive", pos: "명사",
    gloss: "성을 빙 둘러싼 높고 두꺼운 담이에요.",
    syllables: ["성", "벽"], onsetKey: "성", partnerIds: ["m-castle-mikkeul"] },
];

// ── family / 거실 소파 (시드 0) ──────────────────────────────────────────
const FAM_SOFA: WordEntry[] = [
  { id: "f-sofa-salgeum", word: "살금살금", role: "distinctive", pos: "부사",
    gloss: "남이 눈치채지 못하게 아주 조용히 움직이는 모습이에요.",
    syllables: ["살", "금", "살", "금"], onsetKey: "살", partnerIds: ["f-sofa-marutbadak"] },
  { id: "f-sofa-marutbadak", word: "마룻바닥", role: "distinctive", pos: "명사",
    gloss: "나무를 깔아 만든 방이나 거실의 바닥이에요.",
    syllables: ["마", "룻", "바", "닥"], onsetKey: "마", partnerIds: ["f-sofa-jeonyeokbit"] },
  { id: "f-sofa-jeonyeokbit", word: "저녁빛", role: "distinctive", pos: "명사",
    gloss: "해가 질 무렵 하늘에 도는 붉고 부드러운 빛이에요.",
    syllables: ["저", "녁", "빛"], onsetKey: "저", partnerIds: ["f-sofa-buseureok"] },
  { id: "f-sofa-buseureok", word: "부스럭", role: "distinctive", pos: "의태어",
    gloss: "마른 잎이나 종이가 스칠 때 나는 소리예요.",
    syllables: ["부", "스", "럭"], onsetKey: "부", partnerIds: ["f-sofa-salgeum"] },
  { id: "f-sofa-kusyeon", word: "쿠션", role: "distinctive", pos: "명사",
    gloss: "소파에 놓고 안거나 기대는 폭신한 물건이에요.",
    syllables: ["쿠", "션"], onsetKey: "쿠", partnerIds: ["f-sofa-gominhyeong"] },
  { id: "f-sofa-ppiik", word: "삐이익", role: "distinctive", pos: "의태어",
    gloss: "가늘고 날카롭게 길게 나는 소리예요.",
    syllables: ["삐", "이", "익"], onsetKey: "삐", partnerIds: ["f-sofa-balsori"], branch: 0 },
  { id: "f-sofa-balsori", word: "발소리", role: "distinctive", pos: "명사",
    gloss: "걸을 때 발이 바닥에 닿아 나는 소리예요.",
    syllables: ["발", "소", "리"], onsetKey: "발", partnerIds: ["f-sofa-tadak"], branch: 0 },
  { id: "f-sofa-tadak", word: "타닥타닥", role: "distinctive", pos: "의태어",
    gloss: "작은 것이 가볍게 자꾸 부딪히며 나는 소리예요.",
    syllables: ["타", "닥", "타", "닥"], onsetKey: "타", partnerIds: ["f-sofa-balsori"], branch: 0 },
  { id: "f-sofa-jjonggeut", word: "쫑긋쫑긋", role: "distinctive", pos: "의태어",
    gloss: "귀를 세우고 자꾸 움직이는 모습이에요.",
    syllables: ["쫑", "긋", "쫑", "긋"], onsetKey: "쫑", partnerIds: ["f-sofa-balsori"], branch: 0 },
  { id: "f-sofa-gominhyeong", word: "곰인형", role: "distinctive", pos: "명사",
    gloss: "곰 모양으로 만든 폭신한 인형이에요.",
    syllables: ["곰", "인", "형"], onsetKey: "곰", partnerIds: ["f-sofa-kusyeon"], branch: 1 },
  { id: "f-sofa-sumbakkokjil", word: "숨바꼭질", role: "distinctive", pos: "명사",
    gloss: "한 사람이 숨고 다른 사람이 찾아내는 놀이예요.",
    syllables: ["숨", "바", "꼭", "질"], onsetKey: "숨", partnerIds: ["f-sofa-gominhyeong"], branch: 1 },
];

// ── family / 고소한 부엌 (시드 1) ────────────────────────────────────────
const FAM_KITCHEN: WordEntry[] = [
  { id: "f-kitchen-milgaru", word: "밀가루", role: "distinctive", pos: "명사",
    gloss: "밀을 곱게 빻은 하얀 가루예요. 빵이나 국수를 만들어요.",
    syllables: ["밀", "가", "루"], onsetKey: "밀", partnerIds: ["f-kitchen-banjuk"] },
  { id: "f-kitchen-gosohan", word: "고소한", role: "distinctive", pos: "형용사",
    gloss: "볶은 깨나 갓 구운 빵에서 나는 좋은 맛과 냄새예요.",
    syllables: ["고", "소", "한"], onsetKey: "고", partnerIds: ["f-kitchen-noreut"] },
  { id: "f-kitchen-somae", word: "소매", role: "distinctive", pos: "명사",
    gloss: "옷에서 팔을 덮는 부분이에요.",
    syllables: ["소", "매"], onsetKey: "소", partnerIds: ["f-kitchen-siktak"] },
  { id: "f-kitchen-siktak", word: "식탁", role: "distinctive", pos: "명사",
    gloss: "밥을 차려 놓고 먹는 큰 탁자예요.",
    syllables: ["식", "탁"], onsetKey: "식", partnerIds: ["f-kitchen-somae"] },
  { id: "f-kitchen-jomul", word: "조물조물", role: "distinctive", pos: "의태어",
    gloss: "작은 것을 손가락으로 자꾸 주무르는 모습이에요.",
    syllables: ["조", "물", "조", "물"], onsetKey: "조", partnerIds: ["f-kitchen-banjuk"], branch: 0 },
  { id: "f-kitchen-noreut", word: "노릇노릇", role: "distinctive", pos: "의태어",
    gloss: "잘 구워져서 먹음직한 노란빛이 도는 모습이에요.",
    syllables: ["노", "릇", "노", "릇"], onsetKey: "노", partnerIds: ["f-kitchen-gosohan"], branch: 0 },
  { id: "f-kitchen-banjuk", word: "반죽", role: "distinctive", pos: "명사",
    gloss: "가루에 물을 넣고 섞어서 뭉쳐 놓은 거예요.",
    syllables: ["반", "죽"], onsetKey: "반", partnerIds: ["f-kitchen-jomul"], branch: 0 },
  { id: "f-kitchen-taimeo", word: "타이머", role: "distinctive", pos: "명사",
    gloss: "정한 시간이 되면 소리를 내어 알려 주는 물건이에요.",
    syllables: ["타", "이", "머"], onsetKey: "타", partnerIds: ["f-kitchen-obeun"], branch: 0 },
  { id: "f-kitchen-heumul", word: "흐물흐물", role: "distinctive", pos: "의태어",
    gloss: "힘없이 축 늘어져 물렁물렁한 모습이에요.",
    syllables: ["흐", "물", "흐", "물"], onsetKey: "흐", partnerIds: ["f-kitchen-banjuk"], branch: 0 },
  { id: "f-kitchen-kongdak", word: "콩닥콩닥", role: "distinctive", pos: "의태어",
    gloss: "놀라거나 설레서 가슴이 자꾸 뛰는 모습이에요.",
    syllables: ["콩", "닥", "콩", "닥"], onsetKey: "콩", partnerIds: ["f-kitchen-taimeo"], branch: 0 },
  { id: "f-kitchen-obeun", word: "오븐", role: "distinctive", pos: "명사",
    gloss: "빵이나 과자를 넣고 뜨겁게 구워 내는 기계예요.",
    syllables: ["오", "븐"], onsetKey: "오", partnerIds: ["f-kitchen-taimeo"], branch: 0 },
  { id: "f-kitchen-naengjanggo", word: "냉장고", role: "distinctive", pos: "명사",
    gloss: "음식을 차갑게 보관하는 커다란 상자예요.",
    syllables: ["냉", "장", "고"], onsetKey: "냉", partnerIds: ["f-kitchen-horangi"], branch: 1 },
  { id: "f-kitchen-horangi", word: "호랑이", role: "distinctive", pos: "명사",
    gloss: "노란 털에 검은 줄무늬가 있는 크고 힘센 동물이에요.",
    syllables: ["호", "랑", "이"], onsetKey: "호", partnerIds: ["f-kitchen-julmunui"], branch: 1 },
  { id: "f-kitchen-uija", word: "의자", role: "distinctive", pos: "명사",
    gloss: "앉으라고 만든 다리 달린 물건이에요.",
    syllables: ["의", "자"], onsetKey: "의", partnerIds: ["f-kitchen-julmunui"], branch: 1 },
  { id: "f-kitchen-julmunui", word: "줄무늬", role: "distinctive", pos: "명사",
    gloss: "줄이 여러 개 나란히 그어진 무늬예요.",
    syllables: ["줄", "무", "늬"], onsetKey: "줄", partnerIds: ["f-kitchen-horangi"], branch: 1 },
];

// ── family / 마당 그네 (시드 2) ──────────────────────────────────────────
const FAM_YARD: WordEntry[] = [
  { id: "f-yard-teotbat", word: "텃밭", role: "distinctive", pos: "명사",
    gloss: "집 가까이에 채소를 심어 기르는 작은 밭이에요.",
    syllables: ["텃", "밭"], onsetKey: "텃", partnerIds: ["f-yard-geune"] },
  { id: "f-yard-geune", word: "그네", role: "distinctive", pos: "명사",
    gloss: "줄에 매달아 앞뒤로 흔들며 타는 놀이 기구예요.",
    syllables: ["그", "네"], onsetKey: "그", partnerIds: ["f-yard-teotbat"] },
  { id: "f-yard-padak", word: "파닥파닥", role: "distinctive", pos: "의태어",
    gloss: "날개를 빠르게 자꾸 치는 모습이에요.",
    syllables: ["파", "닥", "파", "닥"], onsetKey: "파", partnerIds: ["f-yard-mudangbeolle"], branch: 0 },
  { id: "f-yard-mudangbeolle", word: "무당벌레", role: "distinctive", pos: "명사",
    gloss: "등이 동그랗고 점이 박힌 작고 빨간 곤충이에요.",
    syllables: ["무", "당", "벌", "레"], onsetKey: "무", partnerIds: ["f-yard-deodeumi"], branch: 0 },
  { id: "f-yard-heukbadak", word: "흙바닥", role: "distinctive", pos: "명사",
    gloss: "흙으로 된 맨땅이에요.",
    syllables: ["흙", "바", "닥"], onsetKey: "흙", partnerIds: ["f-yard-sangchubat"], branch: 0 },
  { id: "f-yard-kkumteul", word: "꿈틀꿈틀", role: "distinctive", pos: "의태어",
    gloss: "몸을 비틀며 자꾸 느리게 움직이는 모습이에요.",
    syllables: ["꿈", "틀", "꿈", "틀"], onsetKey: "꿈", partnerIds: ["f-yard-mudangbeolle"], branch: 0 },
  { id: "f-yard-sangchubat", word: "상추밭", role: "distinctive", pos: "명사",
    gloss: "상추를 심어 기르는 밭이에요.",
    syllables: ["상", "추", "밭"], onsetKey: "상", partnerIds: ["f-yard-teotbat"], branch: 0 },
  { id: "f-yard-deodeumi", word: "더듬이", role: "distinctive", pos: "명사",
    gloss: "벌레 머리에 달려 이리저리 만져 보는 가느다란 것이에요.",
    syllables: ["더", "듬", "이"], onsetKey: "더", partnerIds: ["f-yard-mudangbeolle"], branch: 0 },
  { id: "f-yard-jaeppalli", word: "재빨리", role: "distinctive", pos: "부사",
    gloss: "아주 빠르게 서둘러서라는 뜻이에요.",
    syllables: ["재", "빨", "리"], onsetKey: "재", partnerIds: ["f-yard-padak"], branch: 0 },
  { id: "f-yard-morak", word: "모락모락", role: "distinctive", pos: "의태어",
    gloss: "김이나 연기가 조금씩 위로 피어오르는 모습이에요.",
    syllables: ["모", "락", "모", "락"], onsetKey: "모", partnerIds: ["f-yard-deopgae"], branch: 1 },
  { id: "f-yard-choinjong", word: "초인종", role: "distinctive", pos: "명사",
    gloss: "집 앞에서 눌러 왔다고 알리는 종이에요.",
    syllables: ["초", "인", "종"], onsetKey: "초", partnerIds: ["f-yard-daemun"], branch: 1 },
  { id: "f-yard-kkachibal", word: "까치발", role: "distinctive", pos: "명사",
    gloss: "발뒤꿈치를 들고 발끝으로 서는 거예요.",
    syllables: ["까", "치", "발"], onsetKey: "까", partnerIds: ["f-yard-choinjong"], branch: 1 },
  { id: "f-yard-jeopsi", word: "접시", role: "distinctive", pos: "명사",
    gloss: "음식을 담는 넓적하고 얕은 그릇이에요.",
    syllables: ["접", "시"], onsetKey: "접", partnerIds: ["f-yard-deopgae"], branch: 1 },
  { id: "f-yard-daemun", word: "대문", role: "distinctive", pos: "명사",
    gloss: "집으로 드나드는 큰 문이에요.",
    syllables: ["대", "문"], onsetKey: "대", partnerIds: ["f-yard-yeopjip"], branch: 1 },
  { id: "f-yard-deopgae", word: "덮개", role: "distinctive", pos: "명사",
    gloss: "그릇이나 물건 위를 덮는 뚜껑이나 천이에요.",
    syllables: ["덮", "개"], onsetKey: "덮", partnerIds: ["f-yard-jeopsi"], branch: 1 },
  { id: "f-yard-yeopjip", word: "옆집", role: "distinctive", pos: "명사",
    gloss: "우리 집 바로 옆에 있는 집이에요.",
    syllables: ["옆", "집"], onsetKey: "옆", partnerIds: ["f-yard-daemun"], branch: 1 },
  { id: "f-yard-baedal", word: "배달", role: "distinctive", pos: "명사",
    gloss: "물건이나 음식을 가져다주는 일이에요.",
    syllables: ["배", "달"], onsetKey: "배", partnerIds: ["f-yard-jeopsi"], branch: 1 },
];

// ── family / 포근한 침대 (시드 3) ────────────────────────────────────────
const FAM_BED: WordEntry[] = [
  { id: "f-bed-changteul", word: "창틀", role: "distinctive", pos: "명사",
    gloss: "창문을 끼워 두는 네모난 테두리예요.",
    syllables: ["창", "틀"], onsetKey: "창", partnerIds: ["f-bed-changga"] },
  { id: "f-bed-gitteol", word: "깃털", role: "distinctive", pos: "명사",
    gloss: "새의 몸을 덮고 있는 가볍고 부드러운 털이에요.",
    syllables: ["깃", "털"], onsetKey: "깃", partnerIds: ["f-bed-begae"] },
  { id: "f-bed-ibul", word: "이불", role: "distinctive", pos: "명사",
    gloss: "잘 때 몸을 덮는 두툼한 천이에요.",
    syllables: ["이", "불"], onsetKey: "이", partnerIds: ["f-bed-begae"] },
  { id: "f-bed-begae", word: "베개", role: "distinctive", pos: "명사",
    gloss: "잘 때 머리 밑에 베는 폭신한 물건이에요.",
    syllables: ["베", "개"], onsetKey: "베", partnerIds: ["f-bed-ibul"] },
  { id: "f-bed-dalbit", word: "달빛", role: "distinctive", pos: "명사",
    gloss: "밤에 달에서 내려오는 부드러운 빛이에요.",
    syllables: ["달", "빛"], onsetKey: "달", partnerIds: ["f-bed-changga"], branch: 1 },
  { id: "f-bed-changga", word: "창가", role: "distinctive", pos: "명사",
    gloss: "창문 바로 옆 자리예요.",
    syllables: ["창", "가"], onsetKey: "창", partnerIds: ["f-bed-changteul"], branch: 1 },
  { id: "f-bed-sowon", word: "소원", role: "distinctive", pos: "명사",
    gloss: "이루어지기를 바라는 마음속 바람이에요.",
    syllables: ["소", "원"], onsetKey: "소", partnerIds: ["f-bed-byeolbit"], branch: 0 },
  { id: "f-bed-byeolbit", word: "별빛", role: "distinctive", pos: "명사",
    gloss: "밤하늘 별에서 오는 작고 반짝이는 빛이에요.",
    syllables: ["별", "빛"], onsetKey: "별", partnerIds: ["f-bed-sowon"], branch: 0 },
  { id: "f-bed-donggeurake", word: "동그랗게", role: "distinctive", pos: "부사",
    gloss: "둥근 모양이 되게라는 뜻이에요.",
    syllables: ["동", "그", "랗", "게"], onsetKey: "동", partnerIds: ["f-bed-ibul"], branch: 0 },
  { id: "f-bed-dukkeoun", word: "두꺼운", role: "distinctive", pos: "형용사",
    gloss: "얇지 않고 두께가 많이 나가는 거예요.",
    syllables: ["두", "꺼", "운"], onsetKey: "두", partnerIds: ["f-bed-ibul"], branch: 0 },
  { id: "f-bed-nunkkeopul", word: "눈꺼풀", role: "distinctive", pos: "명사",
    gloss: "눈을 덮었다 열었다 하는 얇은 살이에요.",
    syllables: ["눈", "꺼", "풀"], onsetKey: "눈", partnerIds: ["f-bed-geulssi"], branch: 1 },
  { id: "f-bed-byeolnara", word: "별나라", role: "distinctive", pos: "명사",
    gloss: "별들이 사는 하늘 나라예요.",
    syllables: ["별", "나", "라"], onsetKey: "별", partnerIds: ["f-bed-pyeonji"], branch: 1 },
  { id: "f-bed-pyeonji", word: "편지", role: "distinctive", pos: "명사",
    gloss: "하고 싶은 말을 적어 보내는 글이에요.",
    syllables: ["편", "지"], onsetKey: "편", partnerIds: ["f-bed-geulssi"], branch: 1 },
  { id: "f-bed-geulssi", word: "글씨", role: "distinctive", pos: "명사",
    gloss: "손으로 쓴 글자예요.",
    syllables: ["글", "씨"], onsetKey: "글", partnerIds: ["f-bed-pyeonji"], branch: 1 },
  { id: "f-bed-bamhaneul", word: "밤하늘", role: "distinctive", pos: "명사",
    gloss: "해가 지고 어두워진 뒤의 하늘이에요.",
    syllables: ["밤", "하", "늘"], onsetKey: "밤", partnerIds: ["f-bed-dalbit"], branch: 1 },
  { id: "f-bed-dongsie", word: "동시에", role: "distinctive", pos: "부사",
    gloss: "같은 때에 함께라는 뜻이에요.",
    syllables: ["동", "시", "에"], onsetKey: "동", partnerIds: ["f-bed-ibul"], branch: 1 },
];

// ── friendship / 놀이터 (시드 0) ─────────────────────────────────────────
const FRD_PLAYGROUND: WordEntry[] = [
  { id: "d-play-songmaeum", word: "속마음", role: "distinctive", pos: "명사",
    gloss: "겉으로 말하지 않고 안에 숨겨 둔 진짜 마음이에요.",
    syllables: ["속", "마", "음"], onsetKey: "속", partnerIds: ["d-play-jogon"] },
  { id: "d-play-ssingssing", word: "씽씽", role: "distinctive", pos: "의태어",
    gloss: "아주 빠르고 시원하게 달리거나 지나가는 모습이에요.",
    syllables: ["씽", "씽"], onsetKey: "씽", partnerIds: ["d-play-mikkeureomteul"], branch: 1 },
  { id: "d-play-mikkeureomteul", word: "미끄럼틀", role: "distinctive", pos: "명사",
    gloss: "높은 데서 미끄러져 내려오는 놀이 기구예요.",
    syllables: ["미", "끄", "럼", "틀"], onsetKey: "미", partnerIds: ["d-play-ssingssing"] },
  { id: "d-play-moraebat", word: "모래밭", role: "distinctive", pos: "명사",
    gloss: "모래가 넓게 깔린 곳이에요.",
    syllables: ["모", "래", "밭"], onsetKey: "모", partnerIds: ["d-play-mikkeureomteul"] },
  { id: "d-play-siso", word: "시소", role: "distinctive", pos: "명사",
    gloss: "긴 판 양쪽에 앉아 번갈아 오르내리는 놀이 기구예요.",
    syllables: ["시", "소"], onsetKey: "시", partnerIds: ["d-play-jogon"] },
  { id: "d-play-jogon", word: "조곤조곤", role: "distinctive", pos: "부사",
    gloss: "목소리를 낮추고 차분하게 이야기하는 모습이에요.",
    syllables: ["조", "곤", "조", "곤"], onsetKey: "조", partnerIds: ["d-play-songmaeum"], branch: 0 },
  { id: "d-play-saekkison", word: "새끼손가락", role: "distinctive", pos: "명사",
    gloss: "다섯 손가락 가운데 가장 작고 바깥쪽에 있는 손가락이에요.",
    syllables: ["새", "끼", "손", "가", "락"], onsetKey: "새", partnerIds: ["d-play-songmaeum"], branch: 0 },
  { id: "d-play-jeonggeuljim", word: "정글짐", role: "distinctive", pos: "명사",
    gloss: "쇠 봉을 얼기설기 엮어 오르내리는 놀이 기구예요.",
    syllables: ["정", "글", "짐"], onsetKey: "정", partnerIds: ["d-play-siso"], branch: 0 },
  { id: "d-play-kkakkung", word: "까꿍", role: "distinctive", pos: "의태어",
    gloss: "얼굴을 가렸다가 짠 하고 보이며 하는 말이에요.",
    syllables: ["까", "꿍"], onsetKey: "까", partnerIds: ["d-play-moksori"], branch: 1 },
  { id: "d-play-moksori", word: "목소리", role: "distinctive", pos: "명사",
    gloss: "사람이 말하거나 노래할 때 나는 소리예요.",
    syllables: ["목", "소", "리"], onsetKey: "목", partnerIds: ["d-play-songmaeum"], branch: 1 },
];

// ── friendship / 나무 아지트 (시드 1) ────────────────────────────────────
const FRD_HIDEOUT: WordEntry[] = [
  { id: "d-hide-jogae", word: "조개껍데기", role: "distinctive", pos: "명사",
    gloss: "조개를 감싸고 있던 단단한 겉껍질이에요.",
    syllables: ["조", "개", "껍", "데", "기"], onsetKey: "조", partnerIds: ["d-hide-sadari"] },
  { id: "d-hide-baljaguk", word: "발자국", role: "distinctive", pos: "명사",
    gloss: "발로 밟고 지나간 자리에 남은 자국이에요.",
    syllables: ["발", "자", "국"], onsetKey: "발", partnerIds: ["d-hide-sadari"] },
  { id: "d-hide-sadari", word: "사다리", role: "distinctive", pos: "명사",
    gloss: "높은 곳에 오르내리려고 발을 딛는 칸이 있는 물건이에요.",
    syllables: ["사", "다", "리"], onsetKey: "사", partnerIds: ["d-hide-ajiteu"] },
  { id: "d-hide-ajiteu", word: "아지트", role: "distinctive", pos: "명사",
    gloss: "친구끼리만 아는 비밀 기지예요.",
    syllables: ["아", "지", "트"], onsetKey: "아", partnerIds: ["d-hide-gitbal"] },
  { id: "d-hide-daramjwi", word: "다람쥐", role: "distinctive", pos: "명사",
    gloss: "볼에 먹이를 넣고 나무를 잘 타는 작은 동물이에요.",
    syllables: ["다", "람", "쥐"], onsetKey: "다", partnerIds: ["d-hide-namutip"] },
  { id: "d-hide-namutip", word: "나뭇잎", role: "distinctive", pos: "명사",
    gloss: "나무에 달린 잎이에요.",
    syllables: ["나", "뭇", "잎"], onsetKey: "나", partnerIds: ["d-hide-daramjwi"], branch: 1 },
  { id: "d-hide-gitbal", word: "깃발", role: "distinctive", pos: "명사",
    gloss: "막대에 매달아 바람에 날리는 천이에요.",
    syllables: ["깃", "발"], onsetKey: "깃", partnerIds: ["d-hide-ajiteu"] },
  { id: "d-hide-peolleok", word: "펄럭펄럭", role: "distinctive", pos: "의태어",
    gloss: "깃발이나 천이 바람에 자꾸 크게 나부끼는 모습이에요.",
    syllables: ["펄", "럭", "펄", "럭"], onsetKey: "펄", partnerIds: ["d-hide-gitbal"], branch: 0 },
  { id: "d-hide-moraeseong", word: "모래성", role: "distinctive", pos: "명사",
    gloss: "모래를 쌓아 만든 성이에요.",
    syllables: ["모", "래", "성"], onsetKey: "모", partnerIds: ["d-hide-badatga"], branch: 0 },
  { id: "d-hide-badatga", word: "바닷가", role: "distinctive", pos: "명사",
    gloss: "바닷물이 닿는 땅의 가장자리예요.",
    syllables: ["바", "닷", "가"], onsetKey: "바", partnerIds: ["d-hide-mulgeopum"], branch: 0 },
  { id: "d-hide-mulgeopum", word: "물거품", role: "distinctive", pos: "명사",
    gloss: "물에 생기는 작고 하얀 거품이에요.",
    syllables: ["물", "거", "품"], onsetKey: "물", partnerIds: ["d-hide-moraeseong"], branch: 0 },
  { id: "d-hide-sareureuk", word: "사르륵", role: "distinctive", pos: "의태어",
    gloss: "가벼운 것이 스치며 조용히 지나가는 소리예요.",
    syllables: ["사", "르", "륵"], onsetKey: "사", partnerIds: ["d-hide-namutip"], branch: 1 },
  { id: "d-hide-binkan", word: "빈칸", role: "distinctive", pos: "명사",
    gloss: "아직 아무것도 안 쓴 빈 자리예요.",
    syllables: ["빈", "칸"], onsetKey: "빈", partnerIds: ["d-hide-jogae"], branch: 1 },
  { id: "d-hide-useumsori", word: "웃음소리", role: "distinctive", pos: "명사",
    gloss: "웃을 때 나는 소리예요.",
    syllables: ["웃", "음", "소", "리"], onsetKey: "웃", partnerIds: ["d-hide-ajiteu"], branch: 1 },
];

// ── friendship / 잔디 운동장 (시드 2) ────────────────────────────────────
const FRD_FIELD: WordEntry[] = [
  { id: "d-field-jandibat", word: "잔디밭", role: "distinctive", pos: "명사",
    gloss: "잔디가 넓게 깔려 있는 땅이에요.",
    syllables: ["잔", "디", "밭"], onsetKey: "잔", partnerIds: ["d-field-undongjang"] },
  { id: "d-field-muljulgi", word: "물줄기", role: "distinctive", pos: "명사",
    gloss: "한 줄로 뻗어 나가며 흐르는 물이에요.",
    syllables: ["물", "줄", "기"], onsetKey: "물", partnerIds: ["d-field-seupeuringkeulleo"] },
  { id: "d-field-undongjang", word: "운동장", role: "distinctive", pos: "명사",
    gloss: "뛰어놀거나 운동하라고 넓게 만든 땅이에요.",
    syllables: ["운", "동", "장"], onsetKey: "운", partnerIds: ["d-field-jandibat"] },
  { id: "d-field-seupeuringkeulleo", word: "스프링클러", role: "distinctive", pos: "명사",
    gloss: "물을 빙글 돌리며 뿌리는 물뿌리개예요.",
    syllables: ["스", "프", "링", "클", "러"], onsetKey: "스", partnerIds: ["d-field-muljulgi"] },
  { id: "d-field-ungseong", word: "웅성웅성", role: "distinctive", pos: "의태어",
    gloss: "여러 사람이 낮게 떠드는 소리예요.",
    syllables: ["웅", "성", "웅", "성"], onsetKey: "웅", partnerIds: ["d-field-dalssak"], branch: 0 },
  { id: "d-field-siwonhage", word: "시원하게", role: "distinctive", pos: "부사",
    gloss: "막힌 데 없이 탁 트이고 거침없이라는 뜻이에요.",
    syllables: ["시", "원", "하", "게"], onsetKey: "시", partnerIds: ["d-field-dalssak"], branch: 0 },
  { id: "d-field-dalssak", word: "달싹달싹", role: "distinctive", pos: "의태어",
    gloss: "입술이나 몸이 가볍게 자꾸 움직이는 모습이에요.",
    syllables: ["달", "싹", "달", "싹"], onsetKey: "달", partnerIds: ["d-field-ungseong"], branch: 0 },
  { id: "d-field-sobok", word: "소복하게", role: "distinctive", pos: "부사",
    gloss: "위로 도톰하게 쌓여 수북한 모습이에요.",
    syllables: ["소", "복", "하", "게"], onsetKey: "소", partnerIds: ["d-field-baguni"], branch: 1 },
  { id: "d-field-golgoru", word: "골고루", role: "distinctive", pos: "부사",
    gloss: "어느 한쪽에 치우치지 않고 모두에게 똑같이라는 뜻이에요.",
    syllables: ["골", "고", "루"], onsetKey: "골", partnerIds: ["d-field-gansik"], branch: 1 },
  { id: "d-field-baguni", word: "바구니", role: "distinctive", pos: "명사",
    gloss: "물건을 담아 들고 다니는 엮어 만든 그릇이에요.",
    syllables: ["바", "구", "니"], onsetKey: "바", partnerIds: ["d-field-gansik"], branch: 1 },
  { id: "d-field-ureureu", word: "우르르", role: "distinctive", pos: "의태어",
    gloss: "여럿이 한꺼번에 몰려가는 모습이에요.",
    syllables: ["우", "르", "르"], onsetKey: "우", partnerIds: ["d-field-baguni"], branch: 1 },
  { id: "d-field-gansik", word: "간식", role: "distinctive", pos: "명사",
    gloss: "밥과 밥 사이에 조금 먹는 음식이에요.",
    syllables: ["간", "식"], onsetKey: "간", partnerIds: ["d-field-baguni"], branch: 1 },
];

// ── friendship / 소풍 언덕 (시드 3) ──────────────────────────────────────
const FRD_PICNIC: WordEntry[] = [
  { id: "d-picnic-dudungsil", word: "두둥실", role: "distinctive", pos: "의태어",
    gloss: "가볍게 떠올라 천천히 떠 있는 모습이에요.",
    syllables: ["두", "둥", "실"], onsetKey: "두", partnerIds: ["d-picnic-pungseon"] },
  { id: "d-picnic-dotjari", word: "돗자리", role: "distinctive", pos: "명사",
    gloss: "바닥에 펴고 앉으라고 짜서 만든 깔개예요.",
    syllables: ["돗", "자", "리"], onsetKey: "돗", partnerIds: ["d-picnic-dosirak"] },
  { id: "d-picnic-dosirak", word: "도시락", role: "distinctive", pos: "명사",
    gloss: "밖에서 먹으려고 그릇에 싸 온 밥이에요.",
    syllables: ["도", "시", "락"], onsetKey: "도", partnerIds: ["d-picnic-dotjari"], branch: 1 },
  { id: "d-picnic-pungseon", word: "풍선", role: "distinctive", pos: "명사",
    gloss: "공기를 넣어 부풀린 얇은 고무 주머니예요.",
    syllables: ["풍", "선"], onsetKey: "풍", partnerIds: ["d-picnic-dudungsil"], branch: 0 },
  { id: "d-picnic-bombaram", word: "봄바람", role: "distinctive", pos: "명사",
    gloss: "봄에 부는 따뜻하고 부드러운 바람이에요.",
    syllables: ["봄", "바", "람"], onsetKey: "봄", partnerIds: ["d-picnic-pungseon"] },
  { id: "d-picnic-namutgaji", word: "나뭇가지", role: "distinctive", pos: "명사",
    gloss: "나무의 줄기에서 갈라져 뻗어 나온 부분이에요.",
    syllables: ["나", "뭇", "가", "지"], onsetKey: "나", partnerIds: ["d-picnic-ujikkeun"], branch: 0 },
  { id: "d-picnic-hwadeuljjak", word: "화들짝", role: "distinctive", pos: "부사",
    gloss: "갑자기 크게 놀라는 모습이에요.",
    syllables: ["화", "들", "짝"], onsetKey: "화", partnerIds: ["d-picnic-ujikkeun"], branch: 0 },
  { id: "d-picnic-ujikkeun", word: "우지끈", role: "distinctive", pos: "의태어",
    gloss: "나뭇가지처럼 단단한 것이 부러질 때 나는 소리예요.",
    syllables: ["우", "지", "끈"], onsetKey: "우", partnerIds: ["d-picnic-namutgaji"], branch: 0 },
  { id: "d-picnic-nalgae", word: "날개", role: "distinctive", pos: "명사",
    gloss: "새가 하늘을 날 때 펼치는 몸의 부분이에요.",
    syllables: ["날", "개"], onsetKey: "날", partnerIds: ["d-picnic-ireumpyo"], branch: 0 },
  { id: "d-picnic-ireumpyo", word: "이름표", role: "distinctive", pos: "명사",
    gloss: "이름을 적어 붙이는 작은 표예요.",
    syllables: ["이", "름", "표"], onsetKey: "이", partnerIds: ["d-picnic-yakgabang"], branch: 1 },
  { id: "d-picnic-yakgabang", word: "약가방", role: "distinctive", pos: "명사",
    gloss: "약과 붕대를 넣어 다니는 작은 가방이에요.",
    syllables: ["약", "가", "방"], onsetKey: "약", partnerIds: ["d-picnic-ireumpyo"], branch: 1 },
  { id: "d-picnic-pulip", word: "풀잎", role: "distinctive", pos: "명사",
    gloss: "풀의 잎이에요.",
    syllables: ["풀", "잎"], onsetKey: "풀", partnerIds: ["d-picnic-gyaut"], branch: 1 },
  { id: "d-picnic-gyaut", word: "갸웃", role: "distinctive", pos: "의태어",
    gloss: "궁금해서 고개를 살짝 기울이는 모습이에요.",
    syllables: ["갸", "웃"], onsetKey: "갸", partnerIds: ["d-picnic-pulip"], branch: 1 },
];

// ── growth / 도서관 (시드 0) ─────────────────────────────────────────────
const GRW_LIBRARY: WordEntry[] = [
  { id: "g-lib-ppigeudeok", word: "삐그덕삐그덕", role: "distinctive", pos: "의태어",
    gloss: "낡은 바퀴나 문이 움직일 때 자꾸 나는 거친 소리예요.",
    syllables: ["삐", "그", "덕", "삐", "그", "덕"], onsetKey: "삐", partnerIds: ["g-lib-chaeksure"], branch: 0 },
  { id: "g-lib-iyagichaek", word: "이야기책", role: "distinctive", pos: "명사",
    gloss: "누군가 지어낸 이야기를 담아 놓은 책이에요.",
    syllables: ["이", "야", "기", "책"], onsetKey: "이", partnerIds: ["g-lib-chaekkkoji"] },
  { id: "g-lib-chaeksure", word: "책수레", role: "distinctive", pos: "명사",
    gloss: "책을 잔뜩 싣고 밀고 다니는 바퀴 달린 수레예요.",
    syllables: ["책", "수", "레"], onsetKey: "책", partnerIds: ["g-lib-ppigeudeok"] },
  { id: "g-lib-chaekkkoji", word: "책꽂이", role: "distinctive", pos: "명사",
    gloss: "책을 세워서 꽂아 두는 칸이에요.",
    syllables: ["책", "꽂", "이"], onsetKey: "책", partnerIds: ["g-lib-iyagichaek"] },
  { id: "g-lib-saehayan", word: "새하얀", role: "distinctive", pos: "형용사",
    gloss: "티 하나 없이 아주 흰 모습이에요.",
    syllables: ["새", "하", "얀"], onsetKey: "새", partnerIds: ["g-lib-ppaekppaek"], branch: 1 },
  { id: "g-lib-gilmok", word: "길목", role: "distinctive", pos: "명사",
    gloss: "지나가려면 꼭 거쳐야 하는 길의 중요한 자리예요.",
    syllables: ["길", "목"], onsetKey: "길", partnerIds: ["g-lib-chaeksure"], branch: 0 },
  { id: "g-lib-meomchit", word: "멈칫", role: "distinctive", pos: "의태어",
    gloss: "하던 것을 갑자기 잠깐 멈추는 모습이에요.",
    syllables: ["멈", "칫"], onsetKey: "멈", partnerIds: ["g-lib-ppaekppaek"], branch: 1 },
  { id: "g-lib-ppaekppaek", word: "빽빽", role: "distinctive", pos: "의태어",
    gloss: "사이가 거의 없이 촘촘하게 들어선 모습이에요.",
    syllables: ["빽", "빽"], onsetKey: "빽", partnerIds: ["g-lib-ppigeudeok"], branch: 0 },
];

// ── growth / 작은 무대 (시드 1) ──────────────────────────────────────────
const GRW_STAGE: WordEntry[] = [
  { id: "g-stage-nunbusin", word: "눈부신", role: "distinctive", pos: "형용사",
    gloss: "빛이 너무 세서 똑바로 보기 어려운 모습이에요.",
    syllables: ["눈", "부", "신"], onsetKey: "눈", partnerIds: ["g-stage-gwangaekseok"] },
  { id: "g-stage-gwangaekseok", word: "관객석", role: "distinctive", pos: "명사",
    gloss: "공연을 보러 온 사람들이 앉는 자리예요.",
    syllables: ["관", "객", "석"], onsetKey: "관", partnerIds: ["g-stage-jjakjjakjjak"] },
  { id: "g-stage-jjakjjakjjak", word: "짝짝짝", role: "distinctive", pos: "의태어",
    gloss: "손뼉을 잇달아 칠 때 나는 소리예요.",
    syllables: ["짝", "짝", "짝"], onsetKey: "짝", partnerIds: ["g-stage-seureureuk"] },
  { id: "g-stage-seureureuk", word: "스르륵", role: "distinctive", pos: "의태어",
    gloss: "천이나 문이 소리 없이 부드럽게 미끄러지는 모습이에요.",
    syllables: ["스", "르", "륵"], onsetKey: "스", partnerIds: ["g-stage-sojeol"] },
  { id: "g-stage-sojeol", word: "소절", role: "distinctive", pos: "명사",
    gloss: "노래를 나눈 짧은 한 도막이에요.",
    syllables: ["소", "절"], onsetKey: "소", partnerIds: ["g-stage-bakja"], branch: 0 },
  { id: "g-stage-bakja", word: "박자", role: "distinctive", pos: "명사",
    gloss: "음악이 일정하게 되풀이하는 소리의 걸음이에요.",
    syllables: ["박", "자"], onsetKey: "박", partnerIds: ["g-stage-sojeol"] },
];

// ── growth / 미술 교실 (시드 2) ──────────────────────────────────────────
const GRW_ARTROOM: WordEntry[] = [
  { id: "g-art-jureureuk", word: "주르륵", role: "distinctive", pos: "의태어",
    gloss: "물 같은 것이 한꺼번에 흘러내리는 모습이에요.",
    syllables: ["주", "르", "륵"], onsetKey: "주", partnerIds: ["g-art-dohwaji"] },
  { id: "g-art-dohwaji", word: "도화지", role: "distinctive", pos: "명사",
    gloss: "그림을 그리라고 만든 도톰하고 흰 종이예요.",
    syllables: ["도", "화", "지"], onsetKey: "도", partnerIds: ["g-art-butkkeut"] },
  { id: "g-art-mulgam", word: "물감", role: "distinctive", pos: "명사",
    gloss: "물에 풀어서 색을 칠하는 재료예요.",
    syllables: ["물", "감"], onsetKey: "물", partnerIds: ["g-art-dohwaji"], branch: 1 },
  { id: "g-art-mallanghan", word: "말랑한", role: "distinctive", pos: "형용사",
    gloss: "누르면 쏙 들어갔다가 도로 올라오는 느낌이에요.",
    syllables: ["말", "랑", "한"], onsetKey: "말", partnerIds: ["g-art-chalheuk"], branch: 0 },
  { id: "g-art-geunsahan", word: "근사한", role: "distinctive", pos: "형용사",
    gloss: "보기에 아주 멋지고 그럴듯한 모습이에요.",
    syllables: ["근", "사", "한"], onsetKey: "근", partnerIds: ["g-art-dohwaji"], branch: 1 },
  { id: "g-art-paldari", word: "팔다리", role: "distinctive", pos: "명사",
    gloss: "두 팔과 두 다리를 함께 이르는 말이에요.",
    syllables: ["팔", "다", "리"], onsetKey: "팔", partnerIds: ["g-art-chalheuk"], branch: 0 },
  { id: "g-art-chalheuk", word: "찰흙", role: "distinctive", pos: "명사",
    gloss: "물기가 있어 잘 뭉쳐지는 차진 흙이에요.",
    syllables: ["찰", "흙"], onsetKey: "찰", partnerIds: ["g-art-mallanghan"], branch: 0 },
  { id: "g-art-butkkeut", word: "붓끝", role: "distinctive", pos: "명사",
    gloss: "붓에서 물감이 묻는 뾰족한 끝부분이에요.",
    syllables: ["붓", "끝"], onsetKey: "붓", partnerIds: ["g-art-dohwaji"], branch: 1 },
  { id: "g-art-seonban", word: "선반", role: "distinctive", pos: "명사",
    gloss: "물건을 얹어 두려고 벽에 매어 놓은 널빤지예요.",
    syllables: ["선", "반"], onsetKey: "선", partnerIds: ["g-art-chalheuk"] },
];

// ── growth / 자전거 동산 (시드 3) ────────────────────────────────────────
const GRW_BIKEHILL: WordEntry[] = [
  { id: "g-bike-ultung", word: "울퉁불퉁", role: "distinctive", pos: "부사",
    gloss: "바닥이 고르지 않고 여기저기 튀어나온 모습이에요.",
    syllables: ["울", "퉁", "불", "퉁"], onsetKey: "울", partnerIds: ["g-bike-jagalbat"], branch: 0 },
  { id: "g-bike-hwicheong", word: "휘청휘청", role: "distinctive", pos: "의태어",
    gloss: "중심을 못 잡고 이리저리 자꾸 기우는 모습이에요.",
    syllables: ["휘", "청", "휘", "청"], onsetKey: "휘", partnerIds: ["g-bike-anjang"], branch: 0 },
  { id: "g-bike-ttallang", word: "딸랑딸랑", role: "distinctive", pos: "의태어",
    gloss: "작은 방울이나 종이 흔들릴 때 나는 소리예요.",
    syllables: ["딸", "랑", "딸", "랑"], onsetKey: "딸", partnerIds: ["g-bike-dubal"] },
  { id: "g-bike-dubal", word: "두발자전거", role: "distinctive", pos: "명사",
    gloss: "보조 바퀴 없이 바퀴 두 개로만 타는 자전거예요.",
    syllables: ["두", "발", "자", "전", "거"], onsetKey: "두", partnerIds: ["g-bike-anjang"] },
  { id: "g-bike-jagalbat", word: "자갈밭", role: "distinctive", pos: "명사",
    gloss: "작고 둥근 돌이 잔뜩 깔린 땅이에요.",
    syllables: ["자", "갈", "밭"], onsetKey: "자", partnerIds: ["g-bike-ultung"] },
  { id: "g-bike-oreumak", word: "오르막", role: "distinctive", pos: "명사",
    gloss: "위로 올라가게 비스듬히 놓인 길이에요.",
    syllables: ["오", "르", "막"], onsetKey: "오", partnerIds: ["g-bike-eondeokgil"] },
  { id: "g-bike-eondeokgil", word: "언덕길", role: "distinctive", pos: "명사",
    gloss: "언덕을 따라 오르내리는 길이에요.",
    syllables: ["언", "덕", "길"], onsetKey: "언", partnerIds: ["g-bike-oreumak"] },
  { id: "g-bike-anjang", word: "안장", role: "distinctive", pos: "명사",
    gloss: "자전거나 말 위에 앉으라고 얹어 놓은 자리예요.",
    syllables: ["안", "장"], onsetKey: "안", partnerIds: ["g-bike-dubal"] },
];

/**
 * 여러 책에 걸쳐 나오는 **정서·태도 낱말.** 옛 「범용 풀」의 생존자다.
 *
 * 예전엔 별도 칸에서 무조건 2개를 뽑았다 — 그래서 그 책에 없는 말이 실렸다. 지금은
 * 아래 `DISTINCTIVE`에서 **그 낱말이 실제로 나오는 배경만** `sh()`로 집어 간다.
 * 여러 배경에 같은 id가 들어가는 것은 의도한 것이다(그림·TTS를 하나로 공유한다).
 */
const SHARED: WordEntry[] = [
  { id: "u-kungkwang", word: "쿵쾅쿵쾅", role: "distinctive", pos: "의태어",
    gloss: "가슴이 크게 뛰거나 무거운 것이 울리는 소리예요.",
    syllables: ["쿵", "쾅", "쿵", "쾅"], onsetKey: "쿵", partnerIds: ["u-dugeun"] },
  { id: "u-dugeun", word: "두근두근", role: "distinctive", pos: "의태어",
    gloss: "설레거나 떨려서 가슴이 빠르게 뛰는 모습이에요.",
    syllables: ["두", "근", "두", "근"], onsetKey: "두", partnerIds: ["u-ssikssik"] },
  { id: "u-ssikssik", word: "씩씩하게", role: "distinctive", pos: "부사",
    gloss: "겁내지 않고 힘차게 하는 모습이에요.",
    syllables: ["씩", "씩", "하", "게"], onsetKey: "씩", partnerIds: ["u-salmyeosi"] },
  { id: "u-salmyeosi", word: "살며시", role: "distinctive", pos: "부사",
    gloss: "남이 모르게 아주 부드럽고 조용히 하는 모습이에요.",
    syllables: ["살", "며", "시"], onsetKey: "살", partnerIds: ["u-ppudeus"] },
  { id: "u-ppudeus", word: "뿌듯하게", role: "distinctive", pos: "부사",
    gloss: "마음이 가득 차서 기분이 좋은 모습이에요.",
    syllables: ["뿌", "듯", "하", "게"], onsetKey: "뿌", partnerIds: ["u-jumeok"] },
  { id: "u-jumeok", word: "고마워", role: "distinctive", pos: "감탄사",
    gloss: "도와준 마음이 반가울 때 하는 인사예요.",
    syllables: ["고", "마", "워"], onsetKey: "고", partnerIds: ["u-bulkkeun"] },
  { id: "u-bulkkeun", word: "해냈다", role: "distinctive", pos: "동사",
    gloss: "끝까지 애써서 마침내 이룬 거예요.",
    syllables: ["해", "냈", "다"], onsetKey: "해", partnerIds: ["u-banjjak"] },
  { id: "u-banjjak", word: "반짝반짝", role: "distinctive", pos: "의태어",
    gloss: "빛이 자꾸 났다 사라졌다 하며 빛나는 모습이에요.",
    syllables: ["반", "짝", "반", "짝"], onsetKey: "반", partnerIds: ["u-dahaeng"] },
  { id: "u-dahaeng", word: "하나씩", role: "distinctive", pos: "부사",
    gloss: "한 번에 하나만 차례차례 하는 모습이에요.",
    syllables: ["하", "나", "씩"], onsetKey: "하", partnerIds: ["u-deundeun"] },
  { id: "u-deundeun", word: "다행이야", role: "distinctive", pos: "감탄사",
    gloss: "걱정하던 일이 잘 풀려 마음이 놓일 때 하는 말이에요.",
    syllables: ["다", "행", "이", "야"], onsetKey: "다", partnerIds: ["u-kungkwang"] },
];

const SHARED_BY_ID = new Map(SHARED.map((w) => [w.id, w] as const));

/**
 * 공유 낱말을 배경 풀에 꽂는다. `branch`를 주면 **그 분기 책에만** 나온다.
 * 없는 id를 부르면 조용히 빠지지 않고 **터진다** — 조용히 빠지면 그 배경이 낱말
 * 하나 모자란 채로 렌더되고, 그게 부록에선 «5개 중 4개»가 아니라 화면 구멍이다.
 */
function sh(id: string, branch?: 0 | 1): WordEntry {
  const base = SHARED_BY_ID.get(id);
  if (!base) throw new Error(`appendix: 없는 공유 낱말 ${id}`);
  return branch === undefined ? base : { ...base, branch };
}

const DISTINCTIVE: Record<string, WordEntry[]> = {
  // ⚠️ 배경 문자열은 `PALETTES.<theme>.backgrounds`와 글자까지 같아야 한다("큰 나무"의 공백 포함).
  "nature/시냇가": [
    ...NATURE_STREAM,
    sh("u-kungkwang"), sh("u-dugeun", 0), sh("u-salmyeosi", 0), sh("u-jumeok"), sh("u-banjjak"), sh("u-dahaeng", 1), sh("u-deundeun", 1),
  ],
  "nature/꽃밭": [
    ...NATURE_FLOWERS,
    sh("u-kungkwang", 1), sh("u-dugeun"), sh("u-ssikssik", 1), sh("u-salmyeosi", 1), sh("u-jumeok", 0), sh("u-dahaeng", 1), sh("u-deundeun", 1),
  ],
  "nature/큰 나무": [
    ...NATURE_BIGTREE,
    sh("u-ssikssik"), sh("u-salmyeosi", 1), sh("u-jumeok", 0),
  ],
  "nature/단풍 언덕": [
    ...NATURE_AUTUMN,
    sh("u-ssikssik", 1), sh("u-jumeok", 1), sh("u-dahaeng", 0),
  ],
  "adventure/숲속 산책길": [
    ...ADV_FOREST,
    sh("u-kungkwang", 0), sh("u-dugeun", 0), sh("u-jumeok", 0), sh("u-banjjak", 0), sh("u-deundeun"),
  ],
  "adventure/시냇가": [
    ...ADV_STREAM,
    sh("u-ssikssik", 0), sh("u-dahaeng", 1),
  ],
  "adventure/초록 언덕": [
    ...ADV_HILL,
    sh("u-kungkwang", 0), sh("u-dugeun", 0), sh("u-jumeok", 1),
  ],
  "adventure/깜깜 동굴": [
    ...ADV_CAVE,
    sh("u-jumeok", 1), sh("u-banjjak", 0), sh("u-deundeun", 1),
  ],
  "magic/마법 숲": [
    ...MAGIC_FOREST,
    sh("u-kungkwang", 0), sh("u-ssikssik", 0), sh("u-salmyeosi", 0), sh("u-jumeok"), sh("u-banjjak", 0),
  ],
  "magic/마법사 탑": [
    ...MAGIC_TOWER,
    sh("u-salmyeosi", 0), sh("u-jumeok"), sh("u-banjjak", 1), sh("u-dahaeng", 0),
  ],
  "magic/반짝 연못": [
    ...MAGIC_POND,
    sh("u-kungkwang", 0), sh("u-salmyeosi", 1), sh("u-banjjak", 0),
  ],
  "magic/하늘 사탕성": [
    ...MAGIC_CASTLE,
    sh("u-kungkwang", 1), sh("u-jumeok", 0), sh("u-banjjak", 1), sh("u-dahaeng"),
  ],
  "family/거실 소파": [
    ...FAM_SOFA,
    sh("u-bulkkeun"),
  ],
  "family/고소한 부엌": [
    ...FAM_KITCHEN,
    sh("u-bulkkeun"), sh("u-banjjak", 0),
  ],
  "family/마당 그네": [
    ...FAM_YARD,
    sh("u-salmyeosi", 0), sh("u-bulkkeun"),
  ],
  "family/포근한 침대": [
    ...FAM_BED,
    sh("u-salmyeosi", 0), sh("u-bulkkeun"),
  ],
  "friendship/놀이터": [
    ...FRD_PLAYGROUND,
    sh("u-kungkwang", 0), sh("u-salmyeosi"), sh("u-jumeok"), sh("u-deundeun", 0),
  ],
  "friendship/나무 아지트": [
    ...FRD_HIDEOUT,
    sh("u-jumeok", 0), sh("u-dahaeng", 1),
  ],
  "friendship/잔디 운동장": [
    ...FRD_FIELD,
    sh("u-jumeok", 1), sh("u-dahaeng", 1),
  ],
  "friendship/소풍 언덕": [
    ...FRD_PICNIC,
    sh("u-kungkwang", 0), sh("u-ssikssik", 0), sh("u-salmyeosi"), sh("u-jumeok", 1), sh("u-bulkkeun", 0), sh("u-banjjak", 1), sh("u-deundeun", 0),
  ],
  "growth/도서관": [
    ...GRW_LIBRARY,
    sh("u-salmyeosi", 1), sh("u-bulkkeun"), sh("u-dahaeng"),
  ],
  "growth/작은 무대": [
    ...GRW_STAGE,
    sh("u-kungkwang", 0), sh("u-dugeun", 0), sh("u-salmyeosi", 0), sh("u-bulkkeun"), sh("u-banjjak"), sh("u-dahaeng"),
  ],
  "growth/미술 교실": [
    ...GRW_ARTROOM,
    sh("u-salmyeosi", 1), sh("u-ppudeus"), sh("u-jumeok"), sh("u-bulkkeun"), sh("u-banjjak", 1),
  ],
  "growth/자전거 동산": [
    ...GRW_BIKEHILL,
    sh("u-ssikssik", 1), sh("u-salmyeosi", 0), sh("u-ppudeus", 0), sh("u-jumeok"), sh("u-bulkkeun"),
  ],
};

/**
 * 그 배경의 고유어 풀. `branch`를 주면 **그 분기가 실제로 받는 책의 낱말만** 낸다
 * — 분기 꼬리표가 붙은 표제어는 자기 분기에서만 나온다(WordEntry.branch 주석 참조).
 * 생략하면 저작 전량(양 분기 합집합)을 낸다 — 검수·통계용.
 */
export function distinctiveWordsFor(
  theme: string,
  background: string,
  branch?: 0 | 1,
): WordEntry[] {
  const pool = DISTINCTIVE[`${theme}/${background}`] ?? [];
  if (branch === undefined) return pool;
  return pool.filter((w) => w.branch === undefined || w.branch === branch);
}

/**
 * 그 테마의 배경 목록 — **사전 키에서 직접 뽑는다.**
 * `PALETTES`를 다시 적으면 두 곳이 어긋나는 순간 QA가 없는 배경을 고르게 된다.
 */
export function appendixBackgroundsFor(theme: string): string[] {
  const prefix = `${theme}/`;
  return Object.keys(DISTINCTIVE)
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length));
}

/** 저작이 끝난 테마 목록 — 사전이 진실이다. */
export function appendixThemes(): string[] {
  return [...new Set(Object.keys(DISTINCTIVE).map((k) => k.split("/")[0]))];
}

/**
 * 사전의 모든 표제어 — **id로 중복을 없앤다.** 공유 낱말은 여러 배경 풀에 같은 id로
 * 들어가므로, 없애지 않으면 «id 중복» 무결성 검사가 자기 설계를 결함으로 신고한다.
 */
export function allWordEntries(): WordEntry[] {
  const seen = new Map<string, WordEntry>();
  for (const e of Object.values(DISTINCTIVE).flat()) if (!seen.has(e.id)) seen.set(e.id, e);
  return [...seen.values()];
}

/** 정서·태도 낱말 전량 — TTS 씨딩·검수가 «몇 개를 구워야 하나»를 여기서 센다. */
export function sharedWordEntries(): WordEntry[] {
  return SHARED;
}
