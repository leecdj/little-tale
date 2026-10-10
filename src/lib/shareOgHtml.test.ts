import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
// ⚠️ **api 파일에서 직접** import한다 — 로직이 그 안에 있어야 배포에 딸려 간다
//    (src/lib로 빼면 Vercel이 트랜스파일만 해서 런타임 500. 2026-08-04 실사고).
import { injectShareOg, escapeAttr } from '../../api/share-og.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
/** 실제 배포되는 껍데기로 검증한다 — 손으로 만든 픽스처는 태그 형태가 달라져도 통과한다. */
const SHELL = readFileSync(join(root, 'index.html'), 'utf8');

const META = {
  title: '우와! 별빛 궁전',
  coverImageUrl: 'https://your-project-ref.supabase.co/storage/v1/object/public/story-images/u/s/cover.webp',
  shareUrl: 'https://littletale.co.kr/s/abc123',
};

test('🔴 제목·표지·주소가 실제 껍데기에 주입된다 (카드가 그 책이 된다)', () => {
  const out = injectShareOg(SHELL, META);
  assert.match(out, /<meta property="og:title" content="우와! 별빛 궁전 — Little Tale"/);
  assert.match(out, /<meta property="og:image" content="https:\/\/your-project-ref[^"]*cover\.webp"/);
  assert.match(out, /<meta property="og:url" content="https:\/\/littletale\.co\.kr\/s\/abc123"/);
  assert.match(out, /<title>우와! 별빛 궁전 — Little Tale<\/title>/);
  assert.match(out, /<meta name="twitter:image" content="https:\/\/[^"]*cover\.webp"/);
});

