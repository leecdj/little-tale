import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";

/**
 * enProseSlots.test.ts — **번역본이 아이의 선택 자리를 잃지 않았는가.**
 *
 * ## 왜 생겼나 (2026-08-31, 실제 사고)
 * 챗 저작 중 「댕댕이 → the puppy」를 책 산문에도 적용하면서 LLM에 한 쪽을 통째로 넘겼더니,
 * 이름만 바꾸는 대신 **문단을 다시 써 버렸다**:
 *   · `%PLAY_ACT%`·`%APPROACH_ACT%` **슬롯 토큰이 삭제**됐다 — 아이가 고른 행동이 책에서 사라진다
 *   · 줄바꿈 63 → 28 — 그림책 행 구조가 뭉개졌다
 *
 * 🔴 그런데 `npm run verify` 6,091건이 **전부 통과했다.** 토큰 «어휘»를 보는 가드
 * (`choiceSlotCoverage.test.ts`)는 있었지만, «그 책에 있어야 할 토큰이 아직 있는가»를
 * 보는 자는 없었다. 아이가 공동 저자라는 이 제품의 핵심이 조용히 죽을 수 있었다.
 *
 * 그래서 **한국어 원본과 슬롯을 대조**한다. 번역은 낱말을 바꾸는 일이지 자리를 없애는 일이 아니다.
 */
const KO_DIR = "docs/content/book-prose-candidates";
const EN_DIR = "docs/content/book-prose-candidates/en";

/**
 * 슬롯 이름을 언어 사이에서 비교할 수 있게 정규화한다.
 * 🔴 한국어는 조사 결합형을 쓴다 — `%HELPER_가%`·`%HELPER_와%`. 영어는 조사가 없어 `%HELPER%`다.
 *    정규화 없이 대조하면 «영어에만 있는 슬롯»으로 잘못 잡힌다(초판 가드가 그랬다).
 */
const slotsOf = (s: string): string[] =>
  [...(s.match(/%[A-Z0-9_가-힣]+%/g) ?? [])]
    .map((t) => t.replace(/^%HELPER[_A-Z가-힣]*%$/, "%HELPER%"))
    .sort();

test("영어 산문은 한국어와 **같은 슬롯 토큰**을 갖는다 (아이의 선택이 꽂히는 자리)", () => {
  if (!existsSync(EN_DIR)) return;
  const bad: string[] = [];
  for (const file of readdirSync(EN_DIR).filter((f) => f.endsWith(".json"))) {
    const koPath = `${KO_DIR}/${file}`;
    if (!existsSync(koPath)) continue;
    const ko = JSON.parse(readFileSync(koPath, "utf8")) as { pages: string[] };
    const en = JSON.parse(readFileSync(`${EN_DIR}/${file}`, "utf8")) as { pages: string[] };
    const koSlots = slotsOf(ko.pages.join("\n"));
    const enSlots = slotsOf(en.pages.join("\n"));
    const missing = koSlots.filter((t) => !enSlots.includes(t));
    // «영어에만 있는 슬롯»은 안 본다 — 조사 결합형 정규화로도 안 맞는 정당한 차이가 있을 수 있고,
    // 이 가드가 막으려는 사고는 **번역이 자리를 없애는 것**이다.
    if (missing.length) bad.push(`${file} — 사라진 슬롯: ${[...new Set(missing)].join(", ")}`);
  }
  assert.equal(bad.length, 0, `번역본이 슬롯을 잃었다\n  ${bad.join("\n  ")}`);
});

test("영어 산문의 **행 수**가 한국어와 크게 어긋나지 않는다 (그림책 행 구조)", () => {
  if (!existsSync(EN_DIR)) return;
  const bad: string[] = [];
  for (const file of readdirSync(EN_DIR).filter((f) => f.endsWith(".json"))) {
    const koPath = `${KO_DIR}/${file}`;
    if (!existsSync(koPath)) continue;
    const ko = JSON.parse(readFileSync(koPath, "utf8")) as { pages: string[] };
    const en = JSON.parse(readFileSync(`${EN_DIR}/${file}`, "utf8")) as { pages: string[] };
    ko.pages.forEach((p, i) => {
      const e = en.pages[i];
      if (typeof e !== "string" || !e.trim()) return;         // 미번역 쪽은 넘어간다
      const koLines = p.split("\n").filter((x) => x.trim()).length;
      const enLines = e.split("\n").filter((x) => x.trim()).length;
      // 한 줄로 뭉개진 것을 잡는 게 목적이라 관대하게 — 한국어의 절반 미만이면 실패
      if (koLines >= 3 && enLines * 2 < koLines) {
        bad.push(`${file} ${i + 1}쪽 — 한국어 ${koLines}행 → 영어 ${enLines}행 (뭉개졌다)`);
      }
    });
  }
  assert.equal(bad.length, 0, `그림책 행 구조가 무너졌다\n  ${bad.join("\n  ")}`);
});
