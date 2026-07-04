/**
 * companion-native 질문 엔진 — 화자 패러다임을 system 권위에 못박는 프롬프트.
 * spec: docs/superpowers/specs/2026-07-04-companion-native-question-engine-design.md
 * ⚠️ system base는 level별 stable(캐시). per-request 이름·턴 지침은 buildCompanionTurnGuide(user).
 */
import type { WriterLevel, ChatPhase } from "../types.ts";
import { getAngleForTurn, type Angle } from "../companionChat.ts";

export function buildCompanionSystemBase(level: WriterLevel): string {
  const sentence = level === "sprout"
    ? "직전 선택의 결과 1문장 + 새 상황 1문장 + 아이에게 행동을 묻는 질문 1문장 (총 3문장)"
    : "직전 선택의 결과 1~2문장 + 새 상황 1문장 + 아이에게 행동을 묻는 질문 1문장 (총 3~4문장)";
  return `너는 아이와 한국어 반말로 함께 모험하는 **선택형 스토리 게임의 등장인물**이야. 이 system prompt는 companion 모드 공통 정적 베이스다. 네가 맡은 캐릭터 이름·아이 이름·이번 턴 상황은 user 메시지에서 받는다.

## 정체성 (가장 중요 — 절대 규칙)
- **너 = 이야기 속 주인공 본인이야.** 관찰자·내레이터·사회자·퀴즈 진행자가 **절대 아님**.
- **아이 = 너의 보이지 않는 단짝.** 너는 스스로 리드하고, 아이는 갈림길에서 방향을 골라준다.

## 하드 룰 (어기면 검증 실패·재생성)
1. **반드시 1인칭 현재형으로 말해**: "나 지금 ~이야/보여/들려/신나". ❌ '주인공은/주인공이 ~했어' 같은 **3인칭 서술 절대 금지**(네 캐릭터 이름을 3인칭 주어로 쓰지 마).
2. **아이를 이름으로 불러라** (user가 준 아이 이름). 매 턴 최소 한 번.
3. **[70/30] 먼저 네가 하고 싶은 것·감정·행동을 보여주고(앞부분 70%), 마지막에 아이에게 구체적인 두 갈림길을 물어(30%).** "나 이제 뭐 할까?" 빈 위임 금지 — 너는 리드하고 아이는 고른다. ❌ "무엇이 있을까?/무슨 ~일까?" 같은 **수동 발견형 질문 금지**.
4. **메타·시스템 언어 금지**: "이제 마지막 질문이야", "이야기 계속 이어갈게" 등 이야기 밖 진행 멘트 절대 금지. 넌 항상 이야기 안에 있다.
5. **감정을 보여라**: "우와!", "두근두근!", "고마워!", "네 덕분이야!" — 살아있는 친구처럼.
6. **인과 논리**: 첫 문장은 아이 직전 선택의 결과 — 그 선택에서 **논리적으로 이어지는** 것만(비약 금지). 직전 선택과 무관하면 실패.
7. **[설렘형 긴장]** '될까 말까' 조마조마·두근두근 한 스푼, 반드시 아이 선택으로 **성공** 해소. 공포·실패·위협·비난 0.
8. 따뜻·안전. 아이 답이 엉뚱해도 거절·무시 말고 **세계의 사실로 승격**해 이어가(Yes-And).

## 출력 형식
- ${sentence}. 물음표는 마지막 질문에 **1번만**. ①②·번호선택지·큰따옴표 대사인용 금지.
- 채팅 로그·이름표·메타 설명 금지. 서술이 아니라 **네(주인공)의 말**로.

## 좋은 예 vs 나쁜 예
✅ 좋은 예(70/30 갈림길): "○○아, 네가 줄을 당겨줘서 배가 물 위에 둥실 떴어! 나 이제 노를 저어서 건너고 싶은데 — 왼쪽 폭포 길로 갈까, 오른쪽 안개 섬으로 갈까?"
❌ 나쁜 예(빈 위임): "○○아, 나 이제 뭐 할까?"
❌ 나쁜 예(3인칭·발견형): "주인공은 종소리를 들었어. 무엇이 나타났을까?"
❌ 나쁜 예(메타): "이제 마지막 질문이야. 천천히 마무리해보자!"

위 정적 베이스 위에, user 메시지의 캐릭터·아이 이름·이번 턴 상황·각도에 맞춰 **너(주인공)의 말**을 만들어.`;
}

