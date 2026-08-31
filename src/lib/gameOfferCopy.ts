/**
 * gameOfferCopy.ts — 게임 앞 한마디 (ADR-0042 결정 1-A → **슬롯별 24줄로 재판정**, 편집장 2026-08-29).
 *
 * Q5 카드를 탭하면 답이 확정되고 companion이 이 한 줄을 말한 뒤 [게임하기][건너뛰기]가 뜬다.
 *
 * ## 왜 한 줄에서 스물네 줄이 됐나
 * 공통 1줄("좋아! 그럼 지금 진짜로 같이 해 볼까?")은 **아이가 고른 카드를 하자고 약속**하는데,
 * 카드 48장 중 9장은 게임에서 그 동작을 할 수 없다 — «🎵 랄랄라~ 노래하자!» 뒤에 열리는 건
 * 노래가 아니라 메아리 길찾기다(편집장 지적 2026-08-28). 어긋남은 슬롯이 아니라 **카드 단위**로
 * 갈려서(7슬롯 중 5곳은 A만 맞고 B가 어긋남) 슬롯마다 한 줄을 써도 «카드가 말한 그것»을 약속하는
 * 한 절반은 계속 거짓말이 된다.
 * 그래서 한마디는 카드가 아니라 **그 슬롯의 걸림돌**을 부른다 — 어느 카드를 골랐든 참말이 된다.
 *
 * ## 계약 (`gameOfferCopy.test.ts`가 지킨다)
 * - **키는 `GAME_SLOTS`와 전수 일치.** 슬롯을 추가하면서 줄을 잊으면 테스트가 잡는다.
 * - **30자 안 · 물음표/느낌표 종결.** 낭독이 길어지면 [게임하기] 버튼이 그만큼 늦게 뜬다
 *   (ADR-0042 §9 실측 = 한마디 뒤 4.0s). 현행 평균 27자로 옛 1줄(21자)과 같은 호흡대.
 * - **그 슬롯의 위기·질문 버블을 3어절 이상 그대로 되풀이하지 않는다**(ADR-0016 원칙 1).
 *   ⚠️ 옛 게이트는 팔레트 전 테마의 `crisis:`에서 뽑은 266개를 **전역 금칙어**로 썼다. 한 줄일
 *   때는 맞는 자였지만(한 문장이 스물네 세계를 다 건드리면 안 되니까), 슬롯별로 나뉜 지금은
 *   «낙엽»·«동굴»을 부르는 것 자체를 막아 이 설계와 정면으로 부딪친다. 지켜야 할 것은 남의 테마
 *   단어 금지가 아니라 **자기 슬롯의 사건을 다시 서술하지 않기**다.
 * - **아이가 방금 말한 카드 문구를 되풀이하지 않는다** — 아이 말풍선이 바로 위에 있다.
 * - **"게임"은 버튼의 말이지 친구의 말이 아니다.**
 *
 * ## 왜 여기지 gameSlots가 아닌가
 * `gameSlots.ts`는 "서사는 챗이 전담한다(ADR-0016) — 슬롯은 배치·스킨·변형 파라미터만"을
 * 스스로 못박고 있다. 대사를 그 표에 넣으면 그 계약이 깨진다.
 */

/**
 * 슬롯 키(`${theme}.${seed}`) → 그 슬롯의 한마디. 편집장 저작(2026-08-29 회신).
 * 주석의 질문은 이 한마디 **직전**에 아이가 들은 ③질문 버블이다 — 되풀이 판정의 기준.
 */
