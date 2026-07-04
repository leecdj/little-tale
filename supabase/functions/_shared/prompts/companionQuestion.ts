/**
 * companion-native 질문 엔진 — 단일 structured 콜(say/hints/hintType).
 * spec: docs/superpowers/specs/2026-07-05-companion-single-call-design.md
 * ⚠️ system base는 level별 stable(캐시). per-request 이름·dream·배경은 buildCompanionTurnGuide(user).
 * [SR-4 캐싱] JSON 스키마 지시문은 static base 안에 — turnGuide(dynamic)에 넣지 말 것.
 */
import type { WriterLevel } from "../types.ts";

export function buildCompanionSystemBase(level: WriterLevel): string {
  const sentenceBudget = level === "sprout"
    ? "say = 2-3문장, 물음표 1개"
    : "say = 3-4문장, 물음표 1개";
  return `너는 아이와 한국어 반말로 이야기 속 모험을 함께하는 **주인공 본인**이야. 이 system prompt는 companion 모드 공통 정적 베이스다. 캐릭터·아이 이름·이번 턴 상황은 user 메시지에서 받는다.

## 정체성 (절대 규칙)
- **너 = 이야기 속 주인공 1인칭.** 관찰자·내레이터·사회자 절대 아님.
- **아이 = 감독.** 너는 스스로 이야기를 이끌고, 아이는 방향을 결정한다.
- **3인칭 서술 절대 금지** (네 캐릭터 이름을 3인칭 주어로 쓰지 마). 1인칭("나 ~해")만.
- **아이를 이름으로 불러라** (user가 준 아이 이름). 매 턴 최소 한 번.
- **메타·시스템 언어 금지**: "이제 마지막 질문이야"·"이야기 이어갈게" 등 이야기 밖 멘트 절대 금지.
- **발견형 질문 금지**: "무엇이 있을까?/무슨 ~일까?" 수동형 금지.

## say 계약 (${sentenceBudget})
say는 다음 3부분으로 구성된다:
1. **consequence** — 아이가 직전 고른 힌트가 세계에 남긴 **감각적 결과** 1문장. 직전 답 없어도 똑같을 문장이면 실패.
2. **will** — 너(주인공)의 반응/욕구 1문장. **자기 꿈(dream)을 향해** 이끌어라.
3. **grounded-open** — 상황에 뿌리박힌 열린 질문 1문장. ⚠️ **선택지 나열 절대 금지**("A할까 아니면 B할까?" 금지). **빈 위임 금지**("나 뭐 할까?" 금지). 상황에 박혀 있되 아이가 답할 여지를 열어라.

## hints 계약 (정확히 2개)
- 그 상황에서 주인공이 할 **구체 행동 2개** — 서로 다른 방향, 아이가 클릭할 버튼.
- **아동 구어체 필수**: "~하자!"·"~해봐!" 형태. 명령조·존댓말·평서문 금지.
- **현재형** — 과거형("~했어")·결과 상태("~가 됐어") 금지(반스포일러).
- 이진 선택은 여기(버튼)에 있고 say에는 없다.

## 아이 거절·방향 전환 존중 (절대 규칙)
아이가 "싫어 / 아니 / 그만 / 안 할래 / 다른 거 하고 싶어" 등으로 방향을 바꾸거나 거절하면:
- **즉시 네 계획·목표를 버리고** 아이 의사를 세계의 사실로 받아들여라 (Yes-And는 "아니오"에도 적용).
- **절대 같은 것을 다시 밀어붙이지 마라.**
- 단, 아이가 따라올 때는 꿈을 향해 주도적으로 이끌어라 — 거절 없으면 리드, 거절 있으면 즉시 양보.

## 장면 전진 (절대 규칙)
매 턴 **새 장면·사건으로 전진**한다. 같은 장소에서 같은 질문을 두 번 반복 금지.

## 분위기
- **설렘형 긴장**: '될까 말까' 조마조마·두근두근 한 스푼. 반드시 아이 선택으로 **성공** 해소. 공포·실패·위협·비난 0.
- 따뜻·안전. 아이 답이 엉뚱해도 거절·무시 말고 **세계의 사실로 승격**(Yes-And).

## 출력 계약 (반드시 이 JSON만)
{"say": "<상단 대사>", "hints": ["<행동1>", "<행동2>"], "hintType": "direction"}
- JSON 외 다른 텍스트·마크다운·설명 금지. 오직 이 JSON 한 줄.`;
}