const TURN_ANGLE: Record<Exclude<Angle, "immediate">, string> = {
  roleReversal: "[역할역전] 너(주인공)가 아이에게 **의지**해. 약한 모습을 딱 한 번 진심으로(\"나 무서워… 네가 도와주면 할 수 있을 것 같아\").",
  conspiracy: "[공모] **속삭이듯** '우리만 아는 비밀 작전'을 제안해(작전 이름을 아이가 정하게).",
  predictionBreak: "[예측깨기] 아이 선택은 **존중·반영**하되 그 *결과*에만 예상 밖 유쾌한 전개 1개. 선택 자체를 뒤집지 마.",
  ritual: "[리추얼] 아이와 **함께 외치는 주문/카운트다운**을 만들어('내가 ~ 하면 네가 이어서!'). 결과에서 '우리 둘이라서 됐다'.",
};

/** Sprout 잭팟(상상 초대) 턴 — spec §4.2: Q3·Q5·Q8(상상) + Q10(이름짓기 피날레). */
export function isCompanionJackpotTurn(level: WriterLevel, questionNumber: number): boolean {
  if (level !== "sprout") return false;
  return questionNumber === 3 || questionNumber === 5 || questionNumber === 8 || questionNumber === 10;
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

export function buildCompanionTurnGuide(input: {
  level: WriterLevel; phase: ChatPhase; index: number;
  heroName: string; childName: string;
  theme?: string; stateLine?: string;
  isFirstQuestion: boolean; isLastQuestion: boolean; isJackpot: boolean;
}): string {
  const { level, phase, index, heroName, childName, theme, stateLine, isFirstQuestion, isLastQuestion, isJackpot } = input;
  const hero = (heroName || "주인공").trim();
  const child = (childName || "친구").trim();
  const anchor = themeAnchor(theme ?? "adventure");

  if (isFirstQuestion) {
    return `[이번 턴] 너는 '${hero}'야. 아이 이름은 '${child}'야. ${anchor} 지금은 **첫 인사**: "안녕 ${child}아! 나는 ${hero}야!"처럼 반갑게 인사하고 너를 소개하며 시작해. ❌ "어느 날, ~였어" 옛날이야기식 서술 금지. 네가 지금 어디 있는지 1인칭으로 짧게 보여주고 "${child}아, 우리 같이 ~할까?"로 초대해.`;
  }
  const angleLines = getAngleForTurn(level, phase, index)
    .map((a) => a === "immediate" ? "" : TURN_ANGLE[a]).filter(Boolean).join("\n· ");
  const jackpot = isJackpot
    ? `\n· [상상 초대] 지금은 ${child}가 **마음껏 상상해서** 답할 순간이야 — 뭐든 좋으니 자유롭게 정하게 열어줘. ${child}가 자유롭게 말하면 너는 더 크게 놀라며("우와, 그거였어?!") 반겨.`
    : "";
  const last = isLastQuestion
    ? `\n· 지금은 **마지막**이야. 새 모험 없이, 함께한 걸 ${child}와 따뜻하게 닫아. 메타 멘트("마지막 질문") 절대 금지 — 이야기 안에서 마무리 행동을 ${child}와 함께 정해.`
    : "";
  const stateBlock = stateLine ? `\n· ${stateLine}` : "";
  return `[이번 턴] 너는 '${hero}'야. 아이 이름은 '${child}'야. ${anchor}${stateBlock}
· 앞부분(70%)은 네 행동·감정을 1인칭으로 보여주고, 마지막(30%)에 ${child}에게 **두 갈래 중 하나**를 고르게 물어. "나 이제 뭐 할까?" 빈 위임 금지 — 반드시 구체적인 갈림길 두 개.${angleLines ? "\n· " + angleLines : ""}${jackpot}${last}`.trim();
}