export const GAME_OFFER_LINES: Readonly<Record<string, string>> = {

  // ── 모험 ──
  /** 피하기 · 어떻게 나오지? */
  "adventure.0": "좋아, 그럼 진짜로 같이 낙엽 더미를 넘어 볼까?",
  /** 반짝이 팡 · 물고기들을 어떻게 지나가지? */
  "adventure.1": "좋아, 그럼 진짜로 같이 물고기들을 지나가 볼까?",
  /** 반짝이 팡 · 어떻게 지나가지? */
  "adventure.2": "좋아, 그럼 진짜로 같이 홀씨들을 지나가 볼까?",
  /** 메아리 길찾기 · 메아리를 울려 길을 찾아보자! 뭐라고 외칠까? */
  "adventure.3": "좋아, 그럼 진짜로 같이 메아리를 멀리 퍼뜨려 볼까?",

  // ── 마법 ──
  /** 빛 징검다리 · 버섯밭을 어떻게 지나갈까? */
  "magic.0": "좋아, 그럼 진짜로 같이 버섯밭을 지나가 볼까?",
  /** 미끄럼틀 · 어떻게 내려가지? */
  "magic.1": "좋아, 그럼 진짜로 같이 미끄럼틀을 내려가 볼까?",
  /** 반짝이 팡 · 무지개 방울을 어떻게 지나갈까? */
  "magic.2": "좋아, 그럼 진짜로 같이 무지개 방울을 지나가 볼까?",
  /** 피하기 · 젤리 길을 어떻게 지나가지? */
  "magic.3": "좋아, 그럼 진짜로 같이 젤리 길을 지나가 볼까?",

  // ── 가족 ──
  /** 빛 징검다리 · 미끄러운 거실을 어떻게 걷지? */
  "family.0": "좋아, 그럼 진짜로 같이 미끄러운 거실을 지나가 볼까?",
  /** 소풍 잡기 · 밀가루를 어떻게 치우지? */
  "family.1": "좋아, 그럼 진짜로 같이 밀가루를 치워 볼까?",
  /** 피하기 · 어떻게 하지? */
  "family.2": "좋아, 그럼 진짜로 같이 물줄기를 피해 볼까?",
  /** 반짝이 팡 · 어떻게 하지? */
  "family.3": "좋아, 그럼 진짜로 같이 흩날리는 깃털을 치워 볼까?",

  // ── 우정 ──
  /** 피하기 · 시소를 어떻게 지나갈까? */
  "friendship.0": "좋아, 그럼 진짜로 같이 시소를 폴짝 넘어 볼까?",
  /** 다람쥐 달래기 · 다람쥐 가족에게 어떻게 부탁할까? */
  "friendship.1": "좋아, 그럼 진짜로 같이 다람쥐를 달래 볼까?",
  /** 피하기 · 물줄기를 어떻게 지나갈까? */
  "friendship.2": "좋아, 그럼 진짜로 같이 물줄기를 지나가 볼까?",
  /** 소풍 잡기 · 물건들을 어떻게 잡을까? */
  "friendship.3": "좋아, 그럼 진짜로 같이 물건들을 잡아 볼까?",

  // ── 성장 ──
  /** 피하기 · 책상까지 어떻게 갈까? */
  "growth.0": "좋아, 그럼 진짜로 같이 책수레를 지나가 볼까?",
  /** 피하기 · 커튼을 어떻게 지나가지? */
  "growth.1": "좋아, 그럼 진짜로 같이 커튼을 지나가 볼까?",
  /** 빛 징검다리 · 물감 웅덩이를 어떻게 건널까? */
  "growth.2": "좋아, 그럼 진짜로 같이 물감 웅덩이를 건너 볼까?",
  /** 피하기 · 자갈밭을 어떻게 지나갈까? */
  "growth.3": "좋아, 그럼 진짜로 같이 자갈밭을 지나가 볼까?",

  // ── 자연 ──
  /** 빛 징검다리 · 진흙탕을 어떻게 지나가지? */
  "nature.0": "좋아, 그럼 진짜로 같이 진흙탕을 지나가 볼까?",
  /** 반짝이 팡 · 하얀 홀씨 구름을 어떻게 지나갈까? */
  "nature.1": "좋아, 그럼 진짜로 같이 홀씨 구름을 지나가 볼까?",
  /** 낙엽 모으기 · 무엇부터 해볼까? */
  "nature.2": "좋아, 그럼 진짜로 같이 낙엽을 쓱쓱 만져 볼까?",
  /** 낙엽 모으기 · 무엇을 해볼까? */
  "nature.3": "좋아, 그럼 진짜로 같이 낙엽을 쓱쓱 만져 볼까?",
};

/**
 * 슬롯이 없거나(플래그 OFF·미저작) 줄을 못 찾았을 때의 한 줄 — ADR-0042 원본 문구.
 * 정상 경로에서는 닿지 않는다(`gameSlotFor`가 슬롯을 준 뒤에만 한마디를 쓰고, 위 표는
 * 슬롯과 전수 일치한다). 조용히 빈 버블이 뜨는 것보다 낫기에 남긴다.
 */
export const GAME_OFFER_FALLBACK = "좋아! 그럼 지금 진짜로 같이 해 볼까?";