test('🔴 홈 기본값이 남지 않는다 — 남으면 받는 사람이 여전히 홈페이지 카드를 본다', () => {
  const out = injectShareOg(SHELL, META);
  assert.doesNotMatch(out, /og:title" content="Little Tale — 아이가 만든 동화로/);
  assert.doesNotMatch(out, /og:image" content="https:\/\/littletale\.co\.kr\/og-image\.jpg(\?v=\d+)?"/);
  assert.doesNotMatch(out, /og:url" content="https:\/\/littletale\.co\.kr\/"/);
});

test('🔴 스크립트·스타일은 손대지 않는다 — 사람이 열면 앱이 그대로 떠야 한다', () => {
  const out = injectShareOg(SHELL, META);
  const scripts = (s: string) => s.match(/<script[\s\S]*?<\/script>|<script[^>]*\/?>/gi) ?? [];
  assert.deepEqual(scripts(out), scripts(SHELL), '스크립트 태그가 바뀌었다 — SPA 부팅이 깨질 수 있다');
  assert.equal(
    (out.match(/<link\b/gi) ?? []).length,
    (SHELL.match(/<link\b/gi) ?? []).length,
    'link 태그 수가 바뀌었다',
  );
});

test('표지 비율 태그(1200×630)는 제거한다 — 1:1 표지가 잘려 보인다', () => {
  const out = injectShareOg(SHELL, META);
  assert.doesNotMatch(out, /og:image:width/);
  assert.doesNotMatch(out, /og:image:height/);
});

test('🔴 값이 없으면 그 부분은 원본 그대로 — 반쪽 카드보다 기존 카드가 낫다', () => {
  assert.equal(injectShareOg(SHELL, {}), SHELL);
  const noCover = injectShareOg(SHELL, { title: '제목만' });
  assert.match(noCover, /og:image" content="https:\/\/littletale\.co\.kr\/og-image\.jpg(\?v=\d+)?"/);
  assert.match(noCover, /og:image:width/, '표지를 안 바꿨으면 치수도 그대로여야 한다');
});

test('http·data 표지는 쓰지 않는다 (https만) — 메신저가 비-https 이미지를 버린다', () => {
  const out = injectShareOg(SHELL, { title: 'T', coverImageUrl: 'http://insecure/x.png' });
  assert.match(out, /og:image" content="https:\/\/littletale\.co\.kr\/og-image\.jpg(\?v=\d+)?"/);
  const dataUrl = injectShareOg(SHELL, { title: 'T', coverImageUrl: 'data:image/png;base64,AAA' });
  assert.match(dataUrl, /og:image" content="https:\/\/littletale\.co\.kr\/og-image\.jpg(\?v=\d+)?"/);
});

test('🔴 따옴표가 든 제목이 태그를 깨뜨리지 않는다', () => {
  const out = injectShareOg(SHELL, { title: '별이의 "모험" & 친구 <숲>' });
  assert.match(out, /og:title" content="별이의 &quot;모험&quot; &amp; 친구 &lt;숲&gt; — Little Tale"/);
  // 주입 후에도 meta 태그 수가 그대로 = 태그가 깨지지 않았다
  assert.equal((out.match(/<meta\b/gi) ?? []).length, (SHELL.match(/<meta\b/gi) ?? []).length);
});

test('escapeAttr: 속성 이스케이프 5종', () => {
  assert.equal(escapeAttr('a&b"c<d>e'), 'a&amp;b&quot;c&lt;d&gt;e');
});

// ── 배선 잠금 ────────────────────────────────────────────────────────────────
/**
 * 이 기능은 **라우팅 한 줄**에 매달려 있다. catch-all이 앞서면 공유 링크가 다시 앱 껍데기로
 * 넘어가 카드가 조용히 홈페이지로 되돌아간다 — 화면은 멀쩡해서 아무도 모른다.
 *
 * `vercel.json`은 주석을 허용하지 않으므로(넣으면 배포가 스키마 오류로 죽는다) 그 규칙의
 * 근거는 여기가 보관한다: **`/s/:token` → `api/share-og.ts`가 반드시 catch-all보다 먼저 온다.**
 */
test('🔴 [스키마] vercel.json rewrite에 허용되지 않은 키를 넣지 않는다', () => {
  // 🔴 실사고(2026-08-04): 설명을 달려고 `_comment`를 넣었더니 **CI는 전부 통과하고
  //    Vercel 배포만 스키마 오류로 실패**했다. vercel.json은 주석을 허용하지 않는다 —
  //    라우팅의 "왜"는 이 파일(위 doc 주석)이 보관한다. 이 가드는 그 사고를 CI로 당긴다.
  const ALLOWED = new Set(['source', 'destination', 'has', 'missing', 'statusCode']);
  const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as {
    rewrites: Array<Record<string, unknown>>;
  };
  for (const r of vercel.rewrites) {
    for (const k of Object.keys(r)) {
      assert.ok(ALLOWED.has(k), `rewrite에 허용되지 않은 키 "${k}" — Vercel 배포가 스키마 오류로 실패한다`);
    }
  }
});

test('🔴 [라우팅] /s/:token 리라이트가 catch-all보다 먼저 온다', () => {
  const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  const iShare = vercel.rewrites.findIndex((r) => r.source.startsWith('/s/'));
  const iCatchAll = vercel.rewrites.findIndex((r) => r.source === '/(.*)');
  assert.ok(iShare >= 0, '/s/:token 리라이트가 없다 — 공유 카드가 홈페이지로 되돌아간다');
  assert.ok(iCatchAll >= 0, 'catch-all 리라이트가 사라졌다 — SPA 라우팅이 통째로 깨진다');
  assert.ok(iShare < iCatchAll, 'catch-all이 공유 리라이트보다 앞이다 — 공유 카드가 조용히 죽는다');
  assert.match(vercel.rewrites[iShare].destination, /^\/api\/share-og/);
});

test('🔴 [서버] 조회수를 세지 않는 meta 모드를 쓴다 (크롤러가 바이럴 지표를 부풀리면 안 된다)', () => {
  const fn = readFileSync(join(root, 'api', 'share-og.ts'), 'utf8');
  assert.match(fn, /shared-story\?meta=1/, 'meta 전용 모드를 안 쓴다 — 크롤러 방문이 share_viewed로 집계된다');
  const edge = readFileSync(join(root, 'supabase', 'functions', 'shared-story', 'index.ts'), 'utf8');
  const metaBranch = edge.match(/searchParams\.get\("meta"\)[\s\S]{0,400}?\n    \}/)?.[0] ?? '';
  assert.ok(metaBranch.length > 0, 'shared-story에 meta 분기가 없다');
  assert.ok(!/bumpFunnel|view_count/.test(metaBranch), 'meta 분기가 조회수를 센다 — K가 부풀려진다');
  // 자격 판정(paid·completed·살아있는 토큰) **뒤에** 있어야 취소된 링크가 메타를 흘리지 않는다.
  assert.ok(
    edge.indexOf('payment_status !== "paid"') < edge.indexOf('searchParams.get("meta")'),
    'meta 분기가 자격 판정보다 앞에 있다 — 취소·미결제 책의 제목·표지가 샌다',
  );
});

test('🔴 [폴백] 어떤 실패도 원본 껍데기로 떨어진다 (공유 링크 전원이 지나는 경로)', () => {
  const fn = readFileSync(join(root, 'api', 'share-og.ts'), 'utf8');
  assert.match(fn, /if \(!meta\) return new Response\(shell/, '메타 실패 시 껍데기 폴백이 없다');
  assert.match(fn, /if \(!token\) return new Response\(shell/, '토큰 없을 때 껍데기 폴백이 없다');
  assert.match(fn, /catch \{\s*return null;/, 'fetchMeta가 예외를 삼키지 않는다 — 크롤러에 500이 간다');
});

test('🔴 [핸들러 형태] 웹 표준 fetch export를 쓴다 — (req,res) 형태면 전원이 500을 본다', () => {
  // Vercel Node 런타임은 `export default async function handler(req)`를 **(req,res) 노드
  // 핸들러**로 읽는다. 그러면 req.url이 상대 경로라 `new URL(req.url)`이 즉시 throw하고
  // 폴백조차 못 탄다. 웹 표준 형태만 절대 URL을 준다.
  // ⚠️ 주석을 걷어내고 본다 — 위 경고 주석이 금지 형태를 예시로 인용한다.
  const fn = readFileSync(join(root, 'api', 'share-og.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  assert.match(fn, /export default \{ fetch: \w+ \}/, '웹 표준 fetch export가 아니다');
  assert.doesNotMatch(fn, /export default async function/,
    '(req,res) 노드 핸들러로 해석되는 형태다 — 공유 링크 전원이 500을 본다');
});

test('🔴 [자기완결] api 함수는 리포 내 상대 import를 갖지 않는다 (배포에 안 딸려 온다)', () => {
  // 2026-08-04 프로덕션 실사고: `../src/lib/shareOgHtml` import가 배포 패키지에 없어
  // ERR_MODULE_NOT_FOUND로 전 요청이 500. Vercel Node 빌더는 api/*.ts를 번들하지 않는다.
  const fn = readFileSync(join(root, 'api', 'share-og.ts'), 'utf8');
  const imports = fn.match(/^\s*import\s.+$/gm) ?? [];
  const relative = imports.filter((l) => /from\s+['"][./]/.test(l));
  assert.deepEqual(relative, [], `api 함수에 상대 import가 있다 — 런타임 500이 된다: ${relative.join(' / ')}`);
});
