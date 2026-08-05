import { test } from "node:test";
import assert from "node:assert/strict";
import { appendixStoryTtsBody, appendixTtsBody, appendixAudioTexts } from "./appendixAudio.ts";
import { allWordEntries, distinctiveWordsFor, universalWords } from "./wordDictionary.ts";

test("TTS 본문은 kind=question·persona=child — 전역 캐시(q9/) 조건이다", () => {
  const b = appendixTtsBody("졸졸졸");
  assert.equal(b.kind, "question");
  assert.equal(b.persona, "child");
  assert.equal(b.text, "졸졸졸");
});

test("아이 이름을 담지 않는다 — 담으면 storyId 폴더로 떨어져 전역 캐시가 깨진다", () => {
  const b = appendixTtsBody("졸졸졸");
  assert.ok(!("childName" in b));
});

// ── 책 문장 바디(슬롯 1 문장 듣기 · 2026-08-06) ──
test("책 문장 바디 — 진짜 스토리 id와 childName을 담는다(P0-4: 이름 문장은 스토리 스코프로)", () => {
  const b = appendixStoryTtsBody("코코는 까르르 웃었지요.", "story-1", "지우");
  assert.equal(b.storyId, "story-1");
  assert.equal(b.childName, "지우");
  assert.equal(b.kind, "question");
  assert.equal(b.persona, "child");
});

test("childName이 비면 필드 자체를 뺀다 — 빈 문자열을 이름 판정에 흘리지 않는다", () => {
  assert.ok(!("childName" in appendixStoryTtsBody("문장.", "story-1", "")));
  assert.ok(!("childName" in appendixStoryTtsBody("문장.", "story-1", "  ")));
  assert.ok(!("childName" in appendixStoryTtsBody("문장.", "story-1", null)));
});

test("굽는 텍스트 = 낱말 + 뜻풀이 두 벌", () => {
  const words = distinctiveWordsFor("nature", "시냇가");
  const texts = appendixAudioTexts(words);
  assert.equal(texts.length, words.length * 2);
  assert.ok(texts.includes(words[0].word));
  assert.ok(texts.includes(words[0].gloss));
});

test("중복 텍스트는 한 번만 굽는다 — 크레딧이 실제 돈이다", () => {
  const w = distinctiveWordsFor("nature", "시냇가")[0];
  assert.equal(appendixAudioTexts([w, w]).length, 2);
});

test("씨딩 대상 = 표제어 × 2(낱말+뜻풀이). 테마가 늘어도 이 관계는 불변", () => {
  const all = [...allWordEntries()];
  const texts = appendixAudioTexts(all);
  // 낱말·뜻풀이가 겹치지 않으므로 표제어의 정확히 2배여야 한다.
  assert.equal(texts.length, all.length * 2, `표제어 ${all.length} → 텍스트 ${texts.length}`);
});

test("테마당 씨딩 크레딧이 예산 안이다 — 1글자 = 1크레딧(실제 돈)", () => {
  const perTheme = appendixAudioTexts([
    ...distinctiveWordsFor("nature", "시냇가"), ...distinctiveWordsFor("nature", "꽃밭"),
    ...distinctiveWordsFor("nature", "큰 나무"), ...distinctiveWordsFor("nature", "단풍 언덕"),
    ...universalWords(),
  ]);
  const chars = perTheme.reduce((a, t) => a + t.length, 0);
  assert.ok(chars < 3000, `크레딧 ${chars}자 — 예산(3000) 초과`);
});
