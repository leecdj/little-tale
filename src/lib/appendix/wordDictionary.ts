import type { WordEntry } from "./appendixTypes.ts";

/**
 * 부록 단어 사전 — **저작물**.
 *
 * 키가 `${theme}/${background}`인 이유: 런타임에 오는 것은 `factPack`이고
 * 거기에 배경이 그대로 실린다(`companionBook.ts:359` `keyLocations: [state.background]`).
 * 그리고 시드 ↔ 배경이 1:1이라 이 키 하나로 시드가 특정된다.
 *
 * ⚠️ 분기 A·B는 **같은 배경을 공유**한다 → 같은 10개 풀에서 3개씩 뽑는다.
 *    겹침을 줄이는 것은 선택기의 몫이다(`selectAppendixWords`).
 *
 * 저작 규칙(스펙 §3.4 · `voice-bible.md`):
 *  - gloss는 **한 문장 · 존댓말** · 그 낱말보다 쉬운 말로만.
 *  - **대시(—) 금지 · 문어체(사뿐히·살포시류) 금지.**
 *  - 낱말 자신을 뜻풀이에 쓰지 않는다.
 *  - 표제어는 **그 책 산문에 실제로 나오는 형태**여야 한다(테스트가 강제).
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
    syllables: ["네", "잎", "클", "로", "버"], onsetKey: "네", partnerIds: ["n-stream-pulsup"] },
  { id: "n-stream-aseul", word: "아슬아슬", role: "distinctive", pos: "의태어",
    gloss: "떨어질 듯 말 듯 위태로워 보이는 모습이에요.",
    syllables: ["아", "슬", "아", "슬"], onsetKey: "아", partnerIds: ["n-stream-dungji"] },
  { id: "n-stream-dungji", word: "둥지", role: "distinctive", pos: "명사",
    gloss: "새가 알을 낳고 새끼를 기르려고 만든 집이에요.",
    syllables: ["둥", "지"], onsetKey: "둥", partnerIds: ["n-stream-aseul"] },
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
    syllables: ["풀", "숲"], onsetKey: "풀", partnerIds: ["n-stream-clover"] },
];

// ── nature / 꽃밭 (시드 1) ────────────────────────────────────────────────
const NATURE_FLOWERS: WordEntry[] = [
  { id: "n-flower-sallang", word: "살랑살랑", role: "distinctive", pos: "의태어",
    gloss: "바람이 부드럽게 자꾸 부는 모습이에요.",
    syllables: ["살", "랑", "살", "랑"], onsetKey: "살", partnerIds: ["n-flower-kkothyanggi"] },
  { id: "n-flower-kkothyanggi", word: "꽃향기", role: "distinctive", pos: "명사",
    gloss: "꽃에서 나는 좋은 냄새예요.",
    syllables: ["꽃", "향", "기"], onsetKey: "꽃", partnerIds: ["n-flower-sallang"] },
  { id: "n-flower-kkambak", word: "깜빡깜빡", role: "distinctive", pos: "의태어",
    gloss: "불빛이 켜졌다 꺼졌다 하는 모습이에요.",
    syllables: ["깜", "빡", "깜", "빡"], onsetKey: "깜", partnerIds: ["n-flower-banditbul"] },
  { id: "n-flower-holssi", word: "홀씨", role: "distinctive", pos: "명사",
    gloss: "바람을 타고 멀리 날아가는 아주 작은 씨앗이에요.",
    syllables: ["홀", "씨"], onsetKey: "홀", partnerIds: ["n-flower-pallang"] },
  { id: "n-flower-pallang", word: "팔랑팔랑", role: "distinctive", pos: "의태어",
    gloss: "가벼운 것이 바람에 나부끼며 나는 모습이에요.",
    syllables: ["팔", "랑", "팔", "랑"], onsetKey: "팔", partnerIds: ["n-flower-holssi"] },
  { id: "n-flower-domuji", word: "도무지", role: "distinctive", pos: "부사",
    gloss: "아무리 애를 써도 전혀 안 될 때 쓰는 말이에요.",
    syllables: ["도", "무", "지"], onsetKey: "도", partnerIds: ["n-flower-kkotip"] },
  { id: "n-flower-seureureu", word: "스르르", role: "distinctive", pos: "의태어",
    gloss: "소리 없이 부드럽게 풀리거나 열리는 모습이에요.",
    syllables: ["스", "르", "르"], onsetKey: "스", partnerIds: ["n-flower-kkotip"] },
  { id: "n-flower-banditbul", word: "반딧불이", role: "distinctive", pos: "명사",
    gloss: "밤에 꽁무니에서 빛을 내며 나는 작은 벌레예요.",
    syllables: ["반", "딧", "불", "이"], onsetKey: "반", partnerIds: ["n-flower-kkambak"] },
  { id: "n-flower-eoseureum", word: "어스름", role: "distinctive", pos: "명사",
    gloss: "해가 지고 조금 어두워지기 시작한 때예요.",
    syllables: ["어", "스", "름"], onsetKey: "어", partnerIds: ["n-flower-banditbul"] },
  { id: "n-flower-kkotip", word: "꽃잎", role: "distinctive", pos: "명사",
    gloss: "꽃에서 색깔이 예쁘게 펼쳐지는 얇은 부분이에요.",
    syllables: ["꽃", "잎"], onsetKey: "꽃", partnerIds: ["n-flower-kkothyanggi"] },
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
    syllables: ["사", "각", "사", "각"], onsetKey: "사", partnerIds: ["n-tree-basarak"] },
  { id: "n-tree-namuppuri", word: "나무뿌리", role: "distinctive", pos: "명사",
    gloss: "나무를 땅에 붙잡아 주고 물을 빨아들이는 부분이에요.",
    syllables: ["나", "무", "뿌", "리"], onsetKey: "나", partnerIds: ["n-tree-ipsagwi"] },
  { id: "n-tree-kkomul", word: "꼬물꼬물", role: "distinctive", pos: "의태어",
    gloss: "작은 것이 느리게 자꾸 움직이는 모습이에요.",
    syllables: ["꼬", "물", "꼬", "물"], onsetKey: "꼬", partnerIds: ["n-tree-hooljjeok"] },
  { id: "n-tree-hooljjeok", word: "훌쩍훌쩍", role: "distinctive", pos: "의태어",
    gloss: "코를 들이마시며 조용히 우는 모습이에요.",
    syllables: ["훌", "쩍", "훌", "쩍"], onsetKey: "훌", partnerIds: ["n-tree-kkomul"] },
  { id: "n-tree-dotori", word: "도토리", role: "distinctive", pos: "명사",
    gloss: "참나무에서 떨어지는 작고 단단한 열매예요.",
    syllables: ["도", "토", "리"], onsetKey: "도", partnerIds: ["n-tree-namuppuri"] },
  { id: "n-tree-ipsagwi", word: "잎사귀", role: "distinctive", pos: "명사",
    gloss: "나무나 풀에 달린 잎 한 장 한 장을 가리켜요.",
    syllables: ["잎", "사", "귀"], onsetKey: "잎", partnerIds: ["n-tree-danpungip"] },
];

// ── nature / 단풍 언덕 (시드 3) ───────────────────────────────────────────
const NATURE_AUTUMN: WordEntry[] = [
  { id: "n-hill-subuki", word: "수북이", role: "distinctive", pos: "부사",
    gloss: "쌓인 것이 높고 많은 모습이에요.",
    syllables: ["수", "북", "이"], onsetKey: "수", partnerIds: ["n-hill-deomi"] },
  { id: "n-hill-jjogeuryeo", word: "쪼그려", role: "distinctive", pos: "동사",
    gloss: "무릎을 굽혀 몸을 작게 앉는 거예요.",
    syllables: ["쪼", "그", "려"], onsetKey: "쪼", partnerIds: ["n-hill-goseumdochi"] },
  { id: "n-hill-goseumdochi", word: "고슴도치", role: "distinctive", pos: "명사",
    gloss: "등에 뾰족한 가시가 잔뜩 난 작은 동물이에요.",
    syllables: ["고", "슴", "도", "치"], onsetKey: "고", partnerIds: ["n-hill-jjogeuryeo"] },
  { id: "n-hill-ungdeongi", word: "웅덩이", role: "distinctive", pos: "명사",
    gloss: "땅이 움푹 파여서 물이나 잎이 고이는 곳이에요.",
    syllables: ["웅", "덩", "이"], onsetKey: "웅", partnerIds: ["n-hill-kkokdaegi"] },
  { id: "n-hill-kkokdaegi", word: "꼭대기", role: "distinctive", pos: "명사",
    gloss: "가장 높은 데를 말해요.",
    syllables: ["꼭", "대", "기"], onsetKey: "꼭", partnerIds: ["n-hill-ungdeongi"] },
  { id: "n-hill-hwanggeumbit", word: "황금빛", role: "distinctive", pos: "명사",
    gloss: "금처럼 누렇게 반짝이는 빛깔이에요.",
    syllables: ["황", "금", "빛"], onsetKey: "황", partnerIds: ["n-hill-jjallang"] },
  { id: "n-hill-jjallang", word: "짤랑짤랑", role: "distinctive", pos: "의태어",
    gloss: "작고 단단한 것이 부딪혀 맑게 울리는 소리예요.",
    syllables: ["짤", "랑", "짤", "랑"], onsetKey: "짤", partnerIds: ["n-hill-hwanggeumbit"] },
  { id: "n-hill-eontteut", word: "언뜻언뜻", role: "distinctive", pos: "의태어",
    gloss: "잠깐씩 보였다 안 보였다 하는 모습이에요.",
    syllables: ["언", "뜻", "언", "뜻"], onsetKey: "언", partnerIds: ["n-hill-goseumdochi"] },
  { id: "n-hill-banjjagineun", word: "반짝이는", role: "distinctive", pos: "형용사",
    gloss: "빛이 나서 눈에 띄는 모습이에요.",
    syllables: ["반", "짝", "이", "는"], onsetKey: "반", partnerIds: ["n-hill-hwanggeumbit"] },
  { id: "n-hill-deomi", word: "낙엽 더미", role: "distinctive", pos: "명사",
    gloss: "떨어진 잎이 한곳에 잔뜩 쌓인 거예요.",
    syllables: ["낙", "엽", " ", "더", "미"], onsetKey: "낙", partnerIds: ["n-hill-subuki"] },
];


// ── adventure / 숲속 산책길 (시드 0) ─────────────────────────────────────
const ADV_FOREST: WordEntry[] = [
  { id: "a-forest-joyakdol", word: "조약돌", role: "distinctive", pos: "명사",
    gloss: "물가에 있는 작고 동글동글한 돌이에요.",
    syllables: ["조", "약", "돌"], onsetKey: "조", partnerIds: ["a-forest-sanchaekgil"] },
  { id: "a-forest-sanchaekgil", word: "산책길", role: "distinctive", pos: "명사",
    gloss: "천천히 걸어 다니라고 난 길이에요.",
    syllables: ["산", "책", "길"], onsetKey: "산", partnerIds: ["a-forest-balgeoreum"] },
  { id: "a-forest-balgeoreum", word: "발걸음", role: "distinctive", pos: "명사",
    gloss: "걸을 때 발을 옮기는 하나하나를 말해요.",
    syllables: ["발", "걸", "음"], onsetKey: "발", partnerIds: ["a-forest-sanchaekgil"] },
  { id: "a-forest-poksin", word: "폭신한", role: "distinctive", pos: "형용사",
    gloss: "눌렀을 때 부드럽게 들어가는 느낌이에요.",
    syllables: ["폭", "신", "한"], onsetKey: "폭", partnerIds: ["a-forest-keodaran"] },
  { id: "a-forest-keodaran", word: "커다란", role: "distinctive", pos: "형용사",
    gloss: "아주 큰 것을 가리켜요.",
    syllables: ["커", "다", "란"], onsetKey: "커", partnerIds: ["a-forest-poksin"] },
  { id: "a-forest-doran", word: "도란도란", role: "distinctive", pos: "의태어",
    gloss: "여럿이 정답게 낮은 소리로 이야기하는 모습이에요.",
    syllables: ["도", "란", "도", "란"], onsetKey: "도", partnerIds: ["a-forest-iyagi"] },
  { id: "a-forest-iyagi", word: "이야기", role: "distinctive", pos: "명사",
    gloss: "겪은 일이나 지어낸 일을 말로 들려주는 거예요.",
    syllables: ["이", "야", "기"], onsetKey: "이", partnerIds: ["a-forest-doran"] },
  { id: "a-forest-tokkine", word: "토끼네", role: "distinctive", pos: "명사",
    gloss: "토끼가 사는 집이나 토끼네 식구를 말해요.",
    syllables: ["토", "끼", "네"], onsetKey: "토", partnerIds: ["a-forest-dagagan"] },
  { id: "a-forest-dagagan", word: "다가간", role: "distinctive", pos: "동사",
    gloss: "가까이 걸어서 간 거예요.",
    syllables: ["다", "가", "간"], onsetKey: "다", partnerIds: ["a-forest-tokkine"] },
  { id: "a-forest-banjjagi", word: "반짝이", role: "distinctive", pos: "명사",
    gloss: "빛을 받아 반짝 빛나는 작은 것이에요.",
    syllables: ["반", "짝", "이"], onsetKey: "반", partnerIds: ["a-forest-joyakdol"] },
];

// ── adventure / 시냇가 (시드 1) ──────────────────────────────────────────
const ADV_STREAM: WordEntry[] = [
  { id: "a-stream-mujigae", word: "무지개", role: "distinctive", pos: "명사",
    gloss: "비 온 뒤 하늘에 뜨는 일곱 빛깔 다리예요.",
    syllables: ["무", "지", "개"], onsetKey: "무", partnerIds: ["a-stream-mulbora"] },
  { id: "a-stream-mulbora", word: "물보라", role: "distinctive", pos: "명사",
    gloss: "물이 부딪쳐 안개처럼 흩어지는 거예요.",
    syllables: ["물", "보", "라"], onsetKey: "물", partnerIds: ["a-stream-mujigae"] },
  { id: "a-stream-mulnori", word: "물놀이", role: "distinctive", pos: "명사",
    gloss: "물에서 첨벙거리며 노는 거예요.",
    syllables: ["물", "놀", "이"], onsetKey: "물", partnerIds: ["a-stream-mulgogi"] },
  { id: "a-stream-mulgogi", word: "물고기", role: "distinctive", pos: "명사",
    gloss: "물속에서 지느러미로 헤엄치는 동물이에요.",
    syllables: ["물", "고", "기"], onsetKey: "물", partnerIds: ["a-stream-mulnori"] },
  { id: "a-stream-namutip", word: "나뭇잎", role: "distinctive", pos: "명사",
    gloss: "나무에 달린 잎이에요.",
    syllables: ["나", "뭇", "잎"], onsetKey: "나", partnerIds: ["a-stream-sinaetga"] },
  { id: "a-stream-sinaetga", word: "시냇가", role: "distinctive", pos: "명사",
    gloss: "작은 물줄기가 흐르는 곳 옆이에요.",
    syllables: ["시", "냇", "가"], onsetKey: "시", partnerIds: ["a-stream-namutip"] },
  { id: "a-stream-jangnan", word: "장난꾸러기", role: "distinctive", pos: "명사",
    gloss: "장난을 아주 좋아하는 아이를 말해요.",
    syllables: ["장", "난", "꾸", "러", "기"], onsetKey: "장", partnerIds: ["a-stream-mulnori"] },
  { id: "a-stream-kwaaa", word: "콰아아", role: "distinctive", pos: "의태어",
    gloss: "물이 세차게 쏟아질 때 나는 소리예요.",
    syllables: ["콰", "아", "아"], onsetKey: "콰", partnerIds: ["a-stream-mulbora"] },
  { id: "a-stream-usumsori", word: "웃음소리", role: "distinctive", pos: "명사",
    gloss: "웃을 때 나는 소리예요.",
    syllables: ["웃", "음", "소", "리"], onsetKey: "웃", partnerIds: ["a-stream-jangnan"] },
  { id: "a-stream-ikkeureo", word: "이끌어", role: "distinctive", pos: "동사",
    gloss: "앞에서 데리고 가는 거예요.",
    syllables: ["이", "끌", "어"], onsetKey: "이", partnerIds: ["a-stream-sinaetga"] },
];

// ── adventure / 초록 언덕 (시드 2) ───────────────────────────────────────
const ADV_HILL: WordEntry[] = [
  { id: "a-hill-mindeulle", word: "민들레", role: "distinctive", pos: "명사",
    gloss: "노란 꽃이 지면 하얀 홀씨가 되는 풀이에요.",
    syllables: ["민", "들", "레"], onsetKey: "민", partnerIds: ["a-hill-saehayake"] },
  { id: "a-hill-saehayake", word: "새하얗게", role: "distinctive", pos: "부사",
    gloss: "아주 하얗게 보이는 모습이에요.",
    syllables: ["새", "하", "얗", "게"], onsetKey: "새", partnerIds: ["a-hill-mindeulle"] },
  { id: "a-hill-gasinamu", word: "가시나무", role: "distinctive", pos: "명사",
    gloss: "줄기에 뾰족한 가시가 난 나무예요.",
    syllables: ["가", "시", "나", "무"], onsetKey: "가", partnerIds: ["a-hill-budeureoun"] },
  { id: "a-hill-budeureoun", word: "부드러운", role: "distinctive", pos: "형용사",
    gloss: "만지면 거칠지 않고 매끈한 느낌이에요.",
    syllables: ["부", "드", "러", "운"], onsetKey: "부", partnerIds: ["a-hill-gasinamu"] },
  { id: "a-hill-ganjireowo", word: "간지러워", role: "distinctive", pos: "형용사",
    gloss: "살갗이 근질근질해서 웃음이 나는 느낌이에요.",
    syllables: ["간", "지", "러", "워"], onsetKey: "간", partnerIds: ["a-hill-jaechaegi"] },
  { id: "a-hill-jaechaegi", word: "재채기", role: "distinctive", pos: "명사",
    gloss: "코가 간질거려 갑자기 에취 하고 나오는 거예요.",
    syllables: ["재", "채", "기"], onsetKey: "재", partnerIds: ["a-hill-ganjireowo"] },
  { id: "a-hill-jogakdeul", word: "조각들", role: "distinctive", pos: "명사",
    gloss: "하나였던 것이 나뉜 작은 부분들이에요.",
    syllables: ["조", "각", "들"], onsetKey: "조", partnerIds: ["a-hill-majimak"] },
  { id: "a-hill-majimak", word: "마지막", role: "distinctive", pos: "명사",
    gloss: "맨 끝을 말해요.",
    syllables: ["마", "지", "막"], onsetKey: "마", partnerIds: ["a-hill-jogakdeul"] },
  { id: "a-hill-hwiiing", word: "휘이잉", role: "distinctive", pos: "의태어",
    gloss: "바람이 길게 지나갈 때 나는 소리예요.",
    syllables: ["휘", "이", "잉"], onsetKey: "휘", partnerIds: ["a-hill-dallideon"] },
  { id: "a-hill-dallideon", word: "달리던", role: "distinctive", pos: "동사",
    gloss: "빠르게 뛰어가고 있던 거예요.",
    syllables: ["달", "리", "던"], onsetKey: "달", partnerIds: ["a-hill-hwiiing"] },
];

// ── adventure / 깜깜 동굴 (시드 3) ───────────────────────────────────────
const ADV_CAVE: WordEntry[] = [
  { id: "a-cave-meari", word: "메아리", role: "distinctive", pos: "명사",
    gloss: "소리가 부딪쳐 되돌아오는 거예요.",
    syllables: ["메", "아", "리"], onsetKey: "메", partnerIds: ["a-cave-banjjakdol"] },
  { id: "a-cave-banjjakdol", word: "반짝돌", role: "distinctive", pos: "명사",
    gloss: "빛을 받으면 반짝 빛나는 돌이에요.",
    syllables: ["반", "짝", "돌"], onsetKey: "반", partnerIds: ["a-cave-meari"] },
  { id: "a-cave-eoreun", word: "어른어른", role: "distinctive", pos: "의태어",
    gloss: "빛이나 그림자가 흔들리며 보였다 안 보였다 하는 모습이에요.",
    syllables: ["어", "른", "어", "른"], onsetKey: "어", partnerIds: ["a-cave-mulbangul"] },
  { id: "a-cave-mulbangul", word: "물방울", role: "distinctive", pos: "명사",
    gloss: "동그랗게 맺힌 아주 작은 물이에요.",
    syllables: ["물", "방", "울"], onsetKey: "물", partnerIds: ["a-cave-eoreun"] },
  { id: "a-cave-degul", word: "데굴데굴", role: "distinctive", pos: "의태어",
    gloss: "동그란 것이 계속 굴러가는 모습이에요.",
    syllables: ["데", "굴", "데", "굴"], onsetKey: "데", partnerIds: ["a-cave-mulbangul"] },
  { id: "a-cave-deureoseon", word: "들어선", role: "distinctive", pos: "동사",
    gloss: "안으로 발을 들여놓은 거예요.",
    syllables: ["들", "어", "선"], onsetKey: "들", partnerIds: ["a-cave-meari"] },
  { id: "a-cave-geuryeojyeo", word: "그려져", role: "distinctive", pos: "동사",
    gloss: "그림이 되어 나타난 거예요.",
    syllables: ["그", "려", "져"], onsetKey: "그", partnerIds: ["a-cave-banjjakdol"] },
  { id: "a-cave-nunbusige", word: "눈부시게", role: "distinctive", pos: "부사",
    gloss: "빛이 너무 밝아 눈을 못 뜰 만큼이에요.",
    syllables: ["눈", "부", "시", "게"], onsetKey: "눈", partnerIds: ["a-cave-banjjakdol"] },
  { id: "a-cave-chajanael", word: "찾아낼", role: "distinctive", pos: "동사",
    gloss: "숨어 있는 것을 끝내 찾는 거예요.",
    syllables: ["찾", "아", "낼"], onsetKey: "찾", partnerIds: ["a-cave-mueonga"] },
  { id: "a-cave-mueonga", word: "무언가", role: "distinctive", pos: "명사",
    gloss: "무엇인지 아직 모르는 것을 가리켜요.",
    syllables: ["무", "언", "가"], onsetKey: "무", partnerIds: ["a-cave-chajanael"] },
];

const DISTINCTIVE: Record<string, WordEntry[]> = {
  // ⚠️ 배경 문자열은 `PALETTES.nature.backgrounds`와 글자까지 같아야 한다("큰 나무"의 공백 포함).
  "nature/시냇가": NATURE_STREAM,
  "nature/꽃밭": NATURE_FLOWERS,
  "nature/큰 나무": NATURE_BIGTREE,
  "nature/단풍 언덕": NATURE_AUTUMN,
  "adventure/숲속 산책길": ADV_FOREST,
  "adventure/시냇가": ADV_STREAM,
  "adventure/초록 언덕": ADV_HILL,
  "adventure/깜깜 동굴": ADV_CAVE,
};

/**
 * 테마를 가리지 않는 교육용 Tier 2 풀.
 * 여러 책에 반복돼도 좋다 — 목적이 소유감이 아니라 학습이고, 반복 노출은 어휘에 유리하다.
 * 다만 **그 책에도 실제로 나와야** "내 책 낱말"이라는 주장이 참이 된다(테스트가 강제).
 */