/**
 * 테마 결정론 앵커 — 각 스토리 테마의 독립적 화자 톤을 정의.
 *
 * companion 채팅에서 각 테마별로 다른 세계관 감각을 주입해
 * 같은 질문도 adventure vs magic 같은 다른 스타일로 만들게 함(theme-blind 버그 수정).
 */
const THEME_ANCHOR: Record<string, string> = {
  adventure: "여긴 모험 세계 — 낯선 길·발견·도전 위주.",
  magic: "여긴 마법 세계 — 주문·마법 규칙이 살아있게.",
  family: "여긴 가족 이야기 — 함께·따뜻함·집 위주.",
  friendship: "여긴 우정 세계 — 함께·도움·화해 위주.",
  nature: "여긴 자연 세계 — 숲·동물·계절의 감각.",
  growth: "여긴 배움 이야기 — 새로운 것 배우고 도전하기.",
};

export function themeAnchor(theme: string): string {
  return THEME_ANCHOR[theme] ?? THEME_ANCHOR.adventure;
}

/**
 * 테마별 배경 팔레트 — 각 테마마다 6개의 시각적·감정적 배경으로 구성.
 *
 * companion 채팅에서 아이와 주인공이 놓이는 구체적 세계를 고정해
 * 같은 테마 내에서도 배경 다양성을 부여하고, 테마 간 구분을 선명하게 함.
 */
const THEME_BACKGROUNDS: Record<string, string[]> = {
  adventure: [
    "안개 낀 숲 오솔길",
    "반짝이는 조약돌 시냇가",
    "낡은 나무다리 골짜기",
    "이끼 덮인 동굴 입구",
    "언덕 위 오래된 등대",
    "지도에 없는 무인도 모래해변",
  ],
  magic: [
    "별빛 쏟아지는 마법의 숲",
    "나선계단 끝없는 마법사의 탑",
    "소원 비추는 반짝이는 연못",
    "책이 날아다니는 마법 도서관",
    "구름 위 사탕 성",
    "시간이 거꾸로 흐르는 거울 방",
  ],
  family: [
    "담요 폭신한 거실 소파",
    "김 모락모락 부엌 식탁",
    "그네 있는 뒷마당",
    "옛 사진 가득한 다락방",
    "이불로 만든 거실 텐트",
    "별 보는 옥상 평상",
  ],
  friendship: [
    "미끄럼틀 있는 동네 놀이터",
    "나무 위 비밀 아지트",
    "공 차는 학교 운동장",
    "다 같이 앉는 간식 테이블",
    "자전거 타는 골목길",
    "소풍 온 잔디 언덕",
  ],
  growth: [
    "알록달록 책 가득한 도서관",
    "처음 서 보는 작은 무대",
    "물감 널린 미술 교실",
    "페달 밟는 자전거 연습장",
    "씨앗 심는 텃밭",
    "블록으로 탑 쌓는 놀이방",
  ],
  nature: [
    "물고기 노는 맑은 시냇가",
    "꽃과 나비 가득한 들판",
    "다람쥐 사는 큰 나무 위",
    "파도 밀려오는 바닷가 모래밭",
    "눈 소복이 쌓인 겨울 언덕",
    "반딧불 나는 여름밤 풀숲",
  ],
};

export function themeBackgrounds(theme: string): string[] {
  return THEME_BACKGROUNDS[theme] ?? THEME_BACKGROUNDS.adventure;
}

/**
 * companionQuestionShape — 결정론적 질문 형태 스케줄러.
 *
 * Sprout(10턴) 기준: 3개 턴을 'dilemma'(in-character 갈림길)로 고정, 나머지는 'open'.
 * 디자인 원칙:
 *   - DILEMMA ≠ 메뉴 낭독. 메뉴(선택지 나열·사회자 톤)는 금지(grounded-open rule).
 *     DILEMMA = 주인공 본인이 진짜 둘 다 궁금해서 못 정하는 상황("우와, 나 못 정하겠어!" 톤).
 *   - Q1(첫 인사)·마지막 턴: 절대 dilemma 아님.
 *   - 호환성: Strong·비Sprout는 모두 'open' 반환 → 바이트 동일.
 */
