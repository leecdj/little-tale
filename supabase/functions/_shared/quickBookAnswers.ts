/**
 * quickBookAnswers — 부모 1분 모드(A)의 «챗 없이 책 만들기». 순수 모듈(IO 없음).
 *
 * [2026-10-09 편집장 «부모가 1분 만에 준비 — 선택은 자동, 그림 5장 무료 뒤 잠금»]
 * 책은 «질문마다 고른 카드(optionId)»로 조립된다(`buildAuthoredBookOutputs`). 그래서 챗을 돌리지 않고
 * **챗과 같은 저작 템플릿·상태 함수**로 10턴을 시뮬레이션해 «질문마다 기본 카드»를 고른다.
 * 랜딩 샘플북 생성기(`scripts/gen_sample_book.ts`의 `assemble`)·`paywallText.test.ts`의 `playAnswers`와
 * 같은 문법이다 — 셋이 같은 책을 만든다.
 *
 * 🔴 결정론이다: 같은 (테마·시드·이름·분기)면 같은 답 → 같은 책. 결제 뒤 서버가 `answers`·`variation_seed`로
 *    본문을 **재유도**하고(generate-story-pages) 무료 구간과 체크섬을 대조하므로, 저장되는 답이 이 함수의
 *    출력과 한 글자도 달라지면 안 된다.
 */
import { renderAuthoredTurn } from "./prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./prompts/companionGameState.ts";

export const QUICK_BOOK_TURNS = 10;

/**
 * @param branch Q3 분기(0=A·1=B) — 시드와 함께 «8권 중 어느 책»을 정한다. 기본은 시드로 고른다(같은 시드 = 같은 책).
 */
export function quickBookAnswers(input: {
  theme: string;
  seed: number;
  childName?: string;
  heroName?: string;
  branch?: 0 | 1;
}): QaPair[] {
  const branch = input.branch ?? ((input.seed % 2) as 0 | 1);
  const answers: QaPair[] = [];
  for (let q = 1; q <= QUICK_BOOK_TURNS; q++) {
    const state = deriveGameStateV2(answers, input.theme, input.seed);
    const t = renderAuthoredTurn({
      q, theme: input.theme, seed: input.seed, childName: input.childName ?? "", heroName: input.heroName ?? "", state,
    });
    const c = t.choices[q === 3 ? Math.min(branch, t.choices.length - 1) : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}
