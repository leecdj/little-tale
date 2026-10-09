import { test } from "node:test";
import assert from "node:assert/strict";
import { quickBookAnswers, QUICK_BOOK_TURNS } from "./quickBookAnswers.ts";
import { buildAuthoredBookOutputs } from "./prompts/companionBook.ts";
import { STORYBOOK_PAGE_COUNT } from "./storyPageCount.ts";

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];

test("모든 테마·시드에서 10턴 전부 카드 id가 있는 답을 만든다", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) {
    const a = quickBookAnswers({ theme, seed, childName: "서아", heroName: "서아" });
    assert.equal(a.length, QUICK_BOOK_TURNS, `${theme}/${seed}`);
    for (const qa of a) assert.ok(qa.optionId && qa.answer && qa.question, `${theme}/${seed} 빈 답`);
  }
});

test("결정론 — 같은 입력이면 같은 답(결제 뒤 재유도 체크섬의 전제)", () => {
  const x = quickBookAnswers({ theme: "magic", seed: 2, childName: "서아", heroName: "서아" });
  const y = quickBookAnswers({ theme: "magic", seed: 2, childName: "서아", heroName: "서아" });
  assert.deepEqual(x, y);
});

test("답으로 책이 끝까지 조립된다 — 쪽 수 계약·남은 슬롯 토큰 0", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) {
    const book = buildAuthoredBookOutputs({
      theme, variationSeed: seed, allAnswers: quickBookAnswers({ theme, seed, childName: "서아", heroName: "서아" }),
      childName: "서아", heroName: "서아", language: "ko",
    });
    const rows = book.outline20 as Array<{ storyText?: string }>;
    assert.equal(rows.length, STORYBOOK_PAGE_COUNT, `${theme}/${seed}`);
    for (const r of rows) {
      assert.ok(!/%[A-Z0-9_]+%|\{주인공[^}]*\}|\{이름[^}]*\}/.test(r.storyText ?? ""), `${theme}/${seed} 슬롯이 남았다: ${r.storyText}`);
    }
  }
});

import { rederiveAuthoredPages, freePagesMatch, stripPaidStoryText } from "./paywallText.ts";
import { FREE_PREVIEW_PAGES } from "./paymentGate.ts";

test("🔴 결제 뒤 재유도와 무료 구간이 한 글자도 안 다르다 — 어긋나면 서버가 LLM 폴백(다른 책)으로 떨어진다", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) {
    const answers = quickBookAnswers({ theme, seed, childName: "서아", heroName: "서아" });
    // 요약(chat-summary-titles quick)이 만드는 무료 구간 — 책 화면이 DB에 백업하는 본문
    const summary = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName: "서아", heroName: "서아", language: "ko" });
    const { outline } = stripPaidStoryText(summary.outline20);
    const dbPages = (outline as Array<{ page: number; storyText?: string }>)
      .filter((r) => r.page <= FREE_PREVIEW_PAGES)
      .map((r) => ({ pageNumber: r.page, content: r.storyText ?? "" }));
    // 결제 뒤 서버 재유도(DB의 answers·variation_seed·character_data로)
    const rederived = rederiveAuthoredPages(
      { theme, variation_seed: seed, answers, character_data: { name: "서아" }, language: "ko" },
      { start: 1, end: FREE_PREVIEW_PAGES },
    );
    assert.ok(rederived, `${theme}/${seed} 재유도 불가`);
    const m = freePagesMatch(dbPages, rederived!);
    assert.equal(m.ok, true, `${theme}/${seed} 무료 구간 불일치`);
    assert.equal(m.comparedCount, FREE_PREVIEW_PAGES);
  }
});
