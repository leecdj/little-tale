/**
 * 리틀테일이 어린 작가에게 보내는 편지 — 플립북 앞 면지(endpaper) 카피.
 *
 * 왜: 데스크탑에서 책을 펼치면 좌측 절반(약 790×800px)이 순백이었다. 실제 하드커버 책이라면
 * 그 자리는 **면지**이고, 출판사가 가장 공들이는 지면 중 하나다. 비어 있으니 "로딩 실패"로
 * 읽혔고, 하필 **결제를 결정하는 화면**이었다(2026-07-25 미감 감사 P·1).
 *
 * [T5 2026-07-30 전면 재작성 — CEO 확정 원문] 방향 전환: 책 내용 되짚기(시적) →
 * **테마별 인생 레슨 노트**(4~8세 눈높이). 설계 원칙:
 *  - 비유·추상어 금지 — 아이가 바로 머릿속에 장면을 떠올리는 문장만("처음 타는 자전거").
 *  - 구조: 공감(누구나 그래요) → 재정의 → 작은 실천 → 앞날의 구체 예시 → 마무리.
 *  - 책 줄거리 언급 금지. "이 책을 만든 날" 같은 만든-행위 앵커만 허용.
 *  - 문장별 줄바꿈 노트 형태로 렌더(가독성) — body는 줄 배열.
 *  - 이름·제목은 런타임 값. 하드코딩 금지.
 *
 * ⚠️ 이 카피는 브랜드 목소리라 **사람 검수가 최종 게이트**다 — 본문은 CEO 확정 원문
 * (2026-07-30, 원문 그대로·재저작 금지. 수정은 CEO 재승인 필요).
 */

export type LetterTheme =
  | "adventure" | "magic" | "friendship" | "family" | "growth" | "nature";

export interface AuthorLetter {
  /** "서아 작가님께" */
  greeting: string;
  /** 테마별 본문 — 문장별 줄. 렌더러는 줄 단위로 표시한다(노트 가독성). */
  body: readonly string[];
  /** 공통 맺음 */
  closing: string;
  /** 서명 */
  signature: string;
}

const BODY: Record<LetterTheme, readonly string[]> = {
  adventure: [
    "무서운 일은 누구나 무서워요.",
    "용감한 사람도 무서울 때가 있어요.",
    "하지만 무서워도 한 걸음 가 보면 돼요.",
    "앞으로 처음 해 보는 일이 많이 생길 거예요. 처음 타는 자전거, 처음 가는 학교.",
    "그때마다 이 책을 만든 날을 떠올려 보세요.",
    "한 걸음 가면, 또 다음 한 걸음을 갈 수 있어요.",
  ],
  magic: [
    "“이랬으면 좋겠다!” 하고 생각해 본 적 있나요?",
    "그 생각이 멋진 시작이 될 수 있어요.",
    "그러니 마음껏 상상해 보세요.",
    "앞으로 만들고 싶은 것도, 되고 싶은 것도 많아질 거예요.",
    "그때마다 먼저 마음속으로 그려 보세요.",
    "오늘 상상한 일이 언젠가는 진짜가 될 수도 있어요.",
  ],
  friendship: [
    "내 이야기만 하고 싶은 날이 있어요. 누구나 그래요.",
    "하지만 좋은 친구는 친구 이야기도 잘 들어줘요.",
    "친구가 말할 땐 끝까지 들어 보세요.",
    "앞으로 새로운 친구를 많이 만나게 될 거예요.",
    "먼저 들어주면 친구도 내 이야기를 들어줘요.",
    "그렇게 친구가 하나씩 생겨나요.",
  ],
  family: [
    "신나게 놀다 보면 멀리 가고 싶을 때가 있어요.",
    "멀리 다녀와도 괜찮아요. 집에는 가족이 기다리고 있어요.",
    "가족은 언제나 내 편이에요.",
    "앞으로 첫 소풍도 가고, 첫 캠프도 가게 될 거예요.",
    "씩씩하게 다녀오세요.",
    "집에 돌아오면 가족이 반갑게 맞아줄 거예요.",
  ],
  growth: [
    "처음에는 잘 안될 수 있어요. 누구나 그래요.",
    "한 번에 잘하는 사람은 없어요.",
    "안 될 땐 “못 해!” 대신 “아직!”이라고 말해 보세요.",
    "줄넘기도, 젓가락질도 연습하면 점점 잘하게 돼요.",
    "이 책을 만든 것처럼 조금씩 해 보세요.",
    "그러면 어느 날 “나도 할 수 있다!” 하고 웃게 될 거예요.",
  ],
  nature: [
    "빨리 뛰어다니면 못 보는 것들이 있어요.",
    "잠깐 멈추면 새소리도 들리고, 개미도 보여요.",
    "하루에 한 번만 천천히 둘러보세요.",
    "앞으로 예쁜 꽃도, 무지개도 많이 만나게 될 거예요.",
    "천천히 보면 새로운 것을 더 많이 찾을 수 있어요.",
    "오늘 본 것을 내일도 다시 찾아보세요.",
  ],
};

const CLOSING = "세상에 하나뿐인 이 책을 오래 아껴 주세요.";
const SIGNATURE = "리틀테일 드림";

