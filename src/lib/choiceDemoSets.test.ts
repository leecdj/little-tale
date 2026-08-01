import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { stripLeadingEmoji } from './choiceCardArt.ts';

/**
 * 랜딩 선택 시연이 **조용히 낡는 것**을 막는 계약 테스트.
 *
 * 시연 문구는 Edge 팔레트(`companionPalette.ts`)의 복사본이다 — 프런트에서 그 파일을
 * import할 수 없어서 옮겨 적었다(choiceDemoSets.ts 주석 참조). 복사본은 원본이 바뀌면
 * 아무도 모르게 낡는다: 랜딩은 "실제 제품 문장"이라고 말하는데 실제로는 아닌 상태가 된다.
 *
 * 그래서 존재를 확인하는 게 아니라 **원본과 일치하는지**를 확인한다.
 * 팔레트 문구를 고치면 이 테스트가 깨지고, 그때 랜딩 복사본도 같이 고치게 된다.
 *
 * ⚠️ 이건 프록시가 아니라 계약이다 — 깨지면 "랜딩이 거짓말 중"이라는 뜻이다.
 */

// .test.ts는 src/lib에 있고 레포 루트는 두 단계 위 — cwd에 의존하지 않게 __dirname 기준.
const ROOT = resolve(import.meta.dirname, '../..');
const PALETTE = resolve(ROOT, 'supabase/functions/_shared/prompts/companionPalette.ts');
const CARD_DIR = resolve(ROOT, 'public/assets/choice-cards');

/** choiceDemoSets.ts를 파싱 없이 텍스트로 읽어 리터럴을 뽑는다(모듈 import 없이 node:test에서 안전). */
function readDemoSets() {
  const src = readFileSync(resolve(ROOT, 'src/lib/choiceDemoSets.ts'), 'utf8');
  const body = src.slice(src.indexOf('CHOICE_DEMO_SETS'));
  const questions = [...body.matchAll(/question:\s*'([^']+)'/g)].map((m) => m[1]);
  const options = [...body.matchAll(/\{\s*id:\s*'([^']+)',\s*label:\s*'([^']+)',\s*result:\s*'([^']+)'\s*\}/g)]
    .map((m) => ({ id: m[1], label: m[2], result: m[3] }));
  return { questions, options };
}

test('시연 데이터가 실제로 파싱된다 (정규식이 조용히 0건을 반환하면 아래 검사가 전부 헛돈다)', () => {
  const { questions, options } = readDemoSets();
  assert.ok(questions.length >= 3, `question ${questions.length}건 — 3건 이상이어야 한다`);
  assert.equal(options.length, questions.length * 2, '세트마다 선택지가 정확히 2개여야 한다');
});

test('시연 질문이 팔레트 원본에 그대로 있다', () => {
  const palette = readFileSync(PALETTE, 'utf8');
  for (const q of readDemoSets().questions) {
    assert.ok(palette.includes(q), `팔레트에 없는 질문: "${q}" — 원본이 바뀌었으면 choiceDemoSets.ts도 갱신할 것`);
  }
});

test('시연 결과 문장이 팔레트 원본에 그대로 있다', () => {
  const palette = readFileSync(PALETTE, 'utf8');
  for (const { id, result } of readDemoSets().options) {
    assert.ok(palette.includes(result), `팔레트에 없는 result(${id}): "${result}"`);
  }
});

test('시연 option id가 팔레트에 실재한다', () => {
  const palette = readFileSync(PALETTE, 'utf8');
  for (const { id } of readDemoSets().options) {
    assert.ok(palette.includes(`"${id}"`), `팔레트에 없는 option id: ${id}`);
  }
});

test('시연 카드 그림 파일이 실제로 있다 (없으면 랜딩에 깨진 이미지가 뜬다)', () => {
  for (const { id } of readDemoSets().options) {
    assert.ok(existsSync(resolve(CARD_DIR, `${id}.webp`)), `카드 그림 없음: ${id}.webp`);
  }
});

test('라벨에 이모지가 없다 (DESIGN.md §9 — 팔레트 display에서 떼어 온 값이라 흘러들기 쉽다)', () => {
  // 팔레트 원문은 "🏃 후다닥 달려가자!"처럼 이모지로 시작한다. 복사할 때 떼야 한다.
  const emoji = /\p{Extended_Pictographic}/u;
  for (const { id, label } of readDemoSets().options) {
    assert.ok(!emoji.test(label), `label에 이모지가 남았다(${id}): "${label}"`);
  }
});

test('라벨도 팔레트 display와 일치한다 (이모지만 뗀 형태)', () => {
  // 이 검사가 없으면 label만 드리프트를 못 잡는다 — 랜딩은 "실제 제품 문장"이라고
  // 말하는데 label만 원본과 다른 상태가 생긴다(2026-07-31 검수 지적).
  // ⚠️ 정규식을 여기 다시 쓰지 말 것 — 앱이 쓰는 `stripLeadingEmoji`를 **그대로 import**한다.
  //    한때 정규식을 재현해 뒀다가 검수에서 지적받았다: 이 파일의 존재 이유가
  //    "복사본은 조용히 낡는다"인데 그 안에 새 복사본을 만든 꼴이었다.
  const palette = readFileSync(PALETTE, 'utf8');
  const strip = stripLeadingEmoji;
  for (const { id, label } of readDemoSets().options) {
    // 팔레트에서 이 id의 display를 찾는다.
    // ⚠️ `id` 바로 뒤에 `display`가 온다고 가정하지 않는다 — 팔레트는 항목마다 필드 순서가
    //    다르다(`nature.ep3.obstacle.a`는 사이에 `bookFrag`가 있다). 그래서 **그 객체 안**
    //    (다음 `}` 전까지)에서 display를 찾는다. 종전 정규식은 순서를 전제해, 데이터가
    //    맞는데도 "팔레트에서 못 찾음"으로 실패했다(2026-08-01).
    const at = palette.indexOf(`id: "${id}"`);
    const objEnd = at >= 0 ? palette.indexOf('}', at) : -1;
    const m = at >= 0 ? palette.slice(at, objEnd).match(/display:\s*"([^"]+)"/) : null;
    assert.ok(m, `팔레트에서 display를 못 찾음: ${id}`);
    assert.equal(
      label,
      strip(m![1]),
      `label이 팔레트 display와 다르다(${id}) — 원본 "${m![1]}"`,
    );
  }
});
