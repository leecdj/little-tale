/**
 * companionBranchFallback.ts — D9 + [장면 대본 재설계] Task 12: companion-native(Sprout) 역할별 안전 기본 choices.
 *
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § D9
 * spec: docs/superpowers/specs/2026-07-06-*(장면 대본 재설계) § ③
 * — companion은 입력창이 없어 폴백 choices가 **유일한 진행 수단**.
 *   응답에 hints가 아예 없을 때(네트워크 완전 실패 등)만 트리거되는 최후 안전망이다.
 *
 * [Task 12 설계 변경] 구 BEAT_SRC(action/goal/helper/challenge/climax/close) 테이블을
 *   SCENES_SPROUT의 10-역할표(인사놀이·탐색·목표선택·조력자선택·위기해결·전진·유머위기해결·절정축하·여운·작별)로 교체.
 *   optionId round-trip(Task 12) 도입으로 상태추적이 텍스트 매칭(resolveGoalIndex) 대신 서버측 팔레트 id
 *   기반(deriveGameStateV2)으로 이동했다 — 이 폴백 카드는 애초에 유효한 팔레트 id를 갖지 못하므로
 *   (네트워크 실패 시 프론트 단독 생성) 백엔드 팔레트 원문과 verbatim 동기할 실익이 없다.
 *   → Tier1(목표선택/조력자선택/위기해결/유머위기해결)은 **범용 안전 카드**로 단순화(테마/시드 무관).
 *   → Tier2(인사놀이/전진/절정축하/여운/작별)는 companionTemplates.ts의 VERB_FALLBACK 문구를 그대로 미러(값 동기 유지 —
 *     이쪽은 순수 문구라 서버 재작성 없이도 항상 자연스러운 산문이 나오므로 동기 가치가 있음).
 *
 * ⚠️ KEEP IN SYNC: ROLE_SRC 배열은 backend companionBeats.ts의 SCENES_SPROUT.map(t => t.role) 미러.
 *   drift 시 companionBranchFallback.test.ts가 실패한다.
 */
import type { ChoiceOption } from "./choiceOptions.ts";
import type { TurnRole } from "../../supabase/functions/_shared/prompts/companionBeats.ts";
import { GOAL_PAIR } from "./backgroundSlots.ts";

/** SCENES_SPROUT(q1-10)의 role 미러 — 백본 단일소스는 backend companionBeats.ts (sync 테스트가 drift 가드) */
export const ROLE_SRC: readonly TurnRole[] = [
  "인사놀이",     // q1 도입
  "탐색",         // q2 일상
  "목표선택",     // q3 계기
  "조력자선택",   // q4 조력자
  "위기해결",     // q5 위기1
  "전진",         // q6 상승
  "유머위기해결", // q7 위기2
  "절정축하",     // q8 절정
  "여운",         // q9 해소
  "작별",         // q10 마무리
];

const mk = (display: string, value: string): ChoiceOption => ({ display, value });

/** "-자" 종결 → "-기" 종결 (companionTemplates.ts renderTier2Turn의 verb value 변환과 동일 규칙). */
const toVerbValue = (text: string): string => text.replace(/자$/, "기");

/** Tier2 verb 카드 렌더 — companionTemplates.ts fallbackSlotsFor의 고정 이모지(🌈/⭐)와 동일. */
const verbCard = (text: string, emoji: "🌈" | "⭐"): ChoiceOption =>
  mk(`${emoji} ${text}!`, toVerbValue(text));

/**
 * Tier2 role별 안전 기본 문구 — backend companionTemplates.ts의 export `VERB_FALLBACK`과 원문 동일 미러.
 * ⚠️ KEEP IN SYNC: 문구 변경 시 backend companionTemplates.ts도 함께 갱신 —
 *   drift는 companionBranchFallback.test.ts가 백엔드 export를 직접 import해 자동 검증(어긋나면 실패).
 * (탐색은 backend에서 noun-slot 전용이라 이 표에 없음 — 아래 별도 처리)
 */
const VERB_FALLBACK: Record<string, [string, string]> = {
  인사놀이: ["신나게 둘러보자", "숨바꼭질하자"],
  전진: ["살금살금 가 보자", "폴짝폴짝 뛰어가자"],
  절정축하: ["신나게 춤추자", "만세 부르자"],
  여운: ["잠깐 앉아서 쉬자", "하늘을 올려다보자"],
  작별: ["또 만나자고 약속하자", "꼭 안아 주자"],
};

/**
 * 역할별 안전 기본 choices 2개 — 응답에 hints가 아예 없을 때만 쓰이는 최후 폴백.
 * display = 이모지+감탄사(UI), value = 순수 텍스트(book-gen·상태추적 legacy 텍스트매칭용).
 * q 범위 밖 → 인사놀이 폴백 (항상 2개 보장). theme/variationSeed는 시그니처 호환용(현재 미사용 — 위 설계 노트 참조).
 */
export function companionFallbackChoices(
  questionNumber: number,
  theme: string,
  variationSeed = 0,
): [ChoiceOption, ChoiceOption] {
  const role = ROLE_SRC[questionNumber - 1] ?? "인사놀이";

  switch (role) {
    case "탐색":
      // noun 성격 유지(먼저 보기) — 궁금증/발견 톤. R5-A: '반짝' 금지.
      return [mk("🍄 요것 봐!", "궁금한 곳 살펴보기"), mk("👀 저게 뭐지?!", "소리 나는 쪽 가보기")];
    case "목표선택": {
      // [소원꽃 bg 버그 fix 2026-07-23] 폴백이어도 목표 optionId(palette id)를 실어 round-trip 유지 →
      //   goalBranch·goalOptionId가 해결돼 "선택 반영 배경"(a2 자는꽃 → a3 만개)이 base(중립 꽃밭)로
      //   우회되지 않게 한다. display/value는 범용 유지(문구 미러 불필요) — id만 GOAL_PAIR 미러에서 붙인다.
      //   id 있으면 자는꽃(a2)이 뜨고, 미매핑 시드/테마면 gp=undefined → 기존 범용 카드(무-id)로 안전 폴백.
      const gp = GOAL_PAIR[`${theme}.${((Math.trunc(variationSeed) % 4) + 4) % 4}`];
      const withId = (c: ChoiceOption, id?: string): ChoiceOption => (id ? { ...c, id } : c);
      return [
        withId(verbCard("이쪽 먼저 가 보자", "🌈"), gp?.[0]),
        withId(verbCard("저쪽 먼저 가 보자", "⭐"), gp?.[1]),
      ];
    }
    case "조력자선택":
      return [mk("🤝 이 친구랑 같이 가자!", "이 친구랑 같이 가기"), mk("💛 저 친구랑 같이 가자!", "저 친구랑 같이 가기")];
    case "위기해결":
      return [mk("🤝 도와줄게!", "같이 힘을 모아 해결하기"), mk("💡 좋은 생각!", "꾀를 내서 해결하기")];
    case "유머위기해결":
      return [mk("💨 웃긴 장난!", "웃긴 장난으로 문제 풀기"), mk("🤪 메롱 작전!", "메롱 하면서 재미있게 풀기")];
    case "인사놀이":
    case "전진":
    case "절정축하":
    case "여운":
    case "작별": {
      const [a, b] = VERB_FALLBACK[role];
      return [verbCard(a, "🌈"), verbCard(b, "⭐")];
    }
    default:
      return [verbCard("이쪽 먼저 가 보자", "🌈"), verbCard("저쪽 먼저 가 보자", "⭐")];
  }
}