/**
 * ── 영어판 (ADR-0052 5-B · **편집장 전수 승인 2026-09-03** — 39/39 「전부 좋습니다」) ──
 *
 * 🔴 **번역이 아니라 «같은 편지를 영어로 다시 쓴 것»이다.** 위 한국어는 CEO 확정 원문이라
 *    재저작 금지이고, 그래서 이쪽도 **한 줄씩 옮기지 않고 같은 설계로 다시 썼다** —
 *    머리말의 그 원칙 그대로: 비유·추상어 금지(아이가 바로 장면을 떠올리는 문장만),
 *    공감 → 재정의 → 작은 실천 → 앞날의 구체 예시 → 마무리, 책 줄거리 언급 금지.
 *
 * ⚠️ **이 문구는 사람 검수가 최종 게이트다** — 한국어와 같은 규칙이다.
 *    ⇒ 한국어와 **같은 취급**: 원문 그대로, 재저작 금지, 수정은 편집장 재승인 필요.
 *
 * 왜 필요했나: 영어 책을 실제로 띄웠더니 **영어 표지 옆에 한국어 편지**가 펼쳐져 있었다
 * (2026-09-03 실측). 게이트는 이 파일이 SCOPE 밖이라 초록이었다.
 */
const BODY_EN: Record<LetterTheme, readonly string[]> = {
  adventure: [
    "Everyone feels scared sometimes.",
    "Even brave people feel scared.",
    "But you can still take one step.",
    "You will try many new things. Your first bike ride, your first day at school.",
    "Each time, remember the day you made this book.",
    "Take one step, and you can take the next one too.",
  ],
  magic: [
    "Have you ever thought, “I wish it were like this!”?",
    "That thought can be a wonderful beginning.",
    "So go ahead and imagine all you want.",
    "There will be so many things you want to make, and want to be.",
    "Each time, picture it in your mind first.",
    "What you imagine today may come true one day.",
  ],
  friendship: [
    "Some days you only want to talk about yourself. Everyone feels that way.",
    "But a good friend listens to their friend too.",
    "When your friend is talking, listen all the way to the end.",
    "You will meet many new friends.",
    "If you listen first, your friend will listen to you too.",
    "That is how friends come, one by one.",
  ],
  family: [
    "When you are playing, sometimes you want to go far away.",
    "It is all right to go far. Your family is waiting at home.",
    "Your family is always on your side.",
    "You will go on your first picnic, and your first camping trip.",
    "Go bravely.",
    "When you come home, your family will be so happy to see you.",
  ],
  growth: [
    "At first it may not go well. Everyone starts that way.",
    "Nobody is good at something the very first time.",
    "When it does not work, try saying “not yet!” instead of “I can't!”",
    "Jumping rope and holding chopsticks get better with practice.",
    "Try a little at a time, just like you made this book.",
    "Then one day you will smile and say, “I can do it too!”",
  ],
  nature: [
    "When you run fast, there are things you do not see.",
    "If you stop for a moment, you can hear birds and find ants.",
    "Look around slowly once a day.",
    "You will meet many pretty flowers, and many rainbows.",
    "When you look slowly, you find more new things.",
    "Look for what you saw today again tomorrow.",
  ],
};

const CLOSING_EN = "Take good care of this book. There is only one like it in the whole world.";
const SIGNATURE_EN = "Love, Little Tale";

/** 알 수 없는 테마는 adventure로 (책은 반드시 면지를 갖는다 — 빈 페이지로 되돌아가지 않는다) */
export function letterThemeOf(theme?: string): LetterTheme {
  return theme && theme in BODY ? (theme as LetterTheme) : "adventure";
}

/**
 * 그 책의 편지. `language`가 `"en"`이면 영어판(ADR-0052).
 *
 * 🔴 부름말은 **직역하지 않는다.** 「{이름} 작가님께」의 뜻은 «너를 작가로 부른다»이고
 *    (ADR-0027 — 아이는 등장인물이 아니라 저자다), 영어에서 그 뜻을 살리는 관용은
 *    `Dear Author {name}`이다. 「Dear Reader」를 뒤집은 자리라 그 자체가 이 제품의 주장이다.
 *    이름이 없으면 이름 자리를 지운다 — 한국어 「우리 작가님께」와 같은 처리다.
 */
export function authorLetter(
  theme: string | undefined,
  authorName: string,
  language?: string,
): AuthorLetter {
  const en = language === "en";
  const name = authorName.trim();
  /* 부름말은 두 언어가 **짝으로** 산다 — 한쪽만 고치면 그 언어의 첫 줄이 어긋난다.
     이름이 없을 때의 처리도 언어마다 다르다: 한국어는 「우리」를 넣고, 영어는 자리를 지운다. */
  const GREETING_KO = `${name || "우리"} 작가님께`;
  const GREETING_EN = name ? `Dear Author ${name}` : "Dear Author";
  return {
    greeting: en ? GREETING_EN : GREETING_KO,
    body: (en ? BODY_EN : BODY)[letterThemeOf(theme)],
    closing: en ? CLOSING_EN : CLOSING,
    signature: en ? SIGNATURE_EN : SIGNATURE,
  };
}

/**
 * 어휘 수준 게이트가 읽는 표본 (`check_en_word_level.ts --scope chat`).
 *
 * 🔴 게이트가 내부 상수를 못 읽어 **여기서 내보낸다.** 안 내보내면 이 36줄은
 *    측정 밖이고, 그건 「쟀는지 안 쟀는지 아무도 모르는」 상태다(검수 지적 2026-09-03).
 * ⚠️ 판정은 여전히 사람이 한다 — 브랜드 원문이라 편집장 승인이 최종 게이트다.
 *    이 표본은 **숫자를 보이게 할 뿐**이다.
 */
export const LETTER_EN_SAMPLES: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(BODY_EN).map(([theme, lines]) => [theme, lines.join(" ")]),
  ),
  closing: CLOSING_EN,
  signature: SIGNATURE_EN,
  greeting: "Dear Author",
};
