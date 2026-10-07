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
      { crisis: "바닥이 끈적한 젤리로 변함",    solution: "커다란 비눗방울 타고 둥둥 건너가기",  item: "요술 비눗방울"  },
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
/**
 * Q2 낌새 버블을 «두 버블»로 가르는 자리표. 본문에 절대 안 나오는 글자를 쓴다 —
 * 줄바꿈(`\n`)을 쓰면 영어 감사 스크립트가 «한 줄 = 한 항목»으로 세는 표를 깨뜨린다
 * (`audit_chat_context.ts`·`audit_chat_card.ts`가 번호 매긴 줄로 주고받는다).
 * 눈에 보이는 글자라 어디로 새든 바로 들킨다.
 */
export const BUBBLE_SPLIT = "⏎";

export type AuthoredOption = {
  id: string; label: string; display: string; value: string; qFrag?: string; result?: string;
  /** [선택 반영 2026-07-13] 책 본문에 삽입되는 **존댓말 짧은 행동절**(문장 아님 — 프로즈 문장에 이어붙는다).
   *  예: play "신발 끈을 꽉 묶고" · celebrate "야호 하고 큰 소리로 외쳤어요".
   *  없으면 result를 존댓말 변환해 폴백. 아이의 선택이 책에 드러나게 하는 유일한 통로. */
  bookFrag?: string;
  /** [브릿지 2026-07-07 편집장 판정] 질문 전에 이 대상이 장면에 등장하는 한 절 ("하늘의 별빛이 깜깜하게 꺼져 있어"). goal·helper 전용. */
  introFrag?: string;
  /**
   * [조력자 미술 지시 2026-08-04] **초상에만 실리는 외형 한 줄.** helper 전용.
   *
   * 왜 필요한가: 지금 초상은 `value`(챗 카드 문장)로 그려진다 — "다정한 엄마랑 함께 하기"에는
   * 나이도 체구도 복장도 없어서 모델이 매번 지어낸다("엄마가 공주로" 실관측).
   * 세계관·종은 `helperPortraitPrompt.ts`가 이미 처리하므로 여기엔 **종에 종속되지 않는**
   * 것만 쓴다 — 체구·나이대·복장·색. 그래야 토끼 엄마에도 그대로 적용된다.
   *
   * 없으면 `value`로 폴백한다(무회귀).
   */
  art?: string;
  /** [Track2 증분2 2026-07-11] 캐릭터형 goal의 도움받는 인물(helpee) — 참조초상 일관성 대상. 사물/장소 goal은 없음. */
  helpee?: { name: string; trait: string;
    /** 이름이 범용("친구")이라 sceneDescription 포함 판정이 오탐인 테마용 — 저작 비트 구조상 등장 페이지 힌트.
     *  ⚠️ 실측은 scripts/measure_helpee_pages.ts(전 답변 분기 합집합) — 단일 경로 실측 금지(1차 사고). */
    pages?: number[];
    /** [uncast 2차 2026-07-30] 페이지별 표정 override(EN) — HELPEE_EXPRESSION_BY_PAGE 프리셋(구출형
     *  sad→relieved→joyful 곡선)이 안 맞는 서사용(위협자 젤리곰·서프라이즈형 댕댕이).
     *  우선순위: expressions[page] > 프리셋 > 페이지 무드. 없으면 현행(무회귀). */
    expressions?: Record<number, string>;
    /** [상태 아크 2026-09-16] goal이 여러 권(시드×분기)에 공유될 때 권 단위 곡선 교체.
     *  키 = "s{시드}{분기}"("s3B"). 있으면 그 권에서 expressions를 **통째로 대체**(병합 아님).
     *  위치·점등 시점은 권마다 달라 공유 곡선 하나로 못 편다 — magic goal.0에서 s0A(별이 동행)와
     *  s3B(별이 성 꼭대기 붙박이·p9 급식 전 소등)가 충돌한 편집장 반려가 도입 근거. */
    expressionsByBook?: Record<string, Record<number, string>>;
    /** [상태 아크 2026-09-16 p5 반려] 권 단위 등장 쪽 교체 — pages와 같은 옛 20장 번호.
     *  원경 축척에서 모델이 별을 못 그려 2연속 유령 생물(편집장 «여기에는 별이 없어도 되는») —
     *  그 권에서만 그 쪽을 캐스트에서 뺀다. 미등재 권은 pages → 기본 목록 순 폴백(무회귀). */
    pagesByBook?: Record<string, number[]>;
    /** 세계관 조건부 정체(스펙 D1) — 주인공이 동물이면 animal, 사람이면 human 벌 선택. trait는 폴백. */
    /** [불변식] traitByWorld = **정체(불변 외형)만** — 종·색·체형·소지품. 표정·감정어 금지.
     *  표정은 페이지별 `sceneSpec.cast[].expression`이 담당한다. 정체에 감정을 섞으면 참조 초상이
     *  그 표정으로 고정돼 전 페이지에서 같은 얼굴이 나온다(파일럿 실측 2026-07-18: goal.1의
     *  "눈물이 그렁그렁한 눈" → B권 p13·14·15가 relieved/excited/determined인데 helpee가 계속 침울). */
    traitByWorld?: { animal: string; human: string } };
  /**
   * [helper 세계관 2026-07-18] **사람 형상을 전제한 조력자** 표시(helper 전용).
   * 주인공은 사용자가 런타임에 고른다(토끼·곰·요정…). 그때 "엄마"를 사람으로 그리면 세계관이 깨진다
   * (실측: family animal world에서 helper 엄마가 사람으로 렌더 — 원인은 페이지가 아니라 **초상**).
   * - "kin"  = 가족 → **주인공과 같은 종**으로 그린다(토끼 주인공 → 토끼 엄마).
   * - "peer" = 가족 아님 → 종은 자유, 단 같은 세계의 존재(토끼 마을에 사람 선생님은 없다).
   * ⚠️ helpee의 `traitByWorld`로는 이 문제를 못 푼다 — 고정 문자열이라 주인공 종을 따라갈 수 없다.
   * 동물 조력자(강아지·파랑새 등)는 어느 세계에서도 그대로여서 표시하지 않는다.
   */
  humanForm?: "kin" | "peer";
};
/** bookFrag = 책 p10에 삽입되는 존댓말 행동절(v4.1 · 2026-08-07 렌즈 감사) — 챗 result가 구판 책
 *  장면을 전제해 신판 책과 어긋나는 사고(풍선·노래 3번·개미 등 8/8권)에서 신설. 챗 문구·카드
 *  그림은 불변, 책 주입만 이 필드가 이긴다. 없으면 기존 폴백(result 존댓말화). */
export type AuthoredSolution = { id: string; display: string; value: string; item: string; result?: string; bookFrag?: string };
/** solutions 계약:
 *  - 2개 = 레거시(옛 2위기 템플릿) — 카드 2장을 그대로 노출. 동료와 무관한 도구/방법.
 *  - 4개 = [동료 커플링 fix 2026-07-13] **동료별 레이아웃** `[A.m0, B.m0, A.m1, B.m1]`.
 *    Q7 카드쌍 = Q4에서 고른 동료의 방법 2개(= solutionsForHelper). 안 고른 동료는 등장하지 않는다.
 *    ⚠️ 인터리브 순서인 이유 = 기존 `cs{i}.s0`(동료A)·`cs{i}.s1`(동료B) id를 보존하려고
 *    (진행 중 세션의 optionId·저장된 답이 깨지지 않게). 새로 추가되는 두 번째 방법이 s2/s3. */
export type ChallengeSetV2 = {
  crisis: string; crisisIntro?: string; crisisQuestion: string; solutions: AuthoredSolution[];
  /** [ADR-0010] 위기 도입 챗 버전 — 북 비트는 crisisIntro 원문 사용. */
  crisisIntroChat?: string;
};
export type ExploreNoun = { id: string; noun: string; display: string; value: string; result?: string };
export type ExplorePair = { a: ExploreNoun; b: ExploreNoun };
/** [스토리 우선 저작 2026-07-07 편집장 승인] 시드 = 한 편의 이야기. 두 목표는 별개 퀘스트가 아니라
 * 하나의 상황(situation)을 돕는 두 방식 — A/B 인덱스는 그 시드의 goal쌍 [goals[s], goals[s+1]] 순서. */
/** bookFrag = 책 본문에 삽입되는 존댓말 짧은 행동절 (AuthoredOption.bookFrag와 동일 계약). */
export type SeedApproach = { id: string; display: string; value: string; result: string; bookFrag?: string };
/** Q10 작별 카드 — SeedApproach와 같되 result가 옵셔널(마지막 턴이라 결과 버블이 없다). */
export type FarewellOption = Omit<SeedApproach, "result"> & { result?: string };

export type SeedEpisode = {
  sense: string;                       // Q2 버블2: 낌새 (정체 공개 전)
  senseQuestion: string;               // Q2 질문 (접근 방식)
  approaches: [SeedApproach, SeedApproach];
  situation: string;                   // Q3 버블2: 상황 공개 (두 목표를 잇는 한 사건)
  /** 이 이야기에 맞는 위기 — challengeSets 인덱스 [[A분기 위기1, 위기2], [B분기 위기1, 위기2]].
   *  목표 인덱스 기계 페어링 대체. 도전형 테마(growth)는 위기가 목표 종속이라 분기별로 갈라진다.
   *  [골든템플릿 v2] 새 템플릿(1위기)은 crisisSingle을 쓴다 — crisisPick은 옛 2위기 폴백용으로 유지. */
  crisisPick: [[number, number], [number, number]];
  // ── [골든템플릿 v2 마이그레이션 2026-07-13] 새 필드 = 옵셔널(하위호환). 존재 시 새 템플릿, 없으면 옛 2위기. ──
  /** Q5 걸림돌·놀이 — 도구 없는 웃음 한 박자. 시드당 1개(경로 공유, README 레버3). 존재 = 새 템플릿 신호. */
  obstaclePlay?: {
    bubble: string; question: string; options: [SeedApproach, SeedApproach];
    /** [ADR-0010] 걸림돌 버블 챗 버전. */
    bubbleChat?: string;
    /** [경로별 에코] Q6 say[0] — 공유 놀이 카드라도 에코가 목표 분기별로 다를 때. [branch bi][card 0|1].
     *  없으면 options[].result 폴백(resultBubble). 공유 카드 유지(에셋 절약) + 경로별 연결성 확보. */
    echoes?: [[string, string], [string, string]];
  };
  /** Q7 큰 위기(단일) — challengeSets 인덱스 분기별 [A, B]. 그 세트의 2솔루션 = 동료A활약/동료B활약. */
  crisisSingle?: [number, number];
  goalQuestion: string;                // Q3 질문 전체 (이름 토큰 금지 — 호명은 Q1만, T6 적용 2026-08-28)
  goalResults: [string, string];       // Q4 버블1 (선택한 도움 방식의 결과 — 상황 문맥 포함)
  glimpses: [string, string];          // Q6 버블2 (v2: 복선 — 전진 후 다음 위기 예고)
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
  echoes: [string, string];            // Q9 버블2 (v2: 보상 + 반대목표 회수 — 안 고른 목표를 되갚음)
  /** [에필로그 소유 2026-07-18] Q9 여운·Q10 작별 질문·카드 — 이야기 소유. 없으면 frames 프레임 폴백(현행 유지).
   *  배경: echoes 버블이 매 경로 보상 사물(도토리 왕관·꽃반지·무지개 구슬…)을 등장시키는데 프레임 질문
   *  ("어떻게 쉬어 갈까?")이 그걸 안 받아 전부 죽은 명사가 됐다(보이스바이블 J2 위반) + 전 시드 동일 문구.
   *  계약: Q9 질문·카드 = 그 턴 버블의 보상 사물을 받는다(새 사물 0 — J3). Q10 = 그 엔티티와 작별(J2).
   *  ⚠️ Q10 카드는 Q9에서 무엇을 골랐든 성립해야 한다(카드쌍은 분기당 1쌍뿐 — 선택 종속 문구 금지).
   *  ⚠️ Q10 options의 result는 챗·북 어디에도 안 쓰인다(마지막 턴 뒤엔 고정 마무리 버블) — 저작 불필요. */
  closing?: {
    rest: [
      { question: string; options: [SeedApproach, SeedApproach] },
      { question: string; options: [SeedApproach, SeedApproach] },
    ];
    /** Q10 카드 — result는 마지막 턴이라 소비처가 없어 옵셔널(저작 불필요). */
    farewell: [
      { question: string; options: [FarewellOption, FarewellOption] },
      { question: string; options: [FarewellOption, FarewellOption] },
    ];
  };
  // ── [간결 계약 2026-07-15 · ADR-0010] 챗 전용 오버라이드 — 북(companionBook)은 원문 필드를 계속 사용(북 불변). ──
  //    용도: 핵심 사건만 남긴 초간결 챗 재저작(원문 어휘 재사용, 새 이미지 금지 — 버블 다이어트).
  //    분기형은 [A, B] 중 정의된 쪽만 오버라이드(undefined = 원문 사용). ⚠️ 워크북/codegen 반영 필요.
  //    스킵 정책: 원문이 공백 제외 ≈30자(지향치 — 하드컷은 래칫 가드 40자) 이하면 목표 충족 → 오버라이드 생략(무저작 = 버그 아님).
  //    길이 래칫 가드: companionAuthoredRun.test.ts "간결 계약: 버블 길이".
  /**
   * Q2 버블2 챗 버전. **`⏎`가 있으면 그 자리에서 두 버블로 갈라진다**(편집장 결정 2026-09-05, 2안).
   *
   * ## 왜 Q2만인가
   * Q2 낌새는 카드 두 장이 **서로 다른 대상**을 가리키는 유일한 턴이다(「지도 조각」 / 「우는 토끼」).
   * 그래서 24개 중 17개가 한 버블에 대상 둘을 욱여넣고 있었다 — 다른 턴의 「A했어! 그런데 B」는
   * 같은 대상의 반전이라 가를 이유가 없다. 그 근거로 버블 상한도 **Q2만** 4로 열었다
   * (`companionAuthoredRun.test.ts` 간결 계약).
   *
   * ## 왜 배열이 아니라 구분자인가
   * `string[]`로 바꾸면 타입은 정직해지지만 소비처가 여덟 곳 딸려 온다 — 그중
   * `companionChatOverrides.put()`은 **문자열이 아니면 조용히 버린다**(= 소실 감시가 그 자리에서
   * 꺼진다). i18n 키도 `senseChat` → `senseChat.0`으로 갈려 영어 스물네 줄이 통째로 재키잉된다.
   * 구분자는 타입·키·소비처를 하나도 안 건드리고, 새더라도 아이 화면엔 «보이는 글자»로 남아
   * 즉시 들킨다. 새지 않는 것은 가드가 지킨다(`companionAuthoredRun.test.ts` 이음매 3종).
   */
  senseChat?: string;
  /** Q10 작별 신호 — 시드별 override. 미저작이면 테마 공통을 쓴다.
   *  [2026-07-20] 시드마다 시각(낮/밤)이 달라 테마 공통 문장이 시간을 거꾸로 돌리는 경우가 있다:
   *  가족 시드3은 Q1부터 밤 침대방이고 질문도 "밤 인사할까?"인데 공통 문장이 "창밖이 노을빛으로"였다. */
  farewellSignalChat?: string;
  situationChat?: string;              // Q3 버블2 챗 버전
  /** Q3 버블2 — Q2 탐색 선택(a/b)별 override. 미저작이면 situationChat을 쓴다.
   *  [2026-07-20] Q3 버블2는 두 목표를 다 소개해야 하는데, 버블1이 이미 한쪽을 말한 뒤라
   *  한 문장으로 두 분기를 덮으면 고른 쪽이 중복되고 안 고른 쪽은 선행사가 없어진다
   *  (우정 시드3B: "주인이 안 보여" 중복 + 선행사 없는 "이 새"). 그 시드만 나눠 저작. */
  situationChatByExplore?: [string, string];
  goalResultsChat?: [string?, string?]; // Q4 버블1 챗 버전
  glimpseChat?: [string?, string?];    // Q6 버블2 챗 버전
  climaxChat?: [string?, string?];     // Q8 버블2 챗 버전
  echoChat?: [string?, string?];       // Q9 버블2 챗 버전
  farewells: [string, string];         // Q10 되짚기 버블
  // ── [북 연동 spec 2026-07-08 §①] 완주 후 산출물 — 에피소드(시드×A/B branch) 소유 ──
  /** 완주 요약 — Dialog 팝업 본문. 4문장 (길이 계약은 titleRules.checkSummary가 원본), 선택 종속 내용(조력자·해결 방식) 금지. {주인공} 토큰만 허용 — **{이름}는 Q1 인사 전용**(ADR-0043, titleRules.checkSummary도 금지).
   *
   *  ⚠️ **책 산문(`docs/content/book-prose-candidates/*-15p.json`)과 한 쌍이다.**
   *  산문을 재저작하면 여기도 같이 고쳐야 한다 — 2026-08-05에 20p→15p 재저작이 산문만 갈아타서
   *  요약이 없는 사건("진흙 구덩이"·"통통 점프 버섯")을 말하고 있었다. 완주 팝업은 요약과 제목을
   *  나란히 띄우므로 어긋나면 아이가 바로 본다.
   *  ⚠️ **이 어긋남은 테스트로 못 잡는다.** 요약 어휘가 산문에 있는지로 재 봤더니 옛 요약(35~78%)과
   *  새 요약(50~81%)의 분포가 겹쳐서, 단일 임계값 게이트는 오탐과 누락을 동시에 낸다(2026-08-05 실측).
   *  대리지표를 만드는 대신 이 주석과 사람 검수로 남긴다. 걸 수 있는 건 길이·문장수·마무리 문형뿐. */
  summaries?: [string, string];
  /** 제목 3개 × branch. **①질문형 → ②일반형 → ③오브젝트·모험형** 순 — 배열 순서가 곧 완주 팝업 후보 순서다.
   *  ⚠️ **판정 규칙 숫자를 여기 베끼지 말 것** — `./titleRules.ts`(checkTitleSet)가 단일 원본이다.
   *  여기 6~11음절·이름 1~2개를 적어 뒀다가 편집장 전수 편집(2026-08-05) 뒤 한쪽만 낡았다.
   *  요지만: 질문형 최소 1개(결말을 숨긴다) · 제목에 {주인공} 토큰 없음(이야기 속 인물이 온다). */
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
  /** [연속성 2026-07-10] per-seed 전용 목표쌍 — 있으면 회전(rotatedPairV2) 대신 seed별로 이 쌍을 쓴다.
   *  장소-고정 목표라 회전 시 배경과 어긋나는 테마(growth)용. goals[]에는 전 목표(8개)를 그대로 둔다. */
  goalPairs?: [AuthoredOption, AuthoredOption][];
  helpers: AuthoredOption[];
  challengeSets: ChallengeSetV2[];
  greetings?: string[];
  /** [ADR-0010 버블 다이어트] Q1 인사 챗 버전 — greetings와 같은 인덱스(배경별). 북 미사용. */
  greetingsChat?: (string | undefined)[];
  playActions?: AuthoredOption[];
  explorePairs?: ExplorePair[];
  episodes?: SeedEpisode[];
  advanceActions?: AuthoredOption[];
  celebrateActions?: AuthoredOption[];
  restActions?: AuthoredOption[];
  farewellActions?: AuthoredOption[];
  /** [Q1 안1 — 초대] 버블2(모험/놀이/도전 초대 — 테마 레지스터 단어는 여기 저작) + 짧은 출발 질문. */
  invite?: { bubble: string; question: string };
  /** [ADR-0010] Q1 초대 버블 챗 버전. */
  inviteChat?: string;
  /** [Q10 브릿지] 작별 신호 — "갈 시간"이 허공에서 오지 않게, 세계가 먼저 저녁 신호를 보낸다. */
  farewellSignal?: string;
  /** [ADR-0010] 작별 신호 챗 버전. */
  farewellSignalChat?: string;
  /** [테마 목소리 2026-07-08] 코드 골격 문장의 테마 저작 — 테마 간 동일 문장 반복 제거. */
  frames?: {
    celebrateLead?: string;   // Q8 질문 리드 ("우리가 해냈어! …")
    restLead?: string;        // Q9 질문 리드 ("휴우, …")
    restTail?: string;        // [Q9 다양화 2026-07-17] 질문 꼬리 — 미저작 시 "뭐 하면서 쉴까?" (챗 전용)
    farewellQuestion?: string; // Q10 질문 전체
    helperTail?: string;      // 조력자 등장 버블 꼬리 ("둘 다 …싶대!") — 관계/도전 테마는 "친구 되고/응원하고"
    helperLead?: string;      // Q4 질문 리드 — 여정 테마 "누구랑 같이 갈까?" / 관계·도전 "누구랑 같이 할까?"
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
      "안녕! 나는 밀리야. 여긴 숲속 산책길이야. 새들이 짹짹, 나뭇잎이 사락사락 노래해!",
      "안녕! 나는 밀리야. 여긴 시냇가야. 시냇물이 졸졸졸, 물고기가 뻐끔뻐끔 인사해!",
      "안녕! 나는 밀리야. 여긴 초록 언덕이야. 바람이 솔솔, 풀잎이 간질간질해!",
      "안녕! 나는 밀리야. 여긴 깜깜 동굴 앞이야. 동굴 속에서 우웅, 신기한 소리가 나!",
    ],
    greetingsChat: ["안녕! 나는 밀리야. 여긴 숲속 산책길이야.", "안녕! 나는 밀리야. 여긴 시냇가야.", "안녕! 나는 밀리야. 여긴 초록 언덕이야.", "안녕! 나는 밀리야. 여긴 깜깜 동굴 앞이야."],
    invite: {
      bubble: "나 지금 막 신나는 숲속 탐험을 떠나려던 참이야! 너랑 같이 가면 백배 더 신날 텐데!",
      question: "나랑 같이 가 줄래? 우리 어떻게 출발할까?",
    },
  inviteChat: "막 신나는 탐험을 떠나려던 참이야! 너도 같이 가면 백배 더 신날 거야!",
    playActions: [
      { id: "adventure.play.0", label: "신발 끈", qFrag: "신발 끈을 꽉 묶고 출발할까", display: "🥾 신발 끈 꽉 묶고 출발!", value: "신발 끈을 꽉 묶고 출발하기",
        bookFrag: "신발 끈을 꽉 묶고 씩씩하게 걸었어요",
        result: "신발 끈을 꽉 묶었어! 발걸음이 가벼워졌어." },
      { id: "adventure.play.1", label: "배낭 메기", qFrag: "배낭을 메고 씩씩하게 출발할까", display: "🎒 배낭 메고 씩씩하게 출발!", value: "배낭을 메고 씩씩하게 출발하기",
        bookFrag: "배낭을 둘러메고 신나게 걸었어요",
        result: "배낭을 둘러메고 출발!" },
      { id: "adventure.play.2", label: "야호 외치기", qFrag: "야호 하고 외치고 출발할까", display: "📣 야호~ 하고 외치고 출발!", value: "야호 하고 외치고 출발하기",
        bookFrag: "\"야호~!\" 하고 크게 외치며 신나게 걸었어요",
        result: "야호~! 하고 외치니 숲이 우리 목소리에 인사하는 것 같아!" },
      { id: "adventure.play.3", bookFrag: "폴짝폴짝 메뚜기처럼 뛰며 신나게 놀았어요", label: "폴짝 출발", qFrag: "폴짝 뛰며 출발할까", display: "🐸 폴짝 뛰며 출발!", value: "폴짝 뛰며 출발하기",
        result: "폴짝! 신나게 출발했어!" },
    ],
    episodes: [
      { // 시드0 (산책길) — "반짝 조약돌 길" (A=보물 찾기 / B=아기 토끼 구출)
        // [골든템플릿 v2 2026-07-13] 워크북 최종 내용으로 이관. obstaclePlay(Q5)·crisisSingle(Q7)·mids(Q6) 신규.
        sense: "어? 낑낑… 풀숲에서 울음소리가 들려.",
        senseQuestion: "풀숲을 어떻게 살펴볼까?",
        approaches: [
          { id: "adventure.explore.0.a", display: "🤫 살금살금 다가가자!", value: "살금살금 다가가 보기",
            bookFrag: "살금살금 다가갔어요",
            result: "살금살금 풀숲을 살펴보니 아기 토끼가 있어!" },
          { id: "adventure.explore.0.b", display: "📣 괜찮니~? 물어보자!", value: "괜찮니 하고 물어보기",
            bookFrag: "\"안녕?\" 하고 조심조심 다가갔어요",
            result: "괜찮니~? 물으니까 아기 토끼가 빼꼼 고개를 내밀었어!" } ],
        situation: "\"집을 잃어버렸어…\" 토끼가 훌쩍훌쩍 울어. 저기 빛나는 게 점점 더 커져! 보물인가 봐!",
        situationChat: "\"집 가는 길을 잃어버렸어…\" 토끼가 훌쩍훌쩍 울어. 저기 끝엔 무언가 반짝여. 보물인가 봐!",
        goalQuestion: "우리 어떤 모험을 떠날까?",
        crisisPick: [[0, 2], [0, 2]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [4, 5], // v2 Q7 단일 위기: A=곰 낮잠(cs4) / B=소나기 개울(cs5)
        goalResults: [
          "좋아, 보물 찾으러 출발! 토끼네 집도 보이면 알려 주자.",
          "좋아, 걱정 마! 우리가 집 찾아 줄게. 토끼가 등에 폭 업혔어." ],
        // Q5 걸림돌·놀이 (시드 공유, 도구 없음) — 에코는 경로별(B경로 토끼 반응)
        obstaclePlay: {
          bubble: "푹! 발이 낙엽 더미에 쏙 빠졌어! 간지러워서 깔깔 웃음이 나!",
          bubbleChat: "앗, 그런데 발이 낙엽 더미에 푹 빠졌어!",
          question: "어떻게 나오지?",
          options: [
            { id: "adventure.ep0.obstacle.a", display: "🐸 폴짝 뛰어나오자!", value: "폴짝 뛰어나오기",
              bookFrag: "폴짝, 개구리처럼 뛰어나왔어요", result: "폴짝! 개구리처럼 뛰어나왔어!" },
            { id: "adventure.ep0.obstacle.b", display: "🌀 데굴데굴 굴러 나오자!", value: "데굴데굴 굴러 나오기",
              bookFrag: "데굴데굴 낙엽을 굴러 쏙 빠져나왔어요", result: "데굴데굴~ 낙엽을 굴러 쏙 빠져나왔어!" } ],
          echoes: [
            ["폴짝! 개구리처럼 뛰어나왔어!", "데굴데굴~ 낙엽에서 굴러 쏙 빠져나왔어!"],
            ["폴짝 뛰어나오니 토끼가 처음으로 씨익 웃었어!", "데굴데굴 굴러 나오니 토끼가 웃음을 터뜨렸어!"] ] },
        // Q6 전진+복선 — 카드가 경로별이라 mids 사용 (id: adventure.ep0.mid{branch}.{a|b})
        mids: [
          { question: "저 쪽으로 어떻게 다가가지?", options: [
            { id: "adventure.ep0.mid0.a", display: "🐾 발소리를 죽여 가자!", value: "발소리 죽여 가기",
              bookFrag: "발소리를 죽이고 사뿐사뿐 걸었어요", result: "사뿐사뿐… 발소리도 새소리처럼 가벼워! 드디어 보물 앞에 도착했어!" },
            { id: "adventure.ep0.mid0.b", display: "👣 바짝 붙어서 가자!", value: "바짝 붙어서 가기",
              bookFrag: "서로 바짝 붙어 나란히 걸었어요", result: "바짝 붙으니까 마음도 든든해! 드디어 보물 앞에 도착했어!" } ] },
          { question: "비 오기 전에 어떻게 가지?", options: [
            { id: "adventure.ep0.mid1.a", display: "🏃 후다닥 달려가자!", value: "후다닥 달려가기",
              bookFrag: "후다닥 산책길을 씽씽 달렸어요", result: "후다닥! 숲속 길을 씽씽 달렸어!" },
            { id: "adventure.ep0.mid1.b", display: "☂️ 잎사귀 우산을 쓰고 가자!", value: "잎사귀 우산 쓰고 가기",
              bookFrag: "잎사귀 우산을 쓰고 산책길을 종종 걸었어요", result: "잎사귀 우산을 쓰고 총총 걸었어!" } ] } ],
        glimpses: [
          "그 빛이 점점 커지고 있어! 어? 커다란 그림자가 휙 지나갔어.",
          "찾았다, 조약돌 길! 집까지 안내해 줄 거야. 그런데 하늘에서 우르릉 소리가 나!" ],
        glimpseChat: ["보물이 점점 가까워지고 있어! 어? 그런데 커다란 그림자가 보여.", "길에서 토끼 발자국을 찾았어! 그런데 하늘에서 우르릉 소리가 나!"],
        climaxes: [
          "두구두구… 나무 구멍에 손을 쏙 넣었어! 반짝, 보물 상자를 찾았다!!",
          "\"엄마~!\" 클로버 지붕 집에서 토끼 가족이 우르르 나왔어! 꼬옥 안아 줬어." ],
        climaxChat: ["나무 구멍에 손을 쏙 넣어 보물 상자를 찾았어!", "\"엄마~ 나왔어~!\" 토끼 가족이 우르르 나와 꼬옥 안아 줬어!"],
        echoes: [
          "상자를 여니 반짝반짝 도토리 왕관이 나왔어! 돌아오는 길, 토끼가 폴짝! \"우리 집 찾았어!\" 손을 흔들었어.",
          "토끼 엄마가 꽃반지를 선물해 줬어! 아까 그 반짝임은 아침 이슬 맺힌 거미줄이었어. 보석처럼 반짝여!" ],
        echoChat: ["그러고는 보물 상자에서 도토리 왕관이 나왔어! 나무 옆에서 토끼 집도 찾았어!", "토끼 엄마가 꽃반지를 선물해 줬어!"],
        // [에필로그 소유] Q9 = echo 보상(왕관·꽃반지)을 질문이 받는다 · Q10 = 토끼와 작별. 동료는 아이 선택이라 카드에 명시 금지.
        closing: {
          rest: [
            { question: "도토리 왕관을 누구한테 씌워 줄까?", options: [
              { id: "adventure.ep0.rest0.a", display: "🐰 토끼한테 씌워 주자!", value: "토끼한테 왕관 씌워 주기",
                result: "토끼 머리에 씌우니 폴짝폴짝 행복해했어!" },
              { id: "adventure.ep0.rest0.b", display: "👑 우리가 써 보자!", value: "우리도 왕관 써 보기",
                result: "머리에 왕관을 쓰니 왕이 된 기분이야!" } ] },
            { question: "꽃반지로 뭘 하지?", options: [
              { id: "adventure.ep0.rest1.a", display: "💍 손가락에 쏙 껴 보자!", value: "꽃반지 손가락에 껴 보기",
                result: "손가락에 쏙! 꽃잎이 살랑살랑 흔들렸어." },
              { id: "adventure.ep0.rest1.b", display: "🌸 향기를 맡아 보자!", value: "꽃반지 향기 맡아 보기",
                result: "킁킁! 달콤한 꽃 향기가 코끝에 가득 찼어." } ] },
          ],
          farewell: [
            { question: "토끼랑 어떻게 인사할까?", options: [
              { id: "adventure.ep0.bye0.a", display: "🐰 코를 콩! 맞대자!", value: "코를 콩 맞대고 인사하기" },
              { id: "adventure.ep0.bye0.b", display: "👋 손인사를 하자!", value: "손 흔들며 잘 가라고 인사하기" } ] },
            { question: "토끼 가족한테 어떻게 인사할까?", options: [
              { id: "adventure.ep0.bye1.a", display: "💍 꽃반지를 흔들며 인사하자!", value: "꽃반지 흔들며 인사하기" },
              { id: "adventure.ep0.bye1.b", display: "🤗 다 같이 꼬옥 안아 주자!", value: "다 같이 꼬옥 안아 주기" } ] },
          ],
        },
        farewells: [
          "어? 왕관 안쪽에 글씨가 보여! '다음 보물은 시냇가에…' 가슴이 두근두근 뛰어!",
          "토끼가 귓속말했어. \"시냇가 무지개 폭포에 비밀이 숨어 있어…\" 가슴이 두근두근 뛰어!" ],
        // [북 연동 2026-07-08] 완주 산출물 저작 — 북 세계 규칙(주인공 단독, spec §0). 검수: companion-book-adventure.md
        summaries: [
          "숲속 산책길 끝 커다란 나무에서 무언가 반짝였어. {주인공:이는} 그 반짝임을 찾아 나섰지. 푹푹 빠지는 낙엽 더미도, 나무 아래 잠든 커다란 곰도 살금살금 지나왔어! 도토리 왕관을 찾아낸 오늘이 그대로 그림책이 됐어.",
          "산책길 덤불에서 집 잃은 아기 토끼가 훌쩍였어. {주인공:이가} 토끼네 집을 찾아 주기로 했지. 푹푹 빠지는 낙엽 더미도, 불어난 개울물도 씩씩하게 건넜어! 토끼 가족을 만난 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["반짝이는 건 뭐였을까?", "나무 구멍 속 도토리 왕관", "반짝이는 도토리 왕관"],
          ["토끼네 집은 어디일까?", "토끼야, 집으로 가자!", "산책길에서 만난 아기 토끼"] ],
        bookIntro: [
          "반짝 조약돌이 점점이 빛나는 숲속 산책길에 아침 해가 비친다. {주인공:이가} 콧노래를 부르며 산책길에 들어선다",
          "반짝 조약돌이 점점이 빛나는 숲속 산책길에 아침 해가 비친다. {주인공:이가} 콧노래를 부르며 산책길에 들어선다" ],
        bookEnding: [
          "보물 상자를 안은 채, 토끼 가족의 배웅을 받으며 산책길을 되돌아온다. 반짝이는 하루가 조약돌처럼 마음에 남는 밤이다",
          "토끼 가족이 폴짝폴짝 손을 흔들고, 반짝 조약돌 선물이 주머니에서 달그락거린다. 포근한 하루가 저물어 간다" ] },
      { // 시드1 (시냇가) — "떠내려온 아기 토끼" (bi0=토끼 집 데려다주기 / bi1=무지개 폭포·구슬)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final 이관. ⚠️ 워크북 A/B는 goals 회전과 반대 →
        //   bi=0(goals[1] 아기 토끼) = 워크북 B(집 데려다주기·안개 위기) · bi=1(goals[2] 폭포) = 워크북 A(구슬·미끌 바위).
        sense: "어? 나뭇잎 배를 탄 아기 토끼가 훌쩍훌쩍 울며 떠내려와!",
        senseChat: "어? 저기 나뭇잎 배를 탄 아기 토끼가 훌쩍훌쩍 울며 떠내려와! 물결에 흔들려서 토끼가 불안해 보여.",
        senseQuestion: "무엇을 할까?",
        approaches: [
          { id: "adventure.explore.1.a", display: "🙌 손을 뻗어 잡자!", value: "손을 뻗어 잡기",
            bookFrag: "손을 쭉 뻗어 살며시 다가가 보았어요",
            result: "손을 쭉 뻗어 아기 토끼의 나뭇잎 배를 물가로 살며시 데려왔어." },
          { id: "adventure.explore.1.b", display: "📣 이쪽이야~ 외치자!", value: "이쪽이야 하고 외치기",
            bookFrag: "\"거기 누구야?\" 하고 조심조심 다가갔어요",
            result: "이쪽이야~! 하고 외치자 나뭇잎 배가 물가로 천천히 다가왔어." } ],
        situation: "\"우리 집은 무지개 폭포 옆인데 길을 잃었어. 거기 무지개 구슬도 숨어 있어!\" 토끼가 훌쩍이며 말했어.",
        situationChat: "\"우리 집은 무지개 폭포 옆인데 길을 잃었어…\" 토끼가 훌쩍였어.",
        goalQuestion: "우리 어떤 모험을 떠날까?",
        crisisPick: [[0, 3], [0, 3]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [7, 6], // bi0=안개(cs7) / bi1=미끌 바위(cs6)
        goalResults: [
          "좋아, 집까지 데려다줄게! 토끼가 고마워하며 손을 꼭 잡았어.",
          "좋아, 무지개 폭포로! 토끼도 같은 길이라며 기쁘게 따라왔어." ],
        // Q5 걸림돌·놀이 — ⚠️ 워크북은 "물고기랑 놀아 줄까"(샛길)였다 → 길목 장애물로 재프레임(Q5 불변식).
        obstaclePlay: {
          bubble: "푸슛! 장난꾸러기 물고기가 물을 뿜었어! 물보라 때문에 앞이 안 보여, 이 물길을 지나가야 하는데!",
          bubbleChat: "앗, 그런데 푸슛! 장난꾸러기 물고기들이 물을 뿜으며 장난을 쳐서 앞이 안 보여!",
          question: "물고기들을 어떻게 지나가지?",
          // [§11.2 재저작 2026-07-22, ST-B 배정표 A.2] 옛 B "메롱~ 빠져나가자"는 게임(탭=물방울 팡)과
          // 모순이라 물방울 동사로 재저작 — A=맞받아치기 / B=팡팡 튀기기. 둘 다 물장난 탭.
          options: [
            { id: "adventure.ep1.obstacle.a", display: "💦 물장구로 맞받아치자!", value: "물장구로 맞받아치기",
              bookFrag: "첨벙첨벙 물장구로 맞받아치며 지나갔어요",
              result: "첨벙첨벙! 물장구로 맞받아치며 지나갔어! 깔깔깔!" },
            { id: "adventure.ep1.obstacle.b", display: "💧 물방울을 튀기자!", value: "물방울을 팡팡 튀기며 가기",
              bookFrag: "물방울을 팡팡 튀기며 신나게 지나갔어요",
              result: "팡팡! 물방울을 신나게 튀기며 지나갔어! 깔깔깔!" } ],
          echoes: [
            ["첨벙첨벙! 물장구를 치자 물고기들이 깜짝 놀라며 물속으로 사라졌어!", "팡팡! 물방울을 튀기자 물고기들이 깜짝 놀라며 물속으로 사라졌어!"],
            ["첨벙첨벙! 물장구에 물고기가 놀라서 사라졌어!", "팡팡! 물방울을 튀기니 물고기가 놀라서 사라졌어!"] ] },
        // Q6 전진+복선 — 목표별
        mids: [
          { question: "앞이 잘 안 보여! 어떻게 가야 할까?", options: [
            { id: "adventure.ep1.mid0.a", display: "🏃 후다닥 서두르자!", value: "후다닥 서두르기",
              bookFrag: "물가를 따라 씽씽 달렸어요", result: "후다닥! 물가를 따라 씽씽 달렸어!" },
            { id: "adventure.ep1.mid0.b", display: "🤝 토끼 손 잡고 천천히 가자!", value: "토끼 손 꼭 잡고 가기",
              bookFrag: "토끼 손을 꼭 잡고 물가를 조심조심 걸었어요", result: "토끼 손을 꼭 잡고 물가를 따라 조심조심 걸었어!" } ] },
          { question: "폭포가 가까이 있나 봐! 어떻게 다가가지?", options: [
            { id: "adventure.ep1.mid1.a", display: "💪 용감하게 성큼성큼!", value: "용감하게 성큼성큼 걷기",
              bookFrag: "가슴을 펴고 성큼성큼 씩씩하게 걸었어요", result: "성큼성큼! 씩씩하게 다가가 보자!" },
            { id: "adventure.ep1.mid1.b", display: "🎵 노래 부르며 가자!", value: "노래 부르며 가기",
              bookFrag: "랄랄라 노래를 부르며 걸었어요", result: "랄랄라~ 노래를 부르며 다가가 보자!" } ] } ],
        glimpses: [
          "폭포 소리가 들리기 시작했어! 그런데 하얀 구름이 스르르 내려와…",
          "물빛이 일곱 빛깔로 변해 가! 그런데 콰르릉… 폭포 소리가 점점 커져." ],
        glimpseChat: ["어? 저기서 폭포 소리가 들려! 그런데 하얀 안개도 스르르 내려와.", "어? 콰르릉… 폭포 소리가 커지고 있어! 물안개가 얼굴에 살짝 닿았어."],
        climaxes: [
          "콰아아! 폭포 옆 집에서 \"우리 아가~!\" 토끼 가족이 우르르 달려 나왔어!",
          "폭포 커튼을 지나니… 우와!! 무지개 구슬이 반짝반짝 빛나고 있어!" ],
        climaxChat: ["찾았다! 폭포 옆에서 \"우리 아가~!\" 하며 토끼 가족이 달려 나왔어!", "무지개 폭포로 다가가니… 무지개 구슬이 반짝반짝 빛나고 있어!"],
        echoes: [
          "해님이 쨍 비쳤어! 폭포에 무지개가 떴어. 물보라 사이로 무언가 반짝, 저게 무지개 구슬인가 봐!",
          "구슬을 비추니 사방에 무지개가 쫙 펼쳐졌어! 토끼도 바로 옆 자기 집으로 쏙 들어갔어!" ],
        echoChat: ["그때 폭포에 무지개가 떴어!", "구슬을 비추니 사방에 무지개가 쫙 펼쳐졌어!"],
        // [에필로그 소유] Q9 = 무지개·구슬을 받는다 · Q10 = 토끼(가족)와 작별.
        closing: {
          rest: [
            { question: "폭포 앞에서 뭘 해 볼까?", options: [
              { id: "adventure.ep1.rest0.a", display: "🌈 무지개를 따라 그리자!", value: "손가락으로 무지개 따라 그리기",
                result: "손가락으로 쭉! 무지개 모양을 그대로 따라 그렸어." },
              { id: "adventure.ep1.rest0.b", display: "💦 폭포 물에 손을 담그자!", value: "폭포 물에 손 담가 보기",
                result: "손끝이 시원해! 물방울이 반짝반짝 튀었어." } ] },
            { question: "무지개 구슬을 어떻게 할까?", options: [
              { id: "adventure.ep1.rest1.a", display: "👀 구슬 안을 들여다보자!", value: "구슬 안 들여다보기",
                result: "안을 들여다보니 작은 무지개가 빙글빙글 돌아!" },
              { id: "adventure.ep1.rest1.b", display: "🐰 토끼한테 비춰 보자!", value: "토끼한테 구슬 비춰 주기",
                result: "토끼 털이 무지개색으로 반짝 빛났어! 폴짝폴짝 뛰며 좋아했어." } ] },
          ],
          farewell: [
            { question: "토끼 가족이 배웅 나왔어. 어떻게 인사할까?", options: [
              { id: "adventure.ep1.bye0.a", display: "🌈 무지개 보며 손 흔들자!", value: "무지개 보며 손 흔들기" },
              { id: "adventure.ep1.bye0.b", display: "🤗 하나씩 꼬옥 안아 주자!", value: "하나씩 꼬옥 안아 주기" } ] },
            { question: "토끼 집도 찾았어. 어떻게 인사할까?", options: [
              { id: "adventure.ep1.bye1.a", display: "🌈 무지개를 한 번 더 만들자!", value: "무지개 한 번 더 만들어 주기" },
              { id: "adventure.ep1.bye1.b", display: "👋 물가에서 손을 흔들자!", value: "물가에서 손 흔들기" } ] },
          ],
        },
        farewells: [
          "토끼가 나뭇잎 배를 선물해 줬어! \"초록 언덕 개울까지 갈 수 있어~\" 하고 웃었어.",
          "어? 구슬 속에 초록 언덕이 비쳐! 다음 모험 장소인가 봐, 가슴이 두근두근 뛰어!" ],
        summaries: [
          "나뭇잎 배를 탄 아기 토끼가 시냇물에 떠내려왔어. {주인공:이는} 그 토끼를 집까지 데려다주기로 했지. 미끄러운 이끼 바위도, 세찬 물살도 조심조심 건넜어! 무지개 폭포 옆 집을 찾은 오늘이 그대로 그림책이 됐어.",
          "저 멀리서 콰아아 폭포 소리가 들려왔어. {주인공:이는} 무지개 폭포를 찾아 나섰지. 미끄러운 이끼 바위도, 세차게 흐르는 물살도 조심조심 건넜어! 물보라 위 무지개를 만난 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["아기 토끼는 집을 찾을 수 있을까?", "아기 토끼의 집을 찾아서", "나뭇잎 배를 탄 아기 토끼"],
          ["무지개 폭포에는 뭐가 있을까?", "무지개 폭포를 찾아서", "콰아아! 무지개 폭포 모험"] ],
        bookIntro: [
          "졸졸 흐르는 시냇가에서 물고기들이 헤엄치고 물방울이 톡톡 튄다. {주인공:이가} 시냇가로 나온다",
          "졸졸 흐르는 시냇가에서 물고기들이 헤엄치고 물방울이 톡톡 튄다. {주인공:이가} 시냇가로 나온다" ],
        bookEnding: [
          "폭포 옆 토끼네 집에서 손 인사가 멀어지고, 선물받은 나뭇잎 배가 품에 안긴다. 물소리를 자장가 삼아 잠드는 밤이다",
          "일곱 빛깔 구슬을 손에 쥐고 시냇물을 따라 집으로 돌아온다. 촤아 폭포 소리가 귓가에 남는 밤이다" ] },
      { // 시드2 (초록 언덕) — "바람에 날아온 지도" (bi0=지도 조각 모으기 / bi1=연 되찾기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final 이관. 목표쌍 = GOAL_PAIR_INDEX(goal.3·goal.4).
        sense: "팔랑~ 종이가 얼굴에 착 붙었어! 지도 조각이야! 저기선 토끼가 \"내 연~!\" 하고 울어.",
        senseChat: "어? 저기 봐! 팔랑~ 지도 조각이 나뭇가지에 걸려 있어!⏎그런데 저기선 토끼가 코를 훌쩍이며 울고 있어.",
        senseQuestion: "뭘 먼저 살펴보지?",
        approaches: [
          { id: "adventure.explore.2.a", display: "🗺️ 조각을 자세히 보자!", value: "지도 조각을 자세히 보기",
            bookFrag: "종이 조각을 코앞까지 당겨 자세히 들여다보았어요",
            result: "요리조리 살펴보니… 보물 지도 조각이야! 나머지는 바람에 날아가고 있어." },
          { id: "adventure.explore.2.b", display: "🏃 토끼에게 달려가자!", value: "토끼에게 달려가기",
            bookFrag: "소리가 나는 쪽으로 다다닥 달려갔어요",
            result: "지도 조각을 손에 꼭 쥐고 토끼에게 달려갔어!" } ],
        situation: "토끼가 훌쩍훌쩍 울어. \"바람이 내 연을 데려갔어…\" 빨간 연이 저 멀리 멀어지고 있어. 손에 쥔 지도 조각도 나머지가 바람에 날아가는 중이야!",
        situationChat: "어? 토끼가 \"바람이 내 연을 데려갔어…\"라며 하늘을 가리키며 훌쩍여.",
        goalQuestion: "우리 어떤 모험을 떠날까?",
        crisisPick: [[0, 2], [0, 2]], // [옛 폴백] 미사용
        crisisSingle: [8, 9], // bi0=까치 둥지(cs8) / bi1=가시나무 연줄(cs9)
        goalResults: [
          "좋아, 지도 조각을 모아 보물을 찾자!",
          "좋아, 연아 기다려~! 우리가 꼭 찾아줄게!" ],
        // Q5 걸림돌·놀이 — 민들레 홀씨가 앞을 가림(길목 장애물). 워크북 문안 유지(이미 통과형).
        obstaclePlay: {
          bubble: "후~! 민들레 홀씨가 새하얗게 몰려와 앞을 가려! 코에 붙어 간지러워, 에취!",
          bubbleChat: "앗, 그런데 민들레 씨가 바람에 날려와 앞을 가려! 코끝이 간지러워, 에취!",
          question: "어떻게 지나가지?",
          options: [
            { id: "adventure.ep2.obstacle.a", display: "🌬️ 후~ 불며 달리자!", value: "후 불며 달리기",
              bookFrag: "후우 홀씨를 불어 헤치며 달려 나갔어요",
              result: "후~! 홀씨를 불며 달리니 구름 속을 나는 것 같아! 깔깔깔!" },
            { id: "adventure.ep2.obstacle.b", display: "🦋 나비처럼 홀씨 사이를 지나가자!", value: "나비처럼 홀씨 사이를 지나가기",
              bookFrag: "나비처럼 살랑살랑 홀씨 사이를 사뿐 지나갔어요",
              result: "나비처럼 살랑살랑~ 홀씨 사이를 사뿐 지나갔어! 깔깔깔!" } ],
          echoes: [
            ["후~! 홀씨를 불며 달리니 주변이 뿌옇게 변했어! 마치 구름 속을 나는 기분이야!", "나비처럼 살랑살랑~ 홀씨 사이를 지나가니 마치 춤추는 것 같아!"],
            ["후~! 홀씨를 불며 달리니 토끼가 에취! 하며 웃었어!", "나비처럼 살랑살랑 지나가니 토끼가 즐거운지 웃었어!"] ] },
        mids: [
          { question: "마지막 조각은 어떻게 찾지?", options: [
            { id: "adventure.ep2.mid0.a", display: "👀 높은 곳을 살펴보자!", value: "높은 곳을 살펴보기",
              bookFrag: "발끝을 들고 이리저리 두리번두리번 살폈어요", result: "두리번두리번… 있다! 저기!" },
            { id: "adventure.ep2.mid0.b", display: "👂 바람 소리를 따라가자!", value: "바람 소리를 따라가기",
              bookFrag: "귀를 쫑긋 세우고 바람 소리를 따라갔어요", result: "귀 쫑긋… 바람 소리를 따라가니, 저기 있다!" } ] },
          { question: "연이 위험해! 어떻게 다가가지?", options: [
            { id: "adventure.ep2.mid1.a", display: "🏃 전속력으로 달리자!", value: "전속력으로 달리기",
              bookFrag: "바람보다 빠르게 슈웅 달렸어요", result: "슈웅~! 바람보다 빨리 달렸어!" },
            { id: "adventure.ep2.mid1.b", display: "🤫 바람 멈추기를 기다리자!", value: "바람이 잦아들 때 다가가기",
              bookFrag: "바람이 잦아들 때를 기다렸다 살금살금 다가갔어요", result: "바람이 잦아들 때를 살짝 기다렸다 다가갔어!" } ] } ],
        glimpses: [
          "찾았다, 두 번째 조각! 이제 마지막 하나만 찾으면 돼! 그런데 바람이 휘이잉~ 세져.",
          "빨간 연이 보여! 그런데 휘이잉~ 연이 나무 쪽으로 끌려가!" ],
        glimpseChat: ["찾았다, 두 번째 조각! 이제 마지막 하나만 찾으면 돼!", "어? 빨간 연이 보이는데, 바람에 휘말려 나무 쪽으로 점점 끌려가고 있어!"],
        climaxes: [
          "착착착~ 지도가 완성됐어! 별 표시 바위 아래에서… 반짝, 황금 열쇠다!!",
          "팔랑~ 연이 다시 하늘로 날아올랐어! \"내 연이 돌아왔어!!\" 다 같이 높이높이 날렸어!" ],
        climaxChat: ["지도 완성! 지도에 적힌 대로 바위 아래를 가보니… 반짝, 황금 열쇠다!", "토끼가 \"내 연이 돌아왔어!\" 하고 기뻐서 깡충깡충 뛰었어! 연이 다시 하늘 높이 날아올랐어!"],
        echoes: [
          "열쇠가 햇빛에 반짝반짝 빛나! 내려오는 길, 토끼 연도 나뭇가지에서 찾아 돌려주니 폴짝폴짝 좋아해!",
          "어? 연 꼬리에 지도 조각이 붙어 있어! 토끼가 \"네 선물이야!\" 하고 건네줬어." ],
        echoChat: ["황금 열쇠가 반짝반짝 빛나!", "어? 연 꼬리에 지도 조각이 붙어 있어! 토끼가 \"네 선물이야!\" 하며 방긋 웃으며 건네줬어."],
        // [에필로그 소유] Q9 = 황금 열쇠·지도 조각을 받는다 · Q10 = 토끼와 작별(연 = 이 시드 소재).
        closing: {
          rest: [
            { question: "이걸로 무엇을 해볼까?", options: [
              { id: "adventure.ep2.rest0.a", display: "🔑 두 손으로 꼭 쥐어 보자!", value: "열쇠를 두 손으로 쥐어 보기",
                result: "두 손에 꼭! 놓칠까 봐 손에 힘이 들어갔어." },
              { id: "adventure.ep2.rest0.b", display: "☀️ 햇빛에 비춰 보자!", value: "열쇠를 햇빛에 비춰 보기",
                result: "햇빛에 비추니 열쇠가 눈이 부시게 반짝여!" } ] },
            { question: "지도 조각으로 뭘 해보지?", options: [
              { id: "adventure.ep2.rest1.a", display: "🗺️ 무슨 그림인지 펼쳐 보자!", value: "지도 조각 펼쳐 보기",
                result: "펼쳐 보니 꼬불꼬불 길이 그려져 있어! 보물 지도인가 봐. 다음에도 함께 떠나자!" },
              { id: "adventure.ep2.rest1.b", display: "🎒 주머니에 쏙 넣어 두자!", value: "지도 조각 주머니에 넣기",
                result: "주머니에 쏙! 다음에 꺼내 볼 생각에 두근두근해." } ] },
          ],
          farewell: [
            // [연속성 2026-07-21] 챗 지도조각 경로엔 연 회수 비트가 없어 "토끼 연도 찾았어!"가 허위 선언이었다
            //   (그 문구는 책 echo 원문에만 존재). 카드 2장이 토끼 인사이므로 배웅 한 구절로 재소환만 한다.
            { question: "우리 어떻게 인사할까?", options: [
              { id: "adventure.ep2.bye0.a", display: "👋 언덕 아래까지 서로 바래다주자!", value: "언덕 아래까지 바래다주기" },
              { id: "adventure.ep2.bye0.b", display: "🐰 함께 손 잡고 흔들자!", value: "앞발 잡고 흔들기" } ] },
            { question: "토끼랑 어떻게 헤어질까?", options: [
              { id: "adventure.ep2.bye1.a", display: "🪁 함께 연을 날리자!", value: "함께 연 날리기" },
              { id: "adventure.ep2.bye1.b", display: "👋 언덕 위에서 손을 흔들자!", value: "언덕 위에서 손 흔들기" } ] },
          ],
        },
        farewells: [
          "이 열쇠는 어디 문을 열까? 지도 뒷면에 동굴 그림이 있어! 가슴이 두근두근 뛰어!",
          "지도 조각 뒷면에 동굴 그림이 있어! 다음 모험 예고인가 봐, 가슴이 두근두근 뛰어!" ],
        summaries: [
          "언덕 풀 사이에 낡은 종이 조각들이 흩어져 있었어. {주인공:이는} 그 조각을 모아 보기로 했지. 따끔한 가시덤불도, 나무 꼭대기에 걸린 조각도 되찾았어! 보물 지도를 완성한 오늘이 그대로 그림책이 됐어.",
          "아기 토끼가 놓친 빨간 연이 하늘로 날아가 버렸어. {주인공:이는} 그 연을 되찾아 주기로 했지. 따끔한 가시덤불도, 나무 꼭대기에 걸린 연줄도 조심조심 풀어냈어! 연이 구름 옆에서 춤춘 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["보물 지도를 찾아서", "마지막 종이 조각은 어디 있을까?", "보물 지도를 완성한 날"],
          ["연은 어디까지 날아갈까?", "빨간 연을 찾아서", "아기 토끼와 빨간 연"] ],
        bookIntro: [
          "넓은 초록 언덕에 부드러운 바람이 살랑살랑 분다. {주인공:이가} 두 팔을 활짝 벌리고 달려온다",
          "넓은 초록 언덕에 부드러운 바람이 살랑살랑 분다. {주인공:이가} 두 팔을 활짝 벌리고 달려온다" ],
        bookEnding: [
          "황금 열쇠를 손에 꼭 쥐고 언덕을 내려온다. 지도 뒷면의 동굴 그림을 떠올리며 잠드는 밤이다",
          "다시 하늘을 나는 빨간 연이 점점 작아진다. 선물받은 지도 조각을 품에 안고 잠드는 밤이다" ] },
      { // 시드3 (깜깜 동굴) — "동굴 속 반짝돌" (bi0=수정 방 찾기 / bi1=반짝돌 찾아 주기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final 이관. 목표쌍 = GOAL_PAIR_INDEX(goal.5·goal.6).
        sense: "어른어른…? 안쪽에서 뭔가 빛났어! 바위 뒤에선 훌쩍훌쩍 울음소리가 들려!",
        senseChat: "어? 저기 뭔가 빛났어!⏎그런데 바위 뒤에선 훌쩍훌쩍 울음소리가 들려!",
        senseQuestion: "무엇을 할까?",
        approaches: [
          { id: "adventure.explore.3.a", display: "🤫 살금살금 다가가자!", value: "살금살금 다가가 보기",
            bookFrag: "살금살금 다가갔어요",
            result: "살금살금… 바위 뒤에 아기 토끼가 있어!" },
          { id: "adventure.explore.3.b", display: "📣 누구니~? 물어보자!", value: "누구니 하고 물어보기",
            bookFrag: "숨을 죽이고 조심스레 다가가 보았어요",
            result: "누구니~? 물으니 바위 뒤에서 아기 토끼가 빼꼼 나왔어!" } ],
        situation: "토끼가 \"내 반짝돌이 데굴데굴 굴러가 버렸어…\" 하고 울먹여. 그런데 동굴 벽에는 반짝반짝 빛나는 수정 방 그림이 있어!",
        situationChat: "\"내 반짝돌이 동굴 안에 굴러가 버렸어…\" 토끼가 울먹여. 동굴 벽에는 수정 방 그림이 있어!",
        goalQuestion: "우리 어떤 모험을 떠날까?",
        crisisPick: [[0, 2], [0, 2]], // [옛 폴백] 미사용
        crisisSingle: [10, 11], // bi0=랜턴 꺼짐(cs10) / bi1=깊은 웅덩이(cs11)
        goalResults: [
          "좋아, 벽 그림을 따라 수정 방으로! 토끼도 같이 가기로 했어.",
          "좋아, 반짝돌을 찾아 주자! 토끼가 귀를 쫑긋 세우며 일어났어." ],
        // Q5 걸림돌·놀이 — ⚠️ 워크북은 "메아리 놀이 한 판 더"(샛길) → 메아리로 갈림길을 고르는 장애물로 재프레임.
        obstaclePlay: {
          bubble: "앗, 동굴이 두 갈래야! 어느 쪽으로 가야 할지 모르겠어. 큰 길일수록 메아리가 길게 울린대!",
          bubbleChat: "앗, 동굴이 두 갈래야! 어디로 가야 할지 모르겠어.",
          question: "메아리를 울려 길을 찾아보자! 뭐라고 외칠까?",
          options: [
            { id: "adventure.ep3.obstacle.a", display: "📣 사랑해~ 외치자!", value: "사랑해 하고 외치기",
              bookFrag: "\"사랑해~!\" 하고 크게 외쳤어요",
              result: "사랑해~! 메아리가 길게 울려 퍼지며 큰 길을 알려 줬어! 마음까지 몽글몽글해!" },
            { id: "adventure.ep3.obstacle.b", display: "🎵 랄랄라~ 노래하자!", value: "랄랄라 노래하기",
              bookFrag: "랄랄라 노래를 불렀어요",
              result: "랄랄라~ 동굴이 다 같이 따라 부르며 큰 길을 알려 줬어! 깔깔 웃음이 나!" } ],
          echoes: [
            ["사랑해~! 메아리가 더 크게 들리는 길로 가 보자!", "랄랄라~ 소리가 길게 울린 쪽이 큰 길이야!"],
            ["사랑해! 메아리에 토끼도 처음으로 씨익 웃었어!", "랄랄라~ 노래하니 토끼도 따라 흥얼거렸어!"] ] },
        mids: [
          { question: "조금 어둑한걸? 어떻게 지나갈까?", options: [
            { id: "adventure.ep3.mid0.a", display: "👣 바짝 붙어서 가자!", value: "바짝 붙어서 가기",
              bookFrag: "바짝 붙어 한 걸음씩 걸었어요", result: "바짝 붙으니까 든든해!" },
            { id: "adventure.ep3.mid0.b", display: "💪 씩씩하게 가자!", value: "씩씩하게 가기",
              bookFrag: "가슴을 쭉 펴고 씩씩하게 걸었어요", result: "가슴을 쭉 펴고 씩씩하게 걸으니 겁이 하나도 안 나!" } ] },
          { question: "어떻게 가볼까?", options: [
            { id: "adventure.ep3.mid1.a", display: "👣 자국을 따라가 보자!", value: "빛 가루 자국 따라가기",
              bookFrag: "빛 가루 자국을 따라 총총총 걸었어요", result: "걸어가 보니 깊은 웅덩이 앞에 도착했어!" },
            { id: "adventure.ep3.mid1.b", display: "👂 물소리를 따라가자!", value: "물소리를 따라가기",
              bookFrag: "귀를 쫑긋 세우고 물소리를 따라갔어요", result: "첨벙첨벙 물소리를 따라 걸어갔어!" } ] } ],
        glimpses: [
          "저 앞에 살며시 빛나는 빛이 보여! 그런데 랜턴이 깜빡… 깜빡? 이상해.",
          "어른어른… 바닥에 빛 가루 자국이 있어! 그런데 어디선가 첨벙, 물소리가 나!" ],
        glimpseChat: ["어? 저 앞에 빛이 보여! 그런데 랜턴이 깜빡깜빡 이상해.", "반짝반짝… 바닥에 반짝돌 가루가 있어! 어디선가 첨벙, 물소리도 들려!"],
        climaxes: [
          "모퉁이를 도니… 우와아!! 수정 방이다! 온통 반짝반짝, 별빛 궁전 같아!",
          "반짝돌을 목에 걸자 화아악! 동굴이 별밤처럼 반짝반짝해졌어!" ],
        climaxChat: ["저기 수정 방이다! 별빛 궁전 같아!", undefined],
        echoes: [
          "수정 하나가 톡, 선물처럼 떨어졌어! 저기 바닥엔 토끼 반짝돌도 반짝반짝 빛나! 토끼가 폴짝폴짝 뛰어!",
          "토끼가 반짝돌 조각을 나눠 주며 \"우정의 빛이야!\" 하고 웃었어. 그 빛에 저 안쪽 수정 방도 반짝반짝 빛나!" ],
        echoChat: ["그러자 수정 하나가 톡 떨어졌어!", "토끼가 고맙다며 반짝돌 조각을 하나 나눠 줬어!"],
        // [에필로그 소유] Q9 = 수정·반짝돌 조각을 받는다 · Q10 = 토끼와 작별(깜깜 동굴 = 빛으로 인사).
        closing: {
          rest: [
            { question: "이걸로 뭘 해 볼까?", options: [
              { id: "adventure.ep3.rest0.a", display: "💎 손바닥에 올려 보자!", value: "수정을 손바닥에 올려 보기",
                result: "손바닥 위에서 반짝였어! 안에 작은 별이 든 것 같아." },
              { id: "adventure.ep3.rest0.b", display: "🌑 어두운 쪽을 비춰 보자!", value: "수정으로 어두운 쪽 비춰 보기",
                result: "어두운 구석까지 환하게 밝아졌어!" } ] },
            { question: "반짝돌 조각으로 뭘 할까?", options: [
              { id: "adventure.ep3.rest1.a", display: "✨ 주머니에 넣어 두자!", value: "반짝돌 주머니에 넣기",
                result: "주머니가 반짝반짝! 별주머니가 됐어." },
              { id: "adventure.ep3.rest1.b", display: "🌟 머리 위로 높이 들자!", value: "반짝돌 높이 들어 보기",
                result: "높이 드니까 천장이 반짝반짝 빛나!" } ] },
          ],
          farewell: [
            { question: "우리가 어떻게 인사할까?", options: [
              { id: "adventure.ep3.bye0.a", display: "💎 수정을 들어 반짝이며 인사하자!", value: "수정을 들어 반짝 인사하기" },
              { id: "adventure.ep3.bye0.b", display: "🤗 꼬옥 안고 인사하자!", value: "꼬옥 안고 인사하기" } ] },
            { question: "우리 어떻게 인사할까?", options: [
              { id: "adventure.ep3.bye1.a", display: "✨ 반짝돌 흔들며 인사하자!", value: "반짝돌 흔들며 인사하기" },
              { id: "adventure.ep3.bye1.b", display: "👋 동굴 앞까지 배웅하자!", value: "동굴 앞까지 배웅하기" } ] },
          ],
        },
        farewells: [
          "수정을 비추니 무지개 글씨가 떠올라! '다음 열쇠는 숲속에…' 가슴이 두근두근 뛰어!",
          "반짝돌 조각이 콩닥콩닥 빛나! \"숲속 산책길도 환히 비춰 줄게~\" 토끼가 속삭였어." ],
        summaries: [
          "깜깜한 동굴 안쪽에서 무언가 어른어른 빛났어. {주인공:이는} 그 빛을 찾아내기로 했지. 데굴데굴 구르는 자갈밭도, 툭 꺼져 버린 등불도 씩씩하게 헤쳐 냈어! 천장 가득 수정이 빛난 오늘이 그대로 그림책이 됐어.",
          "아기 토끼의 반짝돌이 동굴 바닥으로 데굴데굴 굴러갔어. {주인공:이는} 그 반짝돌을 찾아 주기로 했지. 울퉁불퉁 자갈밭도, 툭 꺼져 버린 등불도 씩씩하게 헤쳐 냈어! 파란 반짝돌을 되찾은 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["동굴 안쪽엔 뭐가 있을까?", "반짝이는 수정 동굴", "깜깜한 동굴 모험"],
          ["돌은 어디로 굴러갔을까?", "데굴데굴 굴러간 반짝 돌", "아기 토끼의 반짝돌"] ],
        bookIntro: [
          "깜깜 동굴 입구에서 물방울이 똑, 똑 울린다. {주인공:이가} 조심조심 안을 들여다본다",
          "깜깜 동굴 입구에서 물방울이 똑, 똑 울린다. {주인공:이가} 조심조심 안을 들여다본다" ],
        bookEnding: [
          "손안의 수정이 무지개 글씨를 비춘다. 다음 열쇠가 숨은 숲속을 떠올리며 잠드는 밤이다",
          "나눠 받은 반짝돌 조각이 콩닥콩닥 빛난다. 숲속 산책길을 환히 비춰 줄 빛을 품고 잠드는 밤이다" ] },
    ],
    goals: [
      // [교차목표 정리 2026-08-05 — 편집장 판정] **사물 목표의 책에서 아기 토끼를 전부 걷어냈다.**
      //   아이가 Q3에서 "보물"을 골랐는데 책이 "집 잃은 토끼"로 열리고 그 곤경이 목표와 무관하게
      //   흘러가던 문제(편집장 실지적: "뜬금없고 뒤에 안 이어진다"). 이제 책은 **고른 목표의 이야기만** 담는다.
      //   → 그래서 여기 helpee도 없앤다. 산문에 없는 인물을 cast에 남기면 그림 파이프라인이
      //     "목록의 캐릭터는 반드시 그린다" 계약대로 **본문에 없는 토끼를 그린다**(유령 등장).
      //   ⚠️ 2026-07-30의 반대 방향 결정(uncast 승격)을 **뒤집는 것**이다 — 그때는 산문에 토끼가
      //     있는데 cast에 없어서 올렸고, 지금은 산문에서 토끼를 뺐으니 cast에서도 내린다.
      //     표지는 원래부터 사물이었다(companionCoverArt "adventure.goal.0" = the treasure chest).
      //   같은 사정 = goal.2(무지개 폭포) · goal.3(지도 조각) · goal.5(수정 방).
      //   토끼가 **목표 자체**인 goal.1/4/6은 그대로 둔다.
      { id: "adventure.goal.0", label: "보물 찾기", qFrag: "반짝이는 보물을 찾으러 갈까", display: "💎 반짝이는 보물을 찾자!", value: "반짝이는 보물을 찾으러 가기",
        result: "좋아, 보물을 찾으러 가자! 가슴이 두근두근!" },
      // [trait 정화 2026-07-18] helpee.trait은 **초상 프롬프트 전용**이다(소비처: PreviewStory.tsx `generateHelperPortrait`
      //   + pilot_scene_spec_render.ts. outlineBlock의 factPack 섹션은 appearance만 읽고 trait은 안 쓴다).
      //   따라서 여기 감정·상태·상황어를 넣으면 그 표정으로 초상이 굳고, 참조가 붙는 전 페이지를 덮는다
      //   (friendship 실측 인과 — eaba39e). 정체(종·색·체형·소지품)만 쓴다. 상황은 beat/prose가 담당.
      //   adventure의 아기 토끼는 goal.1/4/6이 같은 이름이므로 외형도 동일하게 둔다.
      //   ⚠️ 육안 검수 실측: "긴 귀"만 쓰면 초상은 제각각으로 갈린다. 형태를 못 박는다 — "쫑긋 세워 올린 긴 귀"로 고정.
      //   [정체성 변경 2026-07-22, 사용자 확정] 옛 설계는 접힌 귀(lop)였으나 세운 귀로 통일 — 배경 16파일·마스터(adventure-rabbit)·힌트카드 9장·책 초상 전수 정정.
      //   과거 접힌 귀를 쓴 이유(animal world 주인공이 토끼일 때 helpee와 실루엣 구분)는 폐기 — 세운 귀 통일이 우선(사용자 최종목표: 책에 접힌 귀 0).
      { id: "adventure.goal.1", helpee: { name: "아기 토끼", trait: "크림색 아기 토끼 — 하얀 배와 발, 쫑긋 세워 올린 긴 귀에 안쪽만 연분홍, 목에 하늘색 스카프, 크고 동그란 눈" }, label: "아기 토끼 구출", qFrag: "아기 토끼를 도와줄까", display: "🐰 아기 토끼를 도와주자!", value: "길 잃은 아기 토끼를 도와주기",
        result: "좋아, 아기 토끼를 도와주자! 걱정 마, 우리가 있잖아!" },
      { id: "adventure.goal.2", label: "무지개 폭포", qFrag: "무지개 폭포를 찾아가 볼까", display: "🌈 무지개 폭포를 찾아가자!", value: "무지개 폭포를 찾아가기",
        result: "좋아, 무지개 폭포로 출발! 어떤 모습일까, 두근두근!" },
      { id: "adventure.goal.3", label: "지도 조각 모으기", qFrag: "지도 조각을 모아 볼까", display: "🗺️ 지도 조각을 모으자!", value: "찢어진 지도 조각을 모아 붙이기",
        result: "좋아, 지도 조각을 모으자! 탐험가처럼 척척!" },
      // [골든템플릿 v2] 워크북 s2·s3 목표 — GOAL_PAIR_INDEX가 시드별로 짝지어 준다.
      { id: "adventure.goal.4", helpee: { name: "아기 토끼", trait: "크림색 아기 토끼 — 하얀 배와 발, 쫑긋 세워 올린 긴 귀에 안쪽만 연분홍, 목에 하늘색 스카프, 크고 동그란 눈" }, label: "연 되찾기", qFrag: "바람에 날아간 연을 찾아 줄까", display: "🪁 연을 찾아주자!", value: "바람에 날아간 빨간 연을 되찾아 주기",
        result: "좋아, 연아 기다려~! 토끼가 우리 손을 꼭 잡았어." },
      { id: "adventure.goal.5", label: "수정 방 찾기", qFrag: "반짝이는 수정 방을 찾아볼까", display: "💎 수정 방을 찾자!", value: "동굴 속 반짝이는 수정 방을 찾아내기",
        result: "좋아, 벽 그림을 따라 수정 방으로! 가슴이 두근두근!" },
      { id: "adventure.goal.6", helpee: { name: "아기 토끼", trait: "크림색 아기 토끼 — 하얀 배와 발, 쫑긋 세워 올린 긴 귀에 안쪽만 연분홍, 목에 하늘색 스카프, 크고 동그란 눈" }, label: "반짝돌 찾기", qFrag: "굴러가 버린 반짝돌을 찾아 줄까", display: "✨ 반짝돌을 찾아 주자!", value: "데굴데굴 굴러간 반짝돌을 찾아 주기",
        result: "좋아, 반짝돌을 찾아 주자! 조금만 기다려!" },
    ],
    helpers: [
      { id: "adventure.helper.0", art: "크림색 짧은 털 강아지 — 갈색 늘어진 귀, 통통한 몸, 빨간 목줄", label: "강아지", introFrag: "강아지가 멍멍! 꼬리를 흔들며 달려왔어", qFrag: "씩씩한 강아지랑 같이 갈까", display: "🐶 강아지랑 같이 가자!", value: "씩씩한 강아지랑 함께 가기",
        result: "강아지가 앞장서서 킁킁! 길 냄새를 맡아 줬어." },
      { id: "adventure.helper.1", art: "하늘색 작은 새 — 흰 배, 짧은 주황 부리, 동그란 몸", label: "파랑새", introFrag: "파랑새가 포르르 날아와 어깨에 앉았어", qFrag: "하늘을 나는 파랑새랑 같이 갈까", display: "🐦 파랑새랑 같이 가자!", value: "하늘을 나는 파랑새랑 함께 가기",
        result: "파랑새가 포르르! 하늘에서 길을 알려 줬어!" },
      { id: "adventure.helper.2", art: "적갈색 다람쥐 — 크림색 배, 풍성한 꼬리, 목에 두른 파란 스카프", label: "다람쥐", introFrag: "다람쥐가 포록 나무에서 내려왔어", qFrag: "재빠른 다람쥐랑 같이 갈까", display: "🐿️ 다람쥐랑 같이 가자!", value: "재빠른 다람쥐랑 함께 가기",
        result: "다람쥐가 폴짝폴짝 앞장섰어! 숲길은 자기가 다 안대!" },
      { id: "adventure.helper.3", art: "주인공 또래 아이 체구 — 챙 넓은 탐험 모자, 반바지, 작은 배낭", humanForm: "peer", label: "모험가 친구", introFrag: "배낭을 멘 모험가 친구가 손을 흔들며 왔어", qFrag: "모험가 친구랑 같이 갈까", display: "🤠 모험가 친구랑 같이 가자!", value: "용감한 모험가 친구랑 함께 가기",
        result: "모험가 친구가 배낭에서 망원경을 꺼내 줬어. 멀리까지 볼 수 있어 든든해!" },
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
      // [골든템플릿 v2] Q7 단일 위기 — 동료활약 솔루션(강아지/파랑새). cs4=s0A 곰 / cs5=s0B 소나기.
      { crisis: "보물 나무 앞에서 커다란 곰이 낮잠을 잠",
        crisisIntro: "드르렁~ 쿨쿨! 보물 나무 앞에서 커다란 곰이 낮잠 중이야! 깨우면 큰일 나!",
        crisisIntroChat: "그런데 그때! 보물 앞에서 곰이 낮잠 중이야! 바닥엔 낙엽이 잔뜩 깔렸어. 밟으면 곰이 깰지도 몰라!", // 낙엽 카드 셋업(편집장 질문 2026-07-16)
        crisisQuestion: "곰을 깨우지 않고 어떻게 지나가지?",
        solutions: [
          { id: "adventure.cs4.s0", display: "🐶 강아지랑 다른 길을 찾자!", value: "강아지랑 몰래 지나가기", item: "이끼 길",
            result: "킁킁, 강아지가 폭신한 이끼 길을 찾았어!",
            bookFrag: "강아지가 킁킁, 폭신한 이끼 길을 찾아냈어요!\n소리 없이 살금살금 지나갔지요." },
          { id: "adventure.cs4.s1", display: "🐦 파랑새랑 넘어가자!", value: "파랑새랑 위로 넘기", item: "하늘 길",
            result: "파랑새가 우리를 태우고 곰 위로 사뿐 넘어갔어!",
            bookFrag: "파랑새 등에 타고 곰 위로 사뿐 날아 넘어갔어요!" },
          { id: "adventure.cs4.s2", display: "🍂 강아지랑 낙엽을 치우자!", value: "강아지랑 낙엽 치우기", item: "낙엽",
            result: "킁킁, 강아지가 바스락거리는 낙엽을 코로 살살 밀어 치웠어!",
            bookFrag: "강아지가 바스락거리는 낙엽을 코로 살살 밀어 치워 주었어요!" },
          { id: "adventure.cs4.s3", display: "🎵 파랑새랑 자장가를 부르자!", value: "파랑새랑 자장가 부르기", item: "자장가",
            result: "파랑새가 자장가를 불러 주자 곰이 더 깊이 쿨쿨 잠들었어!",
            bookFrag: "파랑새가 자장가를 살랑살랑 불러 주자, 곰이 더 깊이 쿨쿨 잠들었어요!" } ] },
      { crisis: "소나기로 불어난 개울이 길을 막음",
        crisisIntro: "쏴아아! 소나기에 개울물이 콸콸 불어났어! 토끼네 집은 개울 건너편이야!",
        crisisIntroChat: "그런데 그때 계곡물이 콸콸 불어났어! 토끼네 집은 건너편인데!",
        crisisQuestion: "물을 어떻게 건너지?",
        solutions: [
          { id: "adventure.cs5.s0", display: "🐶 강아지랑 다리를 찾자!", value: "강아지랑 통나무 다리 찾기", item: "통나무 다리",
            result: "강아지가 통나무 다리를 찾았어! 영차영차, 건넜다!",
            bookFrag: "강아지가 통나무 다리를 찾아냈어요!\n영차영차, 무사히 건넜지요!" },
          { id: "adventure.cs5.s1", display: "🐦 파랑새한테 부탁하자!", value: "파랑새한테 부탁하기", item: "하늘 길",
            result: "파랑새가 우리를 태우고 물가 건너편에 사뿐 내려 줬어!",
            bookFrag: "파랑새 등에 타고 개울 건너편에 사뿐 내려앉았어요!" },
          { id: "adventure.cs5.s2", display: "🪨 강아지랑 징검돌을 밟자!", value: "강아지랑 징검돌 밟고 건너기", item: "징검돌",
            result: "강아지가 징검돌을 앞장서서 밟아 줬어! 폴짝폴짝, 건넜다!",
            bookFrag: "강아지가 징검돌을 앞장서 밟아 주었어요!\n폴짝폴짝, 무사히 건넜지요!" },
          { id: "adventure.cs5.s3", display: "💧 파랑새랑 얕은 곳을 찾자!", value: "파랑새랑 얕은 물길 찾기", item: "얕은 물길",
            result: "파랑새가 높이 날아 얕은 물길을 짚어 줬어! 첨벙첨벙, 건넜다!",
            bookFrag: "파랑새가 높이 날아 얕은 물길을 짚어 주었어요!\n첨벙첨벙, 무사히 건넜지요!" } ] },
      // [골든템플릿 v2] 시드1 단일 위기 — 동료활약(파랑새/다람쥐 = helperPairForSeed(1)).
      //   cs6 = bi1(무지개 구슬) 미끌 바위 · cs7 = bi0(토끼 집) 안개. 해결은 '수단'만 준다(절정에서 목표 달성).
      { crisis: "폭포 뒤로 가는 바위가 미끌미끌함",
        crisisIntro: "콰아아! 무지개 폭포다! 그런데 폭포 뒤로 가는 바위가 미끌미끌해!",
        crisisIntroChat: "무지개 폭포다! 어? 그런데 바로 앞 바위가 미끌미끌해!",
        crisisQuestion: "미끄러지지 않고 어떻게 폭포로 가지?",
        solutions: [
          { id: "adventure.cs6.s0", display: "🐦 숨은 길을 찾아보자!", value: "파랑새랑 숨은 길 찾기", item: "비밀 길",
            result: "포르르! 파랑새가 바위 사이 비밀 길을 찾았어!",
            bookFrag: "그때 포르르!\n파랑새가 바위 사이 비밀 길을 찾아냈어요!" },
          { id: "adventure.cs6.s1", display: "🐿️ 다람쥐랑 마른 바위를 찾자!", value: "다람쥐 따라 바위 폴짝 건너기", item: "마른 바위",
            result: "다람쥐가 마른 바위만 콕콕 짚어 폭포 뒤까지 데려다줬어!",
            bookFrag: "다람쥐가 마른 바위만 콕콕 짚어 폭포 뒤까지 이끌어 주었어요!" },
          { id: "adventure.cs6.s2", display: "🪶 파랑새랑 날아가자!", value: "파랑새 날개를 잡고 건너기", item: "날개",
            result: "파랑새가 날개를 쭉 뻗어 함께 날게 해 줬어!",
            bookFrag: "파랑새가 날개를 쭉 뻗어 함께 날게 해 주었어요!" },
          { id: "adventure.cs6.s3", display: "🌿 다람쥐랑 이끼를 걷어내자!", value: "다람쥐랑 이끼 걷어내기", item: "이끼",
            result: "다람쥐가 미끄러운 이끼를 걷어내 발 디딜 자리를 만들어 줬어!",
            bookFrag: "다람쥐가 미끄러운 이끼를 걷어 내 발 디딜 자리를 만들어 주었어요!" } ] },
      { crisis: "안개가 자욱해 폭포 방향을 잃음",
        crisisIntro: "뭉게뭉게~ 안개가 뿌예! 폭포가 어느 쪽인지 하나도 모르겠어!",
        crisisIntroChat: "안개가 여전히 자욱해! 폭포가 어느 쪽인지 하나도 모르겠어!",
        crisisQuestion: "어떻게 방향을 찾지?",
        solutions: [
          { id: "adventure.cs7.s0", display: "🐦 하늘에서 찾아보자!", value: "파랑새랑 하늘에서 길 찾기", item: "하늘",
            result: "파랑새가 안개 위로 날아올라, 하늘을 누비며 폭포 쪽을 콕 집어줬어!",
            bookFrag: "파랑새가 안개 위로 훌쩍 날아올랐어요." },
          { id: "adventure.cs7.s1", display: "🌰 도토리 자국을 따라가자!", value: "다람쥐랑 도토리 자국 따라가기", item: "도토리 자국",
            result: "다람쥐가 도토리 자국을 따라가며 길을 찾고 있어!",
            bookFrag: "다람쥐가 도토리 자국을 따라 길을 찾아냈어요!" },
          { id: "adventure.cs7.s2", display: "💦 물소리를 찾아보자!", value: "파랑새랑 물소리 듣기", item: "물소리",
            result: "파랑새가 귀를 쫑긋 세우고, 콸콸 물소리가 나는 쪽을 콕 집어줬어!",
            bookFrag: "파랑새가 고개를 갸웃 기울이고 콸콸 물소리 나는 쪽을 짚어 주었어요!" },
          { id: "adventure.cs7.s3", display: "🐿️ 다람쥐랑 나무 표식을 찾자!", value: "다람쥐랑 나무 표식 찾기", item: "표식",
            result: "다람쥐가 나무마다 새겨진 표식을 살펴보며 길을 찾고 있어!",
            bookFrag: "다람쥐가 나무마다 새겨진 표식을 살펴 길을 찾아냈어요!" } ] },
      // [골든템플릿 v2] 시드2 단일 위기 — 동료활약(다람쥐/모험가 친구 = helperPairForSeed(2)).
      { crisis: "마지막 지도 조각이 나무 꼭대기 까치 둥지에 박힘",
        crisisIntro: "휘잉! 마지막 조각이 나무 꼭대기 까치 둥지에 콕 박혔어! 너무 높아서 손이 안 닿아!",
        crisisIntroChat: "그런데 그때! 휘잉~ 마지막 조각이 까치 둥지에 콕! 너무 높아 손이 안 닿아!",
        crisisQuestion: "저 높은 둥지에서 어떻게 가져오지?",
        solutions: [
          { id: "adventure.cs8.s0", display: "🐿️ 나무를 오르자!", value: "다람쥐랑 나무를 슝슝 오르기", item: "나무",
            result: "다람쥐가 나무를 슝슝 올라가 부탁하니, 까치가 조각을 톡 건네줬어!",
            bookFrag: "다람쥐가 나무를 슝슝 올라가 부탁하자,\n까치가 조각을 톡 건네주었어요!" },
          { id: "adventure.cs8.s1", display: "🤠 모험가랑 밧줄을 던지자!", value: "모험가 친구랑 밧줄 던지기", item: "밧줄",
            result: "휙! 모험가 친구가 밧줄을 나뭇가지에 걸어 조각을 꺼내 줬어!",
            bookFrag: "휙!\n모험가 친구가 밧줄을 나뭇가지에 걸어 조각을 꺼내 주었어요!" },
          { id: "adventure.cs8.s2", display: "🌰 도토리랑 바꾸자!", value: "다람쥐랑 도토리로 바꾸기", item: "도토리",
            result: "다람쥐가 도토리를 내밀자, 까치가 신나서 지도 조각과 바꿔 줬어!",
            bookFrag: "다람쥐가 도토리를 내밀자, 까치가 신이 나서 지도 조각과 바꿔 주었어요!" },
          { id: "adventure.cs8.s3", display: "🪜 모험가랑 사다리를 놓자!", value: "모험가 친구랑 사다리 놓기", item: "사다리",
            result: "모험가 친구가 사다리를 펴 나무에 걸었어! 조심조심 올라가 조각을 꺼냈어!",
            bookFrag: "모험가 친구가 사다리를 펴 나무에 걸치고, 조심조심 올라가 조각을 꺼냈어요!" } ] },
      { crisis: "연줄이 가시나무에 칭칭 감김",
        crisisIntro: "아앗! 연줄이 가시나무에 칭칭 감겼어! 바람에 찢어질 것 같아!",
        crisisIntroChat: "그런데 그때! 연이 가시나무에 칭칭 감겨버렸어! 찢어질까 봐 조마조마해!",
        crisisQuestion: "따가운 가시나무에서 어떻게 구하지?",
        solutions: [
          { id: "adventure.cs9.s0", display: "🐿️ 매듭을 살살 풀자!", value: "다람쥐랑 매듭 살살 풀기", item: "매듭",
            result: "다람쥐가 가시 사이로 쏙 들어가 매듭을 사르르 풀었어!",
            bookFrag: "다람쥐가 가시 사이로 쏙 들어가 매듭을 사르르 풀어 주었어요!" },
          { id: "adventure.cs9.s1", display: "🤠 밧줄로 당기자!", value: "모험가 친구랑 밧줄로 당기기", item: "밧줄",
            result: "휙! 모험가 친구가 밧줄을 연에 걸어 가시나무에서 빼내 줬어!",
            bookFrag: "휙!\n모험가 친구가 밧줄을 연에 걸어 가시나무에서 빼내 주었어요!" },
          { id: "adventure.cs9.s2", display: "🍃 가지를 눌러보자!", value: "다람쥐랑 가시 가지 젖히기", item: "가시",
            result: "다람쥐가 따가운 가시를 조심조심 눌러줬어! 그 틈으로 연줄을 쏙 빼냈어!",
            bookFrag: "다람쥐가 따가운 가시를 조심조심 눌러 준 틈으로 연줄을 쏙 빼냈어요!" },
          { id: "adventure.cs9.s3", display: "🧤 장갑을 끼고 빼내자!", value: "모험가 친구랑 가죽 장갑 끼기", item: "가죽 장갑",
            result: "모험가 친구가 가죽 장갑을 끼고 가시를 꾹 눌러 줘서 연을 빼냈어!",
            bookFrag: "모험가 친구가 가죽 장갑을 끼고 가시를 꾹 눌러 준 덕에 연을 빼냈어요!" } ] },
      // [골든템플릿 v2] 시드3 단일 위기 — 동료활약(모험가 친구/강아지 = helperPairForSeed(3)). 해결은 '수단'만.
      { crisis: "랜턴이 꺼져 동굴이 깜깜해짐",
        crisisIntro: "픽~! 랜턴이 꺼졌어! 사방이 깜깜깜, 아무것도 안 보여!",
        crisisIntroChat: "그런데 그때 픽! 랜턴이 꺼졌어! 사방이 깜깜해!",
        crisisQuestion: "뭘 해야 할까?",
        solutions: [
          { id: "adventure.cs10.s0", display: "🤠 등불을 밝히자!", value: "모험가 친구랑 등불 켜기", item: "등불",
            result: "모험가 친구가 배낭에서 등불을 꺼내 탁 켰어! 동굴이 다시 환해졌어!",
            bookFrag: "모험가 친구가 배낭에서 등불을 꺼내 탁 켰어요!\n동굴이 다시 환해졌지요!" },
          { id: "adventure.cs10.s1", display: "🐶 냄새로 길을 찾자!", value: "강아지랑 냄새로 길 찾기", item: "냄새 길",
            result: "강아지가 킁킁~ 냄새를 맡으며 깜깜한 동굴을 안내해 줬어!",
            bookFrag: "강아지가 킁킁 냄새를 맡으며 깜깜한 길을 안내해 주었어요!" },
          { id: "adventure.cs10.s2", display: "✨ 반딧불을 모으자!", value: "모험가 친구랑 반딧불 모으기", item: "반딧불",
            result: "모험가 친구가 유리병에 반딧불을 살살 모았어! 병이 반짝여서 동굴이 환해졌어!",
            bookFrag: "모험가 친구가 유리병에 반딧불을 살살 모으자, 병이 반짝 동굴을 밝혔어요!" },
          { id: "adventure.cs10.s3", display: "🐾 강아지 꼬리를 잡고 가자!", value: "강아지 꼬리를 잡고 걷기", item: "꼬리",
            result: "강아지가 꼬리를 살랑 내밀어 줬어! 꼬리를 꼭 잡고 한 발씩 나아갔어!",
            bookFrag: "강아지가 꼬리를 살랑 내밀어 주었어요!\n꼬리를 꼭 잡고 한 발씩 나아갔지요!" } ] },
      { crisis: "반짝돌이 깊은 웅덩이 바닥에 빠짐",
        crisisIntro: "퐁당! 반짝돌이 깊은 웅덩이 바닥에 있어! 손이 안 닿아!",
        crisisIntroChat: "반짝돌이 웅덩이 바닥에 있네. 손이 안 닿아!",
        crisisQuestion: "차가운 물속에서 어떻게 꺼낼까?",
        solutions: [
          { id: "adventure.cs11.s0", display: "🎣 낚싯대로 낚아 올리자!", value: "모험가 친구랑 낚싯대로 낚기", item: "낚싯대",
            result: "휙~ 모험가 친구가 낚싯대를 던져 반짝돌에 걸었어! 조심조심 끌어올렸어!",
            bookFrag: "휙!\n모험가 친구가 낚싯대를 던져 반짝돌에 걸고\n조심조심 끌어올렸어요!" },
          { id: "adventure.cs11.s1", display: "🐶 헤엄쳐서 가져오자!", value: "강아지랑 첨벙 헤엄치기", item: "웅덩이",
            result: "강아지가 첨벙~ 웅덩이로 뛰어들어 반짝돌을 입에 물고 올라왔어!",
            bookFrag: "강아지가 첨벙 웅덩이로 뛰어들어 반짝돌을 물고 나왔어요!" },
          { id: "adventure.cs11.s2", display: "🤠 모험가랑 물을 퍼내자!", value: "모험가 친구랑 양동이로 물 퍼내기", item: "양동이",
            result: "모험가 친구가 양동이로 물을 쓱쓱 퍼냈어! 바닥이 드러나자 반짝돌이 보였어!",
            bookFrag: "모험가 친구가 양동이로 물을 쓱쓱 퍼내자 바닥에서 반짝돌이 나타났어요!" },
          { id: "adventure.cs11.s3", display: "🪵 나뭇가지로 건지자!", value: "강아지랑 나뭇가지로 건지기", item: "나뭇가지",
            result: "강아지가 긴 나뭇가지를 물어다 줬어! 쭉 뻗어 반짝돌을 건져 올렸어!",
            bookFrag: "강아지가 물어다 준 긴 나뭇가지를 쭉 뻗어 반짝돌을 건져 올렸어요!" } ] },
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
        bookFrag: "\"야호~!\" 하고 사방이 울리도록 크게 외쳤어요",
        result: "야호~! 메아리가 신나게 대답해 줬어!" },
      { id: "adventure.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        bookFrag: "두 팔을 번쩍 들었어요",
        result: "만세! 폴짝 뛰니까 기분이 하늘까지 올라갈 것 같아!" },
      { id: "adventure.celebrate.2", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        bookFrag: "씰룩씰룩 엉덩이 춤을 추었어요",
        result: "씰룩씰룩 엉덩이 춤을 추자! 웃음이 빵 터져 나왔어!" },
      { id: "adventure.celebrate.3", bookFrag: "짝, 소리 나게 하이파이브를 했어요", label: "하이파이브", qFrag: "짝 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 소리가 시원하게 울려 퍼졌어!" },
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
      celebrateLead: "우아! 우리가 해냈어! 네 덕분이야! 어떻게 기뻐할까?",
      restLead: "아직도 가슴이 콩닥콩닥해! 우리 잠깐 숨 고르자…",
      restTail: "어떻게 쉬어 갈까?",
      farewellQuestion: "아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?"
      , helperTail: "둘 다 우리랑 같이 가고 싶대!",
    },
    farewellSignal: "어느새 해님이 산 너머로 쏙 숨으려고 해. 하늘이 주황빛으로 물들었어… 집에 갈 시간인가 봐.",
    farewellSignalChat: "어느새 하늘이 주황빛으로 물들었어. 모험은 끝났지만, 다음에도 또 신나는 일이 기다리고 있을 거야.",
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
      "오늘 정말 고마워. 네 덕분에 보물을 찾았어.",
      "오늘 정말 고마워. 네 덕분에 아기 토끼가 집에 갔어.",
      "오늘 정말 고마워. 네 덕분에 무지개 폭포를 찾았어.",
      "오늘 정말 고마워. 네 덕분에 지도가 완성됐어.",
    ],
  },
  magic: {
    backgrounds: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
    greetings: [
      "안녕! 나는 밀리야. 여긴 마법 숲이야. 쉿, 들려? 나무들이 반짝반짝 노래하고 있어!",
      "안녕! 나는 밀리야. 여긴 마법사 탑이야. 우와, 계단이 빙글빙글 하늘까지 이어져 있어!",
      "안녕! 나는 밀리야. 여긴 반짝 연못이야. 물방울이 통통 튀면서 반짝여!",
      "안녕! 나는 밀리야. 여긴 하늘 사탕성이야. 킁킁, 달콤한 냄새가 나!",
    ],
    greetingsChat: ["안녕! 나는 밀리야. 여기 마법 숲에 온 걸 환영해!", "안녕! 나는 밀리야. 여긴 마법사 탑이야. 하늘 끝까지 닿을 것 같은 탑이지!", "안녕! 나는 밀리야. 여긴 물방울이 반짝이는 연못이야.", "안녕! 나는 밀리야. 여긴 하늘 사탕성이야. 구름이 솜사탕처럼 푹신해!"],
    invite: {
      bubble: "나 지금 막 신나는 마법 모험을 떠나려던 참이야! 너랑 같이 가면 백배 더 신날 텐데!",
      question: "나랑 같이 가 줄래? 출발을 어떻게 할까?",
    },
  inviteChat: "방금 막 신나는 마법 모험을 떠나려 했어! 너도 함께 가면 백배 더 즐거울 거야!",
    playActions: [
      { id: "magic.play.0", bookFrag: "셋, 둘, 하나 폴짝 뛰어오르며 신나게 놀았어요", label: "점프 출발", qFrag: "셋 둘 하나 점프로 출발할까", display: "🚀 셋, 둘, 하나! 점프 출발!", value: "셋 둘 하나 점프로 출발하기",
        result: "셋, 둘, 하나 폴짝! 하늘로 솟구치듯 뛰었어!" },
      { id: "magic.play.1", bookFrag: "지팡이를 붕붕 흔들며 별가루를 휘날렸어요", label: "지팡이 붕붕", qFrag: "지팡이를 붕붕 흔들며 출발할까", display: "🪄 지팡이 붕붕! 하고 출발!", value: "지팡이를 붕붕 흔들며 출발하기",
        result: "붕붕! 지팡이를 휘두르자 별가루가 반짝이며 퍼졌어!" },
      { id: "magic.play.2", bookFrag: "수리수리 얍 주문을 외치며 반짝 불꽃을 피웠어요", label: "출발 주문", qFrag: "수리수리 출발 주문을 외칠까", display: "✨ 수리수리 얍! 주문 출발!", value: "수리수리 출발 주문을 외치기",
        result: "수리수리 얍! 주문 외치며 마법 같은 하루를 시작하자!" },
      { id: "magic.play.3", bookFrag: "빙글빙글 돌면서 신나게 놀았어요", label: "빙글빙글", qFrag: "빙글빙글 돌면서 출발할까", display: "🌀 빙글빙글 돌며 출발!", value: "빙글빙글 돌면서 출발하기",
        result: "빙글빙글 도니까 벌써 즐거워!" },
    ],
    episodes: [
      { // 시드0 (마법 숲) — "꺼진 아기 별" (A=아기 별 켜기 / B=우는 요정 웃게 하기)
        // [골든템플릿 v2 2026-07-13] 워크북 최종 내용으로 이관. obstaclePlay(Q5)·crisisSingle(Q7)·mids(Q6) 신규.
        sense: "어? 노래하던 나무들이 갑자기 조용해졌어. 어디선가 훌쩍훌쩍 우는 소리가 들려!",
        senseChat: "어? 갑자기 노래하던 나무들이 조용해졌어.⏎그런데 어디선가 훌쩍이는 소리가 들려!",
        senseQuestion: "어떻게 살펴볼까?",
        approaches: [
          { id: "magic.explore.0.a", bookFrag: "살금살금 다가갔어요", display: "🤫 살금살금 다가가자!", value: "살금살금 다가가 보기",
            result: "살금살금… 버섯 뒤에서 꼬마 요정이 콧물을 훌쩍이며 울고 있어!" },
          { id: "magic.explore.0.b", bookFrag: "\"안녕?\" 하고 조심조심 다가갔어요", display: "📣 괜찮니~? 물어보자!", value: "괜찮니 하고 물어보기",
            result: "괜찮니~? 물으니 버섯 뒤에서 꼬마 요정이 고개를 빼꼼 꺼냈어!" } ],
        situation: "\"아기 별이 하늘에서 떨어졌는데… 다시 못 올려 줬어.\" 요정이 훌쩍훌쩍 울며 말했어.",
        situationChat: "\"아기 별이 하늘에서 떨어졌는데… 다시 못 올려 줬어.\" 요정이 훌쩍였어.",
        goalQuestion: "우리 어떤 마법 모험을 떠날까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [4, 5], // v2 Q7 단일 위기: A=하늘 너무 높음(cs4) / B=요정 엉엉 울음(cs5)
        goalResults: [
          "좋아, 아기 별을 다시 반짝이게 만들어 주자!",
          "좋아, 요정을 웃게 해 주자! 그럼 요정의 웃음소리가 숲을 가득 채울 거야!" ],
        // Q5 걸림돌·놀이 (시드 공유, 도구 없음) — 점프 버섯. 에코는 목표별(A=아기 별 반응 / B=요정 반응)
        obstaclePlay: {
          bubble: "앗, 가는 길에 점프 버섯이 잔뜩! 밟을 때마다 뿅뿅 튀어 올라서 앞으로 나갈 수가 없어!",
          bubbleChat: "앗, 가는 길에 버섯이 잔뜩 있어! 밟을 때마다 뿅뿅 튀어 올라!",
          question: "버섯밭을 어떻게 지나갈까?",
          options: [
            { id: "magic.ep0.obstacle.a", bookFrag: "버섯을 징검다리 삼아 폴짝폴짝 건너뛰었어요", display: "🐸 폴짝폴짝 건너뛰자!", value: "폴짝폴짝 건너뛰기", result: "뿅! 뿅! 버섯을 징검다리 삼아 폴짝폴짝 건넜어! 깔깔깔!" },
            { id: "magic.ep0.obstacle.b", bookFrag: "통통 튀는 박자에 맞춰 사뿐사뿐 지나갔어요", display: "🎵 박자에 맞춰 콩콩 가자!", value: "통통 박자에 맞춰 가기", result: "통통통! 튀는 박자에 맞춰 사뿐사뿐 지나갔어! 깔깔깔!" } ],
          echoes: [
            // [연속성 2026-07-21] "품에 안긴"(우리 품)은 Q6 "손에 폭 안았어"와 순서 역전 — 별은 Q5까지 요정 품, Q6에서 건네받는다.
            ["뿅뿅! 버섯을 밟으며 폴짝 건너갔어!", "콩콩콩! 박자에 맞춰 버섯밭을 지나갔어!"],
            ["뿅뿅! 버섯밭을 건너뛰니 요정이 조금 즐거워 보여!", "통통통! 박자 맞춰 걸어가니 요정이 조금 즐거워 보여!"] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (id: magic.ep0.mid{branch}.{a|b})
        mids: [
          { question: "어떻게 할까?", options: [
            { id: "magic.ep0.mid0.a", bookFrag: "후다닥 서둘러 걸음을 재촉했어요", display: "🏃 후다닥 달려가자!", value: "후다닥 서두르기", result: "후다닥! 숲에서 가장 높은 언덕에 숨이 차도록 달렸어!" },
            { id: "magic.ep0.mid0.b", bookFrag: "꺼진 아기 별을 품에 꼭 안고 걸었어요", display: "🤲 아기 별을 꼭 안고 가자!", value: "별을 꼭 안고 가기", result: "아기 별을 폭 안고 조심조심 걸어서 언덕에 도착했어!" } ] },
          { question: "요정이 슬프면 숲도 슬퍼지나 봐! 어떻게 하지?", options: [
            { id: "magic.ep0.mid1.a", bookFrag: "얼른 웃긴 표정을 지어 보였어요", display: "🏃 서둘러 웃겨 주자!", value: "서둘러 웃겨 주기", result: "얼른 웃긴 표정을 지어 봤어. 그런데~" },
            { id: "magic.ep0.mid1.b", bookFrag: "요정의 손을 꼭 잡았어요", display: "🤝 요정 손을 잡아 주자!", value: "요정 손을 잡아 주기", result: "요정 손을 꼭 잡았어. 그런데~" } ] } ],
        glimpses: [
          "그런데 하늘이 점점 어두워져… 아기 별이 빛날 곳까지 빨리 가야 해!",
          "그런데 요정 눈물이 뚝뚝… 웅덩이가 됐어. 숲이 점점 잿빛으로 변해 가!" ],
        glimpseChat: [undefined, "앗, 그런데 요정이 다시 슬픈가 봐! 숲이 잿빛으로 변하고 있어!"], // A = 원문 복원(사용자 검수 2026-07-16). B "다시" = 직전 echo "눈물을 닦고"와 모순 방지(2026-07-21)
        climaxes: [
          "아기 별이 반짝 빛나더니 슝~ 하늘로 날아올랐어! 밤하늘이 환해졌어!",
          "\"우와, 예뻐…\" 요정이 까르르 웃었어! 날개가 반짝, 숲이 다시 알록달록 노래했어!" ],
        climaxChat: ["아기 별이 슝 하늘로 날아올랐어!", "\"우와, 재밌어…\" 요정이 까르르 웃었어! 숲이 다시 노래했어!"],
        echoes: [
          "아기 별이 고마워서 별가루를 솔솔 뿌렸어. 그 별빛에 요정도 까르르 웃었어!",
          "요정이 마법 가루를 선물해 줬어! 요정 웃음소리에 아기 별도 반짝~ 하늘로 슝 날아올랐어!" ],
        echoChat: ["아기 별이 고마워서 별가루를 솔솔 뿌렸어!", "요정이 마법 가루를 선물해 줬어! 요정 웃음에 기운 난 아기 별도 하늘로 슝 날아올랐어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 작별 (L1~L7)
        closing: {
          rest: [
            { question: "별가루로 뭘 할까?", options: [
              { id: "magic.ep0.rest0.a", display: "✨ 손바닥에 쌓아 보자!", value: "별가루 손바닥에 받기",
                result: "손바닥에 별가루가 쌓이더니 손이 반짝반짝 빛났어." },
              { id: "magic.ep0.rest0.b", display: "🌬️ 후 하고 불어 보자!", value: "별가루 후 불어 보기",
                result: "후! 별가루가 반딧불이처럼 반짝이며 흩어졌어." } ] },
            { question: "마법 가루를 어떻게 하지?", options: [
              { id: "magic.ep0.rest1.a", display: "🎒 주머니에 살짝 넣어 두자!", value: "마법 가루 주머니에 넣기",
                result: "주머니에 살짝 넣었어! 주머니가 반짝반짝 빛나." },
              { id: "magic.ep0.rest1.b", display: "🌬️ 한 줌 뿌려 보자!", value: "마법 가루 한 줌 뿌리기",
                result: "솔솔 뿌리니 발밑에 작은 별이 피어났어!" } ] },
          ],
          farewell: [
            { question: "아기 별한테 어떻게 인사할까?", options: [
              { id: "magic.ep0.bye0.a", display: "✨ 반짝이는 손을 흔들자!", value: "반짝이는 손 흔들기" },
              { id: "magic.ep0.bye0.b", display: "🌟 하늘에 대고 뽀뽀를 보내자!", value: "하늘에 대고 뽀뽀 보내기" } ] },
            { question: "요정한테 어떻게 인사할까?", options: [
              { id: "magic.ep0.bye1.a", display: "🧚 손바닥 하이파이브를 하자!", value: "손바닥 하이파이브 하기" },
              { id: "magic.ep0.bye1.b", display: "🤗 요정을 두 손에 모아 안자!", value: "요정을 두 손에 모아 안기" } ] },
          ],
        },
        farewells: [
          "아기 별이 하늘에서 깜빡깜빡 신호를 보냈어. \"마법사 탑에 놀러 와~\" 하고 손짓했어!",
          "요정이 귓속말했어. \"탑 꼭대기 소원 꽃 비밀, 알려 줄까?\" 정말 궁금해!" ],
        // [북 연동 2026-07-08] 완주 산출물 저작 — spec §① + 편집장 정정 2차(책=주인공 단독 세계, 아이는 표지 작가명만).
        // 요약 = 4문장(사건→주인공 출발→위기 되짚기→절정+그림책). 제목 = 시중 그림책 문법(①주인공 슬롯 ②사물/서사압축 ③말걸기·의성어·질문).
        summaries: [
          "마법 숲 별가루 끝에 잿빛 아기 별이 굴러다니고 있었어. {주인공:이가} 그 별을 다시 켜 주기로 했지. 넝쿨이 얽힌 문도, 나뭇잎 더미로 떨어진 별도 끝내 찾아냈어! 숲이 환하게 빛난 오늘이 그대로 그림책이 됐어.",
          "마법 숲 커다란 버섯 하나가 자꾸 흔들렸어. {주인공:이가} 시무룩한 꼬마 요정을 웃게 해 주기로 했지. 넝쿨 얽힌 문도, 나뭇잎 더미로 구른 순간도 깔깔 넘겼어! 웃음꽃이 활짝 핀 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["아기 별을 다시 켤 수 있을까?", "꺼진 아기 별을 찾아서", "마법 숲의 아기 별"],
          ["꼬마 요정을 웃게 할 수 있을까?", "웃음꽃이 피는 자리를 찾아서", "커다란 버섯 아래 꼬마 요정"] ],
        bookIntro: [
          "나무들이 반짝반짝 노래하는 마법 숲에 아침 햇살이 쏟아진다. {주인공:이가} 신나는 얼굴로 숲 입구에 들어선다",
          "나무들이 반짝반짝 노래하는 마법 숲에 아침 햇살이 쏟아진다. {주인공:이가} 신나는 얼굴로 숲 입구에 들어선다" ],
        bookEnding: [
          "다시 켜진 아기 별이 하늘 끝에서 반짝반짝 인사를 보낸다. 별빛을 가슴에 담고 포근하게 잠드는 밤이다",
          "까르르 웃는 요정과 반짝 눈을 뜬 아기 별이 함께 배웅한다. 웃음소리가 꿈속까지 포근하게 따라온다" ] },
      { // 시드1 (마법사 탑) — "잠든 소원 꽃" (bi0=요정 웃게 하기 / bi1=소원 꽃 피우기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final 이관. 회전(goal.1·goal.2)이 워크북 A/B와 일치.
        sense: "창문 앞엔 소원 꽃 화분이 쿨쿨 잠들어 있어. 계단에선 꼬마 요정이 훌쩍훌쩍 울고 있어!",
        senseChat: "어? 저기 창문 앞에 소원 꽃이 자고 있어.⏎그리고 계단에선 꼬마 요정이 울고 있네!",
        senseQuestion: "요정에게 어떻게 다가갈까?",
        approaches: [
          { id: "magic.explore.1.a", display: "🤫 살며시 옆에 앉자!", value: "살며시 옆에 앉기",
            bookFrag: "창턱 옆에 살며시 다가가 앉았어요",
            result: "살며시 옆에 앉으니 요정이 눈물을 닦았어. 눈물 방울이 반짝반짝 빛났어." },
          { id: "magic.explore.1.b", display: "📣 왜 울어~? 물어보자!", value: "왜 울어 하고 물어보기",
            bookFrag: "\"왜 울어?\" 하고 다정하게 물었어요",
            result: "왜 울어~? 물으니 요정이 눈물을 닦았어. 눈물 방울이 반짝반짝 빛났어." } ],
        situation: "\"소원 꽃이 쿨쿨 자서… 내 소원을 못 빌어.\" 요정이 훌쩍였어. 창문 앞 소원 꽃은 아직 새근새근 잠들어 있어.",
        situationChat: "\"소원 꽃이 잠들어서… 내 소원을 못 빌어.\" 요정이 눈물을 훔치며 말했어.",
        goalQuestion: "우리 어떤 마법 모험을 떠날까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용
        crisisSingle: [6, 7], // bi0=딸꾹질 반짝가루(cs6) / bi1=먹구름(cs7)
        goalResults: [
          "좋아, 요정을 웃게 해 주자!",
          "좋아, 소원 꽃을 깨워 주자!" ],
        // Q5 걸림돌·놀이 — ⚠️ 워크북은 "한 번 더 타자"(샛길) → 미끄럼 계단을 '내려가야 갈 수 있는 길'로 재프레임.
        obstaclePlay: {
          bubble: "우르릉! 계단이 갑자기 미끄럼틀로 변했어! 이 미끄럼을 타고 내려가야 저 아래로 갈 수 있어!",
          bubbleChat: "앗! 그런데 갑자기 계단이 미끄럼틀로 변해 버렸어!",
          question: "어떻게 내려가지?",
          options: [
            { id: "magic.ep1.obstacle.a", display: "🛝 씽~ 미끄러져 내려가자!", value: "씽 미끄러져 내려가기",
              bookFrag: "씽 하고 미끄럼 계단을 타고 내려갔어요",
              result: "슝~! 씽 미끄러져 단숨에 내려갔어! 깔깔깔!" },
            { id: "magic.ep1.obstacle.b", display: "🙌 손 번쩍 들고 슝 내려가자!", value: "손 번쩍 들고 내려가기",
              bookFrag: "두 손을 번쩍 들고 슝 미끄러져 내려갔어요",
              result: "슝~! 손을 번쩍 들고 신나게 내려갔어! 깔깔깔!" } ],
          echoes: [
            ["슝~! 조금 어지럽지만 정말 재밌었어! 요정도 활짝 웃었어!", "슝~! 조금 어지럽지만 정말 신났어! 요정도 활짝 웃었어!"],
            ["슝~! 미끄럼을 타고 창문 앞에 도착했어!", "슝~! 손을 번쩍 들고 미끄러져 창문 앞에 도착했어!"] ] },
        mids: [
          { question: "뭘 해볼까?", options: [
            { id: "magic.ep1.mid0.a", display: "🤫 살며시 다가가자!", value: "살며시 다가가기",
              bookFrag: "숨을 죽이고 살며시 다가갔어요", result: "살며시 다가갔지만~" },
            { id: "magic.ep1.mid0.b", display: "🎵 노래로 기쁘게 하자!", value: "노래로 기쁘게 하기",
              bookFrag: "즐거운 노래를 흥얼흥얼 불러 주었어요", result: "즐거운 노래를 흥얼흥얼 불러 줬지만~" } ] },
          { question: "꽃한테 뭘 해 줘야 할까?", options: [
            { id: "magic.ep1.mid1.a", display: "💧 물을 주자!", value: "물을 주기",
              bookFrag: "물을 쪼르르 주었어요", result: "물을 쪼르르 주었어. 그래도 꽃은 쿨쿨 자고 있어." },
            { id: "magic.ep1.mid1.b", display: "🎵 아침 노래 부르자!", value: "아침 노래 부르기",
              bookFrag: "아침 노래를 살랑살랑 불러 주었어요", result: "아침 노래를 살랑살랑 불러 줬어. 그래도 꽃은 쿨쿨 자고 있어." } ] } ],
        glimpses: [
          "그런데 갑자기 요정이 슬퍼서 딸꾹질을 시작했어! 딸꾹! 딸꾹!",
          "꽃잎이 아주 살짝 들썩였어. 그런데 창밖 해가 구름에 가려지고 있어…" ],
        glimpseChat: ["어, 그런데 요정이 다시 슬픈가 봐. 울면서 딸꾹질을 시작했어! 딸꾹 딸꾹!", "소원 꽃이 꽃잎을 아주 살짝 들썩였어."],
        climaxes: [
          "딸꾹~ 뚝! 요정이 눈을 동그랗게 뜨더니 까르르 웃었어! 탑 안에 웃음소리가 가득 찼어!",
          "햇살이 쫙 들어오자 소원 꽃이 활짝 피었어! 달콤한 향기가 노래처럼 퍼졌어!" ],
        climaxChat: ["딸꾹~ 뚝! 멈췄다! 요정이 까르르 웃었어. 탑 안에 웃음이 가득 찼어!", "햇살이 쫙 들어오자 소원 꽃이 활짝 피었어!"],
        echoes: [
          "요정 웃음소리에 창문 앞 소원 꽃도 기지개를 쭉 켜고 활짝 피었어! 요정이 첫 소원을 빌었어!",
          "활짝 핀 꽃이 첫 소원을 들어줬어! 달콤한 향기에 요정도 방긋~ 눈물이 쏙 들어갔어!" ],
        // [연속성 2026-07-21] B: 챗엔 소원 비는 장면이 없는데 "들어줬어"가 선행 — 요정이 비는 비트를 보여준다(Q3 "내 소원을 못 빌어" 회수).
        // [엄격분리 2026-07-22] A(요정웃기): Q9를 요정 놀이로 — 소원 꽃(다른 목표)은 s1B 소유. B는 그대로(꽃 목표).
        echoChat: ["요정의 웃음소리도 종소리처럼 맑게 퍼지고 있어!", "활짝 핀 꽃한테 요정이 첫 소원을 빌었어! 눈물도 쏙 들어갔어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 작별 (L1~L7)
        closing: {
          rest: [
            { question: "꼬마 요정과 뭘 하고 놀까?", options: [
              { id: "magic.ep1.rest0.a", display: "🎵 요정이랑 노래하자!", value: "요정이랑 노래하기",
                result: "랄랄라~ 요정이 신나서 빙글빙글 돌았어!" },
              { id: "magic.ep1.rest0.b", display: "✨ 반짝이는 날개를 구경하자!", value: "요정 날개 구경하기",
                result: "요정이 날개를 팔랑하니 반짝 가루가 폴폴 날렸어." } ] },
            { question: "소원 꽃이랑 뭘 해 볼까?", options: [
              { id: "magic.ep1.rest1.a", display: "🌸 꽃잎을 살살 만져 보자!", value: "꽃잎 살살 만져 보기",
                result: "보들보들! 꽃잎이 아주 부드러워." },
              { id: "magic.ep1.rest1.b", display: "💧 물을 한 모금 주자!", value: "소원 꽃에 물 주기",
                result: "쪼르르! 꽃이 고개를 번쩍 들었어." } ] },
          ],
          farewell: [
            { question: "활짝 웃고 있는 요정한테 어떻게 인사할까?", options: [
              { id: "magic.ep1.bye0.a", display: "✋ 손바닥에 앉혀 인사하자!", value: "손바닥에 앉혀 인사하기" },
              { id: "magic.ep1.bye0.b", display: "🧚 다시 만나자고 약속하자!", value: "손가락 걸고 약속하기" } ] },
            { question: "요정에게 어떻게 인사할까?", options: [
              { id: "magic.ep1.bye1.a", display: "🤗 폭 안아 주고 가자!", value: "폭 안아 주고 가기" },
              { id: "magic.ep1.bye1.b", display: "👋 웃으며 손을 흔들자!", value: "웃으며 손 흔들기" } ] },
          ],
        },
        farewells: [
          "요정이 창밖을 가리키며 말했어. \"반짝이는 연못에도 비밀이 있어~\" 정말 가 보고 싶어!",
          "꽃씨 하나가 손에 톡 떨어지며 속삭였어. \"반짝이는 연못에 심어 줘~\" 다음 모험 예고인가 봐!" ],
        summaries: [
          "마법사 탑에선 숟가락과 책이 둥실둥실 떠다녔어. {주인공:이는} 딸꾹질하는 꼬마 요정을 도와주기로 했지. 껑충한 계단도, 방을 덮은 먹구름도 헤쳐 냈어! 웃음이 탑을 채운 오늘이 그대로 그림책이 됐어.",
          "마법사 탑 창턱에 화분 하나가 쿨쿨 잠들어 있었어. {주인공:이는} 그 소원 꽃을 깨워 주기로 했지. 껑충한 계단도, 방을 덮은 먹구름도 헤쳐 냈어! 노을빛 꽃잎이 활짝 핀 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["딸꾹질은 멈출 수 있을까?", "둥실둥실 떠다니는 마법사 탑", "마법사 탑의 딸꾹 요정"],
          ["소원 꽃은 언제 필까?", "창턱에 잠든 소원 꽃", "소원 꽃과 마법사 탑"] ],
        bookIntro: [
          "책과 찻잔이 둥실둥실 떠다니는 마법사 탑에 아침 빛이 스며든다. {주인공:이가} 나선 계단을 조심조심 오른다",
          "책과 찻잔이 둥실둥실 떠다니는 마법사 탑에 아침 빛이 스며든다. {주인공:이가} 나선 계단을 조심조심 오른다" ],
        bookEnding: [
          "까르르 웃는 요정과 활짝 핀 소원 꽃이 함께 배웅한다. 반짝이는 연못을 떠올리며 잠드는 밤이다",
          "활짝 핀 소원 꽃의 달콤한 향기가 탑을 채운다. 손에 쥔 꽃씨를 품고 잠드는 밤이다" ] },
      { // 시드2 (반짝 연못) — "연잎 위 소원 꽃과 이끼 낀 문" (bi0=소원 꽃 피우기 / bi1=커다란 문 열기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final 이관. 회전(goal.2·goal.3)이 워크북 A/B와 일치.
        sense: "물방울들이 속닥속닥 알려 줬어. \"연잎 위 소원 꽃이 안 일어나~\" 저기 물가엔 이끼 낀 커다란 문에서 쿵쿵 소리가 나!",
        senseChat: "그때 물방울들이 \"소원 꽃이 안 일어나~\"라며 속닥였어.⏎그런데 저기 커다란 문에서 쿵쿵 소리가 나!",
        senseQuestion: "먼저 무엇을 살펴볼까?",
        approaches: [
          { id: "magic.explore.2.a", display: "🌸 연잎 쪽을 보자!", value: "연잎 쪽을 살펴보기",
            bookFrag: "연잎 쪽으로 다가가 가만히 들여다보았어요",
            result: "조심조심 다가가니… 연잎 위에 작은 꽃잎이 있어." },
          { id: "magic.explore.2.b", display: "🚪 커다란 문을 보자!", value: "커다란 문을 살펴보기",
            bookFrag: "커다란 문 앞으로 다가가 가만히 살펴보았어요",
            result: "가만히 귀 기울이니… 커다란 문 뒤에서 '쿵' 소리가 더 크게 들려!" } ],
        situation: "연잎 위 소원 꽃은 새근새근 잠들었고, 이끼 낀 커다란 문 뒤에선 쿵쿵 누가 두드려!",
        situationChat: "소원 꽃이 새근새근 자고 있는 것 같아. 어, 그런데 커다란 문 뒤에서 쿵쿵 누가 계속 두드려!",
        goalQuestion: "우리 어떤 마법 모험을 떠날까?",
        crisisPick: [[2, 3], [2, 3]], // [옛 폴백] 미사용
        crisisSingle: [8, 9], // bi0=연못 한가운데(cs8) / bi1=이끼 낀 자물쇠(cs9)
        goalResults: [
          "좋아, 연잎 위 소원 꽃을 깨우자! 물방울들이 통통 튀며 응원해!",
          "좋아, 커다란 문을 열어 보자! 쿵쿵 소리가 점점 더 커지고 있어." ],
        // Q5 걸림돌·놀이 — 무지개 방울이 앞을 가림(길목 장애물).
        obstaclePlay: {
          bubble: "통통! 물방울을 만지니 뿅! 무지개 방울이 잔뜩 부풀어 앞을 가려 버렸어!",
          bubbleChat: "앗, 그런데 무지개 방울이 잔뜩 부풀어 우리 앞을 가려 버렸어!",
          question: "무지개 방울을 어떻게 지나갈까?",
          options: [
            { id: "magic.ep2.obstacle.a", display: "💦 뿅뿅 터뜨리며 가자!", value: "방울을 뿅뿅 터뜨리며 가기",
              bookFrag: "무지개 방울을 뿅뿅 터뜨렸어요",
              result: "뿅뿅! 무지개 방울을 터뜨리며 지나갔어! 깔깔깔!" },
            { id: "magic.ep2.obstacle.b", display: "🫧 후~ 크게 불며 가자!", value: "방울을 후 크게 불며 가기",
              bookFrag: "후우 방울을 크게 불어 둥실 띄우며 나아갔어요",
              result: "후~! 방울을 크게 불어 둥실 띄우며 지나갔어! 깔깔깔!" } ],
          echoes: [
            ["뿅뿅! 무지개 방울을 터트리며 물가를 지나갔어.", "후~! 무지개 방울을 크게 불어내며 물가를 지나갔어."],
            ["뿅뿅! 방울을 터뜨리며 문 앞에 도착했어!", "후~! 방울을 둥실 불어내며 문 앞에 도착했어!"] ] },
        mids: [
          { question: "서둘러야 해! 어떻게 가지?", options: [
            { id: "magic.ep2.mid0.a", display: "🏃 물가를 빙 돌아가자!", value: "물가를 빙 돌아가기",
              bookFrag: "물가를 빙 돌아 부지런히 걸었어요", result: "물가를 빙~ 돌아갔지만~" },
            { id: "magic.ep2.mid0.b", display: "👀 가까운 길을 찾자!", value: "가까운 길을 찾기",
              bookFrag: "두리번두리번 가까운 길을 찾아보았어요", result: "가까운 길을 찾으려 두리번거렸지만~" } ] },
          { question: "문을 어떻게 살펴볼까?", options: [
            { id: "magic.ep2.mid1.a", display: "👂 귀를 대고 들어 보자!", value: "귀 대고 들어 보기",
              bookFrag: "문에 귀를 대고 가만히 들어 보았어요", result: "귀를 대니 \"열어 줘~\" 하는 작은 목소리가 들렸어!" },
            { id: "magic.ep2.mid1.b", display: "🔍 마법 그림을 살펴보자!", value: "문에 새겨진 그림을 살펴보기",
              bookFrag: "문에 새겨진 그림을 요리조리 살펴보았어요", result: "문에 달린 마법 그림이 \"열어 줘~\"라며 속삭였어!" } ] } ],
        glimpses: [
          "소원 꽃이 보여! 그런데 연못 물이 점점 차가워져… 꽃이 시들시들해!",
          "문이 온통 이끼로 뒤덮여 꽉 닫혀 있어! 그런데 안에서 쿵쿵~ 누가 두드리나 봐!" ],
        glimpseChat: ["저기 소원 꽃이 보여! 그런데 점점 더 시들시들해지고 있어.", "문이 이끼로 꽉 닫혀 있어! 그런데 안에서 쿵쿵 소리가 나. 누가 계속 두드리나 봐!"],
        climaxes: [
          "아침 이슬 한 방울을 톡 떨어뜨리자 소원 꽃이 활짝 피었어! 연못이 반짝반짝 빛났어!",
          "끼이익~ 문이 활짝 열렸어! 우와, 하늘 사탕성까지 무지개 미끄럼틀이 쭉 이어졌어!" ],
        climaxChat: ["톡! 이슬 한 방울을 떨어뜨리자 소원 꽃이 활짝 피었어!", "끼이익~ 문이 활짝 열렸어!"],
        echoes: [
          "꽃향기가 연못에 가득 퍼졌어. 그 향기에 이끼 낀 문틈이 스르르 열리며 빛이 새어 나와!",
          "문 안 선반에 소원 꽃 씨앗이 반짝 빛났어! 문지기 물방울들이 고맙다고 배웅해 줬어." ],
        // [엄격분리 2026-07-22] A(소원꽃): Q9=꽃 보상(문 제거) / B(문열기): Q9=문 너머 미끄럼틀(꽃씨앗 제거).
        echoChat: ["소원 꽃이 고맙다고 향긋한 꽃가루를 폴폴 날려 줬어!", "어? 활짝 열린 문 너머로 무지개 미끄럼틀이 반짝거리고 있어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 작별 (L1~L7)
        closing: {
          rest: [
            { question: "소원 꽃으로 무엇을 해볼까?", options: [
              { id: "magic.ep2.rest0.a", display: "👃 향기를 킁킁 맡아 보자!", value: "소원 꽃 향기 맡기",
                result: "킁킁~ 달콤한 꽃향기가 코끝에 가득해!" },
              { id: "magic.ep2.rest0.b", display: "💧 이슬을 한 방울 더 주자!", value: "소원 꽃에 이슬 주기",
                result: "톡! 이슬을 주니 꽃이 더 싱그럽게 반짝였어." } ] },
            { question: "우리 무엇을 해볼까?", options: [
              { id: "magic.ep2.rest1.a", display: "👀 미끄럼틀 끝을 살펴보자!", value: "무지개 미끄럼틀 올려다보기",
                result: "미끄럼틀 끝에 달콤한 사탕성이 반짝반짝 보여!" },
              { id: "magic.ep2.rest1.b", display: "✨ 미끄럼틀을 살짝 만져 보자!", value: "무지개 미끄럼틀 만지기",
                result: "미끄럼틀을 만지니 손끝이 무지개색으로 반짝거려!" } ] },
          ],
          farewell: [
            { question: "소원 꽃한테 어떻게 인사할까?", options: [
              { id: "magic.ep2.bye0.a", display: "🌸 꽃잎을 살살 쓰다듬자!", value: "꽃잎 살살 쓰다듬기" },
              { id: "magic.ep2.bye0.b", display: "👋 연못가에서 손 흔들자!", value: "연못가에서 손 흔들기" } ] },
            { question: "우리 어떻게 인사할까?", options: [
              { id: "magic.ep2.bye1.a", display: "💧 무지개를 향해 손을 흔들자!", value: "무지개를 향해 손 흔들기" },
              { id: "magic.ep2.bye1.b", display: "👋 서로 꼭 안아주자!", value: "서로 꼭 안아 주기" } ] },
          ],
        },
        farewells: [
          "문틈의 빛이 반짝여. 저 문 너머엔 하늘 사탕성이 있을까? 정말 궁금해!",
          "무지개 미끄럼틀 끝에 달콤한 사탕성이 보여! 다음 모험 예고인가 봐, 정말 신나!" ],
        summaries: [
          "반짝 연못 한가운데에 시들시들한 꽃 한 송이가 있었어. {주인공:이는} 그 소원 꽃을 깨워 주기로 했지. 미끄러운 연잎도, 떠내려간 발판도 끝내 건넜어! 소원 꽃이 활짝 핀 오늘이 그대로 그림책이 됐어.",
          "반짝 연못 물가에서 이끼 낀 커다란 문이 쿵쿵 울렸어. {주인공:이는} 문 안에 갇힌 친구를 꺼내 주기로 했지. 미끄러운 연잎도 떠내려간 발판도 끝내 건넜어! 문이 열린 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["소원 꽃을 깨울 수 있을까?", "소원 꽃이 피어난 날", "반짝 연못의 소원 꽃"],
          ["이 문은 누가 잠갔을까?", "이끼 낀 커다란 문", "커다란 문이 열린 날"] ],
        bookIntro: [
          "물방울이 통통 튀며 속닥이는 반짝 연못에 아침 빛이 어린다. {주인공:이가} 물가로 살금살금 다가온다",
          "물방울이 통통 튀며 속닥이는 반짝 연못에 아침 빛이 어린다. {주인공:이가} 물가로 살금살금 다가온다" ],
        bookEnding: [
          "활짝 핀 소원 꽃의 향기가 연못에 번지고, 문틈으로 새어 나온 빛이 반짝인다. 하늘 사탕성을 떠올리며 잠드는 밤이다",
          "열린 문 너머로 무지개 미끄럼틀이 이어진다. 달콤한 사탕성을 떠올리며 잠드는 밤이다" ] },
      { // 시드3 (하늘 사탕성) — "잠긴 성문과 꺼진 아기 별" (bi0=커다란 문 열기 / bi1=아기 별 켜기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final 이관. 회전(goal.3·goal.0)이 워크북 A/B와 일치.
        sense: "어? 성문이 꽁꽁 닫혀 있어. 성 꼭대기 별 장식도 깜깜하게 꺼져 있네…",
        senseChat: "어? 저기 사탕성 문이 꽁꽁 닫혀 있어.⏎그리고 성 꼭대기에는 아기 별이 있네!",
        senseQuestion: "뭘 먼저 살펴볼까?",
        approaches: [
          { id: "magic.explore.3.a", display: "🚪 성문을 콩콩 두드리자!", value: "성문을 콩콩 두드리기",
            bookFrag: "성문을 콩콩 두드려 보았어요",
            result: "콩콩! 두드려도 성문은 꿈쩍도 안 해." },
          { id: "magic.explore.3.b", display: "👀 꼭대기를 올려다보자!", value: "꼭대기를 올려다보기",
            bookFrag: "성 꼭대기를 가만히 올려다보았어요",
            result: "꼭대기를 올려다보니 아기 별이 울고 있는 것 같아!" } ],
        situation: "꼭대기 아기 별이 훌쩍훌쩍 울며 말했어. \"빛이 꺼져서… 성문도 안 열려.\" 별과 문이 이어져 있나 봐!",
        situationChat: "그때 \"빛이 꺼져서… 성문이 안 열려.\" 불 꺼진 아기 별이 훌쩍였어. 어떻게 도와주지?",
        goalQuestion: "우리 어떤 마법 모험을 떠날까?",
        crisisPick: [[3, 0], [3, 0]], // [옛 폴백] 미사용
        crisisSingle: [10, 11], // bi0=배고픈 젤리곰(cs10) / bi1=미끄러운 사탕 벽(cs11)
        goalResults: [
          "좋아! 사탕성 문을 열 방법을 찾아보자! 어디에 단서가 있을까?",
          "좋아, 꼭대기 아기 별을 켜 주자! 어떤 마법이 필요할까?" ],
        // Q5 걸림돌·놀이 — 젤리 바닥이 통통 튀어 나아갈 수 없음(길목 장애물).
        obstaclePlay: {
          bubble: "뿌잉뿌잉! 바닥이 온통 젤리라 걸을 때마다 통통 튕겨 나가! 앞으로 나아갈 수가 없어!",
          bubbleChat: "앗, 그런데! 바닥이 온통 젤리라 걸을 때마다 통통 튕겨!",
          question: "젤리 길을 어떻게 지나가지?",
          options: [
            { id: "magic.ep3.obstacle.a", display: "🍮 점프하며 건너자!", value: "푹신 점프로 건너기",
              bookFrag: "젤리 바닥을 푹신푹신 점프하며 건넜어요",
              result: "뿌잉뿌잉! 젤리를 푹신 점프하며 건넜어! 깔깔깔!" },
            { id: "magic.ep3.obstacle.b", display: "🍭 데굴데굴 굴러가자!", value: "데굴데굴 굴러가기",
              bookFrag: "젤리 길을 데굴데굴 굴러서 건넜어요",
              result: "데굴데굴! 젤리 길을 굴러서 건넜어! 깔깔깔!" } ],
          echoes: [
            ["젤리 바닥을 통통 뛰어 성문 가까이 왔어!", "데굴데굴! 젤리 길을 굴러 성문 가까이 왔어!"],
            ["젤리 길을 뿅뿅 점프하며 아기 별이 있는 꼭대기 아래까지 왔어!", "데굴데굴! 젤리 길을 굴러 아기 별 아래까지 왔어!"] ] },
        mids: [
          { question: "우리 무엇을 해볼까?", options: [
            { id: "magic.ep3.mid0.a", display: "🚪 콩콩 두드려 보자!", value: "콩콩 두드려 보기",
              bookFrag: "문을 콩콩 두드려 보았어요", result: "콩콩! 두드리자 문이 살짝 열렸지만~" },
            { id: "magic.ep3.mid0.b", display: "📣 계세요~? 불러 보자!", value: "계세요 하고 불러 보기",
              bookFrag: "\"계세요?\" 하고 큰 소리로 불러 보았어요", result: "계세요~? 부르자 문이 살짝 열렸지만~" } ] },
          { question: "아기 별에게 어떻게 올라가지?", options: [
            { id: "magic.ep3.mid1.a", display: "🧗 사탕 벽을 잡고 올라가자!", value: "사탕 벽을 잡고 오르기",
              bookFrag: "사탕 벽을 붙잡고 영차영차 올라 보았어요", result: "영차… 앗, 미끌! 미끄러졌어!" },
            { id: "magic.ep3.mid1.b", display: "👀 다른 길을 찾아보자!", value: "다른 길을 찾아보기",
              bookFrag: "두리번두리번 다른 길을 찾아보았어요", result: "두리번두리번… 온통 미끄러운 사탕 벽뿐이야!" } ] } ],
        glimpses: [
          "문틈에서 달콤한 냄새가 솔솔 나와. 그런데 안에서 꼬르륵 소리가 들려!",
          "올려다보니 아기 별이 파르르 떨고 있어… 추워서 빛이 꺼졌나 봐!" ],
        // [연속성 2026-07-21] A: Q3 결과문("달콤한 냄새가 문틈으로 솔솔")의 재탕 → 도착하며 진해지는 걸로 진행감.
        glimpseChat: ["문 앞에서 달콤한 냄새가 솔솔 나! 그런데 안에서 꼬르륵 소리가 들려. 누가 배고픈가 봐!", "아기 별이 파르르 떨고 있어… 추워서 빛이 꺼졌나 봐! 빨리 따뜻하게 해 줘야 할텐데!"],
        climaxes: [
          "냠냠~ 젤리곰이 방긋 웃었어! 성문이 활짝 열리자, 안은 온통 반짝 사탕 나라야!",
          "드디어 꼭대기 도착! 아기 별에게 솜사탕 목도리를 폭 둘러 주니 아기 별이 반짝 빛났어! 다시 온 성이 환해졌어!" ],
        climaxChat: ["젤리곰이 냠냠 먹으며 길을 활짝 비켜 줬어! 드디어 문이 활짝 열렸어!", undefined], // 직전 결과문(먹을 것 놓임)과 연결 명시 // B = 원문 복원(사용자 검수 2026-07-16)
        echoes: [
          "젤리곰이 고맙다고 목마를 태워 꼭대기까지 데려다줬어! 사탕 빛이 닿자 꺼진 아기 별도 반짝 빛났어!",
          "아기 별이 고마워서 손등에 별 도장을 콕 찍어 줬어! 그 순간, 꽁꽁 잠겼던 사탕성 문도 스르르 열렸어!" ],
        echoChat: ["문이 활짝 열리니 꺼졌던 아기 별도 반짝 빛났어! 어? 배부른 젤리곰이 목마를 태워 주겠데!", "아기 별이 고마워서 손등에 별 도장을 콕 찍어 줬어!"], // A 인과 보강(2026-07-21). B=echoes[1] 챗 트림(≤40 래칫; 책 echoes는 사용자 원문 "사탕성 문" 유지, 2026-07-22)
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 작별 (L1~L7)
        closing: {
          rest: [
            { question: "젤리곰 목마 위에서 뭘 해 볼까?", options: [
              { id: "magic.ep3.rest0.a", display: "🙌 두 팔을 번쩍 들자!", value: "목마 위에서 두 팔 번쩍 들기",
                result: "번쩍! 구름이 손끝에 닿을 것 같아." },
              { id: "magic.ep3.rest0.b", display: "👀 성 아래를 내려다보자!", value: "성 아래 내려다보기",
                result: "우아~ 사탕 지붕들이 알록달록 반짝여!" } ] },
            { question: "반짝이는 별 도장과 무엇을 해 볼까?", options: [
              { id: "magic.ep3.rest1.a", display: "✋ 손등을 볼에 대 보자!", value: "손등을 볼에 대 보기",
                result: "볼에 톡! 대 보니 볼에도 작은 별빛이 반짝였어!" },
              { id: "magic.ep3.rest1.b", display: "🌟 어두운 데서 비춰 보자!", value: "어두운 데서 별 도장 비춰 보기",
                result: "깜깜한 곳에서 비춰 보니 별 도장이 반짝반짝 빛났어!" } ] },
          ],
          farewell: [
            { question: "젤리곰에게 어떻게 인사할까?", options: [
              { id: "magic.ep3.bye0.a", display: "🐻 말랑한 손을 꼭 잡자!", value: "젤리곰 손 꼬옥 잡기" },
              { id: "magic.ep3.bye0.b", display: "👋 성문 앞에서 손을 흔들자!", value: "성문 앞에서 손 흔들기" } ] },
            { question: "아기 별한테 어떻게 인사할까?", options: [
              { id: "magic.ep3.bye1.a", display: "🌟 별 도장을 반짝 흔들자!", value: "별 도장 들어 보이기" },
              { id: "magic.ep3.bye1.b", display: "👐 두 손 흔들며 인사하자!", value: "두 손 흔들며 인사하기" } ] },
          ],
        },
        farewells: [
          "아기 별이 하늘에서 깜빡깜빡 빛났어. \"마법 숲에서 또 만나~\" 하고 인사했어!",
          "아기 별이 깜빡깜빡 속삭였어. \"마법 숲 친구들에게 안부 전해 줘~\" 마음이 따뜻해졌어!" ],
        summaries: [
          "하늘 사탕성 성문이 꽁꽁 닫혀 있었어. {주인공:이는} 그 성문을 열기로 했지. 미끌한 사탕 계단도 흩어진 구름도 건넜어! 사탕 정원이 펼쳐진 오늘이 그대로 그림책이 됐어.",
          "하늘 사탕성 꼭대기 별이 깜깜하게 꺼졌어. {주인공:이는} 그 아기 별을 다시 켜 주기로 했지. 미끌한 사탕 계단도 흩어진 구름도 건넜어! 별빛이 성을 감싼 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["사탕성 문은 열릴 수 있을까?", "하늘 위 달콤한 비밀", "하늘 사탕성 모험"],
          ["꼭대기 별은 다시 켜질까?", "성 꼭대기의 아기 별", "깜깜해진 아기 별의 비밀"] ],
        bookIntro: [
          "구름도 솜사탕, 길도 초콜릿인 하늘 사탕성에 달콤한 냄새가 감돈다. {주인공:이가} 사탕 길을 따라 걸어온다",
          "구름도 솜사탕, 길도 초콜릿인 하늘 사탕성에 달콤한 냄새가 감돈다. {주인공:이가} 사탕 길을 따라 걸어온다" ],
        bookEnding: [
          "활짝 열린 성문 안으로 반짝 사탕 나라가 펼쳐진다. 꼭대기 아기 별의 인사를 받으며 잠드는 밤이다",
          "다시 켜진 아기 별이 온 성을 환히 비춘다. 손등의 별 도장을 품고 잠드는 밤이다" ] },
    ],
    goals: [
      // [trait 정화 2026-07-18] adventure.goal.1 주석 참조 — trait은 초상 전용이라 정체만 쓴다.
      //   "꺼진 채 떨고 있는"·"훌쩍훌쩍 우는" 같은 상태어는 introFrag/qFrag/value가 계속 담당한다(챗 문구는 무변경).
      //   ⚠️ 육안 검수 실측: 눈썹을 안 쓰면 모델이 임의로 넣고 그게 처진 눈썹 = 약한 슬픔 신호가 된다. "눈썹 없이"를 명시한다.
      /* [상태 연속성 2026-09-15 · 편집장 실관측] 이 책의 아기 별은 p2~p8 내내 **꺼져(잿빛)** 있는데
       *  랜딩 샘플·통독 렌더에서 만난 쪽만 잿빛이고 그 뒤는 도로 샛노랬다 — trait(참 모습)로 구운
       *  밝은 초상 참조가 매 쪽 이기기 때문. 상태는 trait이 아니라 **여기 expressions가 유일한 채널**이다
       *  (trait에 상태를 섞으면 초상까지 꺼진 별로 고정된다 — 위 traitByWorld 불변식과 같은 이유).
       *  키는 이 파일 규약대로 **옛 20장 번호**(companionBook이 remap). 🔴 옛 7·8·9는 전부 새 p5로
       *  접히므로 **대표 키 하나만** 쓴다 — 둘 쓰면 Object.fromEntries가 마지막 것만 남긴다. */
      { id: "magic.goal.0", helpee: { name: "아기 별", trait: "손바닥만 한 노란 별 — 다섯 뾰족한 꼭짓점, 통통한 몸에 작은 팔다리, 눈썹 없이 크고 동그란 눈",
          /* [상태 아크 2026-09-16 검수 반영] 상태 곡선은 **권 키로만** 싣는다 — goal은 시드 회전으로
           *  여러 권에 공유되므로(goal.0 = s0A·s3B / goal.1 = s0B·s1A), 기본 expressions에 상태 곡선을
           *  두면 다른 권에 유령 상태·유령 소품이 샌다. 미등재 권은 프리셋(sad→relieved) 폴백 = 라이브 현행. */
          expressionsByBook: { s0A: {
            /* [정체 앵커 2026-09-15 · 편집장 재작업 판정] 1차 저작은 색·감정만 말해서
             *  ①별이 회색 «생물»로 둔갑(p2·p4 실측 — 참조(밝은 별)와 «노랗지 않다»가 충돌하자
             *    모델이 모양째 새로 지어냄) ②잿빛이 유니콘까지 물듦(p6) ③프롬프트가 길어진 쪽에서
             *    주인공 망토 소실(p8). 그래서 셋을 규칙으로: **모양을 먼저 되말하고**(five-pointed star),
             *  **범위를 한정하고**(only the star is grey), **짧게 유지**한다. */
            3: "the same five-pointed baby star as its reference, but unlit — whole body dim ash-grey (only the star is grey), sad and trembling",
            4: "the five-pointed baby star, still unlit ash-grey (only the star is grey), looking up hopefully",
            5: "the five-pointed baby star, still ash-grey (only the star is grey), listening bravely",
            7: "the five-pointed baby star, still ash-grey (only the star is grey), carried gently along",
            10: "the five-pointed baby star, body still ash-grey but its edges glowing faintly warm (only the star is grey)",
            11: "the five-pointed baby star, mostly ash-grey with one small warm patch of light, fluttering up then drooping",
            13: "the five-pointed baby star, lighting up more and more as it rises — warm yellow glow growing",
            15: "the baby star fully lit — bright warm yellow, shining joyfully",
            17: "the baby star bright and shining, twinkling happily",
          },
          /* s3B — 편집장 반려 반영(2026-09-16): 별이 **성 꼭대기 붙박이**고
           *  주인공이 올라가는 이야기. 위치를 매 쪽 되말하고, p9(키15) 사탕 급식 전까지 몸은 꺼진 채 —
           *  p8(키13)의 «반갑게 깜빡깜빡»은 몸 점등이 아니라 인사 반짝임이다. p9·p10은 승인 렌더 문구 유지. */
          s3B: {
            /* 키 7(새 p5)은 아래 pagesByBook이 캐스트에서 뺀다 — 원경 별은 2연속 유령 생물로 실패,
             *  편집장 판정 «여기에는 별이 없어도 되는». */
            3: "the same five-pointed baby star as its reference, perched high on the castle's top tower — its light out, whole body dim ash-grey (only the star is grey)",
            4: "the baby star high atop the castle tower, far above, unlit ash-grey (only the star is grey), drooping sadly",
            5: "the baby star still perched atop the distant castle tower, unlit ash-grey, small against the sky",
            10: "the distant baby star atop the tower, body still ash-grey, giving one faint tiny flicker",
            11: "the baby star barely visible atop the far tower, still unlit ash-grey",
            13: "the baby star up close atop the tower at last, body still unlit ash-grey, blinking a small friendly twinkle — not lit yet",
            15: "the baby star fully lit — bright warm yellow, shining joyfully",
            17: "the baby star bright and shining, twinkling happily",
          } },
          pagesByBook: { s3B: [3, 4, 5, 10, 11, 13, 15, 17] } }, label: "아기 별 켜기", introFrag: "아기 별이 깜깜하게 꺼진 채 떨고 있어", qFrag: "꺼진 아기 별을 반짝 켜 줄까", display: "⭐ 꺼진 아기 별을 켜 주자!", value: "꺼진 아기 별을 다시 켜 주기",
        result: "좋아, 아기 별을 켜 주러 가자! 우리가 나서니까 아기 별이 깜빡깜빡 기대하는 것 같아!" },
      //   ⚠️ 육안 검수 실측: "은빛 머리"는 silver hair = **노인 신호**로 그려진다(눈썹까지 회색). 아이 조연에겐 금지.
      /* [상태 저작 2026-09-16] s0B의 요정은 열 쪽 내내 **꺼진(잿빛) 별을 품에 안고** 운다 —
       *  p9 웃음이 터지는 순간 품속 별이 켜진다. 별은 cast가 아니라 요정이 든 소품이라
       *  요정 expressions가 별의 상태까지 말해야 쪽마다 노랗게 되살아나지 않는다(원장 «상태 저작» 4규칙). */
      { id: "magic.goal.1", helpee: { name: "꼬마 요정", trait: "손가락만 한 꼬마 요정 — 연분홍 단발머리, 연보라 원피스, 등에 반투명 나비 날개, 크고 동그란 눈",
          /* ⚠️ goal.1은 s1A(잠든 소원 꽃 — 별이 아예 없는 이야기)와도 공유된다(검수 적발 2026-09-16).
           *  별을 안은 곡선은 s0B 권 키로만 — s1A는 프리셋 폴백(= 라이브 현행, 무회귀). */
          expressionsByBook: { s0B: {
            3: "tearful and sniffling, hugging a small unlit ash-grey star (the star is grey, not yellow)",
            4: "crying softly, still hugging the unlit ash-grey star",
            5: "wiping tears, listening, the ash-grey star in its arms",
            7: "carrying the unlit ash-grey star along, sniffly but walking on",
            10: "tears welling up again, the star in its arms still ash-grey",
            11: "crying hard, tears dropping, hugging the ash-grey star tight",
            13: "wiping the tears away with both hands, a tiny smile starting, the unlit ash-grey star resting on the ground right beside it",
            15: "laughing at last, hugging the little star as it lights up warm yellow in its arms",
            17: "smiling wide, holding up the small shining star",
          } } }, label: "요정 웃게 하기",  introFrag: "꼬마 요정이 훌쩍훌쩍 울고 있어", qFrag: "훌쩍훌쩍 우는 요정을 웃게 해 줄까", display: "🧚 우는 요정을 웃게 하자!", value: "우는 꼬마 요정을 웃게 하기",
        result: "좋아, 요정을 웃게 해 주자! 우리가 마음먹으니까 어디선가 훌쩍이는 소리가 가까워졌어!" },
      { id: "magic.goal.2", helpee: { name: "소원 꽃", trait: "주먹만 한 분홍 꽃 — 겹겹이 둥근 꽃잎, 연둣빛 줄기와 잎 두 장, 꽃 한가운데 작고 동그란 얼굴" }, label: "소원 꽃 피우기",  introFrag: "소원 꽃이 꾸벅꾸벅 잠들어 있어", qFrag: "잠자는 소원 꽃을 활짝 깨워 줄까", display: "🌸 소원 꽃을 깨우자!", value: "소원 꽃을 활짝 피우기",
        result: "좋아, 소원 꽃을 깨우러 가자! 우리가 걸음을 떼니까 달콤한 꽃향기가 살랑 불어왔어!" },
      { id: "magic.goal.3", label: "커다란 문 열기",  introFrag: "반짝 문이 꽁꽁 잠겨 있어", qFrag: "꽁꽁 잠긴 커다란 문을 열어 볼까", display: "🚪 커다란 문을 열자!", value: "반짝이는 커다란 문을 열기",
        result: "좋아, 커다란 문을 열러 가자! 우리가 다가가니까 문이 반짝반짝 두근거렸어!" },
    ],
    helpers: [
      { id: "magic.helper.0", art: "흰 아기 유니콘 — 연분홍 갈기와 꼬리, 이마에 작은 금빛 뿔", label: "아기 유니콘", introFrag: "아기 유니콘이 뚜벅뚜벅 걸어왔어", qFrag: "아기 유니콘 등에 타고 갈까", display: "🦄 아기 유니콘이랑 같이 가자!", value: "반짝이는 아기 유니콘이랑 함께 가기",
        result: "아기 유니콘이 포근한 등을 내밀어 줬어! 함께하니 든든해!" },
      { id: "magic.helper.1", art: "연갈색 부엉이 — 크고 동그란 노란 눈, 둥근 얼굴, 짧은 부리", label: "부엉이",  introFrag: "부엉이가 푸드덕 내려앉았어", qFrag: "부엉이랑 부엉부엉 노래하며 갈까", display: "🦉 부엉이랑 같이 가자!", value: "지혜로운 부엉이랑 함께 가기",
        result: "부엉이가 날아와 앞장섰어! 부엉부엉 노래하니까 벌써부터 신나!" },
      { id: "magic.helper.2", art: "연두색 아기 용 — 짧고 통통한 날개, 둥근 배, 작은 등지느러미", label: "아기 용", introFrag: "아기 용이 포르르 날아왔어", qFrag: "아기 용이랑 하늘하늘 날아갈까", display: "🐲 아기 용이랑 같이 가자!", value: "귀여운 아기 용이랑 함께 가기",
        result: "아기 용이 신나서 꼬리를 살랑살랑! 함께 가니까 마음이 든든해!" },
      { id: "magic.helper.3", art: "어른 체구 — 은발, 별무늬가 있는 긴 로브, 챙 넓은 뾰족 모자", humanForm: "peer", label: "마법사 할머니",  introFrag: "마법사 할머니가 빗자루를 타고 슝 나타났어", qFrag: "할머니 빗자루 타고 두둥실 날아갈까", display: "🔮 마법사 할머니랑 같이 가자!", value: "다정한 마법사 할머니랑 함께 가기",
        result: "마법사 할머니가 지팡이를 톡 두드리자 빛이 우리 주위를 감쌌어! 함께라서 정말 든든해!" },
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
          { id: "magic.cs1.s0", display: "🫧 커다란 비눗방울을 타자!", value: "커다란 비눗방울을 타고 둥둥 건너가기", item: "요술 비눗방울",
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
          { id: "magic.cs3.s0", display: "🍬 끈끈이 사탕으로 붙잡자!", value: "끈끈이 사탕을 던져서 열쇠를 폭 붙잡기", item: "끈끈이 사탕",
            result: "우리가 끈끈이 사탕을 톡 던지니까 열쇠가 폭 붙었어. 얼른 두 손으로 꽉 잡았어!" },
          { id: "magic.cs3.s1", display: "🫧 비눗방울로 감싸자!", value: "비눗방울로 열쇠를 폭 감싸서 데려오기", item: "비눗방울",
            result: "우리가 비눗방울을 뿅! 쏘니까 열쇠가 방울 안에 쏙 갇혔어. 이제 못 도망가!" } ] },
      // [골든템플릿 v2] Q7 단일 위기 — 동료활약 솔루션(유니콘/부엉이). cs4=s0A 하늘 / cs5=s0B 요정 울음.
      { crisis: "하늘이 너무 높아 아기 별이 날아오르지 못함",
        crisisIntro: "드디어 숲에서 제일 높은 언덕에 도착! 그런데 하늘이 너무 높아! 아기 별은 힘이 없어서 날아오르지 못해!",
        crisisIntroChat: "그런데 하늘이 여전히 너무 높아! 아기 별은 힘이 없어서 날지 못해!", // 도착 절 = 직전 결과버블 중복(judge 2026-07-16) — 챗만 제거
        crisisQuestion: "어떻게 아기 별을 하늘로 보내지?",
        solutions: [
          { id: "magic.cs4.s0", display: "🌈 무지개 다리를 만들자!", value: "무지개 다리 만들기", item: "무지개 다리",
            result: "번쩍! 유니콘 뿔에서 무지개 다리가 하늘까지 쭉 뻗었어! 반짝반짝 빛나!",
            bookFrag: "그러다 번쩍! 유니콘 뿔에서 무지개 다리가 하늘까지 쭉 뻗었어요.\n아기 별이 다리를 총총 올라갔지요." },
          { id: "magic.cs4.s1", display: "🦉 부엉이 등에 태우자!", value: "부엉이 등에 태우기", item: "부엉이 등",
            result: "부엉이가 날개를 활짝 펴자, 넓은 부엉이 등에 아기 별이 탈 수 있었어!",
            bookFrag: "부엉이가 날개를 활짝 펴고 넓은 부엉이 등을 내주었어요.\n아기 별이 폭 올라탔지요." },
          { id: "magic.cs4.s2", display: "🦄 유니콘이랑 별바람을 만들자!", value: "유니콘이랑 별바람 일으키기", item: "별바람",
            result: "유니콘 뿔에서 반짝이는 별바람이 휘잉~ 불어 하늘로 솟구쳤어!",
            bookFrag: "유니콘 뿔에서 반짝이는 별바람이 휘잉 불었어요.\n아기 별이 바람을 타고 두둥실 솟아올랐지요." },
          { id: "magic.cs4.s3", display: "🌬️ 부엉이랑 밤바람에 태우자!", value: "부엉이랑 밤바람 모으기", item: "밤바람",
            result: "부엉이가 날개로 따뜻한 밤바람을 모아 주자, 아기 별이 두둥실 떠올랐어!",
            bookFrag: "부엉이가 날개로 따뜻한 밤바람을 살살 모아 주었어요.\n아기 별이 두둥실 떠올랐지요." } ] },
      { crisis: "요정이 엉엉 울어 숲 전체가 시무룩해짐",
        crisisIntro: "얼른 달래 보는데~ 요정이 그만 엉엉 울어 버렸어! 그 울음에 숲 전체가 시무룩해졌어, 큰일이야!",
        crisisIntroChat: "요정이 그만 엉엉 울어 버렸어! 숲 전체가 시무룩해졌어!",
        crisisQuestion: "어떻게 요정을 웃게 하지?",
        solutions: [
          { id: "magic.cs5.s0", display: "🌈 무지개를 띄우자!", value: "눈물에 무지개 띄우기", item: "무지개",
            result: "유니콘이 요정의 눈물 웅덩이에 무지개를 띄웠어! 요정이 눈을 동그랗게 떴어!",
            bookFrag: "유니콘이 눈물 웅덩이 위에 작은 무지개를 띄웠어요.\n요정이 눈을 동그랗게 떴지요." },
          { id: "magic.cs5.s1", display: "🦉 부엉이랑 웃겨 보자!", value: "부엉이랑 웃기기", item: "날개",
            result: "부엉이가 날개를 활짝 펴 요정을 간지럽혔어!",
            bookFrag: "부엉이가 폭신한 날개를 활짝 펴 요정을 살살 간지럽혔어요.\n요정이 울음을 멈칫 그쳤지요." },
          { id: "magic.cs5.s2", display: "🦄 유니콘 뿔로 간지럽히자!", value: "유니콘이랑 반짝 뿔로 간지럽히기", item: "유니콘",
            result: "유니콘이 뿔을 살랑살랑 흔들어 요정을 간질였어! 요정이 눈을 동그랗게 떴어!",
            bookFrag: "유니콘이 뿔을 살랑살랑 흔들어 요정을 간질였어요.\n요정이 눈을 동그랗게 떴지요." },
          { id: "magic.cs5.s3", display: "🐰 부엉이랑 그림자 놀이를 하자!", value: "부엉이랑 그림자 놀이 하기", item: "그림자",
            result: "부엉이가 날개로 벽에 토끼 그림자를 만들었어!",
            bookFrag: "부엉이가 날개를 모아 폴짝폴짝 토끼 그림자를 만들었어요.\n요정이 그림자를 따라 고개를 갸웃했지요." } ] },
      // [골든템플릿 v2] 시드1 단일 위기 — 동료활약(부엉이/아기 용 = helperPairForSeed(1)). 해결은 '수단'만.
      { crisis: "딸꾹질할 때마다 반짝 가루가 펑펑 터짐",
        crisisIntro: "딸꾹! 할 때마다 반짝 가루가 펑펑 터져! 탑 안이 온통 뒤죽박죽이야!",
        crisisIntroChat: "딸꾹! 할 때마다 반짝 가루가 터져서 탑 안이 뒤죽박죽이야!",
        crisisQuestion: "딸꾹질을 어떻게 멈추지?",
        solutions: [
          { id: "magic.cs6.s0", display: "🦉 부엉이랑 까꿍 놀이하자!", value: "부엉이랑 까꿍 하기", item: "까꿍",
            result: "부엉이가 살짝 숨었다가 \"까꿍!\" 하고 나타났어! 요정이 눈을 동그랗게 떴어!",
            bookFrag: "부엉이가 날개 뒤에 살짝 숨었다가 “까꿍!” 하고 나타났어요.\n요정이 깜짝 놀라 숨을 멈췄지요." },
          { id: "magic.cs6.s1", display: "🐲 따뜻한 차를 주자!", value: "아기 용이랑 따뜻한 차 끓이기", item: "따뜻한 차",
            result: "아기 용이 입김으로 따뜻한 차를 호호 끓여 주니, 요정이 한 모금 꼴깍 마셨어!",
            bookFrag: "아기 용이 입김으로 따뜻한 차를 호호 끓여 주었어요.\n요정이 한 모금 꼴깍 마셨지요." },
          { id: "magic.cs6.s2", display: "🔢 부엉이랑 숫자를 세자!", value: "부엉이랑 숫자 세기", item: "숫자",
            result: "부엉이가 날개를 접었다 펴며 숫자를 하나 둘 셋~ 천천히 세어 줬어! 요정이 숨을 고르며 따라 셌어.",
            bookFrag: "부엉이가 날개를 접었다 펴며 숫자를 하나, 둘, 셋 세어 주었어요.\n요정이 숨을 고르며 따라 셌지요." },
          { id: "magic.cs6.s3", display: "💨 포근하게 감싸자!", value: "아기 용이랑 포근하게 감싸기", item: "입김",
            result: "아기 용이 입김을 후우~ 뿜어 요정을 포근하게 감쌌어! 요정이 숨을 골랐어!",
            bookFrag: "아기 용이 몽글몽글 입김을 후우 뿜어 요정을 포근하게 감쌌어요.\n요정이 천천히 숨을 골랐지요." } ] },
      { crisis: "먹구름이 해를 가려 햇살이 들어오지 않음",
        crisisIntro: "알았다! 꽃은 아침 햇살에 깨어나는 거야! 그런데 먹구름이 해를 꽁꽁 가렸어!",
        crisisIntroChat: "알았다, 꽃은 아침 햇살에 깨어나나 봐! 그런데 먹구름이 해를 가렸어!",
        crisisQuestion: "햇살을 어떻게 데려오지?",
        solutions: [
          { id: "magic.cs7.s0", display: "🦉 햇살 길을 찾자!", value: "부엉이랑 햇살 길 찾기", item: "햇살 길",
            result: "푸드덕! 부엉이가 구름 사이로 날아가 햇살 길을 찾아줬어!",
            bookFrag: "푸드덕!\n부엉이가 구름 사이로 날아올라 햇살 길을 찾아 주었어요." },
          { id: "magic.cs7.s1", display: "🐲 구름을 밀어내자!", value: "아기 용이랑 구름 밀어내기", item: "입김",
            result: "아기 용이 몽글 입김을 후우~ 뿜어 먹구름을 멀리 밀어냈어!",
            bookFrag: "아기 용이 몽글 입김을 후우 뿜어 먹구름을 멀리 밀어냈어요." },
          { id: "magic.cs7.s2", display: "☁️ 부엉이랑 구름 틈 찾자!", value: "부엉이랑 구름 틈 찾기", item: "구름 틈",
            result: "푸드덕! 부엉이가 날아가서 구름 틈을 콕 짚어 햇살 길을 찾아줬어!",
            bookFrag: "푸드덕!\n부엉이가 날아올라 구름 틈을 콕 짚어 주었어요.\n그 틈으로 빛이 새어 들었지요." },
          { id: "magic.cs7.s3", display: "🌀 용이랑 꼬리로 흩자!", value: "아기 용이랑 꼬리로 구름 흩기", item: "힘센 꼬리",
            result: "아기 용이 힘센 꼬리를 휘잉 휘둘러 먹구름을 사르르 흩어 놓았어!",
            bookFrag: "아기 용이 힘센 꼬리를 휘잉 휘둘러 먹구름을 사르르 흩어 놓았어요." } ] },
      // [골든템플릿 v2] 시드2 단일 위기 — 동료활약(아기 용/마법사 할머니 = helperPairForSeed(2)). 해결은 '수단'만.
      { crisis: "연잎이 연못 한가운데라 닿을 수 없음",
        crisisIntro: "연잎이 연못 한가운데야! 헤엄치기엔 너무 깊고, 꽃은 점점 더 시들어 가!",
        crisisQuestion: "연못 한가운데까지 어떻게 가지?",
        solutions: [
          { id: "magic.cs8.s0", display: "🐲 아기 용 등을 타고 날아가자!", value: "아기 용 등을 타고 날아가기", item: "날개",
            result: "아기 용이 힘차게 날개를 퍼덕여서 연잎 위까지 날아갔어!",
            bookFrag: "아기 용이 힘차게 날개를 퍼덕여 {주인공:을를} 태워 주었어요.\n둘은 물 위를 붕 날아갔지요." },
          { id: "magic.cs8.s1", display: "🔮 할머니랑 연잎 길을 만들자!", value: "할머니랑 연잎 징검다리 펼치기", item: "연잎 길",
            result: "마법사 할머니가 지팡이를 휘두르자 연잎 길이 쫙 펼쳐졌어!",
            bookFrag: "마법사 할머니가 지팡이를 휘두르자 연잎 길이 쫙 펼쳐졌어요.\n둘은 폴짝폴짝 건너갔지요." },
          { id: "magic.cs8.s2", display: "🌉 용이랑 꼬리 다리를 만들자!", value: "아기 용이랑 꼬리 다리 놓기", item: "꼬리 다리",
            result: "아기 용이 물 위로 꼬리를 쭉 뻗어 꼬리 다리를 만들어 줬어! 살금살금 건너갔어!",
            bookFrag: "아기 용이 물 위로 꼬리를 쭉 뻗어 꼬리 다리를 만들어 주었어요.\n살금살금 건너갔지요." },
          { id: "magic.cs8.s3", display: "🫧 할머니랑 마법 방울을 타자!", value: "할머니랑 마법 방울 타고 가기", item: "마법 방울",
            result: "마법사 할머니가 지팡이를 톡 치자 커다란 마법 방울이 우리를 물 위로 띄웠어!",
            bookFrag: "마법사 할머니가 지팡이를 톡 치자 커다란 마법 방울이 둘을 감쌌어요.\n방울이 물 위로 두둥실 떠갔지요." } ] },
      { crisis: "이끼가 열쇠 구멍을 막고 문이 꿈쩍도 안 함",
        crisisIntro: "그런데 열쇠 구멍에 이끼가 가득 꼈어! 문도 너무 무거워서 꿈쩍도 안 해!",
        crisisQuestion: "문을 어떻게 열지?",
        solutions: [
          { id: "magic.cs9.s0", display: "🐲 용이랑 영차 밀자!", value: "아기 용이랑 영차 밀기", item: "힘센 꼬리",
            result: "영차~! 아기 용이 힘센 꼬리로 문을 쿵 밀자 문이 조금씩 움직였어!",
            bookFrag: "영차!\n아기 용이 힘센 꼬리로 문을 쿵 밀어 주었어요.\n굳었던 이끼가 우수수 떨어졌지요." },
          { id: "magic.cs9.s1", display: "🔮 마법 가루를 뿌리자!", value: "할머니랑 마법 가루 뿌리기", item: "마법 가루",
            result: "마법사 할머니가 마법 가루를 뿌리자 이끼가 스르르 녹아서 자물쇠가 풀렸어!",
            bookFrag: "마법사 할머니가 반짝 마법 가루를 솔솔 뿌렸어요.\n이끼가 스르르 녹아내렸지요." },
          { id: "magic.cs9.s2", display: "♨️ 용이랑 이끼를 녹이자!", value: "아기 용이랑 이끼 녹이기", item: "따뜻한 입김",
            result: "아기 용이 따뜻한 입김을 호오~ 뿜자 이끼가 말랑말랑 녹아내렸어!",
            bookFrag: "아기 용이 따뜻한 입김을 호오 뿜어 주었어요.\n이끼가 말랑말랑 녹아 벗겨졌지요." },
          { id: "magic.cs9.s3", display: "🗝️ 할머니랑 주문을 외우자!", value: "할머니랑 주문 외기", item: "주문",
            result: "마법사 할머니랑 손을 모으고 주문을 크게 외치자 자물쇠가 찰칵 풀렸어!",
            bookFrag: "둘은 손을 모으고 주문을 크게 외쳤어요.\n열쇠 구멍 이끼가 사르르 풀렸지요." } ] },
      // [골든템플릿 v2] 시드3 단일 위기 — 동료활약(마법사 할머니/아기 유니콘 = helperPairForSeed(3)). 해결은 '수단'만.
      { crisis: "배고픈 젤리곰이 성문을 막고 안 비켜 줌",
        crisisIntro: "쿵! 성문 지킴이 젤리곰이 배가 고파 심술이 났어! 문 앞을 딱 막고 안 비켜 줘!",
        crisisIntroChat: "배고픈 젤리곰이 문 앞을 딱 막고 있어! 심술이 나서 길을 안 비켜 줘!",
        crisisQuestion: "어떻게 해야 젤리곰이 길을 비켜줄까?",
        solutions: [
          { id: "magic.cs10.s0", display: "🔮 솜사탕을 만들어 주자!", value: "할머니랑 솜사탕 만들어 주기", item: "솜사탕",
            result: "뭉게뭉게! 마법사 할머니 지팡이에서 솜사탕이 나타났어!",
            bookFrag: "뭉게뭉게!\n마법사 할머니 지팡이에서 커다란 솜사탕이 피어났어요.\n젤리곰 눈이 반짝 커졌지요." },
          { id: "magic.cs10.s1", display: "🌈 사탕 비를 내려 주자!", value: "유니콘이랑 사탕 비 내리기", item: "사탕 비",
            result: "유니콘 뿔에서 사탕 비가 후드득 쏟아져 젤리곰 앞에 소복이 쌓였어!",
            bookFrag: "유니콘 뿔에서 사탕 비가 후드득 쏟아졌어요.\n젤리곰 앞에 사탕이 소복이 쌓였지요." },
          { id: "magic.cs10.s2", display: "🍯 할머니랑 꿀단지를 꺼내자!", value: "할머니랑 꿀단지 꺼내 놓기", item: "꿀단지",
            result: "짠! 마법사 할머니가 달콤한 꿀단지를 꺼냈어!",
            bookFrag: "짠!\n마법사 할머니가 달콤한 꿀단지를 꺼내 주었어요.\n고소한 꿀 냄새가 솔솔 퍼졌지요." },
          { id: "magic.cs10.s3", display: "🦄 유니콘이랑 딸기밭을 만들자!", value: "유니콘이랑 딸기밭 만들기", item: "딸기",
            result: "유니콘 뿔에서 딸기가 쑥쑥 자라나서 젤리곰 앞에 소복이 쌓였어!",
            bookFrag: "유니콘 뿔에서 빨간 딸기가 쑥쑥 자라났어요.\n젤리곰 앞에 딸기가 소복이 쌓였지요." } ] },
      { crisis: "사탕 벽이 미끌미끌해 꼭대기에 못 오름",
        crisisIntro: "사탕 벽이 미끌미끌해서 오를 수가 없어! 아기 별은 저 높은 탑 꼭대기에 있는데!",
        crisisIntroChat: "사탕 벽이 미끌미끌해 오를 수가 없어! 별은 저 꼭대기에 있는데!",
        crisisQuestion: "꼭대기까지 어떻게 가지?",
        solutions: [
          { id: "magic.cs11.s0", display: "🔮 지팡이로 사다리를 만들자!", value: "할머니랑 지팡이 사다리 펴기", item: "사다리",
            result: "마법사 할머니의 지팡이가 쭈욱~ 사다리로 변해 꼭대기까지 쭉 뻗었어!",
            bookFrag: "마법사 할머니의 지팡이가 쭈욱 늘어나 사다리로 변했어요.\n둘은 사다리를 한 칸씩 차근차근 올라갔지요." },
          { id: "magic.cs11.s1", display: "🦄 무지개를 타고 가자!", value: "유니콘이랑 무지개 타고 가기", item: "무지개",
            result: "유니콘이 뿔에서 무지개를 쭉 뻗어 꼭대기까지 이어줬어!",
            bookFrag: "유니콘이 뿔에서 무지개를 쭉 뻗어 꼭대기까지 이어 주었어요.\n둘은 무지개를 타고 올라갔지요." },
          { id: "magic.cs11.s2", display: "🪶 할머니랑 깃털처럼 날아보자!", value: "할머니랑 깃털 주문 외기", item: "주문",
            result: "마법사 할머니가 \"얍!\" 주문을 외치자 몸이 깃털처럼 가벼워져 꼭대기까지 떠올랐어!",
            bookFrag: "마법사 할머니가 “얍!” 주문을 외쳤어요.\n몸이 두둥실 가벼워져 위로 떠올랐지요." },
          { id: "magic.cs11.s3", display: "🍬 유니콘이랑 사탕 계단을 만들자!", value: "유니콘이랑 사탕 계단 만들기", item: "사탕 계단",
            result: "유니콘이 미끌미끌한 벽에 사탕 계단을 만들었어!",
            bookFrag: "유니콘이 미끌미끌한 벽에 사탕 계단을 콕콕 만들었어요.\n둘은 한 칸씩 올라갔지요." } ] },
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
      { id: "magic.celebrate.0", bookFrag: "씰룩씰룩 엉덩이 춤을 추었어요", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        result: "엉덩이를 씰룩씰룩 흔드니 모두 깔깔 웃었어!" },
      { id: "magic.celebrate.1", bookFrag: "두 팔을 번쩍 들고 폴짝폴짝 만세 점프를 했어요", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰어오르니 모두 신나게 웃었어!" },
      // 🔴 bookFrag에서 「다 같이」를 뺐다(2026-10-05): 책 문장이 주어를 주므로
      //    조각이 집합 표지를 들면 「하늘이는 **다 같이** 빙글빙글 …」이 조립된다(8권 전부).
      //    챗 display·value·qFrag·result·카드 그림은 불변 — 책 주입용 조각만 고친다.
      { id: "magic.celebrate.2", bookFrag: "빙글빙글 돌며 신나게 웃었어요", label: "빙글빙글", qFrag: "손잡고 빙글빙글 돌까", display: "🤝 손잡고 빙글빙글 돌자!", value: "손잡고 빙글빙글 돌기",
        result: "손잡고 빙글빙글 도니, 웃음이 빵 터졌어!" },
      { id: "magic.celebrate.3", bookFrag: "짝!\n소리 나게 하이파이브를 했어요", label: "하이파이브", qFrag: "짝! 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 하이파이브를 하자 온 세상이 반짝 웃으며 함께 기뻐했어!" },
    ],
    restActions: [
      { id: "magic.rest.0", label: "별빛 아래", qFrag: "별빛 아래 잠깐 누울까", display: "🌙 별빛 아래 누워 쉬자!", value: "별빛 아래 누워 쉬기",
        result: "별빛 아래 누우니까, 포근한 이불을 덮은 것 같아…" },
      { id: "magic.rest.1", label: "손잡고 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "우리가 손잡고 걸으니까, 온 세상이 따뜻하게 반짝였어…" },
      { id: "magic.rest.2", label: "곁에 앉기", qFrag: "곁에 꼭 붙어 앉을까", display: "🤗 곁에 꼭 붙어 앉자!", value: "곁에 꼭 붙어 앉기",
        result: "우리가 곁에 꼭 붙어 앉으니까, 마음이 몽글몽글 포근해…" },
      { id: "magic.rest.3", label: "기지개", qFrag: "기지개를 쭉 켜 볼까", display: "🙆 기지개를 쭉 켜자!", value: "기지개를 쭉 켜기",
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
      celebrateLead: "우리가 해냈어, 진짜 마법처럼! 네 덕분이야! 우리 어떻게 기뻐할까?",
      restLead: "손끝이 아직 찌릿찌릿해! 우리 잠깐 쉬어 가자…",
      restTail: "뭐 하면서 쉬면 좋을까?",
      farewellQuestion: "너무 아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?",
    },
    farewellSignal: "어느새 달님이 방긋 떠올랐어. 별들이 졸린 듯 깜빡깜빡… 이제 집에 갈 시간인가 봐.",
    farewellSignalChat: "어느새 달님이 방긋 떠올랐어… 집에 갈 시간인가 봐.",
    farewellByGoal: [
      "저기 봐, 네가 켜 준 아기 별이 반짝반짝 인사해. 정말 고마워!",
      "저기 봐, 요정이 아직도 방글방글 웃고 있어. 네 덕분이야. 정말 고마워!",
      "활짝 핀 소원 꽃이 우리한테 손을 흔들어. 네가 깨워 준 꽃이야. 고마워!",
      "열린 문틈으로 반짝이는 빛이 계속 흘러나와. 네가 열어 준 문이야. 고마워!",
    ],
  },
  // [완전저작 2026-07-07] family = 두 번째 저작 테마. 레지스터: 포근+장난 (집 안의 아늑한 소동 — "모험" 금지).
  // 시드 이야기: s0 할머니 깜짝 파티(거실) · s1 사라진 인형들(부엌) · s2 나무에 걸린 호랑이(마당) · s3 아빠 힘내세요 작전(침대방)
  family: {
    backgrounds: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
    greetings: [
      "안녕! 나는 밀리야. 여긴 우리 집 거실이야. 소파가 폭신폭신해!",
      "안녕! 나는 밀리야. 여긴 우리 집 부엌이야. 킁킁, 고소한 냄새가 솔솔 나!",
      "안녕! 나는 밀리야. 여긴 우리 집 마당이야. 그네가 삐걱삐걱 노래하고 있어!",
      "안녕! 나는 밀리야. 여긴 포근한 침대 방이야. 이불이 구름처럼 몽실몽실해!",
    ],
    greetingsChat: ["안녕! 나는 밀리야. 여긴 우리 집 거실이야.", "안녕! 나는 밀리야. 여긴 우리 집 부엌이야.", "안녕! 나는 밀리야. 여긴 우리 집 마당이야. 바람이 살랑살랑 불고 있어.", "안녕! 나는 밀리야. 여긴 포근한 침대 방이야."],
    invite: {
      bubble: "나 지금 막 집에서 재미있는 놀이를 시작하려던 참이야! 너랑 같이 하면 백배 더 재밌을 텐데!",
      question: "나랑 같이 놀아 줄래? 어떻게 시작할까?",
    },
  inviteChat: "오늘은 신나는 놀이를 할 거야! 너도 같이 하면 정말 재밌겠지!",
    playActions: [
      { id: "family.play.0", bookFrag: "손뼉을 짝짝 마주치며 신나게 놀았어요", label: "손뼉 짝짝", qFrag: "손뼉을 짝짝 치며 시작할까", display: "👏 손뼉 짝짝! 치고 시작!", value: "손뼉을 짝짝 치며 시작하기",
        result: "짝짝 손뼉 치며 놀이 시작! 손뼉 소리가 울려 퍼졌어." },
      { id: "family.play.1", bookFrag: "폴짝폴짝 뛰어오르며 신나게 놀았어요", label: "폴짝 점프", qFrag: "폴짝 뛰며 시작할까", display: "🐸 폴짝! 뛰며 시작!", value: "폴짝 뛰며 시작하기",
        result: "폴짝! 놀이 시작! 발소리가 바닥에 경쾌하게 울렸어." },
      { id: "family.play.2", bookFrag: "셋, 둘, 하나 하이파이브를 짝 마주치며 신나게 놀았어요", label: "하이파이브", qFrag: "셋 둘 하나 하이파이브로 시작할까", display: "🖐️ 셋, 둘, 하나! 하이파이브!", value: "셋 둘 하나 하이파이브로 시작하기",
        result: "짝! 하이파이브하며 놀이를 시작했어!" },
      { id: "family.play.3", bookFrag: "발끝으로 살금살금 걸으며 신나게 놀았어요", label: "살금살금", qFrag: "발끝으로 살금살금 시작할까", display: "🤫 살금살금 시작하자!", value: "발끝으로 살금살금 시작하기",
        result: "살금살금… 걸으면서 놀이를 시작했어!" },
    ],
    episodes: [
      { // 시드0 (거실) — "댕댕이 생일과 낀 곰인형" (A=강아지 생일파티 / B=곰인형 꺼내기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final로 스토리 개정(할머니 깜짝파티→댕댕이 생일)+1위기 구조 이관.
        sense: "어? 소파 밑엔 곰인형 발이 삐죽, 달력엔 빨간 별 스티커가 반짝! 둘 다 궁금해!",
        senseChat: "어? 저기 소파 밑에 곰인형 발이 쏙 나와 있어!⏎그리고 달력엔 반짝이는 스티커가 붙어 있네!",
        senseQuestion: "뭘 먼저 볼까?",
        approaches: [
          { id: "family.explore.0.a", bookFrag: "소파 밑 곰인형을 살짝 당겨 보았어요", display: "🧸 곰인형을 살펴보자!", value: "곰인형을 당겨 보기",
            result: "곰인형이 꽉 껴서 안 움직여! 소파 밑은 너무 어두워서 그림자만 보여." },
          { id: "family.explore.0.b", bookFrag: "달력을 코앞까지 당겨 자세히 들여다보았어요", display: "📅 달력을 자세히 보자!", value: "달력을 자세히 보기",
            result: "달력을 자세히 보니… 오늘 우리 강아지 생일이야! 스티커가 반짝였어." } ],
        situation: "\"댕댕이 생일인데 곰인형도 껴 버렸네!\" 엄마가 속삭였어. 소파 밑엔 곰인형이 꽉 끼었고, 마침 오늘은 강아지 댕댕이 생일이야!",
        situationChat: "\"강아지 생일인데 곰인형이 끼어버렸네!\" 엄마가 조용히 말했어.", // 첫 등장 종 설명(P13)
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [4, 5], // v2 Q7 단일 위기: A=풍선 날아감(cs4) / B=곰인형 소파 다리 낌(cs5)
        goalResults: [
          "좋아, 강아지 몰래 파티를 준비하자! 쉿, 조용히 움직이자. 풍선 소리가 들리지 않게!",
          "좋아, 곰인형을 구해 주자! 손전등을 찾아와서 어둠 속을 비춰 보자." ],
        // Q5 걸림돌·놀이 (시드 공유, 도구 없음) — 목표로 가는 길목 장애물(미끄러운 마루). 에코는 목표별
        obstaclePlay: {
          bubble: "살금살금 가는데 양말 때문에 마룻바닥이 너무 미끄러워! 쿵 소리가 나면 낮잠 자는 댕댕이가 깨 버릴 거야!",
          bubbleChat: "앗, 양말 때문에 거실이 미끄덩거려! 쿵 소리가 나면 강아지가 깰지도 몰라!",
          question: "미끄러운 거실을 어떻게 걷지?",
          options: [
            { id: "family.ep0.obstacle.a", bookFrag: "양말을 쏙 벗고 맨발로 살금살금 건넜어요", display: "🧦 양말 벗고 맨발로 콩콩!", value: "양말 벗고 맨발로 건너기", result: "양말을 쏙 벗으니 발바닥이 착착! 소리 없이 살금살금 건넜어. 간지러워서 깔깔 웃음이 났어!" },
            { id: "family.ep0.obstacle.b", bookFrag: "뒤꿈치를 콩콩, 펭귄처럼 쫑쫑 건넜어요", display: "🐧 펭귄처럼 뒤꿈치로 쫑쫑!", value: "펭귄처럼 뒤꿈치로 건너기", result: "뒤꿈치를 콩콩! 펭귄처럼 쫑쫑 걸으니 미끄러지지 않았어. 우스워서 깔깔 웃음이 났어!" } ],
          echoes: [
            ["맨발로 살금살금 건넜어. 이제 파티 준비를 시작하자!", "펭귄처럼 쫑쫑 건넜어. 이제 파티 준비를 시작하자!"],
            ["맨발로 살금살금 건너서 소파 앞에 도착했어.", "펭귄처럼 쫑쫑 건너서 소파 앞에 도착했어."] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (id: family.ep0.mid{branch}.{a|b})
        mids: [
          { question: "어? 강아지가 깼나 봐. 이리로 오고 있어! 어떻게 숨기지?", options: [
            { id: "family.ep0.mid0.a", bookFrag: "준비물을 재빨리 상자에 쏙 숨겼어요", display: "🙊 상자 안에 숨기자!", value: "재빨리 상자에 숨기기", result: "재빨리 상자에 쏙 숨기고, 아무렇지 않은 척했어." },
            { id: "family.ep0.mid0.b", bookFrag: "살금살금 소파 뒤로 숨었어요", display: "🛋️ 소파 뒤로 숨자!", value: "소파 뒤로 숨기", result: "살금살금 소파 뒤에 숨어서 숨죽이고 기다렸어." } ] },
          { question: "손이 안 닿아! 어떻게 꺼내지?", options: [
            { id: "family.ep0.mid1.a", bookFrag: "긴 막대를 쭉 뻗어 살살 밀어 보았어요", display: "🧹 막대로 살살 밀자!", value: "막대로 살살 밀기", result: "막대를 쭉 뻗었어. 앗!" },
            { id: "family.ep0.mid1.b", bookFrag: "낚싯대를 살살 내려 걸어 보았어요", display: "🎣 낚싯대로 걸자!", value: "낚싯대로 걸기", result: "낚싯대로 살살 걸었어. 앗!" } ] } ],
        glimpses: [
          "풍선이랑 색종이를 꺼냈어! 그런데 댕댕이 발소리가 저벅저벅 다가와!",
          "소파 밑이 너무 깜깜해! 손전등을 비추니~ 곰인형이 저 끝에 꽉 끼어 있어." ],
        glimpseChat: ["풍선이랑 색종이를 꺼냈어! 풍선을 후 불고 하트를 접자.", "소파 밑을 손전등으로 비추니 곰인형이 저 끝에 꽉 끼어 있어!"],
        climaxes: [
          "\"생일 축하해!!\" 짠~ 다 같이 나타났어! 댕댕이 꼬리가 붕붕 흔들렸어!",
          "\"찾았다!!\" 먼지 폭폭 털어 주니 곰인형이 다시 뽀송뽀송! 꼬옥 안아 줬어." ],
        climaxChat: ["드디어 파티 준비 끝! \"생일 축하해!!\" 짜잔~ 강아지가 기쁜가 봐. 꼬리를 살랑 흔들어!", "\"찾았다!\" 먼지를 톡톡 털고, 곰인형을 꼬옥 안아 줬어!"],
        echoes: [
          "촛불을 후 불어 껐어! 그때 소파 밑에서 곰인형이 쏙 나왔어. \"여기 있었네!\" 반갑게 웃었어.",
          "곰인형을 소파에 앉히니 딱 어울려! 그때 댕댕이가 생일 모자를 쓰고 나타났어. 다 같이 노래를 불러 줬어!" ],
        // [연속성 2026-07-21] A: "꽉 껴서 꼼짝 못 해"(Q3)가 이유 없이 풀림 → 파티 들썩임을 계기로.
        echoChat: ["촛불도 불었어! 그러다 갑자기 강아지가 소파 밑으로 쏙 가더니 곰인형을 물고 나왔어!", "곰인형을 소파에 앉히니 너무 귀여워! 그때 강아지도 생일 모자를 쓰고 나타났어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 밤 인사 (집 이야기라 작별이 아니라 잘 자 인사)
        closing: {
          rest: [
            { question: "곰인형을 어떻게 할까?", options: [
              { id: "family.ep0.rest0.a", display: "🧸 먼지를 폭폭 털어 주자!", value: "곰인형 먼지 털어 주기",
                result: "먼지를 털어 주니 곰인형이 다시 보송보송해졌어." },
              { id: "family.ep0.rest0.b", display: "🎂 파티 자리에 앉혀 주자!", value: "곰인형을 파티 자리에 앉히기",
                result: "의자에 폭! 곰인형도 파티 손님이 됐어." } ] },
            { question: "곰인형이랑 뭘 해 볼까?", options: [
              { id: "family.ep0.rest1.a", display: "🎉 강아지 생일 노래를 부르자!", value: "다 같이 생일 노래 부르기",
                result: "생일 축하합니다~ 온 집에 노래가 울렸어!" },
              { id: "family.ep0.rest1.b", display: "🧸 곰인형 손을 잡고 흔들자!", value: "곰인형 손 잡고 흔들기",
                result: "곰인형 손을 잡으니 살랑살랑! 춤추는 기분이야." } ] },
          ],
          farewell: [
            { question: "곰인형이랑 어떻게 인사할까?", options: [
              { id: "family.ep0.bye0.a", display: "🧸 꼬옥 안고 잘 자라고 하자!", value: "꼬옥 안고 잘 자라고 하기" },
              { id: "family.ep0.bye0.b", display: "🛋️ 소파에 앉혀 두자!", value: "소파에 앉혀 두기" } ] },
            { question: "곰인형이랑 어떻게 인사할까?", options: [
              { id: "family.ep0.bye1.a", display: "🧸 이마를 콩 맞대고 인사하자!", value: "이마를 콩 맞대고 인사하기" },
              { id: "family.ep0.bye1.b", display: "👐 두 손을 마주 잡고 인사하자!", value: "두 손 마주 잡고 인사하기" } ] },
          ],
        },
        farewells: [
          "댕댕이가 꼬리로 하이파이브를 했어! \"내일은 부엌에서 또 놀자~\" 두근두근, 벌써 내일이 기다려져!",
          "곰인형이 폭신한 손을 흔들며 배웅했어. \"내일은 부엌에 놀러 갈까~\" 두근두근, 마음이 설렜어!" ],
        // [북 연동 2026-07-08] 완주 산출물 저작 — 북 세계 규칙(주인공 단독, spec §0). 레지스터: 포근+장난("모험" 금지). 검수: companion-book-family.md
        summaries: [
          "거실 달력에 붙은 빨간 별, 오늘은 댕댕이 생일이었어. {주인공:이는} 몰래 깜짝 파티를 준비하기로 했지. 삐이익 우는 마룻바닥도, 코앞까지 다가온 발소리도 살금살금 넘겼어! 팡파레가 울린 오늘이 그대로 그림책이 됐어.",
          "소파 밑에서 곰인형 발이 삐죽 나와 있었어. {주인공:이는} 그 곰인형을 꺼내 주기로 했지. 삐이익 우는 마룻바닥도, 쏟아진 상자에 캄캄해진 창고도 헤쳐 냈어! 곰인형이 쏙 빠져나온 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["댕댕이 생일을 어떡하지?", "조용조용 생일 파티 작전", "댕댕이의 깜짝 생일 파티"],
          ["곰인형을 꺼낼 수 있을까?", "소파 밑 곰인형을 찾아서", "거실 소파의 곰인형"] ],
        bookIntro: [
          "포근한 거실 소파에 아침 햇살이 내려앉는다. {주인공:이가} 기지개를 켜며 거실로 나온다",
          "포근한 거실 소파에 아침 햇살이 내려앉는다. {주인공:이가} 기지개를 켜며 거실로 나온다" ],
        bookEnding: [
          "생일 파티가 끝난 거실에 웃음소리가 남아 있다. 꼬리 흔드는 댕댕이 곁에서 포근하게 하루를 닫는다",
          "구해 낸 곰인형을 폭 안고, 댕댕이 생일 파티의 여운이 반짝인다. 다 같이 웃던 소리가 꿈속까지 따라온다" ] },
      { // 시드1 (고소한 부엌) — "별 쿠키와 매달린 호랑이 인형" (bi0=별 쿠키 굽기 / bi1=호랑이 인형 구하기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final로 스토리 개정(숨바꼭질 인형찾기 → 쿠키 굽기+호랑이 인형 구출)
        //   + 1위기 구조 이관. 목표쌍은 회전으로 표현 불가(워크북 A=별 쿠키) → GOAL_PAIR_INDEX.family[1]=[4,2].
        sense: "냉장고 위에 호랑이 인형이 대롱대롱 매달려 있어! 선반엔 반짝이는 쿠키 틀도 보여!",
        senseChat: "어? 냉장고 위에 호랑이 인형이 매달려 있어!⏎그리고 선반엔 쿠키 틀도 반짝여!",
        senseQuestion: "뭘 먼저 살펴볼까?",
        approaches: [
          { id: "family.explore.1.a", display: "🐯 호랑이 인형을 보자!", value: "호랑이 인형을 살펴보기",
            bookFrag: "냉장고 위 호랑이 인형을 올려다보았어요",
            result: "호랑이 인형이 대롱대롱 냉장고 위에서 떨어질 것 같아!" },
          { id: "family.explore.1.b", display: "🍪 쿠키 틀을 보자!", value: "쿠키 틀을 살펴보기",
            bookFrag: "선반 위 쿠키 틀을 가만히 들여다보았어요",
            result: "쿠키 틀을 자세히 보니… 반짝반짝 별 모양이야!" } ],
        situation: "호랑이 인형이 떨어질 것만 같아! 도와줘야 할까, 아니면 맛있는 쿠키를 만들어야 할까?",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [6, 7], // v2 Q7 단일 위기: bi0=오븐 타이머 실종(cs6) / bi1=떨어지는 호랑이 인형(cs7)
        goalResults: [
          "좋아, 별 쿠키를 굽자! 고소한 냄새가 솔솔 날 거야!",
          "좋아, 호랑이 인형을 구해 주자!" ],
        // Q5 걸림돌·놀이 — [T8] catch 게임(떠오른 것 톡 잡기)으로 재분배. 밀가루 봉투가 펑 → 밀가루
        // 뭉게구름이 둥실 떠오름 → 톡 잡아 그릇에 담기(폭발하면 위로 뜨는 게 자연스러움).
        obstaclePlay: {
          bubble: "펑! 밀가루 봉투가 터지며 하얀 밀가루 뭉게구름이 부엌 가득 둥실둥실 떠올랐어! 톡 잡아서 그릇에 다시 담자!",
          bubbleChat: "앗, 그런데 부엌에서 펑! 밀가루 봉투가 터졌어! 하얀 가루가 뿌옇게 떠올라!",
          question: "밀가루를 어떻게 치우지?",
          options: [
            { id: "family.ep1.obstacle.a", display: "❄️ 그릇에 담자!", value: "톡톡 잡아 그릇에 담기",
              bookFrag: "둥실 떠오른 밀가루를 톡톡 잡아 그릇에 담았어요",
              result: "톡톡! 떠오른 밀가루를 하나도 안 놓치고 잡았어. 콜록콜록 기침하다 깔깔 웃음이 났어!" },
            { id: "family.ep1.obstacle.b", display: "👻 유령처럼 휘휘 잡자!", value: "유령처럼 휘저어 잡기",
              bookFrag: "유령처럼 팔을 휘휘 저어 떠오른 밀가루를 잡았어요",
              result: "우우~ 유령처럼 팔을 휘저으며 밀가루를 다 잡았어! 다들 까르르 웃었어!" } ],
          echoes: [
            ["톡톡 밀가루를 그릇에 담고, 쿠키 반죽 앞에 도착했어!", "유령처럼 휘휘 밀가루를 잡아 담고, 쿠키 반죽 앞에 도착했어!"],
            ["톡톡 밀가루를 담으며 냉장고 앞에 도착했어!", "유령처럼 휘휘 밀가루를 잡으며 냉장고 앞에 도착했어!"] ] },
        mids: [
          { question: "어디서 찾아야 하지?", options: [
            { id: "family.ep1.mid0.a", display: "🔍 서랍을 뒤져 보자!", value: "서랍을 뒤져 보기",
              bookFrag: "서랍을 드르륵 열어 구석구석 뒤졌어요", result: "서랍을 열어 봐도~ 앗, 없어!" },
            { id: "family.ep1.mid0.b", display: "👂 똑딱 소리를 찾아보자!", value: "똑딱 소리를 찾아보기",
              bookFrag: "귀를 쫑긋 세우고 똑딱 소리를 찾아 들었어요", result: "귀를 쫑긋, 똑딱 소리를 찾아봐도~ 앗, 안 들려!" } ] },
          { question: "어떻게 하지?", options: [
            { id: "family.ep1.mid1.a", display: "🧺 바구니로 받치자!", value: "바구니로 받치기",
              bookFrag: "바구니를 얼른 가져와 아래에 받쳤어요", result: "바구니를 대려고 했지만~" },
            { id: "family.ep1.mid1.b", display: "🤸 의자 딛고 손 뻗자!", value: "의자를 딛고 손을 뻗기",
              bookFrag: "의자를 딛고 올라서서 두 손을 쭉 뻗었어요", result: "의자를 딛고 손을 쭉 뻗으려 했지만~" } ] } ],
        glimpses: [
          "반죽을 별 모양으로 꾹꾹 눌렀어! 그런데 오븐 타이머가 어디로 갔는지 안 보여…",
          "호랑이 인형이 아슬아슬, 자꾸 미끄러져! 곧 떨어질 것 같아…" ],
        glimpseChat: ["반죽을 꾹꾹 눌러서 완성했어! 그런데 오븐 타이머가 안 보여… 큰일이야.", "호랑이 인형이 아슬아슬하게 곧 떨어질 것 같아."],
        climaxes: [
          "오븐 문을 여니~ 별 쿠키가 노릇노릇, 반짝반짝! 고소한 냄새가 온 집 안에 솔솔 퍼졌어!",
          "먼지를 툭툭 털어 주고 호랑이 인형을 꼬옥 안아 줬어! 이제 떨어질 걱정 없는 폭신한 의자 위에 사뿐 앉혀 주니 호랑이 인형이 방긋 웃는 것 같았어!" ],
        climaxChat: ["오븐을 여니~ 별 쿠키가 노릇노릇하게 구워졌어! 맛있는 냄새가 솔솔 퍼져 나가!", "호랑이 인형을 꼭 안아 폭신한 의자에 앉혀 줬어!"],
        echoes: [
          "쿠키에 별 설탕을 콕콕 뿌렸어! 그때 냉장고 위 호랑이 인형이 쏙 미끄러져 내려왔지 뭐야. \"너도 쿠키가 궁금했구나!\" 반갑게 안아 줬어.",
          "호랑이 인형에게 고소한 냄새를 살짝 맡게 해 줬어! 그때 오븐에서 딩동~ 몰래 구워지던 별 쿠키가 접시에 한가득 나왔어!" ],
        // [연속성 2026-07-21] B: 구출 경로엔 쿠키 굽는 장면이 없는데 Q9 질문이 "완성된 별 쿠키"를 선언 — 굽는 비트를 여기서 보여준다(Q3 아빠 제안 회수).
        // [미선택 목표 드롭 2026-07-21] B(인형 구출 선택)엔 쿠키 굽기를 넣지 않는다 — 별개 행위라 강제형.
        //   Q9를 구한 인형 중심으로. 책 p18은 echoes[bi]로 쿠키를 따로 되갚음(companionBook.ts:210, 이원 구조).
        echoChat: ["쿠키에 별 설탕을 콕콕 뿌렸어!", "호랑이 인형이 이제야 편안하게 앉아 있어."],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 밤 인사 (집 이야기라 작별이 아니라 잘 자 인사)
        closing: {
          rest: [
            { question: "노릇노릇한 별 쿠키로 뭘 해 볼까?", options: [
              { id: "family.ep1.rest0.a", display: "👃 냄새를 맡아 보자!", value: "별 쿠키 냄새 맡아 보기",
                result: "킁킁! 고소한 냄새가 코끝에 가득해." },
              { id: "family.ep1.rest0.b", display: "🍪 한 입 베어 물자!", value: "별 쿠키 한 입 베어 물기",
                result: "아삭! 입안에서 달콤한 별맛이 퍼졌어." } ] },
            { question: "호랑이 인형한테 뭘 해 줄까?", options: [
              { id: "family.ep1.rest1.a", display: "🧸 포근한 담요를 덮어 주자!", value: "포근한 담요 덮어 주기",
                result: "폭! 담요를 덮어 주니 호랑이 인형이 솔솔 잠드는 것 같아." },
              { id: "family.ep1.rest1.b", display: "👀 어디 안 다쳤는지 살펴보자!", value: "다친 데 없나 살펴보기",
                result: "요리조리 살펴보니 어디도 안 다쳤어. 후유, 다행이야." } ] },
          ],
          farewell: [
            { question: "아빠가 호랑이 인형도 안전한 곳에 내려 줬어! 어떻게 인사할까?", options: [
              { id: "family.ep1.bye0.a", display: "🍪 쿠키를 자랑하자!", value: "쿠키 자랑하기" },
              { id: "family.ep1.bye0.b", display: "🤗 품에 안고 잘 자라고 하자!", value: "품에 안고 잘 자라고 하기" } ] },
            { question: "호랑이 인형에게 어떻게 인사할까?", options: [
              { id: "family.ep1.bye1.a", display: "🐯 앞발을 흔들어 주자!", value: "앞발 살랑살랑 흔들어 주기" },
              { id: "family.ep1.bye1.b", display: "👋 잘 자라고 손을 흔들자!", value: "잘 자라고 손 흔들기" } ] },
          ],
        },
        farewells: [
          "쿠키 하나를 예쁘게 포장했어. \"이건 마당에 계신 할머니께 갖다드릴까~\" 두근두근, 벌써 내일이 기다려져!",
          "호랑이 인형이 손을 흔들며 \"다음엔 마당에도 놀러 가고 싶어~\" 하고 말했어. 두근두근, 마음이 설렜어!" ],
        summaries: [
          "부엌 선반에서 별 모양 쿠키 틀을 찾았어. {주인공:이는} 별 쿠키를 굽기로 했지. 밀가루로 미끄러운 발판도, 새까맣게 타 가던 쿠키 가장자리도 끝내 헤쳐 냈어! 별 쿠키를 나눠 먹은 오늘이 그대로 그림책이 됐어.",
          "냉장고 위에 호랑이 인형이 대롱대롱 매달려 있었어. {주인공:이는} 그 인형을 받아 주기로 했지. 밀가루로 미끄러운 발판도, 기우뚱 미끄러진 순간도 끝내 붙잡았어! 인형을 폭 안은 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["별 쿠키는 잘 구워질까?", "달콤한 쿠키 작전", "고소한 부엌의 별 쿠키"],
          ["매달린 인형을 구할 수 있을까?", "냉장고 위 호랑이 인형", "조심조심 인형 구출 작전"] ],
        bookIntro: [
          "고소한 부엌에서 맛있는 냄새가 솔솔 난다. {주인공:이가} 콧노래를 부르며 부엌으로 들어선다",
          "고소한 부엌에서 맛있는 냄새가 솔솔 난다. {주인공:이가} 콧노래를 부르며 부엌으로 들어선다" ],
        bookEnding: [
          "노릇노릇 구워진 별 쿠키가 접시에 소복하다. 달콤한 냄새를 품고 포근하게 하루를 닫는다",
          "무사히 구해 낸 호랑이 인형을 폭 안고, 부엌엔 달콤한 쿠키 냄새가 남아 있다. 조용히 하루를 닫는다" ] },
      { // 시드2 (마당 그네) — "뒤집힌 무당벌레와 옆집 간식 배달" (bi0=무당벌레 구하기 / bi1=간식 배달)
        // [골든템플릿 v2 2026-07-14] 워크북 v1.6-final로 스토리 개정(나무 위 호랑이 인형 → 무당벌레)
        //   + 1위기 구조 이관. 목표쌍 = GOAL_PAIR_INDEX.family[2]=[5,3] (회전으로는 안 나오는 조합).
        sense: "어? 무당벌레가 잎사귀 위에서 버둥버둥 몸부림쳐! 저쪽에선 할머니가 부르는 소리도 들려.",
        senseChat: "어? 무당벌레가 잎 위에서 몸부림치고 있어.⏎그런데 저기선 할머니가 옆집에 드릴 간식을 준비하고 계셔!",
        senseQuestion: "무엇을 먼저 살펴볼까?",
        approaches: [
          { id: "family.explore.2.a", display: "🐞 무당벌레를 살펴보자!", value: "무당벌레를 살펴보기",
            bookFrag: "잎을 가만히 들여다보았지요",
            result: "무당벌레가 뒤집힌 채 낑낑, 다시 일어나려고 버둥거려!" },
          { id: "family.explore.2.b", display: "👵 할머니께 가 보자!", value: "할머니께 가 보기",
            bookFrag: "할머니 쪽으로 쪼르르 달려갔어요",
            result: "할머니가 간식을 들고 있는데, 조금 무거워 보여!" } ],
        situation: "\"옆집에 간식 좀 갖다드릴래?\" 할머니가 웃으며 물으셨어. 그런데 잎사귀 위 무당벌레도 도움이 필요해!",
        situationChat: "무당벌레도, 할머니도 도움이 필요한 것 같아!",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [8, 9], // v2 Q7 단일 위기: bi0=개미 떼(cs8) / bi1=옆집 개 바둑이(cs9)
        goalResults: [
          "좋아, 무당벌레를 도와주자!",
          "좋아, 옆집에 간식을 배달하자! 바구니를 챙기자!" ],
        // Q5 걸림돌·놀이 — ⚠️ 워크북은 "물방울 샤워, 한 번 더 할까"(샛길) → 물줄기를 '지나가야 할 길목'으로 재프레임.
        obstaclePlay: {
          bubble: "촤아! 스프링클러가 물을 뿜기 시작했어! 물줄기가 텃밭 길을 가로막아서 지나갈 수가 없어!",
          bubbleChat: "앗, 그런데 물뿌리개에서 촤아~ 물이 쏟아져 길을 지나갈 수가 없어!",
          question: "어떻게 하지?",
          options: [
            { id: "family.ep2.obstacle.a", display: "💦 첨벙첨벙 뛰어가자!", value: "물방울을 맞으며 뛰어가기",
              bookFrag: "물방울을 맞으며 첨벙첨벙 뛰어갔어요",
              result: "첨벙첨벙! 물방울을 맞으며 뛰어갔어. 온몸이 촉촉, 깔깔 웃음이 났어!" },
            { id: "family.ep2.obstacle.b", display: "🌈 무지개 사이로 빠져나가자!", value: "무지개 사이로 빠져나가기",
              bookFrag: "무지개가 뜬 물줄기 사이로 쏙 빠져나갔어요",
              result: "쏙! 무지개가 뜬 물줄기 사이로 빠져나갔어. 알록달록 반짝, 깔깔 웃음이 났어!" } ],
          echoes: [
            ["첨벙첨벙! 물줄기를 지나 잎사귀 앞에 도착했어!", "무지개 사이로 쏙 빠져나와 잎사귀 앞에 도착했어!"],
            ["첨벙첨벙 물줄기를 지나 바구니를 챙겼어!", "무지개 사이로 쏙 빠져나와 바구니를 챙겼어!"] ] },
        mids: [
          { question: "어떻게 해야 하지?", options: [
            { id: "family.ep2.mid0.a", display: "🍃 잎을 잡아 주자!", value: "잎사귀를 살살 잡아 주기",
              bookFrag: "잎사귀를 살살 잡아 흔들림을 멈춰 주었어요", result: "잎을 살살 잡으니 흔들림이 멈췄어." },
            { id: "family.ep2.mid0.b", display: "🐾 바람이 멈출 때까지 기다리자!", value: "바람이 멈출 때까지 기다리기",
              bookFrag: "바람이 멈출 때까지 가만히 기다렸어요", result: "바람이 잦아들자 잎사귀도 가만히 멈췄어." } ] },
          // ⚠️ 워크북 카드B가 "할머니 목말"이라 조력자를 못박았다(불변식 D 위반) → 유형 중립으로.
          // 🔴 **그 수정은 절반이었다**(2026-08-30). 조력자 «이름»만 지우고 «몸 조건»은 남겼다 —
          //    목말은 태워 줄 몸이 있어야 성립한다. 이 시드 조력자는 **강아지 또는 할머니**이고
          //    전진 카드는 조력자 게이팅이 **없다**(해법과 달리 `solutionsForHelper` 같은 짝이 없다).
          //    강아지 차례엔 아이가 개 목말을 타고, 할머니 차례엔 접시를 든 아이를 어깨에 태운다.
          //    → 카드 둘 다 **아이 혼자 하는 동작**으로. 불변식 D는 «이름»이 아니라 «몸»에 걸린다.
          { question: "초인종을 어떻게 누르지?", options: [
            { id: "family.ep2.mid1.a", display: "🪜 발판을 딛고 올라가자!", value: "발판을 딛고 서기",
              bookFrag: "발판을 딛고 까치발을 세웠어요", result: "발판 위에 올라가 손을 쭉 뻗어 보는데~" },
            { id: "family.ep2.mid1.b", display: "🦘 폴짝 뛰어서 눌러 보자!", value: "폴짝 뛰어올라 누르기",
              bookFrag: "폴짝 뛰어올라 손을 쭉 뻗었어요", result: "폴짝 뛰어올라 초인종에 손을 쭉 뻗는데~" } ] } ],
        glimpses: [
          "무당벌레를 찾았어! 그런데 잎사귀가 자꾸 흔들려서 다가가기 힘들어.",
          "바구니를 들고 옆집에 도착했어! 그런데 대문이 너무 높아서 초인종에 손이 안 닿아!" ],
        glimpseChat: ["무당벌레를 찾았어! 그런데 잎사귀가 자꾸 흔들려서 무당벌레가 떨어질 것 같아!", "옆집에 도착했어. 그런데 대문이 높아서 초인종에 손이 안 닿아!"],
        climaxes: [
          "손가락으로 무당벌레를 살짝 뒤집어 줬어! 파닥파닥, 날개를 활짝 펴더니 훨훨 날아올랐어! 마당 가득 반짝 점무늬가 춤을 췄어!",
          "끼익~ 대문이 열리고 옆집 할아버지가 나오셨어! \"고맙구나~\" 간식 바구니를 받아 들고 활짝 웃으셨어!" ],
        climaxChat: ["무당벌레를 살짝 뒤집어 주니 훨훨 날아올랐어!", "끼익~ 대문이 열리고 옆집 할아버지께 간식을 드리니 \"고맙구나~\" 하며 활짝 웃으셨어!"],
        echoes: [
          "무당벌레가 고맙다고 반짝 점무늬를 보여 줬어! 그때 텃밭 옆에 빈 바구니가 놓여 있었어. 옆집 간식 배달도 어느새 끝나 있었지 뭐야!",
          "할아버지가 답례로 사탕을 쥐여 주셨어! 돌아오는 길, 아까 그 무당벌레도 훨훨 날아올라 배웅해 줬어." ],
        // [미선택 목표 드롭 2026-07-21 · P18] 두 경로 모두 반대 목표를 챗에서 드롭(별개 과제·별개 동선).
        //   A(무당벌레 선택): 간식배달 언급 X. B(배달 선택): 무당벌레 언급 X(사용자 확정 — 엄격 대칭).
        //   책 echoes는 교차회수 유지(ADR-0010 이원).
        echoChat: ["무당벌레가 엉덩이를 흔들며 인사했어!", "할아버지가 사탕을 쥐여 주셨어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 밤 인사 (집 이야기라 작별이 아니라 잘 자 인사)
        closing: {
          rest: [
            { question: "무당벌레와 뭘 할까?", options: [
              { id: "family.ep2.rest0.a", display: "👀 어디로 가는지 바라보자!", value: "무당벌레 눈으로 따라가기",
                result: "무당벌레가 훨훨~ 담장 너머로 날아가고 있어." },
              { id: "family.ep2.rest0.b", display: "👐 손을 뻗어 앉혀 보자!", value: "손 뻗어 무당벌레 앉혀 보기",
                result: "무당벌레가 손등에 앉았어! 편안한가 봐." } ] },
            { question: "사탕을 어떻게 할까?", options: [
              { id: "family.ep2.rest1.a", display: "🍬 주머니에 쏙 넣어 두자!", value: "사탕 주머니에 넣기",
                result: "주머니에 쏙! 달콤한 냄새가 솔솔 나." },
              { id: "family.ep2.rest1.b", display: "😋 지금 바로 입에 넣자!", value: "사탕 바로 입에 넣기",
                result: "쏙! 입안이 새콤달콤해졌어." } ] },
          ],
          farewell: [
            { question: "무당벌레한테 어떻게 인사할까?", options: [
              { id: "family.ep2.bye0.a", display: "🐞 또 놀러 오라고 말해 주자!", value: "또 놀러 오라고 말하기" },
              { id: "family.ep2.bye0.b", display: "👋 잘 가라고 크게 손 흔들자!", value: "잘 가라고 크게 손 흔들기" } ] },
            { question: "할아버지한테 어떻게 인사할까?", options: [
              { id: "family.ep2.bye1.a", display: "🙇 허리를 굽혀 꾸벅 인사하자!", value: "허리 굽혀 꾸벅 인사하기" },
              { id: "family.ep2.bye1.b", display: "👋 대문 앞에서 손을 흔들자!", value: "대문 앞에서 손 흔들기" } ] },
          ],
        },
        farewells: [
          "무당벌레가 침대 방 창문 쪽으로 훨훨 날아갔어! \"저기서 또 만나~\" 두근두근, 마음이 설렜어!",
          "사탕 봉지에 폭신한 그림이 그려져 있었어! \"포근한 침대에서 만나자~\" 두근두근, 마음이 설렜어!" ],
        summaries: [
          "마당 잎사귀에서 무당벌레가 뒤집힌 채 버둥거렸어. {주인공:이는} 그 무당벌레를 도와주기로 했지. 푹푹 꺼지는 텃밭 흙도, 잎 끝으로 밀어낸 바람도 헤쳐 냈어! 무당벌레가 훨훨 난 오늘이 그대로 그림책이 됐어.",
          "할머니가 따끈따끈한 간식을 만들어 주셨어. {주인공:이는} 그 간식을 배달하기로 했지. 푹푹 꺼지는 텃밭 흙도, 접시를 들썩인 바람도 조심조심 건넜어! 옆집에 무사히 전한 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["무당벌레를 다시 날게 할 수 있을까?", "잎사귀 위 무당벌레", "날지 못하는 무당벌레를 도와줘!"],
          ["간식을 무사히 전할 수 있을까?", "달려가는 간식 배달부", "마당 너머 간식 배달"] ],
        bookIntro: [
          "마당 그네가 바람에 살랑살랑 흔들린다. {주인공:이가} 마당으로 폴짝 나온다",
          "마당 그네가 바람에 살랑살랑 흔들린다. {주인공:이가} 마당으로 폴짝 나온다" ],
        bookEnding: [
          "훨훨 날아간 무당벌레가 저녁 하늘에 반짝 점무늬를 남긴다. 마당에 노을이 내려앉을 때 포근하게 하루를 닫는다",
          "고맙다던 인사가 마음에 오래 남는다. 손에 쥔 사탕과 함께, 마당의 노을 속에서 하루를 닫는다" ] },
      { // 시드3 (포근한 침대) — "베개 밑 별 조각과 창밖의 별" (bi0=별님에게 소원 빌기 / bi1=별 조각 비밀 찾기)
        // [골든템플릿 v2 2026-07-14] 워크북 v1.6-final로 스토리 개정(아빠 힘내세요 작전 → 잠자리 별 이야기)
        //   + 1위기 구조 이관. 목표쌍 = GOAL_PAIR_INDEX.family[3]=[6,7].
        // ⚠️ 마스코트 heroName이 "별이"라 소재 '별'과 이름이 충돌한다 → 리터럴 "별이" 금지.
        //    항상 "별님"·"별 하나가"·"별빛이"·"별들이"·"별 조각이"로 쓴다 (워크북 Q10 "별이 속삭였어"가 이 함정이었다).
        sense: "어? 베개 밑에서 뭔가 반짝 빛나! 창밖엔 별들이 유난히 초롱초롱해.",
        senseChat: "어? 베개 밑에 별 조각이 있어!⏎그리고 창밖에도 별들이 초롱초롱 빛나고 있어!",
        farewellSignalChat: "창밖 별들은 아까보다 더 초롱초롱해졌어… 우리도 잘 시간인가 봐.",
        senseQuestion: "뭘 먼저 살펴볼까?",
        approaches: [
          { id: "family.explore.3.a", display: "🔍 베개 밑을 보자!", value: "베개 밑을 살펴보기",
            bookFrag: "베개를 살짝 들추고 그 밑을 들여다보았어요",
            result: "베개를 살짝 들춰 보니, 별 조각에서 반짝 빛이 새어 나오고 있어!" },
          { id: "family.explore.3.b", display: "✨ 창밖을 보자!", value: "창밖 별을 올려다보기",
            bookFrag: "창가로 다가가 밤하늘을 올려다보았어요",
            result: "창밖을 올려다보니, 가장 밝은 별이 반짝이며 우리를 보고 있어!" } ],
        situation: "\"별님에게 소원 빌어 볼까?\" 할머니가 속삭이셨어. 그런데 베개 밑 별 조각도 뭔가 말하고 싶은 표정이야!",
        situationChat: "별 조각에는 비밀이 숨겨져 있는 것 같아. 할머니는 \"창밖 별님에게 소원을 빌어 볼까?\" 하고 살며시 속삭이셨어.", // 위치 한정어 유지(P10)
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [10, 11], // v2 Q7 단일 위기: bi0=구름이 별을 가림(cs10) / bi1=글씨가 흐릿·졸음(cs11)
        goalResults: [
          "좋아, 별님에게 소원을 빌자! 창문을 열고 \"부모님이 건강하게 해 주세요\" 하고 외치자.",
          "좋아, 별 조각을 살펴보자! 자세히 보니 아주 작은 글씨가 보여!" ],
        // Q5 걸림돌·놀이 — ⚠️ 워크북은 "베개 싸움, 한 판 더 할까"(샛길) → 깃털 눈보라를 '헤쳐 가야 할 길목'으로 재프레임.
        obstaclePlay: {
          bubble: "퍽퍽! 베개가 터지며 깃털이 눈처럼 흩날렸어! 방 안이 온통 깃털 눈보라라 앞이 하나도 안 보여!",
          bubbleChat: "앗! 그때 베개가 터져서 방 안이 깃털로 가득 찼어! 앞이 잘 안 보여! 큰일이야!",
          question: "어떻게 하지?",
          // [§11.2 재저작 2026-07-22, ST-B 배정표 A.2] 옛 B "이불 돌돌 말고"는 게임(깃털 탭)과
          // 모순이라 깃털 동사로 재저작 — A=후 불기 / B=살살 쓸어내기. 둘 다 깃털 만지기.
          options: [
            { id: "family.ep3.obstacle.a", display: "🪶 깃털을 후 불자!", value: "깃털을 후 불며 지나가기",
              bookFrag: "깃털을 후우 불어 헤치며 나아갔어요",
              result: "후우~! 깃털을 불어 헤치며 나아갔어. 깔깔 웃음이 멈추지 않았어!" },
            { id: "family.ep3.obstacle.b", display: "🖐️ 깃털을 톡톡 날리자!", value: "깃털을 톡톡 날리며 지나가기",
              bookFrag: "깃털을 톡톡 건드려 날리며 나아갔어요",
              result: "톡톡! 깃털을 건드리니 사뿐사뿐 날아올랐어. 깔깔 웃음이 멈추지 않았어!" } ],
          echoes: [
            ["깃털을 후 불어 헤치고 창가에 도착했어!", "깃털을 톡톡 날리고 창가에 도착했어!"],
            ["깃털을 후 불어 헤치고 별 조각 앞에 앉았어!", "깃털을 톡톡 날리고 별 조각 앞에 앉았어!"] ] },
        mids: [
          { question: "숨은 별을 어떻게 나오게 하지?", options: [
            { id: "family.ep3.mid0.a", display: "💨 구름에게 부탁하자!", value: "구름에게 부탁하기",
              bookFrag: "구름에게 후우 부탁해 보았어요", result: "\"구름아 비켜 줄래?\" 하고 말해 보는데~" },
            { id: "family.ep3.mid0.b", display: "🎵 별 노래를 불러 주자!", value: "별 노래를 불러 주기",
              bookFrag: "반짝반짝 별 노래를 불러 주었어요", result: "반짝반짝~ 별 노래를 불러 보는데~" } ] },
          { question: "어떻게 글씨를 읽을까?", options: [
            { id: "family.ep3.mid1.a", display: "🔍 돋보기로 자세히 보자!", value: "돋보기로 자세히 보기",
              bookFrag: "돋보기를 대고 글씨를 자세히 들여다보았어요", result: "돋보기로 보니 글씨가 조금 더 커졌지만 여전히 안 보여." },
            { id: "family.ep3.mid1.b", display: "💡 손전등을 비추자!", value: "손전등을 비추어 보기",
              bookFrag: "손전등을 반짝 비추어 보았어요", result: "손전등을 반짝 비추니 글씨가 조금 더 환해졌지만 여전히 안 보여." } ] } ],
        glimpses: [
          "창가에 앉아 하늘을 올려다봤어. 그런데 제일 밝은 별 하나가 구름 뒤에 쏙 숨어 버렸어!",
          "별 조각을 자세히 보니 작은 글씨가 적혀 있어! 그런데 너무 작아서 잘 안 보여." ],
        glimpseChat: ["하늘을 올려다봤어. 그런데 제일 밝은 별이 구름 뒤에 쏙 숨어 버렸어!", "별 조각에 작은 글씨가 적혀 있어! 그런데 너무 작아서 잘 안 보여…"],
        climaxes: [
          "별빛이 이불 위로 환하게 쏟아졌어! {주인공:이는} 두 손을 모으고 마음속 소원을 가만히 빌었어. \"소원을 들었단다~\" 별님이 살며시 속삭이며 한 번 더 반짝였어!",
          "마지막 글자를 읽는 순간, 별 조각이 환하게 빛났어! \"사랑하는 아이에게, 좋은 꿈 꾸렴~\" 별에서 온 편지였지 뭐야! 마음이 몽글몽글 따뜻해졌어." ],
        climaxChat: ["별빛이 이불 위로 쏟아졌어! 두 손 모으고 소원을 빌자 \"소원을 들었단다~\" 별님이 속삭여 줬어.", "마지막 글자를 읽는 순간, 별 조각이 환하게 반짝였어! \"좋은 꿈 꾸렴~\" 별님이 남긴 편지였어!"],
        echoes: [
          "별빛이 이불 위로 살짝 내려앉았어! 그때 베개 밑 별 조각도 덩달아 은은히 빛났어. 무슨 비밀이 적혀 있는 걸까?",
          "별 조각을 창가에 살짝 올려 뒀어. 그러자 창밖 별들이 다 같이 반짝반짝 화답했어! 빌지 않은 소원까지 들어준 것만 같았어." ],
        echoChat: ["베개 밑 별 조각도 함께 반짝반짝 빛났어.", "별 조각을 창가에 올려 두었더니, 창밖 별들도 반짝반짝 빛났어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 밤 인사 (집 이야기라 작별이 아니라 잘 자 인사)
        closing: {
          rest: [
            { question: "별 조각을 어떻게 간직할까?", options: [
              { id: "family.ep3.rest0.a", display: "✨ 손에 쥐고 가만히 있어 보자!", value: "별 조각 손에 쥐고 있어 보기",
                result: "별 조각이 손안에서 포근하게 반짝였어." },
              { id: "family.ep3.rest0.b", display: "👀 무슨 글자가 있나 살펴보자!", value: "별 조각 글자 살펴보기",
                result: "\"넌 할 수 있어!\"라는 글씨가 반짝이고 있어." } ] },
            { question: "별 조각이랑 뭘 해 볼까?", options: [
              { id: "family.ep3.rest1.a", display: "👀 창밖 별을 함께 바라보자!", value: "창밖 별들이랑 나란히 보기",
                result: "창밖 별과 함께 보니, 별 조각이 더욱 은은하게 빛났어!" },
              { id: "family.ep3.rest1.b", display: "✨ 손으로 살살 닦아 주자!", value: "별 조각 살살 닦아 주기",
                result: "쓱쓱 닦아 주니, 별 조각이 더 맑은 빛을 냈어." } ] },
          ],
          farewell: [
            { question: "별님한테 어떻게 인사할까?", options: [
              { id: "family.ep3.bye0.a", display: "🌟 창밖으로 손 흔들자!", value: "창밖 별님한테 손 흔들기" },
              { id: "family.ep3.bye0.b", display: "😴 눈 감고 잘 자라고 속삭이자!", value: "눈 감고 잘 자라고 속삭이기" } ] },
            { question: "별 조각한테 어떻게 밤 인사할까?", options: [
              { id: "family.ep3.bye1.a", display: "🌙 창밖 별들과 함께 손을 흔들자!", value: "창밖 별들한테도 손 흔들기" },
              { id: "family.ep3.bye1.b", display: "🛏️ 이불을 폭 덮고 누워 인사하자!", value: "이불 덮고 누워 인사하기" } ] },
          ],
        },
        farewells: [
          "별님이 속삭였어. \"내일은 거실에서 또 만나자~\" 두근두근, 스르르 잠이 밀려왔어.",
          "별빛이 속삭였어. \"내일은 거실에서 만나자~\" 두근두근, 스르르 잠이 밀려왔어." ],
        summaries: [
          "포근한 침대에 누웠는데 창밖 별들이 유난히 초롱초롱했어. {주인공:이는} 별님에게 소원을 빌기로 했지. 자꾸 엉키는 이불도, 별을 지운 눈보라도 끝내 헤쳐 냈어! 소원을 속삭인 오늘이 그대로 그림책이 됐어.",
          "포근한 침대 베개 밑에서 작은 조각이 반짝 빛났어. {주인공:이는} 그 조각의 비밀을 찾아보기로 했지. 자꾸 엉키는 이불도, 창틀에서 미끄러진 순간도 끝내 붙잡았어! 별에서 온 조각을 알아본 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["별님은 소원을 들어줄까?", "창밖에서 제일 큰 별", "포근한 침대에서 소원 빌기"],
          ["별 조각의 비밀은 뭘까?", "베개 밑 반짝이는 별 조각", "반짝 조각의 특별한 비밀"] ],
        bookIntro: [
          "포근한 침대 방에 저녁빛이 은은하게 스며든다. {주인공:이가} 잠옷 차림으로 침대에 폴짝 올라앉는다",
          "포근한 침대 방에 저녁빛이 은은하게 스며든다. {주인공:이가} 잠옷 차림으로 침대에 폴짝 올라앉는다" ],
        bookEnding: [
          "소원을 들은 별빛이 이불 위에 은은하게 머문다. 창가에 놓인 별 조각과 함께 스르르 잠드는 밤이다",
          "별에서 온 편지를 가슴에 품고 눈을 감는다. 창밖 별들이 다 같이 반짝이며 배웅하는 밤이다" ] },
    ],
    goals: [
      // [uncast 승격 2026-07-30] 파티 주인공 강아지 댕댕이가 cast에 없어 그림 누락/드리프트(프로즈 8페이지 등장).
      //   trait 신규 — 접힌 귀 금지(책 접힌 귀 0 목표), 인형 helpee와 달리 살아 있는 눈 유지.
      { id: "family.goal.0", helpee: { name: "댕댕이", trait: "복슬복슬 연갈색 강아지 — 쫑긋 세운 귀, 하얀 가슴털과 발, 까만 동그란 코, 동그랗게 말린 꼬리, 크고 동그란 눈", pages: [4, 5, 7, 8, 10, 15, 16, 20],
          // 서프라이즈형 서사 — 구출형 프리셋(sad→relieved) 대신 프로즈 상태 그대로: 모름→낮잠→다가옴→깜짝기쁨
          expressions: { 4: "relaxed, unaware", 5: "relaxed, unaware", 7: "unaware, wandering nearby", 8: "sound asleep", 10: "curious, sniffing around", 15: "curious, padding closer", 16: "surprised then overjoyed, tail wagging", 20: "playful and happy" } }, label: "깜짝 파티", qFrag: "몰래 깜짝 파티를 열까", display: "🎉 강아지 생일 파티를 열자!", value: "가족 몰래 깜짝 파티를 열기",
        result: "좋아, 깜짝 파티를 준비하자! 두근두근, 벌써 신난다!" },
      // [trait 정화 2026-07-18] adventure.goal.1 주석 참조 — trait은 초상 전용이라 정체만 쓴다.
      //   인형 helpee는 눈을 "까만 단추"로 고정한다(봉제 인형의 정체 표지 — 살아 있는 눈으로 그려지면 종이 흔들린다).
      { id: "family.goal.1", helpee: { name: "곰인형", trait: "폭신한 갈색 곰인형 — 둥근 귀, 크림색 주둥이와 발바닥, 목에 빨간 리본, 까만 단추 눈" }, label: "곰인형 구하기", qFrag: "곰인형을 구해 줄까", display: "🧸 곰인형을 구해 주자!", value: "곰인형을 구해 주기",
        result: "좋아, 곰인형을 구해 주자! 조금만 기다려, 곰인형아!" },
      { id: "family.goal.2", helpee: { name: "호랑이 인형", trait: "줄무늬 호랑이 인형 — 주황 바탕에 까만 줄무늬, 크림색 배와 볼, 통통한 몸, 까만 단추 눈" }, label: "호랑이 인형 구출", qFrag: "호랑이 인형을 구해 줄까", display: "🐯 호랑이 인형을 구하자!", value: "높은 곳에 갇힌 호랑이 인형을 구하기",
        result: "좋아, 호랑이 인형을 구하러 가자! 조금만 기다려, 호랑이야!" },
      // [교차목표 정리 2026-08-05] 간식 배달 책에서 무당벌레(= 안 고른 목표 "무당벌레 구하기"의 인물)를
      //   걷어냈으므로 helpee도 내린다. 산문에 없는 인물을 cast에 남기면 그림에 유령이 등장한다.
      //   같은 사정 = adventure.goal.0/2/3/5. 무당벌레가 목표인 family.goal.2는 그대로 둔다.
      { id: "family.goal.3", label: "간식 배달", qFrag: "맛있는 간식을 배달할까", display: "🍪 간식을 배달하자!", value: "가족에게 맛있는 간식을 배달하기",
        result: "좋아, 간식 배달 출동! 냠냠, 생각만 해도 맛있다!" },
      // [골든템플릿 v2 2026-07-13] 시드1·2 전용 목표 — 회전으로는 안 나오는 조합이라 GOAL_PAIR_INDEX로 지정.
      { id: "family.goal.4", label: "별 쿠키 굽기", qFrag: "별 모양 쿠키를 구워 볼까", display: "🍪 별 쿠키를 굽자!", value: "별 모양 쿠키를 굽기",
        result: "좋아, 별 쿠키를 굽자! 고소한 냄새가 솔솔 날 거야!" },
      //   ⚠️ 육안 검수 실측: 다리를 안 쓰면 몸통만으로 굳는다. 이 helpee의 장면이 "뒤집혀 버둥거리는" 것이라 다리가 정체에 필요.
      { id: "family.goal.5", helpee: { name: "무당벌레", trait: "빨간 등껍질에 까만 점 일곱 개인 무당벌레 — 까만 머리와 짧은 더듬이, 여섯 개의 짧은 다리, 반들반들 둥근 등, 크고 동그란 눈" }, label: "무당벌레 구하기", qFrag: "뒤집힌 무당벌레를 도와줄까", display: "🐞 무당벌레를 구해 주자!", value: "뒤집힌 무당벌레를 구해 주기",
        result: "좋아, 무당벌레를 도와주자! 조금만 기다려, 무당벌레야!" },
      // ⚠️ 마스코트가 "별이"라 라벨·문구에 리터럴 "별이" 금지 (별님·별 하나·별 조각으로).
      { id: "family.goal.6", label: "별님 소원 빌기", qFrag: "별님에게 소원을 빌어 볼까", display: "✨ 별님에게 소원을 빌자!", value: "별님에게 소원을 빌기",
        result: "좋아, 별님에게 소원을 빌자! 창문을 열고 기다려 보자!" },
      { id: "family.goal.7", label: "별 조각 비밀 찾기", qFrag: "별 조각의 비밀을 찾아볼까", display: "⭐ 별 조각을 살펴보자!", value: "별 조각의 비밀을 찾아보기",
        result: "좋아, 별 조각의 비밀을 찾아보자! 무슨 이야기일까?" },
    ],
    helpers: [
      { id: "family.helper.0", art: "어른 체구 — 단정한 단발, 편안한 홈웨어에 앞치마", humanForm: "kin", label: "엄마", introFrag: "엄마가 빼꼼 고개를 내밀었어", qFrag: "엄마랑 손잡고 같이 할까", display: "👩 엄마랑 같이 하자!", value: "다정한 엄마랑 함께 하기",
        result: "엄마가 우리 머리를 쓰다듬어 줬어." },
      { id: "family.helper.1", art: "어른 체구 — 짧은 머리, 편안한 셔츠와 바지", humanForm: "kin", label: "아빠", introFrag: "아빠가 성큼성큼 다가왔어", qFrag: "아빠 목말을 타고 같이 할까", display: "👨 아빠랑 같이 하자!", value: "든든한 아빠랑 함께 하기",
        result: "아빠가 우리 머리를 쓰다듬어 줬어." },
      { id: "family.helper.2", art: "크림색 짧은 털 강아지 — 갈색 늘어진 귀, 통통한 몸, 빨간 목줄", label: "강아지", introFrag: "강아지가 꼬리를 살랑살랑 흔들며 달려왔어", qFrag: "강아지랑 같이 갈까", display: "🐶 강아지랑 같이 하자!", value: "귀여운 강아지랑 함께 하기",
        result: "강아지가 신나서 빙글빙글 돌아!" },
      { id: "family.helper.3", art: "어른 체구 — 은발을 뒤로 묶고, 포근한 가디건, 동그란 안경", humanForm: "kin", label: "할머니", introFrag: "할머니가 방긋 웃으며 오셨어", qFrag: "할머니랑 도란도란 같이 할까", display: "👵 할머니랑 같이 하자!", value: "포근한 할머니랑 함께 하기",
        result: "할머니가 우리 손을 꼭 잡아 주셨어." },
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
          { id: "family.cs1.s1", display: "🛋️ 폭신한 쿠션으로 받치자!", value: "폭신한 쿠션으로 살짝 받치기", item: "폭신 쿠션",
            result: "쿠션을 받쳐 주니까 폭신! 탑이 살살 기대어 멈췄어!" } ] },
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
      // [골든템플릿 v2] Q7 단일 위기 — 동료활약. cs4=s0A 풍선 / cs5=s0B 곰인형 낌.
      // [동료 커플링 fix 2026-07-13] solutions 4개 = 동료별 [엄마.m0, 아빠.m0, 엄마.m1, 아빠.m1].
      //   Q7 카드쌍 = 고른 동료의 방법 2개. s0/s1 id는 보존(진행 중 세션 안전), 두 번째 방법이 s2/s3.
      { crisis: "풍선이 삐이익 소리를 내며 날아가 버림",
        crisisIntro: "재빨리 준비물을 숨기고 숨을 죽였는데, 그만 풍선이 삐이익~ 소리를 내며 날아가 버렸어!",
        crisisIntroChat: "앗, 근데 그만 풍선이 삐이익~ 날아가 버렸어!",
        crisisQuestion: "풍선을 어떻게 잡지?",
        solutions: [
          { id: "family.cs4.s0", display: "🤫 엄마랑 살금 잡자!", value: "엄마랑 살금살금 잡기", item: "풍선",
            result: "엄마랑 풍선을 잡았어. 강아지는 계속 꾸벅꾸벅 졸고 있어!",
            bookFrag: "숨을 죽이고 살금살금, 둘이서 풍선 끈을 꽉 잡았어요!\n댕댕이는 여전히 쿨쿨 꿈나라였지요." },
          { id: "family.cs4.s1", display: "🙌 아빠 목말을 타자!", value: "아빠 목말 타기", item: "목말",
            result: "아빠 목말을 타고 손을 쭉 뻗어 풍선을 탁 잡았어!",
            bookFrag: "목말을 타고 손을 쭉 뻗어 풍선을 톡 잡았어요!" },
          { id: "family.cs4.s2", display: "🧺 엄마랑 바구니로 덮자!", value: "엄마랑 바구니로 덮기", item: "바구니",
            result: "엄마랑 바구니를 덮어 풍선을 가뒀어. 강아지는 계속 꿈나라에 빠져 있어!",
            bookFrag: "바구니를 살짝 덮어 풍선을 가뒀어요!\n댕댕이는 여전히 쿨쿨 꿈나라였지요." },
          { id: "family.cs4.s3", display: "🎣 아빠랑 긴 막대로 잡자!", value: "아빠랑 긴 막대로 걸기", item: "긴 막대",
            result: "쭈욱! 아빠가 긴 막대를 뻗어 풍선 끈에 톡 걸었어!",
            bookFrag: "긴 막대를 쭈욱 뻗어 풍선 끈에 톡 걸어 내렸어요!" } ] },
      { crisis: "곰인형이 소파 다리에 단단히 걸림",
        crisisIntro: "쭉 뻗어 꺼내 보려는데, 앗! 곰인형이 소파 다리에 단단히 걸렸어! 살살 당겨도 꿈쩍 안 해!",
        crisisIntroChat: "곰인형이 소파 다리에 걸려버렸어! 당겨도 꿈쩍 안 해!",
        crisisQuestion: "어떻게 꺼내지?",
        solutions: [
          { id: "family.cs5.s0", display: "🛋️ 엄마랑 소파를 들자!", value: "엄마랑 소파 들기", item: "소파",
            result: "영차! 엄마랑 소파를 살짝 들었어. 쏙! 곰인형이 나왔어!",
            bookFrag: "영차!\n소파를 살짝 들자 곰인형이 쏙 빠져나왔어요!" },
          { id: "family.cs5.s1", display: "🧸 아빠랑 쏙 밀자!", value: "아빠랑 쏙 밀기", item: "곰인형",
            result: "영차! 아빠랑 쏙 밀어내니 곰인형이 나왔어!",
            bookFrag: "영차!\n반대쪽에서 살살 밀자 곰인형이 쏙 나왔어요!" },
          { id: "family.cs5.s2", display: "🧹 엄마랑 빗자루로 밀자!", value: "엄마랑 빗자루로 밀기", item: "빗자루",
            result: "쓱쓱! 엄마랑 빗자루를 밀어 넣으니 곰인형이 쏙 빠져나왔어!",
            bookFrag: "빗자루를 살살 밀어 넣자 곰인형이 쏙 빠져나왔어요!" },
          { id: "family.cs5.s3", display: "💪 아빠랑 소파를 들자!", value: "아빠랑 소파 들기", item: "소파",
            result: "영차! 아빠가 소파를 살짝 드니 곰인형이 나왔어!",
            bookFrag: "영차!\n소파를 살짝 들자 곰인형이 쏙 빠져나왔어요!" } ] },
      // [골든템플릿 v2] 시드1 단일 위기 — 동료활약(아빠/강아지 = helperPairForSeed(1)). cs6=s1A 오븐 타이머 / cs7=s1B 떨어지는 인형.
      //   해결은 '수단'만 — 목표 달성(쿠키 완성·인형 구조)은 절정(climaxes)이 소유한다.
      // [동료 커플링 fix] solutions 4개 = 동료별 [아빠.m0, 강아지.m0, 아빠.m1, 강아지.m1].
      { crisis: "오븐 타이머가 사라져 시간을 잴 수 없음",
        crisisIntro: "오븐 속 쿠키가 타 버릴지도 몰라! 그런데 시간을 잴 방법이 하나도 없어!",
        crisisIntroChat: "쿠키가 타 버릴지도 몰라! 시간을 잴 방법이 없어!",
        crisisQuestion: "어떻게 시간을 재지?",
        solutions: [
          { id: "family.cs6.s0", display: "🎵 아빠랑 노래로 세자!", value: "아빠랑 노래를 부르며 시간 세기", item: "노래",
            result: "랄랄라~ 아빠랑 노래를 세 번 부르니 딩동, 오븐이 울렸어! 완벽한 타이밍이야!",
            bookFrag: "랄랄라, 함께 노래를 세 번 부르자 딩동!\n오븐이 울렸어요." },
          { id: "family.cs6.s1", display: "🐶 강아지랑 왈왈 세자!", value: "강아지랑 왈왈 소리로 시간 세기", item: "오븐",
            result: "왈! 왈! 강아지가 오븐 앞에서 딱 세 번 소리치니 딩동! 완벽한 타이밍이야!",
            bookFrag: "왈!\n왈!\n왈!\n딱 세 번 짖자 딩동!\n오븐이 울렸어요." },
          { id: "family.cs6.s2", display: "👏 아빠랑 손뼉으로 세자!", value: "아빠랑 손뼉을 치며 시간 세기", item: "손뼉",
            result: "짝짝짝! 아빠랑 손뼉을 백 번 치니 딩동, 오븐이 울렸어! 완벽한 타이밍이야!",
            bookFrag: "짝짝짝!\n손뼉을 백 번 치자 딩동!\n오븐이 울렸어요." },
          { id: "family.cs6.s3", display: "🐾 강아지랑 발소리로 세자!", value: "강아지랑 발소리로 시간 세기", item: "발소리",
            result: "타닥타닥! 강아지랑 발소리를 백 번 세니 딩동! 완벽한 타이밍이야!",
            bookFrag: "타닥타닥, 발소리를 백 번 세자 딩동!\n오븐이 울렸어요." } ] },
      { crisis: "호랑이 인형이 냉장고 위에서 휙 떨어짐",
        crisisIntro: "그 순간 냉장고 문이 스르륵 열리며 호랑이 인형이 휙 떨어졌어! 잡을 시간이 없어!",
        crisisIntroChat: "호랑이 인형이 휙 떨어지고 있어!",
        crisisQuestion: "호랑이 인형을 어떻게 잡지?",
        solutions: [
          { id: "family.cs7.s0", display: "🙌 아빠랑 받아내자!", value: "아빠랑 두 팔을 뻗어 번쩍 받기", item: "호랑이 인형",
            result: "아빠랑 두 팔을 쭉 뻗어 호랑이 인형을 폭 받아 냈어!",
            bookFrag: "두 팔을 쭉 뻗어 호랑이 인형을 폭 받아 냈어요!" },
          { id: "family.cs7.s1", display: "🛏️ 강아지랑 이불을 깔자!", value: "강아지랑 이불을 깔아 받기", item: "이불",
            result: "강아지랑 이불을 쫙 깔았어. 호랑이 인형이 사뿐 내려앉았어!",
            bookFrag: "이불을 쫙 펼치자 호랑이 인형이 사뿐 내려앉았어요!" },
          { id: "family.cs7.s2", display: "🧤 아빠랑 앞치마 펼치자!", value: "아빠랑 앞치마를 펼쳐 받기", item: "앞치마",
            result: "촥! 아빠랑 앞치마를 활짝 펼쳐 호랑이 인형을 폭 받아 냈어!",
            bookFrag: "촥!\n앞치마를 활짝 펼쳐 호랑이 인형을 폭 받아 냈어요!" },
          { id: "family.cs7.s3", display: "🐾 강아지랑 방석을 밀자!", value: "강아지랑 방석을 밀어다 받기", item: "방석",
            result: "강아지랑 방석을 밀어다 놓았어. 호랑이 인형이 사뿐 내려앉았어!",
            bookFrag: "방석을 쓱 밀어다 놓자 호랑이 인형이 사뿐 내려앉았어요!" } ] },
      // [골든템플릿 v2] 시드2 단일 위기 — 동료활약(강아지/할머니 = helperPairForSeed(2)). cs8=s2A 개미 떼 / cs9=s2B 옆집 개 바둑이(조력자 '강아지'와 이름 충돌 피하려 명명).
      //   solutions 4개 = 동료별 [강아지.m0, 할머니.m0, 강아지.m1, 할머니.m1]. 해결은 '수단'만 —
      //   목표 달성(무당벌레 뒤집어 주기·간식 전달)은 절정(climaxes)이 소유한다.
      { crisis: "개미 떼가 줄지어 무당벌레 쪽으로 몰려옴",
        crisisIntro: "그때 개미 떼가 줄지어 무당벌레 쪽으로 몰려왔어! 무당벌레가 더 겁을 먹었어!",
        crisisIntroChat: "그때 개미 떼가 무당벌레 쪽으로 몰려왔어!",
        crisisQuestion: "개미들을 어떻게 하지?",
        solutions: [
          { id: "family.cs8.s0", display: "🐶 강아지랑 앞을 막아 보자!", value: "강아지랑 개미 앞을 막기", item: "흙더미",
            result: "강아지가 앞발로 흙더미를 쌓아 길을 막았어! 개미들이 슬금슬금 다른 길로 갔어!",
            bookFrag: "앞발로 흙더미를 쌓아 길을 막자, 개미들이 슬금슬금 돌아갔어요!" },
          { id: "family.cs8.s1", display: "🍯 할머니랑 꿀을 뿌려 보자!", value: "할머니랑 꿀 방울을 놓아 주기", item: "꿀 방울",
            result: "톡톡! 할머니가 꿀 방울을 길가에 두자, 개미들이 줄줄이 그쪽으로 갔어!",
            bookFrag: "꿀 방울을 톡톡 떨어뜨리자, 개미들이 줄줄이 그쪽으로 갔어요!" },
          { id: "family.cs8.s2", display: "🍃 강아지랑 잎으로 덮어 보자!", value: "강아지랑 잎사귀로 덮기", item: "잎사귀",
            result: "강아지가 커다란 잎사귀를 물어다 개미 길 위에 살짝 덮었어! 개미들이 방향을 틀었어!",
            bookFrag: "커다란 잎사귀로 길을 살짝 덮자, 개미들이 방향을 틀었어요!" },
          { id: "family.cs8.s3", display: "🌸 할머니랑 꽃잎을 뿌려 보자!", value: "할머니랑 꽃잎을 뿌리기", item: "꽃잎",
            result: "할머니가 향긋한 꽃잎을 솔솔 뿌리자, 개미들이 향기를 따라 갔어!",
            bookFrag: "향긋한 꽃잎을 솔솔 뿌리자, 개미들이 향기를 따라갔어요!" } ] },
      { crisis: "쿠키 냄새를 맡은 옆집 개 바둑이가 컹컹 소리를 냄",
        crisisIntro: "그때 바구니 속 쿠키 냄새를 맡고 옆집 바둑이가 컹컹! 코를 킁킁대며 대문으로 달려 나왔어!",
        crisisIntroChat: "쿠키 냄새를 맡은 옆집 강아지가 대문으로 달려 나왔어!",
        crisisQuestion: "옆집 강아지를 어떻게 달래지?",
        solutions: [
          { id: "family.cs9.s0", display: "🐶 손 흔들며 인사하자!", value: "강아지랑 인사하기", item: "꼬리",
            result: "손을 흔들며 인사하니, 옆집 강아지도 꼬리를 살랑살랑 흔들었어!",
            bookFrag: "고개를 까딱 반갑게 인사하자,\n바둑이도 꼬리를 살랑살랑 흔들었어요!" },
          { id: "family.cs9.s1", display: "🍪 할머니랑 쿠키를 주자!", value: "할머니랑 쿠키를 나눠 주기", item: "쿠키",
            result: "할머니가 쿠키를 쓱 내밀자, 강아지가 냠냠 먹었어. \"이제 친구네.\" 할머니가 빙긋 웃었어.",
            bookFrag: "쿠키를 하나 쓱 내밀자, 바둑이가 냠냠 먹고 조용해졌어요!" },
          { id: "family.cs9.s2", display: "🎾 공을 데굴데굴 굴리자!", value: "강아지랑 말랑 공을 굴리기", item: "말랑 공",
            result: "말랑 공을 데굴데굴 굴려 주니, 옆집 강아지가 신나게 공을 따라갔어!",
            bookFrag: "말랑 공을 데굴데굴 굴려 주자, 바둑이가 신나게 공을 쫓아갔어요!" },
          { id: "family.cs9.s3", display: "🥛 할머니랑 우유를 주자!", value: "할머니랑 우유를 따라 주기", item: "우유",
            result: "할머니가 시원한 우유를 그릇에 쪼르르 따라 주자, 강아지가 할짝할짝 마시며 조용해졌어!",
            bookFrag: "시원한 우유를 쪼르르 따라 주자, 바둑이가 할짝할짝 마시며 얌전해졌어요!" } ] },
      // [골든템플릿 v2] 시드3 단일 위기 — 동료활약(할머니/엄마 = helperPairForSeed(3)). cs10=s3A 구름 / cs11=s3B 흐릿한 글씨.
      //   solutions 4개 = 동료별 [할머니.m0, 엄마.m0, 할머니.m1, 엄마.m1].
      //   ★체호프: Q4 등장 소품(할머니=이야기책 / 엄마=따뜻한 우유)을 두 번째 방법에서 회수한다.
      { crisis: "구름이 별을 가려 별빛이 희미해짐",
        crisisIntro: "구름이 꼼짝을 안 해! 별빛이 점점 희미해져. 소원 빌 시간이 얼마 없어!",
        crisisIntroChat: "꿈쩍도 안 해! 소원을 빌 시간이 얼마 남지 않았어!",
        crisisQuestion: "어떻게 해야 별을 볼 수 있을까?",
        solutions: [
          { id: "family.cs10.s0", display: "🔦 할머니랑 손전등 켜자!", value: "할머니랑 손전등을 비추기", item: "손전등",
            result: "할머니랑 손전등을 하늘로 비추니, 구름이 스르르 걷혔어!",
            bookFrag: "손전등 빛을 하늘로 살랑살랑 흔들자,\n구름이 스르르 길을 비켜 주었어요!" },
          { id: "family.cs10.s1", display: "🌬️ 엄마랑 후~ 입김 불자!", value: "엄마랑 입김을 후 불기", item: "입김",
            result: "엄마랑 후~ 하고 입김을 부니 구름이 천천히 움직이기 시작했어!",
            bookFrag: "후우, 함께 입김을 불자 구름이 천천히 움직이기 시작했어요!" },
          { id: "family.cs10.s2", display: "📖 할머니랑 별 이야기를 들려주자!", value: "할머니랑 별 이야기를 읽기", item: "별 이야기",
            result: "할머니랑 별 이야기를 소리 내어 읽으니, 구름도 귀 기울이며 스르르 비켜났어!",
            bookFrag: "별 이야기를 소곤소곤 들려주자, 구름도 귀 기울이며 슬며시 비켜났어요!" },
          { id: "family.cs10.s3", display: "🪟 엄마랑 창문을 활짝 열자!", value: "엄마랑 창문을 활짝 열기", item: "창문",
            result: "엄마랑 창문을 활짝 여니 밤바람이 구름을 밀어냈어!",
            bookFrag: "창문을 활짝 열자 밤바람이 구름을 밀어 주었어요!" } ] },
      { crisis: "글씨가 흐릿한데 눈까지 스르르 감김",
        crisisIntro: "여전히 흐릿흐릿 잘 안 보여! 눈이 스르르 감기려고 해. 잠들기 전에 꼭 읽고 싶은데!",
        crisisIntroChat: "글씨가 너무 흐릿해! 혼자서는 끝까지 읽기 어려울 것 같아!",
        crisisQuestion: "어떻게 해야 다 읽을 수 있을까?",
        solutions: [
          { id: "family.cs11.s0", display: "📖 할머니랑 번갈아 읽자!", value: "할머니랑 한 줄씩 번갈아 읽기", item: "글자",
            result: "할머니랑 한 줄씩 또박또박 읽어 내려갔어.",
            bookFrag: "한 줄씩 번갈아 또박또박 읽어 내려갔어요!" },
          { id: "family.cs11.s1", display: "🗣️ 엄마한테 읽어 달라 하자!", value: "엄마랑 목소리를 바꿔 가며 읽기", item: "목소리",
            result: "엄마가 손가락으로 글자를 하나씩 짚어 주셨어. 이제 거의 다 읽었어!",
            bookFrag: "손가락으로 글자를 하나씩 짚어 가며 읽었어요!" },
          { id: "family.cs11.s2", display: "👓 할머니 안경을 빌리자!", value: "할머니 안경을 빌려 쓰기", item: "안경",
            result: "할머니가 안경을 씌워 주셨어! 글씨가 또렷해졌어.",
            bookFrag: "안경을 쓰자 글씨가 또렷하게 보였어요!" },
          { id: "family.cs11.s3", display: "🥛 엄마랑 우유를 먼저 마시자!", value: "엄마랑 따뜻한 우유를 한 모금 마시기", item: "따뜻한 우유",
            result: "따뜻한 우유를 마시니 눈이 또렷해졌어. 이제 다시 글자를 읽어 보자!",
            bookFrag: "따뜻한 우유를 한 모금 마시자 눈이 말똥말똥해졌어요!" } ] },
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
      { id: "family.celebrate.0", bookFrag: "씰룩씰룩 엉덩이 춤을 추었어요", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        result: "씰룩씰룩 엉덩이 춤을 추니 온 가족 웃음소리가 집 안에 가득 찼어!" },
      { id: "family.celebrate.1", bookFrag: "두 팔을 번쩍 들고 폴짝폴짝 만세 점프를 했어요", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰니까 기분이 천장까지 올라갈 것 같아!" },
      { id: "family.celebrate.2", bookFrag: "짝, 소리 나게 하이파이브를 했어요", label: "하이파이브", qFrag: "짝 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 하이파이브 소리에 모두들 함께 웃었어!" },
      { id: "family.celebrate.3", bookFrag: "신이 나서 데굴데굴 굴렀어요", label: "데굴데굴", qFrag: "데굴데굴 굴러 볼까", display: "🤸 데굴데굴 굴러 보자!", value: "신나서 데굴데굴 구르기",
        result: "데굴데굴 구르니까 까르르 웃음이 멈추지 않아!" },
    ],
    restActions: [
      { id: "family.rest.0", label: "소파에 기대기", qFrag: "소파에 폭 기대 볼까", display: "🛋️ 소파에 폭 기대자!", value: "소파에 폭 기대어 쉬기",
        result: "소파에 폭 기대니까 몸이 노곤노곤 풀렸어…" },
      { id: "family.rest.1", label: "이불 속", qFrag: "이불 속에 쏙 들어가 볼까", display: "🛏️ 이불 속에 쏙 들어가자!", value: "이불 속에 쏙 들어가 쉬기",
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
      celebrateLead: "우리가 해냈어! 네 덕분이야! 우리 어떻게 기뻐할까?",
      restLead: "마음이 몽글몽글 따뜻해! 우리 잠깐 쉬어 가자…",
      restTail: "우리 뭐 하고 쉴까?",
      farewellQuestion: "아쉽다! 마지막으로 우리 뭐 하고 인사할까?",
      helperLead: "누구랑 같이 할까?", // 가족 테마 Q4는 "준비하자/굽자/기다려 보자" 뒤라 "갈까"가 안 맞는다
    },
    farewellSignal: "어느새 창밖이 노을빛으로 물들었어. 부엌에서 고소한 저녁밥 냄새가 솔솔… 저녁 먹을 시간인가 봐.",
    farewellSignalChat: "어느새 창밖이 노을빛이야… 부엌에서 밥 냄새가 솔솔 나. 저녁 먹으러 갈 시간인가 봐.",
    transitions: {
      S3: "그렇게 신나는 시간이 이어지고 있었어. 바로 그때!", // [북 검수 2026-07-08] 파티 준비 문맥에 "놀이"→"시간"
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
      "오늘 정말 고마워. 네 덕분에 온 가족이 활짝 웃었어.",
      "오늘 정말 고마워. 네 덕분에 곰인형이 집에 돌아왔어.",
      "오늘 정말 고마워. 네 덕분에 호랑이 인형이 구해졌어.",
      "오늘 정말 고마워. 네 덕분에 간식 배달 대성공이야.",
    ],
  },
  // [완전저작 2026-07-07] friendship = 네 번째 저작 테마. 레지스터: 공감+포근 (마음 돌봄 — 비명 대신 안타까움).
  // '친구' 충돌 해소: 조력자 = 동물 친구들(강아지·아기 고양이·참새·아기 오리), 위기 = 놀이터 물리 장애물.
  // 시드 이야기: s0 그네 다툼(놀이터) · s1 무너진 모래성(아지트) · s2 지친 친구들(운동장) · s3 혼자 온 아이(소풍 언덕)
  friendship: {
    backgrounds: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
    greetings: [
      "안녕! 나는 밀리야. 여긴 신나는 놀이터야. 그네가 슝슝, 미끄럼틀이 반질반질해!",
      "안녕! 나는 밀리야. 여긴 우리만의 나무 아지트야. 나뭇잎 지붕이 사락사락 노래해!",
      "안녕! 나는 밀리야. 여긴 잔디 운동장이야. 잔디가 폭신폭신, 발이 간질간질해!",
      "안녕! 나는 밀리야. 여긴 소풍 언덕이야. 바람이 솔솔, 돗자리 펴기 딱 좋아!",
    ],
    greetingsChat: ["안녕! 나는 밀리야. 여긴 놀이터야.", "안녕! 나는 밀리야. 여긴 우리만의 나무 아지트야.", "안녕! 나는 밀리야. 여긴 잔디 운동장이야. 바람이 살랑살랑 불고 있어.", "안녕! 나는 밀리야. 여기 소풍 언덕에서 바람이 솔솔 불고 있어."],
    invite: {
      bubble: "나 지금 막 밖에서 신나게 놀려던 참이야! 너랑 같이 놀면 백배 더 재밌을 텐데!",
      question: "우리 뭐부터 하면 좋을까?",
    },
  inviteChat: "막 밖에서 신나게 놀 준비 중이었어! 너도 같이 하면 재미난 일이 벌어질꺼야!",
    playActions: [
      { id: "friendship.play.0", bookFrag: "하나, 둘, 셋 구호를 외치며 신나게 놀았어요", label: "손잡고 출발", qFrag: "손잡고 하나 둘 셋 시작할까", display: "🤝 손잡고 하나, 둘, 셋!", value: "손잡고 하나 둘 셋 시작하기",
        result: "하나, 둘, 셋! 손잡고 출발!" },
      { id: "friendship.play.1", bookFrag: "폴짝폴짝 뛰어오르며 신나게 놀았어요", label: "폴짝 점프", qFrag: "폴짝 뛰며 시작할까", display: "🐸 폴짝! 뛰며 시작!", value: "폴짝 뛰며 시작하기",
        result: "폴짝! 신나게 뛰며 시작했어!" },
      { id: "friendship.play.2", bookFrag: "빙글빙글 돌면서 신나게 놀았어요", label: "빙글빙글", qFrag: "빙글빙글 돌며 시작할까", display: "🌀 빙글빙글 돌며 시작!", value: "빙글빙글 돌며 시작하기",
        result: "빙글빙글 돌며 신나게 몸을 풀었어!" },
      { id: "friendship.play.3", bookFrag: "만세 하고 두 팔을 번쩍 들며 신나게 놀았어요", label: "만세 시작", qFrag: "만세 하고 시작할까", display: "🙌 만세! 하고 시작하자!", value: "만세 하고 시작하기",
        result: "만세! 하늘까지 팔을 쭉 뻗었어! 시원한 바람이 얼굴을 스쳐 지나갔어." },
    ],
    episodes: [
      { // 시드0 (놀이터) — "혼자 우는 친구" (A=손잡기 / B=웃게 하기 — 같은 아이, 두 가지 도움)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final로 이관. ⚠️ 워크북의 A/B 표기는 goals 회전 순서와 반대다
        //   (goalPairForSeed(seed0) = [goals[0] 손잡기, goals[1] 웃게하기]) → 분기 인덱스 기준으로 매핑:
        //   bi=0(손잡기) = 워크북 B경로(정글짐) · bi=1(웃게하기) = 워크북 A경로(속마음→그네).
        sense: "어? 모래밭에 친구가 혼자 앉아 훌쩍훌쩍 울고 있어! 저만치 그네는 혼자 끼익끼익 흔들려.",
        senseChat: "어? 저기 모래밭에 처음 보는 친구가 혼자 앉아 있어! 모래성을 쌓다가 잠시 멈춘 것 같아.",
        senseQuestion: "친구에게 먼저 가 볼까? 아니면 주변을 더 살펴볼까?",
        approaches: [
          { id: "friendship.explore.0.a", bookFrag: "우는 친구 쪽으로 곧장 다가갔어요", display: "🤝 친구에게 가 보자!", value: "친구에게 가 보기",
            result: "친구가 무릎을 안고 훌쩍훌쩍 울고 있어. 무슨 일이 있었나 봐, 가슴이 아파." },
          { id: "friendship.explore.0.b", bookFrag: "혼자 흔들리고 있는 그네 곁으로 천천히 다가갔어요", display: "🎡 그네를 살펴보자!", value: "흔들리는 그네를 보기",
            result: "그네가 텅 빈 채 끼익끼익 흔들려. 그런데 옆에서 친구가 모래성을 쌓다 말고 훌쩍훌쩍 울고 있어!" } ],
        situation: "\"다들 나랑 안 놀아 줘…\" 친구가 작게 말했어. 저만치 그네는 텅 빈 채 끼익끼익 흔들려.",
        situationChat: "\"다들 나랑 안 놀아 줘…\" 친구가 작은 목소리로 말했어.",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [5, 4], // v2 Q7 단일 위기: bi0=정글짐 미끄러짐(cs5) / bi1=더 시무룩→속마음(cs4)
        goalResults: [
          "좋아, 우리가 먼저 다가가서 손을 잡아 주자! 친구가 웃을 수 있게 도와주자.",
          "좋아, 친구를 웃게 해 주자! 친구의 얼굴에 예쁜 미소가 피어나게 하자." ],
        // Q5 걸림돌·놀이 (시드 공유, 도구 없음) — 모래성 폭삭. 에코는 목표별
        obstaclePlay: {
          bubble: "친구에게 가려는데, 커다란 시소가 앞을 딱 가로막고 있어! 넘어가려니 한쪽이 쿵, 흔들흔들 아슬아슬해!",
          bubbleChat: "앗, 그때 커다란 시소가 우리 앞을 가로막았어! 큰일이야.",
          question: "시소를 어떻게 지나갈까?",
          // [§11.2 재저작 2026-07-22] 옛 A "시소 밑으로 기어가자"는 게임(점프 전용 시소, §10.1)과
          // 모순이라 점프 판타지로 재저작 — A=달려가 슝(도움닫기) / B=타고 폴짝. 둘 다 점프 동사.
          options: [
            { id: "friendship.ep0.obstacle.a", bookFrag: "힘껏 달려가 시소를 슝 뛰어넘었어요", display: "🏃 달려가 슝 뛰어넘자!", value: "달려가서 시소를 슝 뛰어넘기", result: "다다다 달려가 슝! 바람처럼 뛰어넘고는 깔깔 웃었어." },
            { id: "friendship.ep0.obstacle.b", bookFrag: "시소를 타고 올라 폴짝 뛰어넘었어요", display: "🛝 시소를 타고 폴짝 넘자!", value: "시소를 타고 폴짝 넘기", result: "시소를 타고 올라 폴짝! 엉덩방아를 콩 찧고는 깔깔 웃었어." } ],
          echoes: [
            ["시소를 슝 뛰어넘어 앞으로 나아갔어.", "시소를 폴짝 넘어 앞으로 나아갔어."],
            ["시소를 슝 뛰어넘어 친구 옆에 앉았어! 친구가 놀란 눈으로 우리를 보고 있어.", "시소를 폴짝 넘어 친구 옆에 앉았어! 친구가 우리를 보고 깜짝 놀랐어."] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (id: friendship.ep0.mid{branch}.{a|b})
        mids: [
          { question: "친구를 어떻게 도와줄까?", options: [
            { id: "friendship.ep0.mid0.a", bookFrag: "친구 손을 꼭 잡아 주었어요", display: "🤝 손을 꼭 잡아 주자!", value: "손을 꼭 잡아 주기", result: "손을 꼭 잡고 천천히 정글짐을 한 칸씩 올라갔어." },
            { id: "friendship.ep0.mid0.b", bookFrag: "먼저 한 칸을 건너가 손을 뻗었어요", display: "🐾 내가 먼저 건너 보자!", value: "내가 먼저 건너 보기", result: "내가 먼저 정글짐을 올라가서 손을 뻗었어." } ] },
          { question: "친구를 어떻게 웃게 해 줄까?", options: [
            { id: "friendship.ep0.mid1.a", bookFrag: "우스꽝스러운 표정을 지어 보였어요", display: "😜 웃긴 표정을 짓자!", value: "웃긴 표정 짓기", result: "웃긴 표정을 지어 봤는데~" },
            { id: "friendship.ep0.mid1.b", bookFrag: "손으로 인형극을 만들어 보여 주었어요", display: "🎪 인형극을 보여 주자!", value: "인형극을 보여 주기", result: "인형극을 신나게 보여 줬는데~" } ] } ],
        glimpses: [
          "친구가 정글짐을 가리켰어. \"끝까지 건너고 싶은데… 다리가 후들후들 떨려서 못 가겠어.\" 목소리가 떨렸어.",
          "친구가 살짝 웃으려다 다시 시무룩해졌어. \"재밌는 게 하나도 생각 안 나…\" 친구가 한숨을 쉬었어." ],
        glimpseChat: ["친구가 정글짐을 가리켰어. \"끝까지 건너고 싶은데… 다리가 후들후들 떨려.\"", "\"아직도 기분이 안 좋아…\" 친구가 조용히 말했어."],
        climaxes: [
          "마지막 칸까지 함께 건넜다! \"우리 해냈어!\" 친구 얼굴에 자신감이 활짝 피었어!",
          "\"내가 밀어 줄게!\" 함께 그네를 탔어! 끼익끼익, 친구 얼굴에 웃음꽃이 활짝 피었어!" ],
        climaxChat: ["다시 힘을 내서 한 칸씩 올라갔어. 드디어 마지막 칸까지 도착했어! 해냈다!", "\"괜찮아! 내가 같이 탈게!\" 함께 그네를 타자 친구 얼굴에 웃음이 활짝 피었어!"],
        echoes: [
          "친구가 자랑스럽게 웃었어! 이제 텅 비었던 그네도 같이 씽씽 타러 갔어.",
          "친구가 활짝 웃으며 먼저 손을 잡아 줬어! 그네도 이제 신나게 끼익끼익 함께 흔들려." ],
        echoChat: ["친구가 활짝 웃었어!", "친구가 활짝 웃으며 먼저 손을 내밀었어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "이제 무엇을 하며 놀까?", options: [
              { id: "friendship.ep0.rest0.a", display: "🤝 나란히 앉아 그네를 타자!", value: "나란히 앉아 그네 타기",
                result: "나란히 앉으니 그네가 사이좋게 흔들렸어!" },
              { id: "friendship.ep0.rest0.b", display: "💨 서로 밀어 주며 그네를 타자!", value: "서로 밀어 주며 그네 타기",
                result: "서로 밀어 주니 그네가 하늘 높이 올라갔어!" } ] },
            { question: "손을 잡고 무엇을 할까?", options: [
              { id: "friendship.ep0.rest1.a", display: "🙌 높이 들고 만세를 하자!", value: "잡은 손 높이 들고 만세 하기",
                result: "만세! 두 손이 하늘로 쭉 올라갔어." },
              { id: "friendship.ep0.rest1.b", display: "🚶 놀이터를 돌아다니자!", value: "손잡고 놀이터 한 바퀴 돌기",
                result: "손을 잡고 놀이터를 한 바퀴 돌았어!" } ] },
          ],
          farewell: [
            { question: "친구랑 어떻게 인사할까?", options: [
              { id: "friendship.ep0.bye0.a", display: "🤝 내일 또 보자고 약속하자!", value: "내일 또 보자고 약속하기" },
              { id: "friendship.ep0.bye0.b", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" } ] },
            { question: "친구랑 어떻게 인사할까?", options: [
              { id: "friendship.ep0.bye1.a", display: "🤙 다음에 또 만나자고 약속하자!", value: "손가락 걸고 약속하기" },
              { id: "friendship.ep0.bye1.b", display: "👋 웃으며 손을 흔들자!", value: "웃으며 손 흔들기" } ] },
          ],
        },
        farewells: [
          "친구가 손가락을 걸며 약속했어. \"나무 아지트에서 만나자!\" 가슴이 두근두근 뛰었어!",
          "친구가 손을 흔들며 물었어. \"나무 아지트에도 놀러 올래?\" 가슴이 두근두근 설렜어!" ],
        // [북 연동 2026-07-08] 완주 산출물 저작 — 북 세계 규칙(주인공 단독, spec §0). 레지스터: 공감+포근. 검수: companion-book-friendship.md
        summaries: [
          "놀이터 모래밭 끝에 친구가 혼자 앉아 있었어. {주인공:이는} 그 친구와 함께 놀기로 했지. 높다랗게 달린 그넷줄도, 미끄러운 발판도 함께 힘을 모아 넘었어! 둘이 하늘까지 오른 오늘이 그대로 그림책이 됐어.",
          "놀이터 모래밭 끝에서 훌쩍이는 소리가 작게 났어. {주인공:이는} 그 친구를 웃게 해 주기로 했지. 높다랗게 달린 그넷줄도, 미끄러운 발판도 함께 힘을 모아 넘었어! 웃음소리가 퍼진 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["같이 놀면 더 재미있을까?", "새 친구를 만난 특별한 날", "놀이터에서 만난 친구"],
          ["우는 친구를 웃게 할 수 있을까?", "친구의 웃음을 찾아서", "푸흡, 웃음 터진 날"] ],
        bookIntro: [
          "그네가 슝슝 흔들리는 신나는 놀이터에 아침 햇살이 쏟아진다. {주인공:이가} 반질반질한 미끄럼틀 앞으로 폴짝 뛰어온다",
          "그네가 슝슝 흔들리는 신나는 놀이터에 아침 햇살이 쏟아진다. {주인공:이가} 반질반질한 미끄럼틀 앞으로 폴짝 뛰어온다" ],
        bookEnding: [
          "노을 진 놀이터에 나란히 그네 타는 웃음소리가 울려 퍼진다. 함께 건넌 정글짐을 떠올리며 하루가 포근하게 닫힌다",
          "노을 진 놀이터에 끼익끼익 그네 소리가 나란히 울린다. 함께 웃던 소리가 꿈속까지 포근하게 따라온다" ] },
      { // 시드1 (나무 아지트) — "우리 셋이 만든 곳" (bi0=모래성 완성 / bi1=세 번째 친구 찾기)
        // [골든템플릿 v2 2026-07-14] 워크북 v1.6-final로 스토리 개정(무너진 모래성: 친구 웃게/쌓기 → 셋의 아지트)
        //   + 1위기 구조 이관. 목표쌍 = GOAL_PAIR_INDEX.friendship[1]=[2,4] (회전으로는 안 나오는 조합).
        sense: "어? 나무판자에 낙서가 보여! \"우리 셋이 만든 곳\"이라고 적혀 있어. 근데 왜 셋인데 나랑 너뿐이지?",
        senseChat: "어? 아까까지 같이 놀던 친구가 어디 갔지? 친구가 나무에 낙서를 남기고 사라졌어!",
        senseQuestion: "무엇을 먼저 살펴볼까?",
        approaches: [
          { id: "friendship.explore.1.a", display: "📝 낙서를 자세히 보자!", value: "낙서를 자세히 읽기",
            bookFrag: "적힌 이름을 코앞에서 자세히 보았어요",
            result: "나무에 \"먼저 가서 기다릴게\"라고 적혀 있어! 옆에는 조개껍데기가 여기저기 널려 있어." },
          { id: "friendship.explore.1.b", display: "👀 주변을 둘러보자!", value: "주변을 둘러보기",
            bookFrag: "아지트 주변을 요리조리 둘러보았어요",
            result: "주변을 둘러보니 조개껍데기가 떨어져 있어!" } ],
        situation: "셋이 만든 아지트인데 친구 하나가 안 보여. 저 아래 모래성도 누군가 짓다 만 것 같아!",
        situationChat: "조개껍데기를 따라가니 작은 모래성이 보여! 친구가 여기 있었던 것 같아.",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [6, 7], // v2 Q7 단일 위기: bi0=파도가 성 덮침(cs6) / bi1=발자국 끊김·나무 위(cs7)
        goalResults: [
          "좋아, 친구가 돌아오면 같이 놀 수 있게 모래성을 완성해 보자!",
          "좋아, 친구가 어디 있는지 주변을 더 살펴보자!" ],
        // Q5 걸림돌·놀이 — 다람쥐 가족이 길목을 막음(샛길 아님 — 친해져야 지나감). 웃음은 친해지는 과정 안에.
        obstaclePlay: {
          bubble: "사르륵, 나뭇잎 커튼을 젖히자 다람쥐 가족이 오도카니 앉아 길을 콕 막고 있어! 우리를 보고 깜짝, 후다닥 흩어졌다 다시 모였어. 깔깔 웃음이 났지만, 얘들이랑 친해져야 지나갈 수 있겠어!",
          bubbleChat: "앗, 그런데! 다람쥐 가족이 꼬리를 바짝 세우고 길을 딱 막았어!",
          question: "다람쥐 가족에게 어떻게 부탁할까?",
          // [§11.2 재저작 2026-07-22] 옛 A "손 흔들어 인사하자"는 게임(놓기 메커닉의 유인, §11.2)과
          // 모순이라 놓기 판타지로 재저작 — A=꽃잎(예쁜 선물) / B=도토리(맛있는 간식). 둘 다 놓기 동사.
          options: [
            { id: "friendship.ep1.obstacle.a", display: "🌸 꽃잎을 건네 주자!", value: "꽃잎을 살짝 놓아 주기",
              bookFrag: "고운 꽃잎을 살짝 놓아 주었어요",
              result: "꽃잎을 살짝 놓아 주니 다람쥐 가족이 킁킁 냄새 맡았어! 깔깔, 좋아하며 길을 살짝 비켜 줬어!" },
            { id: "friendship.ep1.obstacle.b", display: "🥜 도토리를 놓아 주자!", value: "도토리를 놓아 주기",
              bookFrag: "도토리를 살며시 놓아 주었어요",
              result: "도토리를 살며시 놓아 주니 다람쥐 가족이 냠냠 물었어! 깔깔, 반갑게 길을 터 줬어!" } ],
          echoes: [
            ["꽃잎을 건네자 다람쥐 가족이 향긋한 냄새를 맡고 웃었어. 길을 비켜 줬어.", "도토리를 나눠주자 다람쥐 가족이 냠냠 먹고 기분 좋게 길을 비켜 줬어."],
            ["꽃잎을 놓아 주니 다람쥐 가족이 눈을 반짝이며 길을 비켜줬어.", "도토리를 놓아 주니 다람쥐 가족이 방긋 웃으며 길을 비켜줬어."] ] },
        mids: [
          { question: "파도를 어떻게 막을까?", options: [
            { id: "friendship.ep1.mid0.a", display: "🐚 조개껍데기 벽을 쌓자!", value: "조개껍데기 벽을 쌓기",
              bookFrag: "조개껍데기를 차곡차곡 올렸어요", result: "조개껍데기로 벽을 쌓았어." },
            { id: "friendship.ep1.mid0.b", display: "🪣 물길을 다른 쪽으로 돌리자!", value: "물길을 돌려 막기",
              bookFrag: "물길을 요리조리 돌려 막았어요", result: "물길을 요리조리 돌려 막았어." } ] },
          { question: "어떻게 할까?", options: [
            { id: "friendship.ep1.mid1.a", display: "🐾 작은 발자국을 따라가자!", value: "작은 발자국을 따라가기",
              bookFrag: "작은 발자국을 따라 살금살금 걸었어요", result: "작은 발자국을 따라갔는데 발자국이 뚝 끊겼어." },
            { id: "friendship.ep1.mid1.b", display: "🎵 웃음소리를 따라가자!", value: "웃음소리를 따라가기",
              bookFrag: "까르르 웃음소리를 따라갔어요", result: "까르르 웃음소리를 따라갔는데 소리가 뚝 끊겼어." } ] } ],
        glimpses: [
          "모래밭에 도착! 그런데 짓다 만 성이 파도에 자꾸 무너져!",
          "나무 아래에서 발자국을 발견! 그런데 발자국이 여러 갈래로 갈라져 있어." ],
        glimpseChat: ["모래밭 도착! 꼭대기엔 작은 깃발도 있네. 그런데 짓다 만 성이 파도에 자꾸 무너져!", "나무 아래에서 발자국을 발견했어! 여러 갈래로 갈라져 있어."],
        climaxes: [
          "영차, 마지막 모래를 꾹 얹자 성이 우뚝 솟았어! 깃발이 펄럭펄럭 높이 나부꼈지! 그런데 깃발에 세 번째 친구가 누구였는지 적혀 있지 뭐야! 마음이 두근두근했어.",
          "나무 위엔 새로 이사 온 친구가 수줍게 앉아 있었어! \"나도 아지트에 끼워 줄래?\" 친구가 조그맣게 물었어. 우리는 활짝 웃으며 고개를 끄덕끄덕! 드디어 셋이 됐어!" ],
        climaxChat: ["마지막 모래를 꾹 얹으니 성이 완성됐어!", "\"나 여기서 기다렸어!\" 친구가 웃으며 나무에서 내려왔어!"],
        echoes: [
          "깃발엔 \"다음 친구를 기다려요\"라고 적혀 있었어! 텅 비어 있던 셋째 자리가 꼭 우리를 기다린 것 같았어. 마음이 몽글몽글 따뜻해졌어.",
          "낙서 옆에 조개껍데기 하나를 더 나란히 놓았어. 이제 세 개가 딱 맞았지! 아지트가 한결 북적북적 즐거워졌어." ],
        echoChat: ["그때 친구가 돌아왔어! \"우와, 모래성 멋지다!\" 친구가 깃발을 다시 꽂자고 했어.", "친구와 다시 만나서 모두 신이 났어! 친구가 무지개 빛깔 조개껍데기를 선물로 줬어."],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "깃발을 어떻게 세울까?", options: [
              { id: "friendship.ep1.rest0.a", display: "🚩 성 꼭대기에 꾹 꽂자!", value: "깃발 성 꼭대기에 꽂기",
                result: "꾹! 깃발이 바람에 펄럭펄럭 흔들려." },
              { id: "friendship.ep1.rest0.b", display: "🏖️ 모래 위에 비스듬히 꽂자!", value: "깃발 모래 위에 비스듬히 꽂기",
                result: "비스듬히 꽂으니 성이 더 근사해 보여!" } ] },
            { question: "조개껍데기로 무엇을 해 볼까?", options: [
              { id: "friendship.ep1.rest1.a", display: "✋ 하나씩 만져 보자!", value: "조개껍데기 하나씩 만져 보기",
                result: "조개껍데기를 하나씩 만져보니 모양도 색깔도 모두 달라!" },
              { id: "friendship.ep1.rest1.b", display: "🐚 귀에 대고 소리를 들어 보자!", value: "조개껍데기 귀에 대고 소리 듣기",
                result: "쏴아~ 바닷소리가 들리는 것 같아!" } ] },
          ],
          farewell: [
            { question: "모래성 앞에서 친구와 어떻게 인사할까?", options: [
              { id: "friendship.ep1.bye0.a", display: "🚩 깃발을 흔들며 인사하자!", value: "깃발 흔들며 인사하기" },
              { id: "friendship.ep1.bye0.b", display: "🤗 어깨동무하고 인사하자!", value: "어깨동무하고 인사하기" } ] },
            { question: "친구랑 어떻게 인사할까?", options: [
              { id: "friendship.ep1.bye1.a", display: "🤝 셋이 손을 모아 겹치자!", value: "셋이 손 모아 겹치기" },
              { id: "friendship.ep1.bye1.b", display: "👋 다 같이 손을 흔들자!", value: "다 같이 손 흔들기" } ] },
          ],
        },
        farewells: [
          "조개껍데기 하나를 주머니에 쏙 넣었어. \"잔디 운동장에도 놀러 갈까~\" 두근두근, 마음이 설렜어!",
          "새 친구가 손을 흔들며 말했어. \"잔디 운동장에서 또 만나자~\" 두근두근, 마음이 설렜어!" ],
        summaries: [
          "나무 아지트 아래 모래성이 반쯤 무너져 있었어. {주인공:이는} 그 모래성을 끝까지 쌓기로 했지. 삐걱이는 사다리 발판도, 폭삭 무너진 탑도 다시 세워 냈어! 제일 큰 모래성을 완성한 오늘이 그대로 그림책이 됐어.",
          "나무 아지트 판자엔 우리 셋이 만든 곳이라 적혀 있었어. {주인공:이는} 사라진 친구를 찾아보기로 했지. 삐걱이는 사다리 발판도, 발밑이 푹 꺼진 모래 구덩이도 헤쳐 냈어! 셋이 다시 모인 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["모래성을 끝까지 쌓을 수 있을까?", "와르르 무너진 모래성", "모래성 만들기 대작전"],
          ["사라진 친구는 어디에 있을까?", "사라진 친구를 찾아서", "셋이 다시 만나는 날"] ],
        bookIntro: [
          "나뭇잎 지붕이 사락사락 노래하는 나무 아지트에 햇살이 콕콕 비쳐 든다. {주인공:이가} 두근거리는 마음으로 아지트에 올라선다",
          "나뭇잎 지붕이 사락사락 노래하는 나무 아지트에 햇살이 콕콕 비쳐 든다. {주인공:이가} 두근거리는 마음으로 아지트에 올라선다" ],
        bookEnding: [
          "높이 나부끼는 깃발 아래 완성된 모래성이 노을빛에 반짝인다. 주머니 속 조개껍데기를 만지작거리며 포근하게 하루를 닫는다",
          "드디어 셋이 된 아지트에 웃음소리가 가득하다. 새 친구와 손을 흔들며 다음 만남을 기약하는 저녁이다" ] },
      { // 시드2 (잔디 운동장) — "맨날 마지막인 친구" (bi0=팀에 껴 주기 / bi1=간식 나누기)
        // [골든템플릿 v2 2026-07-14] 워크북 v1.6-final로 스토리 개정(지친 친구들: 모래성/간식 → 소외된 친구 끼워 주기)
        //   + 1위기 구조 이관. 목표쌍 = GOAL_PAIR_INDEX.friendship[2]=[5,3] (회전으로는 안 나오는 조합).
        sense: "어? 팀을 나누는데 한 친구가 자꾸 마지막에 남아. 저쪽엔 간식 바구니도 놓여 있어.",
        senseChat: "어? 저기 운동장에 모인 친구들이 팀을 나누고 있어.⏎그런데 한 친구만 혼자 외롭게 있어.",
        senseQuestion: "무엇을 할까?",
        approaches: [
          { id: "friendship.explore.2.a", display: "🙋 친구에게 가 보자!", value: "그 친구에게 가 보기",
            bookFrag: "혼자 있는 친구에게 다가가 보았어요",
            result: "다가가 보니 친구가 고개를 푹 숙인 채 서 있었어. 작은 한숨 소리가 들렸어." },
          // [결정1 2026-08-03] v7이 display만 "손 흔들기"로 옮기고 value·bookFrag·이모지·그림이
          //   옛 "간식 바구니"에 남아 4중 불일치였다. result가 이미 손 흔들기를 전제하므로 그쪽으로 통일.
          //   이모지는 👋 — 🙋는 옆칸 explore.2.a와 겹친다.
          { id: "friendship.explore.2.b", display: "👋 먼저 손을 흔들어 보자!", value: "먼저 손을 흔들어 보기",
            bookFrag: "멀리서 친구에게 먼저 손을 흔들어 보았어요",
            result: "친구에게 손을 흔들자 천천히 고개를 들었어." } ],
        situation: "\"나는 맨날 마지막이야…\" 그 친구가 고개를 숙인 채 작게 말했어. 저쪽엔 간식 바구니도 놓여 있어.",
        situationChat: "\"나만 맨날 마지막에 혼자 남아…\" 친구가 작은 목소리로 말했어.",
        goalQuestion: "우리 친구를 어떻게 도와줄까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [8, 9], // v2 Q7 단일 위기: bi0=친구가 굳어 실망(cs8) / bi1=간식 하나 모자람(cs9)
        goalResults: [
          "좋아, 친구에게 손을 내밀며 우리 팀으로 초대하자!",
          "좋아, 같이 먹자며 간식을 나눠주자!" ],
        // Q5 걸림돌·놀이 — ⚠️ 워크북은 "물벼락, 어떻게 놀까"(샛길) → 잔디밭을 가로막은 물줄기를 '지나가야 할 길목'으로 재프레임.
        obstaclePlay: {
          bubble: "잔디밭을 가로지르는데 스프링클러가 촤아~ 물줄기를 쏟아 앞을 막았어! 지나가려면 이 물벼락을 통과해야 해!",
          bubbleChat: "앗, 그런데 스프링클러가 갑자기 촤아~ 물을 뿜으며 길을 막았어! 물방울이 햇빛에 반짝여.",
          question: "물줄기를 어떻게 지나갈까?",
          options: [
            { id: "friendship.ep2.obstacle.a", display: "💦 물줄기 사이를 뛰자!", value: "물줄기 사이로 뛰어 지나가기",
              bookFrag: "물줄기 사이를 요리조리 뛰어 지나갔어요",
              result: "요리조리! 물줄기 사이를 뛰어 지나갔어. 흠뻑 젖어서 깔깔 웃음이 났어!" },
            { id: "friendship.ep2.obstacle.b", display: "🌈 무지개 사이로 빠져 나가자!", value: "무지개 사이로 빠져나가기",
              bookFrag: "물방울 무지개 사이로 반짝 빠져나갔어요",
              result: "반짝! 물방울에 뜬 무지개 사이로 빠져나갔어. 흠뻑 젖어서 깔깔 웃음이 났어!" } ],
          echoes: [
            ["물줄기 사이를 요리조리 피해 앞으로 나아갔어!", "반짝이는 무지개 물방울 사이를 지나 앞으로 나아갔어!"],
            ["물줄기 사이를 요리조리 뛰어 간식 바구니 쪽으로 갔어!", "반짝이는 무지개 물방울 사이를 지나 간식 바구니 쪽으로 갔어!"] ] },
        mids: [
          { question: "친구랑 어떻게 가까워질까?", options: [
            { id: "friendship.ep2.mid0.a", display: "😊 웃으며 손을 내밀자!", value: "웃으며 손을 내밀기",
              bookFrag: "활짝 웃으며 손을 쓱 내밀었어요", result: "웃으며 손을 쓱 내밀었지만~" },
            { id: "friendship.ep2.mid0.b", display: "⚽ 공을 패스해 주자!", value: "공을 패스해 주기",
              bookFrag: "친구에게 공을 살짝 패스해 주었어요", result: "공을 살짝 패스했지만~" } ] },
          { question: "어떻게 하면 좋을까?", options: [
            { id: "friendship.ep2.mid1.a", display: "🍬 내 몫을 나눠주자!", value: "내 몫을 나눠주기",
              bookFrag: "자신의 몫까지 선뜻 나눠 주었어요", result: "내 몫을 주려고 주머니를 뒤적뒤적했는데, 아뿔싸! 주머니가 텅 비었어." },
            { id: "friendship.ep2.mid1.b", display: "🔍 더 있는지 찾아보자!", value: "더 있는지 찾아보기",
              bookFrag: "간식이 더 있는지 여기저기 찾아보았어요", result: "더 있는지 찾아봤지만, 아뿔싸! 바구니가 텅 비었어!" } ] } ],
        glimpses: [
          "친구에게 다가가 팀에 오라고 했더니 친구가 머뭇머뭇, 선뜻 대답을 못 해.",
          "간식을 나눠주는데 딱 한 개가 모자라! 마지막 친구가 시무룩해졌어." ],
        glimpseChat: ["\"같이 공놀이 할래?\" 하고 물었지만 친구는 머뭇머뭇 망설였어.", "간식을 나누려는데… 딱 한 개가 모자라! 큰일이야."],
        climaxes: [
          "친구가 용기를 내 공을 뻥 찼어! 다음 패스는 대성공이었지! \"나이스!!\" 팀 전체가 함께 소리쳤어! 맨날 마지막에 남던 친구가 이제 어엿한 우리 팀이 됐어!",
          "간식이 모두에게 골고루 돌아갔어! 마지막 친구도 활짝 웃으며 냠냠 맛있게 먹었지! 이제 아무도 빠짐없이 나눠 가진 거야." ],
        climaxChat: ["친구가 숨을 크게 쉬더니 공을 뻥 찼어! \"나이스!\" 팀 전체가 소리쳤어! 발끝이 찌릿!", "간식이 모두에게 돌아갔어! 다 같이 냠냠 먹으며 활짝 웃었어!"],
        echoes: [
          "친구가 활짝 웃으며 하이파이브를 했어! 맨날 마지막이던 친구가 이제 매일 우리 팀에 같이 껴 주기로 약속했지.",
          "모두가 고맙다고 인사했어! 그중 한 명은 팀에서 자꾸 마지막이던 그 친구였지. 이번엔 간식도 웃음도 골고루 나눠 가졌어." ],
        echoChat: ["친구가 활짝 웃으며 하이파이브를 했어!", "\"같이 놀아서 정말 좋아!\" 친구가 환하게 웃으며 말했어."],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "이제 무엇을 할까?", options: [
              { id: "friendship.ep2.rest0.a", display: "⚽ 공을 한 번 더 차 보자!", value: "공 한 번 더 차 보기",
                result: "뻥! 공이 하늘 높이 날아오르자 모두 환하게 웃었어." },
              { id: "friendship.ep2.rest0.b", display: "🙌 팀 구호를 외쳐 보자!", value: "팀 구호 외치기",
                result: "\"우리가 최고!\" 모두 함께 외치며 활짝 웃었어." } ] },
            { question: "뭐라고 대답할까?", options: [
              { id: "friendship.ep2.rest1.a", display: "😊 같이 먹으니 더 맛있다고 하자!", value: "같이 먹으니 더 맛있다고 말하기",
                result: "\"맞아! 같이 먹으니까 더 맛있어!\" 모두 웃었어." },
              { id: "friendship.ep2.rest1.b", display: "🙌 다 같이 잘 먹었다고 외치자!", value: "다 같이 잘 먹었다고 외치기",
                result: "\"잘 먹었습니다!\" 모두 함께 외치며 웃었어." } ] },
          ],
          farewell: [
            { question: "새로 만난 친구랑 어떻게 인사할까?", options: [
              { id: "friendship.ep2.bye0.a", display: "🖐️ 하이파이브를 하자!", value: "하이파이브 한 번 더 하기" },
              { id: "friendship.ep2.bye0.b", display: "👋 내일 운동장에서 보자고 하자!", value: "내일 운동장에서 보자고 하기" } ] },
            { question: "친구랑 어떻게 인사할까?", options: [
              { id: "friendship.ep2.bye1.a", display: "🤝 손을 잡아 주자!", value: "한 명씩 손 잡아 주기" },
              { id: "friendship.ep2.bye1.b", display: "🙌 다 같이 만세를 하고 헤어지자!", value: "다 같이 만세 하고 헤어지기" } ] },
          ],
        },
        farewells: [
          "친구가 사탕 하나를 건네며 말했어. \"소풍 언덕에도 같이 가자!\" 두근두근, 마음이 설렜어!",
          "친구가 손을 흔들며 말했어. \"소풍 언덕에서 만나자!\" 두근두근, 마음이 설렜어!" ],
        summaries: [
          "잔디 운동장에서 팀을 나누는데 한 친구만 마지막까지 남아 있었어. {주인공:이는} 그 친구와 한 팀이 되기로 했지. 이슬에 젖은 잔디도, 갑자기 솟은 물벼락도 깔깔 웃으며 지나갔어! 함께 뛴 오늘이 그대로 그림책이 됐어.",
          "잔디밭에 놓인 간식 바구니가 아이들 모두에게는 조금 부족했어. {주인공:이는} 간식을 사이좋게 나누기로 했지. 이슬에 젖은 잔디도, 갑자기 솟구친 물벼락도 깔깔 웃으며 넘겼어! 다 같이 나눠 먹은 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["누구와 한 팀이 될까?", "잔디 운동장에서 만난 친구", "웃음 가득한 우리 팀"],
          ["간식을 골고루 나눌 수 있을까?", "모자란 간식 바구니", "부족한 간식, 큰 행복"] ],
        bookIntro: [
          "폭신폭신한 잔디 운동장에 햇살이 반짝 내려앉는다. {주인공:이가} 간질간질한 잔디를 밟으며 신나게 달려온다",
          "폭신폭신한 잔디 운동장에 햇살이 반짝 내려앉는다. {주인공:이가} 간질간질한 잔디를 밟으며 신나게 달려온다" ],
        bookEnding: [
          "한 팀이 된 친구들이 잔디밭에 둘러앉아 도란도란 웃는다. 뿌듯한 마음을 안고 하루가 포근하게 닫힌다",
          "간식을 골고루 나눈 친구들의 웃음꽃이 운동장 가득 피어난다. 배도 마음도 든든한 채 스르르 잠드는 저녁이다" ] },
      { // 시드3 (소풍 언덕) — [골든템플릿 v2 2026-07-14] 워크북 v1.6-final 이관. A=다친 새 도와주기 / B=돗자리 주인 찾기.
        //   목표쌍 = GOAL_PAIR_INDEX.friendship[3]=[6,7]. Q7 단일 위기 = crisisSingle:[10,11].
        sense: "어? 친구들이 옹기종기 모여 뭔가를 걱정스레 보고 있어. 그 옆엔 주인 없는 빈 돗자리도 덩그러니 있어.",
        senseChat: "어? 친구들이 빈 돗자리에 모여서 걱정스러운 얼굴로 무언가를 보고 있어.",
        senseQuestion: "무엇을 해볼까?",
        approaches: [
          { id: "friendship.explore.3.a", display: "👀 친구들한테 가 보자!", value: "친구들 쪽을 살펴보기",
            bookFrag: "움직이는 쪽으로 살금살금 다가가 보았어요",
            result: "친구들 쪽으로 가니 다친 새가 빈 돗자리에 앉아 있어!" },
          { id: "friendship.explore.3.b", display: "🧺 빈 돗자리를 살펴보자!", value: "빈 돗자리를 살펴보기",
            bookFrag: "덩그러니 놓인 빈 돗자리 쪽으로 가 보았어요",
            result: "돗자리를 살펴보니, 도시락만 덩그러니 놓여 있고 다친 새가 있어." } ],
        situation: "\"이 새, 날개를 다쳤나 봐…\" 친구가 걱정했어. 저쪽 빈 돗자리엔 도시락만 덩그러니 놓여 있고, 주인이 안 보여!",
        situationChat: "\"이 새, 날개를 다쳤나 봐…\" 친구가 걱정스럽게 말했어. 빈 돗자리 주인도 안 보여!",
        situationChatByExplore: ["새는 힘들어 보이고, 돗자리에는 누군가 급하게 떠난 흔적이 보여.", "저쪽 친구들은 날개를 다친 새를 걱정하고 있어!"],
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [10, 11], // v2 Q7 단일 위기: bi0=새가 굴러 도망(cs10) / bi1=이름표 날아감(cs11)
        goalResults: [
          "좋아, 다친 새를 도와주자! 새가 놀라지 않도록 살금살금 다가가 보자!",
          "좋아, 돗자리 주인을 찾아보자! 주변을 둘러보며 단서를 하나씩 살펴보자!" ],
        // Q5 걸림돌·놀이 — [게임 정합 재저작 2026-07-24, 사용자 확정 문안] "돗자리 잡기"→"떠오른
        //   소풍 물건 잡기". catch 게임 화면(돗자리는 깔린 채 물건이 떠오르고, 톡 잡아 되차림)과 1:1 —
        //   옛 픽션은 지워진 셸 intro가 덮고 있던 부정합이었다(정합 감사 spec 2026-07-24).
        //   부수 효과: 주인 경로 에코가 이름표(Q6 소재) 발견으로 직결되고, Q8 "주인이 고맙다며
        //   도시락을 나눠 줬어"의 인과(소풍상을 지켜 줌)가 강해진다.
        obstaclePlay: {
          bubble: "그때 바람이 휘잉! 돗자리 위 도시락이랑 소풍 물건들이 두둥실 떠올라 버렸어! 흩어지기 전에 얼른 잡아야 해!",
          bubbleChat: "어? 바람에 돗자리 위 물건들이 휙휙 날아가기 시작했어! 큰일이야!",
          question: "물건들을 어떻게 잡을까?",
          options: [
            { id: "friendship.ep3.obstacle.a", display: "🏃 폴짝 뛰어 잡자!", value: "폴짝 뛰어 소풍 물건을 잡기",
              bookFrag: "폴짝 뛰어 떠오른 소풍 물건들을 톡톡 잡았어요",
              result: "폴짝! 날아간 물건들을 톡톡 잡았어." },
            { id: "friendship.ep3.obstacle.b", display: "🧺 바구니로 받아 내자!", value: "바구니로 소풍 물건을 받아 내기",
              bookFrag: "바구니로 떠오른 물건들을 슉슉 받아 냈어요",
              result: "슉슉! 바구니로 물건들을 받아 냈어!" } ],
          echoes: [
            ["폴짝 뛰어 물건을 잡았어! 이제 새에게 다가가자.", "바구니로 물건들을 받아냈어! 이제 새에게 다가가자."],
            ["폴짝 뛰어올라 흩날리던 물건들을 무사히 붙잡았어!", "바구니를 들어 올려 날아오던 물건들을 무사히 받아냈어!"] ] },
        mids: [
          { question: "새를 어떻게 안심시킬까?", options: [
            { id: "friendship.ep3.mid0.a", display: "🍞 빵 조각을 주자!", value: "빵 조각을 살살 놓아 주기",
              bookFrag: "빵 조각을 살살 놓아 주었어요", result: "빵 조각을 살살 놓아 주었지만~" },
            { id: "friendship.ep3.mid0.b", display: "🤫 조용히 지켜보자!", value: "숨죽여 조용히 기다리기",
              bookFrag: "숨을 죽이고 조용히 기다렸어요", result: "숨죽여 조용히 지켜봤지만~" } ] },
          { question: "약가방을 어떻게 살펴볼까?", options: [
            { id: "friendship.ep3.mid1.a", display: "🔍 자세히 들여다보자!", value: "이름표를 자세히 들여다보기",
              bookFrag: "이름표를 코앞까지 대고 자세히 들여다보았어요", result: "자세히 보니 동물을 치료하는 청진기 그림이 있어! 돗자리 주인은 수의사 선생님인가봐!" },
            { id: "friendship.ep3.mid1.b", display: "☀️ 햇빛에 비춰 보자!", value: "이름표를 햇빛에 비춰 보기",
              bookFrag: "이름표를 햇빛에 비추어 보았어요", result: "햇빛에 비춰 보니 동물을 치료하는 청진기 그림이 있어! 돗자리 주인은 수의사 선생님인가봐!" } ] } ],
        glimpses: [
          "새의 날개가 살짝 다친 것 같아. 그런데 새가 자꾸 겁이 나서 도망가려 해!",
          "돗자리 구석에 작은 이름표가 붙어 있어! 그런데 글씨가 너무 흐릿해서 잘 안 보여." ],
        glimpseChat: ["새의 날개가 다친 것 같아. 겁을 먹고 자꾸 뒷걸음질 쳐!", "돗자리 구석에 주인이 두고 간 약가방이 있어! 가방 겉면엔 뭔가 흐릿하게 보여!"],
        climaxes: [
          "드디어 다친 새를 두 손으로 폭 감쌌어! 폭신한 바구니에 살며시 담으니 새가 안심했지! 다친 날개는 나뭇가지로 살짝 받쳐 주니, 새가 짹짹 고마운 노래를 불렀어!",
          "한 발 두 발 나아가니 드디어 돗자리 주인이 나타났어! 알고 보니 저 다친 새를 돌보던 바로 그 친구였지 뭐야! \"여기 있었네, 정말 고마워!\" 친구가 활짝 웃으며 반겼어!" ],
        climaxChat: ["다친 새를 두 손으로 폭 감싸 바구니에 조심스레 담았어! 새가 안심한 듯 짹짹 노래를 불러!", "어? 드디어 돗자리 주인이 나타났어! 진짜 수의사 선생님이야! 다친 새를 보여 드렸어!"],
        echoes: [
          "그때 빈 돗자리 주인이 마침 돌아왔어! 알고 보니 새를 돌보는 수의사 선생님이었지. 다친 새를 살펴보더니 \"금방 다시 날 수 있겠어!\" 하고 웃었어.",
          "돗자리 주인이 고맙다며 도시락을 나눠 줬어! 다친 새 이야기도 도란도란 들려주었지. 이제 다 같이 그 새를 돌봐 주기로 했어." ],
        echoChat: ["빈 돗자리 주인이 돌아왔어! 새를 돌보는 수의사 선생님이었어!", "수의사 선생님이 새를 돌봐 줘서 고맙다며 도시락을 나눠 줬어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "수의사 선생님한테 새를 어떻게 건넬까?", options: [
              { id: "friendship.ep3.rest0.a", display: "🐦 두 손으로 조심조심 건네자!", value: "두 손으로 조심조심 건네기",
                result: "조심조심 새를 전해 드렸어! 수의사 선생님이 다친 날개를 다정하게 치료해 주셨어." },
              { id: "friendship.ep3.rest0.b", display: "🧺 바구니째 살며시 드리자!", value: "바구니째 살며시 드리기",
                result: "살며시 바구니를 전해 드렸어! 수의사 선생님이 다친 날개를 다정하게 치료해 주셨어." } ] },
            { question: "도시락을 어떻게 먹을까?", options: [
              { id: "friendship.ep3.rest1.a", display: "🍱 돗자리에 둘러앉아 먹자!", value: "돗자리에 둘러앉아 먹기",
                result: "둘러앉으니 도시락이 더 맛있어!" },
              { id: "friendship.ep3.rest1.b", display: "🥢 한 입씩 서로 먹여 주자!", value: "한 입씩 서로 먹여 주기",
                result: "아~! 서로 먹여 주니 까르르 웃음이 났어." } ] },
          ],
          farewell: [
            { question: "우리 어떻게 헤어질까?", options: [
              { id: "friendship.ep3.bye0.a", display: "🙇 수의사 선생님에게 새를 부탁하자!", value: "꾸벅 인사하고 새를 부탁하기" },
              { id: "friendship.ep3.bye0.b", display: "👋 새한테 손 흔들자!", value: "새한테도 손 흔들기" } ] },
            { question: "수의사 선생님과 어떻게 인사할까?", options: [
              { id: "friendship.ep3.bye1.a", display: "🤝 새를 잘 부탁한다고 손을 잡자!", value: "새를 잘 부탁한다고 손 잡기" },
              { id: "friendship.ep3.bye1.b", display: "👋 돗자리에서 손을 흔들자!", value: "돗자리에서 손 흔들기" } ] },
          ],
        },
        farewells: [
          "수의사 선생님이 손을 흔들며 말했어. \"고마워! 놀이터에도 놀러 오렴~\" 두근두근, 마음이 설렜어!",
          "친구가 손가락을 걸며 말했어. \"우리, 놀이터에서 또 만나자~\" 두근두근, 마음이 설렜어!" ],
        summaries: [
          "소풍 언덕에서 친구들이 날개 다친 작은 새를 걱정하고 있었어. {주인공:이는} 그 새를 돌봐 주기로 했지. 미끄러운 비탈 풀도, 새를 놀래킨 거센 바람도 조심조심 넘겼어! 둥지에 새를 옮긴 오늘이 그대로 그림책이 됐어.",
          "소풍 언덕에 주인 없는 돗자리가 덩그러니 놓여 있었어. {주인공:이는} 그 주인을 찾아 주기로 했지. 미끄러운 비탈 풀도, 돗자리를 두둥실 띄운 바람도 붙잡았어! 도시락을 함께 연 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["다친 새는 다시 날 수 있을까?", "날개 다친 작은 새", "소풍 언덕의 아기 새"],
          ["이 돗자리 주인은 누구일까?", "덩그러니 놓인 돗자리", "주인 없는 돗자리의 비밀"] ],
        bookIntro: [
          "바람이 솔솔 부는 소풍 언덕에 알록달록 돗자리가 펼쳐져 있다. {주인공:이가} 콧노래를 부르며 언덕을 폴짝폴짝 올라온다",
          "바람이 솔솔 부는 소풍 언덕에 알록달록 돗자리가 펼쳐져 있다. {주인공:이가} 콧노래를 부르며 언덕을 폴짝폴짝 올라온다" ],
        bookEnding: [
          "다시 힘을 낸 작은 새가 포르르 하늘로 날아오른다. 뿌듯한 마음을 안고 소풍 언덕의 하루가 포근하게 닫힌다",
          "주인을 찾은 돗자리에 둘러앉아 도란도란 도시락을 나눈다. 배도 마음도 든든한 채 언덕을 내려오는 저녁이다" ] },
    ],
    goals: [
      // [helpee pages 2026-07-17] v2 20p 페이지맵의 beat 실등장 기준(발견 p3~4·결심 p5·위기 p10~13·절정 p14~18·엔딩 p20).
      //   beat가 helpee를 범용 "친구"로 지칭해 이름포함 판정이 p5·p14만 잡음 → 이 힌트가 등장판정의 주 소스.
      //   구 값 [4,5,15,16,17,18]은 옛 템플릿 기준이라 위기 구간 미커버(라이브 helpee 드리프트 근본원인).
      // [trait 정화 2026-07-18] friendship은 traitByWorld가 항상 이겨 trait이 실행되지 않는 폴백이지만,
      //   같은 결함(감정어 → 초상 고정)이 데이터에 남아 있으면 world가 늘거나 폴백을 타는 순간 재발한다. 함께 중립화.
      { id: "friendship.goal.0", helpee: { name: "새 친구", trait: "주인공과 같은 또래의 친구 — 크고 동그란 눈",
          traitByWorld: { animal: "하늘색 아기 토끼 — 크림색 배와 발, 쫑긋 세워 올린 긴 귀, 목에 노란 손수건, 크고 동그란 눈",
                          human: "주인공과 같은 키의 또래 아이 — 밤색 단발머리, 노란 티셔츠에 하늘색 멜빵바지, 크고 동그란 눈" },
          pages: [3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20] }, label: "새 친구랑 손잡기", qFrag: "새 친구한테 먼저 다가가 볼까", display: "🤝 새로운 친구랑 손을 잡자!", value: "새 친구랑 손잡고 놀기",
        result: "좋아, 새 친구한테 다가가 보자! 두근두근, 떨리지만 우리가 함께잖아!" },
      { id: "friendship.goal.1", helpee: { name: "속상한 친구", trait: "주인공과 같은 또래의 친구 — 크고 동그란 눈",
          traitByWorld: { animal: "연갈색 아기 다람쥐 — 크림색 배, 복슬복슬 큰 꼬리, 빨간 스카프, 크고 동그란 눈",
                          human: "주인공과 같은 키의 또래 아이 — 까만 양갈래 머리, 초록 원피스, 크고 동그란 눈" },
          pages: [3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20] }, label: "속상한 친구 웃게 하기", qFrag: "속상한 친구를 웃게 해 줄까", display: "😊 속상한 친구를 웃게 하자!", value: "속상한 친구를 웃게 하기",
        result: "좋아, 친구를 웃게 해 주자! 어떤 웃음이 좋을까?" },
      { id: "friendship.goal.2", label: "모래성 쌓기", qFrag: "커다란 모래성을 같이 쌓을까", display: "🏰 모래성을 쌓자!", value: "커다란 모래성을 함께 쌓기",
        result: "좋아, 모래성을 쌓자! 어떤 성이 될까, 신난다!" },
      { id: "friendship.goal.3", label: "간식 나누기", qFrag: "맛있는 간식을 나눠 볼까", display: "🍬 간식을 나눠주자!", value: "맛있는 간식을 친구랑 나누기",
        result: "좋아, 간식을 나누자! 나눠 먹으면 두 배로 맛있어!" },
      // [골든템플릿 v2 2026-07-14] 시드1 전용 목표 — 회전으로는 안 나오는 조합이라 GOAL_PAIR_INDEX로 지정.
      //   세 번째 친구는 절정(나무 위)에서 발견되므로 helpee(초반 페이지 주입) 없이 둔다.
      { id: "friendship.goal.4", label: "세 번째 친구 찾기", qFrag: "사라진 세 번째 친구를 찾아볼까", display: "🔍 친구를 찾아보자!", value: "사라진 세 번째 친구를 찾기",
        result: "좋아, 세 번째 친구를 찾아보자! 단서를 찾아볼까?" },
      // [골든템플릿 v2 2026-07-14] 시드2 전용 목표. 소외된 친구는 이야기 내내 함께 있으므로 helpee 없이 프로즈에서 직접 지칭.
      { id: "friendship.goal.5", label: "팀에 껴 주기", qFrag: "마지막에 남은 친구를 팀에 껴 줄까", display: "🤝 우리 팀에 초대하자!", value: "마지막에 남은 친구를 우리 팀에 껴 주기",
        result: "좋아, 친구를 우리 팀에 껴 주자! 다정하게 다가가 보자!" },
      // [골든템플릿 v2 2026-07-14] 시드3 전용 목표 — GOAL_PAIR_INDEX.friendship[3]=[6,7].
      //   다친 새는 이야기 내내 함께 있으므로(bi0) helpee 없이 프로즈에서 직접 지칭. 돗자리 주인은 절정에서 발견(helpee 없음).
      { id: "friendship.goal.6", label: "다친 새 도와주기", qFrag: "날개 다친 새를 도와줄까", display: "🐦 새를 먼저 도와주자!", value: "날개 다친 작은 새를 도와주기",
        result: "좋아, 다친 새를 도와주자! 놀라지 않게 조심조심 다가가 볼까?" },
      { id: "friendship.goal.7", label: "돗자리 주인 찾기", qFrag: "빈 돗자리 주인을 찾아볼까", display: "🧺 돗자리 주인을 먼저 찾아보자!", value: "빈 돗자리의 주인을 찾아 주기",
        result: "좋아, 돗자리 주인을 찾아보자! 단서를 하나씩 살펴볼까?" },
    ],
    helpers: [
      { id: "friendship.helper.0", art: "크림색 짧은 털 강아지 — 갈색 늘어진 귀, 통통한 몸, 빨간 목줄", label: "강아지", introFrag: "강아지가 멍멍! 신나서 달려왔어", qFrag: "강아지랑 같이 할까", display: "🐶 강아지랑 같이 하자!", value: "꼬리 흔드는 강아지랑 함께 하기",
        result: "강아지가 꼬리를 살랑살랑 흔들며 우리와 함께 할 준비를 하고 있어." },
      { id: "friendship.helper.1", art: "흰 아기 고양이 — 회색 줄무늬 꼬리, 분홍 코, 동그란 눈", label: "아기 고양이", introFrag: "아기 고양이가 야옹, 살금살금 다가왔어", qFrag: "아기 고양이랑 같이 할까", display: "🐱 아기 고양이랑 같이 하자!", value: "야옹야옹 아기 고양이랑 함께 하기",
        result: "아기 고양이가 부드럽게 몸을 비비며 우리와 함께할 준비를 했어! 부드러운 털이 참 포근해." },
      { id: "friendship.helper.2", art: "갈색 작은 참새 — 줄무늬 날개, 짧은 부리, 통통한 몸", label: "참새", introFrag: "참새가 짹짹! 포르르 날아와 앉았어", qFrag: "참새랑 같이 할까", display: "🐦 참새랑 같이 하자!", value: "짹짹 참새랑 함께 하기",
        result: "참새가 짹짹! 하늘을 날며, 우리에게 반갑게 인사했어!" },
      { id: "friendship.helper.3", art: "노란 아기 오리 — 주황 부리와 물갈퀴, 솜털 같은 몸", label: "아기 오리", introFrag: "아기 오리가 뒤뚱뒤뚱 걸어왔어", qFrag: "아기 오리랑 같이 할까", display: "🦆 아기 오리랑 같이 하자!", value: "뒤뚱뒤뚱 아기 오리랑 함께 하기",
        result: "아기 오리가 뒤뚱뒤뚱 다가와 우리 곁에 섰어." },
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
      // [골든템플릿 v2] Q7 단일 위기 — 동료활약 솔루션(강아지/아기 고양이 = helperPairForSeed(0)).
      //   cs4 = s0 bi1(웃게하기) 속마음 · cs5 = s0 bi0(손잡기) 정글짐. item은 result에 실제 등장하는 명사(mustInclude 커버).
      { crisis: "친구가 오히려 더 시무룩해짐 — 진짜 속마음을 알아야 함",
        crisisIntro: "웃겨 주려 했는데~ 친구가 오히려 더 시무룩해졌어! 진짜 속마음을 알아야 할 것 같아.",
        crisisIntroChat: "친구가 오히려 더 시무룩해졌어! 진짜 속마음이 궁금해.",
        crisisQuestion: "친구 마음을 어떻게 알 수 있을까?",
        solutions: [
          // [결정2 2026-08-03] v7이 display·value를 "친구를 안아 주기"로 옮겼는데 result만 안 따라와
          //   **안는 주체가 동물**로 남아 있었다(아이가 친구를 안겠다고 골랐는데 강아지가 안김).
          //   result를 아이 주체로 되돌리되 item(무릎·속마음)은 result에 그대로 남긴다 — mustInclude 계약.
          { id: "friendship.cs4.s0", display: "🐶 강아지와 친구를 안아주자!", value: "강아지랑 친구를 안아 주기", item: "무릎",
            result: "강아지랑 같이 친구를 폭 안아 줬어. 무릎에 얼굴을 묻고 있던 친구가 조용히 입을 열었어. \"사실은… 그네를 못 타서 속상했어.\"",
            bookFrag: "친구를 폭 안아 주자 강아지도 곁에 바짝 붙었어요.\n그러자 친구가 조용히 입을 열었지요." },
          { id: "friendship.cs4.s1", display: "🐱 고양이와 친구를 꼭 안아 주자!", value: "고양이랑 꼭 안아 주기", item: "속마음",
            result: "고양이랑 같이 친구를 꼭 안아 줬어. 친구가 조용히 속마음을 말했어. \"사실은… 그네를 못 타서 속상했어.\"",
            bookFrag: "친구를 꼭 안아 주자 고양이도 곁에 바짝 붙었어요.\n그러자 친구가 속마음을 꺼냈지요." },
          { id: "friendship.cs4.s2", display: "🫂 강아지와 조용히 기다려 주자!", value: "강아지랑 나란히 앉아 기다리기", item: "용기",
            result: "강아지와 함께 조용히 옆에서 기다려 줬어. 친구가 용기를 내서 말했어. \"사실은… 그네를 못 타서 속상했어.\"",
            bookFrag: "강아지와 함께 조용히 곁에서 기다려 주었어요.\n그러자 친구가 용기를 냈지요." },
          { id: "friendship.cs4.s3", display: "👀 고양이와 친구 눈을 맞추자!", value: "고양이랑 눈 맞추기", item: "눈빛",
            result: "고양이가 친구를 가만히 바라봤어. 따뜻한 눈빛에 친구가 용기를 내서 말했어. \"사실은… 그네를 못 타서 속상했어.\"",
            bookFrag: "고양이가 친구를 가만히 바라봐 주었어요.\n따뜻한 눈빛에 친구가 용기를 냈지요." } ] },
      { crisis: "정글짐 중간에서 친구 발이 미끄러짐",
        crisisIntro: "한 칸씩 건너는데~ 정글짐 중간에서 친구 발이 미끄러졌어! 얼른 붙잡지 않으면 큰일이야!",
        crisisIntroChat: "앗, 정글짐 가운데에서 친구 발이 미끄러졌어!",
        crisisQuestion: "어떻게 구해 주지?",
        solutions: [
          { id: "friendship.cs5.s0", display: "🐶 강아지랑 끌어올리자!", value: "강아지랑 영차 끌어올리기", item: "영차",
            result: "강아지랑 영차! 친구 손을 꼭 잡고 올라올 수 있게 도와줬어!",
            bookFrag: "영차!\n친구 손을 꼭 잡아 끌어올리고, 강아지도 힘을 보탰어요!" },
          { id: "friendship.cs5.s1", display: "🐱 고양이랑 끌어올리자!", value: "고양이랑 영차 끌어올리기", item: "친구 손",
            result: "고양이랑 영차! 친구 손을 꼭 잡고 올라올 수 있게 도와줬어!",
            bookFrag: "영차!\n친구 손을 꼭 잡아 끌어올리고, 고양이도 힘을 보탰어요!" },
          { id: "friendship.cs5.s2", display: "🏖️ 강아지랑 모래 쿠션을 만들자!", value: "강아지랑 모래 쿠션 쌓아 주기", item: "모래 쿠션",
            result: "강아지가 푹신한 모래 쿠션을 만들어 줬어. 친구가 안전하게 내려올 수 있었어!",
            bookFrag: "강아지가 푹신한 모래 쿠션을 만들어 주어, 친구가 사뿐 내려왔어요!" },
          { id: "friendship.cs5.s3", display: "🤝 고양이와 손을 잡아 주자!", value: "고양이랑 친구 손 붙들기", item: "앞발",
            result: "고양이가 앞발을 쭉 뻗어 친구 손을 잡아 줬어!",
            bookFrag: "고양이가 앞발을 쭉 뻗어 친구 손을 꼭 잡아 주었어요!" } ] },
      // [골든템플릿 v2] 시드1 단일 위기 — 동료활약(아기 고양이/참새 = helperPairForSeed(1)). cs6=s1A 파도 / cs7=s1B 나무 위.
      //   solutions 4개 = 동료별 [고양이.m0, 참새.m0, 고양이.m1, 참새.m1]. 해결은 '수단'만 —
      //   목표 달성(모래성 완성·친구 발견)은 절정(climaxes)이 소유한다.
      { crisis: "파도가 더 세져 모래성과 깃발이 무너질 위기",
        crisisIntro: "파도가 더 세져서 애써 막은 것도 와르르 무너졌어! 성 꼭대기 깃발이 아슬아슬해!",
        crisisIntroChat: "앗, 그럼에도 파도에 성이 와르르 부서질 것 같아! 꼭대기 깃발이 아슬아슬해!",
        crisisQuestion: "어떻게 성을 지킬까?",
        solutions: [
          { id: "friendship.cs6.s0", display: "🐱 고양이랑 깃대를 잡자!", value: "고양이랑 깃대 붙잡기", item: "깃대",
            result: "아기 고양이가 깃대를 앞발로 꼭 붙잡아 주니, 깃발이 쓰러지지 않았어!",
            bookFrag: "아기 고양이가 깃대를 꼭 붙잡았어요." },
          { id: "friendship.cs6.s1", display: "🐦 참새랑 모래를 더 쌓자!", value: "참새랑 모래 더 쌓기", item: "모래",
            result: "참새가 무너진 곳을 콕콕 알려 줘서 모래를 채워 성을 다시 튼튼하게 만들었어.",
            bookFrag: "참새가 무너진 곳을 콕콕 알려 주어, 모래를 채워 성을 다시 튼튼하게 만들었어요!" },
          { id: "friendship.cs6.s2", display: "🏖️ 고양이랑 모래벽을 쌓자!", value: "고양이랑 모래벽 쌓기", item: "모래벽",
            result: "아기 고양이랑 앞발로 튼튼한 모래벽을 쌓았어! 파도가 와도 성이 끄떡없어!",
            // 🔴 조각에 주어가 없어 **가장 가까운 주어가 주인공**이 됐다 — 사람 아이에게 앞발이
            //    생겼다(2026-10-05 입말 렌즈). `%SOL1_ACT%`는 완결 문장이 통째로 들어오는
            //    자리라 조각이 **제 주어를 들고** 있어야 한다. 영어 짝은 이미 맞다
            //    (`with the kitten's paws`). 챗 문구·카드 그림은 불변.
            bookFrag: "아기 고양이가 앞발로 거들어, 튼튼한 모래벽을 쌓았어요!\n파도가 와도 끄떡없었지요!" },
          { id: "friendship.cs6.s3", display: "🍃 참새랑 나뭇잎 지붕을 덮자!", value: "참새랑 나뭇잎 지붕 덮기", item: "지붕",
            result: "참새가 커다란 잎으로 성 위에 지붕을 덮어 줬어! 파도가 튕겨 나갔어!",
            bookFrag: "참새가 커다란 잎으로 성 위에 지붕을 덮어 주어, 파도가 튕겨 나갔어요!" } ] },
      { crisis: "쫓던 발자국이 끊기고 나무 위에서 부스럭 소리가 남",
        crisisIntro: "따라가던 발자국이 갑자기 뚝 끊겼어! 대신 나무 위에서 부스럭 소리가 나!",
        crisisIntroChat: "대신 나무 위에서 부스럭 소리가 나!",
        crisisQuestion: "나무 위를 어떻게 확인하지?",
        solutions: [
          { id: "friendship.cs7.s0", display: "🐱 고양이랑 나무를 타자!", value: "고양이랑 나무 타기", item: "나뭇가지",
            result: "아기 고양이가 나무 위를 올라가 나뭇가지 사이를 살폈어! 숨어 있던 친구를 찾았어!",
            bookFrag: "아기 고양이가 나무 위로 올라가 나뭇가지 사이를 살펴보았어요!" },
          { id: "friendship.cs7.s1", display: "🐦 참새랑 하늘에서 확인하자!", value: "참새랑 하늘에서 찾기", item: "하늘",
            result: "참새가 하늘 높이 포르르 날아올랐어. \"저기 있어!\" 참새가 나뭇가지 사이에 있는 친구를 알려 줬어!",
            bookFrag: "참새가 하늘 높이 포르르 날아올라 나뭇가지 사이를 콕 짚어 주었어요!" },
          { id: "friendship.cs7.s2", display: "🧶 고양이랑 실을 따라가자!", value: "고양이랑 털실 따라가기", item: "털실",
            result: "아기 고양이가 나뭇가지에 걸린 털실을 발견했어! 털실을 따라가니 친구가 숨어 있었어!",
            bookFrag: "아기 고양이가 나뭇가지에 걸린 털실을 찾아냈어요!\n털실이 위로 이어져 있었지요!" },
          { id: "friendship.cs7.s3", display: "🎵 참새랑 노래를 부르자!", value: "참새랑 노래로 부르기", item: "노랫소리",
            result: "참새가 고운 노랫소리를 들려주자, 친구가 쏙 고개를 내밀었어!",
            bookFrag: "참새가 고운 노랫소리를 들려주자, 나무 위가 조용히 움직였어요!" } ] },
      // [골든템플릿 v2] 시드2 단일 위기 — 동료활약(참새/아기 오리 = helperPairForSeed(2)). cs8=s2A 격려 / cs9=s2B 간식 모자람.
      //   solutions 4개 = 동료별 [참새.m0, 오리.m0, 참새.m1, 오리.m1]. 해결은 '수단'만 —
      //   목표 달성(친구가 팀이 됨·모두 나눠 먹음)은 절정(climaxes)이 소유한다.
      { crisis: "친구가 놀라 굳어 버리고 다른 친구들이 실망함",
        crisisIntro: "친구가 너무 놀라 그만 움찔 굳어 버렸어! 다른 친구들이 \"에이~\" 하고 실망했어!",
        crisisIntroChat: "친구가 움찔하며 다시 굳어 버렸어. 용기가 필요한 것 같아!",
        crisisQuestion: "용기를 낼 수 있게 어떻게 도울까?",
        solutions: [
          { id: "friendship.cs8.s0", display: "🐦 참새랑 응원을 하자!", value: "참새랑 응원해 주기", item: "응원",
            result: "참새가 \"넌 할 수 있어!\" 하고 응원하자 친구가 방긋 웃었어!",
            bookFrag: "참새가 “넌 할 수 있어!” 하고 응원하자 친구가 방긋 웃었어요!" },
          { id: "friendship.cs8.s1", display: "🦆 오리랑 같이 응원하자!", value: "아기 오리랑 꽥꽥 응원하기", item: "꽥꽥",
            result: "아기 오리가 \"꽥꽥!\" 힘껏 응원하자 친구가 자신 있게 앞으로 나섰어.",
            bookFrag: "아기 오리가 “꽥꽥!” 힘껏 응원하자 친구가 자신 있게 앞으로 나섰어요!" },
          { id: "friendship.cs8.s2", display: "👏 참새랑 박수를 쳐 주자!", value: "참새랑 박수 맞춰 주기", item: "박수",
            result: "참새가 짹짹 박수를 치자 친구가 씩 웃으며 다시 공을 바라봤어. 마음이 조금 더 가벼워진 것 같아!",
            bookFrag: "참새가 짹짹 박수를 치자 친구가 씩 웃으며 다시 공을 바라보았어요!" },
          { id: "friendship.cs8.s3", display: "🪶 오리 날개로 토닥여 주자!", value: "아기 오리 날개로 토닥여 주기", item: "날개",
            result: "아기 오리가 포근한 날개로 친구를 토닥여 주자 친구가 용기를 내며 미소를 지었어.",
            bookFrag: "아기 오리가 포근한 날개로 토닥여 주자 친구가 용기 내어 미소 지었어요!" } ] },
      { crisis: "간식이 딱 하나 모자라 마지막 친구가 못 받게 됨",
        crisisIntro: "주머니도 텅, 바구니도 텅! 마지막 친구만 간식을 못 받게 생겼어!",
        crisisIntroChat: "주머니도 텅, 바구니도 텅 비었어! 혼자 있던 친구가 다시 고개를 숙였어.",
        crisisQuestion: "어떻게 하지?",
        solutions: [
          { id: "friendship.cs9.s0", display: "🐦 참새랑 물어다 주자!", value: "참새랑 간식 물어다 주기", item: "간식 한 톨",
            result: "참새가 저쪽 풀숲에서 간식 한 톨을 찾아 물어다 친구에게 건넸어!",
            bookFrag: "참새가 풀숲에서 산딸기를 찾아 친구 앞에 톡 놓아 주었어요!" },
          { id: "friendship.cs9.s1", display: "🦆 오리랑 주변을 찾아보자!", value: "아기 오리랑 주변 찾아보기", item: "주변",
            result: "아기 오리가 뒤뚱뒤뚱 주변을 살펴보다가, 풀숲 사이에 남은 간식 하나를 발견했어!",
            bookFrag: "아기 오리가 뒤뚱뒤뚱 살펴보다 풀숲 사이 남은 간식 하나를 찾아냈어요!" },
          { id: "friendship.cs9.s2", display: "🍓 참새랑 열매를 따 오자!", value: "참새랑 산딸기 따 오기", item: "산딸기",
            result: "참새가 나무 위에서 빨간 산딸기를 톡 따서 친구에게 건넸어!",
            bookFrag: "참새가 나무 위에서 빨간 산딸기를 톡 따서 친구에게 건네주었어요!" },
          { id: "friendship.cs9.s3", display: "🫧 오리랑 반씩 나누자!", value: "아기 오리랑 간식 반씩 나누기", item: "반쪽",
            result: "아기 오리가 간식을 똑 반으로 나누자, 친구가 반쪽을 받고 활짝 웃었어!",
            bookFrag: "아기 오리가 아껴 둔 간식을 똑 나누자, 친구가 반쪽을 받고 활짝 웃었어요!" } ] },
      // [골든템플릿 v2] 시드3 단일 위기 — 동료활약(아기 오리/강아지 = helperPairForSeed(3)). cs10=s3A 다친 새 / cs11=s3B 돗자리 주인.
      //   solutions 4개 = 동료별 [오리.m0, 강아지.m0, 오리.m1, 강아지.m1]. 해결은 '수단'만 —
      //   목표 달성(새를 안전하게 감쌈·주인을 찾음)은 절정(climaxes)이 소유한다.
      { crisis: "새가 놀라 언덕 아래로 데굴데굴 굴러 도망감",
        crisisIntro: "그런데 새가 화들짝 놀라 언덕 아래로 데굴데굴 굴러 도망갔어! 얼른 뒤쫓지 않으면 놓쳐 버려!",
        crisisIntroChat: "앗! 새가 화들짝 놀라며 언덕 아래로 데굴데굴 굴렸어!",
        // [2026-07-17 인과 검수] "뒤쫓지?" → "붙잡지?" — 해법 4개가 전부 '앞에서 막기/받기'라 질문 동사 정합 (편집장 확정)
        crisisQuestion: "굴러가는 새를 어떻게 붙잡지?",
        solutions: [
          { id: "friendship.cs10.s0", display: "🦆 오리랑 앞을 막자!", value: "아기 오리랑 길목을 막기", item: "길목",
            result: "아기 오리가 뒤뚱뒤뚱 달려가 길목을 막았어!",
            bookFrag: "아기 오리가 뒤뚱뒤뚱 달려가 길목을 막아 주었어요!" },
          { id: "friendship.cs10.s1", display: "🐶 강아지랑 앞을 막자!", value: "강아지랑 길목 막기", item: "길목",
            result: "강아지가 뛰어내려가 살살 길목을 막아섰어!",
            bookFrag: "강아지가 재빨리 뛰어 내려가 살살 길목을 막아섰어요!" },
          { id: "friendship.cs10.s2", display: "🪶 오리랑 넓은 날개로 안아 주자!", value: "아기 오리랑 날개로 받아 주기", item: "날개",
            result: "아기 오리가 큰 날개를 쫙 펼쳐 미끄러지는 새를 부드럽게 받아냈어!",
            bookFrag: "아기 오리가 큰 날개를 쫙 펼쳐 굴러오는 새를 부드럽게 받아 냈어요!" },
          { id: "friendship.cs10.s3", display: "🧣 강아지랑 목도리를 펼치자!", value: "강아지랑 목도리 펼치기", item: "목도리",
            result: "강아지가 폭신한 목도리를 물어다 쫙 펼쳐 굴러오는 새를 받아 냈어!",
            bookFrag: "강아지가 폭신한 목도리를 물어다 쫙 펼쳐, 굴러오는 새를 받아 냈어요!" } ] },
      { crisis: "바람에 이름표까지 날아가 버림",
        crisisIntro: "그런데 바람이 휭! 흐릿한 이름표까지 팔랑 날아가 버렸어! 이제 주인을 찾을 방법이 하나도 없어!",
        crisisIntroChat: "그때 바람이 휭! 청진기 그림이 풀숲으로 날아가 버렸어!",
        crisisQuestion: "어떻게 하지?",
        solutions: [
          { id: "friendship.cs11.s0", display: "🦆 오리랑 달려가서 찾자!", value: "아기 오리랑 날아간 그림 찾기", item: "그림",
            result: "아기 오리가 뒤뚱뒤뚱 달려가 바람에 떨어진 그림을 콕 물어 왔어!",
            bookFrag: "아기 오리가 뒤뚱뒤뚱 달려가 바람에 떨어진 이름표를 콕 물어 왔어요!" },
          { id: "friendship.cs11.s1", display: "🐶 강아지랑 냄새로 찾자!", value: "강아지랑 냄새 길 따라가기", item: "냄새 길",
            result: "강아지가 킁킁 냄새를 따라 바람에 떨어진 그림을 콕 물어 왔어!",
            bookFrag: "강아지가 킁킁 냄새를 따라가 바람에 떨어진 이름표를 콕 물어 왔어요!" },
          { id: "friendship.cs11.s2", display: "🌾 오리랑 풀숲을 뒤지자!", value: "아기 오리랑 풀숲 뒤지기", item: "풀숲",
            result: "아기 오리가 부리로 풀숲을 헤치니 그림이 풀숲 사이에 콕 걸려 있었어!",
            bookFrag: "아기 오리가 부리로 풀숲을 헤치자, 이름표가 풀숲 사이에 걸려 있었어요!" },
          { id: "friendship.cs11.s3", display: "🌿 강아지랑 풀숲을 뒤지자!", value: "강아지랑 풀숲 뒤지기", item: "풀숲",
            result: "강아지가 풀숲을 헤치니 그림이 풀숲 사이에 콕 걸려 있었어!",
            bookFrag: "강아지가 풀숲을 헤치자, 이름표가 풀숲 사이에 콕 걸려 있었어요!" } ] },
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
      { id: "friendship.celebrate.0", bookFrag: "짝, 하이파이브를 했어요", label: "하이파이브", qFrag: "다 같이 하이파이브를 할까", display: "🖐️ 다 같이 하이파이브를 하자!", value: "다 같이 하이파이브하기",
        result: "짝짝 다 같이 하이파이브를 했어! 웃음이 빵 터졌어!" },
      { id: "friendship.celebrate.1", bookFrag: "두 팔을 번쩍 들고 폴짝폴짝 뛰었어요", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세 다 같이 폴짝 뛰었어! 기분이 하늘까지 올라갔어!" },
      { id: "friendship.celebrate.2", bookFrag: "씰룩씰룩 엉덩이 춤을 추었어요", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
        result: "씰룩씰룩 엉덩이 춤을 추니 다들 까르르 웃었어!" },
      { id: "friendship.celebrate.3", bookFrag: "빙글빙글 신나게 돌았어요", label: "빙글빙글", qFrag: "손잡고 빙글빙글 돌까", display: "🤝 손잡고 빙글빙글 돌자!", value: "손잡고 빙글빙글 돌기",
        result: "다 같이 손잡고 빙글빙글 돌았어! 웃음이 멈추지 않아!" },
    ],
    restActions: [
      { id: "friendship.rest.0", label: "잔디에 눕기", qFrag: "잔디에 벌러덩 누울까", display: "🍃 잔디에 벌러덩 눕자!", value: "잔디에 벌러덩 누워 쉬기",
        result: "잔디에 벌러덩! 구름이 뭉게뭉게 흘러가…" },
      { id: "friendship.rest.1", label: "나무 그늘", qFrag: "나무 그늘에 앉아 쉴까", display: "🌳 나무 그늘에 앉아 쉬자!", value: "나무 그늘에 앉아 쉬기",
        result: "나무 그늘에 앉으니까 바람이 솔솔, 시원해…" },
      { id: "friendship.rest.2", label: "곁에 앉기", qFrag: "곁에 꼭 붙어 앉을까", display: "🤗 곁에 꼭 붙어 앉자!", value: "곁에 꼭 붙어 앉아 쉬기",
        result: "곁에 꼭 붙어 앉으니까 마음이 몽글몽글 따뜻해…" },
      { id: "friendship.rest.3", label: "손잡고 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
        result: "손잡고 천천히 걸으니까 웃음이 잔잔하게 번져…" },
    ],
    farewellActions: [
      { id: "friendship.farewell.0", label: "약속", display: "🌈 또 같이 놀자고 약속하자!", value: "또 같이 놀자고 약속하기" },
      { id: "friendship.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
    ],
    frames: {
      celebrateLead: "웃음이 저절로 나와! 네 덕분이야! 기쁜 마음을 어떻게 표현할까?",
      restLead: "자꾸자꾸 웃음이 나와! 우리 잠깐 쉬어 가자…",
      restTail: "같이 뭐 하면서 쉴까?",
      farewellQuestion: "아쉽다! 헤어지기 전에 우리 뭘 할까?"
      , helperTail: "둘 다 우리랑 같이 놀고 싶대!" // 시드2 모래성·시드3 간식은 협동 놀이 + s0 "친구"는 목표 인물과 충돌[I1] → "놀기"가 4시드 정합
      , helperLead: "누구와 함께할까?",
    },
    farewellSignal: "어느새 하늘이 노을빛으로 물들었어. 친구들도 하나둘 손을 흔들며 집에 가… 우리도 갈 시간인가 봐.",
    farewellSignalChat: "어느새 하늘이 노을빛으로 물들었네. 다음엔 어떤 모험이 기다리고 있을까, 기대돼!",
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
      "오늘 정말 고마워. 네 덕분에 새 친구가 생겼어.",
      "오늘 정말 고마워. 네 덕분에 친구가 다시 웃었어.",
      "오늘 정말 고마워. 네 덕분에 모래성이 완성됐어.",
      "오늘 정말 고마워. 네 덕분에 간식이 두 배로 맛있었어.",
    ],
  },
  // [완전저작 2026-07-08] growth = 다섯 번째 저작 테마. 레지스터: 도전형 (설렘·떨림 → 연습 → 실수해도 괜찮아 → 해냄!).
  // 서사 유형이 다름: 우는 캐릭터 없음 — 동기는 "나도 해내고 싶어", 위기는 실수·꺾임, 절정은 해내는 순간.
  // 위기가 목표 종속(자전거≠노래)이라 challengeSets 8개(목표당 2개) + crisisPick 분기별.
  // [Track2 증분2 결론 2026-07-11] goals 8개(책 읽기·이야기 만들기·노래하기·춤추기·찰흙 인형 만들기·
  // 그림 그리기·두발자전거 타기·씽씽 멀리 가기) 전부 자기성취형 활동 — helpee(도움받는 인물) 마킹 대상 없음.
  // p3-20 저작 산문(companionBookProse.ts GROWTH_S0~S3_A/B) 전수 확인: 등장 개체는 주인공·%HELPER%(조력자)·
  // %ITEM%(소품)뿐, 구조/위로가 필요한 제3의 캐릭터 없음(adventure 아기 토끼·family 곰인형류와 대비).
  // "찰흙 인형"·"그림"도 완성 결과물(신규 창작)이지 이미 존재하며 도움이 필요한 대상이 아니라 helpee 제외.
  growth: {
    backgrounds: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
    greetings: [
      "안녕! 나는 밀리야. 여긴 조용조용 도서관이야. 책이 가득가득, 책 냄새가 솔솔 나!",
      "안녕! 나는 밀리야. 여긴 작은 무대야. 반짝 조명이 비추는, 두근두근 설레는 곳이야!",
      "안녕! 나는 밀리야. 여긴 미술 교실이야. 알록달록 물감이랑 말랑말랑 찰흙이 가득해!",
      "안녕! 나는 밀리야. 여긴 자전거 동산이야. 씽씽, 시원한 바람이 불어!",
    ],
    greetingsChat: ["안녕! 나는 밀리야. 여긴 조용한 도서관이야.", "안녕! 나는 밀리야. 여긴 작은 무대야.", "안녕! 나는 밀리야. 여긴 햇살 가득한 미술 교실이야.", "안녕! 나는 밀리야. 여긴 바람이 솔솔 부는 자전거 동산이야."],
    invite: {
      bubble: "나 오늘 뭔가 새로운 걸 해내고 싶은 날이야! 너랑 같이라면 용기가 백배 날 텐데!",
      question: "나랑 같이 도전해 볼래? 우리 어떻게 시작할까?",
    },
  inviteChat: "오늘은 뭔가 새로운 걸 해내고 싶어! 너랑 같이라면 힘이 불끈 날 것 같아!",
    playActions: [
      { id: "growth.play.0", bookFrag: "팔을 걷어붙이고 씩씩하게 시작했어요", label: "팔 걷기", qFrag: "팔을 걷어붙이고 시작할까", display: "💪 팔 걷어붙이고 시작!", value: "팔을 걷어붙이고 시작하기",
        result: "팔을 걷어붙이니까 힘이 불끈 나!" },
      { id: "growth.play.1", bookFrag: "후우, 크게 숨을 고르고 차근차근 시작했어요", label: "심호흡", qFrag: "크게 심호흡하고 시작할까", display: "🌬️ 크게 숨 쉬고 시작!", value: "크게 심호흡하고 시작하기",
        result: "후우, 크게 숨을 쉬니까 마음이 차분해졌어." },
      { id: "growth.play.2", bookFrag: "두 손을 짝 마주치며 파이팅을 외치고 시작했어요", label: "파이팅", qFrag: "파이팅 하이파이브로 시작할까", display: "🖐️ 하이파이브를 하자!", value: "파이팅 하이파이브로 시작하기",
        result: "짝! 하이파이브를 하니까 온몸에 용기가 번쩍!" },
      { id: "growth.play.3", bookFrag: "제자리에서 폴짝 뛰어오르고 힘차게 시작했어요", label: "제자리 점프", qFrag: "제자리 폴짝 뛰고 시작할까", display: "🐸 제자리에서 폴짝!", value: "제자리에서 폴짝 뛰고 시작하기",
        result: "폴짝! 몸도 마음도 가벼워졌어!" },
    ],
    episodes: [
      { // 시드0 (도서관) — "혼자 힘으로 해내는 도전" (A=책 완독 / B=나만의 이야기 만들기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final로 이관. growth는 자기성취형(helpee 없음) — 도우는 대상이 아니라 '해내는 나'.
        sense: "어? 두꺼운 책 한 권이 눈에 딱 들어와! 옆 책상엔 빈 공책도 펼쳐져 있어.",
        senseChat: "어? 저기 커다란 책장이 눈앞에 있어!⏎두꺼운 책도 있고, 새하얀 공책은 반짝거려.",
        senseQuestion: "뭘 먼저 살펴볼까?",
        approaches: [
          { id: "growth.explore.0.a", bookFrag: "두꺼운 책을 살며시 펼쳐 보았어요", display: "📖 두꺼운 책을 펼쳐 보자!", value: "두꺼운 책을 펼쳐 보기",
            result: "두꺼운 책을 펼치자 재미있는 그림과 글자가 가득해!" },
          { id: "growth.explore.0.b", bookFrag: "빈 공책을 한 장 한 장 넘겨 보았어요", display: "✏️ 빈 공책을 살펴보자!", value: "빈 공책을 살펴보기",
            result: "새하얀 종이가 \"무엇을 써 볼까?\" 하고 속삭이는 것 같아!" } ],
        situation: "도서관은 쥐 죽은 듯 조용~ 두꺼운 책도, 새하얀 공책도 나를 기다려. 나 혼자 힘으로 해내는 도전이야!",
        situationChat: "재미있는 책도 있고, 새 공책도 있어! 오늘은 하나를 끝까지 해보자!",
        goalQuestion: "우리 어떤 도전을 할까?",
        crisisPick: [[0, 1], [2, 3]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [16, 17], // v2 Q7 단일 위기: A=글씨 빽빽·지침(cs16) / B=머릿속 하얘짐(cs17)
        goalResults: [
          "좋아, 이 책을 끝까지 읽어 보자! 첫 장을 펼쳤어!",
          "좋아, 나만의 이야기를 써 보자! 연필을 꼭 쥐었어!" ],
        // Q5 걸림돌·놀이 (시드 공유, 도구 없음) — 연필 굴리기. 에코는 목표별
        obstaclePlay: {
          bubble: "앗, 자리로 가는 길목을 커다란 책수레가 떡 막았어! 바퀴가 삐그덕삐그덕, 도서관이라 큰 소리도 못 내!",
          bubbleChat: "앗, 그런데 창가 책상으로 가는데 커다란 책수레가 길을 딱 가로막고 있어!",
          question: "책상까지 어떻게 갈까?",
          // [§11.2 재저작 2026-07-22, ST-B 배정표 A.2] 옛 B "수레를 살살 밀어 옮기자"는 게임(통과)과
          // 모순이라 통과 동사로 재저작 — A=밑으로 기어가기(숙이기) / B=옆으로 폴짝(점프). 둘 다 조용히 통과.
          options: [
            { id: "growth.ep0.obstacle.a", bookFrag: "납작 엎드려 수레 밑으로 쏙 기어갔어요", display: "🐛 수레 밑을 살금살금 기어가자!", value: "수레 밑으로 살금 기어가기", result: "수레 밑으로 쏙! 먼지가 코를 간질여도 꾹 참았어." },
            { id: "growth.ep0.obstacle.b", bookFrag: "숨을 참고 수레 옆으로 폴짝 지나갔어요", display: "🦘 수레 옆으로 폴짝 지나가자!", value: "수레 옆으로 폴짝 지나가기", result: "폴짝! 소리 없이 수레 옆을 지나갔어. 뿌듯해서 깔깔 웃음이 났어." } ],
          echoes: [
            ["수레 밑을 쏙 빠져나와 책 앞에 앉았어.", "수레 옆으로 폴짝 지나가 책 앞에 앉았어."],
            ["수레 밑을 쏙 빠져나와, 드디어 공책 앞에 앉았어. 바람이 살랑, 창문을 스치고 지나가.", "수레 옆으로 폴짝 지나가, 드디어 공책 앞에 앉았어. 바람이 살랑, 창문을 스치고 지나가."] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (id: growth.ep0.mid{branch}.{a|b})
        mids: [
          { question: "어떻게 읽지?", options: [
            { id: "growth.ep0.mid0.a", bookFrag: "그림을 보고 뜻을 가만히 짐작해 보았어요", display: "📔 그림을 자세히 보자!", value: "그림을 보고 알아맞혀 보기", result: "그림을 보고 알아맞혀 보는데~" },
            { id: "growth.ep0.mid0.b", bookFrag: "아는 글자부터 한 자씩 또박또박 읽었어요", display: "🔤 아는 글자부터 읽어 보자!", value: "아는 글자부터 읽어 보기", result: "아는 글자부터 한 자씩 읽어 보는데~" } ] },
          { question: "어떻게 이야기를 이어 갈까?", options: [
            { id: "growth.ep0.mid1.a", bookFrag: "책장을 뒤져 힌트를 찾아보았어요", display: "📚 책에서 힌트를 찾자!", value: "책에서 힌트를 찾기", result: "힌트를 찾아보니~" },
            { id: "growth.ep0.mid1.b", bookFrag: "다음 장면을 가만히 그려 보았어요", display: "💭 다음 장면을 상상해 보자!", value: "다음 장면을 상상해 보기", result: "다음 장면을 가만히 떠올려 보니~" } ] } ],
        glimpses: [
          "반쯤 읽었는데~ 어려운 단어가 턱 나왔어! 무슨 뜻인지 하나도 모르겠어.",
          "첫 문장은 술술 썼어! 그런데 다음 이야기가 뭘 써야 할지 하나도 안 떠올라." ],
        glimpseChat: ["책을 한참 읽는데 처음 보는 어려운 단어가 나왔어! 이게 무슨 뜻일까?", "첫 문장은 술술 써졌어! 그런데 그다음 이야기가 도무지 떠오르지 않아. 창밖에서 새가 짹짹거려."],
        climaxes: [
          "\"다 읽었다!\" 마지막 장을 넘기며 외치자 마음이 뿌듯 차올랐어!",
          "\"완성!\" 나만의 이야기책이 뚝딱 만들어졌어! 표지에 내 이름도 큼직하게 썼어!" ],
        climaxChat: ["드디어 마지막 장까지 다 읽었어! 정말 뿌듯한 순간이야!", "\"다 썼다!\" 세상에 하나뿐인 내 책이 완성됐어! 표지엔 내 이름이 반짝! 손끝이 간질간질해."],
        echoes: [
          "선생님이 반짝이는 스티커를 붙여 주셨어! 옆 책상에선 다른 친구가 빈 공책에 자기만의 이야기를 쓱쓱 써 내려가고 있어!",
          "선생님이 맨 앞자리에 책을 꽂아 주셨어! 옆자리 친구는 두꺼운 책을 마지막 장까지 넘기며 읽고 있어!" ],
        echoChat: ["선생님이 활짝 웃으며 반짝이는 스티커를 선물해 주셨어!", "선생님이 \"멋진 작가님!\" 하며 내 책을 책장 맨 앞에 꽂아 주셨어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 내가 해낸 자리·만든 것을 **다음 사람에게 남기고 가기**.
        //   growth는 helpee가 없어 인사할 대상이 없다. 처음엔 "스스로 하이파이브" 류 자기 위로로 닫았으나 밋밋했고(편집장 판정),
        //   이 테마의 감동은 "혼자 뿌듯"이 아니라 "내가 만든 게 남는다"라 판단해 방향을 틀었다(2026-07-18).
        //   예외: 시드3B(언덕 꼭대기)는 남길 물건이 없어 일반 마무리로 둔다.
        closing: {
          rest: [
            { question: "받은 스티커를 어디에 붙여 볼까?", options: [
              { id: "growth.ep0.rest0.a", display: "📖 책 표지에 콕 붙이자!", value: "스티커를 책 표지에 붙이기",
                result: "콕! 책이 더 특별해진 것 같아!" },
              { id: "growth.ep0.rest0.b", display: "✋ 손등에 콕 붙이자!", value: "스티커를 손등에 붙이기",
                result: "손등에서 반짝! 볼 때마다 뿌듯해." } ] },
            { question: "내 이야기책을 어떻게 살펴볼까?", options: [
              { id: "growth.ep0.rest1.a", display: "👀 한 발짝 물러나서 바라보자!", value: "한 발짝 물러나 바라보기",
                result: "우와! 진짜 도서관 책처럼 멋지게 꽂혀 있어!" },
              { id: "growth.ep0.rest1.b", display: "✋ 표지를 살살 쓰다듬자!", value: "책 표지 살살 쓰다듬기",
                result: "보들보들! 이게 내가 만든 책이라니!" } ] },
          ],
          farewell: [
            { question: "읽은 책을 어떻게 할까?", options: [
              { id: "growth.ep0.bye0.a", display: "📚 다음 친구가 읽게 제자리에 꽂자!", value: "다음 친구가 읽게 제자리에 꽂기" },
              { id: "growth.ep0.bye0.b", display: "📖 표지가 보이게 세워 두자!", value: "표지가 보이게 세워 두기" } ] },
            { question: "우리 마지막으로 무엇을 할까?", options: [
              { id: "growth.ep0.bye1.a", display: "📖 책 제목이 잘 보이게 놔두자!", value: "책 제목 잘 보이게 놔두기" },
              { id: "growth.ep0.bye1.b", display: "🖐️ 책한테 손 흔들고 가자!", value: "책한테 손 흔들고 가기" } ] },
          ],
        },
        farewells: [
          "책 마지막 페이지에 그림이 반짝였어! \"다음엔 무대에서 만나자~\" 부르는 것 같아 두근거려!",
          "표지 뒷면에 낙서가 보였어! \"다음 이야기는 무대에서~\" 하는 글씨에 두근거려!" ],
        summaries: [
          "도서관 책장에서 큼직한 이야기책 한 권이 눈에 들어왔어. {주인공:이는} 그 책을 끝까지 읽기로 했지. 삐그덕대는 책수레도, 흐릿해진 글자도 따라갔어! 마지막 장을 덮은 오늘이 그대로 그림책이 됐어.",
          "도서관 옆 책상엔 새하얀 공책이 펼쳐져 있었어. {주인공:이는} 나만의 이야기를 써 보기로 했지. 삐그덕대는 책수레도, 바람에 넘어간 공책 장도 끝까지 붙잡았어! 이야기책이 생긴 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["이 책을 끝까지 읽을 수 있을까?", "도서관에서 만난 특별한 책", "도서관의 두꺼운 책"],
          ["나만의 이야기를 쓸 수 있을까?", "새하얀 공책 한 권", "한 줄씩 채운 나만의 이야기"] ],
        bookIntro: [
          "책이 가득가득 꽂힌 조용조용 도서관에 아침 햇살이 스며들어요. {주인공:이가} 살금살금 책꽂이 사이를 걸어가요.",
          "책이 가득가득 꽂힌 조용조용 도서관에 아침 햇살이 스며들어요. {주인공:이가} 살금살금 책꽂이 사이를 걸어가요." ],
        bookEnding: [
          "다 읽은 두꺼운 책을 살짝 덮고 {주인공:이는} 이불 속으로 폭 들어갔어요. 하루가 포근하게 닫혀요.",
          "직접 만든 이야기책을 살며시 덮고 {주인공:이는} 이불 속으로 폭 들어갔어요. 하루가 포근하게 닫혀요." ] },
      {
        "sense": "어? 작은 무대 위에 반짝이는 조명이 하나 켜져 있어.",
        senseChat: "어? 무대 위에 반짝이는 조명이 하나 켜졌어! 조명이 엄청 눈부셔!",
        "senseQuestion": "어떻게 할까?",
        "approaches": [
          {
            "id": "growth.explore.1.a",
            "display": "🎪 무대 위로 올라가 보자!",
            "value": "살금살금 무대 위로 올라가 보기",
            "bookFrag": "살금살금 무대 위로 올라가 보았어요",
            "result": "살금살금 올라가 보니… 조명 아래에 작은 마이크와 리본 막대가 놓여 있어!"
          },
          {
            "id": "growth.explore.1.b",
            "display": "👀 무대 아래에서 지켜보자!",
            "value": "무대 아래에서 가만히 살펴보기",
            "bookFrag": "무대 아래에서 가만히 올려다보았어요",
            "result": "무대 아래에서 조용히 살펴보니까… 조명 아래에 작은 마이크와 알록달록 리본 막대가 놓여 있어!"
          }
        ],
        "situation": "이 작은 무대에 서면 노래도 부르고 춤도 출 수 있대. 우리도 무대 위에서 멋지게 해내고 싶어!",
        situationChat: "이 무대에 서면 노래도 춤도 할 수 있대. 나도 멋지게 해내고 싶어! 정말 흥미진진하지 않아?",
        "goalQuestion": "우리 무엇에 도전할까?",
        "crisisPick": [
          [
            4,
            5
          ],
          [
            6,
            7
          ]
        ],
        "crisisSingle": [18, 19],
        "obstaclePlay": {
          "bubble": "그런데 무대로 오르는 길목을 긴 커튼 자락이 스르륵 내려와 막았어! 이 커튼을 지나야 무대 한가운데로 갈 수 있어!",
          bubbleChat: "앗, 그런데 무대 커튼이 아직 꼭 닫혀 있어! 공연하려면 커튼을 지나가야 해!",
          "question": "커튼을 어떻게 지나가지?",
          "options": [
            { "id": "growth.ep1.obstacle.a", "display": "🤸 재주넘기로 폴짝 넘자!", "value": "재주넘기로 커튼을 폴짝 넘기", "bookFrag": "재주넘기로 커튼 자락을 폴짝 넘었어요", "result": "재주넘기로 폴짝! 커튼 자락을 훌쩍 넘었어. 데구르르 굴렀지만 안 아파서 깔깔 웃었어!" },
            { "id": "growth.ep1.obstacle.b", "display": "💫 빙글빙글 돌아 커튼을 빠져나가자!", "value": "빙글빙글 돌아 커튼을 빠져나가기", "bookFrag": "빙글빙글 돌며 커튼 사이를 빠져나갔어요", "result": "빙글빙글 돌며 커튼 사이로 쏙! 어지러워도 까르르 웃음이 났어!" }
          ],
          "echoes": [
            ["폴짝 커튼을 넘어서, 드디어 무대 한가운데에 섰어!", "빙글빙글 돌며 커튼 사이로 지나가서, 드디어 무대 한가운데에 섰어!"],
            ["폴짝 커튼을 넘어, 드디어 무대 한가운데에 섰어!", "빙글빙글 돌아 커튼을 빠져나와, 드디어 무대 한가운데에 섰어!"]
          ]
        },
        "mids": [
          {
            "question": "노래를 어떻게 더 잘 부르지?",
            "options": [
              { "id": "growth.ep1.mid0.a", "display": "🌬️ 숨을 크게 들이쉬자!", "value": "숨을 크게 들이쉬고 부르기", "bookFrag": "숨을 크게 들이쉬고 목을 가다듬었어요", "result": "숨을 크게 들이쉬는데~" },
              { "id": "growth.ep1.mid0.b", "display": "🎵 한 소절씩 또박또박 부르자!", "value": "한 소절씩 또박또박 부르기", "bookFrag": "한 소절씩 또박또박 짚어 불렀어요", "result": "한 소절씩 또박또박 부르는데~" }
            ]
          },
          {
            "question": "박자를 어떻게 맞추지?",
            "options": [
              { "id": "growth.ep1.mid1.a", "display": "👏 손뼉으로 박자를 세자!", "value": "손뼉으로 박자 세기", "bookFrag": "손뼉을 짝짝 치며 박자를 셌어요", "result": "손뼉으로 박자를 세는데~" },
              { "id": "growth.ep1.mid1.b", "display": "🎶 노래를 흥얼거리자!", "value": "노래를 흥얼거리며 박자 맞추기", "bookFrag": "노래를 흥얼흥얼하며 박자를 맞췄어요", "result": "노래를 흥얼거리는데~" }
            ]
          }
        ],
        "goalResults": [
          "좋아, 노래 부르기에 도전! 무대를 생각하니 가슴이 두근거려!",
          "좋아, 춤추기에 도전! 무대를 생각하니 가슴이 두근거려!"
        ],
        "glimpses": [
          "첫 소절은 자신 있게 불렀어! 그런데 높은 음에서 목소리가 자꾸 갈라져.",
          "몇 동작은 척척 해냈어! 그런데 빠른 부분에서 발이 자꾸 엉키려고 해."
        ],
        glimpseChat: ["첫 소절은 자신 있게 불렀어! 그런데 높은 음에서 목소리가 갈라졌어.", "몇 동작은 척척 해냈지만, 빠른 부분이 나오자 발이 꼬이기 시작했어."],
        "climaxes": [
          "\"끝까지 다 불렀다!\" 마지막 소절까지 씩씩하게 부르자 짝짝짝, 박수 소리가 무대를 가득 채웠어!",
          "\"마지막 턴까지 완벽했어!\" 음악에 딱 맞춰 끝까지 추자 관객석에서 짝짝짝 박수가 쏟아졌어!"
        ],
        climaxChat: ["끝까지 다 불렀어! 짝짝짝, 박수가 무대를 가득 채웠어!", "마지막 턴까지 완벽했어! 짝짝짝, 박수가 쏟아졌어!"],
        "echoes": [
          "무대 아래 관객들이 우렁찬 박수를 보내 줬어! 저 옆 무대에선 다른 친구가 빙글빙글 신나게 춤을 추고 있어!",
          "무대 아래 관객들이 우렁찬 박수를 보내 줬어! 저 앞 무대에선 다른 친구가 마이크를 잡고 노래를 뽐내고 있어!"
        ],
        echoChat: ["관객들이 알록달록 꽃다발을 우리 앞에 놓았어!", "관객들이 알록달록 꽃다발을 우리 앞에 놓았어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 내가 해낸 자리·만든 것을 **다음 사람에게 남기고 가기**.
        //   growth는 helpee가 없어 인사할 대상이 없다. 처음엔 "스스로 하이파이브" 류 자기 위로로 닫았으나 밋밋했고(편집장 판정),
        //   이 테마의 감동은 "혼자 뿌듯"이 아니라 "내가 만든 게 남는다"라 판단해 방향을 틀었다(2026-07-18).
        //   예외: 시드3B(언덕 꼭대기)는 남길 물건이 없어 일반 마무리로 둔다.
        closing: {
          rest: [
            { question: "고마운 마음을 어떻게 전할까?", options: [
              { id: "growth.ep1.rest0.a", display: "🙇 허리를 굽혀 꾸벅 인사하자!", value: "허리 굽혀 꾸벅 인사하기",
                result: "꾸벅! 박수가 더 커졌어." },
              { id: "growth.ep1.rest0.b", display: "🙌 두 팔을 활짝 들고 웃자!", value: "두 팔 활짝 들고 웃기",
                result: "활짝! 무대가 환하게 밝아진 것 같아." } ] },
            { question: "고마운 마음을 어떻게 전할까?", options: [
              { id: "growth.ep1.rest1.a", display: "💃 마지막 포즈를 한 번 더 하자!", value: "마지막 포즈 한 번 더 하기",
                result: "짠! 박수가 두 배로 커졌어." },
              { id: "growth.ep1.rest1.b", display: "🙇 두 손을 모아 꾸벅 인사하자!", value: "두 손 모아 꾸벅 인사하기",
                result: "꾸벅! 관객들이 잘한다~ 하고 외쳤어." } ] },
          ],
          farewell: [
            { question: "공연을 어떻게 마무리할까?", options: [
              { id: "growth.ep1.bye0.a", display: "🎭 다음 친구에게 무대를 양보하자!", value: "다음 친구에게 무대 양보하기" },
              { id: "growth.ep1.bye0.b", display: "👋 관객들한테 손 흔들고 내려가자!", value: "관객들한테 손 흔들고 내려가기" } ] },
            { question: "무대를 어떻게 마무리할까?", options: [
              { id: "growth.ep1.bye1.a", display: "👋 관객들에게 손을 흔들며 내려가자!", value: "관객들에게 손 흔들며 내려가기" },
              { id: "growth.ep1.bye1.b", display: "🙇 무대에 꾸벅 인사하고 내려가자!", value: "무대에 꾸벅 인사하고 내려가기" } ] },
          ],
        },
        "farewells": [
          "무대 옆 마이크가 반짝 빛났어! \"미술 교실에서도 노래해 줄래?\" 하고 부르는 것 같아 두근거려!",
          "무대 조명이 깜빡깜빡 빛났어! \"미술 교실에서도 춤춰 줄래?\" 하고 부르는 것 같아 두근거려!"
        ],
        summaries: [
          "작은 무대 한가운데를 환한 조명이 비췄어. {주인공:이는} 여러 사람 앞에서 노래를 부르기로 했지. 미끄러운 무대 바닥도, 떨리는 마음도 이겨 내고 끝까지 노래했어! 우레 같은 손뼉이 터진 오늘이 그대로 그림책이 됐어.",
          "작은 무대 위에 조명이 동그란 빛을 비췄어. {주인공:이는} 그 위에서 신나게 춤추기로 했지. 미끄러운 무대 바닥도, 떨리는 마음도 이겨 내고 춤을 이어 갔어! 마지막 턴까지 춘 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["모두 앞에서 노래할 수 있을까?", "반짝이는 조명 아래에서", "떨리는 무대 위의 첫 노래"],
          ["박자를 끝까지 맞출 수 있을까?", "반짝이는 무대의 주인공", "빙글빙글 춤추는 오늘"] ],
        "bookIntro": [
          "알록달록 커튼이 드리운 작은 무대에 따뜻한 조명이 켜진다. {주인공:이가} 살금살금 무대 옆으로 다가간다.",
          "알록달록 커튼이 드리운 작은 무대에 따뜻한 조명이 켜진다. {주인공:이가} 살금살금 무대 옆으로 다가간다."
        ],
        "bookEnding": [
          "무대의 따뜻한 조명을 마음에 담고 {주인공:이는} 이불 속으로 폭 들어가요. 노래하던 하루가 포근하게 닫혀요.",
          "무대의 반짝이던 리본을 떠올리며 {주인공:이는} 이불 속으로 폭 들어가요. 춤추던 하루가 포근하게 닫혀요."
        ]
      },
      {
        "sense": "어? 미술 교실 선반에 말랑말랑한 찰흙이랑 알록달록 물감 통이 나란히 놓여 있어.",
        senseChat: "어? 선반 위에 반짝이는 찰흙이 놓여 있어!⏎그 옆엔 알록달록 물감도 나란히 있네!",
        "senseQuestion": "뭘 먼저 살펴볼까?",
        "approaches": [
          {
            "id": "growth.explore.2.a",
            "display": "🖐️ 찰흙을 만져 보자!",
            "value": "조몰락 찰흙을 만져 보기",
            "bookFrag": "말랑한 찰흙을 조몰락 만져 보았어요",
            "result": "말랑말랑! 손끝이 간지러워~ 뭔가 재미있는 걸 만들고 싶어졌어!"
          },
          {
            "id": "growth.explore.2.b",
            "display": "🎨 물감 통을 열어 보자!",
            "value": "물감 통을 살짝 열어 보기",
            "bookFrag": "알록달록 물감 통을 살짝 열어 보았어요",
            "result": "알록달록 예쁜 색을 보니 마음이 두근두근, 뭔가 그리고 싶어졌어!"
          }
        ],
        "situation": "찰흙도 조물조물, 물감도 알록달록… 뭐든 될 수 있을 것 같아. 우리도 근사한 걸 만들어 내고 싶어!",
        situationChat: "찰흙도 재미있고 물감도 예뻐 보여! 오늘은 멋진 작품 하나를 만들어 보자!",
        "goalQuestion": "우리 뭐에 도전해 볼까?",
        "crisisPick": [
          [
            8,
            9
          ],
          [
            10,
            11
          ]
        ],
        "crisisSingle": [20, 21],
        "obstaclePlay": {
          "bubble": "그런데 책상으로 가는 길에 알록달록 물감이 바닥에 주르륵 쏟아져 웅덩이를 만들었어! 이 물감 웅덩이를 건너야 자리에 갈 수 있어!",
          bubbleChat: "앗, 자리로 가려는데, 바닥에 물감이 흘러 알록달록 웅덩이가 생겼어!",
          "question": "물감 웅덩이를 어떻게 건널까?",
          "options": [
            { "id": "growth.ep2.obstacle.a", "display": "🖐️ 손바닥을 콩콩 찍으며 건너자!", "value": "손도장을 콩콩 찍으며 건너기", "bookFrag": "손도장을 콩콩 찍으며 물감 웅덩이를 건넜어요", "result": "손도장 콩콩! 알록달록 손바닥을 찍으며 건넜어. 물감이 뿅뿅 묻어 깔깔 웃음이 났어!" },
            { "id": "growth.ep2.obstacle.b", "display": "👣 발바닥을 콩콩 찍으며 건너자!", "value": "발도장을 콩콩 찍으며 건너기", "bookFrag": "발도장을 콩콩 찍으며 물감 웅덩이를 건넜어요", "result": "발도장 콩콩! 알록달록 발자국을 찍으며 건넜어. 간질간질 깔깔 웃음이 났어!" }
          ],
          "echoes": [
            ["손바닥에 알록달록 물감을 묻히며 뛰어가 찰흙 앞에 앉았어!", "발바닥에 알록달록 물감을 묻히며 뛰어가 찰흙 앞에 앉았어!"],
            ["콩콩 손바닥 도장을 찍으며 지나, 도화지 앞에 도착했어!", "콩콩 발바닥 도장을 찍으며 지나, 도화지 앞에 도착했어!"]
          ]
        },
        "goalResults": [
          "좋아, 찰흙 인형 만들기에 도전! 찰흙을 조물조물 주무르니 가슴이 콩닥콩닥!",
          "좋아, 그림 그리기에 도전! 붓을 쥐고 도화지를 마주하니 가슴이 콩닥콩닥!"
        ],
        goalResultsChat: ["좋아! 찰흙 인형을 만들어 보자!", "좋아! 멋진 그림을 그려 보자!"],
        "mids": [
          {
            "question": "무엇을 해볼까?",
            "options": [
              { "id": "growth.ep2.mid0.a", "display": "🔍 붙일 자리를 살펴보자!", "value": "붙는 자리를 살펴보기", "bookFrag": "팔다리가 붙을 자리를 요리조리 살펴보았어요", "result": "붙일 자리를 살펴보는데, 여기가 딱 좋겠어! 팔이랑 다리를 붙여 볼까?" },
              { "id": "growth.ep2.mid0.b", "display": "💧 물을 살짝 묻혀 붙이자!", "value": "물을 살짝 묻혀 붙이기", "bookFrag": "물을 살짝 묻혀 팔다리를 붙여 보았어요", "result": "물을 살짝 묻혀 보는데, 찰흙이 반짝반짝! 팔이랑 다리를 붙여 볼까?" }
            ]
          },
          {
            "question": "어떻게 하지?",
            "options": [
              { "id": "growth.ep2.mid1.a", "display": "🪟 창밖을 바라보며 정하자!", "value": "창밖을 보고 정하기", "bookFrag": "창밖 풍경을 내다보며 무엇을 그릴지 골랐어요", "result": "창밖 풍경을 바라보는데~" },
              { "id": "growth.ep2.mid1.b", "display": "💭 좋아하는 것을 떠올리자!", "value": "좋아하는 것을 떠올려 정하기", "bookFrag": "가장 좋아하는 걸 가만히 떠올려 보았어요", "result": "좋아하는 걸 떠올려 보는데~" }
            ]
          }
        ],
        "glimpses": [
          "동그란 몸통까지 완성했어! 그런데 팔다리를 어떻게 붙일지 아직 모르겠어.",
          "하늘색 배경까지 쓱쓱 칠했어! 그런데 무슨 그림을 그릴지 아직 못 정했어."
        ],
        glimpseChat: ["찰흙 인형 몸통까지 완성! 이제 팔이랑 다리를 붙일 차례야!", "도화지를 펼치고 파란 배경을 쓱쓱 칠했어. 그런데 뭘 그릴지 아직 못 정했어."],
        "climaxes": [
          "\"완성!\" 나만의 찰흙 인형이 뚝딱 만들어졌어! 웃는 얼굴까지 쏙 붙이니 세상에 하나뿐인 인형이 됐지!",
          "\"완성!\" 알록달록 무지개 하늘 그림이 반짝반짝 빛났어! 세상에 하나뿐인 그림이 됐지!"
        ],
        climaxChat: ["완성! 세상에 하나뿐인 나만의 찰흙 인형이야! 멋진 작품이 탄생했어!", "완성! 세상에 하나뿐인 무지개 하늘 그림이야!"],
        "echoes": [
          "완성한 인형이 선반 맨 앞에 자랑스럽게 놓였어! 저 옆 책상에선 다른 친구가 도화지에 알록달록 그림을 쓱쓱 그리고 있어!",
          "완성한 그림이 교실 벽에 나란히 걸렸어! 저 옆 책상에선 다른 친구가 말랑한 찰흙으로 인형을 조물조물 빚고 있어!"
        ],
        echoChat: ["내 찰흙 인형이 선반 맨 앞에 자랑스럽게 놓였어!", "내 그림이 교실 벽에 멋지게 걸렸어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 내가 해낸 자리·만든 것을 **다음 사람에게 남기고 가기**.
        //   growth는 helpee가 없어 인사할 대상이 없다. 처음엔 "스스로 하이파이브" 류 자기 위로로 닫았으나 밋밋했고(편집장 판정),
        //   이 테마의 감동은 "혼자 뿌듯"이 아니라 "내가 만든 게 남는다"라 판단해 방향을 틀었다(2026-07-18).
        //   예외: 시드3B(언덕 꼭대기)는 남길 물건이 없어 일반 마무리로 둔다.
        closing: {
          rest: [
            { question: "인형을 어떻게 해볼까?", options: [
              { id: "growth.ep2.rest0.a", display: "👀 요리조리 돌려 보자!", value: "인형을 요리조리 돌려 보기",
                result: "요리조리 돌려 보니 어느 쪽에서 봐도 정말 귀여워!" },
              { id: "growth.ep2.rest0.b", display: "👐 자리를 예쁘게 고쳐 주자!", value: "두 손으로 인형 자리 고쳐 주기",
                result: "살짝 자리를 고쳐 주니 인형이 더 멋져 보였어!" } ] },
            { question: "내 그림을 어떻게 감상해 볼까?", options: [
              { id: "growth.ep2.rest1.a", display: "👀 멀리서 한 번 바라보자!", value: "멀리서 그림 바라보기",
                result: "멀리서 보니 색이 더 알록달록해!" },
              { id: "growth.ep2.rest1.b", display: "👉 친구 그림이랑 나란히 보자!", value: "친구 그림이랑 나란히 보기",
                result: "친구들 그림과 나란히 보니, 교실이 작은 미술관 같았어!" } ] },
          ],
          farewell: [
            { question: "다음 친구를 위해 무엇을 해 둘까?", options: [
              { id: "growth.ep2.bye0.a", display: "👐 남은 찰흙을 뭉쳐 두자!", value: "남은 찰흙 뭉쳐 두기" },
              { id: "growth.ep2.bye0.b", display: "🧸 인형 옆에 자리를 만들어 두자!", value: "인형 옆에 자리 만들어 두기" } ] },
            { question: "떠나기 전에 무엇을 할까?", options: [
              { id: "growth.ep2.bye1.a", display: "🖼️ 교실을 깨끗하게 정리하자!", value: "교실 깨끗하게 정리하기" },
              { id: "growth.ep2.bye1.b", display: "👀 내 그림을 한 번 더 바라보자!", value: "마지막으로 한 번 더 보고 가기" } ] },
          ],
        },
        "farewells": [
          "인형이 손을 흔드는 것 같았어! \"자전거 동산에서도 만나자~\" 하고 부르는 것 같아 두근거려!",
          "그림 속 구름이 두둥실 떠올랐어! \"자전거 동산에서도 그려 줄래?\" 하고 부르는 것 같아 두근거려!"
        ],
        summaries: [
          "미술 교실 책상에 말랑한 찰흙 덩어리가 놓여 있었어. {주인공:이는} 나만의 찰흙 인형을 빚기로 했지. 기울어진 물통도, 툭 떨어진 팔다리도 다시 붙여 냈어! 인형을 완성한 오늘이 그대로 그림책이 됐어.",
          "미술 교실 책상에 새 도화지 한 장이 놓여 있었어. {주인공:이는} 멋진 그림을 그리기로 했지. 기울어진 물통도, 주르륵 번져 버린 색도 끝까지 살려 냈어! 그림을 완성한 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["찰흙 인형을 만들 수 있을까?", "말랑말랑한 찰흙 덩어리", "미술 교실의 찰흙 인형"],
          ["그림을 끝까지 그릴 수 있을까?", "깨끗한 도화지 한 장", "세상에 하나뿐인 그림"] ],
        "bookIntro": [
          "알록달록 물감 냄새가 폴폴 나는 미술 교실에 아침 햇살이 스며든다. {주인공:이가} 사부작사부작 자리에 앉는다",
          "알록달록 물감 냄새가 폴폴 나는 미술 교실에 아침 햇살이 스며든다. {주인공:이가} 사부작사부작 자리에 앉는다"
        ],
        "bookEnding": [
          "완성한 찰흙 인형을 꼭 안고 {주인공:이는} 이불 속으로 폭 들어가요. 만들기로 신났던 하루가 포근하게 닫혀요.",
          "완성한 무지개 그림을 머리맡에 두고 {주인공:이는} 이불 속으로 폭 들어가요. 그림으로 물든 하루가 포근하게 닫혀요."
        ]
      },
      {
        "sense": "어? 자전거 동산 언덕 위로 두발자전거가 씽씽 지나가는 게 보여.",
        senseChat: "어? 저기 높은 언덕 위에서 두발자전거가 바람을 가르며 달리고 있어!",
        "senseQuestion": "저 자전거를 어떻게 살펴볼까?",
        "approaches": [
          {
            "id": "growth.explore.3.a",
            "display": "🚲 가까이 가서 살펴보자!",
            "value": "자전거 앞으로 다가가서 만져 보기",
            "bookFrag": "두발자전거 앞으로 다가가 살며시 만져 보았어요",
            "result": "가까이 다가가 보니, 자전거 바퀴가 햇살에 반짝반짝 빛나고 있어!"
          },
          {
            "id": "growth.explore.3.b",
            "display": "👀 멀리서 지켜보자!",
            "value": "언덕 위에서 가만히 지켜보기",
            "bookFrag": "언덕 위를 가만히 올려다보았어요",
            "result": "멀리서 친구들이 씽씽 달리는 모습이 보여! 바람을 가르며 날아가는 새 같아!"
          }
        ],
        "situation": "두발자전거를 타고 씽씽 멀리 달리는 모습을 보니까, 우리도 가슴이 두근두근… 뭔가 해내고 싶어!",
        situationChat: "씽씽 달리는 두발자전거도, 저 높은 언덕도 멋져 보여! 뭔가 해내고 싶어!", // 두 목표 셋업(P5 나열 제거 보완, judge 2026-07-16)
        "goalQuestion": "우리 뭐에 도전할까?",
        "crisisPick": [
          [
            12,
            13
          ],
          [
            14,
            15
          ]
        ],
        "crisisSingle": [22, 23],
        "obstaclePlay": {
          "bubble": "그런데 자전거 길 한가운데에 울퉁불퉁 자갈밭이 나타났어! 이 자갈밭을 지나야 언덕으로 갈 수 있어!",
          bubbleChat: "앗! 자전거로 가는 길에 울퉁불퉁한 자갈밭이 나타났어! 저길 지나가야 해!",
          "question": "자갈밭을 어떻게 지나갈까?",
          "options": [
            { "id": "growth.ep3.obstacle.a", "display": "🦘 성큼성큼 크게 뛰어넘자!", "value": "성큼성큼 크게 자갈을 뛰어넘기", "bookFrag": "성큼성큼 크게 자갈을 뛰어넘었어요", "result": "성큼! 자갈을 크게 뛰어넘었어. 신나서 깔깔 웃음이 났어!" },
            { "id": "growth.ep3.obstacle.b", "display": "🐰 콩콩 가볍게 뛰어넘자!", "value": "콩콩 가볍게 자갈을 뛰어넘기", "bookFrag": "콩콩 가볍게 자갈을 하나씩 뛰어넘었어요", "result": "콩콩! 자갈을 가볍게 뛰어넘었어. 엉덩이가 콩콩 튀어서 깔깔 웃음이 났어!" }
          ],
          "echoes": [
            ["자갈을 성큼성큼 크게 뛰어넘어 지나갔어! 자전거 앞에 도착!", "자갈을 콩콩 가볍게 뛰어넘어 지나갔어! 자전거 앞에 도착!"],
            ["성큼성큼 크게 자갈을 뛰어넘고, 언덕을 오르기 시작했어!", "콩콩 가볍게 자갈을 뛰어넘고, 언덕을 오르기 시작했어!"]
          ]
        },
        "mids": [
          {
            "question": "균형을 어떻게 잡지?",
            "options": [
              { "id": "growth.ep3.mid0.a", "display": "👀 앞을 똑바로 보자!", "value": "앞을 똑바로 보기", "bookFrag": "고개를 들고 앞을 똑바로 바라보았어요", "result": "앞을 똑바로 바라보며 천천히 달려 보는데~" },
              { "id": "growth.ep3.mid0.b", "display": "🦵 페달에 힘을 주자!", "value": "페달에 힘을 주기", "bookFrag": "두 발에 힘을 주어 페달을 꾹 밟았어요", "result": "페달을 힘차게 밟으며 나아가 보는데~" }
            ]
          },
          {
            "question": "힘든 언덕을 어떻게 올라갈까?",
            "options": [
              { "id": "growth.ep3.mid1.a", "display": "🐢 천천히 한 걸음씩 올라가자!", "value": "천천히 한 걸음씩 오르기", "bookFrag": "지그재그로 천천히 언덕을 올랐어요", "result": "한 걸음씩 차근차근 올라가는데~" },
              { "id": "growth.ep3.mid1.b", "display": "💪 쉬어 가며 올라가자!", "value": "힘내서 곧장 오르기", "bookFrag": "쉬엄쉬엄 쉬어 가며 언덕을 올라갔어요", "result": "잠깐 쉬었다가 다시 힘을 내어 올라가는데!" }
            ]
          }
        ],
        "goalResults": [
          "좋아, 두발자전거 타기에 도전! 동산 언덕길을 바라보니 가슴이 콩닥콩닥!",
          "좋아, 언덕 끝까지 가기에 도전! 저 멀리 우뚝 솟은 꼭대기를 바라보니 가슴이 콩닥콩닥!"
        ],
        goalResultsChat: ["좋아, 두발자전거 타기에 도전! 가슴이 두근두근 설렌다!", "좋아, 언덕 올라가기에 도전! 가슴이 두근두근 설렌다! 꼭대기에 오르면 무슨 풍경이 펼쳐질까?"],
        "glimpses": [
          "페달을 밟는 게 조금씩 익숙해졌어! 그런데 뒤를 잡아 주던 손을 슬쩍 놓으면 몸이 휘청 흔들려.",
          "씽씽 잘 나가고 있어! 그런데 언덕이 점점 가팔라져서 다리가 후들후들 떨려."
        ],
        glimpseChat: ["페달을 밟는 게 조금씩 익숙해졌어! 그런데 아직 균형 잡기가 어려워.", "처음엔 씩씩하게 올라갔어! 그런데 점점 언덕이 가팔라져서 다리가 후들후들 떨렸어."],
        "climaxes": [
          "\"혼자서 탔다!\" 페달을 씽씽 밟으며 혼자서 쭉~ 두발자전거를 탔어! 바퀴가 신나게 굴러갔지!",
          "\"꼭대기다!\" 드디어 언덕 꼭대기에 도착했어! 눈 아래로 온 동네가 쫙 펼쳐졌지!"
        ],
        climaxChat: ["페달을 씽씽 밟으니 바퀴가 신나게 굴러갔어! 바람이 얼굴을 스치며 지나가!", "꼭대기다! 눈 아래로 온 동네가 쫙 펼쳐졌어! 바람이 산들산들 불어와."],
        "echoes": [
          "자전거 벨이 딸랑딸랑 신나게 울렸어! 저 멀리 언덕에선 다른 친구들이 꼭대기까지 씽씽 페달을 밟아 오르고 있어!",
          "꼭대기에서 외친 메아리가 온 동네에 울려 퍼졌어! 저 아래 길에선 다른 친구가 두발자전거를 타고 씽씽 달리고 있어!"
        ],
        echoChat: ["자전거 벨도 딸랑딸랑 신나게 울렸어!", "꼭대기에서 외친 메아리가 온 동네에 울려 퍼졌어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 내가 해낸 자리·만든 것을 **다음 사람에게 남기고 가기**.
        //   growth는 helpee가 없어 인사할 대상이 없다. 처음엔 "스스로 하이파이브" 류 자기 위로로 닫았으나 밋밋했고(편집장 판정),
        //   이 테마의 감동은 "혼자 뿌듯"이 아니라 "내가 만든 게 남는다"라 판단해 방향을 틀었다(2026-07-18).
        //   예외: 시드3B(언덕 꼭대기)는 남길 물건이 없어 일반 마무리로 둔다.
        closing: {
          rest: [
            { question: "오늘 도전을 어떻게 마무리할까?", options: [
              { id: "growth.ep3.rest0.a", display: "🔔 벨을 한 번 더 울리자!", value: "벨 한 번 더 울리기",
                result: "딸랑! 소리가 동산에 울려 퍼졌어!" },
              { id: "growth.ep3.rest0.b", display: "🚲 한 바퀴 더 돌아보자!", value: "페달 밟으며 벨 울리기",
                result: "씽씽! 자전거와 함께 달리는 기분이 정말 신나! 바람이 머리카락을 흩날리며 지나가!" } ] },
            { question: "메아리 한 번 더 외칠래?", options: [
              { id: "growth.ep3.rest1.a", display: "📣 내 이름을 크게 외치자!", value: "내 이름 크게 외치기",
                result: "메아리가 내 이름을 따라 불러 줬어!" },
              { id: "growth.ep3.rest1.b", display: "🙌 \"나는 멋있어!\" 외치자!", value: "해냈다고 두 팔 들고 외치기",
                result: "두 팔 들고 \"나는 멋있어!\" 외치자 나무도 함께 기뻐했어." } ] },
          ],
          farewell: [
            { question: "자전거를 어떻게 할까?", options: [
              { id: "growth.ep3.bye0.a", display: "🚲 다음 친구가 타게 세워 두자!", value: "다음 친구가 타게 세워 두기" },
              { id: "growth.ep3.bye0.b", display: "✋ 손잡이를 톡톡 두드리며 인사하자!", value: "손잡이 톡톡 두드리고 가기" } ] },
            { question: "내려가기 전에, 마지막으로 뭘 할까?", options: [
              { id: "growth.ep3.bye1.a", display: "📣 다음에 또 오겠다고 약속하자!", value: "다음에 또 오겠다고 약속하기" },
              { id: "growth.ep3.bye1.b", display: "🌄 꼭대기 풍경을 눈에 담고 가자!", value: "꼭대기 풍경 눈에 담고 가기" } ] },
          ],
        },
        "farewells": [
          "자전거 바퀴가 반짝 빛났어! \"도서관에도 타고 가 볼까~\" 하는 생각에 두근거려!",
          "저 멀리 도서관 지붕이 보였어! \"다음엔 저기까지 가 볼까~\" 하는 생각에 두근거려!"
        ],
        summaries: [
          "자전거 동산의 자갈길 위로 두발자전거가 씽씽 지나갔어. {주인공:이는} 혼자 힘으로 타 보기로 했지. 울퉁불퉁한 자갈밭도, 쓰라린 무릎도 씩씩하게 털고 일어났어! 자전거 종을 울리며 달린 오늘이 그대로 그림책이 됐어.",
          "자전거 동산 저 멀리 언덕 꼭대기가 아득하게 보였어. {주인공:이는} 그 꼭대기까지 올라 보기로 했지. 울퉁불퉁한 자갈밭도, 쓰라린 무릎도 씩씩하게 털고 일어났어! 꼭대기에 닿은 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["혼자서 탈 수 있을까?", "비틀비틀 첫 자전거 모험", "울퉁불퉁 자갈길과 자전거"],
          ["언덕 꼭대기까지 갈 수 있을까?", "가장 높은 곳을 향해 달려!", "꼭대기에 도착한 작은 자전거"] ],
        "bookIntro": [
          "바람이 살랑살랑 부는 자전거 동산에 아침 햇살이 쏟아진다. {주인공:이가} 자전거들 사이로 콩콩 뛰어간다",
          "바람이 살랑살랑 부는 자전거 동산에 아침 햇살이 쏟아진다. {주인공:이가} 저 멀리 뻗은 언덕길을 바라보며 걸어간다"
        ],
        "bookEnding": [
          "혼자 탄 자전거의 바큇살에 노을빛이 곱게 스며들어요. 씽씽 달리던 하루가 포근하게 닫혀요.",
          "다 오른 언덕 꼭대기 위로 노을이 붉게 물들어요. 끝까지 올랐던 하루가 포근하게 닫혀요."
        ]
      }
    ],
    goals: [
      {
        "id": "growth.goal.0",
        "label": "책 읽기",
        "qFrag": "책 한 권을 끝까지 읽어 볼까",
        "display": "📖 책 한 권 끝까지 읽기!",
        "value": "책 한 권 끝까지 읽기",
        "result": "좋아, 책 읽기에 도전! 그림책을 펼치니 가슴이 콩닥콩닥!"
      },
      {
        "id": "growth.goal.1",
        "label": "이야기 만들기",
        "qFrag": "나만의 이야기를 만들어 볼까",
        "display": "✏️ 나만의 이야기 만들기!",
        "value": "나만의 이야기 만들기",
        "result": "좋아, 이야기 만들기에 도전! 첫 문장을 떠올리니 가슴이 콩닥콩닥!"
      },
      {
        "id": "growth.goal.2",
        "label": "노래하기",
        "qFrag": "여러 사람 앞에서 노래해 볼까",
        "display": "🎤 여러 사람 앞에서 노래를 불러 보자!",
        "value": "여러 사람 앞에서 노래 부르기",
        "result": "좋아, 노래 부르기에 도전! 무대를 생각하니 가슴이 콩닥콩닥!"
      },
      {
        "id": "growth.goal.3",
        "label": "춤추기",
        "qFrag": "신나게 춤을 춰 볼까",
        "display": "💃 신나게 춤을 춰 보자!",
        "value": "신나게 춤추기",
        "result": "좋아, 춤추기에 도전! 무대를 생각하니 가슴이 콩닥콩닥!"
      },
      {
        "id": "growth.goal.4",
        "label": "찰흙 인형 만들기",
        "qFrag": "찰흙 인형을 만들어 볼까",
        "display": "🧸 찰흙 인형을 만들자!",
        "value": "찰흙 인형 만들기",
        "result": "좋아, 찰흙 인형 만들기에 도전! 찰흙을 조물조물 주무르니 가슴이 콩닥콩닥!"
      },
      {
        "id": "growth.goal.5",
        "label": "그림 그리기",
        "qFrag": "멋진 그림을 그려 볼까",
        "display": "🎨 그림을 그리자!",
        "value": "그림 그리기",
        "result": "좋아, 그림 그리기에 도전! 붓을 쥐고 도화지를 마주하니 가슴이 콩닥콩닥!"
      },
      {
        "id": "growth.goal.6",
        "label": "두발자전거 타기",
        "qFrag": "두발자전거 타기에 도전해 볼까",
        "display": "🚲 두발자전거 타기에 도전할래!",
        "value": "두발자전거 타기에 도전하기",
        "result": "좋아, 두발자전거 타기에 도전! 동산 언덕길을 바라보니 가슴이 콩닥콩닥!"
      },
      {
        "id": "growth.goal.7",
        "label": "언덕 끝까지 오르기",
        "qFrag": "언덕 꼭대기까지 씽씽 올라가 볼까",
        "display": "🚩 언덕 끝까지 가기에 도전할래!",
        "value": "언덕 꼭대기까지 오르기에 도전하기",
        "result": "좋아, 언덕 끝까지 가기에 도전! 저 멀리 우뚝 솟은 꼭대기를 바라보니 가슴이 콩닥콩닥!"
      }
    ],
    goalPairs: [
      [
        {
          "id": "growth.goal.0",
          "label": "책 읽기",
          "qFrag": "책 한 권을 끝까지 읽어 볼까",
          "display": "📖 책 한 권 끝까지 읽기!",
          "value": "책 한 권 끝까지 읽기",
          "result": "좋아, 책 읽기에 도전! 그림책을 펼치니 가슴이 콩닥콩닥!"
        },
        {
          "id": "growth.goal.1",
          "label": "이야기 만들기",
          "qFrag": "나만의 이야기를 만들어 볼까",
          "display": "✏️ 나만의 이야기 만들기!",
          "value": "나만의 이야기 만들기",
          "result": "좋아, 이야기 만들기에 도전! 첫 문장을 떠올리니 가슴이 콩닥콩닥!"
        }
      ],
      [
        {
          "id": "growth.goal.2",
          "label": "노래하기",
          "qFrag": "여러 사람 앞에서 노래해 볼까",
          "display": "🎤 노래를 불러 보자!",
          "value": "여러 사람 앞에서 노래 부르기",
          "result": "좋아, 노래 부르기에 도전! 무대를 생각하니 가슴이 콩닥콩닥!"
        },
        {
          "id": "growth.goal.3",
          "label": "춤추기",
          "qFrag": "신나게 춤을 춰 볼까",
          "display": "💃 신나게 춤을 춰 보자!",
          "value": "신나게 춤추기",
          "result": "좋아, 춤추기에 도전! 무대를 생각하니 가슴이 콩닥콩닥!"
        }
      ],
      [
        {
          "id": "growth.goal.4",
          "label": "찰흙 인형 만들기",
          "qFrag": "찰흙 인형을 만들어 볼까",
          "display": "🧸 찰흙 인형을 만들자!",
          "value": "찰흙 인형 만들기",
          "result": "좋아, 찰흙 인형 만들기에 도전! 찰흙을 조물조물 주무르니 가슴이 콩닥콩닥!"
        },
        {
          "id": "growth.goal.5",
          "label": "그림 그리기",
          "qFrag": "멋진 그림을 그려 볼까",
          "display": "🎨 그림을 그리자!",
          "value": "그림 그리기",
          "result": "좋아, 그림 그리기에 도전! 붓을 쥐고 도화지를 마주하니 가슴이 콩닥콩닥!"
        }
      ],
      [
        {
          "id": "growth.goal.6",
          "label": "두발자전거 타기",
          "qFrag": "두발자전거 타기에 도전해 볼까",
          "display": "🚲 두발자전거 타기에 도전!",
          "value": "두발자전거 타기에 도전하기",
          "result": "좋아, 두발자전거 타기에 도전! 동산 언덕길을 바라보니 가슴이 콩닥콩닥!"
        },
        {
          "id": "growth.goal.7",
          "label": "언덕 끝까지 오르기",
          "qFrag": "언덕 꼭대기까지 씽씽 올라가 볼까",
          "display": "🚩 언덕 올라가기에 도전!",
          "value": "언덕 꼭대기까지 오르기에 도전하기",
          "result": "좋아, 언덕 끝까지 가기에 도전! 저 멀리 우뚝 솟은 꼭대기를 바라보니 가슴이 콩닥콩닥!"
        }
      ]
    ],
    helpers: [
      { id: "growth.helper.0", art: "주인공 또래 아이 체구 — 밝은 색 티셔츠, 짧은 머리", humanForm: "peer", label: "친구", introFrag: "친구가 손을 흔들며 달려왔어", qFrag: "응원해 주는 친구랑 같이 할까", display: "🧒 친구랑 같이 하자!", value: "응원해 주는 친구랑 함께 하기",
        result: "친구가 옆에서 파이팅! 외쳐 줬어. 용기가 두 배야!" },
      { id: "growth.helper.1", art: "어른 체구 — 단정한 옷차림, 목에 건 이름표", humanForm: "peer", label: "선생님", introFrag: "선생님이 방긋 웃으며 다가오셨어", qFrag: "다정한 선생님이랑 같이 할까", display: "👩‍🏫 선생님이랑 같이 하자!", value: "다정한 선생님이랑 함께 하기",
        result: "선생님이 방긋 웃으며 '파이팅!' 해 주셨어. 용기가 두 배야! 함께라면 못할 게 없을 것 같아!" },
      { id: "growth.helper.2", art: "주인공 또래 아이 체구 — 주인공과 같은 모양의 가방을 멘 모습", humanForm: "peer", label: "단짝 짝꿍", introFrag: "단짝 짝꿍이 콩콩 뛰어왔어", qFrag: "단짝 짝꿍이랑 같이 할까", display: "👫 짝꿍이랑 같이 하자!", value: "단짝 짝꿍이랑 함께 하기",
        result: "짝꿍이 손을 꼭 잡아 줬어. 마음이 든든해! 정말 힘이 솟아나!" },
      { id: "growth.helper.3", art: "주인공보다 머리 하나 큰 아이 체구 — 헐렁한 후드 티", humanForm: "peer", label: "든든한 형", introFrag: "든든한 형이 성큼성큼 와서 엄지를 척 들었어", qFrag: "든든한 형이랑 같이 할까", display: "👦 형이랑 같이 하자!", value: "든든한 형이랑 함께 하기",
        result: "형이 손을 꼭 잡아 줬어. 마음이 든든해!" },
    ],
    challengeSets: [
      {
        "crisis": "어려운 낱말 하나에 딱 막혔어요.",
        "crisisIntro": "책장을 술술 넘기다가 처음 보는 낱말이 떡 나타났어요. {주인공:이는} 그 낱말 앞에서 딱 멈췄지요. 다음 줄로 넘어갈 수가 없었어요.",
        "crisisQuestion": "이 낱말, 어떻게 읽어 볼까?",
        "solutions": [
          {
            "id": "growth.cs0.s0",
            "display": "👆 손가락으로 짚으며 천천히 읽자!",
            "value": "손가락으로 짚으며 천천히 읽기",
            "item": "손가락 짚개",
            "result": "손가락으로 한 글자씩 짚어 가니까… 낱말이 스르르 읽혔어요!"
          },
          {
            "id": "growth.cs0.s1",
            "display": "🔤 한 글자씩 소리 내어 읽어보자!",
            "value": "한 글자씩 소리 내어 읽기",
            "item": "손가락 짚개",
            "result": "한 글자씩 소리 내어 읽으니까… 낱말이 쏙 들어왔어요!"
          }
        ]
      },
      {
        "crisis": "어디까지 읽었는지 그만 헷갈렸어요.",
        "crisisIntro": "책장을 잠깐 덮었다가 다시 펼치니 어디를 읽고 있었는지 깜깜해졌어요. {주인공:이는} 앞장 뒷장을 자꾸 오갔지요. 읽던 곳이 사라진 것만 같았어요.",
        "crisisQuestion": "읽던 곳, 어떻게 찾아볼까?",
        "solutions": [
          {
            "id": "growth.cs1.s0",
            // [2026-07-17 인과 수정] 위기="이미 잃어버림"인데 구문 "끼워서 표시하자→끼우니까 보였다"는
            // 역인과(끼우기는 예방, 찾기가 아님 — 편집장 적발). "끼워 둔 책갈피 발견" 리트콘으로 정합.
            "display": "🔖 끼워 둔 책갈피를 찾아보자!",
            "value": "끼워 둔 책갈피 찾아보기",
            "item": "책갈피",
            "result": "끼워 둔 책갈피를 딱 찾으니까… 읽던 곳이 바로 보였어요!"
          },
          {
            "id": "growth.cs1.s1",
            "display": "📑 마지막에 본 그림을 떠올려 찾자!",
            "value": "마지막에 본 그림을 떠올려서 찾기",
            "item": "책갈피",
            "result": "마지막 그림을 딱 떠올리니까… 읽던 곳을 금방 찾았어요!"
          }
        ]
      },
      {
        "crisis": "다음 이야기가 도무지 떠오르지 않았어요.",
        "crisisIntro": "이야기를 만들다가 그만 생각이 딱 멈췄어요. {주인공:이는} 다음 장면이 하얗게 지워진 것 같았지요. 연필을 든 손이 종이 위에서 멈춰 버렸어요.",
        "crisisQuestion": "다음 이야기, 어떻게 떠올려 볼까?",
        "solutions": [
          {
            "id": "growth.cs2.s0",
            "display": "🕶️ 상상 안경을 쓰고 떠올리자!",
            "value": "상상 안경을 쓰고 떠올리기",
            "item": "상상 안경",
            "result": "상상 안경을 쓱 쓰니까… 다음 장면이 반짝 떠올랐어요!"
          },
          {
            "id": "growth.cs2.s1",
            "display": "🌟 그림책 속 장면을 살짝 떠올리자!",
            "value": "그림책 속 장면을 살짝 떠올려 빌리기",
            "item": "상상 안경",
            "result": "그림책 장면을 살짝 떠올리니까… 새 이야기가 술술 떠올랐어요!"
          }
        ]
      },
      {
        "crisis": "이야기 순서가 뒤죽박죽 엉켜버렸어요.",
        "crisisIntro": "이야기를 이어 가다 보니 앞뒤가 자꾸 바뀌었어요. {주인공:이는} 무엇이 먼저인지 헷갈렸지요. 이야기가 자꾸만 뒤섞이는 것 같았어요.",
        "crisisQuestion": "이야기 순서, 어떻게 정리해 볼까?",
        "solutions": [
          {
            "id": "growth.cs3.s0",
            "display": "🗂️ 이야기 카드를 순서대로 놓자!",
            "value": "이야기 카드를 순서대로 늘어놓기",
            "item": "이야기 카드",
            "result": "이야기 카드를 차례로 놓으니까… 이야기가 딱 순서대로 정리됐어요!"
          },
          {
            "id": "growth.cs3.s1",
            "display": "1️⃣ 처음-가운데-끝을 짚어보자!",
            "value": "처음, 가운데, 끝을 손으로 짚어보기",
            "item": "이야기 카드",
            "result": "처음부터 끝까지 짚어 보니까… 이야기가 가지런히 정리됐어요!"
          }
        ]
      },
      {
        "crisis": "목소리가 모기만큼 작아져서 기어들어 가요.",
        "crisisIntro": "너무 떨려서 목소리가 자꾸만 작아졌어요. 노래가 모기 소리처럼 기어들어 갔지요.",
        "crisisQuestion": "어떻게 목소리를 다시 크게 낼까?",
        "solutions": [
          {
            "id": "growth.cs4.s0",
            "display": "🎤 마이크를 꼭 쥐고 크게 숨을 쉬자!",
            "value": "마이크를 꼭 쥐고 크게 숨을 쉬기",
            "item": "마이크",
            "result": "마이크를 꼭 쥐고 크게 숨을 쉬니까 목소리가 다시 씩씩해졌어!"
          },
          {
            "id": "growth.cs4.s1",
            "display": "🗣️ 마이크에 대고 우렁차게 외쳐보자!",
            "value": "마이크에 대고 우렁차게 외쳐 보기",
            "item": "마이크",
            "result": "마이크에 대고 우렁차게 외치니까 목소리가 다시 씩씩해졌어!"
          }
        ]
      },
      {
        "crisis": "가사가 머릿속에서 하얗게 날아가 버려요.",
        "crisisIntro": "다음 소절이 갑자기 생각나지 않았어요. 가사가 머릿속에서 하얗게 날아가 버렸지요.",
        "crisisQuestion": "어떻게 가사를 다시 떠올릴까?",
        "solutions": [
          {
            "id": "growth.cs5.s0",
            "display": "📓 노래 수첩을 슬쩍 펼쳐 보자!",
            "value": "노래 수첩을 슬쩍 펼쳐 보기",
            "item": "노래 수첩",
            "result": "노래 수첩을 슬쩍 펼쳐 보니까 다음 가사가 또렷이 떠올랐어!"
          },
          {
            "id": "growth.cs5.s1",
            "display": "👉 노래 수첩을 손가락으로 짚어보자!",
            "value": "노래 수첩을 손가락으로 짚어 보기",
            "item": "노래 수첩",
            "result": "노래 수첩을 손가락으로 짚어 보니까 다음 가사가 또렷이 떠올랐어!"
          }
        ]
      },
      {
        "crisis": "춤 동작 순서가 엉켜서 뒤죽박죽이 돼요.",
        "crisisIntro": "다음 동작이 뭐였는지 순서가 엉켜 버렸어요. 팔다리가 뒤죽박죽 움직였지요.",
        "crisisQuestion": "어떻게 동작 순서를 다시 찾을까?",
        "solutions": [
          {
            "id": "growth.cs6.s0",
            "display": "🎀 리본 막대를 흔들며 동작을 짚어보자!",
            "value": "리본 막대를 흔들며 동작을 짚어 보기",
            "item": "리본 막대",
            "result": "리본 막대를 흔들며 짚어 보니까 동작 순서가 하나씩 딱딱 맞았어!"
          },
          {
            "id": "growth.cs6.s1",
            "display": "🌀 리본 막대로 큰 원을 그려보자!",
            "value": "리본 막대로 큰 원을 그려 보기",
            "item": "리본 막대",
            "result": "리본 막대로 큰 원을 그려 보니까 동작 순서가 하나씩 딱딱 맞았어!"
          }
        ]
      },
      {
        "crisis": "신나는 박자를 자꾸 놓쳐 버려요.",
        "crisisIntro": "발걸음이 음악보다 자꾸 빨라지거나 느려졌어요. 신나는 박자를 자꾸 놓쳐 버렸지요.",
        "crisisQuestion": "어떻게 박자를 다시 맞출까?",
        "solutions": [
          {
            "id": "growth.cs7.s0",
            "display": "🔔 박자 방울을 흔들며 세어보자!",
            "value": "박자 방울을 흔들며 세어 보기",
            "item": "박자 방울",
            "result": "박자 방울을 흔들며 세어 보니까 발걸음이 음악에 딱 맞았어!"
          },
          {
            "id": "growth.cs7.s1",
            "display": "👣 박자 방울 소리에 맞춰 발을 굴러보자!",
            "value": "박자 방울 소리에 맞춰 발을 굴러 보기",
            "item": "박자 방울",
            "result": "박자 방울 소리에 맞춰 발을 굴러 보니까 발걸음이 음악에 딱 맞았어!"
          }
        ]
      },
      {
        "crisis": "어? 찰흙이 돌처럼 딱딱하게 굳어 버렸어!",
        "crisisIntro": "한참 만지작거리다 잠깐 내려놨더니, 찰흙이 말라서 딱딱해졌나 봐. 조물조물 누르려 해도 꿈쩍도 안 해.",
        "crisisQuestion": "딱딱해진 찰흙, 어떻게 다시 말랑하게 만들까?",
        "solutions": [
          {
            "id": "growth.cs8.s0",
            "display": "💧 물그릇에 살짝 담그자!",
            "value": "물그릇에 찰흙을 살짝 담그기",
            "item": "물그릇",
            "result": "물그릇에 살짝 담그니까 찰흙이 촉촉해지면서 다시 말랑말랑해졌어!"
          },
          {
            "id": "growth.cs8.s1",
            "display": "💦 물을 손끝으로 콕콕 발라주자!",
            "value": "물을 손끝으로 콕콕 발라 찰흙을 주무르기",
            "item": "물그릇",
            "result": "물그릇 물을 콕콕 발라 조물조물 주무르니까 찰흙이 다시 말랑말랑해졌어!"
          }
        ]
      },
      {
        "crisis": "어? 인형 코가 삐뚤빼뚤 삐뚤어졌어!",
        "crisisIntro": "콧대를 세우려다가 손끝이 살짝 미끄러졌나 봐. 인형 코가 한쪽으로 삐뚤어져 버렸어.",
        "crisisQuestion": "삐뚤어진 코, 어떻게 바로잡을까?",
        "solutions": [
          {
            "id": "growth.cs9.s0",
            "display": "🪞 거울을 보며 다시 다듬자!",
            "value": "거울을 보며 코 모양을 다시 다듬기",
            "item": "거울",
            "result": "거울에 비춰 보며 살살 다듬으니까 코가 반듯해졌어!"
          },
          {
            "id": "growth.cs9.s1",
            "display": "👃 거울로 비교하며 살짝 눌러 고치자!",
            "value": "거울로 얼굴을 비교하며 코를 살짝 눌러 고치기",
            "item": "거울",
            "result": "거울로 비교하며 살짝 눌러 고치니까 코가 반듯해졌어!"
          }
        ]
      },
      {
        "crisis": "어? 물감이 번져서 그림이 뭉개졌어!",
        "crisisIntro": "물을 너무 많이 묻혔나 봐. 색칠한 부분이 서로 번져서 뭉개져 버렸어.",
        "crisisQuestion": "번진 물감, 어떻게 정리할까?",
        "solutions": [
          {
            "id": "growth.cs10.s0",
            "display": "🖌️ 마른 붓으로 톡톡 눌러 닦자!",
            "value": "마른 붓으로 번진 자리를 톡톡 눌러 닦기",
            "item": "마른 붓",
            "result": "마른 붓으로 톡톡 눌러 닦으니까 번진 자리가 깔끔해졌어!"
          },
          {
            "id": "growth.cs10.s1",
            "display": "🧹 마른 붓으로 살살 정리하자!",
            "value": "마른 붓으로 살살 문질러 정리하기",
            "item": "마른 붓",
            "result": "마른 붓으로 살살 정리하니까 뭉개진 자리가 깔끔해졌어!"
          }
        ]
      },
      {
        "crisis": "어? 엉뚱한 색을 칠해 버렸어!",
        "crisisIntro": "노란색인 줄 알았는데 초록색을 콕 찍었나 봐. 하늘 자리에 엉뚱한 색이 칠해졌어.",
        "crisisQuestion": "틀린 색, 어떻게 고칠까?",
        "solutions": [
          {
            "id": "growth.cs11.s0",
            "display": "🎨 덧칠 물감으로 다시 칠하자!",
            "value": "덧칠 물감으로 그 위에 다시 칠하기",
            "item": "덧칠 물감",
            "result": "덧칠 물감으로 다시 칠하니까 원하던 색으로 예쁘게 바뀌었어!"
          },
          {
            "id": "growth.cs11.s1",
            "display": "🖍️ 덧칠 물감을 톡톡 더해 고치자!",
            "value": "덧칠 물감을 톡톡 더해 색을 고치기",
            "item": "덧칠 물감",
            "result": "덧칠 물감을 톡톡 더하니까 원하던 색으로 예쁘게 바뀌었어!"
          }
        ]
      },
      {
        "crisis": "어이쿠! 자전거가 기우뚱, 넘어질 뻔했어.",
        "crisisIntro": "페달을 막 밟으려는데 자전거가 옆으로 기우뚱 흔들렸어. 하마터면 넘어질 뻔했지 뭐야!",
        "crisisQuestion": "어떻게 하면 다시 균형을 잡을 수 있을까?",
        "solutions": [
          {
            "id": "growth.cs12.s0",
            "display": "🪖 안전 헬멧을 쓰고 다시 도전하자!",
            "value": "안전 헬멧을 쓰고 다시 도전하기",
            "item": "안전 헬멧",
            "result": "헬멧을 쓰니까 마음이 든든해져서 다시 균형을 잡을 수 있었어!"
          },
          {
            "id": "growth.cs12.s1",
            "display": "🦶 발끝으로 땅을 콩콩 짚어 보자!",
            "value": "발끝으로 땅을 콩콩 짚어 보기",
            "item": "안전 헬멧",
            "result": "발끝으로 콩콩 짚으면서 천천히 균형을 되찾았어! 헬멧도 꼭 쓰고 있으니 더 든든해!"
          }
        ]
      },
      {
        "crisis": "첨벙! 물웅덩이를 지나가다가 흙탕물이 튀었어.",
        "crisisIntro": "신나게 달리다가 그만 물웅덩이를 통과했지 뭐야. 바지랑 손에 흙탕물이 튀어서 축축해졌어.",
        "crisisQuestion": "흙탕물이 튀었을 때 어떻게 하면 좋을까?",
        "solutions": [
          {
            "id": "growth.cs13.s0",
            "display": "🧻 수건으로 쓱쓱 닦자!",
            "value": "수건으로 쓱쓱 닦기",
            "item": "수건",
            "result": "수건으로 쓱쓱 닦으니까 금방 뽀송뽀송해졌어!"
          },
          {
            "id": "growth.cs13.s1",
            "display": "💧 물웅덩이를 살짝 피해서 돌아가자!",
            "value": "물웅덩이를 살짝 피해서 돌아가기",
            "item": "수건",
            "result": "물웅덩이를 살짝 피해 돌아가고, 수건으로 손을 닦으니 다시 상쾌해졌어!"
          }
        ]
      },
      {
        "crisis": "헉헉, 오르막길에서 다리에 힘이 쭉 빠졌어.",
        "crisisIntro": "언덕을 오르는데 다리가 후들후들 지치기 시작했어. 페달이 점점 무겁게 느껴졌지.",
        "crisisQuestion": "지친 다리에 힘을 다시 채우려면 어떻게 할까?",
        "solutions": [
          {
            "id": "growth.cs14.s0",
            "display": "💧 물통을 꺼내 시원하게 마시자!",
            "value": "물통을 꺼내 물 마시기",
            "item": "물통",
            "result": "시원한 물을 꿀꺽꿀꺽 마시니까 다리에 힘이 다시 솟았어!"
          },
          {
            "id": "growth.cs14.s1",
            "display": "🌬️ 잠깐 멈춰서 숨을 고르자!",
            "value": "잠깐 멈춰서 숨 고르기",
            "item": "물통",
            "result": "숨을 고르고 물통의 물을 한 모금 마시니까 다시 힘이 났어!"
          }
        ]
      },
      {
        "crisis": "길이 자꾸자꾸 이어져서 팔다리에 힘이 스르르 빠졌어.",
        "crisisIntro": "가도가도 끝이 안 보이는 길이었어. 팔다리에 힘이 빠지면서 마음까지 지쳐 갔지.",
        "crisisQuestion": "힘이 빠졌을 때 어떻게 다시 힘을 낼 수 있을까?",
        "solutions": [
          {
            "id": "growth.cs15.s0",
            "display": "🚩 응원 깃발을 흔들며 힘을 내자!",
            "value": "응원 깃발을 흔들며 힘 내기",
            "item": "응원 깃발",
            "result": "응원 깃발이 힘차게 펄럭이니까 다시 힘이 불끈 솟았어!"
          },
          {
            "id": "growth.cs15.s1",
            "display": "🎯 저 멀리 목표를 정하고 달리자!",
            "value": "저 멀리 목표를 정하고 달리기",
            "item": "응원 깃발",
            "result": "목표를 정하고 응원 깃발을 보며 달리니까 힘이 다시 났어!"
          }
        ]
      },
      // [골든템플릿 v2] Q7 단일 위기 — 동료활약 솔루션(친구/선생님 = helperPairForSeed(0)).
      //   cs16 = s0 A(책 완독) 지침 · cs17 = s0 B(이야기 만들기) 막힘. item은 result에 실제 등장하는 명사.
      { crisis: "글씨가 빽빽해져 손가락도 눈도 지침",
        crisisIntro: "다음 장부터 글씨가 더 빽빽해졌어! 손가락이 슬슬 지치고 눈도 스르르 감겨.",
        crisisIntroChat: "이제 뜻은 알게 됐어! 그런데 읽을 페이지가 아직 많이 남았어. 눈이 스르르 감기려고 해!",
        crisisQuestion: "어떻게 끝까지 힘을 낼까?",
        solutions: [
          { id: "growth.cs16.s0", display: "🧒 친구랑 번갈아 읽자!", value: "친구랑 번갈아 읽기", item: "페이지",
            result: "친구랑 한 장씩 번갈아 읽으니 페이지가 술술 넘어갔어!",
            bookFrag: "친구와 한 페이지씩 번갈아 읽었어요.\n책장이 다시 사락사락 넘어갔지요." },
          { id: "growth.cs16.s1", display: "👩‍🏫 선생님을 따라 읽자!", value: "선생님 따라 읽기", item: "입 모양",
            result: "선생님 입 모양을 따라 한 줄 한 줄 읽으니 감기던 눈이 번쩍 떠졌어!",
            bookFrag: "선생님이 입 모양으로 한 줄씩 함께 읽어 주셨어요.\n감기던 눈이 번쩍 떠졌지요." },
          { id: "growth.cs16.s2", display: "👆 친구랑 한 줄씩 짚어 보자!", value: "친구랑 손가락으로 짚어 가며 읽기", item: "글자",
            result: "친구랑 글자를 한 줄씩 콕콕 짚어 가며 읽으니 끝까지 집중할 수 있었어!",
            bookFrag: "친구와 글자를 한 줄씩 콕콕 짚으며 읽었어요.\n흐려지던 글자가 다시 또렷해졌지요." },
          { id: "growth.cs16.s3", display: "🙆 선생님이랑 기지개를 켜자!", value: "선생님이랑 기지개 켜고 쉬기", item: "기지개",
            result: "선생님이랑 기지개를 쭉 켰더니 감기던 눈이 번쩍 떠졌어!",
            bookFrag: "선생님과 함께 기지개를 쭉 켰어요.\n몸이 개운해지고 눈이 말똥말똥해졌지요." } ] },
      { crisis: "머릿속이 하얘져 한 글자도 안 써짐",
        crisisIntro: "머릿속이 하얘졌어! 연필을 쥔 손이 멈칫, 한 글자도 안 써져!",
        crisisIntroChat: "재미있는 생각이 떠올랐어! 그런데 생각이 너무 많아져서 어디부터 써야 할지 모르겠어!",
        crisisQuestion: "어떻게 시작하지?",
        solutions: [
          { id: "growth.cs17.s0", display: "🧒 친구랑 같이 고민하자!", value: "친구랑 이어 말하기", item: "이야기",
            result: "친구랑 한 마디씩 이어 말하니 막혔던 이야기가 다시 술술 풀렸어!",
            bookFrag: "친구와 한 마디씩 이야기를 이어 말했어요.\n막혔던 이야기가 다시 술술 풀렸지요." },
          { id: "growth.cs17.s1", display: "👩‍🏫 선생님한테 물어보자!", value: "선생님한테 물어보기", item: "질문",
            result: "선생님이 \"그다음엔 뭘까?\" 하고 질문해 주니 이야기가 다시 떠올랐어!",
            bookFrag: "선생님이 “그다음엔 뭘까?” 하고 질문해 주셨어요.\n하얗던 머릿속에 이야기가 반짝 떠올랐지요." },
          { id: "growth.cs17.s2", display: "🎨 친구랑 그림을 그려보자!", value: "친구랑 그림으로 그려 보기", item: "그림",
            result: "친구랑 떠오르는 걸 쓱쓱 그림으로 그려보니 막혔던 이야기가 다시 술술 풀렸어!",
            bookFrag: "친구와 떠오르는 것을 쓱쓱 그림으로 그려 보았어요.\n막혔던 이야기가 다시 굴러가기 시작했지요." },
          { id: "growth.cs17.s3", display: "📖 선생님이랑 첫 문장을 읽자!", value: "선생님이랑 첫 문장 다시 읽기", item: "첫 문장",
            result: "선생님이랑 첫 문장을 소리 내어 다시 읽으니, 막혔던 이야기가 떠올랐어!",
            bookFrag: "선생님과 첫 문장을 소리 내어 다시 읽었어요.\n그다음 이야기가 퐁퐁 떠올랐지요." } ] },
      // [골든템플릿 v2 2026-07-14] 시드1 단일 위기 — 동료활약(선생님/단짝 짝꿍 = helperPairForSeed(1)). cs18=s1A(노래)·cs19=s1B(춤).
      //   solutions 4개 = 동료별 [선생님.m0, 짝꿍.m0, 선생님.m1, 짝꿍.m1]. 해결은 '수단'만 — 목표 달성(끝까지 노래·춤)은 절정(climaxes)이 소유.
      { crisis: "조명이 눈부셔 가사가 하나도 안 떠오름",
        crisisIntro: "그런데 무대 조명이 너무 눈부셔서~ 갑자기 가사가 하나도 기억이 안 나! 머릿속이 하얘졌어!",
        crisisIntroChat: "조명이 눈부셔서 가사가 기억이 안 나! 머릿속이 하얘졌어!",
        crisisQuestion: "가사를 어떻게 떠올리지?",
        solutions: [
          { id: "growth.cs18.s0", display: "👩‍🏫 선생님 입 모양을 보자!", value: "선생님 입 모양 보고 따라 부르기", item: "입 모양",
            result: "선생님이 무대 아래에서 입 모양으로 노래를 불러 주셨어! 잊었던 가사가 술술 떠올랐어!",
            bookFrag: "선생님이 곁에서 입 모양으로 노래를 불러 주었어요.\n그러자 잊었던 가사가 하나씩 떠올랐지요." },
          { id: "growth.cs18.s1", display: "👫 짝꿍이랑 같이 부르자!", value: "짝꿍이랑 같이 부르기", item: "첫 소절",
            result: "짝꿍이 \"같이 부르자!\" 하며 첫 소절을 불러 줬어! 잊었던 가사가 다시 술술 떠올랐어!",
            bookFrag: "짝꿍이 “같이 부르자!” 하며 첫 소절을 불러 주었어요.\n잊었던 가사가 다시 또렷하게 떠올랐지요." },
          { id: "growth.cs18.s2", display: "🎵 선생님 손짓을 따라 하자!", value: "선생님 손짓을 따라 하기", item: "손짓",
            result: "선생님이 가사에 맞춰 손짓을 하나씩 보여 주셨어! 그대로 따라 하니 잊었던 가사가 술술 떠올랐어!",
            bookFrag: "선생님이 가사에 맞춰 손짓을 하나씩 보여 주셨어요.\n따라 하다 보니 가사가 술술 떠올랐지요." },
          { id: "growth.cs18.s3", display: "✋ 짝꿍이랑 손동작을 맞추자!", value: "짝꿍이랑 손동작으로 가사 떠올리기", item: "손동작",
            result: "짝꿍이 가사에 맞춰 손동작을 하나씩 보여 줬어! 따라 하니 잊었던 가사가 술술 떠올랐어!",
            bookFrag: "짝꿍이 가사에 맞춰 손동작을 하나씩 보여 주었어요.\n함께 움직이니 가사가 다시 떠올랐지요." } ] },
      { crisis: "스텝이 꼬여 중심을 잃고 넘어질 뻔함",
        crisisIntro: "그런데 빠른 부분에서 스텝이 꼬여~ 그만 휘청! 중심을 잃고 넘어질 뻔했어!",
        crisisIntroChat: "발이 꼬여 그만 휘청! 무대에서 넘어질 뻔했어!",
        crisisQuestion: "어떻게 다시 중심을 잡지?",
        solutions: [
          { id: "growth.cs19.s0", display: "👩‍🏫 선생님 손짓을 보자!", value: "선생님 동작 따라 맞추기", item: "손짓",
            result: "선생님이 무대 옆에서 손짓으로 박자를 짚어 주셨어! 따라 하니 꼬였던 발이 다시 딱딱 맞았어!",
            bookFrag: "선생님이 곁에서 손짓으로 박자를 짚어 주셨어요.\n꼬였던 발이 다시 딱딱 맞았지요." },
          { id: "growth.cs19.s1", display: "👫 짝꿍이랑 손을 잡자!", value: "짝꿍이랑 손잡고 중심 잡기", item: "균형",
            result: "짝꿍이 두 손을 꼭 잡아 주니, 휘청이던 몸이 다시 균형을 잡았어!",
            bookFrag: "짝꿍이 두 손을 꼭 잡아 주었어요.\n휘청이던 몸이 다시 균형을 잡았지요." },
          { id: "growth.cs19.s2", display: "🥁 선생님이랑 박자 세자!", value: "선생님이랑 하나 둘 셋 박자 세기", item: "박자",
            result: "선생님과 \"하나 둘 셋!\" 박자를 세었어! 그러자 꼬였던 발이 다시 박자에 딱 맞았어!",
            bookFrag: "선생님과 “하나 둘 셋!” 하고 박자를 세었어요.\n꼬였던 발이 박자에 딱 맞았지요." },
          { id: "growth.cs19.s3", display: "🪞 짝꿍이랑 거울 보듯 마주 보자!", value: "짝꿍이랑 거울 보듯 동작 맞추기", item: "거울",
            result: "짝꿍이랑 거울 보듯 마주 보고 동작을 맞추니, 엉켰던 춤이 다시 풀렸어!",
            bookFrag: "짝꿍이랑 거울을 보듯 마주 보고 동작을 맞췄어요.\n엉켰던 춤이 스르르 풀렸지요." } ] },
      // [골든템플릿 v2 2026-07-14] 시드2 단일 위기 — 동료활약(단짝 짝꿍/든든한 형 = helperPairForSeed(2)). cs20=bi0(찰흙 인형)·cs21=bi1(그림).
      //   solutions 4개 = 동료별 [짝꿍.m0, 형.m0, 짝꿍.m1, 형.m1]. 해결은 '수단'만 — 목표 달성(인형 완성·그림 완성)은 절정(climaxes)이 소유.
      { crisis: "붙인 팔다리가 자꾸 툭 떨어짐",
        crisisIntro: "그런데 붙여 놓은 팔이 자꾸 툭 떨어져! 몇 번을 붙여도 계속 떨어져 버려!",
        crisisIntroChat: "어? 붙여 놓은 팔이 자꾸 툭! 계속 떨어져 버려!",
        crisisQuestion: "어떻게 단단히 붙이지?",
        solutions: [
          { id: "growth.cs20.s0", display: "👫 짝꿍이랑 꾹 눌러 보자!", value: "짝꿍이랑 팔다리 꾹 붙이기", item: "팔다리",
            result: "짝꿍이랑 양쪽에서 꾹 눌러 주니 팔다리가 몸통에 딱 붙었어!",
            bookFrag: "짝꿍이랑 양쪽에서 팔다리를 꾹꾹 눌렀어요.\n팔다리가 몸통에 딱 붙었지요." },
          { id: "growth.cs20.s1", display: "👦 형이랑 막대를 꽂자!", value: "형이랑 막대로 꽂기", item: "막대",
            result: "형이 \"이렇게 꽂는 거야!\" 하며 가는 막대를 쏙 넣어 주니, 팔다리가 단단히 붙었어!",
            bookFrag: "형이 “이렇게 꽂는 거야!” 하며 가는 막대를 쏙 넣어 주었어요.\n팔다리가 흔들리지 않고 단단히 붙었지요." },
          { id: "growth.cs20.s2", display: "🌀 짝꿍이랑 찰흙을 더 붙이자!", value: "짝꿍이랑 이음새에 찰흙 더 붙이기", item: "찰흙",
            result: "짝꿍이랑 사이사이에 찰흙을 조금 더 붙이니 팔다리가 몸통에 착 붙었어!",
            bookFrag: "짝꿍이랑 사이사이에 찰흙을 조금씩 덧붙였어요.\n팔다리가 몸통에 착 붙었지요." },
          { id: "growth.cs20.s3", display: "💧 형이랑 꾹꾹 눌러 보자!", value: "형이랑 꾹꾹 눌러 보기", item: "팔다리",
            result: "형이랑 양쪽에서 꾹꾹 눌러 주니, 흔들리던 팔다리가 몸통에 착 붙었어!",
            bookFrag: "형이랑 양쪽에서 함께 꾹꾹 눌렀어요.\n흔들리던 팔다리가 몸통에 착 붙었지요." } ] },
      { crisis: "물이 쏟아져 그림이 번져 버림",
        crisisIntro: "그런데 물통을 발로 툭! 물이 도화지에 주르륵 쏟아졌어! 애써 그린 그림이 다 번져 버렸어!",
        crisisIntroChat: "물통이 팔에 툭 걸려서 쏟아버렸어! 앗, 그림 한쪽이 번져 버렸어!",
        crisisQuestion: "번진 부분을 어떻게 해볼까?",
        solutions: [
          { id: "growth.cs21.s0", display: "👫 짝꿍이랑 구름으로 바꾸자!", value: "짝꿍이랑 번진 자국 구름으로 만들기", item: "구름",
            result: "짝꿍이랑 번진 부분을 구름으로 색칠하니, 하늘에 떠 있는 구름처럼 보였어!",
            bookFrag: "짝꿍이랑 번진 자리를 뭉게뭉게 구름으로 색칠했어요.\n얼룩이 하늘에 뜬 구름이 되었지요." },
          { id: "growth.cs21.s1", display: "👦 형이랑 새 도화지에 그리자!", value: "형이랑 새 도화지에 다시 그리기", item: "새 도화지",
            result: "형이 새 도화지를 꺼내 줬어! \"어떤 그림을 그릴까?\" 함께 고민하니 새로운 생각이 떠올랐어!",
            bookFrag: "형이 새 도화지를 스윽 꺼내 주었어요.\n무엇을 그릴지 함께 고르니 새 생각이 몽글몽글 떠올랐지요." },
          { id: "growth.cs21.s2", display: "🎨 짝꿍이랑 덧칠하자!", value: "짝꿍이랑 번진 색 위에 덧칠하기", item: "덧칠",
            result: "짝꿍이랑 번진 색 위에 알록달록 덧칠하니, 예쁜 무늬가 생겨났어!",
            bookFrag: "짝꿍이랑 번진 색 위에 알록달록 덧칠을 했어요.\n얼룩이 예쁜 무늬로 변했지요." },
          { id: "growth.cs21.s3", display: "🧽 형이랑 번진 곳을 닦아 내자!", value: "형이랑 스펀지로 물기 닦기", item: "스펀지",
            result: "형이 스펀지로 번진 곳을 살살 닦아 줬어! 다시 그림을 그릴 준비가 됐어!",
            bookFrag: "형이 스펀지로 번진 곳을 살살 닦아 주었어요.\n도화지가 다시 뽀송해졌지요." } ] },
      // [골든템플릿 v2 2026-07-14] 시드3 단일 위기 — 동료활약(든든한 형/친구 = helperPairForSeed(3)). cs22=bi0(두발자전거)·cs23=bi1(언덕 끝까지).
      //   solutions 4개 = 동료별 [형.m0, 친구.m0, 형.m1, 친구.m1]. 해결은 '수단'만 — 목표 달성(혼자 씽씽·꼭대기 도착)은 절정(climaxes)이 소유.
      //   동료는 '응원·눈길·구호·노래' 등 곁에서 돕는 방식만 — Q7은 '이제 혼자'라 물리적으로 잡아 주지 않는다.
      { crisis: "뒤를 잡아 주던 손이 떨어져 혼자 휘청거림",
        crisisIntro: "그런데 뒤를 잡아 주던 손이 스르르 떨어졌어! 이제 혼자야! 심장이 콩닥, 자전거가 휘청휘청 흔들려!",
        crisisIntroChat: "이제 조금 더 멀리 가봐야 해! 그런데 자전거 길이 너무 울퉁불퉁해!",
        crisisQuestion: "어떻게 해야 안 넘어질 수 있을까?",
        solutions: [
          { id: "growth.cs22.s0", display: "👦 형 응원을 듣자!", value: "형 응원 들으며 타기", item: "응원",
            result: "형이 '잘한다! 그대로 가!' 하고 응원해 주니, 휘청이던 자전거가 다시 똑바로 나아갔어!",
            bookFrag: "형이 “잘한다!\n그대로 가!” 하고 응원해 주었어요.\n휘청이던 자전거가 다시 똑바로 나아갔지요." },
          { id: "growth.cs22.s1", display: "🧒 친구 응원을 들어 보자!", value: "친구 응원을 들으며 달리기", item: "응원",
            result: "친구가 \"천천히 와!\" 하고 응원해 줬어! 용기가 나서 다시 달릴 수 있었어!",
            bookFrag: "친구가 뒤에서 “천천히, 그대로!” 하고 응원해 주었어요.\n페달 밟는 발에 다시 용기가 붙었지요." },
          { id: "growth.cs22.s2", display: "🗣️ 형과 박자를 맞추자!", value: "형이랑 박자 맞추며 타기", item: "박자",
            result: "형이 '하나 둘! 하나 둘!' 박자를 맞추니, 균형을 잡을 수 있었어!",
            bookFrag: "형이 “하나 둘!\n하나 둘!” 하고 박자를 외쳐 주었어요.\n흔들리던 몸이 스르르 중심을 잡았지요." },
          { id: "growth.cs22.s3", display: "🚩 앞에 있는 곳을 바라보자!", value: "앞에 있는 곳을 바라보며 달리기", item: "나무",
            result: "눈앞의 나무를 바라보며 달리니, 용기가 나서 다시 달릴 수 있었어!",
            bookFrag: "친구가 가리킨 눈앞의 나무만 바라보며 달렸어요.\n자전거가 다시 씽씽 나아갔지요." } ] },
      { crisis: "다리 힘이 빠져 더는 못 오를 것 같음",
        crisisIntro: "그런데 다리에 힘이 쭉 빠져서 더는 못 갈 것 같아! 언덕 꼭대기가 아직 저 멀리야!",
        crisisIntroChat: "다리에 힘이 쭉 빠졌어! 꼭대기는 아직 저 멀리 있어!",
        crisisQuestion: "어떻게 힘을 낼까?",
        solutions: [
          { id: "growth.cs23.s0", display: "👦 형을 따라가자!", value: "형 따라 올라가기", item: "발자국",
            result: "형이 앞장서서 \"나만 따라와!\" 하며 발자국을 남겨 주니, 다시 힘이 났어!",
            bookFrag: "형이 “나만 따라와!” 하며 앞장서 발자국을 콕콕 남겨 주었어요.\n발자국을 따라가니 다시 힘이 났지요." },
          { id: "growth.cs23.s1", display: "🧒 친구랑 노래 부르자!", value: "친구랑 노래 부르며 오르기", item: "노래",
            result: "친구랑 \"영차 영차!\" 노래를 부르며 오르니, 다시 힘이 났어!",
            bookFrag: "친구랑 “영차 영차!” 노래를 부르며 올랐어요.\n다리에 다시 힘이 차올랐지요." },
          { id: "growth.cs23.s2", display: "💨 형이랑 숨 고르자!", value: "형이랑 숨 고르고 오르기", item: "다리",
            result: "형이랑 잠깐 멈춰 숨을 후우~ 고르니, 다리에 다시 힘이 났어!",
            bookFrag: "형이랑 잠깐 멈춰 숨을 후우 골랐어요.\n쉬어 간 다리가 다시 씩씩해졌지요." },
          { id: "growth.cs23.s3", display: "🎯 친구랑 목표 정하자!", value: "친구랑 목표 정하며 오르기", item: "꼭대기",
            result: "친구랑 \"저 나무까지만 가 보자!\" 하며 목표를 정하니, 어느새 꼭대기가 가까워졌어!",
            bookFrag: "친구랑 “저 나무까지만 가 보자!” 하고 작은 목표를 정했어요.\n어느새 꼭대기가 성큼 가까워졌지요." } ] },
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
      { id: "growth.celebrate.0", bookFrag: "\"해냈다, 해냈어!\" 하고 한 번 더 신나게 외쳤어요", label: "해냈다", qFrag: "해냈다 하고 외칠까", display: "📣 해냈다~ 하고 외치자!", value: "해냈다 하고 신나게 외치기",
        result: "해냈다~! 목소리가 하늘까지 울려 퍼졌어!" },
      { id: "growth.celebrate.1", bookFrag: "두 팔을 번쩍 들고 폴짝폴짝 만세 점프를 했어요", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰니까 기분이 하늘까지 올라갔어! 정말 신나는 순간이야!" },
      { id: "growth.celebrate.2", bookFrag: "으쓱으쓱 어깨춤을 덩실덩실 추었어요", label: "어깨춤", qFrag: "으쓱으쓱 어깨춤을 출까", display: "💃 으쓱으쓱 어깨춤을 추자!", value: "으쓱으쓱 어깨춤 추기",
        result: "으쓱으쓱! 어깨가 저절로 춤을 춰! 마치 리듬에 몸이 녹아든 것 같아!" },
      { id: "growth.celebrate.3", bookFrag: "짝 소리 나게 하이파이브를 했어요", label: "하이파이브", qFrag: "짝 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
        result: "짝! 하이파이브 소리가 시원하게 울렸어! 우리 정말 잘했어!" },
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
    farewellSignalChat: "어느새 해님이 집에 갈 준비를 하네. 오늘 도전은 여기까지인가 봐…",
    frames: {
      celebrateLead: "우리가 해냈어! 키가 쑥 자란 기분이야! 네 덕분이야! 우리 어떻게 기뻐할까?",
      restLead: "가슴이 콩콩, 아직 뿌듯해! 우리 잠깐 숨 고르자…",
      restTail: "어떻게 쉬면 좋을까?",
      farewellQuestion: "오늘 우리 정말 멋졌어! 헤어지기 전에, 마지막으로 우리 뭘 할까?"
      , helperTail: "둘 다 우리를 응원하고 싶대!"
      , helperLead: "누구랑 같이 할까?",
    },
    transitions: {
      S3: "그렇게 신나게 연습하고 있었어. 바로 그때!",
      S4: "이제 거의 다 됐어! 그런데, 어라?",
      S5: "도전을 마친 우리는 처음 자리로 돌아왔어.",
    },
    climaxByGoal: [
      "우리가 마지막 장까지 또박또박 읽어 내니까… 드디어 그림책 한 권을 다 읽어냈어요!",
      "우리가 처음부터 끝까지 술술 이야기하니까… 드디어 나만의 이야기가 완성됐어요!",
      "우리가 크게 숨 쉬고 끝까지 노래하니까 랄랄라! 박수가 쏟아졌어!",
      "우리가 음악에 딱 맞춰 끝까지 추니까 짠! 멋진 춤을 췄어!",
      "드디어 마지막 눈을 콕! 세상에 하나뿐인 인형이 완성됐어요!",
      "드디어 마지막 색을 칠하니 짠! 멋진 그림이 완성됐어요!",
      "우리가 힘차게 페달을 밟으니까 씽, 두발자전거가 쭉 나아갔어요! 우리가 해냈어요!",
      "우리가 언덕 끝까지 씽씽 달리니까 멀리멀리 도착했어요! 우리가 해냈어요!"
    ],
    farewellByGoal: [
      "오늘 정말 고마워. 네 덕분에 책 한 권을 끝까지 읽어냈어.",
      "오늘 정말 고마워. 네 덕분에 나만의 이야기를 끝까지 만들었어.",
      "오늘 정말 고마워. 네 덕분에 노래를 끝까지 해냈어.",
      "오늘 정말 고마워. 네 덕분에 춤을 끝까지 해냈어.",
      "오늘 정말 고마워. 네 덕분에 찰흙 인형을 완성했어.",
      "오늘 정말 고마워. 네 덕분에 그림을 끝까지 완성했어.",
      "오늘 정말 고마워. 네 덕분에 두발자전거를 씽 타게 됐어.",
      "오늘 정말 고마워. 네 덕분에 씽씽 멀리까지 달렸어."
    ],
  },
  // [완전저작 2026-07-08] nature = 여섯 번째 저작 테마. 레지스터: 감각 관찰형 (소리·냄새·촉감이 이끄는 산책, 고요한 경이).
  // 충돌 해소: helper 아기 새→개구리(goal 둥지와 동일 개체), 계절 정합(클로버→둥지→반딧불이→단풍, 눈 언덕→단풍 언덕).
  // 시드 이야기: s0 풀숲의 아기 새(시냇가) · s1 해질녘 길 잃은 새(꽃밭) · s2 반딧불이의 저녁(큰 나무) · s3 가을 언덕의 선물(단풍 언덕)
  nature: {
    backgrounds: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
    greetings: [
      "안녕! 나는 밀리야. 여긴 맑은 시냇가야. 돌 틈에서 물소리가 졸졸졸 노래해!",
      "안녕! 나는 밀리야. 여긴 알록달록 꽃밭이야. 꽃향기가 코끝에 살랑살랑!",
      "안녕! 나는 밀리야. 여긴 아주아주 큰 나무 아래야. 나뭇잎 사이로 햇살이 반짝반짝 쏟아져!",
      "안녕! 나는 밀리야. 여긴 단풍 언덕이야. 빨간 잎 노란 잎이 바람에 팔랑팔랑 춤춰!",
    ],
    greetingsChat: ["안녕! 나는 밀리야. 여기 시냇물이 졸졸 흐르고 있어.", "안녕! 나는 밀리야. 여기 알록달록 꽃들이 가득한 꽃밭이야.", "안녕! 나는 밀리야. 여긴 아주아주 큰 나무 아래야.", "안녕! 나는 밀리야. 여긴 단풍 언덕이야. 나무들이 빨갛고 노랗게 물들었어."],
    invite: {
      bubble: "나 지금 막 자연 산책을 나가려던 참이야! 너랑 같이 가면 백배 더 신기할 텐데!",
      question: "나랑 같이 가 줄래? 어떻게 출발할까?",
    },
  inviteChat: "방금 산책을 하려던 참이야! 너도 같이 가면 재미있는 일이 잔뜩 있을 거야!",
    playActions: [
      { id: "nature.play.0", bookFrag: "귀를 쫑긋 세우고 바람 소리를 들으며 놀았어요", label: "귀 쫑긋", qFrag: "귀를 쫑긋 세우고 출발할까", display: "👂 귀를 쫑긋! 세우고 출발!", value: "귀를 쫑긋 세우고 출발하기",
        result: "귀를 쫑긋! 새소리와 물소리가 와글와글 들려." },
      { id: "nature.play.1", bookFrag: "킁킁 풀 내음을 맡으며 신나게 놀았어요", label: "킁킁 냄새", qFrag: "킁킁 냄새 맡으며 출발할까", display: "👃 킁킁! 냄새 맡으며 출발!", value: "킁킁 냄새를 맡으며 출발하기",
        result: "킁킁, 풀 내음이 코끝을 간지럽혀!" },
      { id: "nature.play.2", bookFrag: "살금살금 조용히 걸으며 신나게 놀았어요", label: "살금살금", qFrag: "살금살금 출발할까", display: "🤫 살금살금 출발!", value: "살금살금 조용히 출발하기",
        result: "살금살금… 조용히 걸으며 출발!" },
      { id: "nature.play.3", bookFrag: "기지개를 쭉 켜고 신나게 놀았어요", label: "기지개", qFrag: "기지개를 쭉 켜고 출발할까", display: "🙆 기지개 쭉! 켜고 출발!", value: "기지개를 쭉 켜고 출발하기",
        result: "기지개를 쭈욱! 몸이 가벼워졌어." },
    ],
    episodes: [
      { // 시드0 (시냇가) — "숨은 네잎클로버와 기우는 둥지" (A=네잎클로버 / B=둥지 살펴 주기)
        // [골든템플릿 v2 2026-07-13] 워크북 v1.6-final로 이관. 레지스터: 감각 관찰(고요한 경이 — "모험" 금지).
        sense: "어? 네잎클로버가 살짝 보였다 숨었어! 나무 위엔 둥지가 아슬아슬 기울어지고 있어!",
        senseChat: "어? 저기 클로버 숲이 있어!⏎근데 나무 위 둥지는 흔들리고 있어!",
        senseQuestion: "먼저 어디부터 가 볼까?",
        approaches: [
          { id: "nature.explore.0.a", bookFrag: "클로버 풀숲 쪽으로 성큼 다가갔어요", display: "🍀 클로버 풀숲으로!", value: "클로버 풀숲으로 가 보기",
            result: "네잎클로버가 풀숲 어딘가에 숨어서 보이지 않아. 숨바꼭질하듯 찾아야겠어." },
          { id: "nature.explore.0.b", bookFrag: "소리가 난 나무를 올려다보았어요", display: "🐣 둥지 나무로!", value: "둥지 나무로 가 보기",
            result: "나무 위 둥지가 한쪽으로 기울어 있어! 새들이 금방이라도 집을 잃을 것 같아!" } ],
        situation: "풀숲엔 네잎클로버가 꼭꼭 숨었고, 나무 위 둥지는 아슬아슬 기울어져. 풀숲도 나무 위도 살펴볼 게 가득한 하루야!",
        situationChat: "풀숲도 나무 위도 살펴볼 게 가득해!",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[0, 1], [0, 1]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [4, 5], // v2 Q7 단일 위기: A=빽빽한 풀숲(cs4) / B=바람에 기우는 둥지(cs5)
        goalResults: [
          "좋아, 네잎클로버를 찾아보자! 풀숲을 조심조심 뒤져 보자!",
          "좋아, 둥지를 살펴 보자! 아슬아슬 흔들리는 나무에 다가가 보자!" ],
        // Q5 걸림돌·놀이 (시드 공유, 도구 없음) — 돌다리 물장구. 에코는 목표별
        obstaclePlay: {
          bubble: "앗, 가는 길에 진흙탕이 질퍽질퍽! 발을 뗄 때마다 뽁! 뽁! 소리가 나서 웃음이 나!",
          bubbleChat: "앗, 가는 길에 진흙탕을 마주쳤어. 질퍽질퍽해서 발을 뗄 때마다 소리가 나!",
          question: "진흙탕을 어떻게 지나가지?",
          options: [
            { id: "nature.ep0.obstacle.a", bookFrag: "신발을 벗고 뽁뽁 진흙탕을 걸었어요", display: "🦶 맨발로 뽁뽁 걸어가자!", value: "맨발로 뽁뽁 걸어가기", result: "신발을 벗고 뽁! 뽁! 발가락 사이로 진흙이 삐죽, 간지러워서 깔깔 웃었어!" },
            { id: "nature.ep0.obstacle.b", bookFrag: "넓적 나뭇잎을 징검다리처럼 밟고 지나갔어요", display: "🌿 나뭇잎을 밟으며 가자!", value: "넓적 나뭇잎을 밟고 가기", result: "넓적 나뭇잎을 징검다리처럼 밟고 사뿐사뿐! 아슬아슬해서 깔깔 웃었어!" } ],
          echoes: [
            ["맨발로 진흙탕을 뽁뽁 지나가니 발이 차가워! 드디어 클로버 풀밭에 도착했어.", "나뭇잎을 밟고 진흙탕을 지나가니 발이 간지러워! 드디어 클로버 풀밭에 도착했어."],
            ["맨발로 진흙탕을 뽁뽁 지나서, 나무 아래에 도착했어.", "나뭇잎을 밟고 진흙탕을 사각사각 지나서, 나무 아래에 도착했어."] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (id: nature.ep0.mid{branch}.{a|b})
        mids: [
          { question: "네잎클로버를 어떻게 찾아보지?", options: [
            { id: "nature.ep0.mid0.a", bookFrag: "풀잎을 한 잎씩 자세히 살펴보았어요", display: "🔍 자세히 한 잎씩 보자!", value: "자세히 한 잎씩 보기", result: "한 잎씩 자세히 살펴봤지만~" },
            { id: "nature.ep0.mid0.b", bookFrag: "코를 킁킁거리며 풀 내음을 맡아 보았어요", display: "👃 킁킁 냄새로 찾아보자!", value: "킁킁 냄새로 찾아보기", result: "킁킁 냄새를 따라가 봤지만~" } ] },
          { question: "둥지를 어떻게 안전하게 붙잡아 줄까?", options: [
            { id: "nature.ep0.mid1.a", bookFrag: "튼튼한 나뭇가지를 받쳐 보았어요", display: "🧶 나뭇가지로 받치자!", value: "나뭇가지로 받치기", result: "나뭇가지로 받치려는데~" },
            { id: "nature.ep0.mid1.b", bookFrag: "질긴 덩굴로 둥지를 묶어 보았어요", display: "🌿 덩굴로 묶자!", value: "덩굴로 묶기", result: "덩굴로 둥지를 묶으려는데~" } ] } ],
        glimpses: [
          "자세히 보니 세잎클로버만 잔뜩 있어. 네잎은 어디에도 안 보여.",
          "나무 아래 도착! 둥지 속 아기 새 두 마리가 삐약삐약 울고, 둥지도 자꾸 기울어져!" ],
        glimpseChat: [undefined, "자세히 보니 둥지가 한쪽으로 기울어 금방이라도 떨어질 것 같아! 아기 새들이 삐약삐약 울고 있어."],
        climaxes: [
          "바위 옆에서 무언가 반짝여. 어? 진짜 네잎클로버를 찾았어!",
          "둥지가 다시 튼튼해졌어! 어미 새가 짹짹 고마워하며 아기 새들을 꼭 안아 줬어!" ],
        echoes: [
          "네잎클로버를 손에 꼭 쥐니 행운이 반짝! 저기 나무 위 둥지에서도 아기 새가 빼꼼, 반갑게 인사했어!",
          "어미 새가 깃털 하나를 선물해 줬어! 풀숲을 보니 네잎클로버도 반짝 고개를 내밀었어!" ],
        // [엄격분리 2026-07-22] A(클로버): 아기 새(다른 목표)는 s0B 소유 — 클로버 중심 + 동료 작별.
        echoChat: ["네잎클로버를 꼭 쥐니 행운이 생길 거 같아! 손안에서 초록빛이 반짝반짝 빛났어!", "어미 새가 고맙다며 반짝이는 깃털 하나를 선물해 줬어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "네잎클로버를 어떻게 할까?", options: [
              { id: "nature.ep0.rest0.a", display: "🎒 주머니에 살짝 넣어 두자!", value: "네잎클로버 주머니에 넣기",
                result: "주머니에 행운을 데리고 가는 기분이야." },
              { id: "nature.ep0.rest0.b", display: "✨ 두 손으로 꼭 감싸 보자!", value: "네잎클로버 두 손에 감싸기",
                result: "두 손으로 감싸니 행운이 따뜻하게 느껴졌어!" } ] },
            { question: "반짝이는 깃털을 어떻게 해 볼까?", options: [
              { id: "nature.ep0.rest1.a", display: "🪶 볼에 살살 대 보자!", value: "깃털을 볼에 대 보기",
                result: "간질간질! 깃털이 볼을 간질여 웃음이 났어!" },
              { id: "nature.ep0.rest1.b", display: "👀 햇빛에 비춰 보자!", value: "깃털을 햇빛에 비춰 보기",
                result: "햇빛을 받자 깃털이 무지개처럼 반짝였어!" } ] },
          ],
          farewell: [
            { question: "우리 어떻게 인사할까?", options: [
              { id: "nature.ep0.bye0.a", display: "🤝 다음에 또 만나자고 약속하자!", value: "다음에 또 만나자 약속하기" },
              { id: "nature.ep0.bye0.b", display: "👋 손 흔들며 잘 가라고 인사하자!", value: "손 흔들며 잘 가 인사하기" } ] },
            { question: "새들에게 어떻게 인사할까?", options: [
              { id: "nature.ep0.bye1.a", display: "🪶 깃털을 흔들며 인사하자!", value: "깃털 흔들며 인사하기" },
              { id: "nature.ep0.bye1.b", display: "👋 나뭇가지 아래서 손을 흔들자!", value: "나뭇가지 아래서 손 흔들기" } ] },
          ],
        },
        farewells: [
          "클로버 잎에 이슬이 또르르 맺혔어. \"꽃밭에도 놀러 갈까~\" 소곤소곤, 마음이 두근거려!",
          "깃털이 바람에 팔랑 날렸어. \"꽃밭으로 데려다줄게~\" 소곤소곤, 마음이 두근거려!" ],
        // [북 연동 2026-07-08] 완주 산출물 저작 — 북 세계 규칙(주인공 단독, spec §0). 레지스터: 감각 관찰(고요한 경이·"모험" 금지). 검수: companion-book-nature.md
        summaries: [
          "시냇가 풀숲에서 세 잎 클로버만 자꾸 나왔어. {주인공:이는} 네잎클로버를 찾아내기로 했지. 발 빠지는 진흙탕도, 빙 둘러싼 키 큰 풀도 헤쳐 나갔어! 네 잎을 찾은 오늘이 그대로 그림책이 됐어.",
          "시냇가 건너편 나무 위 둥지가 바람에 흔들렸어. {주인공:이는} 그 나무의 둥지를 살피기로 했지. 발 빠지는 진흙탕도 기울어진 둥지도 이겨 냈어! 아기 새의 삐약 소리를 들은 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["네잎클로버는 어디에 있을까?", "네잎클로버를 찾아서", "시냇가의 네잎클로버"],
          ["아기 새 둥지는 무사할까?", "기울어진 아기 새 둥지", "아기 새를 도와줄 수 있을까?"] ],
        bookIntro: [
          "맑은 시냇물이 졸졸졸 노래하는 시냇가에 아침 해가 반짝인다. {주인공:이가} 돌 틈 물소리에 귀를 쫑긋 세우며 걸어온다",
          "맑은 시냇물이 졸졸졸 노래하는 시냇가에 아침 해가 반짝인다. {주인공:이가} 돌 틈 물소리에 귀를 쫑긋 세우며 걸어온다" ],
        bookEnding: [
          "손안의 네잎클로버를 꼭 쥐고, 시냇물 소리를 자장가 삼아 하루가 포근하게 닫힌다",
          "둥지로 돌아간 아기 새가 빼꼼 고개를 내밀고 짹짹 인사한다. 시냇물 소리를 자장가 삼아 스르르 잠드는 밤이다" ] },
      { // 시드1 (꽃밭) — [골든템플릿 v2 2026-07-14] 워크북 v1.6-final 이관. bi0=소원 꽃 깨우기 / bi1=반딧불이 만나기.
        //   목표쌍 = GOAL_PAIR_INDEX.nature[1]=[4,2](소원꽃=goal.4·반딧불이=goal.2). Q7 단일 위기 = crisisSingle:[6,7]. 레지스터: 고요한 경이.
        sense: "어? 꽃송이 하나가 유난히 반짝여! 저쪽 풀숲에선 뭔가 깜빡깜빡 빛이 나.",
        senseChat: "어? 저기 꽃 하나가 희미하게 반짝이고 있어.⏎그리고 풀숲에선 작은 불빛도 보여!",
        senseQuestion: "무엇을 먼저 살펴볼까?",
        approaches: [
          { id: "nature.explore.1.a", bookFrag: "유난히 반짝이는 꽃송이를 살며시 들여다보았어요", display: "🌸 반짝이는 꽃을 보자!", value: "반짝이는 꽃을 살펴보기",
            result: "눈을 꼭 감은 소원 꽃이 희미한 빛만 내고 있어. 아직 잠들어 있나 봐!" },
          { id: "nature.explore.1.b", bookFrag: "풀숲에서 깜빡이는 빛 쪽으로 살금살금 다가갔어요", display: "✨ 깜빡이는 빛을 보자!", value: "깜빡이는 빛을 살펴보기",
            result: "풀숲에서 작은 불빛이 깜빡깜빡, 반딧불이가 숨어 있나 봐!" } ],
        situation: "잠든 소원 꽃도, 숨어 있는 반딧불이도~ 꽃밭엔 신기한 게 가득해!",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[4, 2], [4, 2]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [6, 7], // v2 Q7 단일 위기: bi0=꽃잎 안 열림(cs6) / bi1=반딧불이 숨음(cs7)
        goalResults: [
          "좋아, 소원 꽃을 깨워 주자! 꽃잎을 살살 만져 보자.",
          "좋아, 반딧불이를 만나러 가자! 빛을 따라가자." ],
        // Q5 걸림돌·놀이 — ⚠️ 워크북 "홀씨 한 번 더 날리기"(놀이 반복)를 앞을 막은 홀씨 구름 길목으로 재프레임.
        obstaclePlay: {
          bubble: "앗, 가는 길에 민들레 홀씨가 잔뜩! 앞이 온통 하얀 홀씨로 막혔어! 지나가려면 이 홀씨 구름을 헤쳐야 해!",
          bubbleChat: "앗, 그런데 하얀 민들레 홀씨가 우리 앞을 온통 막았어! 마치 하얀 구름 속에 있는 것 같아!",
          question: "하얀 홀씨 구름을 어떻게 지나갈까?",
          // [§11.2 재저작 2026-07-22, ST-B 배정표 A.2] 옛 B "데굴데굴 굴러서"는 게임(홀씨 탭)과
          // 모순이라 홀씨 탭 동사로 재저작 — A=후 불기 / B=톡톡 터뜨리기. 둘 다 홀씨 만지기.
          options: [
            { id: "nature.ep1.obstacle.a", bookFrag: "후~ 하고 불어 홀씨 구름을 헤치며 나아갔어요", display: "🌬️ 후~ 불어서 길을 만들자!", value: "후 불어서 홀씨를 헤치기", result: "후~! 홀씨가 하얀 눈처럼 폴폴 날렸어. 온통 하얘져서 깔깔 웃음이 났어!" },
            { id: "nature.ep1.obstacle.b", bookFrag: "홀씨를 톡톡 터뜨리며 헤치고 지나갔어요", display: "✨ 홀씨 톡톡 터뜨리며 가자!", value: "홀씨를 톡톡 터뜨리며 가기", result: "톡톡! 홀씨가 뿅뿅 터지며 하얗게 흩날렸어. 깔깔 웃음이 났어!" } ],
          echoes: [
            ["홀씨 구름을 후 불어 길을 만들고, 소원 꽃 앞에 도착했어.", "홀씨를 톡톡 터뜨리며, 소원 꽃 앞에 도착했어."],
            ["후~ 바람을 불어 홀씨를 밀어내니, 반딧불 빛이 다시 보였어!", "홀씨를 톡톡 터뜨리며, 반딧불 빛을 따라갔어."] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (%MID_ACT%는 p9)
        mids: [
          { question: "꽃잎을 어떻게 열까?", options: [
            { id: "nature.ep1.mid0.a", bookFrag: "이슬 한 방울을 꽃잎에 톡 떨어뜨렸어요", display: "💧 이슬을 톡! 떨어뜨리자", value: "이슬 한 방울을 톡 떨어뜨리기", result: "이슬 한 방울을 톡 떨어뜨렸어. 하지만 꽃잎은 꿈쩍도 하지 않았어." },
            { id: "nature.ep1.mid0.b", bookFrag: "꽃에게 다정한 노래를 불러 주었어요", display: "🎵 노래를 불러 주자!", value: "노래를 불러 주기", result: "작은 목소리로 노래를 불러 줬어. 하지만 꽃잎은 꿈쩍도 하지 않았어." } ] },
          { question: "어떻게 할까?", options: [
            { id: "nature.ep1.mid1.a", bookFrag: "숨을 죽이고 조용히 기다렸어요", display: "🤫 조용히 기다리자!", value: "조용히 기다리기", result: "조용히 기다리는데~" },
            { id: "nature.ep1.mid1.b", bookFrag: "나무 그늘 진 어두운 곳을 찾아갔어요", display: "🌙 어두운 곳을 찾자!", value: "어두운 곳을 찾아가기", result: "그늘진 곳으로 살금살금 가는데~" } ] } ],
        glimpses: [
          "가까이 다가가 보니, 소원 꽃이 꽃잎을 꼭 다문 채 잠들어 있어.",
          "빛이 점점 가까워져! 그런데 아직 환해서 반딧불이가 자꾸 숨어 버려." ],
        glimpseChat: [undefined, "빛을 따라가 보니 잎사귀 뒤에 반딧불이가 있어! 그런데 부끄러운지 숨어 버렸어."],
        climaxes: [
          "드디어 소원 꽃이 활짝 피었어! 스르르, 달콤한 향기가 온 꽃밭에 퍼졌지!",
          "반딧불이가 하나둘 모여들었어! 꽃밭 전체가 작은 별들로 가득 찬 것 같아!" ],
        climaxChat: ["드디어 소원 꽃이 활짝 피었어! 향기가 바람에 실려 퍼지고 있어!", undefined],
        echoes: [
          "꽃이 첫 소원을 살며시 들어줬어! 달콤한 향기를 따라 반딧불이도 하나둘 모여들어 반짝였지.",
          "반딧불이 불빛이 손등에 살짝 내려앉았어! 저 멀리 소원 꽃도 향기를 풍기며 활짝 피어났지." ],
        // [연속성 2026-07-21] A: 소원 비는 장면 없이 "들어줬어" 선행 → 비는 비트를 보여준다. B: 꽃이 피어난 인과("그 반짝임에") 보강.
        // [엄격분리 2026-07-22] A(소원꽃): 반딧불이(다른 목표) 제거 / B(반딧불이): 소원꽃 언급 제거.
        echoChat: ["활짝 핀 소원 꽃이 향긋한 향기를 폴폴 풍기고 있어!", "반딧불이가 손등에 살짝 내려앉았어! 손끝이 반짝반짝 빛나."],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "활짝 핀 소원 꽃을 어떻게 할까?", options: [
              { id: "nature.ep1.rest0.a", display: "👃 향기를 킁킁 맡아 보자!", value: "소원 꽃 향기 맡기",
                result: "킁킁~ 달콤한 꽃향기가 코끝에 가득해!" },
              { id: "nature.ep1.rest0.b", display: "🌸 꽃잎을 살살 만져 보자!", value: "소원 꽃잎 만지기",
                result: "보들보들! 꽃잎이 살랑살랑 흔들렸어." } ] },
            { question: "반딧불이와 어떻게 놀아 볼까?", options: [
              { id: "nature.ep1.rest1.a", display: "😶 숨을 죽이고 가만히 있자!", value: "숨 죽이고 가만히 있기",
                result: "가만히 있으니 반딧불이가 더 오래 머물러 주었어!" },
              { id: "nature.ep1.rest1.b", display: "👐 살살 들어 꽃 위에 놓아 주자!", value: "살살 들어 꽃 위에 놓아 주기",
                result: "반딧불이가 꽃잎 위에 내려앉아 더 환하게 반짝였어!" } ] },
          ],
          farewell: [
            { question: "소원 꽃에게 어떻게 인사할까?", options: [
              { id: "nature.ep1.bye0.a", display: "🌸 또 만나자고 소곤소곤 말하자!", value: "또 만나자고 소곤소곤 말하기" },
              { id: "nature.ep1.bye0.b", display: "👋 꽃밭을 향해 손을 흔들자!", value: "꽃밭을 향해 손 흔들기" } ] },
            { question: "반딧불이에게 어떻게 인사할까?", options: [
              { id: "nature.ep1.bye1.a", display: "✨ 손등을 살짝 들어 보내 주자!", value: "손등을 살짝 들어 보내 주기" },
              { id: "nature.ep1.bye1.b", display: "👋 손을 흔들며 잘 가라고 인사하자!", value: "손 흔들며 잘 가 인사하기" } ] },
          ],
        },
        farewells: [
          "꽃씨 하나가 손에 톡 떨어졌어. \"큰 나무 아래에 심어 줘~\" 하고 속삭이는 것 같아!",
          "반딧불이가 앞장서 팔랑 날아갔어. \"큰 나무 아래로 데려다줄게~\" 하고 반짝이는 것 같아!" ],
        summaries: [
          "꽃밭 안쪽에 소원 꽃 한 송이가 꼭 닫혀 있었어. {주인공:이는} 그 꽃을 깨워 주기로 했지. 하얗게 날리는 민들레 홀씨도, 빙 둘러싼 키 큰 꽃들도 헤쳐 나갔어! 꽃잎이 활짝 열린 오늘이 그대로 그림책이 됐어.",
          "해가 기운 꽃밭에서 작은 불빛이 깜빡깜빡 빛났어. {주인공:이는} 그 반딧불이를 만나 보기로 했지. 하얗게 날리는 민들레 홀씨도, 빙 둘러싼 키 큰 꽃들도 헤쳐 나갔어! 손등에 불빛이 앉은 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["잠든 소원 꽃은 언제 필까?", "꼭 닫힌 꽃을 깨워 줘!", "한 송이 꽃이 피는 순간"],
          ["반딧불이를 만날 수 있을까?", "풀숲의 작은 불빛", "어둠 속에서 빛난 친구"] ],
        bookIntro: [
          "꽃향기가 살랑살랑 코끝을 간질이는 알록달록 꽃밭이다. {주인공:이가} 킁킁 향기를 따라 꽃밭 사이로 들어선다",
          "꽃향기가 살랑살랑 코끝을 간질이는 알록달록 꽃밭이다. {주인공:이가} 킁킁 향기를 따라 꽃밭 사이로 들어선다" ],
        bookEnding: [
          "활짝 핀 소원 꽃 향기가 꽃밭 가득 퍼지고, 노을 진 꽃밭을 뒤로하고 하루가 포근하게 닫힌다",
          "반딧불이들이 반짝반짝 밤 인사를 하며 곁을 지나간다. 그 불빛을 눈에 담고 스르르 잠드는 밤이다" ] },
      { // 시드2 (큰 나무) — [골든템플릿 v2 2026-07-14] 워크북 v1.6-final 이관. bi0=단풍잎 왕관 만들기 / bi1=아기 부엉이 돕기.
        //   ⚠️ 워크북 원문 "다람쥐"=nature.helper.0과 goal↔helper 충돌 → 청설모 개명(2026-07-14) → 4-6세 친숙도로 아기 부엉이 재개명(2026-07-15, 나무구멍 둥지 정합·nature 충돌 0).
        //   목표쌍 = GOAL_PAIR_INDEX.nature[2]=[3,5](왕관=goal.3·부엉이=goal.5 신설). Q7 단일 위기 = crisisSingle:[8,9]. 레지스터: 고요한 경이.
        sense: "어? 나무 구멍 속에서 뭔가 부스럭 소리가 나! 낙엽 더미엔 알록달록 단풍잎도 수북해.",
        senseChat: "어? 저기 나무 구멍에서 부스럭 소리가 나!⏎그리고 낙엽 더미엔 단풍잎이 수북하게 쌓여 있어.",
        senseQuestion: "무엇을 먼저 살펴볼까?",
        approaches: [
          { id: "nature.explore.2.a", bookFrag: "나무 구멍 속을 살며시 들여다보았어요", display: "🕳️ 나무 구멍을 살펴보자!", value: "나무 구멍 속을 살펴보기",
            result: "나무 구멍 속에서 꼬물꼬물 작은 생명체가 움직이고 있어! 뭐지?" },
          { id: "nature.explore.2.b", bookFrag: "발밑에 쌓인 단풍잎을 조심조심 들여다보았어요", display: "🍁 단풍잎을 모아 보자!", value: "단풍잎을 모아 보기",
            result: "알록달록 단풍잎이 발밑에 모래처럼 쌓였어!" } ],
        situation: "발밑의 단풍잎도, 나무 구멍 속 꼬물이도~ 큰 나무 아래엔 놀거리가 가득해!",
        situationChat: "붉은 단풍잎도, 나무 구멍 속 꼬물이도~ 놀거리가 가득해! 무엇을 먼저 하지?",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[8, 9], [8, 9]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [8, 9], // v2 Q7 단일 위기: bi0=흩어진 단풍잎(cs8) / bi1=겁먹은 아기 부엉이(cs9)
        goalResults: [
          "좋아, 단풍잎 왕관을 만들자! 예쁜 잎을 모으자.",
          "좋아, 나무 구멍 속을 살펴보자! 꼬물거리는 게 뭘까 궁금해!" ],
        // Q5 걸림돌·놀이 — [게임 정합 재저작 2026-07-24, 사용자 확정 문안] "빠졌어→나오자"를 버리고
        //   "낙엽이 잔뜩→쓸어 모아 산 쌓기/풍덩"으로. leaf 게임 화면(쓸어 모아 산을 쌓고 마지막에
        //   풍덩)과 1:1 — 옛 겉면 카피("나오자")는 값·bookFrag("풍덩 뛰어들기")와도 어긋나 있었다
        //   (정합 감사 spec 2026-07-24). 부수 효과: 왕관 경로 에코가 "게임에서 모은 낙엽 산"에서
        //   재료를 고르는 것으로 Q6(엮기)에 직결되고, Q7 위기 cs8("모은 잎이 바람에 흩어짐")의
        //   전제(모아 둔 잎)가 Q5에서 실제로 만들어진다.
        obstaclePlay: {
          bubble: "우와, 발밑에 알록달록 낙엽이 잔뜩 흩어져 있어! 사각사각, 밟을 때마다 가을 소리가 나!",
          bubbleChat: "우와, 발밑에 알록달록 낙엽이 수북해! 사각사각, 밟을 때마다 가을 소리가 나!",
          question: "무엇부터 해볼까?",
          options: [
            { id: "nature.ep2.obstacle.a", bookFrag: "낙엽을 쓱쓱 쓸어 모아 커다란 낙엽 산을 쌓았어요", display: "🍂 낙엽을 쓸어 모으자!", value: "낙엽을 쓸어 모아 낙엽 산 쌓기", result: "쓱쓱! 낙엽을 쓸어 모으니 커다란 산이 됐어!" },
            { id: "nature.ep2.obstacle.b", bookFrag: "폭신한 낙엽 속으로 풍덩 뛰어들었어요", display: "🍁 낙엽에 풍덩 뛰어들자!", value: "낙엽에 풍덩 뛰어들기", result: "풍덩! 낙엽 속으로 뛰어드니 폭신폭신 포근했어!" } ],
          // 카드B 에코는 사용자 확정 문안의 최소 파생("산에서"→"속에서" / "쓱쓱 모으니"→"헤치고 나니") —
          // 카드B(풍덩)는 책 문장이 산을 안 쌓아 "산" 전제를 카드A 전용으로 스코프(reviewer 2R).
          echoes: [
            ["낙엽 산에서 가장 예쁜 단풍잎을 골랐어! 멋진 왕관을 만들 수 있겠어!", "낙엽 속에 풍덩 뛰어들어 가장 예쁜 단풍잎을 골랐어! 멋진 왕관을 만들 수 있겠어!"],
            ["낙엽을 쓱쓱 모으니 숨겨진 길이 나타났어! 나무 구멍이랑 가까워 졌다!", "낙엽을 헤치고 나니 숨겨진 길이 나타났어! 나무 구멍이랑 가까워 졌다!"] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (%MID_ACT%는 p9)
        mids: [
          { question: "단풍잎을 어떻게 엮어 볼까?", options: [
            { id: "nature.ep2.mid0.a", bookFrag: "질긴 풀줄기로 단풍잎을 엮었어요", display: "🌿 풀줄기로 엮자!", value: "풀줄기로 엮기", result: "좋아, 풀줄기로 하나씩 엮어 보자." },
            { id: "nature.ep2.mid0.b", bookFrag: "거미줄을 살짝 빌려 단풍잎을 엮었어요", display: "🕸️ 거미줄을 빌리자!", value: "거미줄을 빌려 엮기", result: "좋아, 거미줄을 살짝 빌려 엮어 보자." } ] },
          { question: "안을 어떻게 살펴볼까?", options: [
            { id: "nature.ep2.mid1.a", bookFrag: "손전등을 나무 구멍 속으로 가만히 비추었어요", display: "🔦 손전등을 비추자!", value: "손전등을 비추기", result: "손전등을 비춰 보는데~" },
            { id: "nature.ep2.mid1.b", bookFrag: "귀를 쫑긋 세우고 나무 구멍 속 소리에 귀 기울였어요", display: "👂 귀를 기울여 보자!", value: "귀를 기울여 보기", result: "귀를 쫑긋 세우고 들어 보는데~" } ] } ],
        glimpses: [
          "빨강, 노랑 단풍잎을 잔뜩 모았어! 이제 왕관을 만들 차례야!",
          "나무 구멍 안을 들여다봤지만 너무 캄캄해! 안에서 훌쩍훌쩍 우는 소리가 들려." ],
        climaxes: [
          "짜잔! 알록달록 단풍잎 왕관이 완성됐어! 머리에 폭 쓰니 숲의 주인공이 된 기분이야!",
          "엄마 부엉이 소리를 따라가니~ 드디어 엄마를 만났어! 아기 부엉이가 폴짝 안겼어!" ],
        climaxChat: ["짜잔! 알록달록 단풍잎 왕관이 완성됐어!", "그때 어디선가 \"부우!\" 엄마 부엉이가 날아왔어! 아기 부엉이가 폴짝 안기며 웃었어!"],
        echoes: [
          "왕관을 쓰니 진짜 숲의 주인공 같아! 나무 구멍 속 꼬물이도 빼꼼 쳐다봐.",
          "엄마 부엉이가 도토리 두 알을 선물했어! 옆엔 예쁜 단풍잎 왕관 재료도 수북했어." ],
        // [엄격분리 2026-07-22] A(왕관): 꼬물이(다른 목표)는 s2B 소유 — 왕관 중심 + 동료 작별.
        echoChat: ["왕관을 쓰니 숲의 주인공이 된 것 같아! 알록달록 단풍잎이 살랑살랑 흔들려!", "엄마 부엉이가 도토리 두 알을 선물해 줬어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "단풍잎 왕관을 쓰고 무엇을 할까?", options: [
              { id: "nature.ep2.rest0.a", display: "👑 한 바퀴 빙 돌아 보자!", value: "왕관 쓰고 한 바퀴 돌기",
                result: "빙~ 단풍잎이 팔랑팔랑 흔들렸어." },
              { id: "nature.ep2.rest0.b", display: "🍁 우리가 써보자!", value: "우리가 단풍잎 왕관 써 보기",
                result: "짠! 숲의 주인공이 된 기분이야!" } ] },
            { question: "도토리 두 알로 뭘 해볼까?", options: [
              { id: "nature.ep2.rest1.a", display: "🎒 주머니에 하나씩 넣자!", value: "도토리 주머니에 하나씩 넣기",
                result: "쏙쏙! 주머니에서 도토리가 달그락거려." },
              { id: "nature.ep2.rest1.b", display: "🌰 손바닥에 굴려 보자!", value: "도토리 손바닥에 굴려 보기",
                result: "데굴데굴! 도토리가 손바닥을 간질였어." } ] },
          ],
          farewell: [
            { question: "우리 어떻게 인사할까?", options: [
              { id: "nature.ep2.bye0.a", display: "🤝 다음에 또 만나자고 약속하자!", value: "다음에 또 만나자 약속하기" },
              { id: "nature.ep2.bye0.b", display: "👋 나무 아래서 손을 흔들자!", value: "나무 아래서 손 흔들기" } ] },
            { question: "부엉이 가족에게 어떻게 인사할까?", options: [
              { id: "nature.ep2.bye1.a", display: "🌰 도토리를 들어 보이며 인사하자!", value: "도토리 들어 보이며 인사하기" },
              { id: "nature.ep2.bye1.b", display: "👋 나무 구멍 앞에서 손을 흔들자!", value: "나무 구멍 앞에서 손 흔들기" } ] },
          ],
        },
        farewells: [
          "왕관 잎 하나가 팔랑 날아갔어. \"단풍 언덕에서도 씌워 줄게~\" 하고 속삭이는 것 같아!",
          "도토리가 주머니 속에서 달그락 소리 났어. \"단풍 언덕에도 도토리가 있을까~\" 하고 속삭이는 것 같아!" ],
        summaries: [
          "큰 나무 아래 알록달록 단풍잎이 수북이 쌓였어. {주인공:이는} 그 잎으로 왕관을 만들기로 했지. 푹푹 빠지는 낙엽 길도, 잎을 흩날리는 바람도 지나가며 단풍잎을 모았어! 멋진 단풍 왕관을 완성한 오늘이 그대로 그림책이 됐어.",
          "큰 나무줄기에 작은 구멍이 있었어. {주인공:이는} 그 안에서 우는 아기 부엉이를 찾아 도와주기로 했지. 낙엽 길도, 캄캄한 나무 구멍 속도 조심조심 살펴봤어! 엄마 품에 포근히 안긴 아기 부엉이를 만난 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["단풍 왕관을 만들 수 있을까?", "세상에 하나뿐인 단풍 왕관", "가을 숲 왕관 만들기"],
          ["아기 부엉이 엄마는 어디 있을까?", "깜깜한 나무 속 친구", "숲속에서 만난 작은 부엉이"] ],
        bookIntro: [
          "나뭇잎 사이로 햇살이 반짝반짝 쏟아지는 아주 큰 나무 아래다. {주인공:이가} 고개를 한껏 젖혀 나무 꼭대기를 올려다본다",
          "나뭇잎 사이로 햇살이 반짝반짝 쏟아지는 아주 큰 나무 아래다. {주인공:이가} 고개를 한껏 젖혀 나무 꼭대기를 올려다본다" ],
        bookEnding: [
          "완성한 알록달록 단풍 왕관을 가만히 쓰다듬으며, 큰 나무 아래 하루가 포근하게 닫힌다",
          "엄마 품에 안긴 아기 부엉이를 배웅하며, 큰 나무 아래 하루가 포근하게 닫힌다" ] },
      { // 시드3 (단풍 언덕) — [골든템플릿 v2 2026-07-14] 워크북 v1.6-final 이관. bi0=낙엽 속 고슴도치 구하기 / bi1=황금빛 나무 찾아가기.
        //   목표쌍 = GOAL_PAIR_INDEX.nature[3]=[6,7](고슴도치=goal.6·황금빛 나무=goal.7, 둘 다 신설). Q7 단일 위기 = crisisSingle:[10,11]. 레지스터: 고요한 경이.
        //   farewell 훅이 시드0(시냇가)로 돌아가 6테마 사이클을 닫는다 — nature는 s3이 마지막 시드.
        sense: "어? 낙엽 더미 속에서 뭔가 꿈틀 움직여! 언덕 꼭대기엔 반짝이는 나무도 보여.",
        senseChat: "어? 낙엽 더미 속에서 뭔가 꿈틀 움직여!⏎그리고 언덕 위엔 반짝이는 나무도 보여.",
        senseQuestion: "무엇을 먼저 살펴볼까?",
        approaches: [
          { id: "nature.explore.3.a", bookFrag: "낙엽 더미 속을 가만히 들여다보았어요", display: "🍁 낙엽 더미를 살펴보자!", value: "낙엽 더미를 살펴보기",
            result: "낙엽 더미가 살짝 꿈틀했어! 안에 뭐가 있는 것 같아! 잎이 바스락거려." },
          { id: "nature.explore.3.b", bookFrag: "언덕 꼭대기 나무를 가만히 올려다보았어요", display: "🌳 반짝이는 나무를 보자!", value: "반짝이는 나무를 보기",
            result: "언덕 꼭대기 나무가 저 멀리서 반짝반짝 빛나! 햇살 때문에 더 빛나는 것 같아." } ],
        situation: "낙엽 더미도 궁금하고 저기 반짝이는 언덕도 가보고 싶어!",
        goalQuestion: "우리 어떤 미션을 할까?",
        crisisPick: [[10, 11], [10, 11]], // [옛 폴백] 미사용 — v2는 crisisSingle
        crisisSingle: [10, 11], // v2 Q7 단일 위기: bi0=낙엽에 파묻힌 고슴도치(cs10) / bi1=푹푹 꺼지는 낙엽 웅덩이(cs11)
        goalResults: [
          "좋아! 낙엽 속 친구를 만나러 다가가 보자! 낙엽이 바스락 거리며 움직여.",
          "좋아! 황금빛 나무를 향해 언덕을 올라가 보자! 나뭇잎이 반짝이며 손짓해." ],
        // Q5 걸림돌·놀이 — 워크북 "낙엽 더미 한 번 더 빠지기"(놀이 반복)를 그대로 살림.
        obstaclePlay: {
          bubble: "앗, 발밑이 폭신! 낙엽 더미에 풍덩 빠졌어! 사르륵 파묻혀 깔깔 웃음이 났어!",
          bubbleChat: "앗, 그런데 가는 길에 갈색 낙엽이 산처럼 수북하게 쌓여 있어!",
          question: "무엇을 해볼까?",
          options: [
            { id: "nature.ep3.obstacle.a", bookFrag: "낙엽을 쓱쓱 쓸어 모아 커다란 낙엽 산을 쌓았어요", display: "🍂 낙엽을 쓸어 모으자!", value: "낙엽을 쓸어 모아 산 쌓기", result: "쓱쓱! 낙엽을 쓸어 모으니 커다란 산이 됐어!" },
            { id: "nature.ep3.obstacle.b", bookFrag: "폭신한 낙엽 속으로 풍덩 뛰어들었어요", display: "🍁 낙엽에 풍덩 뛰어들자!", value: "낙엽에 풍덩 뛰어들기", result: "풍덩! 낙엽 속으로 뛰어드니 폭신폭신 포근했어!" } ],
          echoes: [
            ["낙엽을 쓸어 모으니, 바스락 소리가 더 크게 들렸어!", "낙엽 속으로 풍덩 뛰어드니, 바스락 소리가 더 크게 들렸어!"],
            ["낙엽을 쓱쓱 모으니 길이 훤해졌어! 황금빛 나무 쪽으로 가자!", "낙엽 산에서 폴짝 나오니 길이 보여! 황금빛 나무 쪽으로 가자!"] ] },
        // Q6 전진+복선 — 카드가 목표별이라 mids 사용 (%MID_ACT%는 p9)
        mids: [
          { question: "어떻게 찾을까?", options: [
            { id: "nature.ep3.mid0.a", bookFrag: "짝꿍과 함께 귀를 쫑긋 세우고 소리를 들었어요", display: "👂 소리를 들어 보자!", value: "소리를 들어 보기", result: "귀를 쫑긋 세우고 들어 보니~ 낙엽 속에서 작은 숨소리가 들려!" },
            { id: "nature.ep3.mid0.b", bookFrag: "살살 낙엽을 조심조심 헤쳐 보았어요", display: "🖐️ 살살 낙엽을 헤치자!", value: "살살 낙엽을 헤치기", result: "낙엽을 살살 헤쳐 보니~ 고슴도치가 조심스레 모습을 드러내!" } ] },
          { question: "웅덩이를 어떻게 건널까?", options: [
            { id: "nature.ep3.mid1.a", bookFrag: "수북한 낙엽을 모아 다리를 놓아 보았어요", display: "🍂 낙엽으로 다리를 만들자!", value: "낙엽 다리를 놓기", result: "낙엽 다리를 놓으려는데~" },
            { id: "nature.ep3.mid1.b", bookFrag: "돌을 하나씩 밟아 보았어요", display: "🐿️ 돌을 밟고 건너가자!", value: "돌을 하나씩 밟고 건너가기", result: "돌을 하나씩 밟아 가는데~" } ] } ],
        glimpses: [
          "분명 누군가 숨어 있어! 그런데 잎이 너무 수북해서 잘 보이지 않아.",
          "황금빛 나무가 눈앞까지 가까워졌어! 그런데 앞에 웅덩이가 길을 막고 있어!" ],
        climaxes: [
          "고슴도치가 낙엽 더미 밖으로 무사히 나왔어! 몸을 쭈욱 펴며 후유~ 한숨을 쉬었어!",
          "드디어 황금빛 나무 앞이야! 잎사귀마다 햇빛을 받아 반짝반짝 빛나!" ],
        echoes: [
          "고슴도치가 고맙다고 도토리 하나를 줬어! 저 멀리 황금빛 나무도 더 반짝여 보였어.",
          "황금빛 잎 하나가 손에 살짝 내려앉았어! 낙엽 더미에서도 작은 친구가 손을 흔들었어." ],
        // [엄격분리 2026-07-22] A(낙엽): 황금빛 나무(다른 목표) 언급 제거.
        echoChat: ["고슴도치가 고맙다며 도토리를 선물로 줬어!", "그때 황금빛 나무가 반짝 빛나더니 잎 하나가 우리 손 등에 내려앉았어!"],
        // [에필로그 소유] Q9 = 이 턴 버블의 보상을 질문이 받는다 · Q10 = 그 대상과 인사 (L1~L7)
        closing: {
          rest: [
            { question: "도토리로 무엇을 해 볼까?", options: [
              { id: "nature.ep3.rest0.a", display: "🍂 귀에 대어 보자!", value: "도토리 귀에 대어 보기",
                result: "달그락~ 작은 숲속 소리가 들리는 것 같았어!" },
              { id: "nature.ep3.rest0.b", display: "👋 두 손으로 꼭 쥐어 보자!", value: "도토리 두 손으로 꼭 쥐어 보기",
                result: "도토리가 손안에서 따뜻하게 느껴졌어!" } ] },
            { question: "반짝이는 황금빛 잎을 어떻게 해볼까?", options: [
              { id: "nature.ep3.rest1.a", display: "☀️ 햇빛에 비춰 보자!", value: "황금빛 잎 햇빛에 비춰 보기",
                result: "햇빛에 비추니 잎맥까지 황금빛으로 반짝반짝 빛났어!" },
              { id: "nature.ep3.rest1.b", display: "✋ 손바닥에 올려 두고 보자!", value: "황금빛 잎 손바닥에 올려 두기",
                result: "손바닥 위에서 잎이 살랑살랑 춤추듯 흔들렸어!" } ] },
          ],
          farewell: [
            { question: "고슴도치에게 어떻게 인사할까?", options: [
              { id: "nature.ep3.bye0.a", display: "🌰 도토리를 흔들며 인사하자!", value: "도토리 흔들며 인사하기" },
              { id: "nature.ep3.bye0.b", display: "👋 낙엽 위에서 손을 흔들자!", value: "낙엽 위에서 손 흔들기" } ] },
            { question: "황금빛 나무와 어떻게 인사할까?", options: [
              { id: "nature.ep3.bye1.a", display: "🌳 나무를 살며시 쓰다듬자!", value: "나무 살며시 쓰다듬기" },
              { id: "nature.ep3.bye1.b", display: "👋 활짝 손 흔들자!", value: "활짝 손 흔들기" } ] },
          ],
        },
        farewells: [
          "도토리를 주머니에 쏙 넣었어. \"시냇가에도 놀러 갈까~\" 하고 속삭이는 것 같아!",
          "황금 잎이 반짝반짝 빛났어. \"시냇가 물 위에도 비춰 볼까~\" 하고 속삭이는 것 같아!" ],
        summaries: [
          "언덕 낙엽 더미에서 무언가 꼬물꼬물 움직였어. {주인공:이는} 낙엽 속에 숨은 고슴도치를 꺼내 주기로 했지. 푹 꺼지는 웅덩이도, 다시 쌓이는 낙엽도 헤쳐 나갔어! 고슴도치가 무사히 나온 오늘이 그대로 그림책이 됐어.",
          "언덕 위에서 무언가 반짝였어. {주인공:이는} 그 반짝임을 찾아가기로 했지. 푹푹 빠지는 낙엽 길도 씩씩하게 지나 언덕을 올랐어! 황금빛 나무를 만난 오늘이 그대로 그림책이 됐어." ],
        titles: [
          ["낙엽 더미 속에는 누가 있을까?", "고슴도치 구조 작전", "낙엽 속에 숨은 작은 친구"],
          ["언덕 위에서 반짝인 것은 무엇일까?", "황금빛 나무를 찾아서", "언덕 꼭대기의 황금 나무"] ],
        bookIntro: [
          "빨간 잎 노란 잎이 바람에 팔랑팔랑 춤추는 단풍 언덕이다. {주인공:이가} 사각사각 낙엽 길을 밟으며 언덕을 오른다",
          "빨간 잎 노란 잎이 바람에 팔랑팔랑 춤추는 단풍 언덕이다. {주인공:이가} 사각사각 낙엽 길을 밟으며 언덕을 오른다" ],
        bookEnding: [
          "무사히 나온 고슴도치를 배웅하며, 단풍 언덕의 하루가 포근하게 닫힌다",
          "황금빛으로 물든 나무를 뒤로하고, 단풍 언덕의 하루가 포근하게 닫힌다" ] },
    ],
    goals: [
      { id: "nature.goal.0", label: "네잎클로버 찾기", qFrag: "행운의 네잎클로버를 찾아볼까", display: "🍀 네잎클로버를 찾자!", value: "행운의 네잎클로버를 찾기",
        result: "좋아, 네잎클로버를 찾아보자! 행운아, 어디 있니?" },
      // [uncast 승격 2차 2026-07-30] 위기 당사자 아기 새가 cast에 없어 그림 누락/드리프트 → helpee 승격.
      //   어미 새(p16·18)는 슬롯 1개 제약으로 잔여 uncast(드리프트 관측 시 별도 건). pages = 512경로 전분기 실측.
      { id: "nature.goal.1", helpee: { name: "아기 새", trait: "노란 솜털 아기 새 — 통통하고 동그란 몸, 짧은 주황 부리, 몸에 꼭 붙은 조그만 날개, 크고 동그란 눈", pages: [5, 10, 11, 14, 16, 17, 20] }, label: "아기 새 둥지 찾아주기", qFrag: "아기 새 둥지를 찾아 줄까", display: "🐣 둥지를 살펴 보자!", value: "아기 새에게 둥지를 찾아주기",
        result: "좋아, 둥지를 찾아 주자! 아기 새야, 조금만 기다려!" },
      // [uncast 승격 2차 2026-07-30] 만남의 대상 반딧불이 승격. 수줍음형 서사 — 구출형 프리셋(sad→scared→
      //   relieved)이 프로즈("부끄러운지 자꾸만 숨어"·"빛을 뿅 꺼 버렸어요")와 정면 충돌해 전면 override.
      //   trait의 노란 불빛 = 정체 표지(p11 꺼짐은 expressions가 상쇄). helper 호랑나비와는 실루엣으로 구분.
      { id: "nature.goal.2", helpee: { name: "반딧불이", trait: "아주 작은 반딧불이 — 진갈색 반들반들한 등껍질, 짧은 더듬이, 꽁무니 끝 동그란 노란 불빛, 크고 동그란 눈", pages: [4, 5, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20],
          expressions: { 4: "shy, blinking in the grass", 5: "peeking out, twinkling faintly", 9: "half-hidden, glowing softly", 10: "bashful, hiding behind leaves", 11: "startled, light snapped off, hiding deeper", 13: "reassured, peeking back out", 14: "curious, glowing again", 15: "gentle, hovering closer", 16: "joyful, glowing brightly on the fingertip", 17: "joyful, dancing light", 18: "peaceful, resting on the back of the hand", 19: "calm, twinkling nearby", 20: "friendly, glowing ahead to lead the way" } }, label: "반딧불이 만나기", qFrag: "반딧불이를 만나러 가 볼까", display: "✨ 반딧불이를 만나러 가자!", value: "반짝이는 반딧불이를 만나러 가기",
        result: "좋아, 반딧불이를 만나러 가자! 숨소리도 조용조용!" },
      { id: "nature.goal.3", label: "단풍잎 왕관 만들기", qFrag: "단풍잎 왕관을 만들어 볼까", display: "🍁 단풍잎으로 왕관을 만들자!", value: "알록달록 단풍잎 왕관을 만들기",
        result: "좋아, 단풍잎 왕관을 만들자! 제일 예쁜 잎을 모아 보자!" },
      // [골든템플릿 v2 2026-07-14] 시드1 전용 목표 — 회전으로는 안 나오는 조합이라 GOAL_PAIR_INDEX.nature[1]=[4,2].
      //   소원 꽃은 절정(Q8)에서 활짝 피므로 helpee(초반 페이지 주입) 없이 둔다.
      { id: "nature.goal.4", label: "소원 꽃 깨우기", qFrag: "잠든 소원 꽃을 깨워 볼까", display: "🌸 소원 꽃을 깨우자!", value: "잠든 소원 꽃을 깨워 주기",
        result: "좋아, 소원 꽃을 깨워 주자! 꽃잎을 살살 만져 볼까?" },
      // [골든템플릿 v2 2026-07-14] 시드2 전용 목표 — 회전으로는 안 나오는 조합이라 GOAL_PAIR_INDEX.nature[2]=[3,5].
      //   ⚠️ 워크북 "다람쥐"→helper.0 충돌로 청설모(2026-07-14)→4-6세 친숙도로 아기 부엉이(2026-07-15, 배타성 게이트·나무구멍 둥지 정합).
      //   [번복 2026-07-30 uncast 승격 2차] "helpee 없이 직접 지칭" 결정을 뒤집음 — 프로즈 주역인데 uncast라
      //   그림에서 누락되거나 페이지마다 다른 부엉이(cast 계약 충돌, CEO 실발견 유형). p17은 "부엉이 가족" 지칭 포함,
      //   p18은 엄마 단독 장면이라 제외. 엄마 부엉이는 슬롯 1개 제약으로 잔여 uncast.
      { id: "nature.goal.5", helpee: { name: "아기 부엉이", trait: "연갈색 솜털 아기 부엉이 — 크림색 배와 동그란 얼굴, 짧은 노란 부리, 몸에 꼭 붙은 조그만 날개, 크고 동그란 호박색 눈", pages: [11, 12, 13, 14, 15, 16, 17, 19, 20] }, label: "아기 부엉이 도와주기", qFrag: "나무 구멍 속을 살펴봐 줄까", display: "🕳️ 나무 구멍을 살펴보자!", value: "나무 구멍 속을 살펴보기",
        result: "좋아, 나무 구멍 속을 살펴보자! 조심조심 다가가 볼까?" },
      // [골든템플릿 v2 2026-07-14] 시드3 전용 목표 — 회전으로는 안 나오는 조합이라 GOAL_PAIR_INDEX.nature[3]=[6,7].
      //   [번복 2026-07-30 uncast 승격 2차] "helpee 없이 직접 지칭"(friendship.goal.6 선례)을 뒤집음 —
      //   프로즈 주역(p11~20 전 구간)인데 uncast라 그림 누락/드리프트. pages = 512경로 전분기 실측.
      { id: "nature.goal.6", helpee: { name: "고슴도치", trait: "손바닥만 한 갈색 고슴도치 — 등을 덮은 짧고 뾰족한 가시, 크림색 얼굴과 배, 까만 동그란 코, 크고 동그란 눈", pages: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20] }, label: "고슴도치 구하기", qFrag: "낙엽 더미 속을 살펴봐 줄까", display: "🍁 낙엽 속 친구를 만나자!", value: "낙엽 더미 속을 살펴보기",
        result: "좋아, 낙엽 더미 속을 살펴보자! 살금살금 다가가 볼까?" },
      { id: "nature.goal.7", label: "황금빛 나무 찾아가기", qFrag: "황금빛 나무를 찾아가 볼까", display: "🌳 황금빛 나무를 찾아가자!", value: "황금빛 나무를 찾아가기",
        result: "좋아, 황금빛 나무를 찾아가자! 저 멀리 반짝임을 따라가 볼까?" },
    ],
    helpers: [
      { id: "nature.helper.0", art: "적갈색 다람쥐 — 크림색 배, 풍성한 꼬리, 목에 두른 파란 스카프", label: "다람쥐", introFrag: "다람쥐가 도토리를 안고 포록 나타났어", qFrag: "재빠른 다람쥐랑 같이 갈까", display: "🐿️ 다람쥐랑 같이 가자!", value: "재빠른 다람쥐랑 함께 가기",
        result: "다람쥐가 숲길을 잘 안다며 폴짝폴짝 앞장서 달려갔어!" },
      { id: "nature.helper.1", art: "노랑과 검정 줄무늬 날개의 호랑나비 — 가늘고 긴 더듬이", label: "호랑나비", introFrag: "호랑나비가 팔랑팔랑 날아와 우리 머리 위를 빙글빙글 돌아", qFrag: "호랑나비랑 팔랑팔랑 같이 갈까", display: "🦋 호랑나비랑 같이 가자!", value: "팔랑팔랑 호랑나비랑 함께 가기",
        result: "호랑나비가 팔랑팔랑, 날개짓으로 길을 알려줬어!" },
      { id: "nature.helper.2", art: "연두색 개구리 — 크림색 배, 크고 동그란 눈, 물갈퀴 발", label: "개구리", introFrag: "개구리가 폴짝 뛰어나와 개굴 인사했어", qFrag: "개구리랑 폴짝폴짝 같이 갈까", display: "🐸 개구리랑 같이 가자!", value: "폴짝폴짝 개구리랑 함께 가기",
        result: "개구리가 개굴개굴 노래하며 따라와! 신나는 산책이야!" },
      { id: "nature.helper.3", art: "흰 토끼 — 길게 선 두 귀, 귀 안쪽은 연분홍, 짧고 동그란 꼬리", label: "토끼", introFrag: "토끼가 깡총깡총 뛰어왔어", qFrag: "토끼랑 깡총깡총 같이 갈까", display: "🐇 토끼랑 같이 가자!", value: "깡총깡총 토끼랑 함께 가기",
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
          { id: "nature.cs1.s0", display: "🤝 손 꼭 잡고 한 칸씩 건너자!", value: "손을 꼭 잡고 한 칸씩 건너기", item: "맞잡은 손",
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
          { id: "nature.cs3.s1", display: "🌰 도토리를 주워서 돌려주자!", value: "도토리를 주워서 돌려주기", item: "도토리",
            result: "도토리를 주워 주니까 다람쥐가 씩 웃으며 고맙다고 꼬리를 흔들었어!" } ] },
      // [골든템플릿 v2] Q7 단일 위기 — 동료활약 솔루션(다람쥐/호랑나비 = helperPairForSeed(0)).
      //   cs4 = s0 A(네잎클로버) 빽빽한 풀숲 · cs5 = s0 B(둥지) 바람에 기울어짐.
      { crisis: "풀숲이 너무 빽빽해 길을 잃을 것 같음",
        crisisIntro: "한참 살펴보는데~ 풀숲이 너무 빽빽해서 길을 잃어버릴 것 같아!",
        crisisIntroChat: "풀숲이 너무 빽빽해! 이러다 길을 잃을 꺼같아!",
        crisisQuestion: "어떻게 하지?",
        solutions: [
          { id: "nature.cs4.s0", display: "🐿️ 다람쥐를 따라가보자!", value: "다람쥐를 따라가기", item: "풀숲",
            result: "다람쥐가 풀숲 사이 길을 척척 찾아내며 달렸어! 클로버가 가득한 곳에 도착했어!",
            bookFrag: "다람쥐가 풀숲 사이 길을 척척 찾아냈어요.\n졸랑졸랑 뒤따르니 클로버 가득한 곳이 나왔지요." },
          { id: "nature.cs4.s1", display: "🦋 호랑나비를 따라가자!", value: "호랑나비를 따라가기", item: "하늘",
            result: "호랑나비가 훨훨 날아올라 하늘에서 길을 알려 줬어! 클로버가 가득한 곳에 도착했어!",
            bookFrag: "호랑나비가 훨훨 날아올라 하늘에서 길을 알려 주었어요.\n알려 주는 대로 걸으니 어느새 클로버밭이었지요." },
          { id: "nature.cs4.s2", display: "🌰 다람쥐랑 도토리 길을 만들자!", value: "다람쥐랑 도토리로 길 표시하기", item: "도토리",
            result: "다람쥐가 지나온 길마다 도토리를 톡톡 놓아 길을 표시해 줬어!",
            bookFrag: "다람쥐가 지나온 길마다 도토리를 톡톡 놓아 표시해 주었어요.\n도토리 길 끝에 클로버 밭이 나왔지요." },
          { id: "nature.cs4.s3", display: "🌸 호랑나비랑 꽃을 따라가자!", value: "호랑나비랑 꽃길 따라가기", item: "클로버",
            result: "호랑나비가 꽃 사이를 팔랑팔랑 날며 길을 알려 줬어! 클로버가 가득한 곳에 도착했어!",
            bookFrag: "호랑나비가 클로버 꽃 사이를 팔랑팔랑 날며 안내해 주었어요.\n따라가다 보니 클로버 한가운데였지요." } ] },
      { crisis: "바람에 둥지가 훅 기울어 아기 새가 미끄러질 뻔함",
        crisisIntro: "둥지를 바로잡으려는데~ 바람이 휘잉 불자, 둥지가 훅 기울어 아기 새 한 마리가 미끄러질 뻔했어!",
        crisisIntroChat: "휘이잉! 바람이 세게 불자 둥지가 또 흔들렸어! 아기 새가 떨어질 것 같아!",
        crisisQuestion: "아기 새를 어떻게 지켜 줄까?",
        solutions: [
          { id: "nature.cs5.s0", display: "🐿️ 다람쥐랑 나무를 오르자!", value: "다람쥐랑 나무 오르기", item: "둥지",
            result: "타다닥! 다람쥐가 재빨리 올라가 둥지를 꼭 붙잡아 줬어!",
            bookFrag: "타다닥!\n다람쥐가 재빨리 나무를 올라 둥지를 꼭 붙잡아 주었어요." },
          { id: "nature.cs5.s1", display: "🦋 호랑나비를 따라 올라가자!", value: "호랑나비 따라 올라가 둥지 붙잡기", item: "둥지",
            result: "호랑나비가 둥지 가까이 팔랑팔랑 날아갔어! 우리도 따라가 둥지를 재빨리 붙잡았어!",
            bookFrag: "호랑나비가 둥지 곁으로 팔랑팔랑 날아가 길을 이끌었어요.\n{주인공:이가} 재빨리 둥지를 붙잡았지요." },
          // display에서 조사 '로'가 빠져 도구(나뭇가지)가 목적어로 읽혔음 — 받치는 대상은 둥지다 (2026-07-15 사용자 지적)
          { id: "nature.cs5.s2", display: "🪵 다람쥐랑 나뭇가지로 받치자!", value: "다람쥐랑 나뭇가지로 둥지 받치기", item: "나뭇가지",
            result: "타다닥! 다람쥐가 나뭇가지를 물어와 둥지를 단단히 받쳐 줬어!",
            bookFrag: "타다닥!\n다람쥐가 더 굵은 나뭇가지를 물어 와 둥지를 받쳐 주었어요." },
          { id: "nature.cs5.s3", display: "🍃 호랑나비와 바람을 막자!", value: "호랑나비랑 날개로 바람 막기", item: "날개",
            result: "호랑나비가 커다란 날개를 활짝 펴 바람을 막아 줬어!",
            bookFrag: "호랑나비가 커다란 날개를 활짝 펴 바람을 막아 주었어요." } ] },
      // [골든템플릿 v2 2026-07-14] 시드1 단일 위기 — 동료활약(호랑나비/개구리 = helperPairForSeed(1)). cs6=bi0(소원 꽃)·cs7=bi1(반딧불이).
      //   solutions 4개 = 동료별 [호랑나비.m0, 개구리.m0, 호랑나비.m1, 개구리.m1]. 해결은 '수단'만 — 목표 달성(꽃 활짝·반딧불이 다가옴)은 절정(climaxes)이 소유.
      { crisis: "꽃잎이 도무지 안 열림",
        crisisIntro: "아직 잠이 덜 깼나 봐! 어떤 방법이 좋을까?",
        crisisQuestion: "꽃을 어떻게 깨우지?",
        solutions: [
          { id: "nature.cs6.s0", display: "🦋 호랑나비랑 간질이자!", value: "호랑나비랑 꽃잎 간질이기", item: "꽃잎",
            result: "호랑나비가 날개를 흔들어 꽃잎을 간질이니, 꽃잎이 방긋 열리기 시작했어!",
            bookFrag: "호랑나비가 날개를 살랑살랑 흔들어 꽃잎을 간질였어요.\n꽃잎이 살짝 열리기 시작했지요." },
          { id: "nature.cs6.s1", display: "🐸 개구리랑 노래하자!", value: "개구리랑 노래 불러 주기", item: "노래",
            result: "개구리가 개굴개굴 노래를 부르자, 스르르~ 소원 꽃이 눈을 떴어!",
            bookFrag: "이번엔 개구리가 개굴개굴 노래를 불러 주었어요.\n잠들었던 꽃송이가 살며시 꿈틀했지요." },
          { id: "nature.cs6.s2", display: "🌷 호랑나비랑 꽃가루를 뿌리자!", value: "호랑나비랑 꽃가루 솔솔 뿌리기", item: "꽃가루",
            result: "호랑나비가 날개에 묻은 꽃가루를 솔솔 뿌려 주니, 잠든 꽃이 재채기하며 꽃잎을 열었어!",
            bookFrag: "호랑나비가 날개에 묻은 꽃가루를 솔솔 뿌려 주었어요.\n잠든 꽃이 에취, 재채기하며 꽃잎을 열었지요." },
          { id: "nature.cs6.s3", display: "💦 개구리랑 물방울을 뿌리자!", value: "개구리랑 물방울 톡톡 뿌리기", item: "물방울",
            result: "개구리가 연못에서 가져온 물방울을 톡톡 뿌려 주니, 스르르~ 소원 꽃이 눈을 떴어!",
            bookFrag: "개구리가 연못에서 가져온 물방울을 톡톡 뿌려 주었어요.\n꽃잎이 조금씩 벌어지기 시작했지요." } ] },
      { crisis: "반딧불이가 부끄러워 자꾸 숨음",
        crisisIntro: "반딧불이가 고개를 빼꼼 내밀었다가, 우리가 움직이자 또 잎사귀 뒤로 숨어 버렸어!",
        crisisQuestion: "어떻게 가까워지지?",
        solutions: [
          { id: "nature.cs7.s0", display: "🦋 호랑나비랑 춤을 추자!", value: "호랑나비랑 살랑살랑 춤추기", item: "호랑나비",
            result: "호랑나비랑 살랑살랑 춤을 추니, 반딧불이가 안심하고 모습을 보여 줬어!",
            bookFrag: "호랑나비랑 살랑살랑 춤을 추었어요.\n반딧불이가 안심하고 빼꼼 고개를 내밀었지요." },
          { id: "nature.cs7.s1", display: "🐸 개구리랑 인사하자!", value: "개구리랑 폴짝 인사하기", item: "인사",
            result: "개구리가 폴짝 다가가 \"안녕!\" 하고 인사하니, 반딧불이도 수줍게 다가왔어!",
            bookFrag: "개구리가 폴짝 다가가 “안녕!” 하고 인사했어요.\n반딧불이가 수줍게 조금 다가왔지요." },
          { id: "nature.cs7.s2", display: "🌸 호랑나비랑 꽃향기를 전해주자!", value: "호랑나비랑 꽃향기 전해 주기", item: "꽃향기",
            result: "호랑나비가 향긋한 꽃향기를 전해 주니, 반딧불이가 살며시 날아왔어!",
            bookFrag: "호랑나비가 향긋한 꽃향기를 살랑살랑 전해 주었어요.\n반딧불이가 살며시 날아왔지요." },
          { id: "nature.cs7.s3", display: "🌙 개구리랑 그늘을 만들자!", value: "개구리랑 나뭇잎 그늘 만들어 주기", item: "그늘",
            result: "개구리랑 나뭇잎으로 그늘을 만들어 주니, 반딧불이가 안심하고 다가왔어!",
            bookFrag: "개구리랑 나뭇잎으로 포근한 그늘을 만들어 주었어요.\n반딧불이가 안심하고 다가왔지요." } ] },
      // [골든템플릿 v2 2026-07-14] 시드2 단일 위기 — 동료활약(개구리/토끼 = helperPairForSeed(2)). cs8=bi0(왕관)·cs9=bi1(부엉이).
      //   동료별 [개구리.m0, 토끼.m0, 개구리.m1, 토끼.m1] — 같은 동료라도 m0/m1 카드는 이모지·소품이 달라야 함(변별력 게이트).
      { crisis: "모은 단풍잎이 바람에 흩어짐",
        crisisIntro: "휘이잉! 갑자기 바람이 세게 불어 왕관 재료가 흩어져 버렸어!",
        crisisQuestion: "흩어진 단풍잎을 어떻게 다시 모으지?",
        solutions: [
          { id: "nature.cs8.s0", display: "🐸 개구리랑 혀로 붙잡자!", value: "개구리랑 혀로 낙엽 붙잡기", item: "낙엽",
            result: "개구리가 혀를 쭉 뻗어 흩어진 낙엽을 척척 붙잡아 왔어!",
            bookFrag: "개구리가 혀를 쭉 뻗어 날아가는 낙엽을 척척 붙잡아 왔어요." },
          { id: "nature.cs8.s1", display: "🐇 토끼랑 후다닥 줍자!", value: "토끼랑 후다닥 뛰어다니며 낙엽 줍기", item: "낙엽",
            result: "깡총깡총! 토끼가 뛰어다니며 낙엽을 하나도 빠짐없이 주워 왔어!",
            bookFrag: "깡총깡총!\n토끼가 뛰어다니며 낙엽을 척척 주워 왔어요." },
          { id: "nature.cs8.s2", display: "🍃 개구리랑 하나씩 모으자!", value: "개구리랑 폴짝폴짝 뛰어 낙엽 한곳에 모으기", item: "낙엽",
            result: "개구리가 폴짝폴짝 뛰어다니며 흩어진 낙엽을 한곳에 모았어!",
            bookFrag: "개구리가 폴짝폴짝 뛰어다니며 흩어진 낙엽을 한곳에 모았어요." },
          { id: "nature.cs8.s3", display: "🧹 토끼 꼬리로 쓸자!", value: "토끼랑 복슬복슬 꼬리로 낙엽 쓸어 모으기", item: "꼬리",
            result: "토끼가 꼬리로 잎을 쓸어 한 곳에 모아 줬어!",
            bookFrag: "토끼가 복슬복슬 꼬리로 잎을 쓸어 한곳에 모아 주었어요." } ] },
      { crisis: "아기 부엉이가 엄마를 잃고 겁먹어 훌쩍임",
        crisisIntro: "부스스! 아기 부엉이가 잔뜩 겁먹은 채 웅크리고 있어! 엄마를 잃어버려 훌쩍훌쩍 울고 있어!",
        crisisIntroChat: "아기 부엉이가 훌쩍훌쩍 울고 있었어! 엄마를 기다리는 거 같아.",
        crisisQuestion: "아기 부엉이를 어떻게 달래 줄까?",
        solutions: [
          { id: "nature.cs9.s0", display: "🐸 개구리랑 웃겨 주자!", value: "개구리랑 우스꽝스럽게 뛰어 웃겨 주기", item: "개구리",
            result: "개구리가 우스꽝스럽게 폴짝폴짝 뛰자, 아기 부엉이가 울음을 그쳤어!",
            bookFrag: "개구리가 우스꽝스럽게 폴짝폴짝 뛰어 보였어요.\n아기 부엉이가 피식 울음을 그쳤지요." },
          // '랑'은 공동 행위자에만 쓴다 — 여기서 토끼는 탈것이라 "토끼 등에"가 맞다 (magic.cs4.s1 선례, 2026-07-15 사용자 지적)
          { id: "nature.cs9.s1", display: "🐇 토끼 등에 태우자!", value: "토끼 폭신한 등에 태워 주기", item: "폭신한 등",
            result: "토끼가 폭신한 등에 태우고 살살 걸으니, 아기 부엉이가 안심하며 배시시 웃었어!",
            bookFrag: "토끼가 폭신한 등에 아기를 태우고 살살 걸었어요.\n아기 부엉이가 배시시 웃었지요." },
          { id: "nature.cs9.s2", display: "🎵 개구리랑 노래해 주자!", value: "개구리랑 다정한 노래 불러 주기", item: "노래",
            result: "개구리가 다정하게 개굴개굴 노래해 주자, 아기 부엉이가 방긋 웃었어!",
            bookFrag: "개구리가 다정하게 개굴개굴 노래해 주었어요.\n아기 부엉이가 방긋 웃었지요." },
          { id: "nature.cs9.s3", display: "🤝 토끼랑 손을 잡아 주자!", value: "토끼랑 앞발 꼭 잡아 주기", item: "토끼",
            result: "토끼가 손을 잡아 주니, 아기 부엉이가 안심하며 배시시 웃었어!",
            bookFrag: "토끼가 아기 곁에 꼭 붙어 앉아 토닥여 주었어요.\n아기 부엉이가 안심하며 배시시 웃었지요." } ] },
      // [골든템플릿 v2 2026-07-14] 시드3 단일 위기 — 동료활약(토끼/다람쥐 = helperPairForSeed(3)). cs10=bi0(고슴도치)·cs11=bi1(웅덩이).
      { crisis: "고슴도치가 낙엽에 파묻혀 꼼짝 못함",
        crisisIntro: "작은 고슴도치가 낙엽에 폭 파묻혀 꼼짝 못 해! 뾰족한 가시 때문에 살살 꺼내야 해!",
        crisisIntroChat: "고슴도치가 잎 속에 폭 파묻혀 꼼짝 못 하고 있었어!",
        crisisQuestion: "고슴도치를 어떻게 꺼내 줄까?",
        solutions: [
          { id: "nature.cs10.s0", display: "🐇 토끼랑 낙엽을 파헤치자!", value: "토끼랑 낙엽을 파헤치기", item: "낙엽",
            result: "토끼가 앞발로 낙엽을 슥슥 파헤쳐 고슴도치를 꺼내 줬어!",
            bookFrag: "토끼가 앞발로 낙엽을 슥슥 파헤쳤어요.\n고슴도치가 쏙 모습을 드러냈지요." },
          // display에서 조사 '으로'가 빠져 도구(낙엽)가 목적어로 읽혔음 — 감싸는 대상은 가시다 (2026-07-15 사용자 지적)
          { id: "nature.cs10.s1", display: "🐿️ 다람쥐랑 낙엽으로 가시를 감싸자!", value: "다람쥐랑 낙엽으로 가시를 감싸기", item: "낙엽",
            result: "다람쥐가 가시를 낙엽으로 폭 감싸자, 고슴도치를 살살 꺼낼 수 있었어!",
            bookFrag: "다람쥐가 가시를 낙엽으로 폭 감싸 주었어요.\n고슴도치를 살살 꺼낼 수 있었지요." },
          { id: "nature.cs10.s2", display: "🦶 토끼랑 낙엽을 밀자!", value: "토끼랑 뒷발로 낙엽 밀어내기", item: "고슴도치",
            result: "토끼가 잎을 양옆으로 살살 밀어 고슴도치를 살며시 꺼내 줬어!",
            bookFrag: "토끼가 잎을 양옆으로 살살 밀었어요.\n고슴도치를 살며시 꺼내 주었지요." },
          { id: "nature.cs10.s3", display: "🌀 다람쥐랑 낙엽을 살살 굴리자!", value: "다람쥐랑 살살 굴려서 꺼내기", item: "낙엽",
            result: "다람쥐가 낙엽 더미를 살살 굴리자, 고슴도치를 쏙 꺼낼 수 있었어!",
            bookFrag: "다람쥐가 낙엽 더미를 데굴데굴 살살 굴렸어요.\n고슴도치가 쏙 굴러 나왔지요." } ] },
      { crisis: "낙엽 웅덩이가 밟을 때마다 푹푹 꺼짐",
        crisisIntro: "낙엽 웅덩이가 밟을 때마다 푹푹 꺼져! 발이 자꾸 빠져서 나무까지 갈 수가 없어!",
        crisisIntroChat: "웅덩이가 푹푹 꺼져! 발이 자꾸 빠져, 으악~! 이대로는 못 건너겠어!",
        crisisQuestion: "어떻게 건너지?",
        solutions: [
          { id: "nature.cs11.s0", display: "🐇 토끼랑 폴짝 건너자!", value: "토끼랑 폴짝 뛰어 건너기", item: "폴짝",
            result: "토끼랑 폴짝! 단숨에 건너갔어!",
            bookFrag: "토끼랑 손발을 맞춰 폴짝!\n단숨에 웅덩이를 건넜어요." },
          { id: "nature.cs11.s1", display: "🐿️ 다람쥐랑 다리를 만들자!", value: "다람쥐랑 나뭇가지 다리 놓기", item: "나뭇가지",
            result: "다람쥐가 튼튼한 나뭇가지를 놓아 줘서 무사히 건넜어!",
            bookFrag: "다람쥐가 튼튼한 나뭇가지를 척 놓아 주었어요.\n다리 삼아 무사히 건넜지요." },
          // '랑'은 공동 행위자에만 쓴다 — "토끼랑 업히자"는 둘 다 업힌다는 뜻이 된다 (2026-07-15 사용자 지적)
          { id: "nature.cs11.s2", display: "🤗 토끼 등에 업히자!", value: "토끼 등에 업혀서 건너기", item: "토끼 등",
            result: "토끼 등에 업혀 사뿐사뿐 건넜어!",
            bookFrag: "토끼 등에 폭 업혔어요.\n사뿐사뿐, 웅덩이를 가볍게 건넜지요." },
          { id: "nature.cs11.s3", display: "🪢 다람쥐랑 덩굴을 잡고 건너자!", value: "다람쥐랑 덩굴 줄을 타고 건너기", item: "덩굴",
            result: "다람쥐가 덩굴을 튼튼하게 잡아 줘서, 슝~ 건너갔어!",
            bookFrag: "다람쥐가 덩굴을 튼튼하게 잡아 주었어요.\n슝, 매달려 건너갔지요." } ] },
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
      { id: "nature.celebrate.0", bookFrag: "손가락으로 네모를 만들어 찰칵, 오늘을 담았어요", label: "손가락 찰칵", qFrag: "손가락 네모로 찰칵 찍을까", display: "📸 손가락 네모로 찰칵!", value: "손가락 네모로 찰칵 사진 찍기 놀이하기",
        result: "손가락으로 네모를 만들어 찰칵! 그 안에 오늘의 기쁨을 쏙 담았어!" },
      { id: "nature.celebrate.1", bookFrag: "두 팔을 번쩍 들고 폴짝폴짝 뛰었어요", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
        result: "만세! 폴짝 뛰니까 기분이 하늘까지 날아갔어!" },
      { id: "nature.celebrate.2", bookFrag: "빙글빙글 신나게 돌았어요", label: "빙글빙글", qFrag: "손잡고 빙글빙글 돌까", display: "🤝 손잡고 빙글빙글 돌자!", value: "손잡고 빙글빙글 돌기",
        result: "손잡고 빙글빙글 돌았어! 웃음이 멈추지 않아!" },
      { id: "nature.celebrate.3", bookFrag: "야호~ 하고 하늘까지 닿도록 크게 외쳤어요", label: "야호", qFrag: "야호 하고 외칠까", display: "📣 야호~ 하고 외치자!", value: "야호 하고 신나게 외치기",
        result: "야호~! 숲이 메아리로 대답해 줬어! 온 세상이 함께 기뻐하는 것 같아!" },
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
    farewellSignalChat: "어느새 하늘이 주황빛이야… 우리도 갈 시간인가 봐.",
    frames: {
      celebrateLead: "우리가 해냈어! 나뭇잎도 팔랑팔랑 춤추고 있어! 네 덕분이야! 우리 어떻게 기뻐할까?",
      restLead: "바람이 솔솔 시원해! 우리 잠깐 쉬어 가자…",
      restTail: "뭐 하면서 쉬다 갈까?",
      farewellQuestion: "오늘 산책 정말 신기했어! 헤어지기 전에, 마지막으로 우리 뭘 할까?"
      , helperTail: "둘 다 우리랑 같이 가고 싶대!",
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
      "오늘 정말 고마워. 네 덕분에 행운을 찾았어.",
      "오늘 정말 고마워. 네 덕분에 아기 새가 집에 갔어.",
      "오늘 정말 고마워. 네 덕분에 반딧불이와 친구가 됐어.",
      "오늘 정말 고마워. 네 덕분에 멋진 왕관이 생겼어.",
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
/** [골든템플릿 v2 2026-07-13] 시드별 목표쌍을 **인덱스로** 지정 (goalPairs 객체 중복 없이).
 *  워크북은 시드마다 목표쌍을 자유롭게 고른다 — 회전(seed, seed+1)으로는 표현이 안 되는 조합이 나온다
 *  (adventure s2 = 지도조각+연, s3 = 수정방+반짝돌). growth는 기존 goalPairs(객체 배열)를 그대로 쓴다. */
const GOAL_PAIR_INDEX: Record<string, Array<[number, number]>> = {
  // s0 보물·토끼집 · s1 토끼집·무지개구슬(체호프 연쇄) · s2 지도조각·연 · s3 수정방·반짝돌
  adventure: [[0, 1], [1, 2], [3, 4], [5, 6]],
  // s0 파티·곰인형 · s1 별쿠키·호랑이인형 · s2 무당벌레·간식배달 · s3 별님소원·별조각비밀 (4배경 v2 완주)
  //   ⚠️ goals가 늘 때마다 회전이 밀리므로 전 시드를 인덱스로 명시한다(회전 전제 폐기).
  family: [[0, 1], [4, 2], [5, 3], [6, 7]],
  // s0 손잡기·웃게 · s1 모래성·세번째친구 · s2 팀에껴주기·간식나누기(v2) · s3 = 아직 옛 템플릿이라 회전값 고정.
  //   ⚠️ goal 추가로 회전이 밀리므로 전 시드 인덱스 명시.
  friendship: [[0, 1], [2, 4], [5, 3], [6, 7]],
  // s0 클로버·둥지(회전값) · s1 소원꽃·반딧불이(goal.4 신설) · s2 왕관·부엉이(goal.5 신설) · s3 고슴도치·황금나무(goal.6/7 신설)
  //   ⚠️ goal 추가로 회전이 밀리므로 전 시드를 인덱스로 명시(회전 전제 폐기). s0만 기존 회전값과 동일.
  nature: [[0, 1], [4, 2], [3, 5], [6, 7]],
};

export function goalPairForSeed(theme: string, seed: number): [AuthoredOption, AuthoredOption] {
  const p = paletteV2For(theme);
  const idx = GOAL_PAIR_INDEX[theme];
  if (idx?.length) {
    const [a, b] = idx[((Math.trunc(seed) % idx.length) + idx.length) % idx.length];
    const gA = p.goals[a], gB = p.goals[b];
    if (gA && gB) return [gA, gB];
  }
  if (p.goalPairs && p.goalPairs.length) {
    const n = p.goalPairs.length;
    return p.goalPairs[((Math.trunc(seed) % n) + n) % n];
  }
  return rotatedPairV2(p.goals, seed);
}
export function helperPairForSeed(theme: string, seed: number) { return rotatedPairV2(paletteV2For(theme).helpers, seed); }
/** [동료 커플링 fix 2026-07-13] Q4에서 고른 동료의 인덱스(0=카드A / 1=카드B). 미선택·자유입력은 0. */
export function epHelperIdx(theme: string, seed: number, helperId: string | undefined): 0 | 1 {
  if (!helperId) return 0;
  const [A] = helperPairForSeed(theme, seed);
  return helperId === A.id ? 0 : 1;
}
/** [동료 커플링 fix 2026-07-13] Q7 카드쌍 = **고른 동료의 방법 2개**.
 *  근본: 위기세트가 동료A/동료B의 활약을 각각 한 장씩 담고 있어 Q4에서 안 고른 동료가 해결에 끼어들었다
 *  (엄마 골랐는데 "아빠 목말", 부엉이 골랐는데 "아기 용 입김"). 체호프의 총 = 고른 총이 발사돼야 한다.
 *  동료별 레이아웃(4개)이면 고른 동료의 [m0, m1]을, 레거시(2개)면 기존 쌍을 그대로 준다. */
export function solutionsForHelper(set: ChallengeSetV2, hi: 0 | 1): [AuthoredSolution, AuthoredSolution] {
  const s = set.solutions;
  if (s.length >= 4) return [s[hi], s[hi + 2]];
  return [s[0], s[1]];
}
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

/** Q1 인사 버블 — 저작 greetings[seed] ?? 배경 기반 기계 인사. 토큰 0개(정적) — ADR-0048.
 *  [영어 챗 P1] `frames`를 주면 **기계 인사만** 그 언어로 짓는다(저작 인사는 그대로).
 *  기본값이 한국어라 기존 호출부(companionSheet 등)는 한 글자도 안 바뀐다. */
export function greetingFor(
  theme: string,
  seed: number,
  frames?: { greetingFallback(background: string): string },
): string {
  const p = paletteV2For(theme);
  const n = p.backgrounds.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  const authored = p.greetings?.[s];
  if (authored) return authored;
  if (frames) return frames.greetingFallback(p.backgrounds[s]);
  return `안녕! 나는 밀리야. 여긴 ${josa(p.backgrounds[s], "이야/야")}. 오늘 여기서 신나는 모험을 하자!`;
}

/** [ADR-0010] Q1 인사 챗 버전 — greetingFor와 같은 인덱스 정규화. 없으면 undefined(원문 폴백). */
export function greetingChatFor(theme: string, seed: number): string | undefined {
  const p = paletteV2For(theme);
  const n = p.backgrounds.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  return p.greetingsChat?.[s];
}

/**
 * [ADR-0048] 인사 분할은 **은퇴했다.** 여기 있던 `GREETING_CHAT_PREFIX`·`greetingChatPartsFor`를 지운다.
 *
 * ADR-0046이 인사를 «접두부 | 장소»로 가른 이유는 하나였다 — 접두부에
 * `{이름}`·`{주인공}`이 들어 **전역 씨딩이 불가**했고, 그래서 Q1만 매 세션 콜드 10~12초
 * (대기 상한 초과 = 무음)를 물었다. 가르면 꼬리가 씨딩되고 앞머리는 미리 구울 수 있었다.
 *
 * 화자가 밀리로 고정되면서 인사에 **토큰이 0개**가 됐다. 통짜 한 문장이 그대로 전역 씨딩
 * 대상이라 가를 이득이 없고, 남겨두면 이음매만 늘고 Q1이 4버블로 남는다.
 * 그래서 분할을 지우고 Q1을 `[인사 · 초대 · 질문]` **3버블**로 되돌린다 — 챗 간결 계약의
 * Q1 예외도 함께 사라진다.
 *
 * 🔴 되살릴 일이 생기면(= 인사에 다시 변수를 넣으면) ADR-0046을 먼저 읽을 것.
 *    변수 하나만 들어와도 Q1 무음이 그대로 재발한다.
 */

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
    "오늘 우리 모험 정말 최고였어. 네 덕분이야. 정말 고마워!";
}

/** [Q1 초대] 테마별 초대 버블+출발 질문 — 미저작 테마는 테마 중립 폴백("모험" 단어 없음). */
export function inviteFor(theme: string): { bubble: string; question: string } {
  return paletteV2For(theme).invite ?? {
    bubble: "오늘은 정말 신나는 하루가 될 것 같아! 너랑 같이라면 백배 더 신날 거야!",
    question: "나랑 같이 해 줄래? 우리 어떻게 시작할까?",
  };
}

/** [스토리 우선] 시드 에피소드 — 저작된 테마만 (미저작 → undefined → 렌더러가 부품 폴백). */
/** [영어 챗 P2] 그 시드가 쓰는 **배경 인덱스** — 인사(greetings/greetingsChat)가 이 축으로 갈린다.
 *  `greetingFor`와 같은 정규화(배경 길이 기준). 에피소드 축과 다르니 섞어 쓰지 말 것. */
export function backgroundIndexFor(theme: string, seed: number): number {
  const n = paletteV2For(theme).backgrounds.length;
  return n ? ((Math.trunc(seed) % n) + n) % n : 0;
}

/** [영어 챗 P2] 그 시드가 실제로 쓰는 에피소드 **배열 인덱스** — 번역 키 앞머리에 쓴다.
 *  `episodeFor`와 같은 정규화를 쓴다(두 곳이 갈라지면 키가 어긋난다). 에피소드가 없으면 0. */
export function episodeIndexFor(theme: string, seed: number): number {
  const n = paletteV2For(theme).episodes?.length ?? 0;
  return n ? ((Math.trunc(seed) % n) + n) % n : 0;
}

export function episodeFor(theme: string, seed: number): SeedEpisode | undefined {
  const eps = paletteV2For(theme).episodes;
  if (!eps?.length) return undefined;
  const n = eps.length;
  return eps[((Math.trunc(seed) % n) + n) % n];
}

/** 선택된 goal이 이 시드 goal쌍의 A(0)인지 B(1)인지 — 에피소드 분기 인덱스. */
export function epGoalIdx(theme: string, seed: number, goalId: string | undefined): 0 | 1 {
  if (!goalId) return 0;
  const [A] = goalPairForSeed(theme, seed);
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

/** id → 저작 옵션 역조회 — 기존(goal/helper/cs) + 신규 풀(play류·explore) 전부. id 파싱형. */
export function optionById(id: string): AuthoredOption | AuthoredSolution | ExploreNoun | SeedApproach | FarewellOption | undefined {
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
  // [골든템플릿 v2] Q5 걸림돌·놀이 옵션 — theme.ep{seed}.obstacle.{a|b}
  const obstacle = /^([a-z]+)\.ep(\d)\.obstacle\.([ab])$/.exec(id);
  if (obstacle) {
    const [, theme, sd, which] = obstacle;
    return episodeFor(theme, Number(sd))?.obstaclePlay?.options[which === "a" ? 0 : 1];
  }
  // [에필로그 소유 2026-07-18] Q9 여운·Q10 작별 옵션 — theme.ep{seed}.{rest|bye}{branch}.{a|b}
  const closing = /^([a-z]+)\.ep(\d)\.(rest|bye)([01])\.([ab])$/.exec(id);
  if (closing) {
    const [, theme, sd, slot, branch, which] = closing;
    const c = episodeFor(theme, Number(sd))?.closing;
    const turn = slot === "rest" ? c?.rest[Number(branch) as 0 | 1] : c?.farewell[Number(branch) as 0 | 1];
    return turn?.options[which === "a" ? 0 : 1];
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
  const m = /^[a-z]+\.goal\.(\d)$/.exec(id);
  return m ? Number(m[1]) : undefined;
}
