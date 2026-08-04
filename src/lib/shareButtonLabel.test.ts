import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { shareButtonLabel, canNativeShare } from './shareButtonLabel.ts';

test('🔴 폰(공유 시트 있음)은 링크가 이미 있어도 "책 공유" — 옛 규칙이 여기서 거짓말을 했다', () => {
  assert.equal(shareButtonLabel({ nativeShare: true, isSharing: false }), '책 공유');
});

test('데스크톱(공유 시트 없음)은 "링크 복사" — 실제로 일어나는 일이 그것이다', () => {
  assert.equal(shareButtonLabel({ nativeShare: false, isSharing: false }), '링크 복사');
});

test('만드는 중이면 진행 표시가 이긴다', () => {
  assert.equal(shareButtonLabel({ nativeShare: true, isSharing: true }), '만드는 중…');
  assert.equal(shareButtonLabel({ nativeShare: false, isSharing: true }), '만드는 중…');
});

test('canNativeShare: share가 함수일 때만 true (없음·비함수·null 전부 false)', () => {
  assert.equal(canNativeShare({ share: () => undefined }), true);
  assert.equal(canNativeShare({}), false);
  assert.equal(canNativeShare({ share: 'yes' as unknown }), false);
  assert.equal(canNativeShare(null), false);
});

// ── 배선 잠금 ────────────────────────────────────────────────────────────────
const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');

test('🔴 [배선] 공유 버튼이 activeShareUrl로 라벨을 정하지 않는다', () => {
  const preview = codeOnly(readFileSync(join(srcDir, 'pages', 'PreviewStory.tsx'), 'utf8'));
  assert.ok(
    preview.includes('shareButtonLabel({ nativeShare: hasNativeShare, isSharing })'),
    '라벨 판정이 배선되지 않았다',
  );
  assert.ok(
    !/activeShareUrl \? "링크 복사"/.test(preview),
    '옛 규칙이 남아 있다 — 폰에서 공유 시트가 열리는데 버튼은 "링크 복사"라고 말한다',
  );
});

test('🔴 [배선] 공유 페이지가 앞 엔드페이퍼에 편지를 편다', () => {
  const shared = codeOnly(readFileSync(join(srcDir, 'pages', 'SharedStory.tsx'), 'utf8'));
  assert.match(
    shared,
    /<LetterPage key="front-letter" theme=\{book\.theme \?\? undefined\} authorName=\{author\} \/>/,
    '공유 페이지에 편지가 없다 — 링크로 받은 사람만 편지를 못 본다',
  );
  assert.ok(
    !/\[<BlankPage key="front-blank" \/>\]/.test(shared),
    '앞 엔드페이퍼가 여전히 빈 종이다',
  );
});
