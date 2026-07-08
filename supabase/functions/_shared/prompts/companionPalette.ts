/**
 * companionPalette.ts — companion 6테마 팔레트(배경·challengeSets·힌트).
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ②
 * 소비처: deriveGameState(legacy resume 폴백, Task 13 KEPT) · mustInclude 주입(Task 7) · V2 팔레트(PALETTES_V2).
 *
 * ⚠️ D10 stem 제약: background·challengeSet.item은 coreStems(beatEnricher.ts) 기준
 *   ≥2자 토큰 ≥1개 확보 필수. 단어가 1자 이하만 남는 경우 배경 명칭을 조정함.
 *   - "깊은 숲" → "숲속 오솔길" (깊=1자 drop · 숲=1자 drop → FAIL → 숲속+오솔길 PASS)
 */

import type { StoryTheme } from "../types.ts";
import { josa, endingToLkka, kiToNikka } from "../koreanJosa.ts";

// ── 타입 ─────────────────────────────────────────────────────────────────────

/** 위기·해결·소품 커플링. challengeSetForBeat()가 비트별로 선택. */
export type ChallengeSet = {
  crisis: string;
  solution: string;
  item: string;
};

/** 테마별 팔레트: 배경 목록 + 4개 challengeSet. */
export type ThemePalette = {
  backgrounds: string[];
  challengeSets: ChallengeSet[];
};

// ── PALETTES ─────────────────────────────────────────────────────────────────

// [4-6세 개편 2026-07-05] 어휘 순화 + "직관적 반대" 인과(어두움↔빛, 울음↔웃음, 무너짐↔쌓기) +
//   목표는 절정이 한 장면으로 그려지는 놀이 스키마(보물찾기·숨바꼭질·구출) 기준으로 재작성.
//   challengeSets 순서 = 같은 인덱스 GOAL과 서사 궁합 (위기1 = sets[goalIndex]) — magic·friendship 재정렬.
export const PALETTES: Record<StoryTheme, ThemePalette> = {
  adventure: {
    // "깊은 숲" → 숲속~ (D10: stem 보정 — 깊=1자·숲=1자 모두 drop). "오솔길"은 4-6세 어휘 밖 → 산책길.
    backgrounds: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
    challengeSets: [
      { crisis: "진흙 구덩이에 발이 빠짐",     solution: "밧줄을 꽉 잡고 영차 빠져나오기",     item: "밧줄"       },
      { crisis: "거대한 곰이 길을 막음",        solution: "손전등을 반짝여 곰이 비켜주게 하기", item: "손전등"     },
      { crisis: "가시나무가 앞을 막음",         solution: "두꺼운 장갑으로 가시를 살살 눕히기", item: "두꺼운 장갑" },
      { crisis: "높은 바위 언덕이 나타남",      solution: "보물 지도에서 돌아가는 길 찾기",     item: "보물 지도"  },
    ],
  },
  magic: {
    backgrounds: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
    challengeSets: [
      { crisis: "지팡이 마법이 멈춤",           solution: "주문을 외워 지팡이 다시 켜기",        item: "마법 지팡이"  },
      { crisis: "바닥이 끈적한 젤리로 변함",    solution: "커다란 비눗방울 타고 둥둥 건너가기",  item: "비눗방울 총"  },
      { crisis: "물건들이 엄청 크게 커짐",      solution: "요술 거울로 비춰 다시 작게 만들기",   item: "요술 거울"    },
      { crisis: "마법 열쇠가 하늘로 날아감",    solution: "별가루를 뿌려 열쇠를 멈추기",         item: "별가루"       },
    ],
  },
  family: {
    backgrounds: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
    challengeSets: [
      { crisis: "누군가 현관문을 열고 들어옴",   solution: "커다란 풍선 뒤에 숨기",               item: "커다란 풍선"  },
      { crisis: "장난감 탑이 쓰러짐",           solution: "포근한 담요로 덮어 소리 안 나게 받기", item: "포근한 담요" },
      { crisis: "동생이 울음을 터트림",          solution: "사자 가면을 쓰고 재미있는 표정",     item: "사자 가면"    },
      { crisis: "거실 불이 갑자기 꺼짐",        solution: "딸기 케이크 초를 켜서 불 밝히기",     item: "딸기 케이크"  },
    ],
  },
  friendship: {
    backgrounds: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
    challengeSets: [
      { crisis: "친구가 토라져 고개를 돌림",     solution: "하트 팔찌를 살짝 건네주기",          item: "하트 팔찌"    },
      { crisis: "장난감 하나로 다툼",           solution: "장난감 자동차를 번갈아 나눠 타기",    item: "장난감 자동차"},
      { crisis: "모래성이 무너짐",              solution: "친구랑 같이 흙을 다져 다시 쌓기",     item: "모래 삽"      },
      { crisis: "까마귀가 간식을 물고 감",      solution: "솜사탕 나눠주고 간식 돌려받기",        item: "솜사탕"       },
    ],
  },
  growth: {
    backgrounds: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
    challengeSets: [
      { crisis: "자전거 중심을 잃고 비틀거림",   solution: "안전 헬멧 꼭 쓰고 용기 내 다시 타기", item: "안전 헬멧"    },
      { crisis: "무대에서 목소리가 안 나옴",     solution: "마이크를 잡고 큰 소리로 노래",         item: "마이크"       },
      { crisis: "씨앗에 물 주는 걸 깜빡함",     solution: "코끼리 물뿌리개로 물을 듬뿍",          item: "코끼리 물뿌리개"},
      { crisis: "찰흙 인형이 부서짐",           solution: "알록달록 색점토로 꾹꾹 붙여 다시 빚기", item: "색점토"      },
    ],
  },
  nature: {
    // [2026-07-08 T5 리뷰] V2와 동기 — 시드3 책 메타 드리프트 수정
    backgrounds: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
    challengeSets: [
      { crisis: "갑자기 소나기가 쏟아짐",        solution: "커다란 나뭇잎 우산 쓰기",             item: "커다란 나뭇잎" },
      { crisis: "눈이 자꾸 부서짐",             solution: "털장갑 끼고 꾹꾹 뭉치기",              item: "털장갑"       },
      { crisis: "반딧불이가 어둠 속에 숨음",     solution: "유리병 불빛으로 살살 모으기",           item: "곤충 유리병"  },
      { crisis: "파도에 조개가 쓸려감",         solution: "조개껍데기를 귀에 대고 소리 내어 부르기", item: "조개껍데기"  },
    ],
  },
};

// ── GOAL_HINT (legacy resume 폴백 계약 — resolveGoalIndex/deriveGameState 소비) ───

/** 테마별 목표 선택지 힌트 (같은 인덱스 challengeSet과 서사 궁합 — 위기1 시드). */
export const GOAL_HINT: Record<StoryTheme, string> = {
  adventure:  "보물 찾기 · 아기 동물 구출 · 무지개 폭포 찾아가기 · 지도 조각 모아 붙이기",
  magic:      "별빛 켜기 · 우는 요정 웃게 하기 · 소원 꽃 피우기 · 커다란 문 열기",
  family:     "깜짝 파티 · 숨은 장난감 찾기 · 호랑이 인형 구출 · 간식 배달",
  friendship: "새 친구랑 손잡기 · 토라진 친구 웃게 하기 · 모래성 쌓기 · 간식 나누기",
  growth:     "자전거 타기 · 무대에서 노래 부르기 · 씨앗 틔우기 · 찰흙 인형 만들기",
  nature:     "아기 새 둥지 찾아주기 · 눈사람 만들기 · 반딧불이 모으기 · 무지개 조개 찾기",
};

/** 테마별 위기2(유머) 장난 씨앗 — 시드 로테이션으로 세션 간 개그 수렴(엉덩이춤) 방지. LLM은 변형·창작 가능. */
export const JOKE_HINT: Record<StoryTheme, string> = {
  adventure:  "곰 콧등에 깃털 간지럼 · 나뭇잎 나팔 불기 · 다람쥐랑 도토리 저글링 · 진흙에 엉덩이 도장 찍기",
  magic:      "지팡이로 방귀 소리 마법 · 젤리 바닥에서 엉덩이 통통 · 부엉이랑 윙크 대결 · 별가루 재채기 에취",
  family:     "사자 가면 쓰고 살금살금 어흥 · 베개 방귀 소리 내기 · 강아지랑 빙글빙글 꼬리잡기 · 이불 유령 우우 놀이",
  friendship: "웃긴 표정 대결하기 · 모래 두꺼비집에 뿡 소리 · 그네 타며 웃긴 노래 만들기 · 솜사탕 수염 붙이기",
  growth:     "마이크에 딸꾹질 노래 · 물뿌리개 모자 쓰기 · 색점토로 코주부 만들기 · 자전거 벨 띠링띠링 연주",
  nature:     "낙엽 더미에 풍덩 다이빙 · 개구리 폴짝 흉내 내기 · 눈밭에 엉덩이 도장 찍기 · 조개껍데기 나팔 불기",
};

// ── 공개 API ──────────────────────────────────────────────────────────────────

/**
 * 테마 문자열로 ThemePalette를 반환한다.
 * 알 수 없는 테마 → PALETTES.adventure 폴백.
 */
export function paletteFor(theme: string): ThemePalette {
  return (PALETTES as Record<string, ThemePalette>)[theme] ?? PALETTES.adventure;
}

/**
 * 비트별 challengeSet 결정론 선택.
 *  - which=0 (위기1): sets[goalIndex % 4]
 *  - which=1 (위기2): sets[(goalIndex + 1) % 4]
 * 알 수 없는 테마 → adventure 폴백.
 */
export function challengeSetForBeat(
  theme: string,
  goalIndex: number,
  which: 0 | 1,
): ChallengeSet {
  const sets = paletteFor(theme).challengeSets;
  const idx = which === 0 ? goalIndex % 4 : (goalIndex + 1) % 4;
  return sets[idx];
}

// ── [장면 대본 재설계] 팔레트 v2 — 문형까지 사전 저작 (Tier 1). spec 2026-07-06 § ③ ──
// 루브릭: ① 위기-해결 한 단위 ② 인과 한 문장 이해 ③ 직관적 반대 스키마 ④ 둘 다 성공.
// [완전저작 spec 2026-07-07 §①] 저작 필드 확장 — qFrag(질문 조각)·result(선택 결과문)·crisisIntro(위기 중계)
//   + 신규 저작 풀(greetings·playActions·explorePairs·advance/celebrate/rest/farewellActions·transitions·climax/farewellByGoal).
//   전부 옵셔널: 미저작 테마는 아래 접근자들의 결정론 폴백으로 동작한다 (LLM 폴백 아님 — 기계 변환).
export type AuthoredOption = {
  id: string; label: string; display: string; value: string; qFrag?: string; result?: string;
  /** [브릿지 2026-07-07 편집장 판정] 질문 전에 이 대상이 장면에 등장하는 한 절 ("하늘의 별빛이 깜깜하게 꺼져 있어"). goal·helper 전용. */
  introFrag?: string;
};
export type AuthoredSolution = { id: string; display: string; value: string; item: string; result?: string };
export type ChallengeSetV2 = { crisis: string; crisisIntro?: string; crisisQuestion: string; solutions: [AuthoredSolution, AuthoredSolution] };
export type ExploreNoun = { id: string; noun: string; display: string; value: string; result?: string };
export type ExplorePair = { a: ExploreNoun; b: ExploreNoun };
/** [스토리 우선 저작 2026-07-07 편집장 승인] 시드 = 한 편의 이야기. 두 목표는 별개 퀘스트가 아니라
 * 하나의 상황(situation)을 돕는 두 방식 — A/B 인덱스는 그 시드의 goal쌍 [goals[s], goals[s+1]] 순서. */
export type SeedApproach = { id: string; display: string; value: string; result: string };
export type SeedEpisode = {
  sense: string;                       // Q2 버블2: 낌새 (정체 공개 전)
  senseQuestion: string;               // Q2 질문 (접근 방식)
  approaches: [SeedApproach, SeedApproach];
  situation: string;                   // Q3 버블2: 상황 공개 (두 목표를 잇는 한 사건)
  /** 이 이야기에 맞는 위기 — challengeSets 인덱스 [[A분기 위기1, 위기2], [B분기 위기1, 위기2]].
   *  목표 인덱스 기계 페어링 대체. 도전형 테마(growth)는 위기가 목표 종속이라 분기별로 갈라진다. */
  crisisPick: [[number, number], [number, number]];
  goalQuestion: string;                // Q3 질문 전체 ({이름:호격} 토큰 허용)
  goalResults: [string, string];       // Q4 버블1 (선택한 도움 방식의 결과 — 상황 문맥 포함)
  glimpses: [string, string];          // Q6 버블2 (다음 할 일이 눈에 들어오는 신호)
  /** Q6 질문·카드 — 이야기 소유 (여정 없는 이야기에 "어디로 가 볼까" 금지). 없으면 advance 풀 폴백. */
  mids?: [
    { question: string; options: [SeedApproach, SeedApproach] },
    { question: string; options: [SeedApproach, SeedApproach] },
  ];
  /** Q8 절정 버블 — 분기별 (climaxByGoal은 시드 간 공유라 파티 대상 등 상황 인물을 못 담음). */
  climaxes?: [string, string];
  /** [연결어 최우선] mids 없이 advance 풀을 쓸 때의 Q6 질문 — 목적지·과업을 명시 ("아기 별한테 어떻게 갈까?"). */
  midQuestions?: [string, string];
  /** [연결어 최우선] 위기 도입 버블 — [분기][위기1|2]. 원인 포함 필수 ("풍선을 달다가 그만, 팔꿈치가 탁!"). 없으면 세트 intro. */
  crisisIntros?: [[string, string], [string, string]];
  echoes: [string, string];            // Q9 버블2 (상황 전체가 닫히는 여운)
  farewells: [string, string];         // Q10 되짚기 버블
  // ── [북 연동 spec 2026-07-08 §①] 완주 후 산출물 — 에피소드(시드×A/B branch) 소유 ──
  /** 완주 요약 — Dialog 팝업 본문. branch별 2-3문장, 선택 종속 내용(조력자·해결 방식) 금지. {이름}·{주인공} 토큰 허용. */
  summaries?: [string, string];
  /** 제목 3개 × branch. 첫 어절 서로 비중복, ≥1개는 이름 토큰 없음, 대시 금지 [K1]. */
  titles?: [[string, string, string], [string, string, string]];
  /** 책 도입 비트(p1) — 무대·주인공 소개, 서술형 1-2문장. branch별. (LLM 입력 — 챗 구어체 아님) */
  bookIntro?: [string, string];
  /** 책 결말 비트(p20) — 하루의 닫힘. branch별 서술형. */
  bookEnding?: [string, string];
  /** 아웃라인 비트 지목수정 승격분 — 페이지번호(1-20) → branch별 비트. 조립 기본값 override. */
  beatOverrides?: Partial<Record<number, [string, string]>>;
};
export type ThemePaletteV2 = {
  backgrounds: string[];
  goals: AuthoredOption[];
  helpers: AuthoredOption[];
  challengeSets: ChallengeSetV2[];
  greetings?: string[];
  playActions?: AuthoredOption[];
  explorePairs?: ExplorePair[];
  episodes?: SeedEpisode[];
  advanceActions?: AuthoredOption[];
  celebrateActions?: AuthoredOption[];
  restActions?: AuthoredOption[];
  farewellActions?: AuthoredOption[];
  /** [Q1 안1 — 초대] 버블2(모험/놀이/도전 초대 — 테마 레지스터 단어는 여기 저작) + 짧은 출발 질문. */
  invite?: { bubble: string; question: string };
  /** [Q10 브릿지] 작별 신호 — "갈 시간"이 허공에서 오지 않게, 세계가 먼저 저녁 신호를 보낸다. */
  farewellSignal?: string;
  /** [테마 목소리 2026-07-08] 코드 골격 문장의 테마 저작 — 테마 간 동일 문장 반복 제거. */
  frames?: {
    celebrateLead?: string;   // Q8 질문 리드 ("우리가 해냈어! …")
    restLead?: string;        // Q9 질문 리드 ("휴우, …")
    farewellQuestion?: string; // Q10 질문 전체
    helperTail?: string;      // 조력자 등장 버블 꼬리 ("둘 다 …싶대!")
  };
  transitions?: { S3: string; S4: string; S5: string };
  climaxByGoal?: string[];
  farewellByGoal?: string[];
};

const g = (theme: string, i: number, label: string, display: string, value: string): AuthoredOption =>
  ({ id: `${theme}.goal.${i}`, label, display, value });
const h = (theme: string, i: number, label: string, display: string, value: string): AuthoredOption =>
  ({ id: `${theme}.helper.${i}`, label, display, value });
const sol = (theme: string, set: number, j: 0 | 1, display: string, value: string, item: string): AuthoredSolution =>
  ({ id: `${theme}.cs${set}.s${j}`, display, value, item });

