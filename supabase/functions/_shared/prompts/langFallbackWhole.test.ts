import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { bookBodyProseFor as bookBodyProseEn } from "./companionBookProse.en.ts";
import { goalPairForSeed, helperPairForSeed, episodeFor, paletteV2For, poolFor, solutionsForHelper } from "./companionPalette.ts";

/**
 * [언어 폴백 2026-09-01] **전부거나 전무다.**
 * 그 언어 산문이 없으면 조각(bookI18n)도 그 언어를 쓰지 않는다 — 안 그러면 한 쪽에 두 언어가 섞인다.
 * 팔레트 i18n을 세 테마에 먼저 넣자마자 이 상태가 실재했고, 파이프라인 게이트가 «반쪽»으로 잡았다.
 */
function answers(theme: string, seed: number, bi: 0 | 1) {
  const ep: any = episodeFor(theme, seed);
  const cs: any = (paletteV2For(theme) as any).challengeSets[ep?.crisisSingle?.[bi] ?? 0];
  const q = (o: any) => ({ question: "", answer: o?.value ?? o?.label ?? "", optionId: o?.id });
  return [q(poolFor(theme, "play")[0]), q(ep?.approaches?.[0]), q(goalPairForSeed(theme, seed)[bi]),
    q(helperPairForSeed(theme, seed)[0]), q(ep?.obstaclePlay?.options?.[0]),
    q((ep?.mids?.[bi] ?? ep?.mids?.[0])?.options?.[0]), { question: "", answer: "" },
    q(poolFor(theme, "celebrate")[0]), q((solutionsForHelper(cs, 0) ?? cs.solutions)[0])];
}
const hasHangul = (s: string) => /[가-힣]/.test(s);
const hasLatinWord = (s: string) => /\b[A-Za-z]{3,}\b/.test(s);

test("그 언어 산문이 없는 권은 카드 조각도 한국어로 — 한 쪽에 두 언어가 섞이지 않는다", () => {
  const mixed: string[] = [];
  for (const theme of ["growth", "magic", "nature", "family", "adventure", "friendship"]) {
    for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
      const translated = !!bookBodyProseEn(theme, seed, bi);
      const o: any = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers(theme, seed, bi), heroName: "별이", language: "en" });
      for (const r of o.outline20 ?? []) {
        const t = String(r.storyText ?? "");
        if (!t.trim()) continue;
        // 미번역 권은 전부 한국어여야 한다 — 영어 낱말이 섞이면 조각만 옮겨진 «반쪽»이다.
        if (!translated && hasHangul(t) && hasLatinWord(t.replace(/[A-Za-z]*\d/g, ""))) {
          mixed.push(`${theme} s${seed}${bi ? "B" : "A"} p${r.page}: ${t.split("\n").find((l: string) => /\b[A-Za-z]{3,}\b/.test(l))?.slice(0, 60)}`);
        }
      }
    }
  }
  assert.deepEqual(mixed.slice(0, 5), [], `미번역 권에 영어가 섞였다 (${mixed.length}건)`);
});

test("번역된 권은 그대로 그 언어로 나온다 — 폴백 규칙이 정상 경로를 막지 않는다", () => {
  const o: any = buildAuthoredBookOutputs({ theme: "family", variationSeed: 0, allAnswers: answers("family", 0, 0), heroName: "Mina", language: "en" });
  const text = (o.outline20 ?? []).map((r: any) => r.storyText).join("\n");
  assert.ok(hasLatinWord(text) && !hasHangul(text), "가족 s0A는 영어로 나와야 한다");
});
