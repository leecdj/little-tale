import test from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

/**
 * **요약 팝업의 언어는 플래그 뒤에 있다.**
 *
 * ## 왜 있나 (2026-09-01)
 * 편집장 «요약=A»로 요약도 책 언어를 따르게 바꿨는데, 처음엔 `bookLang`을 그대로 썼다.
 * 그러면 🔴 **`EN_CHAT`이 꺼져 있어도 요약만 영어**가 된다 — 오늘도 「챗은 한국어 · 책은 영어」인
 * 아이가 있고 그 아이의 요약은 지금 한국어다. 플래그 뒤에 있어야 할 변경이 밖으로 샌다.
 * 구현 중 자가 검토로 잡아 `resolveChatLanguage`를 통과시켰지만, **테스트가 없었다**
 * (검수 지적 — 이 브랜치의 다른 자가발견 버그는 전부 red-green을 남겼는데 이 건만 예외였다).
 *
 * ## 플래그를 어떻게 켜나
 * `resolveChatLanguage`는 인자 없이 부르면 `Deno.env`를 본다(`featureFlags.readFlag`).
 * node에는 `Deno`가 없어 기본이 **OFF**다 — 그래서 켜는 쪽만 심으면 된다.
 */

function answers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const out: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(out, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[pick] ?? t.choices[0];
    out.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return out;
}

const build = (language?: string) =>
  buildAuthoredBookOutputs({
    theme: "family", variationSeed: 0, allAnswers: answers("family", 0, 0),
    childName: "민준", heroName: "별이", ...(language ? { language } : {}),
  }).summary_ko;

type DenoLike = { env: { get(k: string): string | undefined } };
function withFlag<T>(on: boolean, fn: () => T): T {
  const g = globalThis as unknown as { Deno?: DenoLike };
  const saved = g.Deno;
  g.Deno = { env: { get: (k: string) => (on && k === "EN_CHAT" ? "on" : undefined) } };
  try { return fn(); } finally { if (saved === undefined) delete g.Deno; else g.Deno = saved; }
}

test("[요약] 플래그 OFF — 영어 책이어도 요약은 한국어다 (플래그 밖으로 새지 않는다)", () => {
  withFlag(false, () => {
    const en = build("en");
    assert.ok(/[가-힣]/.test(en), `플래그가 꺼졌는데 요약이 영어다 — "${en}"`);
    assert.equal(en, build("ko"), "플래그 OFF면 book 언어와 무관하게 같은 요약이어야 한다");
  });
});

test("[요약] 플래그 ON — 영어 책이면 요약도 영어, 이름도 음역이다", () => {
  withFlag(true, () => {
    const en = build("en");
    assert.ok(!/[가-힣]/.test(en), `요약에 한글이 남았다 — "${en}"`);
    // 🔴 한글 이름이 섞이면 영어 TTS가 그 자리에서 못 읽는다. `sub`(음역)를 쓰는 이유다.
    assert.ok(!en.includes("별이"), `이름이 한글 원본이다 — "${en}"`);
    assert.ok(en.trim().length > 0, "요약이 비었다 — 팝업이 빈 채로 뜬다");
  });
});

test("[요약] 플래그 ON이어도 한국어 책은 그대로 — 이름은 한글 원본(«Byeoli이는» 방지)", () => {
  withFlag(true, () => {
    const ko = build("ko");
    assert.ok(/[가-힣]/.test(ko), "한국어 책 요약이 한국어가 아니다");
    assert.ok(!/[A-Za-z]{3,}/.test(ko), `한국어 요약에 음역 이름이 섞였다 — "${ko}"`);
  });
});
