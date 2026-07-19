/**
 * render_chat_paths.ts — companion 챗 48경로를 Q1~Q10 실제 렌더로 걸어 전수 출력한다.
 * 사용: npx tsx scripts/render_chat_paths.ts [theme|all] [--json]
 *
 * [왜 필요한가 2026-07-20]
 * 카드×시드를 손으로 조합해 검증하면 **실제로는 일어날 수 없는 조합**을 보게 된다.
 * 실제로 그렇게 검증했다가 "책이 깨졌다"는 틀린 결론을 냈다(PR #295 자체 정정).
 * 이 스크립트는 `renderAuthoredTurn`을 Q1부터 순서대로 호출하며 직전 선택을 state로
 * 넘긴다 — 즉 **아이가 실제로 겪는 경로만** 나온다.
 *
 * [경로 정의] 24시드 × 분기 2(모든 턴 A선택 / 모든 턴 B선택) = 48경로.
 * 분기는 목표 카드(`.goal.`)에서 갈리므로 A/B 고정 선택이 두 분기를 모두 덮는다.
 */
import { PALETTES_V2 } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";

export type Turn = {
  q: number; say: string[]; question: string;
  cards: Array<{ id: string; display: string }>;
  picked: { id: string; display: string };
};
export type Path = { theme: string; seed: number; branch: 0 | 1; turns: Turn[] };

/** 한 경로(테마·시드·분기)를 Q1~Q10 순서대로 실제 렌더한다. */
export function renderPath(theme: string, seed: number, branch: 0 | 1): Path {
  const state: { goalId?: string; helperId?: string; lastChoice?: string; lastOptionId?: string } = {};
  const turns: Turn[] = [];
  for (let q = 1; q <= 10; q++) {
    // ⚠️ 아이 이름({이름})과 주인공 이름({주인공})은 **반드시 서로 달라야** 한다.
    //   같게 두면 Q1이 "안녕 별이! 나는 별이야!"로 렌더돼 judge 4명이 전부 이걸 최상위 버그로
    //   오인했다(2026-07-20). 프로덕션 시트(companionBookSheet.ts)와 같은 값을 쓴다.
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const cards = t.choices.map((c: any) => ({ id: c.id, display: c.display }));
    const picked = cards[branch] ?? cards[0];
    turns.push({ q, say: t.say, question: t.questionBubble, cards, picked });
    // 다음 턴 state — 실제 앱과 같은 방식으로 직전 선택만 넘긴다.
    state.lastOptionId = picked.id;
    state.lastChoice = picked.display;
    if (/\.goal\./.test(picked.id)) state.goalId = picked.id;
    if (/\.helper\./.test(picked.id)) state.helperId = picked.id;
  }
  return { theme, seed, branch, turns };
}

export function allPaths(themes: string[]): Path[] {
  const out: Path[] = [];
  for (const theme of themes) {
    const seeds = (PALETTES_V2 as any)[theme]?.episodes?.length ?? 0;
    for (let s = 0; s < seeds; s++) for (const b of [0, 1] as const) out.push(renderPath(theme, s, b));
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2] ?? "all";
  const themes = arg === "all" || arg.startsWith("--") ? Object.keys(PALETTES_V2) : [arg];
  const paths = allPaths(themes);
  if (process.argv.includes("--json")) { console.log(JSON.stringify(paths, null, 1)); }
  else {
    for (const p of paths) {
      console.log(`\n${"═".repeat(70)}\n${p.theme} · 시드${p.seed} · ${p.branch ? "B" : "A"}분기`);
      for (const t of p.turns) {
        console.log(`\n  ── Q${t.q}`);
        t.say.forEach((s) => console.log(`     버블: ${s}`));
        console.log(`     질문: ${t.question}`);
        console.log(`     카드: ${t.cards.map((c) => c.display).join("  |  ")}`);
        console.log(`     선택: ${t.picked.display}  (${t.picked.id})`);
      }
    }
    console.log(`\n경로 ${paths.length}개 · 턴 ${paths.length * 10}개 · 턴 경계 ${paths.length * 9}개`);
  }
}
