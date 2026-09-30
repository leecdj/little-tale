import { test } from "node:test";
import assert from "node:assert/strict";
import { milliPoseFor } from "./milliStagePose.ts";
import { renderAuthoredTurn } from "../../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2 } from "../../supabase/functions/_shared/prompts/companionGameState.ts";

/**
 * [살아 있는 무대] 포즈 배정을 **진짜 대사와 대조한다**.
 *
 * 🔴 왜 이 파일이 생겼나 (검수 FAIL 2026-09-30):
 *    포즈 테스트 9개가 전부 `milliStagePose.ts` **안에서만** 돌았다 — 실제 말풍선을 만드는
 *    `renderAuthoredTurn` 을 한 번도 부르지 않았다. 그래서 「Q2 는 말풍선이 4개」라는 내 가정이
 *    **24조합 중 7에서 틀렸다**는 걸 못 잡았고, 그 경우 「마지막 = 질문」 자리가 어긋났다.
 *    같은 개편에서 Q5 로 한 번 잡았던 것과 같은 클래스의 버그가 조용히 재발한 것이다.
 *
 *    교훈: **폐쇄계 안에서만 도는 테스트는 그 계의 «가정»을 못 잡는다.** 가정이 바깥 세계에
 *    관한 것이면, 바깥 세계를 불러와야 한다.
 *
 * ⚠️ 이 테스트는 Edge(Deno) 모듈을 node 에서 부른다. 순수 조립 함수라 지금은 돈다 —
 *    Deno 전용 API 가 그 경로에 들어오면 여기가 먼저 깨진다(그때는 이 파일이 신호다).
 */

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"] as const;
const SEEDS = [0, 1, 2, 3] as const;

/** 한 판을 처음부터 끝까지 돌려 턴별 말풍선을 모은다(선택은 언제나 첫 카드). */
function playthrough(theme: string, seed: number): Array<{ q: number; bubbles: string[] }> {
  const prev: Array<{ question: string; answer: string }> = [];
  const rows: Array<{ q: number; bubbles: string[] }> = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(prev as never, theme, seed);
    const t = renderAuthoredTurn({
      q, theme, seed, childName: "친구", heroName: "루루", state, language: "ko",
    } as never) as { say: string[]; questionBubble: string; choices: Array<Record<string, string>> };
    rows.push({ q, bubbles: [...t.say, t.questionBubble] });
    prev.push({ question: t.questionBubble, answer: t.choices[0]?.value ?? "응!" });
  }
  return rows;
}

test("🔴 «마지막 말풍선 = 질문»에 언제나 «행의 마지막 칸»이 온다 — 6테마 전량", () => {
  /* 이 불변식이 깨지면 밀리가 질문하는 순간에 «사건» 자세로 서 있는다. */
  const seen = new Map<number, Set<string>>();
  for (const theme of THEMES) for (const seed of SEEDS) {
    for (const { q, bubbles } of playthrough(theme, seed)) {
      const last = milliPoseFor(q, bubbles.length - 1, bubbles.length);
      if (!seen.has(q)) seen.set(q, new Set());
      seen.get(q)!.add(last);
      assert.ok(
        bubbles[bubbles.length - 1].trimEnd().endsWith("?"),
        `${theme}-${seed} Q${q}: 마지막 버블이 질문이 아니다 — 이 테스트의 전제가 깨졌다`,
      );
    }
  }
  for (const [q, poses] of seen)
    assert.equal(
      poses.size, 1,
      `Q${q}: 말풍선 수에 따라 «질문 자리» 포즈가 달라진다 — ${[...poses].join(" / ")}`,
    );
});

test("🔴 말풍선 수가 표의 가정과 맞는지 — 어긋나면 배정이 미끄러진다", () => {
  /**
   * 이 테스트가 잡는 것: 저작이 바뀌어 말풍선 수가 달라지는 것. 그때 배정표를 다시 봐야 한다.
   * 지금 실측(24조합): Q2 만 3 또는 4, 나머지는 언제나 3.
   */
  const counts = new Map<number, Set<number>>();
  for (const theme of THEMES) for (const seed of SEEDS)
    for (const { q, bubbles } of playthrough(theme, seed)) {
      if (!counts.has(q)) counts.set(q, new Set());
      counts.get(q)!.add(bubbles.length);
    }
  const actual = Object.fromEntries([...counts].map(([q, s]) => [q, [...s].sort()]));
  assert.deepEqual(
    actual,
    { 1: [3], 2: [3, 4], 3: [3], 4: [3], 5: [3], 6: [3], 7: [3], 8: [3], 9: [3], 10: [3] },
    "말풍선 수가 바뀌었다 — 배정표(BY_TURN)의 행 길이와 역할 배치를 다시 본다",
  );
});

test("🔴 첫 말풍선은 «직전 선택의 결과·수락»이다 — 배정의 전제", () => {
  /**
   * Q1 은 예외(첫 턴이라 결과가 없다). Q2~Q10 의 첫 버블은 언제나 긍정적인 진행 보고이거나
   * 결의 선언이다. 이 전제가 깨지면 «결과 자리»에 놀람·망설임을 두면 안 된다는 근거가 사라진다.
   * 🔴 이 전제를 **2테마만 보고** 세웠다가 검수가 6테마로 반증했다(Q7 첫 칸에 「빙글」을 뒀었다).
   */
  /* 🔴 **문두**로만 본다. 처음엔 「어[?!]」를 아무 데서나 찾았다가 「나아갔**어!**」를
     부정문으로 오탐했다 — 한국어 어미가 감탄사와 같은 글자다. 자[尺]가 엉뚱한 것을 쟀다. */
  const STARTS_NEGATIVE = /^\s*(앗[,!\s]|어라|아이고|큰일|그런데|하지만|안 돼)/;
  for (const theme of THEMES) for (const seed of SEEDS) {
    for (const { q, bubbles } of playthrough(theme, seed)) {
      if (q === 1) continue;
      assert.ok(
        !STARTS_NEGATIVE.test(bubbles[0]),
        `${theme}-${seed} Q${q} 첫 버블이 «곤경»으로 시작한다: ${bubbles[0].slice(0, 40)}`,
      );
    }
  }
});
