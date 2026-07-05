/**
 * companionPalette.ts — companion 6테마 팔레트(배경·challengeSets·힌트).
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ②
 * 소비처: deriveGameState(Task 3) · buildCompanionTurnGuide(Task 4) · mustInclude 주입(Task 7).
 *
 * ⚠️ D10 stem 제약: background·challengeSet.item은 coreStems(beatEnricher.ts) 기준
 *   ≥2자 토큰 ≥1개 확보 필수. 단어가 1자 이하만 남는 경우 배경 명칭을 조정함.
 *   - "깊은 숲" → "숲속 오솔길" (깊=1자 drop · 숲=1자 drop → FAIL → 숲속+오솔길 PASS)
 */

import type { StoryTheme } from "../types.ts";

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
    backgrounds: ["시냇가", "꽃밭", "큰 나무", "눈 언덕"],
    challengeSets: [
      { crisis: "갑자기 소나기가 쏟아짐",        solution: "커다란 나뭇잎 우산 쓰기",             item: "커다란 나뭇잎" },
      { crisis: "눈이 자꾸 부서짐",             solution: "털장갑 끼고 꾹꾹 뭉치기",              item: "털장갑"       },
      { crisis: "반딧불이가 어둠 속에 숨음",     solution: "유리병 불빛으로 살살 모으기",           item: "곤충 유리병"  },
      { crisis: "파도에 조개가 쓸려감",         solution: "조개껍데기를 귀에 대고 소리 내어 부르기", item: "조개껍데기"  },
    ],
  },
};

// ── GOAL_HINT / HELPER_HINT ───────────────────────────────────────────────────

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

/** 테마별 조력자 선택지 힌트. */
export const HELPER_HINT: Record<StoryTheme, string> = {
  adventure:  "강아지 · 파랑새 · 다람쥐 · 모험가 친구",
  magic:      "꼬마 요정 · 부엉이 · 아기 별 · 마법사 할머니",
  family:     "엄마 · 아빠 · 강아지 · 할머니",
  friendship: "옆집 친구 · 강아지 · 새로 온 친구 · 동네 형",
  growth:     "친구 · 선생님 · 단짝 짝꿍 · 든든한 형",
  nature:     "다람쥐 · 호랑나비 · 아기 새 · 토끼",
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
