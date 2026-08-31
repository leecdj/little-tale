import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { goalPairForSeed, helperPairForSeed } from "./companionPalette.ts";
import { walkChatStrings } from "./chatI18nKeys.ts";

/**
 * chatI18nWiring.test.ts — **읽는 자리가 전부 배선됐는가.**
 *
 * ## 빈 표로는 못 재는 것
 * 저작 JSON이 비어 있으면 모든 문장이 한국어로 폴백한다. 그 화면만 보고는
 * «아직 안 옮겼다»와 «옮겨도 안 걸린다(배선 누락)»를 **구분할 수 없다.**
 * 배선 누락은 조용해서, 나중에 저작을 다 하고 나서야 «이 버블만 한국어»로 발견된다.
 *
 * ## 그래서 가짜로 전부 옮긴다
 * walker가 뽑은 **모든 키**에 라틴 문자를 돌려주는 표를 넣고 720턴을 렌더한다.
 * 그래도 한글이 남는다면, 그 자리는 표를 안 거치는 자리 = **배선이 빠진 자리**다.
 *
 * ⚠️ 렌더러가 스스로 짓는 문장(프레임)은 이 표를 안 탄다 — 그건 `companionChatFrames`가
 *    언어별로 짓고, 영어 프레임엔 한글이 없다(그 파일 테스트가 본다).
 */
const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"];

/** 모든 키를 «그 키 이름»으로 옮기는 가짜 표 — 라틴 문자뿐이라 한글이 남으면 눈에 띈다. */
const KEYS = new Set(walkChatStrings().map((e) => e.key));
const fakeLookup = (key: string): string | undefined =>
  KEYS.has(key) ? `EN_${key.replace(/[^A-Za-z0-9_.]/g, "_")}` : undefined;

test("가짜 전량 번역표 — 720턴 어디에도 한글이 남지 않는다 (배선 누락 = 여기서 잡힌다)", () => {
  const leaks: string[] = [];
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      const [gA, gB] = goalPairForSeed(theme, seed);
      const [hA, hB] = helperPairForSeed(theme, seed);
      const states: Array<[string, Record<string, string>]> = [
        ["0", {}],
        ["A", { goalId: gA.id, helperId: hA.id, lastOptionId: gA.id }],
        ["B", { goalId: gB.id, helperId: hB.id, lastOptionId: gB.id }],
      ];
      for (const [tag, state] of states) {
        for (let q = 1; q <= 10; q++) {
          const t = renderAuthoredTurn({
            q, theme, seed, childName: "Byeoli", heroName: "Ruby",
            state, language: "en", i18nLookup: fakeLookup,
          });
          const parts: Array<[string, string]> = [
            ...t.say.map((s, i) => [`say[${i}]`, s] as [string, string]),
            ["question", t.questionBubble],
            ...t.choices.map((c, i) => [`choice[${i}].display`, c.display] as [string, string]),
            ...t.choices.map((c, i) => [`choice[${i}].value`, c.value] as [string, string]),
          ];
          for (const [where, s] of parts) {
            if (/[가-힣]/.test(s)) leaks.push(`${theme}.${seed}.${tag} q${q} ${where}: ${s.slice(0, 70)}`);
          }
        }
      }
    }
  }
  const uniq = [...new Set(leaks.map((l) => l.replace(/^[a-z]+\.\d\.[0AB] /, "")))];
  assert.equal(leaks.length, 0,
    `배선이 빠진 자리 ${leaks.length}건 (고유 ${uniq.length}종)\n` + uniq.slice(0, 25).join("\n"));
});

test("카드 id는 번역되지 않는다 — 저장된 답·책 조립이 이 id로 대조한다", () => {
  for (const theme of THEMES) {
    for (let q = 1; q <= 10; q++) {
      const t = renderAuthoredTurn({
        q, theme, seed: 0, childName: "Byeoli", heroName: "Ruby",
        state: {}, language: "en", i18nLookup: fakeLookup,
      });
      for (const c of t.choices) {
        assert.ok(!/^EN_/.test(c.id), `${theme} q${q} — 카드 id가 번역됐다: ${c.id}`);
        assert.ok(c.id.startsWith(theme), `${theme} q${q} — id가 원본 모양이 아니다: ${c.id}`);
      }
    }
  }
});
