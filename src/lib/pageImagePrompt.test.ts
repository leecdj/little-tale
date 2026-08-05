import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { resolvePageImagePrompt } from './pageImagePrompt.ts';

// ── 지시문 해석 ──────────────────────────────────────────────────────────────

test('지시문이 있으면 그대로 쓴다', () => {
  assert.equal(
    resolvePageImagePrompt({ imagePrompt: '별이가 언덕에 선다', content: '본문' }),
    '별이가 언덕에 선다',
  );
});

test('🔴 지시문이 null이면 본문으로 폴백한다 — 없으면 그 페이지는 영구히 안 그려진다', () => {
  assert.equal(resolvePageImagePrompt({ imagePrompt: null, content: '별이는 언덕을 올랐어요.' }), '별이는 언덕을 올랐어요.');
  assert.equal(resolvePageImagePrompt({ content: '별이는 언덕을 올랐어요.' }), '별이는 언덕을 올랐어요.');
});

test('공백뿐인 지시문도 없는 것으로 본다 (빈 프롬프트로 생성 요청 금지)', () => {
  assert.equal(resolvePageImagePrompt({ imagePrompt: '   ', content: '본문이 있다' }), '본문이 있다');
});

test('앞뒤 공백은 잘라서 돌려준다', () => {
  assert.equal(resolvePageImagePrompt({ imagePrompt: '  장면  ' }), '장면');
  assert.equal(resolvePageImagePrompt({ content: '  본문  ' }), '본문');
});

test('🔴 지시문도 본문도 없으면 undefined — 이 페이지엔 재시도 버튼을 띄우면 안 된다', () => {
  assert.equal(resolvePageImagePrompt({ imagePrompt: null, content: '' }), undefined);
  assert.equal(resolvePageImagePrompt({}), undefined);
  assert.equal(resolvePageImagePrompt(null), undefined);
  assert.equal(resolvePageImagePrompt(undefined), undefined);
});

test('문자열이 아닌 값은 없는 것으로 본다 (DB JSONB는 무엇이든 들어올 수 있다)', () => {
  assert.equal(
    resolvePageImagePrompt({ imagePrompt: 123 as unknown as string, content: '본문' }),
    '본문',
  );
  assert.equal(resolvePageImagePrompt({ content: {} as unknown as string }), undefined);
});

// ── 배선 잠금 ────────────────────────────────────────────────────────────────
/**
 * 순수 함수만으로는 "실제로 연결됐는가"를 못 지킨다. 이 결함의 본체가 바로
 * **판정은 있는데 소비부가 옛 규칙을 쓰던 것**이었으므로 배선을 잠근다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
const preview = codeOnly(readFileSync(join(srcDir, 'pages', 'PreviewStory.tsx'), 'utf8'));

test('🔴 [배선] DB 로드가 지시문 폴백을 거친다', () => {
  assert.ok(
    !/imagePrompt: p\.imagePrompt \|\| undefined/.test(preview),
    '옛 규칙(p.imagePrompt || undefined)이 남아 있다 — 지시문 null 페이지가 다시 영구 미완이 된다',
  );
  // [대기 ≠ 실패 2026-08-06] 매핑이 대기 플래그도 같은 지시문으로 계산하면서 변수 경유
  // (`const imagePrompt = resolvePageImagePrompt(p)`)로 바뀌었다 — 계약은 "폴백을 거친다"이므로
  // 형태와 무관하게 호출 자체를 본다. 옛 규칙 회귀는 위 첫 단언이 계속 잡는다.
  const resolveCalls = (preview.match(/resolvePageImagePrompt\(p\)/g) ?? []).length;
  assert.ok(
    resolveCalls >= 2,
    `DB/세션 사본 두 매핑이 resolvePageImagePrompt를 거쳐야 한다 (발견 ${resolveCalls}곳)`,
  );
});

test('🔴 [죽은 버튼] 그릴 수단이 없으면 재시도 버튼을 아예 넘기지 않는다', () => {
  assert.ok(
    !/onRetry=\{\(\) => retryPageImage\(/.test(preview),
    '무조건 onRetry를 넘긴다 — 지시문 없는 페이지에서 눌러도 반응 없는 죽은 버튼이 된다',
  );
  assert.match(
    preview,
    /onRetry=\{page\.imagePrompt \? \(\) => retryPageImage\(page\.number, page\.imagePrompt\) : undefined\}/,
    '재시도 버튼이 조건부로 렌더되지 않는다',
  );
});