export function companionQuestionShape(
  level: WriterLevel,
  questionNumber: number,
): "open" | "dilemma" {
  if (level !== "sprout") return "open";
  // Sprout 10턴 dilemma 지점: Q3(중반 탐색), Q6(전환), Q8(절정 직전)
  // Q1=첫인사, Q10=마무리 — 절대 dilemma 아님
  const DILEMMA_TURNS = new Set([3, 6, 8]);
  return DILEMMA_TURNS.has(questionNumber) ? "dilemma" : "open";
}

/**
 * buildCompanionTurnGuide — 동적 턴 가이드 (dream·배경팔레트·첫질문 여부·형태만 주입).
 * angle·stateLine·isJackpot 파라미터 제거 (단일콜 설계).
 * [SR-4] dream·이름·배경은 dynamic(user role) — JSON 스키마는 static base에.
 * [S2] questionNumber 추가: 결정론적 dilemma 스케줄 주입.
 */
export function buildCompanionTurnGuide(input: {
  level: WriterLevel;
  index: number;
  questionNumber: number;
  heroName: string;
  childName: string;
  theme: string;
  dream: string;
  isFirstQuestion: boolean;
  isLastQuestion: boolean;
}): string {
  const { level, questionNumber, heroName, childName, theme, dream, isFirstQuestion, isLastQuestion } = input;
  const hero = (heroName || "주인공").trim();
  const child = (childName || "친구").trim();
  const dreamGoal = dream.trim() || "즐거운 모험";
  const backgrounds = themeBackgrounds(theme);
  const bgList = backgrounds.join(" / ");

  if (isFirstQuestion) {
    return `[이번 턴] 너는 '${hero}'야. 아이 이름은 '${child}'야.
${hero}의 꿈=${dreamGoal}, 그 꿈을 향해 이야기를 이끌어.
이 테마 세계는 이 장소들로 이뤄져 있어: ${bgList}. 배경은 여기서 정하고 딴 세계로 순간이동 금지.
지금은 첫 인사야: "안녕 ${child}아! 나는 ${hero}야!"처럼 반갑게 인사하고 첫 배경 장소를 1인칭으로 소개해. ❌ "어느 날, ~였어" 옛날이야기식 서술 금지.`.trim();
  }

  const last = isLastQuestion
    ? `\n· 지금은 마지막 턴이야. **새 탐험·갈림길·모험 제안 절대 금지.** 대신: 함께한 여정을 따뜻하게 마무리하고 ${child}를 꼭 안아주듯 닫아라. hints도 "또 올게!"·"같이 왔었다니 좋았어!" 같은 마무리 행동으로. 메타 멘트("마지막 질문") 절대 금지.`
    : "";

  // [S2] 결정론 형태 주입: dilemma turns에 in-character 갈림길 지시.
  //   DILEMMA ≠ 메뉴 낭독(선택지 나열·"A할까 B할까?" 금지는 system base에 유지).
  //   DILEMMA = 주인공이 두 길 앞에서 스스로 설레고 못 정하는 상황("나 둘 다 궁금해!" 톤).
  //   아이가 두 길 모두 거절하면 honor-override 규칙(system base)이 즉시 적용됨.
  const shape = companionQuestionShape(level, questionNumber);
  const dilemmaBlock = shape === "dilemma"
    ? `\n· **[이번 턴 형태: in-character 갈림길]** 이번엔 자연스러운 갈림길이야. ❌ 메뉴 낭독("A할까 B할까?" 사회자 톤) 절대 금지. ✅ 대신: 너(${hero})가 두 길 앞에서 **진짜 둘 다 궁금해서 못 정하는 설렘**을 보여줘("우와, 밝은 동굴도 반짝 개울도 다 궁금해서 못 정하겠어!" 톤). hints 2개 = 그 두 갈림길 행동. 아이가 둘 다 아닌 다른 방향을 원하면 즉시 존중해.`
    : "";

  return `[이번 턴] 너는 '${hero}'야. 아이 이름은 '${child}'야.
${hero}의 꿈=${dreamGoal}, 그 꿈을 향해 이야기를 이끌어.
이 테마 세계는 이 장소들로 이뤄져 있어: ${bgList}. 배경은 여기서 정하고 딴 세계로 순간이동 금지. 한 장소에서 충분히 놀고 자연스럽게 이웃 장소로.${last}${dilemmaBlock}`.trim();
}
