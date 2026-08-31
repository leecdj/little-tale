import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { goalPairForSeed, helperPairForSeed, PALETTES_V2 } from "./companionPalette.ts";
import { chatI18n, chatI18nSize } from "./companionChatI18n.ts";
import { walkChatStrings } from "./chatI18nKeys.ts";

/**
 * chatI18nLeak.test.ts — **저작이 끝난 테마는 영어로 돌 때 한글이 한 글자도 없어야 한다.**
 *
 * P6의 계약 테스트를 테마 단위로 앞당긴 것이다. 프록시가 아니라 계약이다 —
 * 「한글 0자」가 곧 「영어로 진행됐다」이기 때문이다.
 *
 * ## 왜 «저작이 끝난 테마»만 보나
 * 절반만 옮긴 상태에서도 화면이 안 깨지는 것이 이 설계의 요점이라(키 없으면 한국어 폴백),
 * 아직 안 옮긴 테마에 한글이 남는 것은 **정상**이다. 그래서 저작된 테마만 잰다.
 *
 * 🔴 **목록을 손으로 관리하지 않는다.** 테마를 옮기고 목록에 넣는 것을 잊으면 그 테마는
 * 아무도 안 보고, 그건 조용하다. 그래서 «그 테마 키가 전부 옮겨졌는가»를 팔레트에 물어
 * **자동으로** 정한다.
 */
function authoredThemes(): string[] {
  const need = new Map<string, string[]>();
  for (const e of walkChatStrings()) {
    const theme = e.key.split(".")[0];
    if (!need.has(theme)) need.set(theme, []);
    need.get(theme)!.push(e.key);
  }
  return [...need.entries()]
    .filter(([, keys]) => keys.every((k) => chatI18n(k, "en") !== undefined))
    .map(([t]) => t)
    .sort();
}
const AUTHORED_THEMES = authoredThemes();

test("영어 저작이 끝난 테마 — 8분기 × 10턴에 한글 0자", () => {
  assert.ok(chatI18nSize("en") > 0, "영어 표가 비어 있다 — gen_chat_i18n.ts를 안 돌렸나");
  assert.ok(AUTHORED_THEMES.length > 0, "저작이 끝난 테마가 하나도 없다");
  console.log(`    저작 완료 테마: ${AUTHORED_THEMES.join(", ")}`);
  const leaks: string[] = [];
  for (const theme of AUTHORED_THEMES) {
    assert.ok(theme in PALETTES_V2, `${theme}이 팔레트에 없다`);
    for (let seed = 0; seed < 4; seed++) {
      const goals = goalPairForSeed(theme, seed);
      const helpers = helperPairForSeed(theme, seed);
      for (const b of [0, 1] as const) {
        for (let q = 1; q <= 10; q++) {
          const t = renderAuthoredTurn({
            q, theme, seed, childName: "민준", heroName: "별이",
            state: q >= 4 ? { goalId: goals[b].id, helperId: helpers[b].id, lastOptionId: goals[b].id } : {},
            language: "en",
          });
          const parts: Array<[string, string]> = [
            ...t.say.map((s, i) => [`say[${i}]`, s] as [string, string]),
            ["question", t.questionBubble],
            ...t.choices.flatMap((c, i) => [
              [`choice[${i}].display`, c.display] as [string, string],
              [`choice[${i}].value`, c.value] as [string, string],
            ]),
          ];
          for (const [where, s] of parts) {
            if (/[가-힣]/.test(s)) leaks.push(`${theme}.${seed} 분기${b} Q${q} ${where}: ${s.slice(0, 60)}`);
          }
        }
      }
    }
  }
  assert.equal(leaks.length, 0, `한글이 샜다 ${leaks.length}곳\n  ` + leaks.slice(0, 12).join("\n  "));
});

test("한국어 경로는 그대로 한국어다 (영어 표가 한국어를 덮지 않는다)", () => {
  const t = renderAuthoredTurn({
    q: 4, theme: "family", seed: 0, childName: "민준", heroName: "별이", state: {},
  });
  assert.ok(/[가-힣]/.test(t.questionBubble), "한국어 경로가 영어로 바뀌었다");
  assert.match(t.say[t.say.length - 1], /^바로 그때, /);
});