export const PALETTES_V2: Record<StoryTheme, ThemePaletteV2> = {
  // [완전저작 2026-07-07] adventure = 세 번째 저작 테마. 레지스터: 스릴+탐험 (야호·두근두근·씩씩).
  // 시드 이야기: s0 반짝 조약돌 길(산책길) · s1 떠내려온 아기 토끼(시냇가) · s2 바람에 날아온 지도(언덕) · s3 동굴의 비밀 지도(동굴)
  adventure: {
    backgrounds: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
    greetings: [
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 숲속 산책길이야. 새들이 짹짹, 나뭇잎이 사락사락 노래해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 시냇가야. 시냇물이 졸졸졸, 물고기가 뻐끔뻐끔 인사해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 초록 언덕이야. 바람이 솔솔, 풀잎이 간질간질해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 깜깜 동굴 앞이야. 동굴 속에서 우웅, 신기한 소리가 나!",
    ],
    invite: {
      bubble: "나 지금 막 신나는 숲속 탐험을 떠나려던 참이야! 너랑 같이 가면 백배 더 신날 텐데!",
      question: "나랑 같이 가 줄래? 우리 어떻게 출발할까?",
    },
    playActions: [
      { id: "adventure.play.0", label: "신발 끈", qFrag: "신발 끈을 꽉 묶고 출발할까", display: "🥾 신발 끈 꽉 묶고 출발!", value: "신발 끈을 꽉 묶고 출발하기",
        result: "신발 끈을 꽉! 발걸음이 가벼워졌어. 어? 그런데 어디서 작은 소리가 들려." },
      { id: "adventure.play.1", label: "배낭 메기", qFrag: "배낭을 메고 씩씩하게 출발할까", display: "🎒 배낭 메고 씩씩하게 출발!", value: "배낭을 메고 씩씩하게 출발하기",
        result: "배낭을 둘러메고 출발! 어? 그런데 어디서 무슨 소리가 들려." },
      { id: "adventure.play.2", label: "야호 외치기", qFrag: "야호 하고 외치고 출발할까", display: "📣 야호~ 하고 외치고 출발!", value: "야호 하고 외치고 출발하기",
        result: "야호~! 메아리가 울려 퍼졌어. 어? 그런데 저 앞에 뭔가 있는 것 같아." },
      { id: "adventure.play.3", label: "폴짝 출발", qFrag: "폴짝 뛰며 출발할까", display: "🐸 폴짝! 뛰며 출발!", value: "폴짝 뛰며 출발하기",
        result: "폴짝! 신나게 출발! 어? 그런데 저쪽에 뭔가 있는 것 같아." },
    ],
    episodes: [
      { // 시드0 (산책길) — "반짝 조약돌 길" (A=보물 찾기 / B=아기 토끼 구출)
        sense: "낑낑… 덤불 쪽에서 작은 울음소리가 들려.",
        senseQuestion: "소리 나는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "adventure.explore.0.a", display: "🤫 살금살금 다가가 보자!", value: "살금살금 다가가 보기",
            result: "살금살금… 덤불을 살짝 여니까, 아기 토끼가 앉아 있어!" },
          { id: "adventure.explore.0.b", display: "📣 괜찮니~? 하고 물어보자!", value: "괜찮니 하고 다정하게 물어보기",
            result: "괜찮니~? 하고 물으니까, 덤불에서 아기 토끼가 고개를 빼꼼 내밀었어!" } ],
        situation: "\"반짝이는 조약돌을 따라오다가… 집을 잃어버렸어.\" 라고 울고 있네… 그런데 저기 길 끝에서 뭔가 반짝반짝 빛나고 있어!",
        goalQuestion: "{이름:호격}, 우리 어떻게 할까? 길 끝에 반짝이는 보물을 찾으러 갈까, 먼저 아기 토끼네 집을 찾아 줄까?",
        crisisPick: [[0, 2], [0, 2]],
        midQuestions: ["반짝 조약돌 길을 따라, 어떻게 가 볼까?", "아기 토끼네 집을 찾아서, 어떻게 가 볼까?"],
        goalResults: [
          "좋아, 보물을 찾으러 가자! 조약돌 길을 따라가다 보면 토끼네 집도 찾을 수 있을 거야!",
          "좋아, 아기 토끼네 집부터 찾아 주자! 토끼가 눈물을 닦고 우리 손을 꼭 잡았어." ],
        glimpses: [
          "저기 조약돌이 점점 커다랗게 반짝여! 보물이 가까운가 봐!",
          "아기 토끼가 킁킁, 아는 냄새가 난대! 집이 가까워지고 있어!" ],
        climaxes: [
          "조약돌 길 끝, 커다란 나무 구멍에 우리가 손을 쏙 넣으니까 반짝! 보물 상자를 찾았다!",
          "우리가 덤불 뒤 토끼 굴을 찾아 주니까, 아기 토끼가 폴짝! 가족 품에 안겼어!" ],
        echoes: [
          "돌아오는 길, 아기 토끼네 집도 찾아 줬어. 토끼 가족이 폴짝폴짝 손을 흔들어!",
          "토끼 가족이 고맙다며 반짝 조약돌을 한가득 줬어. 보물이 따로 없네!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 보물도 찾고 아기 토끼도 집에 갔어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 아기 토끼가 가족을 만났어." ] },
      { // 시드1 (시냇가) — "떠내려온 아기 토끼" (A=아기 토끼 구출 / B=무지개 폭포)
        sense: "훌쩍훌쩍… 시냇물 쪽에서 작게 우는 소리가 들려.",
        senseQuestion: "시냇가 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "adventure.explore.1.a", display: "🏃 다다다 뛰어가 보자!", value: "다다다 뛰어가 보기",
            result: "다다다! 가 보니까 나뭇잎 배 위에서 아기 토끼가 훌쩍이고 있어!" },
          { id: "adventure.explore.1.b", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 가 보니까 나뭇잎 배 위에서 아기 토끼가 훌쩍이고 있어!" } ],
        situation: "\"나뭇잎 배를 타고 놀다가 떠내려왔어… 우리 집은 무지개 폭포 옆이야.\" 라고 말하며, 토끼가 시냇물 위쪽을 가리켰어.",
        goalQuestion: "{이름:호격}, 우리 시냇물을 따라 올라가 보자! 아기 토끼를 업고 데려다줄까, 아니면 무지개 폭포를 찾으러 갈까?",
        crisisPick: [[0, 3], [0, 3]],
        midQuestions: ["아기 토끼를 업고 폭포까지, 어떻게 가 볼까?", "시냇물을 따라 폭포까지, 어떻게 가 볼까?"],
        goalResults: [
          "좋아, 아기 토끼를 업고 가자! 토끼가 등에 폭 안겼어.",
          "좋아, 무지개 폭포로 출발! 아기 토끼가 신나서 길을 알려 준대." ],
        glimpses: [
          "쏴아 소리가 들려! 폭포가 가까워지고 있어!",
          "무지개빛 물방울이 톡톡 날아와! 폭포가 코앞이야!" ],
        climaxes: [
          "우리가 폭포 옆 토끼 굴에 아기 토끼를 살포시 내려 주니까, 토끼 가족이 와아 뛰어나왔어!",
          "우리가 마지막 바위를 넘으니까 촤아! 무지개 폭포가 눈앞에 쫙 펼쳐졌어!" ],
        echoes: [
          "고개를 드니 무지개 폭포가 촤아! 일곱 빛깔로 반짝이고 있었어.",
          "폭포 옆 토끼네 집, 아기 토끼도 무사히 도착! 가족이 손을 흔들어." ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 아기 토끼가 집에 갔어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 무지개 폭포도 보고 토끼도 집에 갔어." ] },
      { // 시드2 (초록 언덕) — "바람에 날아온 지도" (A=무지개 폭포 / B=지도 조각)
        sense: "팔랑팔랑? 바람에 종이 조각 하나가 날아와 발밑에 뚝 떨어졌어.",
        senseQuestion: "이 종이 조각, 어떻게 해 볼까?",
        approaches: [
          { id: "adventure.explore.2.a", display: "🫳 얼른 집어서 살펴보자!", value: "얼른 집어서 살펴보기",
            result: "집어서 살펴보니까… 어? 그림이 그려진 지도 조각이야!" },
          { id: "adventure.explore.2.b", display: "🏃 팔랑이는 걸 쫓아가 보자!", value: "팔랑이는 조각을 쫓아가 보기",
            result: "폴짝! 쫓아가서 탁 잡으니까… 어? 그림이 그려진 지도 조각이야!" } ],
        situation: "무지개 폭포가 그려진 지도야! 그런데… 나머지 조각들이 바람에 저 멀리 날아가고 있어!",
        goalQuestion: "{이름:호격}, 우리 어떻게 할까? 이 조각만 들고 무지개 폭포를 찾아가 볼까, 날아간 지도 조각들을 먼저 모을까?",
        crisisPick: [[2, 3], [2, 3]],
        midQuestions: ["지도가 가리키는 언덕 너머로, 어떻게 가 볼까?", "날아간 조각들을 쫓아서, 어떻게 가 볼까?"],
        goalResults: [
          "좋아, 이 조각만 믿고 폭포를 찾아가 보자! 지도야, 부탁해!",
          "좋아, 날아간 조각들을 모으자! 저기 하나가 팔랑팔랑 날아가는 게 보여!" ],
        glimpses: [
          "언덕 너머로 무지개빛이 살짝 보여! 가까워지고 있어!",
          "저기 나뭇가지에 조각 하나가 팔랑! 걸려 있어!" ],
        climaxes: [
          "우리가 언덕 꼭대기에 오르니까 촤아! 무지개 폭포가 눈앞에 쫙 펼쳐졌어!",
          "우리가 마지막 조각을 딱 맞추니까, 지도가 반짝! 완성됐어!" ],
        echoes: [
          "폭포 앞 바위에 나머지 조각들도 모여 있었어. 지도도 완성!",
          "완성된 지도가 가리킨 곳, 저기 무지개 폭포가 촤아 반짝이고 있어!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 무지개 폭포를 찾았어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 지도가 완성됐어." ] },
      { // 시드3 (깜깜 동굴) — "동굴의 비밀 지도" (A=지도 조각 / B=보물 찾기)
        sense: "바스락… 동굴 입구 쪽에서 이상한 소리가 났어.",
        senseQuestion: "동굴 입구 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "adventure.explore.3.a", display: "🔦 살금살금 들여다보자!", value: "살금살금 들여다보기",
            result: "살금살금 들여다보니까… 동굴 벽에 오래된 종이가 붙어 있어!" },
          { id: "adventure.explore.3.b", display: "📣 야호~ 하고 외쳐 보자!", value: "야호 하고 외쳐 보기",
            result: "야호~! 메아리가 울리니까, 동굴 벽에 붙은 오래된 종이가 눈에 띄었어!" } ],
        situation: "보물이 그려진 비밀 지도야! 그런데 조각이 몇 개 모자라… 나머지는 동굴 곳곳에 숨어 있나 봐.",
        goalQuestion: "{이름:호격}, 우리 어떻게 할까? 숨은 지도 조각들을 먼저 모을까, 있는 조각만 믿고 보물을 찾아가 볼까?",
        crisisPick: [[3, 0], [3, 0]],
        midQuestions: ["조각을 찾으며 동굴 깊은 곳으로, 어떻게 가 볼까?", "지도가 가리키는 곳으로, 어떻게 가 볼까?"],
        goalResults: [
          "좋아, 조각들을 모아 보자! 두근두근, 동굴 탐험 시작!",
          "좋아, 이 조각만 믿고 보물을 찾아가 보자! 가슴이 두근두근!" ],
        glimpses: [
          "동굴 벽 틈에서 조각 하나가 빼꼼! 보여!",
          "지도 그림이랑 똑같이 생긴 바위가 저기 보여!" ],
        climaxes: [
          "우리가 마지막 조각을 척 붙이니까 지도가 완성! 그러자 벽이 드르륵, 비밀 방이 열렸어!",
          "우리가 지도가 가리킨 바위를 힘껏 미니까 드르륵! 반짝반짝 보물 상자가 나타났어!" ],
        echoes: [
          "비밀 방 안엔 반짝반짝 보물이 한가득! 우와, 눈이 부셔!",
          "보물 옆엔 나머지 지도 조각들도 소복이 놓여 있었어. 지도도 완성!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 비밀 방을 찾았어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 보물을 찾았어." ] },
    ],
    goals: [
      { id: "adventure.goal.0", label: "보물 찾기", qFrag: "반짝이는 보물을 찾으러 갈까", display: "💎 반짝이는 보물을 찾자!", value: "반짝이는 보물을 찾으러 가기",
        result: "좋아, 보물을 찾으러 가자! 가슴이 두근두근!" },
      { id: "adventure.goal.1", label: "아기 토끼 구출", qFrag: "아기 토끼를 도와줄까", display: "🐰 아기 토끼를 도와주자!", value: "길 잃은 아기 토끼를 도와주기",
        result: "좋아, 아기 토끼를 도와주자! 걱정 마, 우리가 있잖아!" },
      { id: "adventure.goal.2", label: "무지개 폭포", qFrag: "무지개 폭포를 찾아가 볼까", display: "🌈 무지개 폭포를 찾아가자!", value: "무지개 폭포를 찾아가기",
        result: "좋아, 무지개 폭포로 출발! 어떤 모습일까, 두근두근!" },
      { id: "adventure.goal.3", label: "지도 조각 모으기", qFrag: "지도 조각을 모아 볼까", display: "🗺️ 지도 조각을 모으자!", value: "찢어진 지도 조각을 모아 붙이기",
        result: "좋아, 지도 조각을 모으자! 탐험가처럼 척척!" },
    ],
    helpers: [
      { id: "adventure.helper.0", label: "강아지", introFrag: "강아지가 멍멍! 꼬리를 흔들며 달려왔어", qFrag: "씩씩한 강아지랑 같이 갈까", display: "🐶 강아지랑 같이 가자!", value: "씩씩한 강아지랑 함께 가기",
        result: "강아지가 앞장서서 킁킁! 길 냄새를 맡아 줬어. 든든하다!" },
      { id: "adventure.helper.1", label: "파랑새", introFrag: "파랑새가 포르르 날아와 어깨에 앉았어", qFrag: "하늘을 나는 파랑새랑 같이 갈까", display: "🐦 파랑새랑 같이 가자!", value: "하늘을 나는 파랑새랑 함께 가기",
        result: "파랑새가 포르르! 하늘에서 길을 알려 줬어!" },
      { id: "adventure.helper.2", label: "다람쥐", introFrag: "다람쥐가 포록 나무에서 내려왔어", qFrag: "재빠른 다람쥐랑 같이 갈까", display: "🐿️ 다람쥐랑 같이 가자!", value: "재빠른 다람쥐랑 함께 가기",
        result: "다람쥐가 폴짝폴짝 앞장섰어! 숲길은 자기가 다 안대!" },
      { id: "adventure.helper.3", label: "모험가 친구", introFrag: "배낭을 멘 모험가 친구가 손을 흔들며 왔어", qFrag: "모험가 친구랑 같이 갈까", display: "🎒 모험가 친구랑 같이 가자!", value: "용감한 모험가 친구랑 함께 가기",
        result: "모험가 친구가 배낭에서 물통을 꺼내 나눠 줬어. 함께라서 든든해!" },
    ],
    challengeSets: [
      { crisis: "진흙 구덩이에 발이 푹 빠짐",
        crisisIntro: "한창 가는데 푹! 발이 진흙 구덩이에 빠져 버렸어!",
        crisisQuestion: "발이 안 빠져! 이 진흙 구덩이, 어떻게 나가지?",
        solutions: [
          { id: "adventure.cs0.s0", display: "🪢 밧줄을 꽉 잡고 나오자!", value: "밧줄을 꽉 잡고 영차 빠져나오기", item: "밧줄",
            result: "밧줄을 꽉 잡고 영차영차! 진흙에서 쑥 빠져나왔어!" },
          { id: "adventure.cs0.s1", display: "🌿 긴 나뭇가지를 잡자!", value: "긴 나뭇가지를 잡고 폴짝 빠져나오기", item: "나뭇가지",
            result: "긴 나뭇가지를 잡고 폴짝! 진흙에서 빠져나왔어!" } ] },
      { crisis: "아기 곰이 길 한복판에서 잉잉 울며 길을 막음",
        crisisIntro: "그때 잉잉! 아기 곰이 길 한복판에 앉아 울고 있어!",
        crisisQuestion: "우는 아기 곰, 어떻게 달래 주지?",
        solutions: [
          { id: "adventure.cs1.s0", display: "🎵 자장가를 불러 주자!", value: "자장가를 불러서 아기 곰을 스르르 재우기", item: "자장가",
            result: "자장자장 노래하니까 아기 곰이 쿨쿨 잠들었어!" },
          { id: "adventure.cs1.s1", display: "🍯 꿀단지를 나눠 주자!", value: "꿀단지를 나눠 주고 아기 곰이랑 친구 되기", item: "꿀단지",
            result: "꿀을 나눠 주니까 아기 곰이 냠냠, 방긋 웃었어!" } ] },
      { crisis: "가시나무 덩굴이 길을 막음",
        crisisIntro: "가는 길에 그만, 따가운 가시덤불이 앞을 콕콕 막아섰어!",
        crisisQuestion: "따가운 가시덤불, 어떻게 지나가지?",
        solutions: [
          { id: "adventure.cs2.s0", display: "🧤 두꺼운 장갑으로 눕히자!", value: "두꺼운 장갑으로 가시를 살살 눕히기", item: "두꺼운 장갑",
            result: "두꺼운 장갑으로 살살 눕히니까 길이 열렸어!" },
          { id: "adventure.cs2.s1", display: "🍃 커다란 나뭇잎을 덮자!", value: "커다란 나뭇잎을 덮어서 길을 만들기", item: "커다란 나뭇잎",
            result: "커다란 나뭇잎을 덮으니까 폭신한 길이 생겼어!" } ] },
      { crisis: "높은 바위 언덕이 앞을 막음",
        crisisIntro: "어라? 커다란 바위 언덕이 길을 떡하니 막고 있어!",
        crisisQuestion: "이 바위 언덕, 어떻게 넘어가지?",
        solutions: [
          { id: "adventure.cs3.s0", display: "🗺️ 지도에서 다른 길을 찾자!", value: "보물 지도에서 돌아가는 길을 찾기", item: "보물 지도",
            result: "지도를 살펴보니까 옆으로 빙 돌아가는 길이 있었어! 찾았다!" },
          { id: "adventure.cs3.s1", display: "🪜 돌계단을 하나씩 오르자!", value: "돌계단을 하나씩 밟고 씩씩하게 오르기", item: "돌계단",
            result: "돌계단을 하나씩 영차영차! 씩씩하게 올라갔어!" } ] },
    ],
    advanceActions: [
      { id: "adventure.advance.0", label: "살금살금", qFrag: "살금살금 걸어가 볼까", display: "🤫 살금살금 걸어가자!", value: "살금살금 걸어가기",
        result: "살금살금, 발소리를 죽이고 걸으니까 어느새 성큼 가까워졌어!" },
      { id: "adventure.advance.1", label: "폴짝폴짝", qFrag: "폴짝폴짝 뛰어가 볼까", display: "🐸 폴짝폴짝 뛰어가자!", value: "폴짝폴짝 뛰어가기",
        result: "폴짝폴짝! 낙엽을 바스락바스락 밟으며 금방 가까워졌어!" },
      { id: "adventure.advance.2", label: "씩씩하게", qFrag: "씩씩하게 달려가 볼까", display: "🏃 씩씩하게 달려가자!", value: "씩씩하게 달려가기",
        result: "씩씩하게 달리니까 바람이 씽씽! 금세 가까워졌어!" },
      { id: "adventure.advance.3", label: "탐험 노래", qFrag: "탐험 노래 부르며 가 볼까", display: "🎵 탐험 노래 부르며 가자!", value: "탐험 노래를 부르며 가기",
        result: "랄랄라 탐험 노래! 부르다 보니 어느새 성큼 다가왔어!" },
    ],
    celebrateActions: [
      { id: "adventure.celebrate.0", label: "야호", qFrag: "야호 하고 외칠까", display: "📣 야호~ 하고 외치자!", value: "야호 하고 신나게 외치기",
        result: "야호~! 메아리가 신나게 대답해 줬어!" },
      { id: "adventure.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰니까 기분이 하늘까지 올라갔어!" },
      { id: "adventure.celebrate.2", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        result: "씰룩씰룩 엉덩이 춤! 웃음이 빵 터졌어!" },
      { id: "adventure.celebrate.3", label: "하이파이브", qFrag: "짝 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 하이파이브 소리가 숲에 울려 퍼졌어!" },
    ],
    restActions: [
      { id: "adventure.rest.0", label: "나무 그늘", qFrag: "나무 그늘에 앉아 쉴까", display: "🌳 나무 그늘에 앉아 쉬자!", value: "나무 그늘에 앉아 쉬기",
        result: "나무 그늘에 앉으니까 바람이 솔솔, 시원해…" },
      { id: "adventure.rest.1", label: "풀밭에 눕기", qFrag: "풀밭에 벌러덩 누울까", display: "🍃 풀밭에 벌러덩 눕자!", value: "풀밭에 벌러덩 누워 쉬기",
        result: "풀밭에 벌러덩! 구름이 뭉게뭉게 흘러가…" },
      { id: "adventure.rest.2", label: "곁에 앉기", qFrag: "곁에 꼭 붙어 앉을까", display: "🤗 곁에 꼭 붙어 앉자!", value: "곁에 꼭 붙어 앉아 쉬기",
        result: "곁에 꼭 붙어 앉으니까 마음이 몽글몽글 따뜻해…" },
      { id: "adventure.rest.3", label: "손잡고 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "손잡고 천천히 걸으니까 숲이 온통 포근해…" },
    ],
    farewellActions: [
      { id: "adventure.farewell.0", label: "약속", display: "🌈 또 탐험하자고 약속하자!", value: "또 탐험하자고 약속하기" },
      { id: "adventure.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
    ],
    frames: {
      farewellQuestion: "벌써 돌아갈 시간이라니! 아쉽다, 마지막으로 우리 뭘 할까?",
    },
    farewellSignal: "어느새 해님이 산 너머로 쏙 숨으려고 해. 하늘이 주황빛으로 물들었어… 집에 갈 시간인가 봐.",
    transitions: {
      S3: "그렇게 신나는 탐험이 이어지고 있었어. 바로 그때!",
      S4: "이제 거의 다 왔어! 마지막 고개를 넘는데, 어라?",
      S5: "탐험을 마친 우리는 처음 만난 곳으로 돌아왔어.",
    },
    climaxByGoal: [
      "우리가 나무 구멍에 손을 쏙 넣으니까 반짝! 보물 상자를 찾았다!",
      "우리가 집을 찾아 주니까 아기 토끼가 폴짝! 가족 품에 안겼어!",
      "우리가 마지막 언덕을 넘으니까 촤아! 무지개 폭포가 눈앞에 펼쳐졌어!",
      "우리가 마지막 조각을 딱 맞추니까 지도가 반짝! 완성됐어!",
    ],
    farewellByGoal: [
      "오늘 정말 고마워, {이름}. 네 덕분에 보물을 찾았어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 아기 토끼가 집에 갔어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 무지개 폭포를 찾았어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 지도가 완성됐어.",
    ],
  },
  magic: {
    backgrounds: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
    greetings: [
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 마법 숲이야. 쉿, 들려? 나무들이 반짝반짝 노래하고 있어!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 마법사 탑이야. 우와, 계단이 빙글빙글 하늘까지 이어져 있어!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 반짝 연못이야. 물방울이 통통 튀면서 반짝여!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 하늘 사탕성이야. 킁킁, 달콤한 냄새가 나!",
    ],
    invite: {
      bubble: "나 지금 막 신나는 마법 모험을 떠나려던 참이야! 너랑 같이 가면 백배 더 신날 텐데!",
      question: "나랑 같이 가 줄래? 우리 어떻게 출발할까?",
    },
    playActions: [
      { id: "magic.play.0", label: "점프 출발", qFrag: "셋 둘 하나 점프로 출발할까", display: "🌟 셋, 둘, 하나! 점프 출발!", value: "셋 둘 하나 점프로 출발하기",
        result: "셋, 둘, 하나 폴짝! 우리가 함께 뛰어오르니까, 저 앞에서 뭔가 반짝인 것 같아!" },
      { id: "magic.play.1", label: "지팡이 붕붕", qFrag: "지팡이를 붕붕 흔들며 출발할까", display: "🪄 지팡이 붕붕! 하고 출발!", value: "지팡이를 붕붕 흔들며 출발하기",
        result: "우리가 지팡이를 붕붕 흔드니까 파앗! 별가루가 휘날렸어! 어? 저기 뭔가 보여!" },
      { id: "magic.play.2", label: "출발 주문", qFrag: "수리수리 출발 주문을 외칠까", display: "✨ 수리수리 얍! 주문 출발!", value: "수리수리 출발 주문을 외치기",
        result: "우리가 수리수리 얍! 외치니까 팟! 불꽃이 반짝! 어, 저기… 뭔가 있는 것 같아!" },
      { id: "magic.play.3", label: "빙글빙글", qFrag: "빙글빙글 돌면서 출발할까", display: "🌀 빙글빙글 돌며 출발!", value: "빙글빙글 돌면서 출발하기",
        result: "우리가 빙글빙글 도니까 어질어질 어? 저쪽에 뭔가 반짝여!" },
    ],
    episodes: [
      { // 시드0 — "꺼진 아기 별" (요정의 별이 꺼졌다)
        sense: "그런데… 쉿. 어디서 훌쩍훌쩍 소리가 나. 누가 울고 있나 봐.",
        senseQuestion: "소리 나는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "magic.explore.0.a", display: "🤫 살금살금 다가가 보자!", value: "살금살금 다가가 보기",
            result: "살금살금… 다가가 보니 아! 꼬마 요정이 울고 있어!" },
          { id: "magic.explore.0.b", display: "📣 누구야~? 하고 불러 보자!", value: "누구야 하고 크게 불러 보기",
            result: "누구야~? 하고 부르니까, 풀숲에서 꼬마 요정이 훌쩍이며 고개를 내밀었어!" } ],
        situation: "\"내 아기 별이 깜깜하게 꺼져 버렸어…\" 라고 말하며, 요정이 훌쩍훌쩍 하늘 끝을 가리켰어.",
        crisisPick: [[0, 1], [0, 1]],
        midQuestions: ["아기 별이 있는 하늘 끝까지, 어떻게 가 볼까?", "요정이랑 손잡고, 어떻게 가 볼까?"],
        goalQuestion: "{이름:호격}, 우리 요정을 도와주자! 꺼진 아기 별을 켜 주러 갈까, 먼저 우는 요정부터 웃게 해 줄까?",
        goalResults: [
          "좋아, 아기 별을 켜 주러 가자! 요정이 눈물을 닦고 길을 가리켰어.",
          "좋아, 요정부터 웃게 해 주자! 요정 손을 꼭 잡고 함께 걷기로 했어." ],
        glimpses: [
          "저기 봐, 하늘 끝에 꺼진 아기 별이 보여! 거의 다 왔어!",
          "요정 얼굴이 조금씩 밝아지고 있어! 조금만 더 힘내자!" ],
        echoes: [
          "저 멀리서 요정도 폴짝폴짝 손을 흔들어. 하늘이 온통 반짝반짝해.",
          "요정이 까르르 웃으니까 저 하늘 아기 별도 반짝 눈을 떴어!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 아기 별도, 요정도 다시 웃게 됐어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 요정도, 아기 별도 다시 반짝이게 됐어." ],
        // [북 연동 2026-07-08] 완주 산출물 저작 — spec §① + 편집장 정정 2차(책=주인공 단독 세계, 아이는 표지 작가명만).
        // 요약 = 4문장(사건→주인공 출발→위기 되짚기→절정+그림책). 제목 = 시중 그림책 문법(①주인공 슬롯 ②사물/서사압축 ③말걸기·의성어·질문).
        summaries: [
          "마법 숲 꼬마 요정의 아기 별이 깜깜하게 꺼져 버렸어. {주인공:이가} 아기 별을 켜 주러 하늘 끝으로 떠났지. 뽀얀 구름 안개도, 발이 푹푹 빠지는 젤리 바닥도 씩씩하게 지나갔어. 드디어 하늘 끝에서 아기 별이 반짝! {주인공}의 모험이 그림책 한 권에 쏙 담겼어.",
          "아기 별이 꺼져 버려서 꼬마 요정이 훌쩍훌쩍 울고 있었어. {주인공:이가} 우는 요정을 웃게 해 주기로 마음먹었지. 구름 안개를 헤치고 젤리 바닥을 폴짝폴짝 건너면서도 요정 손을 꼭 잡았어. 요정이 까르르 웃자 아기 별도 반짝! 웃음 가득한 하루가 그림책이 됐어." ],
        titles: [
          ["{주인공}의 하늘 끝 별", "깜깜해진 아기 별", "아기 별아, 반짝!"],
          ["{주인공}하고 울보 요정", "울음 뚝, 별은 반짝", "요정님, 왜 울어요?"] ],
        bookIntro: [
          "나무들이 반짝반짝 노래하는 마법 숲, 하늘 한쪽의 아기 별 하나가 오늘따라 깜깜하게 꺼져 있다. {주인공:이가} 숲 입구에 들어선다",
          "마법 숲 어디선가 훌쩍이는 소리가 바람에 실려 온다. {주인공:이가} 고개를 갸웃하며 소리를 따라간다" ],
        bookEnding: [
          "다시 켜진 아기 별이 하늘 끝에서 반짝반짝 인사를 보낸다. 별빛을 가슴에 담고 포근하게 잠드는 밤이다",
          "까르르 웃는 요정과 반짝 눈을 뜬 아기 별이 함께 배웅한다. 웃음소리가 꿈속까지 포근하게 따라온다" ] },
      { // 시드1 — "잠든 소원 꽃" (꽃이 잠들어 요정이 슬프다)
        sense: "킁킁… 달콤한 꽃향기가 나. 그런데 어쩐지 향기가 힘이 없어.",
        senseQuestion: "향기 나는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "magic.explore.1.a", display: "🐾 발끝으로 콩콩 가 보자!", value: "발끝으로 콩콩 가 보기",
            result: "콩콩… 가 보니 아! 꼬마 요정이 훌쩍이며 앉아 있어!" },
          { id: "magic.explore.1.b", display: "🦋 나비처럼 팔랑팔랑 가 보자!", value: "나비처럼 팔랑팔랑 가 보기",
            result: "팔랑팔랑~ 가 보니 아! 꼬마 요정이 훌쩍이며 앉아 있어!" } ],
        situation: "\"소원 꽃이 잠들어서 소원을 빌 수가 없어…\" 라고 말하며, 요정이 꽃밭 끝 잠든 소원 꽃을 가리켰어.",
        crisisPick: [[1, 2], [1, 2]],
        midQuestions: ["요정이랑 손잡고, 어떻게 가 볼까?", "꽃밭 끝 소원 꽃한테, 어떻게 가 볼까?"],
        goalQuestion: "{이름:호격}, 우리 요정을 도와주자! 먼저 우는 요정을 웃게 해 줄까, 잠든 소원 꽃을 깨우러 갈까?",
        goalResults: [
          "좋아, 요정부터 웃게 해 주자! 요정 손을 꼭 잡고 함께 걷기로 했어.",
          "좋아, 소원 꽃을 깨우러 가자! 요정이 눈물을 닦고 꽃길을 가리켰어." ],
        glimpses: [
          "요정 얼굴이 조금씩 밝아지고 있어! 조금만 더 힘내자!",
          "저기 꽃밭 끝, 잠든 소원 꽃이 보여! 거의 다 왔어!" ],
        echoes: [
          "요정이 까르르 웃으니까 잠들었던 소원 꽃도 활짝 눈을 떴어!",
          "활짝 핀 꽃을 보고 요정도 방긋 웃었어. 달콤한 향기가 솔솔~" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 요정도, 소원 꽃도 활짝 웃게 됐어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 소원 꽃도, 요정도 다시 웃게 됐어." ],
        summaries: [
          "소원 꽃이 잠들어 버려서 꽃밭의 꼬마 요정이 훌쩍이고 있었어. {주인공:이가} 우는 요정부터 웃게 해 주기로 했지. 말랑말랑 젤리 바닥도, 바위만큼 커진 조약돌도 문제없었어. 요정이 까르르 웃자 잠든 소원 꽃도 활짝! 웃음이 꽃을 깨운 하루가 그림책이 됐어.",
          "꽃밭 끝 소원 꽃이 쿨쿨 잠들어 버렸어. {주인공:이가} 소원 꽃을 깨우러 꽃길을 나섰지. 젤리 바닥을 건너고, 커다래진 조약돌 사이도 지나갔어. 소원 꽃이 무지개빛으로 활짝! 달콤한 향기 가득한 하루가 그림책이 됐어." ],
        titles: [
          ["{주인공}의 꽃밭 요정", "웃음 꽃이 피었습니다", "까르르, 활짝!"],
          ["{주인공}의 소원 꽃", "잠꾸러기 소원 꽃", "일어나, 소원 꽃!"] ],
        bookIntro: [
          "계단이 빙글빙글 하늘까지 이어진 마법사 탑, 탑 아래 꽃밭의 달콤한 향기가 오늘은 어쩐지 힘이 없다. {주인공:이가} 꽃밭 앞에 다다른다",
          "마법사 탑 아래 꽃밭 끝, 소원 꽃 한 송이가 꾸벅꾸벅 잠들어 있다. {주인공:이가} 탑 앞에서 꽃밭을 바라본다" ],
        bookEnding: [
          "방긋 웃는 요정과 활짝 깨어난 소원 꽃이 나란히 손을 흔든다. 달콤한 꽃향기가 집으로 가는 길을 끝까지 따라온다",
          "무지개빛으로 활짝 핀 소원 꽃이 살랑살랑 배웅한다. 꽃향기를 한아름 안고 스르르 잠드는 밤이다" ] },
      { // 시드2 — "잠긴 반짝 문" (문이 잠겨 해님 빛이 못 들어와 꽃이 잠들었다)
        sense: "덜컹덜컹! 어디서 문 흔들리는 소리가 나.",
        senseQuestion: "소리 나는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "magic.explore.2.a", display: "🏃 다다다 뛰어가 보자!", value: "다다다 뛰어가 보기",
            result: "다다다! 뛰어가 보니 저기 커다란 반짝 문이 꽁꽁 잠긴 채 덜컹거리고 있어!" },
          { id: "magic.explore.2.b", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 가 보니 저기 커다란 반짝 문이 꽁꽁 잠긴 채 덜컹거리고 있어!" } ],
        situation: "문이 잠겨서 해님 빛이 못 들어온대. 그래서 문 앞 소원 꽃이 깜깜한 채 잠들어 버렸어…",
        crisisPick: [[2, 3], [2, 3]],
        midQuestions: ["잠든 소원 꽃한테, 어떻게 가 볼까?", "반짝 문까지, 어떻게 가 볼까?"],
        goalQuestion: "{이름:호격}, 우리 도와주자! 잠든 소원 꽃을 깨우러 갈까, 꽁꽁 잠긴 문을 열어 줄까?",
        goalResults: [
          "좋아, 소원 꽃을 깨우러 가자! 꽃이 있는 쪽으로 함께 출발!",
          "좋아, 문을 열어 주러 가자! 반짝 문 쪽으로 함께 출발!" ],
        glimpses: [
          "저기, 잠든 소원 꽃이 점점 가까워져! 거의 다 왔어!",
          "저기, 반짝 문이 점점 가까워져! 거의 다 왔어!" ],
        echoes: [
          "꽃이 활짝 피며 반짝 가루를 뿜으니까 철컥! 잠겼던 문도 스르르 열렸어!",
          "열린 문으로 해님 빛이 쏟아지니까 잠들었던 소원 꽃도 활짝 깨어났어!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 소원 꽃도 피고, 반짝 문도 열렸어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 반짝 문도 열리고, 소원 꽃도 깨어났어." ],
        summaries: [
          "반짝 문이 잠겨서 해님 빛이 못 들어오고, 문 앞 소원 꽃도 깜깜하게 잠들어 버렸어. {주인공:이는} 소원 꽃부터 깨워 주러 갔지. 바위만큼 커진 조약돌도, 하늘로 도망간 열쇠도 문제없었어. 꽃이 활짝 피자 잠긴 문도 철컥! 마법 같은 하루가 그림책에 쏙 담겼어.",
          "덜컹덜컹, 반짝 문이 꽁꽁 잠겨서 해님 빛이 못 들어왔어. {주인공:이가} 문을 열어 주러 반짝 연못을 건너갔지. 커져 버린 조약돌을 지나고, 도망간 열쇠도 다시 붙잡았어. 문이 활짝 열리자 해님 빛이 쏟아지고 소원 꽃도 깨어났어! 반짝반짝한 하루가 그림책이 됐어." ],
        titles: [
          ["{주인공}의 꽃 열쇠", "문을 연 소원 꽃", "활짝, 철컥!"],
          ["{주인공}의 반짝 문", "문 뒤의 해님", "열려라, 반짝 문!"] ],
        bookIntro: [
          "물방울이 통통 튀는 반짝 연못, 건너편 커다란 문 앞에 소원 꽃이 깜깜한 채 잠들어 있다. {주인공:이가} 연못가에 도착한다",
          "물방울이 통통 튀는 반짝 연못, 어디선가 덜컹덜컹 문 흔들리는 소리가 들려온다. {주인공:이가} 연못가에서 귀를 기울인다" ],
        bookEnding: [
          "활짝 핀 소원 꽃 뒤로, 열린 반짝 문에서 빛이 흘러나온다. 그 빛을 등에 받으며 하루가 포근하게 닫힌다",
          "활짝 열린 반짝 문틈에서 빛이 흘러나와 돌아가는 길을 비춘다. 깨어난 소원 꽃 향기와 함께 하루가 달콤하게 닫힌다" ] },
      { // 시드3 — "집 잃은 아기 별" (별이 문 밖에 갇혀 꺼져 간다)
        sense: "바들바들… 저기 작은 빛이 떨고 있어. 무슨 일이지?",
        senseQuestion: "떨리는 빛 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "magic.explore.3.a", display: "🏃 후다닥 달려가 보자!", value: "후다닥 달려가 보기",
            result: "후다닥! 달려가 보니 아기 별이 잠긴 문 앞에서 바들바들 떨고 있어!" },
          { id: "magic.explore.3.b", display: "🤫 살금살금 다가가 보자!", value: "살금살금 다가가 보기",
            result: "살금살금… 다가가 보니 아기 별이 잠긴 문 앞에서 바들바들 떨고 있어!" } ],
        situation: "\"집 문이 잠겨서 못 들어가…\" 라고 아기 별이 힘없이 말했어. 깜빡깜빡, 점점 빛을 잃어 가고 있어!",
        crisisPick: [[0, 3], [0, 3]],
        midQuestions: ["언덕 위 반짝 문까지, 어떻게 가 볼까?", "아기 별을 안고, 어떻게 가 볼까?"],
        goalQuestion: "{이름:호격}, 우리 아기 별을 도와주자! 잠긴 문을 열어 줄까, 먼저 꺼진 아기 별을 켜 줄까?",
        goalResults: [
          "좋아, 문을 열어 주자! 아기 별을 폭 안고, 문이 있는 언덕으로 출발!",
          "좋아, 먼저 아기 별을 켜 주자! 품에 꼭 안고 힘을 나눠 주며 걸었어." ],
        glimpses: [
          "저기 언덕 위, 반짝 문이 보여! 거의 다 왔어!",
          "품속 아기 별이 조금씩 따뜻해지고 있어! 조금만 더!" ],
        echoes: [
          "문이 활짝 열리자 아기 별이 반짝! 신나서 집으로 폴짝 들어갔어.",
          "환하게 켜진 아기 별이 문에 다가가니까 철컥! 문도 스르르 열렸어." ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 아기 별이 집으로 돌아갔어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 아기 별이 다시 반짝이게 됐어." ],
        summaries: [
          "집 문이 잠겨서 아기 별이 못 들어가고 바들바들 떨고 있었어. {주인공:이가} 아기 별을 폭 안고 언덕 위 문으로 떠났지. 뽀얀 구름 안개도, 포르르 도망간 열쇠도 문제없었어. 문이 활짝 열리자 아기 별이 폴짝 집으로! 포근한 하루가 그림책 한 권이 됐어.",
          "집에 못 들어간 아기 별이 깜빡깜빡 빛을 잃어 가고 있었어. {주인공:이가} 아기 별을 품에 꼭 안고 힘을 나눠 줬지. 구름 안개 속에서도, 열쇠가 도망갔을 때도 품속 별을 놓지 않았어. 아기 별이 환하게 반짝, 잠긴 문까지 철컥 열렸어! 따끈따끈한 하루가 그림책이 됐어." ],
        titles: [
          ["{주인공}하고 아기 별", "집 잃은 아기 별", "철컥! 어서 와, 아기 별"],
          ["{주인공}의 따끈따끈 별", "품속의 아기 별", "별아, 힘내!"] ],
        bookIntro: [
          "달콤한 냄새가 솔솔 나는 하늘 사탕성, 언덕 위 커다란 문이 꽁꽁 잠겨 있다. {주인공:이가} 사탕성 앞에 도착한다",
          "달콤한 냄새가 솔솔 나는 하늘 사탕성, 한쪽에서 작은 빛이 바들바들 떨고 있다. {주인공:이가} 빛을 향해 다가간다" ],
        bookEnding: [
          "집으로 돌아간 아기 별이 문 안에서 반짝 인사를 보낸다. 달콤한 사탕성의 하루가 포근하게 닫힌다",
          "다시 환해진 아기 별이 집 앞에서 반짝반짝 손을 흔든다. 품에 남은 따끈한 온기와 함께 스르르 잠드는 밤이다" ] },
    ],
    goals: [
      { id: "magic.goal.0", label: "아기 별 켜기", introFrag: "아기 별이 깜깜하게 꺼진 채 떨고 있어", qFrag: "꺼진 아기 별을 반짝 켜 줄까", display: "⭐ 꺼진 아기 별을 켜 주자!", value: "꺼진 아기 별을 다시 켜 주기",
        result: "좋아, 아기 별을 켜 주러 가자! 우리가 나서니까 아기 별이 깜빡깜빡 기대하는 것 같아!" },
      { id: "magic.goal.1", label: "요정 웃게 하기",  introFrag: "꼬마 요정이 훌쩍훌쩍 울고 있어", qFrag: "훌쩍훌쩍 우는 요정을 웃게 해 줄까", display: "🧚 우는 요정을 웃게 하자!", value: "우는 꼬마 요정을 웃게 하기",
        result: "좋아, 요정을 웃게 해 주자! 우리가 마음먹으니까 어디선가 훌쩍이는 소리가 가까워졌어!" },
      { id: "magic.goal.2", label: "소원 꽃 피우기",  introFrag: "소원 꽃이 꾸벅꾸벅 잠들어 있어", qFrag: "잠자는 소원 꽃을 활짝 깨워 줄까", display: "🌸 소원 꽃을 피우자!", value: "소원 꽃을 활짝 피우기",
        result: "좋아, 소원 꽃을 깨우러 가자! 우리가 걸음을 떼니까 달콤한 꽃향기가 살랑 불어왔어!" },
      { id: "magic.goal.3", label: "커다란 문 열기",  introFrag: "반짝 문이 꽁꽁 잠겨 있어", qFrag: "꽁꽁 잠긴 커다란 문을 열어 볼까", display: "🚪 커다란 문을 열자!", value: "반짝이는 커다란 문을 열기",
        result: "좋아, 커다란 문을 열러 가자! 우리가 다가가니까 문이 반짝반짝 두근거렸어!" },
    ],
    helpers: [
      { id: "magic.helper.0", label: "아기 유니콘", introFrag: "아기 유니콘이 뚜벅뚜벅 걸어왔어", qFrag: "아기 유니콘 등에 타고 갈까", display: "🦄 아기 유니콘이랑 같이 가자!", value: "반짝이는 아기 유니콘이랑 함께 가기",
        result: "아기 유니콘이 등을 내밀어 줬어! 등을 꽉 잡으니까 두근두근 신난다!" },
      { id: "magic.helper.1", label: "부엉이",  introFrag: "부엉이가 푸드덕 내려앉았어", qFrag: "부엉이랑 부엉부엉 노래하며 갈까", display: "🦉 부엉이랑 같이 가자!", value: "지혜로운 부엉이랑 함께 가기",
        result: "부엉이가 푸드덕 날아와 앞장섰어! 부엉부엉 노래하니까 길이 즐거워!" },
      { id: "magic.helper.2", label: "아기 용", introFrag: "아기 용이 포르르 날아왔어", qFrag: "아기 용이랑 하늘하늘 날아갈까", display: "🐲 아기 용이랑 같이 가자!", value: "귀여운 아기 용이랑 함께 가기",
        result: "아기 용이 신나서 꼬리를 살랑살랑! 함께 가니까 마음이 든든해!" },
      { id: "magic.helper.3", label: "마법사 할머니",  introFrag: "마법사 할머니가 빗자루를 타고 슝 나타났어", qFrag: "할머니 빗자루 타고 두둥실 날아갈까", display: "🔮 마법사 할머니랑 같이 가자!", value: "다정한 마법사 할머니랑 함께 가기",
        result: "마법사 할머니가 빗자루를 태워 줬어! 두둥실~ 배가 간질간질해!" },
    ],
    challengeSets: [
      { crisis: "뽀얀 구름 안개가 길을 막음",
        crisisIntro: "앗, 가는 길인데 스르르! 뽀얀 구름 안개가 몰려와서 앞이 하나도 안 보여!",
        crisisQuestion: "이 뽀얀 안개, 어떻게 지나가지?",
        solutions: [
          { id: "magic.cs0.s0", display: "🪄 지팡이로 바람을 부르자!", value: "지팡이를 휘둘러서 바람을 부르기", item: "마법 지팡이",
            result: "우리가 지팡이를 휘두르니까 휘잉! 바람이 안개를 후 불어 줬어! 네 덕분이야!" },
          { id: "magic.cs0.s1", display: "⭐ 별가루로 길을 밝히자!", value: "별가루를 뿌려서 반짝 길을 만들기", item: "별가루",
            result: "우리가 별가루를 뿌리니까 반짝! 안개 속에 빛나는 길이 생겼어!" } ] },
      { crisis: "바닥이 끈적한 젤리로 변함",
        crisisIntro: "한창 신나게 가는데 출렁! 바닥이 몽땅 말랑말랑 젤리로 변했어!",
        crisisQuestion: "으악, 발이 푹푹 빠져! 말랑말랑 젤리 바닥, 어떻게 건너가지?",
        solutions: [
          { id: "magic.cs1.s0", display: "🫧 커다란 비눗방울을 타자!", value: "커다란 비눗방울을 타고 둥둥 건너가기", item: "비눗방울 총",
            result: "커다란 비눗방울을 타니까 둥둥! 젤리 바닥을 폴짝 건넜어!" },
          { id: "magic.cs1.s1", display: "🍭 사탕 징검다리를 놓자!", value: "커다란 사탕을 놓아서 징검다리 만들기", item: "커다란 사탕",
            result: "우리가 커다란 사탕을 퐁퐁 놓으니까, 달콤한 징검다리가 생겼어!" } ] },
      { crisis: "물건들이 엄청 크게 커져 버림",
        crisisIntro: "마법 숲이 장난을 치나 봐! 갑자기 물건들이 쑥쑥 커져서, 조약돌이 바위만 해졌어!",
        crisisQuestion: "우와앗, 다 커져 버렸어! 어떻게 다시 작게 만들지?",
        solutions: [
          { id: "magic.cs2.s0", display: "🪞 요술 거울로 비추자!", value: "요술 거울로 비춰서 다시 작게 만들기", item: "요술 거울",
            result: "우리가 요술 거울로 비추니까 쓩! 물건들이 도로 작아졌어!" },
          { id: "magic.cs2.s1", display: "🪄 반대 주문을 외우자!", value: "반대 주문을 외워서 원래대로 되돌리기", item: "반대 주문",
            result: "우리가 반대 주문을 외우니까 뿅! 전부 원래 크기로 돌아왔어!" } ] },
      { crisis: "마법 열쇠가 하늘로 포르르 날아감",
        crisisIntro: "문 앞에 거의 다 왔는데, 반짝 열쇠가 포르르! 날개를 펴고 하늘로 도망갔어!",
        crisisQuestion: "앗, 열쇠가 도망가! 어떻게 다시 붙잡지?",
        solutions: [
          { id: "magic.cs3.s0", display: "⭐ 별가루로 멈추자!", value: "별가루를 뿌려서 열쇠를 뚝 멈추기", item: "별가루",
            result: "우리가 별가루를 뿌리니까 열쇠가 뚝! 멈췄어. 얼른 두 손으로 꽉 잡았어!" },
          { id: "magic.cs3.s1", display: "🫧 비눗방울로 감싸자!", value: "비눗방울로 열쇠를 폭 감싸서 데려오기", item: "비눗방울",
            result: "우리가 비눗방울을 뿅! 쏘니까 열쇠가 방울 안에 쏙 갇혔어. 이제 못 도망가!" } ] },
    ],
    advanceActions: [
      { id: "magic.advance.0", label: "살금살금", qFrag: "살금살금 걸어가 볼까", display: "🤫 살금살금 걸어가자!", value: "살금살금 걸어가기",
        result: "우리가 살금살금 걸으니까, 어느새 목적지가 성큼 가까워졌어!" },
      { id: "magic.advance.1", label: "폴짝폴짝", qFrag: "폴짝폴짝 뛰어가 볼까", display: "🐸 폴짝폴짝 뛰어가자!", value: "폴짝폴짝 뛰어가기",
        result: "폴짝, 폴짝! 우리가 뛸 때마다 별가루가 통통 튀었어!" },
      { id: "magic.advance.2", label: "씩씩하게", qFrag: "씩씩하게 달려가 볼까", display: "🏃 씩씩하게 달려가자!", value: "씩씩하게 달려가기",
        result: "우리가 씩씩하게 달리니까, 바람이 씽씽 응원해 줬어!" },
      { id: "magic.advance.3", label: "노래하며", qFrag: "신나는 노래 부르며 갈까", display: "🎵 노래 부르며 가자!", value: "신나는 노래를 부르며 가기",
        result: "우리가 노래를 부르니까, 발걸음이 가벼워졌어!" },
    ],
    celebrateActions: [
      { id: "magic.celebrate.0", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        result: "우리가 엉덩이를 씰룩씰룩 흔드니까, 별들도 따라서 춤췄어!" },
      { id: "magic.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰어오르니까 별가루가 팡팡 터졌어!" },
      { id: "magic.celebrate.2", label: "빙글빙글", qFrag: "손잡고 빙글빙글 돌까", display: "🤝 손잡고 빙글빙글 돌자!", value: "손잡고 빙글빙글 돌기",
        result: "우리가 손잡고 빙글빙글 도니까, 웃음이 멈추지 않았어!" },
      { id: "magic.celebrate.3", label: "하이파이브", qFrag: "짝! 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 하이파이브 소리에 온 세상이 반짝 웃었어!" },
    ],
    restActions: [
      { id: "magic.rest.0", label: "별빛 아래", qFrag: "별빛 아래 잠깐 누울까", display: "🌙 별빛 아래 누워 쉬자!", value: "별빛 아래 누워 쉬기",
        result: "별빛 아래 누우니까, 포근한 이불을 덮은 것 같아…" },
      { id: "magic.rest.1", label: "손잡고 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "우리가 손잡고 걸으니까, 온 세상이 따뜻하게 반짝였어…" },
      { id: "magic.rest.2", label: "곁에 앉기", qFrag: "친구 곁에 꼭 붙어 앉을까", display: "🤗 곁에 꼭 붙어 앉자!", value: "친구 곁에 꼭 붙어 앉기",
        result: "우리가 곁에 꼭 붙어 앉으니까, 마음이 몽글몽글 포근해…" },
      { id: "magic.rest.3", label: "기지개", qFrag: "기지개를 쭉 켜 볼까", display: "😴 기지개를 쭉 켜자!", value: "기지개를 쭉 켜기",
        result: "기지개를 쭈욱 켜니까, 몸이 노곤노곤 풀렸어…" },
    ],
    farewellActions: [
      { id: "magic.farewell.0", label: "약속", display: "🌈 또 만나자고 약속하자!", value: "또 만나자고 약속하기" },
      { id: "magic.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
    ],
    transitions: {
      S3: "한 걸음 한 걸음, 목적지가 점점 가까워지고 있었어. 바로 그때!",
      S4: "이제 거의 다 왔어! 마지막 고개를 넘는데 어라?",
      S5: "모험을 마친 우리는 처음 만난 곳으로 돌아왔어.",
    },
    climaxByGoal: [
      "드디어 도착! 우리가 아기 별을 살살 쓰다듬으니까 반짝! 다시 환하게 켜졌어!",
      "우리가 웃긴 표정을 지어 보이니까 까르르! 요정이 눈물을 닦고 활짝 웃었어!",
      "우리가 살살 쓰다듬으니까 소원 꽃이 활짝! 무지개빛으로 피어났어!",
      "우리가 손을 대니까 철컥! 커다란 문이 스르르 열렸어!",
    ],
    frames: {
      farewellQuestion: "벌써 갈 시간이라니, 너무 아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?",
    },
    farewellSignal: "어느새 달님이 방긋 떠올랐어. 별들이 졸린 듯 깜빡깜빡… 이제 집에 갈 시간인가 봐.",
    farewellByGoal: [
      "저기 봐, 네가 켜 준 아기 별이 반짝반짝 인사해. 정말 고마워, {이름}!",
      "저기 봐, 요정이 아직도 방글방글 웃고 있어. {이름} 덕분이야. 정말 고마워!",
      "활짝 핀 소원 꽃이 우리한테 손을 흔들어. {이름}, 네가 깨워 준 꽃이야. 고마워!",
      "열린 문틈으로 반짝이는 빛이 계속 흘러나와. {이름}, 네가 열어 준 문이야. 고마워!",
    ],
  },
  // [완전저작 2026-07-07] family = 두 번째 저작 테마. 레지스터: 포근+장난 (집 안의 아늑한 소동 — "모험" 금지).
  // 시드 이야기: s0 할머니 깜짝 파티(거실) · s1 사라진 인형들(부엌) · s2 나무에 걸린 호랑이(마당) · s3 아빠 힘내세요 작전(침대방)
  family: {
    backgrounds: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
    greetings: [
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 우리 집 거실이야. 소파가 폭신폭신해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 우리 집 부엌이야. 킁킁, 고소한 냄새가 솔솔 나!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 우리 집 마당이야. 그네가 삐걱삐걱 노래하고 있어!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 포근한 침대 방이야. 이불이 구름처럼 몽실몽실해!",
    ],
    invite: {
      bubble: "나 지금 막 집에서 재미있는 놀이를 시작하려던 참이야! 너랑 같이 하면 백배 더 재밌을 텐데!",
      question: "나랑 같이 놀아 줄래? 우리 어떻게 시작할까?",
    },
    playActions: [
      { id: "family.play.0", label: "손뼉 짝짝", qFrag: "손뼉을 짝짝 치며 시작할까", display: "👏 손뼉 짝짝! 치고 시작!", value: "손뼉을 짝짝 치며 시작하기",
        result: "짝짝! 함께 손뼉을 마주치며 놀이를 시작해 보자! 어? 그런데 무슨 소리가 들리는 것 같아." },
      { id: "family.play.1", label: "폴짝 점프", qFrag: "폴짝 뛰며 시작할까", display: "🐸 폴짝! 뛰며 시작!", value: "폴짝 뛰며 시작하기",
        result: "폴짝! 신나게 뛰어오르니까 놀이 시작! 어? 그런데 저쪽에서 무슨 소리가 나." },
      { id: "family.play.2", label: "하이파이브", qFrag: "셋 둘 하나 하이파이브로 시작할까", display: "🖐️ 셋, 둘, 하나! 하이파이브!", value: "셋 둘 하나 하이파이브로 시작하기",
        result: "짝! 하이파이브 소리가 울리니까 놀이 시작! 어? 그런데 어디서 무슨 소리가 들려." },
      { id: "family.play.3", label: "살금살금", qFrag: "발끝으로 살금살금 시작할까", display: "🤫 발끝으로 살금살금 시작!", value: "발끝으로 살금살금 시작하기",
        result: "살금살금… 발끝으로 걷다 보니까, 어? 어디서 무슨 소리가 들리는 것 같아." },
    ],
    episodes: [
      { // 시드0 (거실) — "할머니 깜짝 파티" (A=깜짝 파티 / B=곰인형 찾기)
        sense: "훌쩍훌쩍… 소파 뒤에서 작게 우는 소리가 나.",
        senseQuestion: "소리 나는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "family.explore.0.a", display: "🤫 살금살금 다가가 보자!", value: "살금살금 다가가 보기",
            result: "살금살금… 소파 뒤를 보니까, 동생이 앉아 있어!" },
          { id: "family.explore.0.b", display: "📣 왜 울어~? 하고 물어보자!", value: "왜 울어 하고 다정하게 물어보기",
            result: "왜 울어~? 하고 다정하게 물으니까, 동생이 훌쩍이며 고개를 들었어!" } ],
        situation: "\"내 곰인형이 없어졌어…\" 하며 울고 있네… 앗, 근데 오늘은 할머니 깜짝 파티를 여는 날이야!",
        goalQuestion: "{이름:호격}, 우리 할머니 깜짝 파티부터 준비할까, 먼저 동생 곰인형을 찾아 줄까?",
        crisisPick: [[0, 1], [0, 1]],
        crisisIntros: [
          [ "앗, 그런데 삐거덕! 현관문 열리는 소리가 나. 누가 오나 봐!",
            "풍선을 달다가 그만, 팔꿈치가 탁! 쌓아 둔 장난감 탑이 기우뚱!" ],
          [ "구석구석 찾는데 삐거덕! 현관문 소리가 났어. 깜짝 파티가 들키면 안 되는데!",
            "소파 밑을 살피다가 그만, 발끝이 탁! 쌓아 둔 장난감 탑이 기우뚱!" ] ],
        goalResults: [
          "좋아, 깜짝 파티부터 준비하자! 동생도 눈물을 닦고 씩씩하게 고개를 끄덕였어.",
          "좋아, 곰인형부터 찾아 주자! 동생 손을 꼭 잡고 찾기 놀이 시작!" ],
        glimpses: [
          "좋아, 이제 본격적으로 파티 준비를 하자!",
          "곰인형은 어디 숨었을까? 집 안 구석구석 찾아보자!" ],
        mids: [
          { question: "뭐부터 준비할까?", options: [
            { id: "family.ep0.mid0.a", display: "🎈 풍선을 후후 불자!", value: "풍선을 후후 불기",
              result: "후우후우! 알록달록 풍선이 커다래졌어! 점점 파티 같아져!" },
            { id: "family.ep0.mid0.b", display: "🎉 고깔모자를 접자!", value: "고깔모자를 접기",
              result: "쓱싹쓱싹! 뾰족 고깔모자 완성! 점점 파티 같아져!" } ] },
          { question: "어디부터 찾아볼까?", options: [
            { id: "family.ep0.mid1.a", display: "🛏️ 침대 밑을 들여다보자!", value: "침대 밑을 들여다보기",
              result: "침대 밑에서 반짝, 뭔가 보이는 것 같아! 가까워졌어!" },
            { id: "family.ep0.mid1.b", display: "🪟 커튼 뒤를 살펴보자!", value: "커튼 뒤를 살펴보기",
              result: "커튼이 볼록볼록? 뭔가 숨어 있는 것 같아!" } ] } ],
        climaxes: [
          "딩동! 마침 할머니가 오셨어! 우리가 짜잔! 하고 외치니까 다들 와아, 박수를 쳐 줬어!",
          "우리가 구석을 살짝 들여다보니까 곰인형이 빼꼼! 드디어 찾았다! 동생이 와아 웃었어!" ],
        echoes: [
          "동생 품에는 어느새 곰인형이 안겨 있어. 다 같이 웃으니까 집이 더 포근해.",
          "곰인형을 꼭 안은 동생이 방긋방긋. 할머니 깜짝 파티도 신나게 열렸어!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 할머니도 동생도 활짝 웃었어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 곰인형도 찾고 파티도 성공했어." ] },
      { // 시드1 (부엌) — "사라진 인형들" (A=곰인형 찾기 / B=호랑이 인형 구출)
        sense: "그런데… 어? 부엌 앞에서 동생이 고개를 갸웃갸웃, 두리번거리고 있어.",
        senseQuestion: "동생한테 어떻게 가 볼까?",
        approaches: [
          { id: "family.explore.1.a", display: "🐸 콩콩 뛰어가 보자!", value: "콩콩 뛰어가 보기",
            result: "콩콩! 뛰어가니까 동생이 우리를 보고 울상을 지었어!" },
          { id: "family.explore.1.b", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 다가가니까 동생이 우리를 보고 울상을 지었어!" } ],
        situation: "\"숨바꼭질하다가 인형들을 숨겼는데, 어디였는지 까먹었어!\" 라고 울상이야. 곰인형은 꽁꽁 숨었고, 호랑이 인형은 높은 찬장 위에 있대!",
        goalQuestion: "{이름:호격}, 우리 같이 찾아 주자! 꽁꽁 숨은 곰인형부터 찾을까, 높은 곳 호랑이 인형부터 구할까?",
        crisisPick: [[1, 3], [1, 3]],
        crisisIntros: [
          [ "찾기 시작하자마자 그만, 발끝이 탁! 옆에 쌓아 둔 장난감 탑이 기우뚱!",
            "그때 딸깍! 갑자기 불이 꺼져서 부엌이 깜깜해졌어!" ],
          [ "찬장 쪽으로 서둘러 가다가 그만, 발끝이 탁! 옆의 장난감 탑이 기우뚱!",
            "그때 딸깍! 갑자기 불이 꺼져서 아무것도 안 보여!" ] ],
        goalResults: [
          "좋아, 곰인형부터 찾자! 동생이 마지막으로 논 곳을 가리켰어.",
          "좋아, 호랑이 인형부터 구하자! 저기 높은 찬장 위, 호랑이가 보여." ],
        glimpses: [
          "곰인형은 어디 숨었을까? 부엌 구석구석 찾아보자!",
          "저기 높은 찬장 위, 호랑이가 우리를 내려다보고 있어!" ],
        mids: [
          { question: "어디부터 찾아볼까?", options: [
            { id: "family.ep1.mid0.a", display: "🍳 싱크대 아래를 열어 보자!", value: "싱크대 아래를 열어 보기",
              result: "끼익, 열어 보니까… 갈색 발바닥이 살짝! 가까워졌어!" },
            { id: "family.ep1.mid0.b", display: "🧺 바구니 속을 뒤져 보자!", value: "바구니 속을 뒤져 보기",
              result: "부스럭부스럭! 바구니 속에서 뭔가 만져지는 것 같아!" } ] },
          { question: "높은 찬장까지 어떻게 올라가지?", options: [
            { id: "family.ep1.mid1.a", display: "🪑 의자를 조심조심 놓자!", value: "의자를 조심조심 놓고 올라가기",
              result: "의자를 딛고 올라서니까 호랑이가 코앞이야!" },
            { id: "family.ep1.mid1.b", display: "🥄 긴 주걱으로 살살 밀자!", value: "긴 주걱으로 살살 밀기",
              result: "주걱을 쭉 뻗으니까 호랑이가 조금씩 앞으로 나와!" } ] } ],
        climaxes: [
          "우리가 식탁보를 살짝 들추니까 곰인형이 빼꼼! 드디어 찾았다!",
          "우리가 두 팔을 쭉 뻗으니까 호랑이 인형이 폭 안겼어! 구출 성공!" ],
        echoes: [
          "곰인형도 호랑이 인형도 제자리로! 동생이 인형 둘을 꼭 안고 방긋 웃었어.",
          "호랑이도 곰인형도 무사히 돌아왔어! 동생이 신나서 폴짝폴짝 뛰었어." ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 인형들이 다 집으로 돌아왔어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 동생이 다시 웃게 됐어." ] },
      { // 시드2 (마당) — "나무에 걸린 호랑이" (A=호랑이 인형 구출 / B=간식 배달)
        sense: "그런데… 대롱대롱? 나무 위에서 뭔가 흔들흔들 매달려 있어.",
        senseQuestion: "나무 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "family.explore.2.a", display: "🏃 다다다 뛰어가 보자!", value: "다다다 뛰어가 보기",
            result: "다다다! 뛰어가 보니까 호랑이 인형이 나뭇가지에 대롱대롱 매달려 있어!" },
          { id: "family.explore.2.b", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 가 보니까 호랑이 인형이 나뭇가지에 대롱대롱 매달려 있어!" } ],
        situation: "그네 타고 놀다가 호랑이 인형이 휙 날아갔나 봐. 마침 마당에서 일하시는 엄마 간식 시간도 됐어!",
        goalQuestion: "{이름:호격}, 우리 뭐부터 할까? 나무에 걸린 호랑이부터 구해 줄까, 엄마께 간식부터 갖다드릴까?",
        crisisPick: [[1, 2], [1, 2]],
        crisisIntros: [
          [ "나무 아래로 달려가다가 그만, 툭! 마당에 쌓아 둔 장난감 탑을 건드렸어!",
            "그때 앙! 동생이 호랑이 인형을 저도 안고 싶다고 울음을 터트렸어!" ],
          [ "부엌으로 서둘러 가다가 그만, 발끝이 탁! 마당의 장난감 탑을 건드렸어!",
            "그때 앙! 간식 냄새를 맡은 동생이 저도 달라고 울음을 터트렸어!" ] ],
        goalResults: [
          "좋아, 호랑이부터 구하자! 나무 아래로 가서 두 팔을 걷어붙였어.",
          "좋아, 간식부터 배달하자! 쟁반에 간식을 소복소복 담았어." ],
        glimpses: [
          "나뭇가지 위 호랑이가 보여. 호랑이야, 조금만 기다려!",
          "부엌에 맛있는 게 잔뜩 있어. 엄마가 좋아하실 거야!" ],
        mids: [
          { question: "나무 위 호랑이를 어떻게 구할까?", options: [
            { id: "family.ep2.mid0.a", display: "🧹 긴 빗자루로 살살 밀자!", value: "긴 빗자루로 살살 밀기",
              result: "빗자루를 쭉 뻗으니까 호랑이가 흔들흔들, 조금씩 내려와!" },
            { id: "family.ep2.mid0.b", display: "🫳 목말 타고 손을 뻗자!", value: "목말을 타고 손을 뻗기",
              result: "목말을 타고 올라가니까 호랑이가 코앞이야!" } ] },
          { question: "어떤 간식을 담아 갈까?", options: [
            { id: "family.ep2.mid1.a", display: "🍪 고소한 쿠키를 담자!", value: "고소한 쿠키를 담기",
              result: "쟁반에 쿠키가 소복소복! 고소한 냄새가 솔솔 나!" },
            { id: "family.ep2.mid1.b", display: "🍓 달콤한 딸기를 담자!", value: "달콤한 딸기를 담기",
              result: "쟁반에 딸기가 소복소복! 달콤한 냄새가 솔솔 나!" } ] } ],
        climaxes: [
          "우리가 두 팔을 쭉 뻗으니까 호랑이 인형이 폭 안겼어! 구출 성공!",
          "우리가 간식 쟁반을 살며시 내미니까 엄마가 냠냠! 세상에서 제일 맛있대!" ],
        echoes: [
          "호랑이를 구하고 나니 엄마가 간식을 내오셨어. 다 같이 마당에서 냠냠!",
          "간식을 드신 엄마가 호랑이 인형도 내려 주셨어. 다 같이 마당에서 활짝!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 호랑이도 구하고 엄마도 웃으셨어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 엄마도 호랑이도 행복해졌어." ] },
      { // 시드3 (침대방) — "아빠 힘내세요 작전" (A=간식 배달 / B=깜짝 파티)
        sense: "그런데… 쉿. 방에서 아빠가 후유, 하고 큰 숨을 쉬는 소리가 들려.",
        senseQuestion: "방 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "family.explore.3.a", display: "🤫 발끝으로 살짝 가 보자!", value: "발끝으로 살짝 가 보기",
            result: "발끝으로 살짝… 문틈으로 보니까 아빠가 피곤한 얼굴로 앉아 있어." },
          { id: "family.explore.3.b", display: "🚪 똑똑 노크해 보자!", value: "똑똑 노크해 보기",
            result: "똑똑! 노크하니까 아빠가 피곤한 얼굴로 살짝 웃어 보였어." } ],
        situation: "일을 많이 해서 아빠가 지쳤나 봐. 우리가 아빠를 힘나게 해 주자!",
        goalQuestion: "{이름:호격}, 아빠를 어떻게 힘나게 할까? 맛있는 간식을 배달할까, 깜짝 응원 파티를 열까?",
        crisisPick: [[3, 0], [3, 0]],
        crisisIntros: [
          [ "부엌으로 가는데 딸깍! 불이 꺼져서 복도가 깜깜해졌어!",
            "그때 삐거덕! 방문 열리는 소리! 아빠가 나오시나 봐. 들키면 안 돼!" ],
          [ "조용조용 준비하는데 딸깍! 불이 꺼져서 방이 깜깜해졌어!",
            "그때 삐거덕! 문 열리는 소리! 아빠가 나오시나 봐. 들키면 안 돼!" ] ],
        goalResults: [
          "좋아, 간식 배달 작전! 부엌으로 살금살금, 맛있는 걸 찾으러 갔어.",
          "좋아, 깜짝 응원 파티다! 아빠 몰래 조용조용 준비를 시작했어." ],
        glimpses: [
          "부엌에 맛있는 게 잔뜩 있어. 아빠가 뭘 좋아하실까?",
          "좋아, 아빠 몰래 응원 파티를 준비하자!" ],
        mids: [
          { question: "어떤 간식을 준비할까?", options: [
            { id: "family.ep3.mid0.a", display: "🍪 고소한 쿠키를 담자!", value: "고소한 쿠키를 담기",
              result: "쟁반에 쿠키가 소복소복! 이제 아빠 방으로 조심조심!" },
            { id: "family.ep3.mid0.b", display: "🍓 달콤한 딸기를 담자!", value: "달콤한 딸기를 담기",
              result: "쟁반에 딸기가 소복소복! 이제 아빠 방으로 조심조심!" } ] },
          { question: "뭐부터 준비할까?", options: [
            { id: "family.ep3.mid1.a", display: "🎈 풍선을 후후 불자!", value: "풍선을 후후 불기",
              result: "후우후우! 알록달록 풍선이 커다래졌어! 점점 파티 같아져!" },
            { id: "family.ep3.mid1.b", display: "✏️ 응원 카드를 그리자!", value: "응원 카드를 그리기",
              result: "쓱쓱싹싹! 아빠 힘내세요, 멋진 카드 완성!" } ] } ],
        climaxes: [
          "우리가 쟁반을 살며시 내미니까 아빠가 냠냠! 힘이 불끈 난대!",
          "우리가 짜잔! 하고 외치니까 아빠가 깜짝! 그리고 활짝 웃었어. 피곤이 싹 달아났대!" ],
        echoes: [
          "간식을 드신 아빠가 우리를 꼭 안아 줬어. 방 안이 웃음으로 가득해.",
          "짜잔! 소리에 아빠가 활짝 웃었어. 피곤이 싹 달아났대!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 아빠가 힘이 났대.",
          "오늘 정말 고마워, {이름}. 네 덕분에 아빠 얼굴에 웃음이 돌아왔어." ] },
    ],
    goals: [
      { id: "family.goal.0", label: "깜짝 파티", qFrag: "몰래 깜짝 파티를 열까", display: "🎉 깜짝 파티를 열자!", value: "가족 몰래 깜짝 파티를 열기",
        result: "좋아, 깜짝 파티를 준비하자! 두근두근, 벌써 신난다!" },
      { id: "family.goal.1", label: "곰인형 찾기", qFrag: "꽁꽁 숨은 곰인형을 찾을까", display: "🧸 숨은 곰인형을 찾자!", value: "숨어 버린 곰인형을 찾기",
        result: "좋아, 곰인형을 찾자! 찾기 놀이 시작!" },
      { id: "family.goal.2", label: "호랑이 인형 구출", qFrag: "호랑이 인형을 구해 줄까", display: "🐯 호랑이 인형을 구하자!", value: "높은 곳에 갇힌 호랑이 인형을 구하기",
        result: "좋아, 호랑이 인형을 구하러 가자! 조금만 기다려, 호랑이야!" },
      { id: "family.goal.3", label: "간식 배달", qFrag: "맛있는 간식을 배달할까", display: "🍪 간식을 배달하자!", value: "가족에게 맛있는 간식을 배달하기",
        result: "좋아, 간식 배달 출동! 냠냠, 생각만 해도 맛있다!" },
    ],
    helpers: [
      { id: "family.helper.0", label: "엄마", introFrag: "엄마가 빼꼼 고개를 내밀었어", qFrag: "엄마랑 손잡고 같이 할까", display: "👩 엄마랑 같이 하자!", value: "다정한 엄마랑 함께 하기",
        result: "엄마가 우리 머리를 쓰다듬어 줬어. 든든한 우리 편이 생겼다!" },
      { id: "family.helper.1", label: "아빠", introFrag: "아빠가 성큼성큼 다가왔어", qFrag: "아빠 목말을 타고 같이 할까", display: "👨 아빠랑 같이 하자!", value: "든든한 아빠랑 함께 하기",
        result: "아빠가 목말을 태워 줬어! 우와, 온 집이 다 보여!" },
      { id: "family.helper.2", label: "강아지", introFrag: "강아지가 꼬리를 살랑살랑 흔들며 달려왔어", qFrag: "강아지랑 같이 갈까", display: "🐶 강아지랑 같이 하자!", value: "귀여운 강아지랑 함께 하기",
        result: "강아지가 신나서 빙글빙글! 든든한 친구가 생겼다!" },
      { id: "family.helper.3", label: "할머니", introFrag: "할머니가 방긋 웃으며 오셨어", qFrag: "할머니랑 도란도란 같이 할까", display: "👵 할머니랑 같이 하자!", value: "포근한 할머니랑 함께 하기",
        result: "할머니가 우리 손을 꼭 잡아 주셨어. 마음이 포근포근해!" },
    ],
    challengeSets: [
      { crisis: "누군가 현관문을 열고 들어옴",
        crisisIntro: "앗, 그런데 삐거덕! 현관문 열리는 소리가 나. 누가 오나 봐!",
        crisisQuestion: "들키면 깜짝 놀이가 끝나 버려! 어디에 숨지?",
        solutions: [
          { id: "family.cs0.s0", display: "🎈 커다란 풍선 뒤에 숨자!", value: "커다란 풍선 뒤에 살짝 숨기", item: "커다란 풍선",
            result: "풍선 뒤에 쏙! 숨죽이고 기다리니까 무사히 넘어갔어!" },
          { id: "family.cs0.s1", display: "🛋️ 소파 뒤로 살금살금 숨자!", value: "소파 뒤로 살금살금 숨기", item: "소파",
            result: "소파 뒤에 쏙! 조용조용, 아무도 우리를 못 봤어!" } ] },
      { crisis: "장난감 탑이 흔들흔들 쓰러지려고 함",
        crisisIntro: "그런데 흔들흔들! 쌓아 둔 장난감 탑이 기우뚱, 넘어지려고 해!",
        crisisQuestion: "장난감 탑이 넘어지겠어! 어떻게 받아 주지?",
        solutions: [
          { id: "family.cs1.s0", display: "🛏️ 포근한 담요로 받자!", value: "포근한 담요를 펼쳐서 폭 받기", item: "포근한 담요",
            result: "담요를 펼치니까 폭! 장난감들이 담요 위로 포옥 내려앉았어!" },
          { id: "family.cs1.s1", display: "🧸 푹신한 곰인형으로 받치자!", value: "푹신한 곰인형으로 살짝 받치기", item: "곰인형",
            result: "곰인형을 받쳐 주니까 폭신! 탑이 살살 기대어 멈췄어!" } ] },
      { crisis: "동생이 앙 하고 울음을 터트림",
        crisisIntro: "그런데 앙! 동생이 갑자기 울음을 터트렸어!",
        crisisQuestion: "동생이 앙앙 울어! 어떻게 웃게 해 주지?",
        solutions: [
          { id: "family.cs2.s0", display: "🦁 사자 가면으로 웃기자!", value: "사자 가면을 쓰고 웃긴 표정 짓기", item: "사자 가면",
            result: "어흥! 사자 가면을 쓰니까 동생이 까르르 웃었어!" },
          { id: "family.cs2.s1", display: "🎶 간지럼 노래를 부르자!", value: "간지럼 노래를 부르며 콕콕 간지럽히기", item: "간지럼 노래",
            result: "간질간질 콕콕! 노래를 부르니까 동생 웃음보가 빵 터졌어!" } ] },
      { crisis: "거실 불이 갑자기 깜깜하게 꺼짐",
        crisisIntro: "그런데 딸깍! 갑자기 불이 꺼져서 온 집이 깜깜해졌어!",
        crisisQuestion: "아무것도 안 보여! 어떻게 밝히지?",
        solutions: [
          { id: "family.cs3.s0", display: "🎂 케이크 초를 켜자!", value: "딸기 케이크 초를 켜서 불 밝히기", item: "딸기 케이크",
            result: "케이크 초를 켜니까 방이 몽글몽글 밝아졌어!" },
          { id: "family.cs3.s1", display: "⭐ 야광별 스티커를 따라가자!", value: "야광별 스티커를 따라 천천히 걸어가기", item: "야광별 스티커",
            result: "야광별이 반짝반짝! 별빛 길을 따라 무사히 걸어갔어!" } ] },
    ],
    advanceActions: [
      { id: "family.advance.0", label: "살금살금", qFrag: "살금살금 걸어가 볼까", display: "🤫 살금살금 걸어가자!", value: "살금살금 걸어가기",
        result: "살금살금, 발소리를 죽이고 걸으니까 성큼 가까워졌어!" },
      { id: "family.advance.1", label: "폴짝폴짝", qFrag: "폴짝폴짝 뛰어가 볼까", display: "🐸 폴짝폴짝 뛰어가자!", value: "폴짝폴짝 뛰어가기",
        result: "폴짝폴짝! 신나게 뛰니까 금방 가까워졌어!" },
      { id: "family.advance.2", label: "양말 스케이트", qFrag: "양말 스케이트로 슝 가 볼까", display: "🧦 양말 스케이트로 슝!", value: "양말 스케이트로 미끄러져 가기",
        result: "슝! 양말 스케이트를 타니까 순식간에 갔어!" },
      { id: "family.advance.3", label: "콧노래", qFrag: "콧노래 부르며 가 볼까", display: "🎵 콧노래 부르며 가자!", value: "콧노래를 부르며 가기",
        result: "흥얼흥얼 콧노래를 부르니까 발걸음이 가벼워졌어!" },
    ],
    celebrateActions: [
      { id: "family.celebrate.0", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        result: "씰룩씰룩 엉덩이 춤! 온 가족 웃음이 빵 터졌어!" },
      { id: "family.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰니까 기분이 천장까지 올라갔어!" },
      { id: "family.celebrate.2", label: "하이파이브", qFrag: "짝 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 하이파이브 소리에 온 집이 함께 웃었어!" },
      { id: "family.celebrate.3", label: "데굴데굴", qFrag: "데굴데굴 굴러 볼까", display: "🤸 데굴데굴 굴러 보자!", value: "신나서 데굴데굴 구르기",
        result: "데굴데굴! 구르니까 까르르 웃음이 멈추지 않아!" },
    ],
    restActions: [
      { id: "family.rest.0", label: "소파에 기대기", qFrag: "소파에 폭 기대 볼까", display: "🛋️ 소파에 폭 기대자!", value: "소파에 폭 기대어 쉬기",
        result: "소파에 폭 기대니까 몸이 노곤노곤 풀렸어…" },
      { id: "family.rest.1", label: "이불 속", qFrag: "이불 속에 쏙 들어가 볼까", display: "☁️ 이불 속에 쏙 들어가자!", value: "이불 속에 쏙 들어가 쉬기",
        result: "이불 속에 쏙! 구름처럼 폭신폭신해…" },
      { id: "family.rest.2", label: "꼭 껴안기", qFrag: "꼭 껴안고 쉴까", display: "🤗 꼭 껴안고 쉬자!", value: "꼭 껴안고 쉬기",
        result: "꼭 껴안으니까 마음이 몽글몽글 따뜻해…" },
      { id: "family.rest.3", label: "손잡고 걷기", qFrag: "손잡고 집 안을 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "손잡고 천천히 걸으니까 집이 온통 포근해…" },
    ],
    farewellActions: [
      { id: "family.farewell.0", label: "약속", display: "🌈 또 같이 놀자고 약속하자!", value: "또 같이 놀자고 약속하기" },
      { id: "family.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
    ],
    frames: {
      farewellQuestion: "벌써 헤어질 시간이야? 아쉽다! 마지막으로 우리 뭐 하고 인사할까?",
    },
    farewellSignal: "어느새 창밖이 노을빛으로 물들었어. 부엌에서 고소한 저녁밥 냄새가 솔솔… 저녁 먹을 시간인가 봐.",
    transitions: {
      S3: "그렇게 신나는 놀이가 이어지고 있었어. 바로 그때!",
      S4: "이제 거의 다 됐어! 마지막만 남았는데, 어라?",
      S5: "놀이를 마친 우리는 처음 자리로 돌아왔어.",
    },
    climaxByGoal: [
      "우리가 짜잔! 하고 외치니까 다들 와아, 박수를 쳐 줬어!",
      "우리가 구석을 살짝 들여다보니까 곰인형이 빼꼼! 드디어 찾았다!",
      "우리가 두 팔을 쭉 뻗으니까 호랑이 인형이 폭 안겼어! 구출 성공!",
      "우리가 간식 쟁반을 살며시 내미니까 냠냠! 세상에서 제일 맛있대!",
    ],
    farewellByGoal: [
      "오늘 정말 고마워, {이름}. 네 덕분에 온 가족이 활짝 웃었어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 곰인형이 집에 돌아왔어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 호랑이 인형이 구해졌어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 간식 배달 대성공이야.",
    ],
  },
  // [완전저작 2026-07-07] friendship = 네 번째 저작 테마. 레지스터: 공감+포근 (마음 돌봄 — 비명 대신 안타까움).
  // '친구' 충돌 해소: 조력자 = 동물 친구들(강아지·아기 고양이·참새·아기 오리), 위기 = 놀이터 물리 장애물.
  // 시드 이야기: s0 그네 다툼(놀이터) · s1 무너진 모래성(아지트) · s2 지친 친구들(운동장) · s3 혼자 온 아이(소풍 언덕)
  friendship: {
    backgrounds: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
    greetings: [
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 신나는 놀이터야. 그네가 슝슝, 미끄럼틀이 반질반질해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 우리만의 나무 아지트야. 나뭇잎 지붕이 사락사락 노래해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 잔디 운동장이야. 잔디가 폭신폭신, 발이 간질간질해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 소풍 언덕이야. 바람이 솔솔, 돗자리 펴기 딱 좋아!",
    ],
    invite: {
      bubble: "나 지금 막 밖에서 신나게 놀려던 참이야! 너랑 같이 놀면 백배 더 재밌을 텐데!",
      question: "너도 같이 놀래? 우리 뭐부터 할까?",
    },
    playActions: [
      { id: "friendship.play.0", label: "손잡고 출발", qFrag: "손잡고 하나 둘 셋 시작할까", display: "🖐️ 손잡고 하나, 둘, 셋!", value: "손잡고 하나 둘 셋 시작하기",
        result: "하나, 둘, 셋! 손잡고 출발! 어? 저쪽에 무슨 일이 있나 봐." },
      { id: "friendship.play.1", label: "폴짝 점프", qFrag: "폴짝 뛰며 시작할까", display: "🐸 폴짝! 뛰며 시작!", value: "폴짝 뛰며 시작하기",
        result: "폴짝! 신나게 뛰며 시작! 어? 그런데 저쪽에 무슨 일이 있나 봐." },
      { id: "friendship.play.2", label: "빙글빙글", qFrag: "빙글빙글 돌며 시작할까", display: "🌀 빙글빙글 돌며 시작!", value: "빙글빙글 돌며 시작하기",
        result: "빙글빙글~ 어지러워서 까르르! 어? 그런데 저쪽에 무슨 일이 있나 봐." },
      { id: "friendship.play.3", label: "만세 시작", qFrag: "만세 하고 시작할까", display: "🙌 만세! 하고 시작!", value: "만세 하고 시작하기",
        result: "만세! 하늘까지 팔을 쭉! 어? 저쪽에 무슨 일이 있나 봐." },
    ],
    episodes: [
      { // 시드0 (놀이터) — "이사 온 아이" (A=새 친구랑 손잡기 / B=속상한 친구 웃게 하기 — 같은 아이, 두 가지 도움)
        sense: "어? 미끄럼틀 뒤에서 누가 훌쩍훌쩍, 울고 있는 것 같아.",
        senseQuestion: "미끄럼틀 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "friendship.explore.0.a", display: "🤫 살금살금 가 보자!", value: "살금살금 다가가 보기",
            result: "살금살금… 가 보니까, 처음 보는 아이가 혼자 훌쩍이고 있어!" },
          { id: "friendship.explore.0.b", display: "👋 왜 울어~? 하고 물어보자!", value: "왜 울어 하고 다정하게 물어보기",
            result: "왜 울어~? 하고 물으니까, 처음 보는 아이가 훌쩍이며 고개를 들었어!" } ],
        situation: "\"이사 와서… 아는 친구가 한 명도 없어.\" 라고 훌쩍이며 말했어.",
        goalQuestion: "{이름:호격}, 우리 어떻게 해 줄까? 먼저 친구가 되어 줄까, 아니면 우선 신나게 웃게 해 줄까?",
        crisisPick: [[0, 1], [0, 1]],
        midQuestions: ["새 친구랑 어떻게 인사해 볼까?", "어떻게 웃게 해 줄까?"],
        mids: [
          { question: "새 친구랑 어떻게 인사해 볼까?", options: [
            { id: "friendship.ep0.mid0.a", display: "🍬 사탕을 살짝 건네자!", value: "사탕을 살짝 건네기",
              result: "사탕을 건네니까 아이가 살짝 웃었어! 조금씩 가까워지고 있어!" },
            { id: "friendship.ep0.mid0.b", display: "👋 이름을 물어보자!", value: "이름을 다정하게 물어보기",
              result: "이름을 물어보니까 조그맣게 대답해 줬어! 조금씩 가까워지고 있어!" } ] },
          { question: "어떻게 웃게 해 줄까?", options: [
            { id: "friendship.ep0.mid1.a", display: "😜 웃긴 표정을 지어 보자!", value: "웃긴 표정을 지어 보이기",
              result: "웃긴 표정을 지으니까 아이가 피식! 웃음이 새어 나왔어!" },
            { id: "friendship.ep0.mid1.b", display: "🛝 미끄럼틀 같이 타자!", value: "미끄럼틀을 같이 타기",
              result: "미끄럼틀을 슝! 같이 타니까 아이가 까르르 웃었어!" } ] } ],
        goalResults: [
          "좋아, 친구가 되어 주자! 두근두근, 손을 내밀어 볼까?",
          "좋아, 우선 웃게 해 주자! 눈물이 쏙 들어가게!" ],
        glimpses: [
          "아이 얼굴이 조금씩 밝아지고 있어!",
          "아이 입꼬리가 씰룩씰룩, 웃음이 나오려나 봐!" ],
        climaxes: [
          "우리가 손을 내미니까 아이가 살며시 잡았어! 이제 우리, 친구야!",
          "아이가 까르르 웃더니, 먼저 우리 손을 꼭 잡았어! 이제 친구야!" ],
        echoes: [
          "둘이 나란히 그네를 타니까 웃음소리가 하늘까지 올라가!",
          "새 친구랑 미끄럼틀을 슝슝! 놀이터가 웃음으로 가득해!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 새 친구가 생겼어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 아이가 다시 웃었어." ] },
      { // 시드1 (나무 아지트) — "무너진 모래성" (A=토라진 친구 웃게 / B=모래성 쌓기)
        sense: "훌쩍… 아지트 쪽에서 작게 우는 소리가 들려.",
        senseQuestion: "아지트 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "friendship.explore.1.a", display: "🏃 다다다 뛰어가 보자!", value: "다다다 뛰어가 보기",
            result: "다다다! 가 보니까, 친구가 무너진 모래성 앞에서 훌쩍이고 있어!" },
          { id: "friendship.explore.1.b", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 가 보니까, 친구가 무너진 모래성 앞에서 훌쩍이고 있어!" } ],
        situation: "\"아침 내내 쌓은 모래성이 폭삭 무너졌어…\" 라고 훌쩍이며 말했어.",
        goalQuestion: "{이름:호격}, 우리 어떻게 도와줄까? 친구를 먼저 웃게 해 줄까, 아니면 모래성을 같이 다시 쌓을까?",
        crisisPick: [[1, 0], [1, 0]],
        midQuestions: ["친구를 어떻게 웃게 할까?", "어떤 모래성을 쌓을까?"],
        mids: [
          { question: "친구를 어떻게 웃게 할까?", options: [
            { id: "friendship.ep1.mid0.a", display: "😜 웃긴 표정을 지어 보자!", value: "웃긴 표정을 지어 보이기",
              result: "웃긴 표정을 지으니까 친구가 피식! 조금씩 웃음이 나와!" },
            { id: "friendship.ep1.mid0.b", display: "🎶 신나는 노래를 불러 주자!", value: "신나는 노래를 불러 주기",
              result: "신나는 노래를 부르니까 친구 어깨가 들썩들썩! 기분이 풀리나 봐!" } ] },
          { question: "어떤 모래성을 쌓을까?", options: [
            { id: "friendship.ep1.mid1.a", display: "🏰 뾰족 지붕 성을 쌓자!", value: "뾰족 지붕 성을 쌓기",
              result: "모래를 꾹꾹, 뾰족 지붕이 점점 올라가고 있어!" },
            { id: "friendship.ep1.mid1.b", display: "🐚 조개로 꾸민 성을 쌓자!", value: "조개로 꾸민 성을 쌓기",
              result: "조개를 콕콕 박으니까 성이 반짝반짝 예뻐지고 있어!" } ] } ],
        goalResults: [
          "좋아, 친구부터 웃게 해 주자! 훌쩍이는 눈물을 멈춰 줄 거야!",
          "좋아, 모래성을 같이 다시 쌓자! 이번엔 더 멋지게!" ],
        glimpses: [
          "친구가 눈물을 닦고 우리를 바라봐!",
          "모래성이 점점 높아지고 있어!" ],
        climaxes: [
          "우리가 모래로 웃는 얼굴을 만들어 보여 주니까, 친구가 까르르! 활짝 웃었어!",
          "우리가 마지막 조개를 콕 얹으니까 짠! 아까보다 더 멋진 모래성이 완성됐어!" ],
        echoes: [
          "웃던 친구가 벌떡 일어나 다시 모래성을 쌓자고 했어. 이번엔 더 크게!",
          "완성된 모래성을 보고 친구가 방긋! 눈물은 벌써 쏙 들어갔어." ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 친구가 다시 웃었어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 더 멋진 모래성이 생겼어." ] },
      { // 시드2 (잔디 운동장) — "지친 친구들" (A=모래성 쌓기 / B=간식 나누기)
        sense: "끙끙… 저기 모래밭에서 힘든 소리가 들려.",
        senseQuestion: "모래밭 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "friendship.explore.2.a", display: "🏃 다다다 뛰어가 보자!", value: "다다다 뛰어가 보기",
            result: "다다다! 가 보니까, 친구들이 모래성을 쌓다가 지쳐 있어!" },
          { id: "friendship.explore.2.b", display: "👋 얘들아~ 하고 불러 보자!", value: "얘들아 하고 불러 보기",
            result: "얘들아~ 하고 부르니까, 친구들이 지친 얼굴로 우리를 봤어!" } ],
        situation: "\"커다란 성을 만들고 싶은데… 힘도 들고 배도 고파.\" 라고 다들 축 처져서 말했어.",
        goalQuestion: "{이름:호격}, 우리 어떻게 도와줄까? 모래성을 같이 쌓아 줄까, 아니면 간식을 나눠서 힘을 줄까?",
        crisisPick: [[2, 3], [2, 3]],
        midQuestions: ["성을 어떻게 쌓아 볼까?", "간식을 어떻게 나눠 볼까?"],
        mids: [
          { question: "성을 어떻게 쌓아 볼까?", options: [
            { id: "friendship.ep2.mid0.a", display: "🏰 높은 탑부터 쌓자!", value: "높은 탑부터 쌓기",
              result: "모래를 차곡차곡, 높은 탑이 쑥쑥 올라가고 있어!" },
            { id: "friendship.ep2.mid0.b", display: "🚪 커다란 성문부터 만들자!", value: "커다란 성문부터 만들기",
              result: "손으로 조심조심, 커다란 성문이 만들어지고 있어!" } ] },
          { question: "간식을 어떻게 나눠 볼까?", options: [
            { id: "friendship.ep2.mid1.a", display: "🍪 쿠키를 반씩 나누자!", value: "쿠키를 반씩 나누기",
              result: "쿠키를 반씩 똑같이! 다들 냠냠 맛있게 먹었어!" },
            { id: "friendship.ep2.mid1.b", display: "🧃 주스를 나눠 따르자!", value: "주스를 나눠 따르기",
              result: "주스를 꼴꼴 나눠 따르니까 다들 꿀꺽꿀꺽 신났어!" } ] } ],
        goalResults: [
          "좋아, 모래성을 같이 쌓아 주자! 다 같이 하면 금방이야!",
          "좋아, 간식을 나눠 주자! 배가 부르면 힘도 나겠지?" ],
        glimpses: [
          "성이 점점 커다래지고 있어!",
          "친구들 눈이 반짝! 힘이 나나 봐!" ],
        climaxes: [
          "우리가 마지막 꼭대기를 토닥토닥 다지니까 완성! 다들 와아 손뼉을 쳤어!",
          "간식을 나눠 먹은 친구들이 힘이 불끈! 다 같이 커다란 모래성을 완성했어!" ],
        echoes: [
          "다들 모래성 앞에 둘러앉아 간식을 나눠 먹으며 하하호호!",
          "모래성 앞에서 다 같이 하하호호, 웃음꽃이 피었어!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 커다란 모래성이 완성됐어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 친구들이 힘을 냈어." ] },
      { // 시드3 (소풍 언덕) — "혼자 온 아이" (A=간식 나누기 / B=새 친구랑 손잡기)
        sense: "어? 저기 나무 아래, 혼자 앉아 있는 아이가 보여.",
        senseQuestion: "나무 아래로 어떻게 가 볼까?",
        approaches: [
          { id: "friendship.explore.3.a", display: "👋 안녕? 인사하며 가 보자!", value: "안녕 하고 인사하며 가 보기",
            result: "안녕? 하고 인사하니까, 아이가 시무룩한 얼굴로 고개를 들었어!" },
          { id: "friendship.explore.3.b", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 가 보니까, 아이가 혼자 시무룩 앉아 있어!" } ],
        situation: "\"소풍을 왔는데… 간식도 없고, 같이 놀 친구도 없어.\" 라고 조그맣게 말했어.",
        goalQuestion: "{이름:호격}, 우리 어떻게 도와줄까? 간식을 나눠 줄까, 아니면 먼저 친구가 되어 줄까?",
        crisisPick: [[3, 0], [3, 0]],
        midQuestions: ["어떤 간식을 나눠 줄까?", "새 친구랑 뭐 하고 놀까?"],
        mids: [
          { question: "어떤 간식을 나눠 줄까?", options: [
            { id: "friendship.ep3.mid0.a", display: "🍬 알록달록 사탕을 나누자!", value: "알록달록 사탕을 나누기",
              result: "사탕을 나눠 주니까 아이 눈이 반짝! 조금씩 웃기 시작했어!" },
            { id: "friendship.ep3.mid0.b", display: "🍙 주먹밥을 나누자!", value: "주먹밥을 나누기",
              result: "주먹밥을 반씩 나누니까 아이가 냠냠! 얼굴이 밝아지고 있어!" } ] },
          { question: "새 친구랑 뭐 하고 놀까?", options: [
            { id: "friendship.ep3.mid1.a", display: "🎶 노래 부르며 놀자!", value: "노래 부르며 놀기",
              result: "같이 노래를 부르니까 아이가 랄랄라 따라 불렀어!" },
            { id: "friendship.ep3.mid1.b", display: "🌼 꽃반지를 만들자!", value: "꽃반지를 만들기",
              result: "꽃반지를 만들어 끼워 주니까 아이가 방긋 웃었어!" } ] } ],
        goalResults: [
          "좋아, 간식을 나눠 주자! 같이 먹으면 두 배로 맛있잖아!",
          "좋아, 먼저 친구가 되어 주자! 손을 내밀어 볼까?" ],
        glimpses: [
          "아이 얼굴이 조금씩 밝아지고 있어!",
          "아이가 살짝살짝 웃기 시작했어!" ],
        climaxes: [
          "우리가 간식을 내미니까 아이가 냠냠! 얼굴에 웃음이 활짝 피었어!",
          "우리가 손을 내미니까 아이가 꼭 잡았어! 이제 우리, 친구야!" ],
        echoes: [
          "간식을 나눠 먹다 보니 어느새 셋이 나란히, 진짜 친구가 됐어!",
          "새 친구랑 간식도 나눠 먹었어. 소풍이 두 배로 즐거워!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 새 친구가 생겼어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 아이가 활짝 웃었어." ] },
    ],
    goals: [
      { id: "friendship.goal.0", label: "새 친구랑 손잡기", qFrag: "새 친구한테 먼저 다가가 볼까", display: "🤝 새 친구랑 손을 잡자!", value: "새 친구랑 손잡고 놀기",
        result: "좋아, 새 친구한테 다가가 보자! 두근두근, 떨리지만 우리가 함께잖아!" },
      { id: "friendship.goal.1", label: "속상한 친구 웃게 하기", qFrag: "속상한 친구를 웃게 해 줄까", display: "😊 속상한 친구를 웃게 하자!", value: "속상한 친구를 웃게 하기",
        result: "좋아, 친구를 웃게 해 주자! 어떤 웃음이 좋을까?" },
      { id: "friendship.goal.2", label: "모래성 쌓기", qFrag: "커다란 모래성을 같이 쌓을까", display: "🏰 모래성을 쌓자!", value: "커다란 모래성을 함께 쌓기",
        result: "좋아, 모래성을 쌓자! 어떤 성이 될까, 신난다!" },
      { id: "friendship.goal.3", label: "간식 나누기", qFrag: "맛있는 간식을 나눠 볼까", display: "🍬 간식을 나누자!", value: "맛있는 간식을 친구랑 나누기",
        result: "좋아, 간식을 나누자! 나눠 먹으면 두 배로 맛있어!" },
    ],
    helpers: [
      { id: "friendship.helper.0", label: "강아지", introFrag: "강아지가 멍멍! 신나서 달려왔어", qFrag: "강아지랑 같이 할까", display: "🐶 강아지랑 같이 하자!", value: "꼬리 흔드는 강아지랑 함께 하기",
        result: "강아지가 꼬리를 살랑살랑! 옆에 딱 붙었어. 든든하다!" },
      { id: "friendship.helper.1", label: "아기 고양이", introFrag: "아기 고양이가 야옹, 살금살금 다가왔어", qFrag: "아기 고양이랑 같이 할까", display: "🐱 아기 고양이랑 같이 하자!", value: "야옹야옹 아기 고양이랑 함께 하기",
        result: "아기 고양이가 다리에 부비부비! 함께라서 포근해!" },
      { id: "friendship.helper.2", label: "참새", introFrag: "참새가 짹짹! 포르르 날아와 앉았어", qFrag: "참새랑 같이 할까", display: "🐦 참새랑 같이 하자!", value: "짹짹 참새랑 함께 하기",
        result: "참새가 짹짹! 어깨 위에서 신나게 응원해 줬어!" },
      { id: "friendship.helper.3", label: "아기 오리", introFrag: "아기 오리가 뒤뚱뒤뚱 걸어왔어", qFrag: "아기 오리랑 같이 할까", display: "🦆 아기 오리랑 같이 하자!", value: "뒤뚱뒤뚱 아기 오리랑 함께 하기",
        result: "아기 오리가 뒤뚱뒤뚱 따라와! 너무 귀여워서 웃음이 나!" },
    ],
    challengeSets: [
      { crisis: "바람에 친구 모자가 날아가 나뭇가지에 걸림",
        crisisIntro: "그때 바람이 휙! 옆에 있던 친구 모자가 날아가서 높은 나뭇가지에 걸렸어!",
        crisisQuestion: "나뭇가지에 걸린 모자, 어떻게 꺼내지?",
        solutions: [
          { id: "friendship.cs0.s0", display: "🐸 폴짝 뛰어서 잡자!", value: "폴짝 뛰어서 모자를 잡기", item: "모자",
            result: "폴짝! 힘껏 뛰어서 모자를 탁 잡았어! 친구가 고마워했어!" },
          { id: "friendship.cs0.s1", display: "🌿 긴 나뭇가지로 내리자!", value: "긴 나뭇가지로 모자를 살살 내리기", item: "나뭇가지",
            result: "나뭇가지로 살살 미니까 모자가 톡! 떨어져서 받았어!" } ] },
      { crisis: "놀던 공이 가시 덤불 속으로 굴러 들어감",
        crisisIntro: "그때 공 하나가 떼굴떼굴 굴러오더니 가시 덤불 속으로 쏙! 공 주인 친구가 발을 동동 구르고 있어!",
        crisisQuestion: "덤불 속에 들어간 공, 어떻게 꺼내지?",
        solutions: [
          { id: "friendship.cs1.s0", display: "🧤 장갑 끼고 살살 꺼내자!", value: "장갑을 끼고 살살 꺼내기", item: "장갑",
            result: "장갑을 끼고 살살… 공을 쏙 꺼냈어! 하나도 안 따가워!" },
          { id: "friendship.cs1.s1", display: "🌿 막대기로 굴려 꺼내자!", value: "막대기로 공을 데굴데굴 굴려 꺼내기", item: "막대기",
            result: "막대기로 톡톡 미니까 공이 데굴데굴 굴러 나왔어!" } ] },
      { crisis: "모래성 한쪽이 와르르 무너짐",
        crisisIntro: "앗, 발끝이 탁! 모래성 한쪽이 와르르 무너졌어!",
        crisisQuestion: "무너진 곳, 어떻게 다시 쌓지?",
        solutions: [
          { id: "friendship.cs2.s0", display: "🥄 모래 삽으로 꾹꾹 다지자!", value: "모래 삽으로 꾹꾹 다져서 다시 쌓기", item: "모래 삽",
            result: "모래 삽으로 꾹꾹! 아까보다 더 단단해졌어!" },
          { id: "friendship.cs2.s1", display: "💧 물을 살짝 뿌려 뭉치자!", value: "물을 살짝 뿌려서 단단하게 뭉치기", item: "작은 물통",
            result: "물을 살짝 뿌리니까 모래가 착착 뭉쳐졌어!" } ] },
      { crisis: "까마귀가 간식을 물고 날아감",
        crisisIntro: "그때 푸드덕! 까마귀가 간식 하나를 물고 날아가 버렸어!",
        crisisQuestion: "까마귀한테 간식을 어떻게 돌려받지?",
        solutions: [
          { id: "friendship.cs3.s0", display: "🍭 솜사탕을 나눠 주자!", value: "솜사탕을 나눠 주고 간식 돌려받기", item: "솜사탕",
            result: "솜사탕을 나눠 주니까 까마귀가 간식을 톡! 돌려줬어!" },
          { id: "friendship.cs3.s1", display: "🎶 고운 노래로 부탁하자!", value: "고운 노래를 불러서 살살 부탁하기", item: "노래",
            result: "고운 노래를 부르니까 까마귀가 스르륵 간식을 돌려줬어!" } ] },
    ],
    advanceActions: [
      { id: "friendship.advance.0", label: "살금살금", qFrag: "살금살금 걸어가 볼까", display: "🤫 살금살금 걸어가자!", value: "살금살금 걸어가기",
        result: "살금살금 걸으니까 어느새 성큼 가까워졌어!" },
      { id: "friendship.advance.1", label: "폴짝폴짝", qFrag: "폴짝폴짝 뛰어가 볼까", display: "🐸 폴짝폴짝 뛰어가자!", value: "폴짝폴짝 뛰어가기",
        result: "폴짝폴짝! 신나게 뛰니까 금방 가까워졌어!" },
      { id: "friendship.advance.2", label: "씩씩하게", qFrag: "씩씩하게 걸어가 볼까", display: "🏃 씩씩하게 걸어가자!", value: "씩씩하게 걸어가기",
        result: "씩씩하게 걸으니까 금세 가까워졌어!" },
      { id: "friendship.advance.3", label: "콧노래", qFrag: "콧노래 부르며 가 볼까", display: "🎵 콧노래 부르며 가자!", value: "콧노래를 부르며 가기",
        result: "흥얼흥얼 콧노래! 부르다 보니 어느새 도착했어!" },
    ],
    celebrateActions: [
      { id: "friendship.celebrate.0", label: "하이파이브", qFrag: "다 같이 하이파이브를 할까", display: "🖐️ 다 같이 하이파이브!", value: "다 같이 하이파이브하기",
        result: "짝짝! 다 같이 하이파이브! 웃음이 빵 터졌어!" },
      { id: "friendship.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 다 같이 폴짝! 기분이 하늘까지 올라갔어!" },
      { id: "friendship.celebrate.2", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        result: "씰룩씰룩 엉덩이 춤! 다들 까르르 넘어갔어!" },
      { id: "friendship.celebrate.3", label: "빙글빙글", qFrag: "손잡고 빙글빙글 돌까", display: "🤝 손잡고 빙글빙글 돌자!", value: "손잡고 빙글빙글 돌기",
        result: "다 같이 손잡고 빙글빙글! 웃음이 멈추지 않아!" },
    ],
    restActions: [
      { id: "friendship.rest.0", label: "잔디에 눕기", qFrag: "잔디에 벌러덩 누울까", display: "🍃 잔디에 벌러덩 눕자!", value: "잔디에 벌러덩 누워 쉬기",
        result: "잔디에 벌러덩! 구름이 뭉게뭉게 흘러가…" },
      { id: "friendship.rest.1", label: "나무 그늘", qFrag: "나무 그늘에 앉아 쉴까", display: "🌳 나무 그늘에 앉아 쉬자!", value: "나무 그늘에 앉아 쉬기",
        result: "나무 그늘에 앉으니까 바람이 솔솔, 시원해…" },
      { id: "friendship.rest.2", label: "곁에 앉기", qFrag: "친구들 곁에 꼭 붙어 앉을까", display: "🤗 곁에 꼭 붙어 앉자!", value: "곁에 꼭 붙어 앉아 쉬기",
        result: "곁에 꼭 붙어 앉으니까 마음이 몽글몽글 따뜻해…" },
      { id: "friendship.rest.3", label: "손잡고 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "손잡고 천천히 걸으니까 웃음이 잔잔하게 번져…" },
    ],
    farewellActions: [
      { id: "friendship.farewell.0", label: "약속", display: "🌈 또 같이 놀자고 약속하자!", value: "또 같이 놀자고 약속하기" },
      { id: "friendship.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
    ],
    frames: {
      farewellQuestion: "벌써 집에 갈 시간이야? 아쉽다! 헤어지기 전에 우리 뭘 할까?",
    },
    farewellSignal: "어느새 하늘이 노을빛으로 물들었어. 친구들도 하나둘 손을 흔들며 집에 가… 우리도 갈 시간인가 봐.",
    transitions: {
      S3: "그렇게 신나는 시간이 이어지고 있었어. 바로 그때!",
      S4: "이제 거의 다 됐어! 그런데, 어라?",
      S5: "신나게 논 우리는 처음 만난 자리로 돌아왔어.",
    },
    climaxByGoal: [
      "우리가 손을 내미니까 새 친구가 살며시 잡았어! 이제 우리, 친구야!",
      "우리가 웃는 얼굴을 보여 주니까 친구가 까르르! 활짝 웃었어!",
      "우리가 마지막 꼭대기를 토닥토닥 다지니까 모래성 완성! 다들 와아 손뼉을 쳤어!",
      "우리가 간식을 내미니까 다들 냠냠! 웃음이 활짝 피었어!",
    ],
    farewellByGoal: [
      "오늘 정말 고마워, {이름}. 네 덕분에 새 친구가 생겼어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 친구가 다시 웃었어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 모래성이 완성됐어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 간식이 두 배로 맛있었어.",
    ],
  },
  // [완전저작 2026-07-08] growth = 다섯 번째 저작 테마. 레지스터: 도전형 (설렘·떨림 → 연습 → 실수해도 괜찮아 → 해냄!).
  // 서사 유형이 다름: 우는 캐릭터 없음 — 동기는 "나도 해내고 싶어", 위기는 실수·꺾임, 절정은 해내는 순간.
  // 위기가 목표 종속(자전거≠노래)이라 challengeSets 8개(목표당 2개) + crisisPick 분기별.
  growth: {
    backgrounds: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
    greetings: [
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 조용조용 도서관이야. 책이 가득가득, 책 냄새가 솔솔 나!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 작은 무대야. 반짝 조명이 비추는, 두근두근 설레는 곳이야!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 미술 교실이야. 알록달록 물감이랑 말랑말랑 찰흙이 가득해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 자전거 동산이야. 씽씽, 시원한 바람이 불어!",
    ],
    invite: {
      bubble: "나 오늘 뭔가 새로운 걸 해내고 싶은 날이야! 너랑 같이라면 용기가 백배 날 텐데!",
      question: "나랑 같이 도전해 볼래? 우리 어떻게 시작할까?",
    },
    playActions: [
      { id: "growth.play.0", label: "팔 걷기", qFrag: "팔을 걷어붙이고 시작할까", display: "💪 팔 걷어붙이고 시작!", value: "팔을 걷어붙이고 시작하기",
        result: "팔을 걷어붙이니까 힘이 불끈! 어? 그런데 저기 뭔가 눈에 띄어." },
      { id: "growth.play.1", label: "심호흡", qFrag: "크게 심호흡하고 시작할까", display: "🌬️ 크게 숨 쉬고 시작!", value: "크게 심호흡하고 시작하기",
        result: "후우, 크게 숨을 쉬니까 마음이 차분해졌어. 어? 그런데 저기 뭔가 보여." },
      { id: "growth.play.2", label: "파이팅", qFrag: "파이팅 하이파이브로 시작할까", display: "🖐️ 파이팅 하이파이브!", value: "파이팅 하이파이브로 시작하기",
        result: "짝! 파이팅 하이파이브! 어? 그런데 저기 뭔가 눈에 띄어." },
      { id: "growth.play.3", label: "제자리 점프", qFrag: "제자리 폴짝 뛰고 시작할까", display: "🐸 제자리 폴짝! 시작!", value: "제자리에서 폴짝 뛰고 시작하기",
        result: "폴짝! 몸이 가벼워졌어. 어? 그런데 저기 뭔가 보여." },
    ],
    episodes: [
      { // 시드0 (도서관) — "그림책 속 용감한 아이" (A=두발자전거 / B=노래)
        sense: "어? 책꽂이에 반짝이는 그림책 한 권이 눈에 띄어.",
        senseQuestion: "그 그림책, 어떻게 볼까?",
        approaches: [
          { id: "growth.explore.0.a", display: "🫳 살짝 꺼내서 펼쳐 보자!", value: "살짝 꺼내서 펼쳐 보기",
            result: "살짝 꺼내 펼쳐 보니까… 용감한 아이가 도전하는 이야기야!" },
          { id: "growth.explore.0.b", display: "🪑 자리에 앉아 차근차근 읽자!", value: "자리에 앉아 차근차근 읽기",
            result: "차근차근 읽어 보니까… 용감한 아이가 도전하는 이야기야!" } ],
        situation: "주인공이 넘어져도 다시 일어나서, 결국 해내는 이야기였어. 우리도 가슴이 두근두근… 뭔가 해내고 싶어!",
        goalQuestion: "{이름:호격}, 우리 뭐에 도전해 볼까? 두발자전거 타기, 아니면 여러 사람 앞에서 노래 부르기?",
        crisisPick: [[0, 1], [2, 3]],
        midQuestions: ["자전거 연습, 어떻게 시작할까?", "노래 연습, 어떻게 시작할까?"],
        mids: [
          { question: "자전거 연습, 어떻게 시작할까?", options: [
            { id: "growth.ep0.mid0.a", display: "🚲 균형 잡기부터 하자!", value: "균형 잡는 연습부터 하기",
              result: "안장에 앉아 발로 콩콩, 균형을 잡으니까 조금씩 감이 와!" },
            { id: "growth.ep0.mid0.b", display: "🐢 천천히 페달부터 밟자!", value: "페달을 천천히 밟는 연습하기",
              result: "페달을 천천히 밟으니까 바퀴가 스르륵! 조금씩 나아가!" } ] },
          { question: "노래 연습, 어떻게 시작할까?", options: [
            { id: "growth.ep0.mid1.a", display: "🎵 도레미 목풀기부터!", value: "도레미로 목을 풀기",
              result: "도레미파솔~ 목을 푸니까 목소리가 점점 커져!" },
            { id: "growth.ep0.mid1.b", display: "🧸 인형 앞에서 불러 보자!", value: "인형 앞에서 먼저 불러 보기",
              result: "인형 앞에서 부르니까 떨림이 사르르! 조금씩 자신이 생겨!" } ] } ],
        goalResults: [
          "좋아, 두발자전거에 도전! 동산으로 가는 길, 가슴이 콩닥콩닥!",
          "좋아, 노래에 도전! 무대를 떠올리니 가슴이 콩닥콩닥!" ],
        glimpses: [
          "아까보다 훨씬 안 흔들려! 조금씩 늘고 있어!",
          "목소리가 아까보다 훨씬 커졌어! 조금씩 늘고 있어!" ],
        climaxes: [
          "우리가 페달을 힘차게 밟으니까 씽! 두발자전거가 쭉 나아갔어! 해냈다!",
          "우리가 크게 숨 쉬고 노래하니까 랄랄라! 끝까지 멋지게 불렀어! 박수가 쏟아졌어!" ],
        echoes: [
          "바람이 시원하게 지나가. 처음보다 백배 씩씩해진 기분이야!",
          "두근거리던 심장이 이제 신나서 뛰어. 처음보다 백배 씩씩해진 기분이야!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 두발자전거를 해냈어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 노래를 끝까지 해냈어." ] },
      { // 시드1 (작은 무대) — "다음 주 어린이 무대" (A=노래 / B=씨앗)
        sense: "우와, 무대 위에서 누가 노래하고 있어. 반짝반짝 멋져!",
        senseQuestion: "공연을 어떻게 볼까?",
        approaches: [
          { id: "growth.explore.1.a", display: "👏 맨 앞에서 손뼉 치며 보자!", value: "맨 앞에서 손뼉 치며 보기",
            result: "맨 앞에서 손뼉 치며 보니까, 가슴이 두근두근 뛰었어!" },
          { id: "growth.explore.1.b", display: "🤫 조용히 앉아서 보자!", value: "조용히 앉아서 보기",
            result: "조용히 앉아서 보니까, 가슴이 두근두근 뛰었어!" } ],
        situation: "공연이 끝나고 알림판을 봤어. \"다음 주 어린이 무대, 신청하세요!\" 라고 쓰여 있네. 우리도 해내고 싶어!",
        goalQuestion: "{이름:호격}, 우리 뭐에 도전해 볼까? 무대에서 노래 부르기, 아니면 무대를 꾸밀 꽃 키우기?",
        crisisPick: [[2, 3], [5, 4]],
        midQuestions: ["노래 연습, 어떻게 시작할까?", "씨앗을 어떻게 심어 볼까?"],
        mids: [
          { question: "노래 연습, 어떻게 시작할까?", options: [
            { id: "growth.ep1.mid0.a", display: "🎶 좋아하는 노래부터 고르자!", value: "좋아하는 노래부터 고르기",
              result: "신나는 노래로 골랐어! 벌써 흥얼흥얼 나와!" },
            { id: "growth.ep1.mid0.b", display: "🪞 거울 보며 불러 보자!", value: "거울을 보며 씩씩하게 불러 보기",
              result: "거울 속 나를 보며 부르니까 점점 씩씩해져!" } ] },
          { question: "씨앗을 어떻게 심어 볼까?", options: [
            { id: "growth.ep1.mid1.a", display: "🪴 화분에 포근하게 심자!", value: "화분에 포근하게 심기",
              result: "화분에 쏙! 흙 이불을 포근하게 덮어 줬어!" },
            { id: "growth.ep1.mid1.b", display: "🌞 햇빛 창가에 두자!", value: "햇빛 잘 드는 창가에 두기",
              result: "햇빛 창가에 두니까 흙이 따끈따끈해졌어!" } ] } ],
        goalResults: [
          "좋아, 무대에서 노래 도전! 신청서에 이름을 또박또박 적었어.",
          "좋아, 꽃 키우기 도전! 다음 무대를 우리 꽃으로 꾸며 주자!" ],
        glimpses: [
          "노래가 점점 입에 붙어! 조금씩 늘고 있어!",
          "흙 속에서 씨앗이 꿈틀꿈틀, 준비하는 것 같아!" ],
        climaxes: [
          "우리가 무대에서 크게 노래하니까 랄랄라! 끝까지 멋지게 불렀어! 박수가 쏟아졌어!",
          "어느 날 아침, 뾰족! 초록 새싹이 쏙 올라왔어! 해냈다!" ],
        echoes: [
          "무대 아래에서 다들 웃으며 손뼉을 쳐. 가슴이 뿌듯뿌듯!",
          "새싹이 잎을 반짝! 곧 무대를 꾸밀 예쁜 꽃이 될 거야." ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 무대에서 노래를 해냈어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 씨앗이 싹을 틔웠어." ] },
      { // 시드2 (미술 교실) — "우리 반 전시회" (A=씨앗 / B=찰흙)
        sense: "어? 교실 벽에 알록달록 포스터가 붙어 있어.",
        senseQuestion: "포스터를 어떻게 볼까?",
        approaches: [
          { id: "growth.explore.2.a", display: "🏃 다다다 가서 읽어 보자!", value: "다다다 가서 읽어 보기",
            result: "다다다! 가서 읽어 보니까… \"다음 달 우리 반 전시회!\" 라고 쓰여 있어!" },
          { id: "growth.explore.2.b", display: "🤓 차근차근 읽어 보자!", value: "차근차근 읽어 보기",
            result: "차근차근 읽어 보니까… \"다음 달 우리 반 전시회!\" 라고 쓰여 있어!" } ],
        situation: "전시회에 내 작품을 낼 수 있대! 우리도 멋진 걸 만들어 내고 싶어!",
        goalQuestion: "{이름:호격}, 우리 뭐에 도전해 볼까? 씨앗을 틔워 꽃 화분 만들기, 아니면 찰흙으로 멋진 인형 만들기?",
        crisisPick: [[5, 4], [6, 7]],
        midQuestions: ["씨앗을 어떻게 심어 볼까?", "어떤 인형을 만들까?"],
        mids: [
          { question: "씨앗을 어떻게 심어 볼까?", options: [
            { id: "growth.ep2.mid0.a", display: "🪴 화분에 포근하게 심자!", value: "화분에 포근하게 심기",
              result: "화분에 쏙! 흙 이불을 포근하게 덮어 줬어!" },
            { id: "growth.ep2.mid0.b", display: "🌞 햇빛 창가에 두자!", value: "햇빛 잘 드는 창가에 두기",
              result: "햇빛 창가에 두니까 흙이 따끈따끈해졌어!" } ] },
          { question: "어떤 인형을 만들까?", options: [
            { id: "growth.ep2.mid1.a", display: "🐶 강아지 인형을 만들자!", value: "강아지 인형을 만들기",
              result: "동글동글 빚으니까 강아지 모양이 나오고 있어!" },
            { id: "growth.ep2.mid1.b", display: "🤖 로봇 인형을 만들자!", value: "로봇 인형을 만들기",
              result: "네모네모 쌓으니까 로봇 모양이 나오고 있어!" } ] } ],
        goalResults: [
          "좋아, 꽃 화분에 도전! 제일 예쁜 씨앗을 골랐어.",
          "좋아, 찰흙 인형에 도전! 말랑말랑 찰흙을 꺼냈어." ],
        glimpses: [
          "흙 속에서 씨앗이 꿈틀꿈틀, 준비하는 것 같아!",
          "인형 모양이 점점 그럴듯해지고 있어!" ],
        climaxes: [
          "어느 날 아침, 뾰족! 초록 새싹이 쏙 올라왔어! 해냈다!",
          "마지막 눈을 콕 붙이니까 짠! 세상에 하나뿐인 인형 완성!" ],
        echoes: [
          "전시회 날, 우리 화분 앞에 친구들이 모여서 우와 했어!",
          "전시회 날, 우리 인형 앞에 친구들이 모여서 우와 했어!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 새싹이 올라왔어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 멋진 인형이 완성됐어." ] },
      { // 시드3 (자전거 동산) — "씽씽 멋진 자전거" (A=찰흙 / B=두발자전거)
        sense: "씽씽! 커다란 형이 두발자전거로 멋지게 지나갔어.",
        senseQuestion: "우리도 저쪽으로 가 볼까?",
        approaches: [
          { id: "growth.explore.3.a", display: "🏃 신나게 달려가 보자!", value: "신나게 달려가 보기",
            result: "신나게 달려가 보니까, 형이 씽씽 달리는 모습이 정말 멋져! 가슴이 두근두근!" },
          { id: "growth.explore.3.b", display: "👀 벤치에 앉아 구경하자!", value: "벤치에 앉아 구경하기",
            result: "벤치에 앉아 구경하니까, 씽씽 달리는 모습이 정말 멋져! 가슴이 두근두근!" } ],
        situation: "우리도 뭔가 해내고 싶어졌어! 저 멋진 자전거처럼!",
        goalQuestion: "{이름:호격}, 우리 뭐에 도전해 볼까? 찰흙으로 저 멋진 자전거 만들기, 아니면 진짜 두발자전거 타기?",
        crisisPick: [[6, 7], [0, 1]],
        midQuestions: ["자전거, 어디부터 만들까?", "자전거 연습, 어떻게 시작할까?"],
        mids: [
          { question: "자전거, 어디부터 만들까?", options: [
            { id: "growth.ep3.mid0.a", display: "⭕ 동글동글 바퀴부터!", value: "동글동글 바퀴부터 만들기",
              result: "바퀴 두 개가 동글동글 완성되고 있어!" },
            { id: "growth.ep3.mid0.b", display: "🔧 길쭉길쭉 몸통부터!", value: "길쭉길쭉 몸통부터 만들기",
              result: "몸통이 길쭉길쭉 모양을 갖춰 가고 있어!" } ] },
          { question: "자전거 연습, 어떻게 시작할까?", options: [
            { id: "growth.ep3.mid1.a", display: "🚲 균형 잡기부터 하자!", value: "균형 잡는 연습부터 하기",
              result: "안장에 앉아 발로 콩콩, 균형을 잡으니까 조금씩 감이 와!" },
            { id: "growth.ep3.mid1.b", display: "🐢 천천히 페달부터 밟자!", value: "페달을 천천히 밟는 연습하기",
              result: "페달을 천천히 밟으니까 바퀴가 스르륵! 조금씩 나아가!" } ] } ],
        goalResults: [
          "좋아, 찰흙 자전거 만들기 도전! 바퀴부터 동글동글 빚어 보자!",
          "좋아, 진짜 두발자전거 도전! 가슴이 콩닥콩닥!" ],
        glimpses: [
          "점점 진짜 자전거 모양이 되어 가고 있어!",
          "아까보다 훨씬 안 흔들려! 조금씩 늘고 있어!" ],
        climaxes: [
          "마지막 바퀴를 콕 붙이니까 짠! 찰흙 자전거 완성! 진짜랑 똑같아!",
          "우리가 페달을 힘차게 밟으니까 씽! 두발자전거가 쭉 나아갔어! 해냈다!" ],
        echoes: [
          "지나가던 형이 우리 찰흙 자전거를 보고 엄지를 척! 들어 줬어!",
          "동산 바람이 시원해! 처음보다 백배 씩씩해진 기분이야!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 찰흙 자전거가 완성됐어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 두발자전거를 해냈어." ] },
    ],
    goals: [
      { id: "growth.goal.0", label: "두발자전거 타기", qFrag: "두발자전거 타기에 도전해 볼까", display: "🚲 두발자전거에 도전하자!", value: "두발자전거를 씩씩하게 타기",
        result: "좋아, 두발자전거 도전! 가슴이 콩닥콩닥!" },
      { id: "growth.goal.1", label: "무대에서 노래하기", qFrag: "여러 사람 앞에서 노래해 볼까", display: "🎤 노래에 도전하자!", value: "무대에서 신나게 노래 부르기",
        result: "좋아, 노래 도전! 랄랄라, 목부터 풀어 볼까!" },
      { id: "growth.goal.2", label: "씨앗 틔우기", qFrag: "씨앗 틔우기에 도전해 볼까", display: "🌱 씨앗 틔우기에 도전하자!", value: "작은 씨앗을 틔워서 키우기",
        result: "좋아, 씨앗 틔우기 도전! 매일매일 돌봐 주자!" },
      { id: "growth.goal.3", label: "찰흙 인형 만들기", qFrag: "찰흙 만들기에 도전해 볼까", display: "🎨 찰흙 만들기에 도전하자!", value: "멋진 찰흙 인형을 만들기",
        result: "좋아, 찰흙 만들기 도전! 말랑말랑, 시작!" },
    ],
    helpers: [
      { id: "growth.helper.0", label: "친구", introFrag: "친구가 손을 흔들며 달려왔어", qFrag: "응원해 주는 친구랑 같이 할까", display: "🙂 친구랑 같이 하자!", value: "응원해 주는 친구랑 함께 하기",
        result: "친구가 옆에서 파이팅! 외쳐 줬어. 용기가 두 배야!" },
      { id: "growth.helper.1", label: "선생님", introFrag: "선생님이 방긋 웃으며 다가오셨어", qFrag: "다정한 선생님이랑 같이 할까", display: "👩‍🏫 선생님이랑 같이 하자!", value: "다정한 선생님이랑 함께 하기",
        result: "선생님이 잘할 수 있다고 어깨를 토닥여 주셨어!" },
      { id: "growth.helper.2", label: "단짝 짝꿍", introFrag: "단짝 짝꿍이 콩콩 뛰어왔어", qFrag: "단짝 짝꿍이랑 같이 할까", display: "👫 짝꿍이랑 같이 하자!", value: "단짝 짝꿍이랑 함께 하기",
        result: "짝꿍이 손을 꼭 잡아 줬어. 마음이 든든해!" },
      { id: "growth.helper.3", label: "든든한 형", introFrag: "든든한 형이 성큼성큼 와서 엄지를 척 들었어", qFrag: "든든한 형이랑 같이 할까", display: "💪 형이랑 같이 하자!", value: "든든한 형이랑 함께 하기",
        result: "형이 먼저 시범을 보여 줬어. 우리도 할 수 있을 것 같아!" },
    ],
    challengeSets: [
      { crisis: "자전거가 기우뚱 넘어질 뻔함",
        crisisIntro: "씩씩하게 페달을 밟았는데 기우뚱! 어이쿠, 넘어질 뻔했어!",
        crisisQuestion: "떨리는 마음, 어떻게 다잡지?",
        solutions: [
          { id: "growth.cs0.s0", display: "⛑️ 헬멧 고쳐 쓰고 다시 타자!", value: "안전 헬멧을 고쳐 쓰고 다시 타기", item: "안전 헬멧",
            result: "헬멧을 꾹 눌러쓰니까 용기가 다시 생겼어! 실수해도 괜찮아!" },
          { id: "growth.cs0.s1", display: "🛞 보조 바퀴로 먼저 연습하자!", value: "보조 바퀴를 달고 먼저 연습하기", item: "보조 바퀴",
            result: "보조 바퀴랑 같이 차근차근! 흔들림이 훨씬 줄었어!" } ] },
      { crisis: "물웅덩이를 밟아 흙탕물이 튐",
        crisisIntro: "어이쿠, 첨벙! 물웅덩이를 밟아서 바지에 흙탕물이 잔뜩!",
        crisisQuestion: "흙탕물 바지, 어떻게 하지?",
        solutions: [
          { id: "growth.cs1.s0", display: "😆 하하 웃고 수건으로 닦자!", value: "하하 웃고 수건으로 쓱쓱 닦기", item: "수건",
            result: "하하하! 웃고 쓱쓱 닦으니까 아무렇지 않아!" },
          { id: "growth.cs1.s1", display: "🥾 장화로 갈아 신자!", value: "장화로 갈아 신고 다시 달리기", item: "장화",
            result: "장화로 갈아 신으니까 첨벙첨벙, 오히려 신나!" } ] },
      { crisis: "목소리가 기어들어 감",
        crisisIntro: "용기를 내서 한 소절 불러 봤는데… 어라? 목소리가 모기만 하게 기어들어 가!",
        crisisQuestion: "작아진 목소리, 어떻게 키우지?",
        solutions: [
          { id: "growth.cs2.s0", display: "🎤 마이크를 꼭 잡고 부르자!", value: "마이크를 꼭 잡고 부르기", item: "마이크",
            result: "마이크를 꼭 잡으니까 목소리가 쩌렁쩌렁 커졌어!" },
          { id: "growth.cs2.s1", display: "🧸 곰인형 보며 부르자!", value: "곰인형을 보면서 부르기", item: "곰인형",
            result: "곰인형을 보며 부르니까 떨림이 사르르 풀렸어!" } ] },
      { crisis: "가사가 갑자기 하얗게 날아감",
        crisisIntro: "앗, 가사가 갑자기 하얗게! 다음이 뭐였더라?",
        crisisQuestion: "잊어버린 가사, 어떻게 하지?",
        solutions: [
          { id: "growth.cs3.s0", display: "📖 노래 수첩을 살짝 보자!", value: "노래 수첩을 살짝 보기", item: "노래 수첩",
            result: "수첩을 슬쩍 보니까 아하! 다시 술술 나와!" },
          { id: "growth.cs3.s1", display: "🙌 손뼉 치며 라라라로 넘기자!", value: "손뼉 치며 라라라로 신나게 넘기기", item: "손뼉",
            result: "라라라~ 손뼉 치며 넘기니까 다들 따라 웃었어!" } ] },
      { crisis: "흙이 바싹 말라 있음",
        crisisIntro: "다음 날 가 보니… 어라? 흙이 바싹 말라서 씨앗이 목마르겠어!",
        crisisQuestion: "바싹 마른 흙, 어떻게 촉촉하게 해 주지?",
        solutions: [
          { id: "growth.cs4.s0", display: "🐘 코끼리 물뿌리개로 주자!", value: "코끼리 물뿌리개로 물을 듬뿍 주기", item: "코끼리 물뿌리개",
            result: "물을 듬뿍 주니까 흙이 촉촉! 씨앗이 좋아하는 것 같아!" },
          { id: "growth.cs4.s1", display: "💦 분무기로 촉촉 뿌려 주자!", value: "분무기로 물을 촉촉하게 뿌려 주기", item: "분무기",
            result: "칙칙, 분무기로 뿌리니까 흙이 촉촉하게 반짝여!" } ] },
      { crisis: "참새가 씨앗을 노림",
        crisisIntro: "그때 짹짹! 참새가 날아와서 우리 씨앗 봉투를 콕콕 노리고 있어!",
        crisisQuestion: "우리 씨앗, 어떻게 지키지?",
        solutions: [
          { id: "growth.cs5.s0", display: "🎡 바람개비를 꽂아 두자!", value: "바람개비를 꽂아 두기", item: "바람개비",
            result: "바람개비가 뱅글뱅글! 참새가 포르르 물러났어!" },
          { id: "growth.cs5.s1", display: "🥸 허수아비 인형을 세우자!", value: "허수아비 인형을 세우기", item: "허수아비 인형",
            result: "허수아비를 세우니까 참새가 갸웃갸웃 저리 갔어!" } ] },
      { crisis: "찰흙이 딱딱하게 굳어 있음",
        crisisIntro: "찰흙을 꺼냈는데… 어라? 돌덩이처럼 딱딱하게 굳어 있어!",
        crisisQuestion: "딱딱한 찰흙, 어떻게 말랑하게 만들지?",
        solutions: [
          { id: "growth.cs6.s0", display: "💧 물을 살짝 섞어 주무르자!", value: "물을 살짝 섞어서 주무르기", item: "물그릇",
            result: "물을 살짝 섞어 주무르니까 말랑말랑! 이제 잘 빚어져!" },
          { id: "growth.cs6.s1", display: "🖐️ 손바닥으로 꼭꼭 주무르자!", value: "손바닥으로 꼭꼭 주물러 데우기", item: "손바닥",
            result: "손바닥으로 꼭꼭 주무르니까 따뜻해지면서 말랑말랑해졌어!" } ] },
      { crisis: "인형 코가 삐뚤어짐",
        crisisIntro: "앗, 손이 미끌! 인형 코가 삐뚤빼뚤 웃기게 붙었어!",
        crisisQuestion: "삐뚤어진 코, 어떻게 할까?",
        solutions: [
          { id: "growth.cs7.s0", display: "😆 웃긴 코도 멋져! 그대로 두자!", value: "웃긴 코를 그대로 두기", item: "웃긴 코",
            result: "삐뚤 코 인형을 보니 다들 까르르! 세상에 하나뿐인 얼굴이야!" },
          { id: "growth.cs7.s1", display: "🪞 거울 보며 살살 고치자!", value: "거울을 보면서 살살 고치기", item: "거울",
            result: "거울을 보며 살살 고치니까 반듯해졌어!" } ] },
    ],
    advanceActions: [
      { id: "growth.advance.0", label: "한 번 더", qFrag: "한 번 더 해 볼까", display: "🔁 한 번 더 해 보자!", value: "한 번 더 연습하기",
        result: "한 번 더! 할 때마다 조금씩 늘고 있어!" },
      { id: "growth.advance.1", label: "천천히", qFrag: "천천히 차근차근 해 볼까", display: "🐢 천천히 차근차근 하자!", value: "천천히 차근차근 하기",
        result: "천천히 차근차근 하니까 점점 익숙해져!" },
      { id: "growth.advance.2", label: "씩씩하게", qFrag: "씩씩하게 해 볼까", display: "💪 씩씩하게 해 보자!", value: "씩씩하게 해 보기",
        result: "씩씩하게 하니까 실력이 쑥쑥 늘어!" },
      { id: "growth.advance.3", label: "노래하며", qFrag: "콧노래 부르며 해 볼까", display: "🎵 콧노래 부르며 하자!", value: "콧노래를 부르며 하기",
        result: "흥얼흥얼 즐겁게 하니까 어느새 척척이야!" },
    ],
    celebrateActions: [
      { id: "growth.celebrate.0", label: "해냈다", qFrag: "해냈다 하고 외칠까", display: "📣 해냈다~ 하고 외치자!", value: "해냈다 하고 신나게 외치기",
        result: "해냈다~! 목소리가 하늘까지 울려 퍼졌어!" },
      { id: "growth.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰니까 기분이 하늘까지 올라갔어!" },
      { id: "growth.celebrate.2", label: "어깨춤", qFrag: "으쓱으쓱 어깨춤을 출까", display: "💃 으쓱으쓱 어깨춤!", value: "으쓱으쓱 어깨춤 추기",
        result: "으쓱으쓱! 어깨가 저절로 들썩들썩 춤을 춰!" },
      { id: "growth.celebrate.3", label: "하이파이브", qFrag: "짝 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 하이파이브 소리가 시원하게 울렸어!" },
    ],
    restActions: [
      { id: "growth.rest.0", label: "그늘에 쉬기", qFrag: "그늘에 앉아 쉴까", display: "🌳 그늘에 앉아 쉬자!", value: "그늘에 앉아 쉬기",
        result: "그늘에 앉으니까 바람이 솔솔, 시원해…" },
      { id: "growth.rest.1", label: "물 마시기", qFrag: "물 한 모금 마시고 쉴까", display: "💧 물 한 모금 마시자!", value: "물 한 모금 마시며 쉬기",
        result: "꿀꺽꿀꺽, 시원한 물을 마시니까 힘이 다시 나…" },
      { id: "growth.rest.2", label: "도란도란", qFrag: "곁에 앉아 도란도란 얘기할까", display: "🤗 곁에 앉아 도란도란!", value: "곁에 앉아 도란도란 이야기하기",
        result: "오늘 이야기를 도란도란 나누니까 마음이 몽글몽글…" },
      { id: "growth.rest.3", label: "천천히 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "손잡고 천천히 걸으니까 뿌듯함이 잔잔하게 번져…" },
    ],
    farewellActions: [
      { id: "growth.farewell.0", label: "다음 도전 약속", display: "🌈 다음 도전을 약속하자!", value: "다음 도전을 약속하기" },
      { id: "growth.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
    ],
    farewellSignal: "어느새 해님이 집에 갈 준비를 하네. 오늘 도전은 여기까지인가 봐…",
    frames: {
      farewellQuestion: "오늘 우리 정말 멋졌어! 아쉽지만 갈 시간이야. 마지막으로 우리 뭘 할까?",
    },
    transitions: {
      S3: "그렇게 신나게 연습하고 있었어. 바로 그때!",
      S4: "이제 거의 다 됐어! 그런데, 어라?",
      S5: "도전을 마친 우리는 처음 자리로 돌아왔어.",
    },
    climaxByGoal: [
      "우리가 페달을 힘차게 밟으니까 씽! 두발자전거가 쭉 나아갔어! 해냈다!",
      "우리가 크게 숨 쉬고 노래하니까 랄랄라! 끝까지 멋지게 불렀어!",
      "어느 날 아침, 뾰족! 초록 새싹이 쏙 올라왔어! 해냈다!",
      "마지막 눈을 콕 붙이니까 짠! 세상에 하나뿐인 인형 완성!",
    ],
    farewellByGoal: [
      "오늘 정말 고마워, {이름}. 네 덕분에 두발자전거를 해냈어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 노래를 끝까지 해냈어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 씨앗이 싹을 틔웠어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 멋진 인형이 완성됐어.",
    ],
  },
  // [완전저작 2026-07-08] nature = 여섯 번째 저작 테마. 레지스터: 감각 관찰형 (소리·냄새·촉감이 이끄는 산책, 고요한 경이).
  // 충돌 해소: helper 아기 새→개구리(goal 둥지와 동일 개체), 계절 정합(클로버→둥지→반딧불이→단풍, 눈 언덕→단풍 언덕).
  // 시드 이야기: s0 풀숲의 아기 새(시냇가) · s1 해질녘 길 잃은 새(꽃밭) · s2 반딧불이의 저녁(큰 나무) · s3 가을 언덕의 선물(단풍 언덕)
  nature: {
    backgrounds: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
    greetings: [
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 맑은 시냇가야. 돌 틈에서 물소리가 졸졸졸 노래해!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 알록달록 꽃밭이야. 꽃향기가 코끝에 살랑살랑!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 아주아주 큰 나무 아래야. 나뭇잎 사이로 햇살이 반짝반짝 쏟아져!",
      "안녕 {이름}! 나는 {주인공:이야}! 여긴 단풍 언덕이야. 빨간 잎 노란 잎이 바람에 팔랑팔랑 춤춰!",
    ],
    invite: {
      bubble: "나 지금 막 자연 산책을 나가려던 참이야! 너랑 같이 가면 백배 더 신기할 텐데!",
      question: "나랑 같이 가 줄래? 우리 어떻게 출발할까?",
    },
    playActions: [
      { id: "nature.play.0", label: "귀 쫑긋", qFrag: "귀를 쫑긋 세우고 출발할까", display: "👂 귀를 쫑긋! 세우고 출발!", value: "귀를 쫑긋 세우고 출발하기",
        result: "귀를 쫑긋! 세상 소리가 크게 들려. 어? 저쪽에서 무슨 소리가 나." },
      { id: "nature.play.1", label: "킁킁 냄새", qFrag: "킁킁 냄새 맡으며 출발할까", display: "👃 킁킁! 냄새 맡으며 출발!", value: "킁킁 냄새를 맡으며 출발하기",
        result: "킁킁, 풀 내음이 향긋해! 어? 그런데 저쪽에서 무슨 소리가 들려." },
      { id: "nature.play.2", label: "살금살금", qFrag: "살금살금 출발할까", display: "🤫 살금살금 출발!", value: "살금살금 조용히 출발하기",
        result: "살금살금… 조용히 걸으니까, 어? 저쪽에 뭔가 있는 것 같아." },
      { id: "nature.play.3", label: "기지개", qFrag: "기지개를 쭉 켜고 출발할까", display: "🙆 기지개 쭉! 켜고 출발!", value: "기지개를 쭉 켜고 출발하기",
        result: "기지개를 쭈욱! 몸이 가벼워졌어. 어? 저쪽에 뭔가 보이는 것 같아." },
    ],
    episodes: [
      { // 시드0 (시냇가) — "풀숲의 아기 새" (A=네잎클로버 / B=둥지 찾아주기)
        sense: "짹짹, 짹짹… 풀숲에서 작은 새소리가 들려.",
        senseQuestion: "소리 나는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "nature.explore.0.a", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 풀숲을 살짝 들추니까, 아기 새가 폴짝폴짝 뛰고 있어!" },
          { id: "nature.explore.0.b", display: "🧎 쪼그려 앉아 들여다보자!", value: "쪼그려 앉아 들여다보기",
            result: "쪼그려 앉아 들여다보니까, 아기 새가 폴짝폴짝 뛰고 있어!" } ],
        situation: "둥지에서 떨어졌나 봐. 집을 찾아 줘야 할 텐데… 어? 발밑엔 클로버가 가득해. 행운의 네잎클로버를 찾으면 힘이 날 것 같아!",
        goalQuestion: "{이름:호격}, 우리 어떻게 도와줄까? 행운의 네잎클로버부터 찾아 줄까, 아니면 바로 둥지를 찾아 줄까?",
        crisisPick: [[0, 1], [0, 1]],
        midQuestions: ["클로버 밭, 어떻게 찾아볼까?", "둥지, 어떻게 찾아볼까?"],
        mids: [
          { question: "클로버 밭, 어떻게 찾아볼까?", options: [
            { id: "nature.ep0.mid0.a", display: "🧎 쪼그려 앉아 한 잎씩 세자!", value: "쪼그려 앉아 한 잎씩 세기",
              result: "한 잎, 두 잎… 세 잎! 네 잎은 어디 있을까, 두근두근!" },
            { id: "nature.ep0.mid0.b", display: "👃 풀 내음 맡으며 찾자!", value: "풀 내음을 맡으며 찾기",
              result: "킁킁, 풀 내음이 향긋해! 클로버들이 더 잘 보이는 것 같아!" } ] },
          { question: "둥지, 어떻게 찾아볼까?", options: [
            { id: "nature.ep0.mid1.a", display: "👂 짹짹 소리를 따라가자!", value: "짹짹 소리를 따라가기",
              result: "귀를 기울이니까 짹짹 소리가 점점 가까워져!" },
            { id: "nature.ep0.mid1.b", display: "👀 나뭇가지를 하나하나 살펴보자!", value: "나뭇가지를 하나하나 살펴보기",
              result: "가지 사이사이, 꼼꼼히 살펴보고 있어!" } ] } ],
        goalResults: [
          "좋아, 네잎클로버부터 찾자! 행운을 찾으면 둥지도 금방 나올 거야!",
          "좋아, 바로 둥지를 찾아 주자! 아기 새야, 조금만 기다려!" ],
        glimpses: [
          "클로버 잎들이 반짝반짝, 우리를 응원하는 것 같아!",
          "짹짹 소리가 점점 크게 들려! 둥지가 가까운가 봐!" ],
        climaxes: [
          "우리가 풀잎을 살짝 들추니까… 있다! 네잎클로버! 아기 새도 신나서 짹짹 노래했어!",
          "우리가 나뭇가지 사이를 살펴보니, 있다! 둥지야! 아기 새가 포르르 집으로 들어갔어!" ],
        echoes: [
          "그때 짹짹! 엄마 새가 날아와 아기 새를 데려갔어. 행운이 통했나 봐!",
          "둥지에서 아기 새가 빼꼼, 고맙다고 짹짹 인사해!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 행운도 찾고 아기 새도 집에 갔어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 아기 새가 집을 찾았어." ] },
      { // 시드1 (꽃밭) — "해질녘 길 잃은 새" (A=둥지 찾아주기 / B=반딧불이 만나기)
        sense: "해가 꽃밭 너머로 슬슬 내려가고 있어. 그때, 짹짹짹! 놀란 듯한 소리가 들려.",
        senseQuestion: "소리 나는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "nature.explore.1.a", display: "🏃 다다다 뛰어가 보자!", value: "다다다 뛰어가 보기",
            result: "다다다! 가 보니까, 아기 새가 꽃밭에서 두리번두리번, 집을 못 찾고 있어!" },
          { id: "nature.explore.1.b", display: "🤫 살금살금 가 보자!", value: "살금살금 가 보기",
            result: "살금살금… 가 보니까, 아기 새가 꽃밭에서 두리번두리번, 집을 못 찾고 있어!" } ],
        situation: "곧 어두워질 텐데 둥지를 못 찾겠나 봐. 마침 저기, 반딧불이들이 반짝이기 시작했어!",
        goalQuestion: "{이름:호격}, 우리 어떻게 도와줄까? 바로 둥지를 찾아 나설까, 아니면 반딧불이에게 불빛 도움을 청할까?",
        crisisPick: [[2, 0], [2, 0]],
        midQuestions: ["둥지, 어떻게 찾아볼까?", "반딧불이를 어떻게 만나 볼까?"],
        mids: [
          { question: "둥지, 어떻게 찾아볼까?", options: [
            { id: "nature.ep1.mid0.a", display: "👂 짹짹 소리를 따라가자!", value: "짹짹 소리를 따라가기",
              result: "귀를 기울이니까 저 멀리서 엄마 새 소리가 들리는 것 같아!" },
            { id: "nature.ep1.mid0.b", display: "👀 나무 위를 살펴보자!", value: "나무 위를 하나하나 살펴보기",
              result: "나무 위 가지 사이사이, 꼼꼼히 살펴보고 있어!" } ] },
          { question: "반딧불이를 어떻게 만나 볼까?", options: [
            { id: "nature.ep1.mid1.a", display: "🤫 숨죽이고 가만히 기다리자!", value: "숨죽이고 가만히 기다리기",
              result: "숨죽이고 기다리니까 반짝… 반짝… 하나둘 나타나!" },
            { id: "nature.ep1.mid1.b", display: "🌼 달콤한 꽃 옆에서 기다리자!", value: "달콤한 꽃 옆에서 기다리기",
              result: "꽃향기 옆에서 기다리니까 반짝반짝 모여들기 시작해!" } ] } ],
        goalResults: [
          "좋아, 바로 둥지를 찾아 나서자! 어두워지기 전에, 서둘러!",
          "좋아, 반딧불이에게 도움을 청하자! 불빛이 있으면 찾기 쉬울 거야!" ],
        glimpses: [
          "저기 높은 가지에 둥지 같은 게 보여! 조금만 더!",
          "반딧불이들이 우리 주위로 모여들고 있어! 주변이 환해져!" ],
        climaxes: [
          "우리가 나뭇가지 사이를 살펴보니, 있다! 둥지야! 아기 새가 포르르 집으로 들어갔어!",
          "우리가 손끝을 가만히 내미니까, 반딧불이가 살짝 앉았어! 그 불빛으로 둥지도 찾았어!" ],
        echoes: [
          "반딧불이들이 하나둘 반짝이며 우리 곁을 지나가. 잘 자라고 인사하나 봐.",
          "반딧불이 불빛 사이로, 아기 새도 무사히 집을 찾아갔어!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 아기 새가 어두워지기 전에 집에 갔어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 반딧불이도 만나고 아기 새도 집에 갔어." ] },
      { // 시드2 (큰 나무) — "반딧불이의 저녁" (A=반딧불이 만나기 / B=단풍잎 왕관)
        sense: "반짝… 반짝? 큰 나무 아래에서 작은 불빛이 깜빡여.",
        senseQuestion: "불빛 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "nature.explore.2.a", display: "🤫 숨죽이고 살금살금 가 보자!", value: "숨죽이고 살금살금 가 보기",
            result: "살금살금… 가 보니까, 반딧불이야! 하나, 둘… 점점 많아져!" },
          { id: "nature.explore.2.b", display: "🧎 쪼그려 앉아 지켜보자!", value: "쪼그려 앉아 지켜보기",
            result: "쪼그려 앉아 지켜보니까, 반딧불이야! 하나, 둘… 점점 많아져!" } ],
        situation: "나무엔 단풍도 물들기 시작했어. 반딧불이도, 단풍도… 오늘만 볼 수 있는 마법 같은 저녁이야!",
        goalQuestion: "{이름:호격}, 우리 뭐부터 해 볼까? 반딧불이를 가까이서 만나 볼까, 아니면 단풍잎 왕관을 만들까?",
        crisisPick: [[2, 3], [2, 3]],
        midQuestions: ["반딧불이를 어떻게 만나 볼까?", "왕관, 어떻게 만들까?"],
        mids: [
          { question: "반딧불이를 어떻게 만나 볼까?", options: [
            { id: "nature.ep2.mid0.a", display: "🤫 숨죽이고 가만히 기다리자!", value: "숨죽이고 가만히 기다리기",
              result: "숨죽이고 기다리니까 반짝… 반짝… 점점 가까이 와!" },
            { id: "nature.ep2.mid0.b", display: "🌼 달콤한 꽃 옆에서 기다리자!", value: "달콤한 꽃 옆에서 기다리기",
              result: "꽃향기 옆에서 기다리니까 반짝반짝 모여들기 시작해!" } ] },
          { question: "왕관, 어떻게 만들까?", options: [
            { id: "nature.ep2.mid1.a", display: "🍁 제일 빨간 잎부터 모으자!", value: "제일 빨간 잎부터 모으기",
              result: "빨간 잎이 한 장, 두 장… 소복이 모이고 있어!" },
            { id: "nature.ep2.mid1.b", display: "⭐ 별 모양 잎만 모아 보자!", value: "별 모양 잎만 모아 보기",
              result: "별 모양 잎을 고르니까 왕관이 반짝일 것 같아!" } ] } ],
        goalResults: [
          "좋아, 반딧불이를 만나러 가자! 숨소리도 조용조용!",
          "좋아, 단풍잎 왕관을 만들자! 제일 예쁜 잎을 모아 보자!" ],
        glimpses: [
          "반딧불이들이 점점 가까이 와! 손 닿을 것 같아!",
          "예쁜 잎이 소복소복! 왕관이 거의 다 됐어!" ],
        climaxes: [
          "우리가 손끝을 가만히 내미니까, 반딧불이가 살짝 앉았어! 반짝반짝, 마법 같아!",
          "마지막 잎을 꽂으니까 짠! 알록달록 단풍 왕관 완성!" ],
        echoes: [
          "반딧불이들이 단풍 나무 주위를 빙글빙글, 반짝반짝 돌아 줘!",
          "왕관을 쓰니까 반딧불이가 보석처럼 콕! 앉았어. 진짜 왕이 된 기분!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 반딧불이와 친구가 됐어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 세상 하나뿐인 왕관이 생겼어." ] },
      { // 시드3 (단풍 언덕) — "가을 언덕의 선물" (A=단풍잎 왕관 / B=네잎클로버)
        sense: "휘잉~ 바람에 단풍잎들이 빙글빙글 춤추며 날아와.",
        senseQuestion: "단풍잎이 날아오는 쪽으로 어떻게 가 볼까?",
        approaches: [
          { id: "nature.explore.3.a", display: "🏃 신나게 달려가 보자!", value: "신나게 달려가 보기",
            result: "신나게 달려가 보니까, 단풍잎이 발밑에 소복소복! 그 사이에 초록 클로버도 빼꼼 보여!" },
          { id: "nature.explore.3.b", display: "🍁 날아오는 잎을 잡아 보자!", value: "날아오는 단풍잎을 잡아 보기",
            result: "폴짝! 단풍잎을 탁 잡았어! 발밑엔 잎이 소복소복, 초록 클로버도 빼꼼 보여!" } ],
        situation: "빨간 단풍이랑 초록 클로버가 나란히! 가을 언덕이 우리한테 선물을 준비했나 봐.",
        goalQuestion: "{이름:호격}, 우리 뭐부터 해 볼까? 단풍잎 왕관을 만들까, 아니면 행운의 네잎클로버를 찾아볼까?",
        crisisPick: [[0, 2], [0, 2]],
        midQuestions: ["왕관, 어떻게 만들까?", "클로버 밭, 어떻게 찾아볼까?"],
        mids: [
          { question: "왕관, 어떻게 만들까?", options: [
            { id: "nature.ep3.mid0.a", display: "🍁 제일 빨간 잎부터 모으자!", value: "제일 빨간 잎부터 모으기",
              result: "빨간 잎이 한 장, 두 장… 소복이 모이고 있어!" },
            { id: "nature.ep3.mid0.b", display: "💛 노란 잎이랑 번갈아 엮자!", value: "빨간 잎과 노란 잎을 번갈아 엮기",
              result: "빨강, 노랑, 빨강, 노랑! 알록달록 무늬가 생기고 있어!" } ] },
          { question: "클로버 밭, 어떻게 찾아볼까?", options: [
            { id: "nature.ep3.mid1.a", display: "🧎 쪼그려 앉아 한 잎씩 세자!", value: "쪼그려 앉아 한 잎씩 세기",
              result: "한 잎, 두 잎… 세 잎! 네 잎은 어디 있을까, 두근두근!" },
            { id: "nature.ep3.mid1.b", display: "🍂 단풍잎을 살살 걷어 보자!", value: "단풍잎을 살살 걷어 보기",
              result: "단풍잎을 살살 걷으니까 초록 잎들이 더 많이 보여!" } ] } ],
        goalResults: [
          "좋아, 단풍잎 왕관을 만들자! 제일 예쁜 잎을 모아 보자!",
          "좋아, 네잎클로버를 찾아보자! 행운아, 어디 있니?" ],
        glimpses: [
          "예쁜 잎이 소복소복! 왕관이 거의 다 됐어!",
          "클로버 잎들이 반짝반짝, 우리를 응원하는 것 같아!" ],
        climaxes: [
          "마지막 잎을 꽂으니까 짠! 알록달록 단풍 왕관 완성!",
          "우리가 풀잎을 살짝 들추니까… 있다! 네잎클로버를 찾았어!" ],
        echoes: [
          "왕관 위로 단풍잎이 팔랑팔랑, 축하해 주는 것 같아!",
          "네잎클로버를 손에 쥐니까, 언덕 가득 행운이 반짝이는 것 같아!" ],
        farewells: [
          "오늘 정말 고마워, {이름}. 네 덕분에 멋진 왕관이 생겼어.",
          "오늘 정말 고마워, {이름}. 네 덕분에 행운을 찾았어." ] },
    ],
    goals: [
      { id: "nature.goal.0", label: "네잎클로버 찾기", qFrag: "행운의 네잎클로버를 찾아볼까", display: "🍀 네잎클로버를 찾자!", value: "행운의 네잎클로버를 찾기",
        result: "좋아, 네잎클로버를 찾아보자! 행운아, 어디 있니?" },
      { id: "nature.goal.1", label: "아기 새 둥지 찾아주기", qFrag: "아기 새 둥지를 찾아 줄까", display: "🐣 둥지를 찾아 주자!", value: "아기 새에게 둥지를 찾아주기",
        result: "좋아, 둥지를 찾아 주자! 아기 새야, 조금만 기다려!" },
      { id: "nature.goal.2", label: "반딧불이 만나기", qFrag: "반딧불이를 만나러 가 볼까", display: "✨ 반딧불이를 만나러 가자!", value: "반짝이는 반딧불이를 만나러 가기",
        result: "좋아, 반딧불이를 만나러 가자! 숨소리도 조용조용!" },
      { id: "nature.goal.3", label: "단풍잎 왕관 만들기", qFrag: "단풍잎 왕관을 만들어 볼까", display: "🍁 단풍잎 왕관을 만들자!", value: "알록달록 단풍잎 왕관을 만들기",
        result: "좋아, 단풍잎 왕관을 만들자! 제일 예쁜 잎을 모아 보자!" },
    ],
    helpers: [
      { id: "nature.helper.0", label: "다람쥐", introFrag: "다람쥐가 도토리를 안고 포록 나타났어", qFrag: "재빠른 다람쥐랑 같이 갈까", display: "🐿️ 다람쥐랑 같이 가자!", value: "재빠른 다람쥐랑 함께 가기",
        result: "다람쥐가 숲길을 다 안다며 폴짝폴짝 앞장섰어!" },
      { id: "nature.helper.1", label: "호랑나비", introFrag: "호랑나비가 팔랑팔랑 날아와 우리 머리 위를 빙글빙글 돌아", qFrag: "호랑나비랑 팔랑팔랑 같이 갈까", display: "🦋 호랑나비랑 같이 가자!", value: "팔랑팔랑 호랑나비랑 함께 가기",
        result: "호랑나비가 우리 앞에서 팔랑팔랑, 함께 가는 친구가 되어 줬어!" },
      { id: "nature.helper.2", label: "개구리", introFrag: "개구리가 폴짝 뛰어나와 개굴 인사했어", qFrag: "개구리랑 폴짝폴짝 같이 갈까", display: "🐸 개구리랑 같이 가자!", value: "폴짝폴짝 개구리랑 함께 가기",
        result: "개구리가 개굴개굴 노래하며 따라와! 신나는 산책이야!" },
      { id: "nature.helper.3", label: "토끼", introFrag: "토끼가 깡총깡총 뛰어왔어", qFrag: "토끼랑 깡총깡총 같이 갈까", display: "🐇 토끼랑 같이 가자!", value: "깡총깡총 토끼랑 함께 가기",
        result: "토끼가 귀를 쫑긋 세우고 앞장서 줬어!" },
    ],
    challengeSets: [
      { crisis: "갑자기 소나기가 쏟아짐",
        crisisIntro: "후드득후드득! 갑자기 소나기가 쏟아지기 시작했어!",
        crisisQuestion: "비를 안 맞으려면 어떻게 하지?",
        solutions: [
          { id: "nature.cs0.s0", display: "🍃 커다란 나뭇잎 우산을 쓰자!", value: "커다란 나뭇잎을 우산처럼 쓰기", item: "커다란 나뭇잎",
            result: "커다란 나뭇잎을 쓰니까 후드득 소리가 신나는 노래 같아!" },
          { id: "nature.cs0.s1", display: "🌳 큰 나무 아래로 뛰어가자!", value: "큰 나무 아래로 후다닥 뛰어가기", item: "큰 나무",
            result: "큰 나무 아래는 뽀송뽀송! 나무가 우산이 되어 줬어!" } ] },
      { crisis: "징검다리가 미끌미끌함",
        crisisIntro: "시냇물을 건너야 하는데, 어라? 징검다리가 미끌미끌해!",
        crisisQuestion: "미끄러운 징검다리, 어떻게 건너지?",
        solutions: [
          { id: "nature.cs1.s0", display: "🫲 손 꼭 잡고 한 칸씩 건너자!", value: "손을 꼭 잡고 한 칸씩 건너기", item: "맞잡은 손",
            result: "손을 꼭 잡고 한 칸, 두 칸… 무사히 건넜어!" },
          { id: "nature.cs1.s1", display: "🌿 나뭇가지 지팡이를 짚자!", value: "나뭇가지 지팡이를 짚고 건너기", item: "나뭇가지",
            result: "나뭇가지를 콕콕 짚으니까 하나도 안 미끄러워!" } ] },
      { crisis: "왔던 길이 헷갈림",
        crisisIntro: "어라? 여기가 아까 그 길인가? 왔던 길이 헷갈려!",
        crisisQuestion: "헷갈리는 길, 어떻게 찾지?",
        solutions: [
          { id: "nature.cs2.s0", display: "👣 우리 발자국을 따라가자!", value: "우리 발자국을 따라 돌아가기", item: "발자국",
            result: "발자국을 콩콩 따라가니까 아는 길이 나왔어!" },
          { id: "nature.cs2.s1", display: "🪨 아까 본 큰 바위를 찾자!", value: "아까 본 큰 바위를 찾아가기", item: "큰 바위",
            result: "큰 바위를 찾으니까 아하! 길이 생각났어!" } ] },
      { crisis: "도토리가 후두둑 떨어짐",
        crisisIntro: "그때 톡톡톡! 도토리 소나기가 쏟아졌어! 다람쥐가 나무 위에서 장난치나 봐!",
        crisisQuestion: "도토리 소나기, 어떻게 하지?",
        solutions: [
          { id: "nature.cs3.s0", display: "🎒 가방을 우산처럼 쓰자!", value: "가방을 우산처럼 머리에 쓰기", item: "가방",
            result: "가방 우산 아래로 도토리가 톡톡, 북 치는 것 같아!" },
          { id: "nature.cs3.s1", display: "🐿️ 도토리를 주워서 돌려주자!", value: "도토리를 주워서 돌려주기", item: "도토리",
            result: "도토리를 주워 주니까 다람쥐가 씩 웃으며 고맙다고 꼬리를 흔들었어!" } ] },
    ],
    advanceActions: [
      { id: "nature.advance.0", label: "살금살금", qFrag: "살금살금 걸어가 볼까", display: "🤫 살금살금 걸어가자!", value: "살금살금 걸어가기",
        result: "살금살금 걸으니까 어느새 성큼 가까워졌어!" },
      { id: "nature.advance.1", label: "소리 따라", qFrag: "소리를 따라 걸어 볼까", display: "👂 소리 따라 걸어가자!", value: "소리를 따라 걸어가기",
        result: "새소리 물소리를 따라 걸으니까 어느새 가까워졌어!" },
      { id: "nature.advance.2", label: "콩콩 걷기", qFrag: "콩콩 뛰며 가 볼까", display: "🐾 콩콩 뛰며 가자!", value: "콩콩 뛰며 가기",
        result: "콩콩! 뛰며 가니까 금방 가까워졌어!" },
      { id: "nature.advance.3", label: "꽃내음 걷기", qFrag: "꽃 내음 맡으며 걸어 볼까", display: "🌼 꽃 내음 맡으며 걷자!", value: "꽃 내음을 맡으며 걷기",
        result: "향긋한 내음을 따라 걸으니까 어느새 도착했어!" },
    ],
    celebrateActions: [
      { id: "nature.celebrate.0", label: "손가락 찰칵", qFrag: "손가락 네모로 찰칵 찍을까", display: "📸 손가락 네모로 찰칵!", value: "손가락 네모로 찰칵 사진 찍기 놀이하기",
        result: "손가락으로 네모를 만들어 찰칵! 그 안에 오늘이 쏙 담겼어!" },
      { id: "nature.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰니까 기분이 하늘까지 올라갔어!" },
      { id: "nature.celebrate.2", label: "빙글빙글", qFrag: "손잡고 빙글빙글 돌까", display: "🤝 손잡고 빙글빙글 돌자!", value: "손잡고 빙글빙글 돌기",
        result: "손잡고 빙글빙글! 웃음이 멈추지 않아!" },
      { id: "nature.celebrate.3", label: "야호", qFrag: "야호 하고 외칠까", display: "📣 야호~ 하고 외치자!", value: "야호 하고 신나게 외치기",
        result: "야호~! 숲이 메아리로 대답해 줬어!" },
    ],
    restActions: [
      { id: "nature.rest.0", label: "통나무 쉬기", qFrag: "통나무에 앉아 쉴까", display: "🪵 통나무에 앉아 쉬자!", value: "통나무에 앉아 쉬기",
        result: "통나무에 앉으니까 바람이 솔솔, 시원해…" },
      { id: "nature.rest.1", label: "풀밭에 눕기", qFrag: "풀밭에 벌러덩 누울까", display: "🍃 풀밭에 벌러덩 눕자!", value: "풀밭에 벌러덩 누워 쉬기",
        result: "풀밭에 벌러덩! 하늘이 참 높고 파래…" },
      { id: "nature.rest.2", label: "구름 구경", qFrag: "구름 구경을 할까", display: "☁️ 구름 구경을 하자!", value: "구름 구경을 하며 쉬기",
        result: "뭉게뭉게 구름이 토끼 모양, 곰 모양… 참 신기해…" },
      { id: "nature.rest.3", label: "천천히 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "손잡고 천천히 걸으니까 마음이 잔잔해져…" },
    ],
    farewellActions: [
      { id: "nature.farewell.0", label: "약속", display: "🌈 또 산책 오자고 약속하자!", value: "또 산책 오자고 약속하기" },
      { id: "nature.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
    ],
    farewellSignal: "어느새 하늘이 주황빛으로 물들고, 새들도 집으로 돌아가네… 우리도 갈 시간인가 봐.",
    frames: {
      farewellQuestion: "오늘 산책 정말 신기했어! 아쉽지만 갈 시간이야. 마지막으로 우리 뭘 할까?",
    },
    transitions: {
      S3: "그렇게 천천히 걷고 있었어. 바로 그때!",
      S4: "이제 거의 다 왔어! 그런데, 어라?",
      S5: "산책을 마친 우리는 처음 자리로 돌아왔어.",
    },
    climaxByGoal: [
      "우리가 풀잎을 살짝 들추니까… 있다! 네잎클로버를 찾았어!",
      "우리가 나뭇가지 사이를 살펴보니, 있다! 둥지야! 아기 새가 포르르 집으로 들어갔어!",
      "우리가 손끝을 가만히 내미니까, 반딧불이가 살짝 앉았어! 반짝반짝!",
      "마지막 잎을 꽂으니까 짠! 알록달록 단풍 왕관 완성!",
    ],
    farewellByGoal: [
      "오늘 정말 고마워, {이름}. 네 덕분에 행운을 찾았어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 아기 새가 집에 갔어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 반딧불이와 친구가 됐어.",
      "오늘 정말 고마워, {이름}. 네 덕분에 멋진 왕관이 생겼어.",
    ],
  },
};

// ── V2 접근자 ──
export function paletteV2For(theme: string): ThemePaletteV2 {
  return (PALETTES_V2 as Record<string, ThemePaletteV2>)[theme] ?? PALETTES_V2.adventure;
}
export function rotatedPairV2<T>(list: T[], seed: number): [T, T] {
  const n = list.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  return [list[s], list[(s + 1) % n]];
}
export function goalPairForSeed(theme: string, seed: number) { return rotatedPairV2(paletteV2For(theme).goals, seed); }
export function helperPairForSeed(theme: string, seed: number) { return rotatedPairV2(paletteV2For(theme).helpers, seed); }
export function challengeSetV2For(theme: string, goalIndex: number, which: 0 | 1): ChallengeSetV2 {
  const sets = paletteV2For(theme).challengeSets;
  return sets[which === 0 ? goalIndex % 4 : (goalIndex + 1) % 4];
}
// ── [완전저작 spec 2026-07-07 §①] 저작 접근자 — 저작 있으면 저작, 없으면 결정론 폴백 (null 반환 없음) ──

export type PoolKind = "play" | "advance" | "celebrate" | "rest" | "farewell";

/** 테마 공통 기계 풀 — 미저작 테마의 바닥. id는 poolFor가 `${theme}.${kind}.${i}`로 스탬프. */
const GENERIC_VERBS: Record<PoolKind, Array<[emoji: string, ja: string]>> = {
  play:      [["🌈", "신나게 둘러보자"], ["🙈", "숨바꼭질하자"], ["🐸", "폴짝폴짝 뛰어보자"], ["🎵", "신나는 노래를 부르자"]],
  advance:   [["🤫", "살금살금 가 보자"], ["🐸", "폴짝폴짝 뛰어가자"], ["🏃", "씩씩하게 걸어가자"], ["🎵", "노래 부르며 가자"]],
  celebrate: [["💃", "신나게 춤추자"], ["🙌", "만세 부르자"], ["🤝", "손잡고 빙글빙글 돌자"], ["🖐️", "하이파이브를 하자"]],
  rest:      [["🪑", "잠깐 앉아서 쉬자"], ["☁️", "하늘을 올려다보자"], ["🌼", "손잡고 천천히 걷자"], ["😴", "기지개를 쭉 켜자"]],
  farewell:  [["🌈", "또 만나자고 약속하자"], ["🤗", "꼬옥 안아 주자"]],
};

const POOL_FIELD: Record<PoolKind, keyof ThemePaletteV2> = {
  play: "playActions", advance: "advanceActions", celebrate: "celebrateActions",
  rest: "restActions", farewell: "farewellActions",
};

function mkGeneric(theme: string, kind: PoolKind, i: number): AuthoredOption {
  const [emoji, ja] = GENERIC_VERBS[kind][i];
  return {
    id: `${theme}.${kind}.${i}`,
    label: ja,
    qFrag: endingToLkka(ja) ?? undefined,
    display: `${emoji} ${ja}!`,
    value: ja.replace(/자$/, "기"),
  };
}

/** 질문 조각 — 저작 qFrag ?? value 결정론 변환 ?? label 폴백. */
export function qFragOf(o: AuthoredOption): string {
  return o.qFrag ?? endingToLkka(o.value) ?? `${o.label} 할까`;
}

/** 선택 결과문 — 저작 result ?? -기→-니까 인과 폴백 (구 tier-C "하니까" 비문의 수정판). */
export function resultOf(o: { value: string; result?: string }): string {
  if (o.result) return o.result;
  const causal = kiToNikka(o.value) ?? `${o.value} 하니까`;
  return `우리가 ${causal}, 이야기가 두근두근 나아갔어!`;
}

/** Q1 인사 버블 — 저작 greetings[seed] ?? 배경 기반 기계 인사. {이름}/{주인공}은 렌더러가 치환. */
export function greetingFor(theme: string, seed: number): string {
  const p = paletteV2For(theme);
  const n = p.backgrounds.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  const authored = p.greetings?.[s];
  if (authored) return authored;
  return `안녕 {이름}! 나는 {주인공:이야}! 여긴 ${josa(p.backgrounds[s], "이야/야")}. 오늘 여기서 신나는 모험을 하자!`;
}

/** Tier2 행동 풀 — 저작 풀 ?? GENERIC 스탬프. */
export function poolFor(theme: string, kind: PoolKind): AuthoredOption[] {
  const authored = paletteV2For(theme)[POOL_FIELD[kind]] as AuthoredOption[] | undefined;
  if (authored?.length) return authored;
  return GENERIC_VERBS[kind].map((_, i) => mkGeneric(theme, kind, i));
}

function mkExploreNoun(theme: string, seedIdx: number, which: "a" | "b", noun: string): ExploreNoun {
  return {
    id: `${theme}.explore.${seedIdx}.${which}`,
    noun,
    display: `👀 ${noun} 쪽으로 뛰어가자!`,
    value: `${noun} 쪽으로 뛰어가기`,
  };
}

/** Q2 발견 명사쌍 — 저작 explorePairs[seed] ?? 배경 로테이션 기계 생성. */
export function explorePairFor(theme: string, seed: number): ExplorePair {
  const p = paletteV2For(theme);
  const n = p.backgrounds.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  const authored = p.explorePairs?.[s];
  if (authored) return authored;
  return {
    a: mkExploreNoun(theme, s, "a", p.backgrounds[(s + 1) % n]),
    b: mkExploreNoun(theme, s, "b", p.backgrounds[(s + 2) % n]),
  };
}

/** 위기 중계 버블 — 저작만 (없으면 undefined → 렌더러가 생략). */
export function crisisIntroFor(set: ChallengeSetV2): string | undefined {
  return set.crisisIntro;
}

const GENERIC_TRANSITIONS: Record<"S3" | "S4" | "S5", string> = {
  S3: "한 걸음 한 걸음, 목적지가 점점 가까워지고 있었어. 바로 그때!",
  S4: "이제 거의 다 왔어! 마지막 고개를 넘는데 어라?",
  S5: "모험을 마친 우리는 처음 만난 곳으로 돌아왔어.",
};

/** 장면 이음새 — 저작 transitions ?? 테마 공통 기본. */
export function transitionFor(theme: string, sceneId: "S3" | "S4" | "S5"): string {
  return paletteV2For(theme).transitions?.[sceneId] ?? GENERIC_TRANSITIONS[sceneId];
}

/** Q8 목표 달성 묘사 — 저작 climaxByGoal[gi] ?? 공통 축하문. */
export function climaxLineFor(theme: string, goalIndex: number): string {
  return paletteV2For(theme).climaxByGoal?.[goalIndex] ??
    "드디어 해냈어! 온 세상이 반짝반짝 우리를 축하해 줬어!";
}

/** Q10 모험 되짚기 — 저작 farewellByGoal[gi] ?? 공통 감사문. */
export function farewellLineFor(theme: string, goalIndex: number): string {
  return paletteV2For(theme).farewellByGoal?.[goalIndex] ??
    "오늘 우리 모험 정말 최고였어. {이름}, 네 덕분이야. 정말 고마워!";
}

/** [Q1 초대] 테마별 초대 버블+출발 질문 — 미저작 테마는 테마 중립 폴백("모험" 단어 없음). */
export function inviteFor(theme: string): { bubble: string; question: string } {
  return paletteV2For(theme).invite ?? {
    bubble: "오늘은 정말 신나는 하루가 될 것 같아! 너랑 같이라면 백배 더 신날 거야!",
    question: "나랑 같이 해 줄래? 우리 어떻게 시작할까?",
  };
}

/** [스토리 우선] 시드 에피소드 — 저작된 테마만 (미저작 → undefined → 렌더러가 부품 폴백). */
export function episodeFor(theme: string, seed: number): SeedEpisode | undefined {
  const eps = paletteV2For(theme).episodes;
  if (!eps?.length) return undefined;
  const n = eps.length;
  return eps[((Math.trunc(seed) % n) + n) % n];
}

/** 선택된 goal이 이 시드 goal쌍의 A(0)인지 B(1)인지 — 에피소드 분기 인덱스. */
export function epGoalIdx(theme: string, seed: number, goalId: string | undefined): 0 | 1 {
  if (!goalId) return 0;
  const [A] = rotatedPairV2(paletteV2For(theme).goals, seed);
  return goalId === A.id ? 0 : 1;
}

/** [Q10 브릿지] 작별 신호 버블 — 미저작 테마는 중립 폴백. */
export function farewellSignalFor(theme: string): string {
  return paletteV2For(theme).farewellSignal ??
    "어느새 하늘이 노을빛으로 물들었어. 이제 집에 갈 시간인가 봐…";
}

/** [브릿지] Q3 목표쌍 등장 버블 — 질문의 대상이 질문 전에 장면에 나타난다 (Q5 위기 패턴의 일반화). */
export function goalIntroBubble(theme: string, seed: number): string {
  const [A, B] = rotatedPairV2(paletteV2For(theme).goals, seed);
  if (A.introFrag && B.introFrag) return `가까이서 보니 정말이야! ${A.introFrag}! 그리고 저쪽에는 ${B.introFrag}!`;
  return "그때 우리 앞에 두 갈래 모험이 반짝 나타났어!";
}

/** [브릿지] Q4 조력자쌍 등장 버블. */
export function helperIntroBubble(theme: string, seed: number): string {
  const p = paletteV2For(theme);
  const [A, B] = rotatedPairV2(p.helpers, seed);
  const tail = p.frames?.helperTail ?? "둘 다 우리를 돕고 싶대!";
  if (A.introFrag && B.introFrag) return `바로 그때! ${A.introFrag}! ${B.introFrag}! ${tail}`;
  return `바로 그때, 반가운 친구들이 나타났어! ${tail}`;
}

/** id → 저작 옵션 역조회 — 기존(goal/helper/cs) + 신규 풀(play류·explore) 전부. id 파싱형. */
export function optionById(id: string): AuthoredOption | AuthoredSolution | ExploreNoun | SeedApproach | undefined {
  const pool = /^([a-z]+)\.(play|advance|celebrate|rest|farewell)\.(\d)$/.exec(id);
  if (pool) {
    const [, theme, kind, i] = pool;
    if (!(theme in PALETTES_V2)) return undefined;
    return poolFor(theme, kind as PoolKind)[Number(i)];
  }
  const mid = /^([a-z]+)\.ep(\d)\.mid([01])\.([ab])$/.exec(id);
  if (mid) {
    const [, theme, sd, branch, which] = mid;
    const ep = episodeFor(theme, Number(sd));
    return ep?.mids?.[Number(branch) as 0 | 1]?.options[which === "a" ? 0 : 1];
  }
  const explore = /^([a-z]+)\.explore\.(\d)\.([ab])$/.exec(id);
  if (explore) {
    const [, theme, s, which] = explore;
    if (!(theme in PALETTES_V2)) return undefined;
    const ep = episodeFor(theme, Number(s));
    if (ep) return ep.approaches[which === "a" ? 0 : 1];
    const pair = explorePairFor(theme, Number(s));
    return which === "a" ? pair.a : pair.b;
  }
  for (const p of Object.values(PALETTES_V2)) {
    for (const o of [...p.goals, ...p.helpers]) if (o.id === id) return o;
    for (const s of p.challengeSets) for (const so of s.solutions) if (so.id === id) return so;
  }
  return undefined;
}
export function goalIndexFromId(id: string): number | undefined {
  const m = /^[a-z]+\.goal\.([0-3])$/.exec(id);
  return m ? Number(m[1]) : undefined;
}
