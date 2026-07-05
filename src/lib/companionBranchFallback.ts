/**
 * companionBranchFallback.ts — D9: companion-native(Sprout) 비트별 안전 기본 choices.
 *
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § D9
 * — companion은 입력창이 없어 폴백 choices가 **유일한 진행 수단**.
 *   인라인 hints(단일 콜) 실패 시 자유입력용 story-hints 힌트 대신,
 *   비트에 맞는 안전 기본 카드를 즉시(네트워크 없이) 제공한다.
 *
 * ⚠️ KEEP IN SYNC: goal/helper 후보는 백엔드 팔레트의 **부분 사본**(앞 2개)이다.
 *   supabase/functions/_shared/prompts/companionPalette.ts (GOAL_HINT/HELPER_HINT)
 *   와 원문 일치해야 상태추적(resolveGoalIndex)·D10 mustInclude가 정상 동작.
 *   동기화는 companionBranchFallback.test.ts가 백엔드 팔레트를 직접 import해 검증.
 */
import type { ChoiceOption } from "./choiceOptions.ts";

/** BEATS_SPROUT(q1-10)의 src 미러 — 백본 단일소스는 backend companionBeats.ts (sync 테스트가 drift 가드) */
export const BEAT_SRC = [
  "action", // q1 도입
  "action", // q2 일상
  "goal", // q3 계기
  "helper", // q4 조력자
  "challenge", // q5 위기1
  "action", // q6 상승
  "challenge", // q7 위기2
  "climax", // q8 절정
  "action", // q9 해소
  "close", // q10 마무리
] as const;

/** GOAL_HINT 전체(4개) 사본 (원문 verbatim — 위 KEEP IN SYNC 참조, 변주시드 로테이션용) */
const FALLBACK_GOALS: Record<string, string[]> = {
  adventure: ["보물 찾기", "아기 동물 구출", "무지개 폭포 찾아가기", "지도 조각 모아 붙이기"],
  magic: ["별빛 켜기", "우는 요정 웃게 하기", "소원 꽃 피우기", "커다란 문 열기"],
  family: ["깜짝 파티", "숨은 장난감 찾기", "호랑이 인형 구출", "간식 배달"],
  friendship: ["새 친구랑 손잡기", "토라진 친구 웃게 하기", "모래성 쌓기", "간식 나누기"],
  growth: ["자전거 타기", "무대에서 노래 부르기", "씨앗 틔우기", "찰흙 인형 만들기"],
  nature: ["아기 새 둥지 찾아주기", "눈사람 만들기", "반딧불이 모으기", "무지개 조개 찾기"],
};

/** HELPER_HINT 전체(4개) 사본 (원문 verbatim) */
const FALLBACK_HELPERS: Record<string, string[]> = {
  adventure: ["강아지", "파랑새", "다람쥐", "모험가 친구"],
  magic: ["꼬마 요정", "부엉이", "아기 별", "마법사 할머니"],
  family: ["엄마", "아빠", "강아지", "할머니"],
  friendship: ["옆집 친구", "강아지", "새로 온 친구", "동네 형"],
  growth: ["친구", "선생님", "단짝 짝꿍", "든든한 형"],
  nature: ["다람쥐", "호랑나비", "아기 새", "토끼"],
};

const mk = (display: string, value: string): ChoiceOption => ({ display, value });

/** [변주시드] 4개 중 시드 기반 연속 2개 (wrap) — 백엔드 rotatedPair와 동일 규칙. */
function rotated(list: string[], seed: number): [string, string] {
  const n = list.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  return [list[s], list[(s + 1) % n]];
}

/**
 * 비트별 안전 기본 choices 2개.
 * display = 이모지+감탄사(UI), value = 순수 텍스트(book-gen·상태추적).
 * 알 수 없는 테마 → adventure 폴백, q 범위 밖 → action 폴백 (항상 2개 보장).
 */
export function companionFallbackChoices(
  questionNumber: number,
  theme: string,
  /** [변주시드] 0-3 — goal/helper 폴백 후보 로테이션 (백엔드 turn guide와 동일 규칙). */
  variationSeed = 0,
): [ChoiceOption, ChoiceOption] {
  const src = BEAT_SRC[questionNumber - 1] ?? "action";
  const goals = rotated(FALLBACK_GOALS[theme] ?? FALLBACK_GOALS.adventure, variationSeed);
  const helpers = rotated(FALLBACK_HELPERS[theme] ?? FALLBACK_HELPERS.adventure, variationSeed);

  switch (src) {
    case "goal":
      return [mk(`💎 ${goals[0]}!`, goals[0]), mk(`🌟 ${goals[1]}!`, goals[1])];
    case "helper":
      return [mk(`🤝 ${helpers[0]}!`, helpers[0]), mk(`💛 ${helpers[1]}!`, helpers[1])];
    case "challenge":
      // 위기1(q5) = 위로/연대, 위기2(q7) = 유머/엽기 — 차트 감정층과 동일 구분.
      return questionNumber === 7
        ? [
            mk("💨 웃긴 장난!", "웃긴 장난으로 문제 풀기"),
            mk("🤪 메롱 작전!", "메롱 하면서 재미있게 풀기"),
          ]
        : [
            mk("🤝 도와줄게!", "같이 힘을 모아 해결하기"),
            mk("💡 좋은 생각!", "꾀를 내서 해결하기"),
          ];
    case "climax":
      return [mk("💃 신나게 춤!", "신나게 춤추기"), mk("🙌 만세!", "만세 부르며 기뻐하기")];
    case "close":
      return [
        mk("🌈 또 놀자!", "다음에 또 놀자고 약속하기"),
        mk("👋 잘 가!", "잘 가 하고 인사하기"),
      ];
    case "action":
    default:
      if (questionNumber === 2) {
        // 일상 · 호기심/두근 (유형4 직관투표 톤). '반짝' 금지 — 반짝 앵무새(R5-A).
        return [
          mk("🍄 요것 봐!", "궁금한 곳 살펴보기"),
          mk("👀 저게 뭐지?!", "소리 나는 쪽 가보기"),
        ];
      }
      if (questionNumber === 9) {
        // 해소 · 여운/뿌듯
        return [mk("🛋️ 같이 쉬자!", "같이 앉아서 쉬기"), mk("🎉 기념하자!", "오늘 모험 기념하기")];
      }
      return [mk("🚀 가보자!", "씩씩하게 앞으로 가보기"), mk("🔍 살펴보자!", "주변을 살펴보기")];
  }
}