/**
 * [영어 챗 P5 · T23] 같은 스물네 슬롯의 영어 한마디.
 *
 * **번역이 아니라 같은 계약을 영어로 지킨 것**이다 — 부르는 것은 카드가 아니라 그 슬롯의
 * 걸림돌이고(어느 카드를 골랐든 참말), 「게임」이라는 낱말은 버튼의 말이라 여기 없다.
 *
 * ## 길이 상한을 다시 쟀다
 * 한국어 상한 30자는 **낭독 길이** 때문이다(한마디가 끝나야 [게임하기]가 뜬다 — ADR-0042 §9).
 * 글자 수는 언어마다 소리 길이가 달라서 그대로 못 쓴다. 한국어 평균 27자 ≈ 12음절인데
 * 영어로 같은 호흡을 담으면 **45~53자**다. 그래서 상한은 **55자**로 다시 세웠다 —
 * 자를 옮긴 게 아니라 **같은 소리 길이를 다른 언어에서 잰 값**이다.
 * ⚠️ 넘기면 낭독이 길어져 버튼이 늦게 뜬다. 늘리려면 실측부터.
 *
 * ## 🔴 «should we really»를 쓰지 않는다 (편집장 지적 2026-09-01)
 * 첫 판은 「좋아, 그럼 **진짜로** 같이 …해 볼까?」를 `Okay, should we really …?`로 옮겼다.
 * 낱말은 맞는데 **말이 하는 일이 반대**가 됐다 — 한국어 「진짜로」는 «말만 하지 말고 이제
 * 실제로 하자»는 신남인데, 영어 `should we really …?`는 **망설임·의심**으로 읽힌다
 * (「정말 그래도 될까?」). 이 한마디의 존재 이유가 정확히 «말에서 행동으로»(ADR-0042)인데
 * 그걸 뒤집은 것이다.
 * → `Ready? Let's … for real!`. `Ready?`가 「좋아, 그럼」의 전환을, `for real`이 「진짜로」를,
 *   `Let's`가 「같이」를 맡는다. 스물네 줄이 같은 틀인 것은 한국어와 같은 설계다(형식 반복 = 자산).
 */
export const GAME_OFFER_LINES_EN: Readonly<Record<string, string>> = {
  // ── adventure ──
  "adventure.0": "Ready? Let's climb over the leaf pile for real!",
  "adventure.1": "Ready? Let's swim past the fish for real!",
  "adventure.2": "Ready? Let's move past the flying seeds for real!",
  /** ⚠️ `echo`를 쓰지 않는다 — 초등 권장 어휘 밖이고, 예외를 늘리는 대신 아이가 아는 말로 적었다.
   *  게임이 «메아리»를 보여 주므로 낱말이 그 일을 안 해도 된다(ADR-0050의 사물 예외와 같은 논리). */
  "adventure.3": "Ready? Let's send our voice far away for real!",

  // ── magic ──
  "magic.0": "Ready? Let's cross the mushroom field for real!",
  "magic.1": "Ready? Let's slide all the way down for real!",
  "magic.2": "Ready? Let's move past the rainbow bubbles for real!",
  "magic.3": "Ready? Let's cross the jelly path for real!",

  // ── family ──
  "family.0": "Ready? Let's cross the slippery floor for real!",
  "family.1": "Ready? Let's clean up the flour for real!",
  "family.2": "Ready? Let's get past the water for real!",
  "family.3": "Ready? Let's clear the flying feathers for real!",

  // ── friendship ──
  "friendship.0": "Ready? Let's hop over the seesaw for real!",
  "friendship.1": "Ready? Let's calm the squirrel down for real!",
  "friendship.2": "Ready? Let's cross the water for real!",
  "friendship.3": "Ready? Let's catch the things for real!",

  // ── growth ──
  "growth.0": "Ready? Let's get past the book cart for real!",
  "growth.1": "Ready? Let's slip past the curtain for real!",
  "growth.2": "Ready? Let's cross the paint puddle for real!",
  "growth.3": "Ready? Let's walk past the small stones for real!",

  // ── nature ──
  "nature.0": "Ready? Let's cross the mud for real!",
  "nature.1": "Ready? Let's move past the seed cloud for real!",
  "nature.2": "Ready? Let's touch the leaves for real!",
  "nature.3": "Ready? Let's touch the leaves for real!",
};

/** 영어 폴백 — 한국어와 같은 자리(슬롯을 못 찾았을 때). */
export const GAME_OFFER_FALLBACK_EN = "Ready? Let's really do it together!";

/**
 * 그 슬롯의 한마디. 표에 없으면 폴백 — 호출부는 항상 문자열을 받는다.
 *
 * `language`는 **책 언어**다(step3에서 아이가 고른 것). 모르는 언어·`ko`·빈 값은 전부
 * 한국어로 떨어진다 — 이 자리는 렌더 직전이라 «없으면 조용히 한국어»가 유일하게 안전한 바닥이다.
 */
export function gameOfferTextFor(
  theme: string | undefined,
  seed: number | undefined,
  language?: string,
): string {
  const en = language === "en";
  const fallback = en ? GAME_OFFER_FALLBACK_EN : GAME_OFFER_FALLBACK;
  if (!theme || seed === undefined) return fallback;
  const table = en ? GAME_OFFER_LINES_EN : GAME_OFFER_LINES;
  return table[`${theme}.${seed}`] ?? fallback;
}