const UNIVERSAL: WordEntry[] = [
  { id: "u-kungkwang", word: "쿵쾅쿵쾅", role: "universal", pos: "의태어",
    gloss: "가슴이 크게 뛰거나 무거운 것이 울리는 소리예요.",
    syllables: ["쿵", "쾅", "쿵", "쾅"], onsetKey: "쿵", partnerIds: ["u-dugeun"] },
  { id: "u-dugeun", word: "두근두근", role: "universal", pos: "의태어",
    gloss: "설레거나 떨려서 가슴이 빠르게 뛰는 모습이에요.",
    syllables: ["두", "근", "두", "근"], onsetKey: "두", partnerIds: ["u-ssikssik"] },
  { id: "u-ssikssik", word: "씩씩하게", role: "universal", pos: "부사",
    gloss: "겁내지 않고 힘차게 하는 모습이에요.",
    syllables: ["씩", "씩", "하", "게"], onsetKey: "씩", partnerIds: ["u-salmyeosi"] },
  { id: "u-salmyeosi", word: "살며시", role: "universal", pos: "부사",
    gloss: "남이 모르게 아주 부드럽고 조용히 하는 모습이에요.",
    syllables: ["살", "며", "시"], onsetKey: "살", partnerIds: ["u-ppudeus"] },
  { id: "u-ppudeus", word: "뿌듯하게", role: "universal", pos: "부사",
    gloss: "마음이 가득 차서 기분이 좋은 모습이에요.",
    syllables: ["뿌", "듯", "하", "게"], onsetKey: "뿌", partnerIds: ["u-jumeok"] },
  { id: "u-jumeok", word: "고마워", role: "universal", pos: "감탄사",
    gloss: "도와준 마음이 반가울 때 하는 인사예요.",
    syllables: ["고", "마", "워"], onsetKey: "고", partnerIds: ["u-bulkkeun"] },
  { id: "u-bulkkeun", word: "해냈다", role: "universal", pos: "동사",
    gloss: "끝까지 애써서 마침내 이룬 거예요.",
    syllables: ["해", "냈", "다"], onsetKey: "해", partnerIds: ["u-banjjak"] },
  { id: "u-banjjak", word: "반짝반짝", role: "universal", pos: "의태어",
    gloss: "빛이 자꾸 났다 사라졌다 하며 빛나는 모습이에요.",
    syllables: ["반", "짝", "반", "짝"], onsetKey: "반", partnerIds: ["u-dahaeng"] },
  { id: "u-dahaeng", word: "하나씩", role: "universal", pos: "부사",
    gloss: "한 번에 하나만 차례차례 하는 모습이에요.",
    syllables: ["하", "나", "씩"], onsetKey: "하", partnerIds: ["u-deundeun"] },
  { id: "u-deundeun", word: "다행이야", role: "universal", pos: "감탄사",
    gloss: "걱정하던 일이 잘 풀려 마음이 놓일 때 하는 말이에요.",
    syllables: ["다", "행", "이", "야"], onsetKey: "다", partnerIds: ["u-kungkwang"] },
];

export function distinctiveWordsFor(theme: string, background: string): WordEntry[] {
  return DISTINCTIVE[`${theme}/${background}`] ?? [];
}

export function universalWords(): WordEntry[] {
  return UNIVERSAL;
}

export function allWordEntries(): WordEntry[] {
  return [...Object.values(DISTINCTIVE).flat(), ...UNIVERSAL];
}
