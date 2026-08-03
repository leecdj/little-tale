import { test } from "node:test";
import assert from "node:assert/strict";
import { appendixTtsBody, appendixAudioTexts } from "./appendixAudio.ts";
import { distinctiveWordsFor, universalWords } from "./wordDictionary.ts";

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

test("nature 전체 씨딩 대상이 크레딧 예산 안이다 — 낱말 60 + 뜻풀이 60", () => {
  const all = [
    ...distinctiveWordsFor("nature", "시냇가"), ...distinctiveWordsFor("nature", "꽃밭"),
    ...distinctiveWordsFor("nature", "큰 나무"), ...distinctiveWordsFor("nature", "단풍 언덕"),
    ...universalWords(),
  ];
  const texts = appendixAudioTexts(all);
  assert.equal(texts.length, 120);
  const chars = texts.reduce((a, t) => a + t.length, 0);
  assert.ok(chars < 3000, `크레딧 ${chars}자 — 예산(3000) 초과`);
});
