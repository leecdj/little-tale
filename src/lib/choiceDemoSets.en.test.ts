import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stripLeadingEmoji } from './choiceCardArt.ts';
import { CHOICE_DEMO_SETS } from './choiceDemoSets.ts';
import { CHOICE_DEMO_SETS_EN } from './choiceDemoSets.en.ts';

/**
 * 영어 시연 문구는 Edge 영어 챗 테이블(`companionChatI18n.ts`, 생성물)의 복사본이다 —
 * 프런트에서 그 파일을 import할 수 없어서 옮겨 적었다(choiceDemoSets.en.ts 주석).
 * 복사본은 원본이 바뀌면 조용히 낡는다. 그래서 매 테스트마다 원본과 대조한다 —
 * 한국어판(`choiceDemoSets.test.ts`)이 팔레트와 대조하는 것과 같은 규율이다.
 */
const ROOT = resolve(import.meta.dirname, '../..');
const I18N = resolve(ROOT, 'supabase/functions/_shared/prompts/companionChatI18n.ts');

/** 테이블을 `키 → 값`으로 읽는다. 줄마다 `"key": "value",` 꼴이고 값은 JSON 문자열이다. */
function readEnTable(): Map<string, string> {
  const src = readFileSync(I18N, 'utf8');
  const en = src.slice(src.indexOf('"en": {'));
  const map = new Map<string, string>();
  for (const m of en.matchAll(/^\s*"([^"]+)":\s*("(?:[^"\\]|\\.)*"),?$/gm)) {
    map.set(m[1], JSON.parse(m[2]));
  }
  return map;
}

test('영어 테이블이 실제로 파싱된다 (0건이면 아래 검사가 전부 헛돈다)', () => {
  const table = readEnTable();
  assert.ok(table.size > 1000, `영어 테이블 ${table.size}건 — 생성물이 비었거나 형식이 바뀌었다`);
});

test('영어판은 한국어판과 세트 수·option id·순서가 같다 (그림은 언어와 무관한 자산)', () => {
  assert.equal(CHOICE_DEMO_SETS_EN.length, CHOICE_DEMO_SETS.length);
  CHOICE_DEMO_SETS_EN.forEach((set, i) => {
    assert.deepEqual(
      set.options.map((o) => o.id),
      CHOICE_DEMO_SETS[i].options.map((o) => o.id),
      `세트 ${i}의 option id가 한국어판과 다르다`,
    );
  });
});

test('영어 라벨 = 원본 display에서 이모지만 뗀 값 · 결과 문장 = 원본 result 그대로', () => {
  const table = readEnTable();
  for (const set of CHOICE_DEMO_SETS_EN) {
    for (const { id, label, result } of set.options) {
      const display = table.get(`${id}.display`);
      assert.ok(display, `영어 테이블에 없는 display: ${id}`);
      // ⚠️ 정규식을 여기 다시 쓰지 말 것 — 앱이 쓰는 `stripLeadingEmoji`를 그대로 쓴다(한국어판과 같은 이유).
      assert.equal(label, stripLeadingEmoji(display!), `label이 원본 display와 다르다(${id}) — 원본 "${display}"`);
      assert.equal(result, table.get(`${id}.result`), `result가 원본과 다르다(${id})`);
    }
  }
});

test('영어 질문이 원본 테이블의 어떤 `.question` 값과 정확히 같다', () => {
  const table = readEnTable();
  const questions = new Set([...table].filter(([k]) => k.endsWith('.question')).map(([, v]) => v));
  for (const set of CHOICE_DEMO_SETS_EN) {
    assert.ok(questions.has(set.question), `영어 테이블에 없는 질문: "${set.question}"`);
  }
});

test('영어판에 한글이 없고 라벨에 이모지가 없다 (영어를 고른 아이는 영어만 본다)', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  for (const set of CHOICE_DEMO_SETS_EN) {
    const all = [set.question, ...set.options.flatMap((o) => [o.label, o.result])];
    for (const s of all) {
      assert.ok(!/[가-힣]/.test(s), `영어판에 한글이 섞였다: "${s}"`);
      assert.ok(/[A-Za-z]/.test(s), `영어가 아니다: "${s}"`);
    }
    for (const { id, label } of set.options) {
      assert.ok(!emoji.test(label), `label에 이모지가 남았다(${id}): "${label}"`);
    }
  }
});
