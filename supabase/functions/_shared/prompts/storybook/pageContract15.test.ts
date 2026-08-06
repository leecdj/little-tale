import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStorybookSystemPrompt } from "../storybook.ts";
import { buildStoryBible, buildPersonalityGuide } from "../core.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";

// [감사 P0 · 검수 2라운드 2026-08-06] 15장 전환에서 "형제 소스 중 하나만 고침" 실수가
// 두 라운드 연속 재발했다(작가 프롬프트에 20장 지시와 15장 스키마가 공존). 이 테스트는
// 특정 파일이 아니라 **합성된 프롬프트 전문**을 검사한다 — 어느 블록이 구 페이지 표현을
// 다시 들여와도 여기서 붉어진다.
const LEGACY = /pp\.1[4-9]|pages 1[5-9]|18-20|14-17|15-17|20\s*페이지|20-page|EXACTLY 20|Page 20|\(1-20\)/;

const character = {
  name: "별이",
  personality: "용감하고 다정함",
  traits: ["호기심"],
  ability: "빛을 모으는 손",
} as never;

test("작가 프롬프트(전체 책): 구 20장 페이지 표현 0건 + 15장 명시", () => {
  const p = buildStorybookSystemPrompt({
    character, level: "sprout", theme: "adventure", language: "ko",
    finalTitle: "별이의 모험", storyGenV2: true,
    storyBible: buildStoryBible(character as never, "sprout", "adventure"),
  } as never);
  const hit = p.match(LEGACY);
  assert.equal(hit, null, `구 페이지 표현 잔존: "${hit?.[0]}" 주변: …${p.slice(Math.max(0, (hit?.index ?? 0) - 60), (hit?.index ?? 0) + 60)}…`);
  assert.ok(p.includes(`EXACTLY ${STORYBOOK_PAGE_COUNT}`), "쪽수 명시 누락");
});

test("작가 프롬프트(범위 배치): 구 20장 페이지 표현 0건", () => {
  const p = buildStorybookSystemPrompt({
    character, level: "sprout", theme: "friendship", language: "ko",
    finalTitle: "별이와 친구", pageRange: { start: 3, end: STORYBOOK_PAGE_COUNT },
    priorPages: [{ pageNumber: 1, storyText: "첫 장이에요." }, { pageNumber: 2, storyText: "둘째 장이에요." }],
  } as never);
  const hit = p.match(LEGACY);
  assert.equal(hit, null, `구 페이지 표현 잔존: "${hit?.[0]}"`);
});

test("성격 가이드·스토리 바이블: climax 지시가 15장 앵커 밴드(pp.10-12) 단일", () => {
  const guide = buildPersonalityGuide(character as never);
  assert.equal(guide.match(LEGACY), null, "personalityGuide에 구 표현");
  const bible = buildStoryBible(character as never, "sprout", "adventure");
  const arc = JSON.stringify(bible.characterAnchor.abilityArc ?? {});
  assert.equal(arc.match(LEGACY), null, "abilityArc에 구 표현");
  assert.match(arc, /pp\.10-12/);
});
