import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { bookBodyProseFor as bookBodyProseEn } from "./companionBookProse.en.ts";
import { goalPairForSeed, helperPairForSeed, episodeFor, paletteV2For, poolFor, solutionsForHelper } from "./companionPalette.ts";

/**
 * [번역 2026-08-31] 영어 책의 어떤 줄도 소문자로 시작하지 않는다.
 * 조력자 라벨이 관사째(«the puppy») 들어오면서 「%HELPER% tiptoed over」가 줄 첫머리에서
 * 소문자로 인쇄되던 것 — 라이브 15쪽 영어 24권 실측 뒤 엔진에서 줄 첫 글자를 세운다.
 */
const THEMES = ["family", "adventure", "friendship"] as const;
function answers(theme: string, seed: number, bi: 0 | 1) {
  const ep: any = episodeFor(theme, seed);
  const cs: any = (paletteV2For(theme) as any).challengeSets[ep?.crisisSingle?.[bi] ?? 0];
  const q = (o: any) => ({ question: "", answer: o?.value ?? o?.label ?? "", optionId: o?.id });
  return [q(poolFor(theme, "play")[0]), q(ep?.approaches?.[0]), q(goalPairForSeed(theme, seed)[bi]),
    q(helperPairForSeed(theme, seed)[1]), q(ep?.obstaclePlay?.options?.[0]), q((ep?.mids?.[bi] ?? ep?.mids?.[0])?.options?.[0]),
    { question: "", answer: "" }, q(poolFor(theme, "celebrate")[0]), q((solutionsForHelper(cs, 1) ?? cs.solutions)[0])];
}

test("영어 책 전 줄이 대문자·토큰·따옴표로 시작한다 — 조력자 라벨이 줄머리에 소문자로 서지 않는다", () => {
  let checked = 0; const bad: string[] = [];
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
    if (!bookBodyProseEn(theme, seed, bi)) continue;   // 미번역 권은 한국어 폴백이라 대상 아님
    const o: any = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers(theme, seed, bi), heroName: "Mina", language: "en" });
    for (const r of o.outline20 ?? []) for (const l of String(r.storyText ?? "").split("\n")) {
      if (!l.trim()) continue; checked++;
      if (/^[a-z]/.test(l)) bad.push(`${theme} s${seed}${bi ? "B" : "A"} p${r.page}: ${l.slice(0, 50)}`);
    }
  }
  assert.ok(checked > 500, `검사한 줄이 너무 적다: ${checked}`);
  assert.deepEqual(bad, []);
});

test("한국어 책은 손대지 않는다 — 언어판에서만 세운다", () => {
  const o: any = buildAuthoredBookOutputs({ theme: "family", variationSeed: 0, allAnswers: answers("family", 0, 0), heroName: "별이", language: "ko" });
  const text = (o.outline20 ?? []).map((r: any) => r.storyText).join("\n");
  assert.ok(/[가-힣]/.test(text) && !/[A-Z][a-z]+ /.test(text.split("\n")[0]), "한국어 첫 줄에 영어가 섞이면 안 된다");
});
