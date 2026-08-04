import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeCastPortrait, readCastPortrait, readCastPortraits } from './castPortraits.ts';

const HTTPS = 'https://x.supabase.co/storage/v1/object/public/character-portraits/a/b.webp';
const HELPER = { ref: 'helper' as const, name: '다람쥐', imageUrl: HTTPS, appearance: { hair: 'brown' } };

test('조연을 bible에 합친다 — 다른 키는 그대로 둔다', () => {
  const bible = { visualAnchor: { appearance: '흰 고양이' }, characterName: '별이' };
  const next = mergeCastPortrait(bible, HELPER)!;
  assert.deepEqual(next.visualAnchor, bible.visualAnchor, '앵커가 바뀌었다 — 캐릭터 일관성의 원천이다');
  assert.equal(next.characterName, '별이');
  assert.deepEqual(readCastPortrait(next, 'helper'), HELPER);
});

test('같은 역할은 덮어쓴다 — 한 책에 helper는 하나다', () => {
  const once = mergeCastPortrait(null, HELPER)!;
  const other = { ...HELPER, name: '토끼', imageUrl: HTTPS.replace('b.webp', 'c.webp') };
  const twice = mergeCastPortrait(once, other)!;
  assert.equal(readCastPortraits(twice).length, 1);
  assert.equal(readCastPortrait(twice, 'helper')?.name, '토끼');
});

test('helper와 helpee는 공존한다', () => {
  const a = mergeCastPortrait(null, HELPER)!;
  const b = mergeCastPortrait(a, { ref: 'helpee', name: '아기새', imageUrl: HTTPS })!;
  assert.equal(readCastPortraits(b).length, 2);
  assert.equal(readCastPortrait(b, 'helpee')?.name, '아기새');
});

test('🔴 data URL은 저장하지 않는다 — row 비대 + 서버가 다시 못 읽는다', () => {
  assert.equal(mergeCastPortrait(null, { ...HELPER, imageUrl: 'data:image/png;base64,AAA' }), null);
  assert.equal(mergeCastPortrait(null, { ...HELPER, imageUrl: 'http://insecure/x.png' }), null);
  assert.equal(mergeCastPortrait(null, { ...HELPER, imageUrl: '' }), null);
});

test('🔴 값이 그대로면 null — 재진입마다 같은 write가 나가지 않는다', () => {
  const once = mergeCastPortrait(null, HELPER)!;
  assert.equal(mergeCastPortrait(once, HELPER), null);
});

test('이름이 없으면 저장하지 않는다 (등장 판정이 이름을 쓴다)', () => {
  assert.equal(mergeCastPortrait(null, { ...HELPER, name: '   ' }), null);
});

test('읽기는 절대 던지지 않는다 — 깨진 형태는 빈 목록', () => {
  assert.deepEqual(readCastPortraits(null), []);
  assert.deepEqual(readCastPortraits({}), []);
  assert.deepEqual(readCastPortraits({ cast: 'nope' as unknown }), []);
  assert.deepEqual(readCastPortraits({ cast: [null, 3, { ref: 'nope' }] as unknown[] }), []);
  assert.equal(readCastPortrait(undefined, 'helper'), null);
});

test('appearance가 없어도 저장된다 (Vision 실패는 초상 자체를 막지 않는다)', () => {
  const next = mergeCastPortrait(null, { ref: 'helpee', name: '아기새', imageUrl: HTTPS })!;
  const got = readCastPortrait(next, 'helpee')!;
  assert.equal(got.imageUrl, HTTPS);
  assert.equal('appearance' in got, false);
});

// ── 배선 잠금 ────────────────────────────────────────────────────────────────
/**
 * 순수 판정만으로는 "실제로 저장·복원되는가"를 못 지킨다. 이 결함의 본체가 바로
 * **만들어 놓고 안 남기던 것**이라 배선을 잠근다.
 */
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const preview = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'pages', 'PreviewStory.tsx'),
  'utf8',
)
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

test('🔴 [배선] 조연 초상이 도착하면 책에 남긴다 (helper·helpee 둘 다)', () => {
  assert.match(
    preview,
    /helperPortraitRef\.current\.then\(\(p\) => persistCastPortrait\("helper"/,
    'helper 초상이 저장되지 않는다 — 세션이 끝나면 사라져 다음 열람이 참조 없이 그린다',
  );
  assert.match(
    preview,
    /helpeePortraitRef\.current\.then\(\(p\) => persistCastPortrait\("helpee"/,
    'helpee 초상이 저장되지 않는다',
  );
});

test('🔴 [배선] 재열람이 저장된 조연 초상을 되살린다', () => {
  assert.match(
    preview,
    /seedCastPortraitsFromBible\(data\.story_bible/,
    'DB 로드가 조연 초상을 복원하지 않는다 — self-heal이 참조 없이 그려 얼굴이 바뀐다',
  );
});
