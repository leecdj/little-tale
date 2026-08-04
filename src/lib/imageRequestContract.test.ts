import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

/**
 * imageRequestContract.test.ts — **이미지 요청 조립이 바뀌면 깨우는 트립와이어**.
 *
 * ## 이 테스트가 존재하는 이유 (ADR-0034)
 *
 * 결제한 책의 삽화를 **서버가 끝까지 그리는** 작업(ADR-0034 2단)이 대기 중이다. 그 서버
 * 완성기는 지금 `PreviewStory.fetchPageImageOnce`가 하는 것과 **같은 요청**을
 * `generate-images`에 보내야 한다. 즉 그 시점부터 요청 조립이 **두 곳**에 존재한다.
 *
 * 한쪽만 고치면 그림 규칙이 조용히 갈린다 — 화면은 멀쩡하고 그림만 달라지므로
 * **아무도 모른다.** 그게 이 제품에서 가장 비싼 실패다(캐릭터 일관성 = 핵심 차별점).
 *
 * ## 그래서 무엇을 하나
 *
 * `generate-images`로 보내는 **요청 본문 블록**을 지문으로 잠근다. 그 블록이 바뀌는 순간
 * — 즉 이미지 프롬프트/요청 필드를 구조화하는 바로 그 커밋에서 — 이 테스트가 실패하고
 * **무엇을 함께 해야 하는지 알려준다.**
 *
 * 사람의 기억에 맡기지 않으려고 둔 장치다(편집장 요청 2026-08-04).
 *
 * ## 실패했다면 (정상적인 일이다 — 지우지 말 것)
 *
 * 1. 요청 필드를 의도적으로 바꿨다면: 아래 지문을 새 값으로 갱신한다.
 * 2. 그리고 **ADR-0034 2단이 살아 있는지 확인한다.** 서버 완성기가 이미 있다면
 *    같은 변경을 그쪽에도 적용한다. 아직 없다면 `docs/BACKLOG.md`의 해당 DEFER 항목에
 *    "요청 계약이 바뀌었다"고 적어 다음 세션이 반영하게 한다.
 */
const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'pages', 'PreviewStory.tsx'),
  'utf8',
);

/** 요청 본문 블록만 도려낸다 — 주변 코드가 바뀌어도 오탐하지 않게. */
function imageRequestBody(): string {
  const fnAt = src.indexOf('const fetchPageImageOnce');
  assert.ok(fnAt > 0, 'fetchPageImageOnce를 찾지 못했다 — 이미지 요청 경로의 이름이 바뀌었다');
  const bodyAt = src.indexOf('body: JSON.stringify({', fnAt);
  assert.ok(bodyAt > 0, 'generate-images 요청 본문을 찾지 못했다');
  // 중괄호 깊이로 블록 끝을 찾는다(정규식보다 안전 — 중첩 객체가 많다).
  const open = src.indexOf('{', bodyAt + 'body: JSON.stringify('.length);
  let depth = 0;
  let end = open;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) { end = i; break; }
    }
  }
  return src.slice(open, end + 1);
}

/** 주석·공백은 계약이 아니다 — 그것만 바뀐 커밋에서 헛되이 실패하지 않게 정규화한다. */
function normalize(block: string): string {
  return block
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\s+/g, '');
}

/**
 * 🔒 현재 계약 지문. **의도적으로 요청을 바꿨다면 이 값을 갱신하고, 위 §"실패했다면"을 따른다.**
 * 갱신할 값은 실패 메시지가 그대로 알려준다.
 */
const CONTRACT_FINGERPRINT = '1e5cfc3c60f6d326';

test('🔒 [ADR-0034 트립와이어] generate-images 요청 조립이 바뀌면 서버 완성기도 같이 바뀌어야 한다', () => {
  const actual = createHash('sha256').update(normalize(imageRequestBody())).digest('hex').slice(0, 16);
  assert.equal(
    actual,
    CONTRACT_FINGERPRINT,
    `이미지 요청 조립이 바뀌었다.\n` +
      `  새 지문: ${actual}\n` +
      `  할 일 ①이 파일의 CONTRACT_FINGERPRINT를 위 값으로 갱신\n` +
      `  할 일 ②ADR-0034 2단(서버가 결제한 책을 끝까지 그린다)에 같은 변경을 반영.\n` +
      `        서버 완성기가 아직 없다면 docs/BACKLOG.md의 해당 DEFER 항목에 적어 둘 것 —\n` +
      `        한쪽만 고치면 그림 규칙이 조용히 갈리고, 화면은 멀쩡해서 아무도 모른다.`,
  );
});

test('요청 본문에 참조 초상 필드가 살아 있다 — 빠지면 캐릭터 일관성이 무너진다(절대룰 #8)', () => {
  const body = imageRequestBody();
  for (const field of ['referenceImageUrl', 'referenceImageDataUrl', 'storyBible', 'sceneSpec']) {
    assert.ok(body.includes(field), `${field}가 요청에서 사라졌다`);
  }
});
